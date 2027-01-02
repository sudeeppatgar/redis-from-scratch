
import net from "node:net";
import { handleClient } from "./client-handler.js";
import { Store } from "../store.js";

const HOST = "127.0.0.1";
const PORT = 6379;

let clientCount = 0;

export function startTCPServer({ host = HOST, port = PORT } = {}) {
  const store = new Store();
  const server = net.createServer((socket) => {
    clientCount++;

    const clientId = clientCount;

    console.log(
      `[Client ${clientId}] Connected from ${socket.remoteAddress}:${socket.remotePort}`
    );

    handleClient(socket, clientId, store);
  });

  server.listen(port, host, () => {
    console.log(`Redis server listening on ${host}:${server.address().port}`);
  });

  server.on("error", (error) => {
    console.error("Server error:", error.message);
  });

  return server;
}
