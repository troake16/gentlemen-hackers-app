/** Points: whole numbers as they are, halves with one decimal. */
export const fmtPoints = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Score against par: "E", "+3", "-2". */
export const toPar = (n: number) => (n === 0 ? "E" : n > 0 ? `+${n}` : String(n));

/** A stored YYYY-MM-DD date as words, in the phone's language. */
export const formatDate = (date: string, options: Intl.DateTimeFormatOptions) => new Date(`${date}T12:00:00`).toLocaleDateString([], options);

/** Search links for both map apps. */
export const mapLinks = (query: string) => ({
  apple: `https://maps.apple.com/?q=${encodeURIComponent(query)}`,
  google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
});

/** Stored time to the value a datetime-local input wants, on the device's clock. */
export const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
