import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as lucide from "lucide";
import { looks } from "../catalog.js";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = join(root, "dist");
const files = [
  "index.html", "styles.css", "script.js", "catalog.js", "decision-core.js",
  "wardrobe.js", "advice.js", "views.js", "outfits.js", "studio.js", "media.js", "stylist.js",
  "_headers", "_routes.json", "404.html",
];
const media = [
  "accessories-buy-types-720.jpg", "avoid-types-720.jpg", "bottoms-buy-types-720.jpg",
  "capsule.webp", "clean-tech-summer-agent-hero-1600.jpg", "clean-tech-summer-agent-promo-720.mp4",
  "linen-shirt.webp", "shoes-buy-types-720.jpg", "silver-running-shoe-820.jpg",
  "tops-buy-types-720.jpg", ...looks.map((look) => "look-" + look.image + ".webp"),
];

await rm(dist, { recursive: true, force: true });
await mkdir(join(dist, "assets", "optimized"), { recursive: true });
for (const file of files) {
  // Identical output from both Windows and LF checkouts for deployment verification.
  const source = await readFile(join(root, file), "utf8");
  await writeFile(join(dist, file), source.replaceAll("\r\n", "\n"));
}
for (const file of media) {
  const path = join("assets", "optimized", file);
  await cp(join(root, path), join(dist, path));
}

const fonts = join(root, "node_modules", "@fontsource-variable", "manrope");
await cp(join(fonts, "files", "manrope-latin-wght-normal.woff2"), join(dist, "assets", "manrope.woff2"));
await cp(join(fonts, "LICENSE"), join(dist, "assets", "manrope-license.txt"));
await cp(join(root, "node_modules", "lucide", "LICENSE"), join(dist, "assets", "lucide-license.txt"));

// Resolve just the icons referenced by the UI at build time. No client library or CDN.
const names = new Set();
for (const file of ["index.html", "views.js", "studio.js", "script.js"]) {
  const source = await readFile(join(root, file), "utf8");
  for (const [, name] of source.matchAll(/(?:icons\.svg#|")([A-Z][a-zA-Z0-9]*)"/g)) {
    if (Array.isArray(lucide[name])) names.add(name);
  }
}
const paths = (name) => lucide[name].map(([tag, attrs]) =>
  `<${tag} ${Object.entries(attrs).map(([key, value]) => `${key}="${value}"`).join(" ")}/>`).join("");
const symbols = [...names].sort().map((name) => `<symbol id="${name}" viewBox="0 0 24 24">${paths(name)}</symbol>`);
await writeFile(join(dist, "icons.svg"), `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("\n")}</svg>`);
await writeFile(join(dist, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 34 34"><rect x="-5" y="-5" width="34" height="34" rx="7" fill="#2456dc"/><g stroke="white" fill="none" stroke-width="2" stroke-linejoin="round">${paths("Shirt")}</g></svg>`);
console.log(`Built dist: ${media.length} media files, ${names.size} Lucide icons, self-hosted Manrope.`);
