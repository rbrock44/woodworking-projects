import { EMPTY_MESSAGE, encodeMessage } from './message-link';
import { MAX_QR_INCHES, messageQrCode, paddedInches, printedQrCodeSvg, qrCodeSvg } from './qr-code';

const ORIGIN = 'https://example.com';

describe('message QR code', () => {
  it('should print a short message at an inch and a longer one bigger', async () => {
    const short = messageQrCode(ORIGIN, await encodeMessage({ ...EMPTY_MESSAGE, to: 'Jo', message: 'Hi' }))!;
    const long = messageQrCode(ORIGIN, 'A'.repeat(900))!;

    expect(short.inches).toBe(1);
    expect(long.inches).toBeGreaterThan(1);
    expect(long.inches).toBeLessThanOrEqual(MAX_QR_INCHES);
    expect(long.size).toBeGreaterThan(short.size);
  });

  it('should give none when the message is too long to print well, or for any code', () => {
    expect(messageQrCode(ORIGIN, 'A'.repeat(1800))).toBeNull();
    expect(messageQrCode(ORIGIN, 'A'.repeat(9000))).toBeNull();
  });

  it('should draw it with the blank border scanners need, at its printed size', () => {
    const qr = messageQrCode(ORIGIN, 'A1Z')!;
    const corners = [...qr.path.matchAll(/M(\d+) (\d+)/g)].flatMap(([, x, y]) => [Number(x), Number(y)]);

    expect(Math.min(...corners)).toBe(4);
    expect(Math.max(...corners)).toBe(qr.size - 5);
    expect(qrCodeSvg(qr)).toContain(`width="${qr.inches}in"`);
  });

  it('should print it with twice the blank border and squares as big', () => {
    const qr = messageQrCode(ORIGIN, 'A1Z')!;
    const inches = paddedInches(qr);

    expect(inches / (qr.size + 8)).toBeCloseTo(qr.inches / qr.size);
    expect(printedQrCodeSvg(qr, inches)).toContain(`width="${inches}in"`);
    expect(printedQrCodeSvg(qr, inches)).toContain(`viewBox="-4 -4 ${qr.size + 8} ${qr.size + 8}"`);
  });
});
