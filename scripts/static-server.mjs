import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { join, resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { onRequest } from "../functions/api/agent.js";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const types = {
  ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".html": "text/html; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".mp4": "video/mp4",
};

async function headerRules() {
  const rules = new Map();
  let current;
  for (const line of (await readFile(join(root, "_headers"), "utf8")).split(/\r?\n/)) {
    if (line.startsWith("/")) {
      current = new Headers();
      rules.set(new RegExp("^" + line.replaceAll(".", "\\.").replaceAll("*", ".*") + "$"), current);
    } else if (line.includes(":")) {
      const colon = line.indexOf(":");
      current.set(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
    }
  }
  return rules;
}

export async function serve(port = 0) {
  const files = new Set((await readdir(root, { recursive: true })).map((name) => name.replaceAll("\\", "/"))
    .filter((name) => types[extname(name)] && !name.startsWith(".")));
  const rules = await headerRules();
  const server = createServer(async (req, res) => {
    try {
      const origin = "http://127.0.0.1:" + server.address().port;
      const path = new URL(req.url, origin).pathname;
      if (path === "/api/agent") {
        const init = { method: req.method, headers: req.headers };
        if (!["HEAD", "GET"].includes(req.method)) Object.assign(init, { body: req, duplex: "half" });
        const response = await onRequest({ request: new Request(origin + path, init), env: {} });
        res.writeHead(response.status, Object.fromEntries(response.headers));
        return res.end(await response.text());
      }
      if (!["HEAD", "GET"].includes(req.method)) { res.writeHead(405); return res.end(); }
      const name = path === "/" ? "index.html" : path.slice(1);
      const found = files.has(name);
      const file = found ? name : "404.html";
      const data = await readFile(join(root, file));
      for (const [pattern, headers] of rules) {
        if (pattern.test(path)) for (const [key, value] of headers) res.setHeader(key, value);
      }
      res.setHeader("Content-Type", types[extname(file)]);
      res.setHeader("Content-Length", data.length);
      res.statusCode = found ? 200 : 404;
      res.end(req.method === "HEAD" ? null : data);
    } catch {
      res.writeHead(400);
      res.end();
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  return {
    url: "http://127.0.0.1:" + server.address().port,
    stop: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve(Number(process.env.PORT || process.argv.find((s) => s.startsWith("--port="))?.slice(7) || 4173));
  console.log(`Serving dist at ${url} (no online provider)`);
}
