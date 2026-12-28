import { TestBed } from '@angular/core/testing';
import { ImageOverlayComponent } from './image-overlay.component';

describe('ImageOverlayComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ImageOverlayComponent],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render as an accessible modal dialog', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.componentInstance.imageSrc = 'photo.jpg';
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('.image-overlay') as HTMLElement;
    expect(dialog.getAttribute('role')).toEqual('dialog');
    expect(dialog.getAttribute('aria-modal')).toEqual('true');
    expect(dialog.getAttribute('aria-label')).toBeTruthy();
  });

  it('should render the given image', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.componentInstance.imageSrc = 'photo.jpg';
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('.image-overlay img') as HTMLImageElement;
    expect(img.src).toContain('photo.jpg');
  });

  it('should load the full size image right away, ahead of anything else', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.componentInstance.imageSrc = 'photo.jpg';
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('.image-overlay img') as HTMLImageElement;
    expect(img.getAttribute('loading')).toEqual('eager');
    expect(img.getAttribute('fetchpriority')).toEqual('high');
  });

  it('should move focus to the close button on open', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
    expect(document.activeElement).toBe(closeBtn);
  });

  it('should restore focus to the element that was focused before opening', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    trigger.focus();

    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();
    fixture.destroy();

    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('should close on the close button click', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    let closed = false;
    fixture.componentInstance.close.subscribe(() => (closed = true));

    const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
    closeBtn.click();

    expect(closed).toBe(true);
  });

  it('should close on Escape', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    let closed = false;
    fixture.componentInstance.close.subscribe(() => (closed = true));

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(closed).toBe(true);
  });

  it('should not close when clicking inside the dialog', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    let closed = false;
    fixture.componentInstance.close.subscribe(() => (closed = true));

    const dialog = fixture.nativeElement.querySelector('.image-overlay') as HTMLElement;
    dialog.click();

    expect(closed).toBe(false);
  });

  it('should trap Tab forward from the last focusable element back to the first', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
    const photo = fixture.nativeElement.querySelector('.image-overlay img') as HTMLElement;

    // closeBtn is last in DOM order among the focusable elements.
    closeBtn.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(document.activeElement).toBe(photo);
  });

  it('should trap Shift+Tab backward from the first focusable element to the last', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    const closeBtn = fixture.nativeElement.querySelector('.close-btn') as HTMLButtonElement;
    const photo = fixture.nativeElement.querySelector('.image-overlay img') as HTMLElement;

    photo.focus();
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true });
    document.dispatchEvent(event);

    expect(document.activeElement).toBe(closeBtn);
  });

  it('should emit previous/next on ArrowLeft/ArrowRight', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    let previousCount = 0;
    let nextCount = 0;
    fixture.componentInstance.previous.subscribe(() => previousCount++);
    fixture.componentInstance.next.subscribe(() => nextCount++);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));

    expect(previousCount).toEqual(1);
    expect(nextCount).toEqual(2);
  });

  it('should emit previous and next when swiped', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();
    const events: string[] = [];
    fixture.componentInstance.previous.subscribe(() => events.push('previous'));
    fixture.componentInstance.next.subscribe(() => events.push('next'));

    const dialog = fixture.nativeElement.querySelector('.image-overlay') as HTMLElement;
    const touch = (type: string, x: number, fingers: number) =>
      Object.assign(new Event(type), { touches: Array(fingers).fill({}), changedTouches: [{ clientX: x, clientY: 0 }] });
    dialog.dispatchEvent(touch('touchstart', 300, 1));
    dialog.dispatchEvent(touch('touchend', 100, 0));
    dialog.dispatchEvent(touch('touchstart', 100, 1));
    dialog.dispatchEvent(touch('touchend', 300, 0));

    expect(events).toEqual(['next', 'previous']);
  });

  it('should not step while zoomed in', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();
    let steps = 0;
    fixture.componentInstance.next.subscribe(() => steps++);

    fixture.componentInstance.toggleZoom();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));

    expect(steps).toEqual(0);
  });

  it('should have nothing to press but the photo and close', () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();

    const pressable = Array.from(fixture.nativeElement.querySelectorAll('button, [role="button"]')) as HTMLElement[];
    expect(pressable.map(element => element.tagName)).toEqual(['IMG', 'BUTTON']);
  });

  it('should zoom in on the spot clicked, and back out on the next click', async () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();
    const photo = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    const scroller = fixture.nativeElement.querySelector('.zoom-scroller') as HTMLElement;
    // jsdom has no layout: 100x200 fitted, 250x500 zoomed, on a 100x200 screen
    photo.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 200 }) as DOMRect;
    Object.defineProperties(photo, { offsetWidth: { value: 250 }, offsetHeight: { value: 500 } });
    Object.defineProperties(scroller, { clientWidth: { value: 100 }, clientHeight: { value: 200 } });

    photo.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 150 }));
    await fixture.whenStable();
    expect(photo.classList).toContain('zoomed');
    expect(photo.getAttribute('aria-pressed')).toEqual('true');
    expect([scroller.scrollLeft, scroller.scrollTop]).toEqual([75, 275]);

    photo.click();
    await fixture.whenStable();
    expect(photo.classList).not.toContain('zoomed');
  });

  it('should zoom from the keyboard', async () => {
    const fixture = TestBed.createComponent(ImageOverlayComponent);
    fixture.detectChanges();
    const photo = fixture.nativeElement.querySelector('img') as HTMLImageElement;

    photo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));

    expect(fixture.componentInstance.zoomed()).toBe(true);
  });
});
