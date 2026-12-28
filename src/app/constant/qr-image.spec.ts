import { sheetGrid } from './qr-image';

describe('sheet of QR codes', () => {
  it('should lay codes out close to square', () => {
    expect(sheetGrid(1, 60, 7).columns).toBe(1);
    expect(sheetGrid(4, 60, 7).columns).toBe(2);
    expect(sheetGrid(10, 60, 7).columns).toBe(4);
  });

  it('should stay within what a phone can draw, with squares still big enough to scan', () => {
    const { width, height, scale } = sheetGrid(100, 127, 13);
    expect(width * height * scale ** 2).toBeLessThanOrEqual(16_777_216);
    expect(scale).toBeGreaterThanOrEqual(2);
  });
});
