import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, ElementRef, ViewChild, AfterViewInit, OnDestroy, HostListener, Injector, afterNextRender, inject, signal } from '@angular/core';
import { SwipeTracker } from '../../constant/constants';

@Component({
    selector: 'app-image-overlay',
    templateUrl: './image-overlay.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrls: ['./image-overlay.component.scss']
})
export class ImageOverlayComponent implements AfterViewInit, OnDestroy {
  @Input() imageSrc: string = '';
  @Input() imageAlt: string = '';
  @Output() close = new EventEmitter<void>();
  /** Arrow keys and swipes, for a message's photos; the project feed doesn't listen, as it has its own scrolling. */
  @Output() previous = new EventEmitter<void>();
  @Output() next = new EventEmitter<void>();

  @ViewChild('closeBtn') closeBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('dialog') dialog?: ElementRef<HTMLElement>;
  @ViewChild('scroller') scroller?: ElementRef<HTMLElement>;
  @ViewChild('photo') photo?: ElementRef<HTMLImageElement>;

  readonly zoomed = signal(false);
  private readonly injector = inject(Injector);
  private readonly swipe = new SwipeTracker();

  private previouslyFocusedElement: HTMLElement | null = null;

  ngAfterViewInit(): void {
    this.previouslyFocusedElement = document.activeElement as HTMLElement;
    this.closeBtn?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    // The feed is still where it was; focusing alone would scroll it to a photo focused earlier
    this.previouslyFocusedElement?.focus({ preventScroll: true });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeOverlay();
  }

  @HostListener('document:keydown.arrowleft')
  onArrowLeft(): void {
    this.step(this.previous);
  }

  @HostListener('document:keydown.arrowright')
  onArrowRight(): void {
    this.step(this.next);
  }

  @HostListener('document:keydown.tab', ['$event'])
  onTab(event: Event): void {
    this.trapFocus(event as KeyboardEvent, false);
  }

  @HostListener('document:keydown.shift.tab', ['$event'])
  onShiftTab(event: Event): void {
    this.trapFocus(event as KeyboardEvent, true);
  }

  private getFocusableElements(): HTMLElement[] {
    const root = this.dialog?.nativeElement;
    if (!root) {
      return [];
    }

    return Array.from(
      root.querySelectorAll<HTMLElement>('[tabindex]:not([tabindex="-1"]), button:not([disabled]), a[href]')
    );
  }

  private trapFocus(event: KeyboardEvent, backwards: boolean): void {
    const focusable = this.getFocusableElements();
    if (focusable.length === 0) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement as HTMLElement;

    if (backwards && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!backwards && active === last) {
      event.preventDefault();
      first.focus();
    } else if (!focusable.includes(active)) {
      // Focus escaped the dialog (or hasn't entered it yet) - pull it back in.
      event.preventDefault();
      first.focus();
    }
  }

  onSwipeEnd(event: TouchEvent): void {
    const direction = this.swipe.end(event);
    // Dragging a zoomed photo, by a tap or a pinch, looks around it
    if (direction && (window.visualViewport?.scale ?? 1) <= 1) {
      this.step(direction === 'previous' ? this.previous : this.next);
    }
  }

  onSwipeStart(event: TouchEvent): void {
    this.swipe.begin(event);
  }

  /** While zoomed in, arrow keys and drags belong to looking around the photo. */
  private step(output: EventEmitter<void>): void {
    if (!this.zoomed()) {
      output.emit();
    }
  }

  /** Zooms in on the spot clicked or tapped (the middle, from the keyboard), or back out to the whole photo. */
  toggleZoom(event?: MouseEvent): void {
    const photo = this.photo?.nativeElement;
    const box = photo?.getBoundingClientRect();
    const x = event && box?.width ? (event.clientX - box.left) / box.width : 0.5;
    const y = event && box?.height ? (event.clientY - box.top) / box.height : 0.5;
    this.zoomed.update(zoomed => !zoomed);

    afterNextRender(() => {
      const scroller = this.scroller?.nativeElement;
      if (this.zoomed() && scroller && photo) {
        scroller.scrollLeft = photo.offsetWidth * x - scroller.clientWidth / 2;
        scroller.scrollTop = photo.offsetHeight * y - scroller.clientHeight / 2;
      }
    }, { injector: this.injector });
  }

  closeOverlay() {
    this.close.emit();
  }
}
