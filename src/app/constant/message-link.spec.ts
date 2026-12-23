import { EMPTY_MESSAGE, MessageContent, bytesToText, decodeMessage, encodeMessage, messageUrl, photoRef, photosAtRefs, textToBytes } from './message-link';
import { photoPlaces } from './project-url';

const image = (name: string, folder: string) => ({ name, desc: '', url: `https://example.com/${folder}/${name}.jpg` });
const places = [...photoPlaces([
  {
    year: '2026',
    projects: [
      { name: 'Christmas', images: [image('20261215_2200', 'christmas'), image('20261215_2201', 'christmas')] },
      { name: 'Office Shelf', images: [image('20261215_2200', 'office-shelf')] },
    ],
    images: [image('20260101_1200', 'loose')],
  },
]).values()];

const MESSAGE: MessageContent = {
  to: 'The Smith Family',
  message: 'Made for your table, from African Mahogany.\n\nThe Mahogany came from a garage in Marion, IL.\n\nMerry Christmas! Café 🎄',
  photos: places.slice(0, 2).map(photoRef),
};

describe('message links', () => {
  // These stand for codes already printed on gifts. If one fails, fix the reader; never update the code.
  it('should keep opening codes that are already printed', async () => {
    expect(await decodeMessage('AXG98J7KNT123A9Y9RKO6T27M8IOAYOST0+-BLB7YJNLUJTVJO$81BIJQ1C7OQU1/P0A-J15144$.JVP1C231B/SDMICADT44HF6IP06ME-UCEBB+-W$T$VF2K0X-SLYLRU9RZDNV$VFH7SUU.KDC+7X0+ZW4EH0K6WM-U4H5-8CDY$X43G4ELFF9DJC3+JNXVWBRKBJ$C908AYX-MFLFQPOL/IA0S-MZZ')).toEqual(MESSAGE);
    expect(await decodeMessage('BVDBDV4F0GYWE71W2Z')).toEqual({ ...EMPTY_MESSAGE, to: 'Jo', message: 'Hi', photos: ['a00'] });
    expect(photosAtRefs(places, ['20261215_22002f'])).toEqual([places.find(place => place.project === 'Office Shelf')]);
  });

  it('should read back what it wrote', async () => {
    expect(await decodeMessage(await encodeMessage(MESSAGE))).toEqual(MESSAGE);

    const short = { ...EMPTY_MESSAGE, to: 'Jo', message: 'Hi', photos: ['a00'] };
    expect(await decodeMessage(await encodeMessage(short))).toEqual(short);

    const long = { ...MESSAGE, message: 'A long message, line by line.\n'.repeat(200).trim() };
    expect(await decodeMessage(await encodeMessage(long))).toEqual(long);
  });

  it('should only use characters that fit a QR code\'s smaller set and end in a letter', async () => {
    expect(await encodeMessage(MESSAGE)).toMatch(/^[AB][0-9A-Z$+\-./]+Z$/);
  });

  it('should turn any bytes into text and back', () => {
    for (const length of [0, 1, 2, 3, 256, 257]) {
      const bytes = Uint8Array.from({ length }, (_, i) => 255 - i % 256);
      expect(textToBytes(bytesToText(bytes))).toEqual(bytes);
    }
    expect(textToBytes('//')).toBeNull();
    expect(textToBytes('a00')).toBeNull();
    expect(textToBytes('0')).toBeNull();
  });

  it('should refuse a code that is missing, cut short or made up', async () => {
    const code = await encodeMessage(MESSAGE);
    for (const bad of ['', 'Z', 'AZ', code.slice(0, -1), code.slice(0, 40) + 'Z', `C${code.slice(1)}`, 'A000000Z', 'hello']) {
      expect(await decodeMessage(bad), bad).toBeNull();
    }

    for (let i = 0; i < code.length; i++) {
      expect(await decodeMessage(code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1)), `letter ${i} changed`).toBeNull();
    }
  });

  it("should put the code after the page's own address", () => {
    expect(messageUrl('https://example.com', 'A1Z')).toBe('https://example.com/message/#A1Z');
  });
});

describe('message photos', () => {
  it('should tell apart photos that share a name', () => {
    expect(places.length).toBe(4);
    for (const place of places) {
      expect(photosAtRefs(places, [photoRef(place)])).toEqual([place]);
    }
  });

  it('should keep the order given and leave out photos that are gone', () => {
    const refs = [places[1], places[0]].map(photoRef);
    expect(photosAtRefs(places, [refs[0], '20200101_1200zz', refs[1]])).toEqual([places[1], places[0]]);
  });

  it('should still find a photo whose project was renamed', () => {
    const [renamed] = photoPlaces([{ year: '2026', projects: [{ name: 'Holiday Gifts', images: [image('20261215_2201', 'christmas')] }] }]).values();
    expect(photosAtRefs([renamed], [photoRef(places.find(place => place.image.name === '20261215_2201')!)])).toEqual([renamed]);
  });
});
