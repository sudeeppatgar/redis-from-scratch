// Hex keys let Map compare the contents of binary keys rather than Buffer objects.
export class Store {
  constructor() {
    this.values = new Map();
  }

  set(key, value) {
    this.values.set(key.toString("hex"), Buffer.from(value));
  }

  get(key) {
    return this.values.get(key.toString("hex"));
  }

  delete(key) {
    return this.values.delete(key.toString("hex"));
  }

  exists(key) {
    return this.values.has(key.toString("hex"));
  }
}
