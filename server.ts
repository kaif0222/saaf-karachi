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

const ALLOWED_IMAGE_HOSTS = new Set([
  "lh3.googleusercontent.com",
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
]);
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
const FALLBACK_MODELS = ["gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
// Give each model at most 25 s so a slow upstream never leaves the user waiting for minutes.
const GEMINI_TIMEOUT_MS = 25_000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  return new GoogleGenAI({ apiKey });
}

type ImageBlock = { type: "image"; mime_type: string; data: string };

function toPart(block: ImageBlock) {
  return { inlineData: { mimeType: block.mime_type, data: block.data } };
}

async function askGeminiJson(parts: unknown[], systemInstruction: string, schema: unknown) {
  const ai = getGeminiClient();
  // Try the main model, then fall back if Google is busy (503/429/404), so the demo never dead-ends.
  const models = [...new Set([GEMINI_MODEL, ...FALLBACK_MODELS])];
  let lastError: unknown;
  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: parts as never }],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          temperature: 0.2,
          httpOptions: { timeout: GEMINI_TIMEOUT_MS },
        },
      });
      const rawText = response.text?.trim();
      if (!rawText) return null;
      return JSON.parse(rawText);
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      console.warn(`Gemini ${model} failed (${status ?? "?"}):`, String((error as Error)?.message).slice(0, 200));
      if (status === 400 || status === 403) break; // bad request / bad key: retrying won't help
    }
  }
  throw lastError;
}

async function resolveImageBlock(input: string): Promise<ImageBlock> {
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

  // Bundled demo photos (e.g. "/seed/pile-karachi.jpg").
  if (/^\/seed\/[a-zA-Z0-9._-]+\.(jpe?g|png|webp)$/.test(input)) {
    const candidates = [path.resolve(__dirname, "public", input.slice(1)), path.resolve(__dirname, "dist", input.slice(1))];
    const file = candidates.find((f) => fs.existsSync(f));
    if (!file) throw new Error("Demo photo not found.");
    const ext = path.extname(file).slice(1).replace("jpg", "jpeg");
    return { type: "image", mime_type: `image/${ext}`, data: fs.readFileSync(file).toString("base64") };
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
      message: "Gemini API key is not configured. Set GEMINI_API_KEY in your .env file (or Cloud Run variables).",
    };
  }
  if (status === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "Gemini API key was rejected. Set GEMINI_API_KEY in your .env file (or Cloud Run variables).",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini quota reached. Try again shortly or check your Gemini API quota.",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: raw };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, model: GEMINI_MODEL, gemini: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post("/api/scan-pile", async (req: Request, res: Response) => {
    try {
      const { image, size, area, note } = req.body as {
        image?: string;
        size?: string;
        area?: string;
        note?: string;
      };

      const imageBlock = await resolveImageBlock(image || "");

      const prompt = [
        "Inspect this photo of a garbage pile reported in Karachi, Pakistan, for the community clean-up app Saaf Karachi.",
        `User-selected size: ${size || "Medium"}. Area: ${area || "Karachi"}.`,
        note ? `Reporter note: ${note}` : "",
        "First decide if the photo really shows garbage or litter (isGarbage).",
        "List visible RECYCLABLE materials with approximate counts (e.g. PET bottles, Cardboard, Aluminium cans, Glass bottles, Plastic bags, Paper).",
        "List safety hazards volunteers should know (e.g. Broken glass, Sharp metal, Medical waste, Burning waste); end each with ' - careful'.",
        "Give one short practical sorting tip for volunteers (under 20 words), an urgency priority score 1-10, and estimated total weight in kg.",
        "Plain English, concise labels. If it is not garbage, return empty lists and priority 1.",
      ]
        .filter(Boolean)
        .join(" ");

      const parsed = await askGeminiJson(
        [toPart(imageBlock), { text: prompt }],
        "You are a concise waste-auditing assistant for Saaf Karachi. Respond only with JSON matching the schema, using realistic estimates grounded in the photo.",
        {
          type: "object",
          properties: {
            isGarbage: { type: "boolean" },
            recyclables: {
              type: "array",
              items: {
                type: "object",
                properties: { label: { type: "string" }, count: { type: "integer" } },
                required: ["label", "count"],
              },
            },
            hazards: { type: "array", items: { type: "string" } },
            tip: { type: "string" },
            priorityScore: { type: "integer" },
            estimatedKg: { type: "integer" },
          },
          required: ["isGarbage", "recyclables", "hazards", "tip", "priorityScore", "estimatedKg"],
        }
      );

      if (!parsed) {
        res.status(502).json({ error: "Gemini returned an empty scan result." });
        return;
      }
      if (parsed.isGarbage === false) {
        res.status(422).json({ error: "This photo doesn't look like a garbage pile. Please retake it." });
        return;
      }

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

      const parsed = await askGeminiJson(
        [
          toPart(beforeBlock),
          toPart(afterBlock),
          {
            text: `The first image is BEFORE and the second is AFTER a community clean-up in ${area || "Karachi"}. Decide if the garbage pile appears cleaned up and whether it is likely the same place. Give a confidence percentage (0-100), a short summary like 'Looks clean - 92% confident' or 'Still needs attention - 74% confident', and a 4-to-7 word detail line like 'Verified by photo comparison'.`,
          },
        ],
        "You verify community street clean-ups by comparing a BEFORE photo and an AFTER photo. Be honest and concise. Respond only with JSON matching the schema.",
        {
          type: "object",
          properties: {
            looksClean: { type: "boolean" },
            samePlaceLikely: { type: "boolean" },
            confidence: { type: "integer" },
            summary: { type: "string" },
            detail: { type: "string" },
          },
          required: ["looksClean", "samePlaceLikely", "confidence", "summary", "detail"],
        }
      );

      if (!parsed) {
        res.status(502).json({ error: "Gemini returned an empty verification result." });
        return;
      }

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
