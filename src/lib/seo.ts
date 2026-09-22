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

export function makeItemListSchema(items: BreadcrumbItem[], name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: new URL(normalizePagePath(item.path), releaseConfig.site.url).toString(),
    })),
  };
}
