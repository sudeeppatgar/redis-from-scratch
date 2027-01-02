import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { once } from "node:events";
import { parseCommand } from "../src/server/resp.js";
import { startTCPServer } from "../src/server/tcp-server.js";

test("parser waits for complete bulk strings and counts bytes", () => {
  const input = Buffer.from("*2\r\n$4\r\nPING\r\n$2\r\né\r\n");
  assert.equal(parseCommand(input.subarray(0, -1)), null);
  const result = parseCommand(input);
  assert.deepEqual(result.args.map((arg) => arg.toString()), ["PING", "é"]);
  assert.equal(result.bytesConsumed, input.length);
  assert.throws(() => parseCommand(Buffer.from("*1\r\n$-1\r\n")), /bulk string/);
});

test("server handles fragmented and pipelined commands", async (t) => {
  const server = startTCPServer({ port: 0 });
  t.after(() => server.close());
  await once(server, "listening");
  const socket = net.createConnection({ host: "127.0.0.1", port: server.address().port });
  t.after(() => socket.destroy());
  await once(socket, "connect");
  socket.write("*1\r\n$4\r\nPI");
  socket.write("NG\r\n*2\r\n$4\r\nPING\r\n$2\r\né\r\n*1\r\n$3\r\nFOO\r\n");
  let response = Buffer.alloc(0);
  const expected = Buffer.from("+PONG\r\n$2\r\né\r\n-ERR unknown command 'foo'\r\n");
  while (response.length < expected.length) {
    const [chunk] = await once(socket, "data");
    response = Buffer.concat([response, chunk]);
  }
  assert.deepEqual(response, expected);
});
