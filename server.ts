import "dotenv/config";
import express, { type Request, type Response } from "express";
import { GoogleGenAI } from "@google/genai";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";

const ALLOWED_IMAGE_HOSTS = new Set(["lh3.googleusercontent.com"]);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

async function resolveImageBlock(
  input: string
): Promise<{ type: "image"; mime_type: string; data: string }> {
  if (!input || typeof input !== "string") {
    throw new Error("Image input is required.");
  }

  const dataUrlMatch = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    const mimeType = dataUrlMatch[1];
    const base64 = dataUrlMatch[2].replace(/\s+/g, "");
    const approxBytes = Math.floor((base64.length * 3) / 4);
    if (approxBytes > MAX_IMAGE_BYTES) {
      throw new Error("Image exceeds the 10 MB limit.");
    }
    return { type: "image", mime_type: mimeType, data: base64 };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(input);
  } catch {
    throw new Error("Invalid image format.");
  }

  if (parsedUrl.protocol !== "https:" || !ALLOWED_IMAGE_HOSTS.has(parsedUrl.hostname)) {
    throw new Error("Image URL host is not permitted.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(parsedUrl.toString(), { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`Could not load photo (${resp.status}).`);
    }
    const contentType = (resp.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    if (!contentType.startsWith("image/")) {
      throw new Error("Fetched resource is not an image.");
    }
    const arrayBuffer = await resp.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
      throw new Error("Image exceeds the 10 MB limit.");
    }
    return {
      type: "image",
      mime_type: contentType,
      data: Buffer.from(arrayBuffer).toString("base64"),
    };
  } finally {
    clearTimeout(timeout);
  }
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; message?: string };
  const raw = err?.message || "Unexpected Gemini API error.";
  const status = typeof err?.status === "number" ? err.status : 500;

  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return {
      status: 503,
      message: "Gemini API key is not configured. Check Settings > Secrets.",
    };
  }
  if (status === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Gemini API key was rejected. Check Settings > Secrets.",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini quota reached. Try again shortly or check billing in Settings > Secrets.",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: raw };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.post("/api/scan-pile", async (req: Request, res: Response) => {
    try {
      const { image, size, area, note } = req.body as {
        image?: string;
        size?: string;
        area?: string;
        note?: string;
      };

      const imageBlock = await resolveImageBlock(image || "");
      const ai = getGeminiClient();

      const prompt = [
        "Inspect this roadside garbage pile photo from Karachi, Pakistan for a community cleanup app called Saaf Karachi.",
        `User-selected size: ${size || "Medium"}. Area: ${area || "Karachi"}.`,
        note ? `Volunteer note: ${note}` : "",
        "Identify visible recyclable materials with approximate counts (such as PET bottles, Cardboard, Aluminium cans, Glass jars, Plastic bags), any safety hazards (such as Broken glass, Sharp metal, Medical waste, Chemical leaks), realistic estimated scrap value in Pakistani Rupees (PKR), a practical 1-sentence sorting tip mentioning kabadiwala where relevant, an urgency priority score from 1 to 10, and estimated total weight in kg.",
        "Keep every label concise and plain English. Hazard items should end with ' - careful' when actionable.",
      ]
        .filter(Boolean)
        .join(" ");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a concise waste-auditing assistant for Saaf Karachi. Respond strictly with the requested JSON schema using realistic, grounded estimates from the photo.",
        input: [imageBlock, { type: "text", text: prompt }],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              recyclables: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    count: { type: "integer" },
                  },
                  required: ["label", "count"],
                },
              },
              hazards: {
                type: "array",
                items: { type: "string" },
              },
              scrapValuePkr: { type: "integer" },
              tip: { type: "string" },
              priorityScore: { type: "integer" },
              estimatedKg: { type: "integer" },
            },
            required: ["recyclables", "hazards", "scrapValuePkr", "tip", "priorityScore", "estimatedKg"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty scan result." });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post("/api/verify-cleanup", async (req: Request, res: Response) => {
    try {
      const { beforeImage, afterImage, area } = req.body as {
        beforeImage?: string;
        afterImage?: string;
        area?: string;
      };

      const [beforeBlock, afterBlock] = await Promise.all([
        resolveImageBlock(beforeImage || ""),
        resolveImageBlock(afterImage || ""),
      ]);

      const ai = getGeminiClient();

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You verify community street clean-ups by comparing a BEFORE photo and an AFTER photo. Be honest, practical, and concise. Return strictly the requested JSON schema.",
        input: [
          beforeBlock,
          afterBlock,
          {
            type: "text",
            text: `Compare the first image (BEFORE) and second image (AFTER) for a clean-up in ${area || "Karachi"}. Determine if the garbage pile appears cleaned up, provide a confidence percentage (0 to 100), a short summary like 'Looks clean - 92% confident' or 'Still needs attention - 74% confident', and a 4-to-7 word detail line like 'Verified by photo comparison'.`,
          },
        ],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              looksClean: { type: "boolean" },
              confidence: { type: "integer" },
              summary: { type: "string" },
              detail: { type: "string" },
            },
            required: ["looksClean", "confidence", "summary", "detail"],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini returned an empty verification result." });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Saaf Karachi server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
