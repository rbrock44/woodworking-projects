import { TestBed } from '@angular/core/testing';
import { FEED_SETTLE_MS, FeedPhoto, PhotoFeedComponent } from './photo-feed.component';

const PHOTOS: FeedPhoto[] = [0, 1, 2].map(i => ({
  image: { name: `img-${i}`, desc: `Photo ${i}`, url: `https://example.com/${i}.jpg` },
  alt: `Photo ${i}`,
  place: null,
}));

/** jsdom has no layout, so the specs say which photo is in view. */
class FakeObserver {
  static last?: FakeObserver;
  readonly observed: Element[] = [];

  constructor(private readonly callback: IntersectionObserverCallback) {
    FakeObserver.last = this;
  }

  observe(element: Element): void {
    this.observed.push(element);
  }

  disconnect(): void {
    this.observed.length = 0;
  }

  see(index: number): void {
    this.callback([{ isIntersecting: true, target: this.observed[index] } as unknown as IntersectionObserverEntry],
      this as unknown as IntersectionObserver);
  }
}

describe('PhotoFeedComponent', () => {
  let scrolled: number[];

  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    scrolled = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(Array.from(this.parentElement!.querySelectorAll('.feed-photo')).indexOf(this));
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  function render(index: number, focus = false) {
    const fixture = TestBed.createComponent(PhotoFeedComponent);
    fixture.componentRef.setInput('photos', PHOTOS);
    fixture.componentRef.setInput('start', { index, focus });
    const settled: number[] = [];
    fixture.componentInstance.settled.subscribe(index => settled.push(index));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element, settled, count: () => element.querySelector('.progress-info')!.textContent!.trim() };
  }

  const settle = () => new Promise(resolve => setTimeout(resolve, FEED_SETTLE_MS + 50));

  it('should scroll to the photo it starts at, and focus it when opened by hand', () => {
    const { element, count } = render(1, true);

    expect(scrolled).toEqual([1]);
    expect(count()).toEqual('2/3');
    expect(document.activeElement).toBe(element.querySelectorAll('.feed-photo img')[1]);
  });

  it('should follow the scroll at once but report only where it rests', async () => {
    const { fixture, settled, count } = render(0);

    FakeObserver.last!.see(1);
    FakeObserver.last!.see(2);
    fixture.detectChanges();
    expect(count()).toEqual('3/3');
    expect(settled).toEqual([]);

    await settle();
    expect(settled).toEqual([2]);
    // Following the scroll never scrolls by itself
    expect(scrolled).toEqual([0]);
  });

  it('should step with the bar buttons and stop at either end', () => {
    const { fixture, element, count } = render(1);
    const [previous, next] = Array.from(element.querySelectorAll('.step-button')) as HTMLButtonElement[];

    next.click();
    fixture.detectChanges();
    expect(count()).toEqual('3/3');
    expect(next.disabled).toBe(true);

    previous.click();
    previous.click();
    fixture.detectChanges();
    expect(count()).toEqual('1/3');
    expect(previous.disabled).toBe(true);
    expect(scrolled).toEqual([1, 2, 1, 0]);
  });

  it('should report nothing once it is gone', async () => {
    const { fixture, settled } = render(0);

    FakeObserver.last!.see(1);
    fixture.destroy();
    await settle();

    expect(settled).toEqual([]);
  });

  it('should put the heart on the photo, and leave out the line below for one with no description', () => {
    const fixture = TestBed.createComponent(PhotoFeedComponent);
    const image = { name: 'a', desc: '', url: 'https://example.com/a.jpg' };
    fixture.componentRef.setInput('photos', [{ image, alt: 'Box', place: { year: '2024', project: 'Box', path: '/2024/box/photo/a', image } }]);
    fixture.componentRef.setInput('start', { index: 0 });
    fixture.detectChanges();
    const figure = fixture.nativeElement.querySelector('.feed-photo') as HTMLElement;

    expect(figure.querySelector('.tile-heart')!.getAttribute('aria-label')).toEqual('Add the photo Box to favorites');
    expect(figure.querySelector('figcaption')).toBeNull();
  });

  it('should show each description under its photo', () => {
    const { element } = render(0);

    expect(Array.from(element.querySelectorAll('.image-desc')).map(desc => desc.textContent)).toEqual(['Photo 0', 'Photo 1', 'Photo 2']);
  });
});
