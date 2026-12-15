// Generic XLSX ZIP preflight for the legacy tools. Unlike the narrow CO template
// importer, this does not require a particular worksheet layout or forbid formulas.
// All checks are local. No dependency or disk extraction is introduced.
const MiB = 1024 * 1024;
export const XLSX_IMPORT_LIMITS = Object.freeze({
  compare: { compressed: 10 * MiB, expanded: 96 * MiB, entry: 48 * MiB, entries: 2048 },
  validator: { compressed: 2 * MiB, expanded: 32 * MiB, entry: 16 * MiB, entries: 1024 },
});
type Limits = { compressed: number; expanded: number; entry: number; entries: number };
const reject = (message = "El archivo XLSX no tiene una estructura ZIP válida."): never => { throw new Error(message); };
const capacity = (): never => reject("El archivo XLSX supera el límite de descompresión segura. Reduce el libro o exporta las hojas necesarias como CSV.");
const decoder = new TextDecoder("utf-8", { fatal: true });
const crcTable = Uint32Array.from({length:256}, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
  return c >>> 0;
});
function crcUpdate(crc: number, data: Uint8Array) {
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return crc;
}
export async function preflightXlsx(buffer: ArrayBuffer, limits: Limits): Promise<void> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length > limits.compressed) capacity();
  if (bytes.length < 22) reject();
  const view = new DataView(buffer);
  const bounds = (at: number, len: number) => { if (!Number.isSafeInteger(at) || !Number.isSafeInteger(len) || at < 0 || len < 0 || at + len > bytes.length) reject(); };
  const u16 = (at: number) => { bounds(at, 2); return view.getUint16(at, true); };
  const u32 = (at: number) => { bounds(at, 4); return view.getUint32(at, true); };
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) { end = i; break; }
  }
  if (end < 0 || u16(end + 4) || u16(end + 6) || u16(end + 8) !== u16(end + 10)) reject();
  const count = u16(end + 10), centralBytes = u32(end + 12), centralStart = u32(end + 16);
  if (!count || count === 65535 || centralStart + centralBytes !== end) reject();
  if (count > limits.entries) capacity();
  let cursor = centralStart, total = 0;
  const names = new Set<string>();
  const entries: { local: number; start: number; stop: number; compressed: number; expanded: number; method: number; crc: number }[] = [];
  for (let i = 0; i < count; i++) {
    bounds(cursor, 46);
    if (cursor + 46 > end || u32(cursor) !== 0x02014b50) reject();
    const flags = u16(cursor + 8), method = u16(cursor + 10), crc = u32(cursor + 16);
    const compressed = u32(cursor + 20), expanded = u32(cursor + 24);
    const n = u16(cursor + 28), extra = u16(cursor + 30), comment = u16(cursor + 32), disk = u16(cursor + 34), local = u32(cursor + 42);
    bounds(cursor + 46, n + extra + comment);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + n));
    cursor += 46 + n + extra + comment;
    if (cursor > end || disk || flags & ~0x080e || ![0, 8].includes(method) || !n || compressed === 0xffffffff || expanded === 0xffffffff) reject();
    const key = name.toLowerCase();
    if (name.startsWith("/") || name.includes("\\") || name.includes("\0") || /^[a-z]:/i.test(name) || name.split("/").some(part => part === "." || part === "..") || names.has(key)) reject();
    names.add(key);
    total += expanded;
    if (expanded > limits.entry || total > limits.expanded) capacity();
    bounds(local, 30);
    if (local >= centralStart || u32(local) !== 0x04034b50 || u16(local + 6) !== flags || u16(local + 8) !== method) reject();
    const localNameLength = u16(local + 26), localExtraLength = u16(local + 28), start = local + 30 + localNameLength + localExtraLength;
    bounds(local + 30, localNameLength + localExtraLength);
    if (decoder.decode(bytes.subarray(local + 30, local + 30 + localNameLength)) !== name) reject();
    bounds(start, compressed);
    let stop = start + compressed;
    if (flags & 8) {
      if (u32(stop) === 0x08074b50 && u32(stop + 4) === crc && u32(stop + 8) === compressed && u32(stop + 12) === expanded) stop += 4;
      if (u32(stop) !== crc || u32(stop + 4) !== compressed || u32(stop + 8) !== expanded) reject();
      stop += 12;
    } else if (u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== expanded) reject();
    if (stop > centralStart) reject();
    entries.push({local,start,stop,compressed,expanded,method,crc});
  }
  if (cursor !== end || !names.has("[content_types].xml") || !names.has("xl/workbook.xml")) reject();
  entries.sort((a,b) => a.local - b.local);
  let offset = 0;
  for (const entry of entries) { if (entry.local !== offset) reject(); offset = entry.stop; }
  if (offset !== centralStart) reject();
  // Do not trust central-directory sizes alone: stream actual output, discard
  // chunks, stop at the declared/safe bound, and verify CRC before ExcelJS.
  for (const entry of entries) {
    const data = bytes.subarray(entry.start, entry.start + entry.compressed);
    let actual = 0, crc = 0xffffffff;
    if (entry.method === 0) {
      actual = data.length; crc = crcUpdate(crc, data);
    } else {
      let stream: DecompressionStream;
      try { stream = new DecompressionStream("deflate-raw"); }
      catch { throw new Error("Este navegador no permite comprobar XLSX de forma segura. Actualiza el navegador o utiliza CSV."); }
      const reader = new Blob([data]).stream().pipeThrough(stream).getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          actual += value.length;
          if (actual > entry.expanded || actual > limits.entry) { await reader.cancel(); capacity(); }
          crc = crcUpdate(crc, value);
        }
      } finally { reader.releaseLock(); }
    }
    if (actual !== entry.expanded || ((crc ^ 0xffffffff) >>> 0) !== entry.crc) reject();
  }
}
