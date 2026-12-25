/**
 * A minimal ZIP writer (stored, no compression) for "Descarregar tudo": one
 * file instead of five downloads, which browsers stop to ask about and phones
 * lose. The pictures are PNG already, so compressing again would gain nothing.
 */

export interface ZipEntry { name: string; data: Uint8Array }

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

export function crc32(data: Uint8Array): number {
    let c = 0xffffffff;
    for (const byte of data) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** Little-endian record from [value, bytes] pairs. */
function record(fields: [number, 2 | 4][]): Uint8Array {
    const out = new DataView(new ArrayBuffer(fields.reduce((n, [, size]) => n + size, 0)));
    let at = 0;
    for (const [value, size] of fields) {
        if (size === 2) out.setUint16(at, value, true);
        else out.setUint32(at, value, true);
        at += size;
    }
    return new Uint8Array(out.buffer);
}

function dosStamp(date: Date): [time: number, day: number] {
    return [
        (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
        ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    ];
}

const UTF8_NAMES = 0x0800;

export function zip(entries: ZipEntry[], now: Date = new Date()): Uint8Array<ArrayBuffer> {
    const [time, day] = dosStamp(now);
    const body: Uint8Array[] = [];
    const directory: Uint8Array[] = [];
    let offset = 0;
    for (const { name, data } of entries) {
        const file = new TextEncoder().encode(name);
        const shared: [number, 2 | 4][] = [[20, 2], [UTF8_NAMES, 2], [0, 2], [time, 2], [day, 2], [crc32(data), 4], [data.length, 4], [data.length, 4], [file.length, 2], [0, 2]];
        const local = record([[0x04034b50, 4], ...shared]);
        body.push(local, file, data);
        directory.push(record([[0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]]), file);
        offset += local.length + file.length + data.length;
    }
    const size = directory.reduce((n, part) => n + part.length, 0);
    const end = record([[0x06054b50, 4], [0, 2], [0, 2], [entries.length, 2], [entries.length, 2], [size, 4], [offset, 4], [0, 2]]);
    const parts = [...body, ...directory, end];
    const out = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
    let at = 0;
    for (const part of parts) { out.set(part, at); at += part.length; }
    return out;
}
