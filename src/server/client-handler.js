import { bulkString, parseCommand } from "./resp.js";

export function handleClient(socket, clientId, store) {
  let pending = Buffer.alloc(0);

  socket.on("data", (data) => {
    pending = Buffer.concat([pending, data]);
    try {
      while (pending.length > 0) {
        const command = parseCommand(pending);
        if (!command) break;
        pending = pending.subarray(command.bytesConsumed);
        const [name, ...args] = command.args;
        const operation = name.toString("utf8").toUpperCase();
        if (operation === "PING") {
          if (args.length === 0) socket.write("+PONG\r\n");
          else if (args.length === 1) socket.write(bulkString(args[0]));
          else socket.write("-ERR wrong number of arguments for 'ping' command\r\n");
        } else if (operation === "SET") {
          if (args.length !== 2) socket.write("-ERR wrong number of arguments for 'set' command\r\n");
          else {
            store.set(args[0], args[1]);
            socket.write("+OK\r\n");
          }
        } else if (operation === "GET") {
          if (args.length !== 1) socket.write("-ERR wrong number of arguments for 'get' command\r\n");
          else {
            const value = store.get(args[0]);
            socket.write(value === undefined ? "$-1\r\n" : bulkString(value));
          }
        } else if (operation === "DEL" || operation === "EXISTS") {
          if (args.length === 0) {
            socket.write(`-ERR wrong number of arguments for '${operation.toLowerCase()}' command\r\n`);
          } else {
            let count = 0;
            for (const key of args) {
              if (operation === "DEL" ? store.delete(key) : store.exists(key)) count++;
            }
            socket.write(`:${count}\r\n`);
          }
        } else {
          const commandName = name.toString("utf8").toLowerCase().replace(/[^\x20-\x7e]/g, "?");
          socket.write(`-ERR unknown command '${commandName}'\r\n`);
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
