const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_FILES = 64;
const MAX_FILE_SIZE = 1_000_000;
const MAX_TOTAL_SIZE = 5_000_000;

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function concat(parts: Uint8Array[]) {
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) { result.set(part, offset); offset += part.length; }
  return result;
}
function safePath(path: string) {
  return path.length > 0 && !path.startsWith("/") && !path.includes("\\") &&
    path.split("/").every(part => part && part !== "." && part !== "..");
}

export async function createZip(entries: Record<string, string | Uint8Array>): Promise<Blob> {
  const names = Object.keys(entries);
  if (!names.length || names.length > MAX_FILES) throw new Error("A package must contain 1–64 files.");
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  let total = 0;
  for (const name of names) {
    if (!safePath(name)) throw new Error("Unsafe package path: " + name);
    const filename = encoder.encode(name);
    const value = entries[name];
    const data = typeof value === "string" ? encoder.encode(value) : value;
    total += data.length;
    if (data.length > MAX_FILE_SIZE || total > MAX_TOTAL_SIZE) throw new Error("Package exceeds the Workshop size limit.");
    const crc = crc32(data);
    const local = new Uint8Array(30 + filename.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true); lv.setUint16(26, filename.length, true);
    local.set(filename, 30); local.set(data, 30 + filename.length);
    locals.push(local);
    const central = new Uint8Array(46 + filename.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, filename.length, true); cv.setUint32(42, offset, true);
    central.set(filename, 46); centrals.push(central);
    offset += local.length;
  }
  const centralBytes = concat(centrals);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, names.length, true);
  ev.setUint16(10, names.length, true); ev.setUint32(12, centralBytes.length, true);
  ev.setUint32(16, offset, true);
  return new Blob([concat([...locals, centralBytes, end])], { type: "application/zip" });
}

export async function readZipRaw(buffer: ArrayBuffer): Promise<Record<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let endOffset = -1;
  for (let i = Math.max(0, bytes.length - 65_557); i <= bytes.length - 22; i++) {
    if (view.getUint32(i, true) === 0x06054b50) endOffset = i;
  }
  if (endOffset < 0) throw new Error("This is not a valid ZIP package.");
  const count = view.getUint16(endOffset + 10, true);
  let cursor = view.getUint32(endOffset + 16, true);
  if (!count || count > MAX_FILES) throw new Error("Package has an invalid number of files.");
  const result: Record<string, Uint8Array> = {};
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Corrupt ZIP directory.");
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const size = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!safePath(name) || name.endsWith("/") || Object.hasOwn(result, name)) throw new Error("Package contains an unsafe or duplicate file path.");
    if (size > MAX_FILE_SIZE || (total += size) > MAX_TOTAL_SIZE) throw new Error("Package exceeds the Workshop size limit.");
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Corrupt ZIP file entry.");
    const localName = view.getUint16(localOffset + 26, true);
    const localExtra = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localName + localExtra;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    let data: Uint8Array;
    if (method === 0) data = compressed;
    else if (method === 8 && "DecompressionStream" in globalThis) {
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
      data = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error("This ZIP compression method is not supported.");
    if (data.length !== size) throw new Error("Package entry size does not match its directory.");
    result[name] = data;
  }
  return result;
}

export async function readZip(buffer: ArrayBuffer): Promise<Record<string, string>> {
  const raw = await readZipRaw(buffer);
  return Object.fromEntries(Object.entries(raw).map(([name, data]) => [name, decoder.decode(data)]));
}
