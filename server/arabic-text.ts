import reshaper from "arabic-persian-reshaper";

const ARABIC_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export function containsArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

export function cleanDisplayValue(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  if (!v || v.toUpperCase() === "N/A") return "-";
  return v;
}

/**
 * Disable Cairo's Arabic OpenType features. We pre-shape to presentation
 * forms ourselves; if the font also shapes/reorders, letters render backwards.
 */
export const NO_ARABIC_OT = {
  isol: false,
  init: false,
  medi: false,
  fina: false,
  rlig: false,
  calt: false,
  liga: false,
  clig: false,
  curs: false,
  ccmp: false,
  locl: false,
};

function convertArabic(text: string): string {
  const shaper = (reshaper as { ArabicShaper?: { convertArabic?: (s: string) => string } })
    .ArabicShaper;
  if (shaper?.convertArabic) {
    return shaper.convertArabic(text);
  }
  return text;
}

function shapeAndReverse(text: string): string {
  return Array.from(convertArabic(text)).reverse().join("");
}

/**
 * PDFKit always paints left-to-right. Convert logical Arabic into visual
 * LTR order with connected presentation forms.
 */
export function toPdfVisual(text: string): string {
  if (!text) return "";
  if (!containsArabic(text)) return text;

  const chars = Array.from(text);
  let out = "";
  let buf = "";

  const flushArabic = () => {
    if (!buf) return;
    out += shapeAndReverse(buf);
    buf = "";
  };

  for (const ch of chars) {
    if (ARABIC_RE.test(ch) || (buf && /[\s:،؟.ـ]/.test(ch))) {
      buf += ch;
    } else {
      if (buf && /[\s:،؟.ـ]/.test(buf[buf.length - 1]) && !ARABIC_RE.test(ch)) {
        const trailing = buf.match(/[\s:،؟.ـ]+$/)?.[0] ?? "";
        buf = buf.slice(0, buf.length - trailing.length);
        flushArabic();
        out += trailing + ch;
      } else {
        flushArabic();
        out += ch;
      }
    }
  }
  flushArabic();
  return out;
}
