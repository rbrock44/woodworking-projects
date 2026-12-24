import qrcode from 'qrcode-generator';
import { messageUrl } from './message-link';

export interface QrCode {
    /** Squares along one side, the blank border scanners need included. */
    size: number;
    /** An SVG path of the dark squares, one unit each. */
    path: string;
    /** How wide to print it so a phone reads it comfortably. */
    inches: number;
}

/** Blank squares every QR code needs on each side. */
const QUIET_ZONE = 4;
/** Blank squares added on each side in print, on top of the quiet zone. */
const PRINT_PADDING = 4;
/** Printed width of one square: phones manage less, but not on every printer, paper and curved gift. */
const SQUARE_MM = 0.4;
const MIN_INCHES = 1;
/** The biggest code offered; a message needing more has to be shortened. */
export const MAX_QR_INCHES = 2;

/** The code for a message's link, or null when it's too long to print at a sensible size. */
export function messageQrCode(origin: string, code: string): QrCode | null {
    const qr = qrcode(0, 'M');
    qr.addData(messageUrl(origin, ''), 'Byte');
    // Written in the smaller character set, which the message's code is made to fit
    qr.addData(code, 'Alphanumeric');
    try {
        qr.make();
    } catch {
        return null; // more than any QR code holds
    }

    const count = qr.getModuleCount();
    const size = count + QUIET_ZONE * 2;
    const inches = Math.max(MIN_INCHES, Math.ceil(size * SQUARE_MM / 25.4 * 20) / 20);
    if (inches > MAX_QR_INCHES) {
        return null;
    }

    let path = '';
    for (let row = 0; row < count; row++) {
        for (let column = 0; column < count; column++) {
            if (qr.isDark(row, column)) {
                path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
            }
        }
    }

    return { size, path, inches };
}

/** How wide the code prints with its extra blank border, its squares as big as without. */
export function paddedInches(qr: QrCode): number {
    return qr.inches * (qr.size + PRINT_PADDING * 2) / qr.size;
}

/** The code for a printed tag, `inches` wide with its extra blank border. */
export function printedQrCodeSvg(qr: QrCode, inches: number): string {
    return qrCodeSvg({ ...qr, inches }, PRINT_PADDING);
}

/** The code as a standalone SVG file, at its printed size. */
export function qrCodeSvg(qr: QrCode, padding = 0): string {
    const size = qr.size + padding * 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${qr.inches}in" height="${qr.inches}in" viewBox="${-padding} ${-padding} ${size} ${size}" shape-rendering="crispEdges">`
        + `<path fill="#fff" d="M${-padding} ${-padding}h${size}v${size}h${-size}z"/><path fill="#000" d="${qr.path}"/></svg>`;
}
