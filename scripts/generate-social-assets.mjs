import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const publicDir = path.join(process.cwd(), "public");
const releaseConfig = JSON.parse(await readFile(path.join(process.cwd(), "src", "config", "release.json"), "utf8"));
await mkdir(publicDir, { recursive: true });

const socialSvg = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#f5f2ea"/>
  <circle cx="1070" cy="-10" r="310" fill="#dce9de"/>
  <circle cx="110" cy="650" r="260" fill="#eadfc8"/>
  <rect x="88" y="86" width="92" height="92" rx="22" fill="#173b2e"/>
  <text x="134" y="146" text-anchor="middle" font-family="Arial, sans-serif" font-size="39" font-weight="700" fill="#ffffff">CN</text>
  <text x="207" y="151" font-family="Arial, sans-serif" font-size="54" font-weight="700" fill="#173b2e">CuadraNómina</text>
  <text x="88" y="315" font-family="Arial, sans-serif" font-size="70" font-weight="700" fill="#17251f">Compara nóminas</text>
  <text x="88" y="397" font-family="Arial, sans-serif" font-size="70" font-weight="700" fill="#17251f">sin mezclar países</text>
  <text x="92" y="482" font-family="Arial, sans-serif" font-size="32" fill="#4d5b55">Excel y CSV procesados en tu navegador.</text>
  <rect x="88" y="529" width="440" height="5" rx="2" fill="#bc6b3d"/>
</svg>`;

const iconSvg = `
<svg width="180" height="180" viewBox="0 0 180 180" xmlns="http://www.w3.org/2000/svg">
  <rect width="180" height="180" rx="38" fill="#173b2e"/>
  <text x="90" y="111" text-anchor="middle" font-family="Arial, sans-serif" font-size="64" font-weight="700" fill="#ffffff">CN</text>
</svg>`;

await Promise.all([
  sharp(Buffer.from(socialSvg)).png({ compressionLevel: 9 }).toFile(path.join(publicDir, "og-default.png")),
  sharp(Buffer.from(iconSvg)).png({ compressionLevel: 9 }).toFile(path.join(publicDir, "apple-touch-icon.png")),
  writeFile(path.join(publicDir, "robots.txt"), `User-agent: Googlebot\nAllow: /\n\nUser-agent: Bingbot\nAllow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${releaseConfig.site.url}/sitemap-index.xml\n`, "utf8"),
]);

console.log("Activos sociales generados.");
