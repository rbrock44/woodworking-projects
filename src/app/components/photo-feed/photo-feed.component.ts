import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterRenderEffect, inject, input, linkedSignal, output } from '@angular/core';
import { Image, PhotoPlace } from '../../type/project.type';
import { FavoritesService } from '../../services/favorites.service';
import { createMidsizeImageUrl } from '../../constant/constants';

/** A photo as the feed shows it; no place means no heart. */
export interface FeedPhoto {
  image: Image;
  alt: string;
  place: PhotoPlace | null;
}

/** Which photo to scroll to. A new object scrolls again, even to the same photo. */
export interface FeedStart {
  index: number;
  /** Opened by hand, so the keyboard carries on from the photo. */
  focus?: boolean;
}

/** How long the scroll has to rest on a photo before the page's URL follows: Safari allows 100 URL changes in 30s. */
export const FEED_SETTLE_MS = 250;

/** Every photo one under the other, close to the size of the screen, under a bar of buttons that stays put. */
@Component({
  selector: 'app-photo-feed',
  imports: [NgOptimizedImage],
  templateUrl: './photo-feed.component.html',
  styleUrl: './photo-feed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoFeedComponent implements OnDestroy {
  readonly photos = input.required<FeedPhoto[]>();
  readonly start = input.required<FeedStart>();
  /** Back to the grid, from the photo in view. */
  readonly back = output<number>();
  readonly enlarge = output<number>();
  /** The photo the scroll came to rest on. */
  readonly settled = output<number>();
  readonly favorites = inject(FavoritesService);
  /** The photo in view, followed as the feed scrolls. */
  readonly current = linkedSignal(() => this.start().index);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private settleTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    afterRenderEffect(onCleanup => {
      this.photos();
      const { index, focus } = this.start();
      clearTimeout(this.settleTimer);
      this.scrollTo(index, 'instant');
      if (focus) {
        this.figures()[index]?.querySelector('img')?.focus({ preventScroll: true });
      }

      // Watched only once scrolled into place, so the photos passed on the way there never count
      const observer = this.watch();
      onCleanup(() => observer?.disconnect());
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.settleTimer);
  }

  step(by: 1 | -1): void {
    const index = this.current() + by;
    if (index < 0 || index >= this.photos().length) {
      return;
    }

    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.show(index);
    this.scrollTo(index, still ? 'instant' : 'smooth');
  }

  midsize(url: string): string {
    return createMidsizeImageUrl(url);
  }

  private figures(): NodeListOf<HTMLElement> {
    return this.host.querySelectorAll<HTMLElement>('.feed-photo');
  }

  private scrollTo(index: number, behavior: ScrollBehavior): void {
    // jsdom (the specs) has no scrollIntoView
    this.figures()[index]?.scrollIntoView?.({ block: 'start', behavior });
  }

  /** The photo crossing a line just above the middle of the screen is the one in view. */
  private watch(): IntersectionObserver | null {
    if (typeof IntersectionObserver === 'undefined') {
      return null;
    }

    const figures = Array.from(this.figures());
    const observer = new IntersectionObserver(entries => {
      const entry = entries.find(entry => entry.isIntersecting);
      if (entry) {
        this.show(figures.indexOf(entry.target as HTMLElement));
      }
    }, { rootMargin: '-45% 0px -54% 0px' });
    figures.forEach(figure => observer.observe(figure));
    return observer;
  }

  private show(index: number): void {
    if (index === this.current()) {
      return;
    }

    this.current.set(index);
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.settled.emit(index), FEED_SETTLE_MS);
  }
}
