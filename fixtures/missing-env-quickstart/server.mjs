import http from "node:http";

const rawPort = process.env.APP_PORT;
if (!rawPort) {
  console.error("[acme-edge] Fatal: Missing required environment variable APP_PORT.");
  console.error("[acme-edge] Hint: Export APP_PORT=3000 or set it in your .env file before starting.");
  process.exit(1);
}

const port = Number(rawPort);
if (!Number.isInteger(port) || port <= 0) {
  console.error(`[acme-edge] Fatal: Invalid APP_PORT value "${rawPort}". Expected a positive integer.`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ service: "acme-edge", status: "ok", port }));
    return;
  }
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("Acme Edge API ready\n");
});

server.listen(port, "127.0.0.1", () => {
  console.log(`[acme-edge] Server listening on http://127.0.0.1:${port}`);
});
