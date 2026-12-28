import { QrCode } from './qr-code';

export interface NamedQrCode {
    name: string;
    qr: QrCode;
}

/** Pixels per square, fewer when many codes share an image. */
const SCALE = 12;
/** The most pixels an iPhone draws in one image. */
const MAX_PIXELS = 16_000_000;

// Sizes in a sheet of codes, in squares of a code
const GAP = 8;
const FONT = 5;
const LINE = 6.5;

/** How a sheet of codes is laid out, as near to square as it gets. Sizes are in squares, `scale` is pixels in one. */
export function sheetGrid(count: number, cell: number, label: number): { columns: number; width: number; height: number; scale: number } {
    const columns = Math.ceil(Math.sqrt(count));
    const width = columns * (cell + GAP) + GAP;
    const height = Math.ceil(count / columns) * (cell + label + GAP) + GAP;
    // Whole pixels keep the squares sharp
    const scale = Math.max(1, Math.min(SCALE, Math.floor(Math.sqrt(MAX_PIXELS / (width * height)))));
    return { columns, width, height, scale };
}

/** One code as a PNG. */
export function qrCodePng(document: Document, qr: QrCode): Promise<Blob> {
    const { canvas, context } = whiteCanvas(document, qr.size, qr.size, SCALE);
    context.fill(new Path2D(qr.path));
    return toPng(canvas);
}

/** Every code in one PNG, each under its name. */
export function qrCodeSheetPng(document: Document, codes: NamedQrCode[], fontFamily: string): Promise<Blob> {
    const font = `600 ${FONT}px ${fontFamily}`;
    const cell = Math.max(...codes.map(({ qr }) => qr.size));
    const measuring = whiteCanvas(document, 1, 1, 1).context;
    measuring.font = font;
    const names = codes.map(({ name }) => wrap(name, cell, text => measuring.measureText(text).width));
    const label = Math.max(...names.map(lines => lines.length)) * LINE;
    const { columns, width, height, scale } = sheetGrid(codes.length, cell, label);

    const { canvas, context } = whiteCanvas(document, width, height, scale);
    context.font = font;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    codes.forEach(({ qr }, index) => {
        const left = GAP + index % columns * (cell + GAP);
        const top = GAP + Math.floor(index / columns) * (cell + label + GAP);
        const lines = names[index];
        lines.forEach((line, row) =>
            context.fillText(line, left + cell / 2, top + label - (lines.length - row - 0.5) * LINE, cell));
        context.save();
        context.translate(left + Math.floor((cell - qr.size) / 2), top + label);
        context.fill(new Path2D(qr.path));
        context.restore();
    });
    return toPng(canvas);
}

function wrap(text: string, width: number, measure: (text: string) => number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of text.split(/\s+/)) {
        const longer = line ? `${line} ${word}` : word;
        if (line && measure(longer) > width) {
            lines.push(line);
            line = word;
        } else {
            line = longer;
        }
    }
    return [...lines, line];
}

/** A white canvas drawn on in squares, ready to fill in black. */
function whiteCanvas(document: Document, width: number, height: number, scale: number) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('No canvas to draw on');
    }

    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.scale(scale, scale);
    context.fillStyle = '#000';
    return { canvas, context };
}

function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) =>
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The image could not be made')), 'image/png'));
}
