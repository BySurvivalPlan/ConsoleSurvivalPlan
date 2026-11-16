import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import fs from "fs";
import path from "path";

const FONT_CANDIDATES = [
  path.join(process.cwd(), "server", "fonts", "Cairo-Variable.ttf"),
];

let fontReady = false;
let fontFamily = "sans-serif";

function ensureFont() {
  if (fontReady) return;
  for (const fontPath of FONT_CANDIDATES) {
    if (fs.existsSync(fontPath)) {
      GlobalFonts.registerFromPath(fontPath, "CairoPdf");
      fontFamily = "CairoPdf";
      fontReady = true;
      return;
    }
  }
  fontReady = true;
}

function wrapLines(
  ctx: { measureText: (text: string) => { width: number } },
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word;
    if (current && ctx.measureText(trial).width > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = trial;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function renderRtlLine(options: {
  text: string;
  width: number;
  fontSize: number;
  align?: "right" | "left" | "center";
  color?: string;
}): { buffer: Buffer; width: number; height: number } {
  ensureFont();
  const scale = 2;
  const width = Math.max(8, Math.ceil(options.width * scale));
  const fontSize = options.fontSize * scale;
  const lineHeight = fontSize * 1.55;

  const measure = createCanvas(10, 10).getContext("2d");
  measure.font = `500 ${fontSize}px "${fontFamily}"`;
  const lines = wrapLines(measure, options.text, width - 8);

  const height = Math.ceil(lines.length * lineHeight + 4);
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.font = `500 ${fontSize}px "${fontFamily}"`;
  ctx.fillStyle = options.color || "#111111";
  ctx.direction = "rtl";
  ctx.textBaseline = "middle";
  const align = options.align || "right";
  ctx.textAlign = align;
  const x = align === "right" ? width - 2 : align === "center" ? width / 2 : 2;

  lines.forEach((line, i) => {
    ctx.fillText(line, x, i * lineHeight + lineHeight / 2, width - 4);
  });

  return {
    buffer: canvas.toBuffer("image/png"),
    width: options.width,
    height: height / scale,
  };
}
