export type PrintSize = 'normal' | 'large' | 'extra-large' | 'fill';

export const PRINT_SIZES: { value: PrintSize; label: string }[] = [
    { value: 'normal', label: 'Normal' },
    { value: 'large', label: 'Large (1.5x)' },
    { value: 'extra-large', label: 'Extra large (2x)' },
    { value: 'fill', label: 'Stretch to fill the page' },
];

/** How one printed tag is drawn, in inches but for its text. */
export interface TagLayout {
    /** Width of the code. */
    code: number;
    /** Width the tag takes up, null when it's only as wide as what's in it. */
    width: number | null;
    /** Size of the name above the code, in points. */
    font: number;
}

/**
 * The room for tags on a sheet of Letter or A4, whichever has less, inside the page margin in styles.scss: a page can't
 * tell what paper it will print on.
 */
const PAGE_WIDTH = 7.75;
const PAGE_HEIGHT = 10.45;
/** Blank paper between two tags: both their margins in styles.scss. */
const GAP = 0.5;

const NORMAL_FONT = 12;
const MAX_FONT = 40;
/** The name's line height in styles.scss. */
const LINE_HEIGHT = 1.3;
/** Generous letter widths, as a share of the font size, so a name doesn't take more lines than planned for. */
const SMALL_LETTER = 0.62;
const OTHER_LETTER = 0.8;
const STEP = 0.05;

const SCALES = { normal: 1, large: 1.5, 'extra-large': 2 };

/** How to print a code that reads well at `inches`; it's never made smaller than that. */
export function tagLayout(size: PrintSize, inches: number, copies: number, name: string): TagLayout {
    if (size === 'fill') {
        return fillLayout(inches, copies, name) ?? tagLayout('normal', inches, copies, name);
    }

    return { code: inches * SCALES[size], width: null, font: NORMAL_FONT * SCALES[size] };
}

/** As many tags of a size as one page holds, spread evenly across it. */
export function sheetLayout(size: Exclude<PrintSize, 'fill'>, inches: number, name: string): { layout: TagLayout; copies: number } {
    const { code, font } = tagLayout(size, inches, 1, name);
    const longestWord = Math.max(...name.split(/\s+/).map(textWidth)) * font / 72;
    const columns = Math.max(1, Math.floor(PAGE_WIDTH / (Math.max(code, longestWord) + GAP)));
    const width = PAGE_WIDTH / columns - GAP;
    const rows = Math.max(1, Math.floor(PAGE_HEIGHT / (code + nameHeight(name, font, width) + GAP)));
    return { layout: { code, width, font }, copies: columns * rows };
}

/** The biggest tags that get every copy onto one page, null when they don't fit on one. */
function fillLayout(inches: number, copies: number, name: string): TagLayout | null {
    let best: TagLayout | null = null;
    for (let columns = 1; columns <= copies; columns++) {
        const width = PAGE_WIDTH / columns - GAP;
        const height = PAGE_HEIGHT / Math.ceil(copies / columns) - GAP;
        const smallest = Math.max(inches, best ? best.code + STEP : 0);
        for (let code = Math.min(width, height); code >= smallest; code -= STEP) {
            const font = Math.min(NORMAL_FONT * code / inches, MAX_FONT);
            if (code + nameHeight(name, font, width) <= height) {
                best = { code, width, font };
                break;
            }
        }
    }
    return best;
}

function nameHeight(name: string, font: number, width: number): number {
    const lineWidth = width * 72 / font;
    let lines = 1;
    let used = 0;
    for (const word of name.split(/\s+/)) {
        const wordWidth = textWidth(word);
        if (used > 0 && used + SMALL_LETTER + wordWidth > lineWidth) {
            lines++;
            used = 0;
        }
        used += (used > 0 ? SMALL_LETTER : 0) + wordWidth;
        while (used > lineWidth) { // a word too long for a line breaks
            lines++;
            used -= lineWidth;
        }
    }
    return lines * font * LINE_HEIGHT / 72;
}

function textWidth(text: string): number {
    return [...text].reduce((width, letter) => width + (/[a-z0-9]/.test(letter) ? SMALL_LETTER : OTHER_LETTER), 0);
}
