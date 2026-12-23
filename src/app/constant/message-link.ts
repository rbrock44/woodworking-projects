import { PhotoPlace } from '../type/project.type';
import { MESSAGE_SEGMENT, projectPath } from './project-url';

/** A personal message for a gift. It lives only in its link: nothing is stored on the site. */
export interface MessageContent {
    /** Who it's for: 'The Smith Family'. */
    to: string;
    message: string;
    /** Which photos to show, as `photoRef` writes them. */
    photos: string[];
}

export const EMPTY_MESSAGE: MessageContent = { to: '', message: '', photos: [] };

// PRINTED CODES DEPEND ON EVERYTHING BELOW. A QR code already on a gift can't be changed, so a link made by any
// version of this file has to open forever. To change the format, add a new format letter and keep reading the old ones.

/** The first letter of a link's code says how the rest is packed. */
const FORMAT_DEFLATED = 'A';
const FORMAT_PLAIN = 'B';
/** Ends every code, so one cut short is noticed and a messaging app has no trailing punctuation to trim. */
const END = 'Z';

const FIELD_SEPARATOR = '\u001f';
const PHOTO_SEPARATOR = '\u001e';

/**
 * Characters that are both safe after a `#` and in a QR code's alphanumeric set, which takes 5.5 bits a character
 * instead of 8. 41 of them, since 41^3 is just enough to hold two bytes in three characters.
 */
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$+-./';
const BASE = ALPHABET.length;

export function bytesToText(bytes: Uint8Array): string {
    let text = '';
    for (let i = 0; i < bytes.length; i += 2) {
        const pair = i + 1 < bytes.length;
        let value = pair ? bytes[i] * 256 + bytes[i + 1] : bytes[i];
        for (let digit = 0; digit < (pair ? 3 : 2); digit++) {
            text += ALPHABET[value % BASE];
            value = Math.floor(value / BASE);
        }
    }

    return text;
}

/** The bytes `bytesToText` wrote, or null for text it never writes. */
export function textToBytes(text: string): Uint8Array<ArrayBuffer> | null {
    const bytes: number[] = [];
    for (let i = 0; i < text.length; i += 3) {
        const digits = [...text.slice(i, i + 3)].map(character => ALPHABET.indexOf(character));
        const value = digits.reduceRight((total, digit) => total * BASE + digit, 0);
        if (digits.includes(-1) || digits.length === 1 || value > (digits.length === 3 ? 0xffff : 0xff)) {
            return null;
        }
        bytes.push(...(digits.length === 3 ? [value >> 8, value & 0xff] : [value]));
    }

    return new Uint8Array(bytes);
}

const CHECK_LENGTH = 2;

/** Two characters worked out from the rest of the code, so one that got changed or cut is refused, not half shown. */
function checkOf(text: string): string {
    let sum = 0;
    for (const character of text) {
        sum = (sum * 31 + character.charCodeAt(0)) % (BASE * BASE);
    }

    return ALPHABET[sum % BASE] + ALPHABET[Math.floor(sum / BASE)];
}

/** A finished code: format letter, packed bytes, check, end letter. */
function sealed(format: string, bytes: Uint8Array): string {
    const code = format + bytesToText(bytes);
    return code + checkOf(code) + END;
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream): Promise<Uint8Array<ArrayBuffer>> {
    const writer = stream.writable.getWriter();
    // Bad data fails the read below too; unhandled here it would be reported twice
    const written = Promise.all([writer.write(bytes), writer.close()]).catch(() => undefined);
    const reader = stream.readable.getReader();
    const result: number[] = [];
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
        for (const byte of chunk.value) {
            result.push(byte);
        }
    }
    await written;

    return new Uint8Array(result);
}

/** The part of a message's link after the `#`. */
export async function encodeMessage(content: MessageContent): Promise<string> {
    const clean = (text: string) => text.trim().replace(/\r\n?/g, '\n').replace(/[\u001e\u001f]/g, ' ');
    const text = [
        clean(content.to),
        clean(content.message),
        content.photos.join(PHOTO_SEPARATOR),
    ].join(FIELD_SEPARATOR);
    const plain = new TextEncoder().encode(text);

    if (typeof CompressionStream !== 'undefined') {
        const deflated = await pipe(plain, new CompressionStream('deflate-raw'));
        if (deflated.length < plain.length) {
            return sealed(FORMAT_DEFLATED, deflated);
        }
    }

    return sealed(FORMAT_PLAIN, plain);
}

/** The message in a link's code, or null when the code is missing, cut short or otherwise not one. */
export async function decodeMessage(code: string): Promise<MessageContent | null> {
    const format = code[0];
    const body = code.slice(0, -CHECK_LENGTH - END.length);
    if (body === '' || code !== body + checkOf(body) + END || (format !== FORMAT_DEFLATED && format !== FORMAT_PLAIN)) {
        return null;
    }

    const packed = textToBytes(body.slice(1));
    if (!packed) {
        return null;
    }

    try {
        const bytes = format === FORMAT_DEFLATED ? await pipe(packed, new DecompressionStream('deflate-raw')) : packed;
        const [to = '', message = '', photos = ''] =
            new TextDecoder('utf-8', { fatal: true }).decode(bytes).split(FIELD_SEPARATOR);
        return { to, message, photos: photos.split(PHOTO_SEPARATOR).filter(Boolean) };
    } catch {
        return null;
    }
}

/** A message's address; the trailing slash is the page's real URL on GitHub Pages, saving the phone a redirect. */
export function messageUrl(origin: string, code: string): string {
    return `${origin}/${MESSAGE_SEGMENT}/#${code}`;
}

const HASH_LENGTH = 2;

/** Two characters standing for where a photo lives, enough to tell apart the few photos that share a name. */
function placeHash(place: PhotoPlace): string {
    let hash = 0;
    for (const character of projectPath(place.year, place.project)) {
        hash = (hash * 31 + character.charCodeAt(0)) % 1296;
    }

    return hash.toString(36).padStart(HASH_LENGTH, '0');
}

/** A photo in a message: its file name, then a hash of its project, as a few names are used in more than one. */
export function photoRef(place: PhotoPlace): string {
    return place.image.name + placeHash(place);
}

/**
 * The photos `refs` name, in that order. The name alone is enough when its project has since been renamed, so old
 * codes keep working; a photo that's gone is left out.
 */
export function photosAtRefs(places: Iterable<PhotoPlace>, refs: string[]): PhotoPlace[] {
    const byName = new Map<string, PhotoPlace[]>();
    for (const place of places) {
        byName.set(place.image.name, [...(byName.get(place.image.name) ?? []), place]);
    }

    return refs.flatMap(ref => {
        const named = byName.get(ref.slice(0, -HASH_LENGTH)) ?? [];
        const place = named.find(place => photoRef(place) === ref) ?? named[0];
        return place ? [place] : [];
    });
}
