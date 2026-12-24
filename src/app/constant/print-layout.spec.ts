import { sheetLayout, tagLayout } from './print-layout';

const NAME = 'The Smith Family';

describe('print layout', () => {
  it('should scale the code and the name together', () => {
    expect(tagLayout('normal', 1.2, 3, NAME)).toEqual({ code: 1.2, width: null, font: 12 });
    expect(tagLayout('large', 1.2, 3, NAME)).toEqual({ code: 1.2 * 1.5, width: null, font: 18 });
    expect(tagLayout('extra-large', 1.2, 3, NAME)).toEqual({ code: 2.4, width: null, font: 24 });
  });

  it('should fill the page with one copy, and share it between more', () => {
    const sizes = [1, 2, 4, 12].map(copies => tagLayout('fill', 1.2, copies, NAME));

    expect(sizes[0].code).toBeGreaterThan(7);
    expect(sizes[2].width).toBe(3.375);
    sizes.slice(1).forEach((size, index) => expect(size.code).toBeLessThan(sizes[index].code));
    sizes.forEach(size => expect(size.code).toBeLessThanOrEqual(size.width!));
  });

  it('should leave room for a long name', () => {
    expect(tagLayout('fill', 1.2, 2, `${'Smith '.repeat(30)}`).code).toBeLessThan(tagLayout('fill', 1.2, 2, NAME).code);
  });

  it('should count how many tags of a size fill a page', () => {
    const normal = sheetLayout('normal', 1.2, NAME);
    const large = sheetLayout('extra-large', 1.2, NAME);

    expect(normal).toEqual({ layout: { code: 1.2, width: 7.75 / 4 - 0.5, font: 12 }, copies: 16 });
    expect(large.layout.code).toBe(2.4);
    expect(large.copies).toBeLessThan(normal.copies);
    expect(sheetLayout('normal', 1.2, `${'Smith '.repeat(30)}`).copies).toBeLessThan(normal.copies);
    expect(sheetLayout('normal', 1.2, 'Featherstonehaugh-Smith').layout.width).toBeGreaterThan(normal.layout.width!);
  });

  it('should print at normal size when the copies need more than a page', () => {
    expect(tagLayout('fill', 2, 100, NAME)).toEqual(tagLayout('normal', 2, 100, NAME));
  });
});
