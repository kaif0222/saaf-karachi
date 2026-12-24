const COLORS = ["#0E7C3A", "#14215A", "#2D9CDB", "#F28C28", "#9B51E0", "#E5383B", "#00897B"];

/** Initials avatar with a stable colour per name. */
export function Avatar({ name, size = 40, ring = false }: { name: string; size?: number; ring?: boolean }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const bg = COLORS[h % COLORS.length];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full text-white font-headline font-semibold shrink-0 ${ring ? "ring-4 ring-surface shadow-md" : ""}`}
      style={{ width: size, height: size, background: bg, fontSize: Math.round(size * 0.38) }}
    >
      {initials}
    </span>
  );
}
