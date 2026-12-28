import { crc32, zipFiles } from './zip';

describe('zip', () => {
  const data = new TextEncoder().encode('123456789');

  it('should checksum as zip readers do', () => {
    expect(crc32(data)).toBe(0xcbf43926);
  });

  it('should list every file, pointing at where each one starts', async () => {
    const zip = new DataView(await zipFiles([{ name: 'Zoë.png', data }, { name: 'b.png', data }]).arrayBuffer());
    const end = zip.byteLength - 22;
    expect(zip.getUint32(end, true)).toBe(0x06054b50);
    expect(zip.getUint16(end + 10, true)).toBe(2);

    let entry = zip.getUint32(end + 16, true);
    for (let i = 0; i < 2; i++) {
      expect(zip.getUint32(entry, true)).toBe(0x02014b50);
      expect(zip.getUint32(entry + 24, true)).toBe(data.length);
      expect(zip.getUint32(zip.getUint32(entry + 42, true), true)).toBe(0x04034b50);
      entry += 46 + zip.getUint16(entry + 28, true);
    }
    expect(entry).toBe(end);
  });
});
