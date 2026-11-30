import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { handle } from "../functions/leo/service.mjs";

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
const root = new URL("../public/", import.meta.url);
const port = Number(process.env.PORT || 8851);
const origin = "http://127.0.0.1:" + port;
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === "/functions/v1/app") {
      const options = { method: req.method, headers: req.headers };
      if (req.method === "POST") Object.assign(options, { body: Readable.toWeb(req), duplex: "half" });
      const reply = await handle(new Request(url, options), () => process.env.DEEPSEEK_API_KEY);
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      res.end(Buffer.from(await reply.arrayBuffer()));
      return;
    }
    const file = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    const mime = types[extname(file)];
    if (req.method !== "GET" || !mime || !/^[a-zA-Z0-9_-]+\.[a-z]+$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const contents = await readFile(new URL(file, root));
    res.writeHead(200, { "Content-Type": mime + "; charset=utf-8" }).end(contents);
  } catch (err) {
    res.writeHead(err.code === "ENOENT" ? 404 : 500).end();
  }
}).listen(port, "127.0.0.1", () => console.log("小屋已启动", origin));
