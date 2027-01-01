import { bulkString, parseCommand } from "./resp.js";

export function handleClient(socket, clientId) {
  let pending = Buffer.alloc(0);

  socket.on("data", (data) => {
    pending = Buffer.concat([pending, data]);
    try {
      while (pending.length > 0) {
        const command = parseCommand(pending);
        if (!command) break;
        pending = pending.subarray(command.bytesConsumed);
        const [name, ...args] = command.args;
        if (name.toString("utf8").toUpperCase() !== "PING") {
          socket.write("-ERR unknown command\r\n");
        } else if (args.length === 0) {
          socket.write("+PONG\r\n");
        } else if (args.length === 1) {
          socket.write(bulkString(args[0]));
        } else {
          socket.write("-ERR wrong number of arguments for 'ping' command\r\n");
        }
      }
    } catch (error) {
      socket.end(`-ERR Protocol error: ${error.message}\r\n`);
    }
  });

  socket.on("end", () => console.log(`[Client ${clientId}] Finished sending data`));
  socket.on("close", () => console.log(`[Client ${clientId}] Connection closed`));
  socket.on("error", (error) => console.error(`[Client ${clientId}] Socket error:`, error.message));
}
