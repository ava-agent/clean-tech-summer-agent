import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));

const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".mp4", "video/mp4"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".svg", "image/svg+xml"],
  [".ico", "image/x-icon"],
  [".txt", "text/plain; charset=utf-8"],
]);

const isInsideRoot = (candidate) => {
  const normalizedRoot = root.toLowerCase();
  const normalizedCandidate = candidate.toLowerCase();
  return normalizedCandidate === normalizedRoot || normalizedCandidate.startsWith(`${normalizedRoot}${sep}`);
};

const cacheControlFor = (filePath) => {
  if (filePath.endsWith(`${sep}index.html`)) return "no-cache";
  if (filePath.includes(`${sep}assets${sep}`)) return "public, max-age=31536000, immutable";
  if ([".css", ".js"].includes(extname(filePath).toLowerCase())) return "public, max-age=0, must-revalidate";
  return "public, max-age=86400";
};

export const createStaticServer = ({ host = "127.0.0.1", port = 4173 } = {}) => {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || "/", `http://${request.headers.host || host}`);
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith("/")) pathname = `${pathname}index.html`;

      const candidate = resolve(join(root, pathname));
      if (!isInsideRoot(candidate)) {
        response.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
        response.end("Forbidden");
        return;
      }

      const fileStat = await stat(candidate);
      if (!fileStat.isFile()) throw new Error("Not a file");

      response.writeHead(200, {
        "content-type": mimeTypes.get(extname(candidate).toLowerCase()) || "application/octet-stream",
        "cache-control": cacheControlFor(candidate),
        "x-content-type-options": "nosniff",
      });
      createReadStream(candidate).pipe(response);
    } catch {
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found");
    }
  });

  return new Promise((resolveServer) => {
    server.listen(port, host, () => {
      const address = server.address();
      const actualPort = typeof address === "object" && address ? address.port : port;
      resolveServer({ server, url: `http://${host}:${actualPort}/` });
    });
  });
};

const cliArgv = globalThis.process?.argv || [];

if (cliArgv[1] && import.meta.url === pathToFileURL(cliArgv[1]).href) {
  const portArg = cliArgv.find((arg) => arg.startsWith("--port="));
  const hostArg = cliArgv.find((arg) => arg.startsWith("--host="));
  const port = portArg ? Number(portArg.split("=")[1]) : 4173;
  const host = hostArg ? hostArg.split("=")[1] : "127.0.0.1";
  const { url } = await createStaticServer({ host, port });
  console.log(`Serving ${root}`);
  console.log(url);
}
