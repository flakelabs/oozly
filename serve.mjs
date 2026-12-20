import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
const address = process.argv[2] ?? "127.0.0.1";
const nic = Object.values(networkInterfaces())
  .flat()
  .find((n) => n.address === address && n.family === "IPv4");
if (!nic) throw Error("Choose a local IPv4 address");
const port = 5174;
const files = new Map([
  ["/", "text/html"],
  ["/index.html", "text/html"],
  ["/examples.js", "text/javascript"],
  ["/main.js", "text/javascript"],
  ["/liquid.js", "text/javascript"],
  ["/style.css", "text/css"],
  ["/geist.woff2", "font/woff2"],
  ["/mono.woff2", "font/woff2"],
  ["/geist-LICENSE.txt", "text/plain"],
  ["/mono-LICENSE.txt", "text/plain"],
]);
const ip = (s) => s.split(".").reduce((v, n) => v * 256 + Number(n), 0);
function serve(host) {
  const server = createServer(async (req, res) => {
    const reject = (code) => {
      res.writeHead(code);
      res.end();
    };
    const remote = req.socket.remoteAddress;
    if (
      !["127.0.0.1", address].includes(remote) &&
      ((ip(remote) ^ ip(address)) & ip(nic.netmask)) !== 0
    )
      return reject(403);
    if (![host + ":" + port, "localhost:" + port].includes(req.headers.host))
      return reject(403);
    if (!["GET", "HEAD"].includes(req.method)) return reject(405);
    const file = req.url.split("?")[0];
    if (!files.has(file)) return reject(404);
    try {
      const data = await readFile(
        new URL(
          "./public" + (file === "/" ? "/index.html" : file),
          import.meta.url,
        ),
      );
      res.writeHead(200, {
        "content-type": files.get(file),
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      res.end(data);
    } catch {
      reject(404);
    }
  });
  server.listen(port, host, () =>
    console.log("http://" + host + ":" + port + "/"),
  );
}
serve("127.0.0.1");
if (address !== "127.0.0.1") serve(address);
