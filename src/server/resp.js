// A command is a RESP array of bulk strings. Return null when more bytes are needed.
export function parseCommand(buffer) {
  function readLine(offset) {
    const end = buffer.indexOf("\r\n", offset);
    if (end === -1) return null;
    return { value: buffer.toString("ascii", offset, end), next: end + 2 };
  }

  const header = readLine(0);
  if (!header) return null;
  if (!/^\*[1-9]\d*$/.test(header.value)) throw new Error("expected a non-empty array");
  const count = Number(header.value.slice(1));
  if (!Number.isSafeInteger(count) || count > 1024) throw new Error("invalid array length");

  let offset = header.next;
  const args = [];
  for (let i = 0; i < count; i++) {
    const lengthLine = readLine(offset);
    if (!lengthLine) return null;
    if (!/^\$(0|[1-9]\d*)$/.test(lengthLine.value)) throw new Error("expected a bulk string");
    const length = Number(lengthLine.value.slice(1));
    if (!Number.isSafeInteger(length) || length > 1024 * 1024) throw new Error("invalid bulk string length");
    const end = lengthLine.next + length;
    if (buffer.length < end + 2) return null;
    if (buffer[end] !== 13 || buffer[end + 1] !== 10) throw new Error("invalid bulk string terminator");
    args.push(buffer.subarray(lengthLine.next, end));
    offset = end + 2;
  }
  return { args, bytesConsumed: offset };
}

export function bulkString(value) {
  return Buffer.concat([Buffer.from(`$${value.length}\r\n`), value, Buffer.from("\r\n")]);
}
