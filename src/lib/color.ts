/** Relative luminance of a #rgb / #rrggbb color (WCAG), 0 = black, 1 = white. */
export function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  if (!/^[0-9a-f]{6}$/i.test(h)) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const INK = "#141414";
const CREAM = "#faf7f0";

/** Ink or cream, whichever reads better on the given background (so yellow or light blue teams stay legible). */
export function textOn(bg: string): string {
  const l = luminance(bg);
  const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  return contrast(l, luminance(INK)) >= contrast(l, luminance(CREAM)) ? INK : CREAM;
}
