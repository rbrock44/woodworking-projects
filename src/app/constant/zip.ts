export interface ZipFile {
    name: string;
    data: Uint8Array;
}

/** Names are UTF-8. */
const UTF8_FLAG = 0x0800;
const VERSION = 20;

/** A zip of files as they are, uncompressed: PNGs don't get any smaller. */
export function zipFiles(files: ZipFile[], modified = new Date()): Blob {
    const time = modified.getHours() << 11 | modified.getMinutes() << 5 | modified.getSeconds() >> 1;
    const day = (modified.getFullYear() - 1980) << 9 | (modified.getMonth() + 1) << 5 | modified.getDate();
    const contents: Uint8Array[] = [];
    const directory: Uint8Array[] = [];
    let offset = 0;

    for (const file of files) {
        const name = new TextEncoder().encode(file.name);
        // Shared by the file's own header and its line in the directory: flags, stored, date, checksum, sizes, name length
        const details = bytes([UTF8_FLAG, 2], [0, 2], [time, 2], [day, 2], [crc32(file.data), 4],
            [file.data.length, 4], [file.data.length, 4], [name.length, 2], [0, 2]);
        const header = [bytes([0x04034b50, 4], [VERSION, 2]), details, name, file.data];
        contents.push(...header);
        directory.push(bytes([0x02014b50, 4], [VERSION, 2], [VERSION, 2]), details,
            bytes([0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), name);
        offset += byteLength(header);
    }

    const end = bytes([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2],
        [byteLength(directory), 4], [offset, 4], [0, 2]);
    return new Blob([...contents, ...directory, end] as BlobPart[], { type: 'application/zip' });
}

/** Numbers, each with how many bytes it takes, smallest byte first. */
function bytes(...fields: [value: number, length: number][]): Uint8Array {
    return new Uint8Array(fields.flatMap(([value, length]) =>
        Array.from({ length }, (_, index) => value >>> index * 8 & 0xff)));
}

function byteLength(parts: Uint8Array[]): number {
    return parts.reduce((total, part) => total + part.length, 0);
}

export function crc32(data: Uint8Array): number {
    let crc = ~0;
    for (const byte of data) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) {
            crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0);
        }
    }
    return ~crc >>> 0;
}
