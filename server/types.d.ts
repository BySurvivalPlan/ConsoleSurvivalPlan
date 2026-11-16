declare module "arabic-persian-reshaper" {
  const reshaper: {
    ArabicShaper: { convertArabic(text: string): string };
    PersianShaper: { convertArabic(text: string): string };
  };
  export default reshaper;
}

declare module "bidi-js" {
  export default function bidiFactory(): {
    getEmbeddingLevels(text: string, dir?: string): unknown;
    getReorderSegments(text: string, levels: unknown): [number, number][];
    getMirroredCharactersMap(text: string, levels: unknown): Map<number, string>;
  };
}

declare module "pdfkit";
