import { TestBed } from '@angular/core/testing';
import { MessagePageComponent } from './message-page.component';
import { EMPTY_MESSAGE, MessageContent, encodeMessage, photoRef } from '../../constant/message-link';
import { photoPlaces } from '../../constant/project-url';
import { PhotoPlace } from '../../type/project.type';

const image = (name: string) => ({ name, desc: '', url: `https://example.com/${name}.jpg` });
const PLACES = photoPlaces([
  { year: '2026', projects: [{ name: 'Christmas', images: [image('20261215_2200'), image('20261215_2201')] }] },
  { year: '2024', projects: [], images: [image('20240101_1200')] },
]);
const [FIRST, , LOOSE] = [...PLACES.values()];

describe('MessagePageComponent', () => {
  async function open(code: string) {
    const fixture = TestBed.createComponent(MessagePageComponent);
    fixture.componentRef.setInput('photoPlaces', PLACES);
    fixture.componentRef.setInput('code', code);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.content()).not.toBeUndefined());
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  const message = (content: Partial<MessageContent>) => encodeMessage({ ...EMPTY_MESSAGE, to: 'The Smiths', message: 'Hello', ...content });

  it('should show the message, only its photos, and where each is from', async () => {
    const { element } = await open(await message({ photos: [photoRef(LOOSE), photoRef(FIRST)] }));

    expect(element.querySelector('h1')!.textContent).toBe('For The Smiths');
    expect(element.querySelector('.message-text')!.textContent).toBe('Hello');
    expect([...element.querySelectorAll('a.message-place')].map(link => [link.textContent, link.getAttribute('href')]))
      .toEqual([['2024', '/2024'], ['Christmas, 2026', '/2026/christmas']]);
  });

  it('should show typed markup as plain text', async () => {
    const { element } = await open(await message({ message: '<img src=x onerror=alert(1)>' }));
    expect(element.querySelector('.message-text')!.textContent).toBe('<img src=x onerror=alert(1)>');
    expect(element.querySelector('.message-text img')).toBeNull();
  });

  it('should open a photo full screen and step through the rest', async () => {
    const { fixture, element } = await open(await message({ photos: [...PLACES.values()].map(photoRef) }));
    const shown = () => element.querySelector('app-image-overlay img')?.getAttribute('src');
    const press = (key: string) => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
      fixture.detectChanges();
    };

    element.querySelectorAll<HTMLButtonElement>('.message-photo')[1].click();
    fixture.detectChanges();
    expect(shown()).toContain('20261215_2201');
    press('ArrowRight');
    press('ArrowRight');
    expect(shown()).toContain('20240101_1200');
    press('Escape');
    expect(shown()).toBeUndefined();
  });

  it('should pass on the project and home links', async () => {
    const { fixture, element } = await open(await message({ photos: [photoRef(FIRST)] }));
    const places: PhotoPlace[] = [];
    let home = 0;
    fixture.componentInstance.placeSelect.subscribe(place => places.push(place));
    fixture.componentInstance.homeSelect.subscribe(() => home++);

    element.querySelector<HTMLAnchorElement>('a.message-place')!.click();
    element.querySelector<HTMLAnchorElement>('.all-work')!.click();
    expect(places).toEqual([FIRST]);
    expect(home).toBe(1);
  });

  it('should say so when the link holds no message, still linking to the work', async () => {
    const { element } = await open('');
    expect(element.querySelector('h1')!.textContent).toContain("can't be read");
    expect(element.querySelector('.all-work')).not.toBeNull();
  });
});
