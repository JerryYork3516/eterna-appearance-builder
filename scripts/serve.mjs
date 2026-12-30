import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { pathToFileURL } from "node:url";
const mime = {
  json: "application/json",
  webp: "image/webp",
  txt: "text/plain",
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  svg: "image/svg+xml",
};
export async function serve(port = 0) {
  const server = createServer(async (req, res) => {
    const route = req.url.split("?")[0];
    const file = route === "/" ? "index.html" : route.slice(1);
    try {
      if (
        !/^(?:(?:actor|maps)\/)?[a-zA-Z0-9_-]+(?:\.[a-z]+)*\.(js|css|html|svg|txt|json|webp)$/.test(
          file,
        )
      )
        throw Error("unavailable");
      const body = await readFile(new URL("../dist/" + file, import.meta.url));
      res.writeHead(200, {
        "Content-Type": mime[file.split(".").at(-1)] + "; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  server.listen(port, "127.0.0.1");
  await once(server, "listening");
  return { server, url: "http://127.0.0.1:" + server.address().port + "/" };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log((await serve(4173)).url);
