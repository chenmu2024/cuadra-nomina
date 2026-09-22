import contentMetadata from "../config/content-metadata.json";

export interface ContentMetadata {
  contentUpdatedAt: string;
}

const metadata = contentMetadata as Record<string, ContentMetadata>;

export function getContentMetadata(path: string): ContentMetadata {
  const normalized = path === "/" ? "/" : `${path.replace(/\/+$/, "")}/`;
  const value = metadata[normalized];
  if (!value) throw new Error(`Falta metadata editorial para ${normalized}.`);
  return value;
}

export function formatSpanishDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, month - 1, day)))
    .replaceAll(".", "");
}
