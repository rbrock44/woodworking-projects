import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageBuilderComponent } from './message-builder.component';
import { decodeMessage, photosAtRefs } from '../../constant/message-link';
import { photoPlaces } from '../../constant/project-url';
import { SavedMessagesService } from '../../services/saved-messages.service';

const image = (name: string, desc = '') => ({ name, desc, url: `https://example.com/${name}.jpg` });
const PLACES = photoPlaces([
  { year: '2026', projects: [{ name: 'Christmas', images: [image('20261215_2200', 'Boxwood peeler'), image('20261215_2201')] }] },
  { year: '2024', projects: [], images: [image('20240101_1200')] },
]);
const [PEELER, SECOND, LOOSE] = [...PLACES.values()];

describe('MessageBuilderComponent', () => {
  let fixture: ComponentFixture<MessageBuilderComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    localStorage.removeItem('saved-messages');
    fixture = TestBed.createComponent(MessageBuilderComponent);
    fixture.componentRef.setInput('photoPlaces', PLACES);
    fixture.detectChanges();
    element = fixture.nativeElement;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem('saved-messages');
  });

  const button = (name: string) => [...element.querySelectorAll<HTMLButtonElement>('button')]
    .find(button => (button.getAttribute('aria-label') ?? button.textContent!.trim()).startsWith(name))!;

  function type(label: string, value: string): void {
    const field = [...element.querySelectorAll('label')].find(field => field.textContent!.trim().startsWith(label))!
      .querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function click(name: string): void {
    button(name).click();
    fixture.detectChanges();
  }

  async function codeReady(): Promise<string> {
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(fixture.componentInstance.code()).not.toBeNull();
    });
    fixture.detectChanges();
    return fixture.componentInstance.code()!;
  }

  async function fill(): Promise<string> {
    type('To', 'The Smith Family');
    type('Message', 'Merry Christmas');
    click('Christmas, 2026');
    element.querySelectorAll<HTMLButtonElement>('.pick').forEach(pick => pick.click());
    fixture.detectChanges();
    return codeReady();
  }

  it('should say what is missing and offer no code until it is there', () => {
    expect(element.querySelector('.hint')!.textContent).toContain("who it's for, a message, a photo");
    expect(element.querySelector('.code')).toBeNull();
    expect(document.querySelector('.print-tag')).toBeNull();
  });

  it('should make a code holding the words and the photos in the order picked', async () => {
    const content = await decodeMessage(await fill());

    expect(content).toMatchObject({ to: 'The Smith Family', message: 'Merry Christmas' });
    expect(photosAtRefs(PLACES.values(), content!.photos)).toEqual([PEELER, SECOND]);
    expect(element.querySelector('.code')).not.toBeNull();
  });

  it('should reorder and remove photos', async () => {
    await fill();
    click('Move photo 2 earlier');
    expect(fixture.componentInstance.selected()).toEqual([SECOND, PEELER]);
    click('Remove photo 1');
    expect(fixture.componentInstance.selected()).toEqual([PEELER]);
  });

  it('should drag a photo into another place, and leave the order alone once let go', async () => {
    await fill();
    const list = element.querySelector<HTMLElement>('.selected')!;
    list.setPointerCapture = () => undefined; // jsdom has neither this nor a layout to find what's under the pointer
    let under: Element | null = null;
    document.elementFromPoint = () => under;
    const send = (type: string, target: Element) => {
      target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }));
      fixture.detectChanges();
    };

    send('pointerdown', list.children[0].querySelector('img')!);
    under = list.children[1].querySelector('img');
    send('pointermove', list);
    expect(fixture.componentInstance.selected()).toEqual([SECOND, PEELER]);

    send('pointerup', list);
    under = list.children[0];
    send('pointermove', list);
    expect(fixture.componentInstance.selected()).toEqual([SECOND, PEELER]);
    delete (document as Partial<Document>).elementFromPoint;
  });

  it('should find photos by description and list photos in no project under their year', () => {
    expect(button('Photos in no project, 2024')).toBeTruthy();
    fixture.componentInstance.photoSearch.set('boxwood');
    fixture.detectChanges();
    expect(fixture.componentInstance.albums().flatMap(album => album.places)).toEqual([PEELER]);
    expect(LOOSE.project).toBeNull();
  });

  it('should print only the name and the code, and take them away when left', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await fill();
    click('Print');

    const tags = document.querySelectorAll('body > .print-tags > .print-tag');
    expect(print).toHaveBeenCalledOnce();
    expect(tags.length).toBe(1);
    expect(tags[0].textContent).toBe('The Smith Family');
    expect(tags[0].querySelector('svg')!.getAttribute('width')).toMatch(/^[\d.]+in$/);

    fixture.destroy();
    expect(document.querySelector('.print-tag')).toBeNull();
  });

  it('should print as many copies as asked for, from 1 to the most allowed', async () => {
    await fill();
    const printed = () => document.querySelectorAll('body > .print-tags > .print-tag').length;
    const copies = element.querySelector<HTMLInputElement>('.print-option input')!;

    type('Copies', '12');
    expect(printed()).toBe(12);
    expect(document.querySelectorAll('.print-tag svg').length).toBe(12);

    type('Copies', '5000');
    expect(printed()).toBe(fixture.componentInstance.maxCopies);

    type('Copies', '');
    expect(copies.value).toBe('');
    expect(printed()).toBe(1);
    copies.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(copies.value).toBe('1');
  });

  it('should print as many as fill the paper, and go back to the copies typed', async () => {
    await fill();
    const printed = () => document.querySelectorAll('.print-tag').length;
    const copies = element.querySelector<HTMLInputElement>('.print-option input')!;
    const pick = (size: string) => {
      const select = element.querySelector<HTMLSelectElement>('.print-option select')!;
      select.value = size;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    const fillPaper = () => element.querySelector<HTMLInputElement>('.print-option input[type=checkbox]');
    type('Copies', '3');

    fillPaper()!.click();
    fixture.detectChanges();
    const full = printed();
    expect(full).toBeGreaterThan(6);
    expect(copies.value).toBe(`${full}`);
    expect(copies.disabled).toBe(true);

    pick('extra-large');
    expect(printed()).toBeLessThan(full);

    pick('fill');
    expect(fillPaper()).toBeNull();
    expect(printed()).toBe(3);

    pick('normal');
    fillPaper()!.click();
    fixture.detectChanges();
    expect(copies.value).toBe('3');
    expect(copies.disabled).toBe(false);
    expect(printed()).toBe(3);
  });

  it('should print at the size picked, and say when copies are too many to stretch', async () => {
    await fill();
    const width = () => parseFloat(document.querySelector('.print-tag svg')!.getAttribute('width')!);
    const pick = (size: string) => {
      const select = element.querySelector<HTMLSelectElement>('.print-option select')!;
      select.value = size;
      select.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    };
    const normal = width();

    pick('extra-large');
    expect(width()).toBe(normal * 2);
    pick('fill');
    expect(width()).toBeGreaterThan(7);
    expect(element.querySelector('[role=status] .hint')!.textContent).toContain(`Prints ${fixture.componentInstance.printedInches()} in`);
    expect(element.querySelector('.warning')).toBeNull();

    type('Copies', '100');
    expect(width()).toBe(normal);
    expect(element.querySelector('.warning')!.textContent).toContain('normal size');
  });

  it('should warn instead of making a code when the message is too long', async () => {
    await fill();
    // Random words, as repeated ones pack down to nothing
    type('Message', Array.from({ length: 700 }, (_, i) => (i * 7919 % 100003).toString(36)).join(' '));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(element.querySelector('.warning')).not.toBeNull();
    });
    expect(element.querySelector('.code')).toBeNull();
    expect(document.querySelector('.print-tag')).toBeNull();
  });

  it('should remember a printed message and fill it in again', async () => {
    vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await fill();
    click('Print');
    type('To', 'Someone else');
    click('Remove photo 1');

    click('Use again');
    await vi.waitFor(() => expect(fixture.componentInstance.text().to).toBe('The Smith Family'));
    expect(fixture.componentInstance.selected()).toEqual([PEELER, SECOND]);

    fixture.detectChanges();
    click('Remove: The Smith Family');
    expect(fixture.componentInstance.saved()).toEqual([]);
  });

  describe('downloading several', () => {
    let downloads: { name: string; blob: Blob }[];
    let written: string[];

    beforeEach(async () => {
      downloads = [];
      written = [];
      // jsdom draws nothing
      const context = {
        fillRect() {}, scale() {}, fill() {}, save() {}, restore() {}, translate() {},
        fillText: (text: string) => written.push(text),
        measureText: (text: string) => ({ width: text.length }),
      };
      vi.stubGlobal('Path2D', class {});
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
      vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(new Blob(['png'])));
      let blob: Blob;
      URL.createObjectURL = made => { blob = made as Blob; return 'blob:made'; };
      URL.revokeObjectURL = () => undefined;
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push({ name: this.download, blob });
      });

      const saved = TestBed.inject(SavedMessagesService);
      saved.add('A1', 'Mom');
      saved.add('A2', 'Mom');
      saved.add('A3', 'Dad');
      fixture.detectChanges();
    });

    afterEach(() => {
      vi.unstubAllGlobals();
      delete (URL as Partial<typeof URL>).createObjectURL;
      delete (URL as Partial<typeof URL>).revokeObjectURL;
    });

    const checkboxes = () => [...element.querySelectorAll<HTMLInputElement>('.saved-pick input')];
    function check(index: number): void {
      checkboxes()[index].click();
      fixture.detectChanges();
    }

    it('should zip a PNG for each one selected, named after who it is for', async () => {
      expect(button('Download folder')).toBeUndefined();
      check(0);
      type('Folder or image name', 'Christmas: 2026');
      click('Download folder');

      await vi.waitFor(() => expect(downloads.length).toBe(1));
      expect(downloads[0].name).toBe('Christmas 2026.zip');
      const zip = await downloads[0].blob.text();
      for (const name of ['Dad.png', 'Mom.png', 'Mom (2).png']) {
        expect(zip).toContain(name);
      }
    });

    it('should put only the ones selected in one image, each with its name', async () => {
      check(0);
      check(1);
      expect(checkboxes()[0].indeterminate).toBe(true);
      click('Download one image');

      await vi.waitFor(() => expect(downloads.length).toBe(1));
      expect(downloads[0].name).toBe('Messages.png');
      expect(written).toEqual(['Mom', 'Mom']);
    });

    it('should name a single download after who it is for', async () => {
      await fill();
      click('Download PNG');
      await vi.waitFor(() => expect(downloads.map(({ name }) => name)).toEqual(['The Smith Family.png']));
    });

    it('should name the ones left out for being too long', async () => {
      TestBed.inject(SavedMessagesService).add('A'.repeat(1800), 'Grandma');
      fixture.detectChanges();
      check(0);
      click('Download one image');

      await vi.waitFor(() => expect(downloads.length).toBe(1));
      fixture.detectChanges();
      expect(written).not.toContain('Grandma');
      expect(element.textContent).toContain('too long for a code: Grandma.');
    });
  });
});
