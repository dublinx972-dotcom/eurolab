import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "../dist"),
  port = Number(process.env.PORT ?? 4173);
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  json: "application/json",
  css: "text/css",
  png: "image/png",
  svg: "image/svg+xml",
  webmanifest: "application/manifest+json",
  woff2: "font/woff2",
};
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const name =
      url.pathname === "/"
        ? "index.html"
        : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(root, name);
    if (
      !file.startsWith(root + path.sep) ||
      name.includes(":") ||
      name.includes("\\")
    )
      throw Error();
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type":
        mime[file.split(".").at(-1)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Introuvable");
  }
}).listen(port, "127.0.0.1", () =>
  console.log("EuroLab http://127.0.0.1:" + port),
);
