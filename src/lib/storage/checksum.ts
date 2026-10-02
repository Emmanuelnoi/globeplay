/** Stable, type-aware encoding: Date values and undefined must not disappear. */
export function encodeStoredValue(value: unknown): string {
  if (value === undefined) return '["undefined"]';
  if (value === null) return '["null"]';
  if (value instanceof Date) return JSON.stringify(["date", value.getTime()]);
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    const bytes =
      value instanceof ArrayBuffer
        ? new Uint8Array(value)
        : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return JSON.stringify(["bytes", Array.from(bytes)]);
  }
  if (Array.isArray(value))
    return `["array",[${value.map(encodeStoredValue).join(",")}]]`;
  if (typeof value === "object") {
    if (Object.getPrototypeOf(value) !== Object.prototype) {
      throw new Error("Unsupported legacy value; original database retained");
    }
    return `["object",[${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(
        ([key, entry]) =>
          `[${JSON.stringify(key)},${encodeStoredValue(entry)}]`,
      )
      .join(",")}]]`;
  }
  return JSON.stringify([typeof value, String(value)]);
}

export async function checksum(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(encodeStoredValue(value));
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function compareStoredKeys(a: IDBValidKey, b: IDBValidKey): number {
  const first = encodeStoredValue(a);
  const second = encodeStoredValue(b);
  return first < second ? -1 : first > second ? 1 : 0;
}
