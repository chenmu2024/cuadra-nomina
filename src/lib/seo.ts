import releaseConfig from "../config/release.json";

export interface BreadcrumbItem {
  name: string;
  path: string;
}

function normalizePagePath(path: string): string {
  return path === "/" ? "/" : `${path.replace(/\/+$/, "")}/`;
}

export function makeBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: new URL(normalizePagePath(item.path), releaseConfig.site.url).toString(),
    })),
  };
}
