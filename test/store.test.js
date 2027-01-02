import { test } from "node:test";
import assert from "node:assert/strict";
import net from "node:net";
import { once } from "node:events";
import { startTCPServer } from "../src/server/tcp-server.js";

function command(...args) {
  return Buffer.from(`*${args.length}\r\n` + args.map((arg) => `$${Buffer.byteLength(arg)}\r\n${arg}\r\n`).join(""));
}

test("SET and GET share data between clients, overwrite, and report missing keys", async (t) => {
  const server = startTCPServer({ port: 0 });
  t.after(() => server.close());
  await once(server, "listening");
  const connect = async () => {
    const socket = net.createConnection({ host: "127.0.0.1", port: server.address().port });
    t.after(() => socket.destroy());
    await once(socket, "connect");
    return socket;
  };
  const first = await connect();
  const second = await connect();
  async function exchange(socket, ...args) {
    socket.write(command(...args));
    const [response] = await once(socket, "data");
    return response.toString();
  }
  assert.equal(await exchange(first, "INFO"), "-ERR unknown command 'info'\r\n");
  assert.equal(await exchange(first, "SET", "name", "Redis"), "+OK\r\n");
  assert.equal(await exchange(second, "GET", "name"), "$5\r\nRedis\r\n");
  assert.equal(await exchange(second, "SET", "name", "é"), "+OK\r\n");
  assert.equal(await exchange(first, "GET", "name"), "$2\r\né\r\n");
  assert.equal(await exchange(first, "GET", "missing"), "$-1\r\n");
  assert.equal(await exchange(first, "SET", "name"), "-ERR wrong number of arguments for 'set' command\r\n");
  assert.equal(await exchange(first, "GET"), "-ERR wrong number of arguments for 'get' command\r\n");
  assert.equal(await exchange(first, "SET", "empty", ""), "+OK\r\n");
  assert.equal(await exchange(second, "EXISTS", "name", "missing", "empty", "name"), ":3\r\n");
  assert.equal(await exchange(second, "DEL", "name", "name", "missing"), ":1\r\n");
  assert.equal(await exchange(first, "GET", "name"), "$-1\r\n");
  assert.equal(await exchange(first, "EXISTS", "name"), ":0\r\n");
  assert.equal(await exchange(first, "DEL"), "-ERR wrong number of arguments for 'del' command\r\n");
  assert.equal(await exchange(first, "EXISTS"), "-ERR wrong number of arguments for 'exists' command\r\n");
});
