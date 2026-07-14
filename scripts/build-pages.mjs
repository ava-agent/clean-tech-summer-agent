import { cp, mkdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dist = join(root, "dist");

const files = ["index.html", "styles.css", "script.js", "decision-core.js", "_headers", "_routes.json"];
const directories = [["assets/optimized", "assets/optimized"]];

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const file of files) {
  await cp(join(root, file), join(dist, file));
}

for (const [source, target] of directories) {
  await cp(join(root, source), join(dist, target), { recursive: true });
}

console.log(`Built Cloudflare Pages output: ${dist}`);
