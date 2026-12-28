import { Location, NgOptimizedImage } from '@angular/common';
import { SubscriptionLike } from 'rxjs';
import { Component, Output, EventEmitter, OnInit, OnChanges, OnDestroy, ChangeDetectionStrategy, SimpleChanges, computed, effect, inject, input, output, signal } from '@angular/core';
import { Image, PhotoPlace } from '../../type/project.type';
import { ImageOverlayComponent } from '../image-overlay/image-overlay.component';
import { FeedPhoto, FeedStart, PhotoFeedComponent } from '../photo-feed/photo-feed.component';
import { SearchBarComponent } from '../search-bar/search-bar.component';
import { ActivatedRoute } from '@angular/router';
import { FavoritesService } from '../../services/favorites.service';
import { GridDescriptionsService } from '../../services/grid-descriptions.service';
import { ownPhotoUrl, parsePhotoPath, viewPathOf } from '../../constant/project-url';
import { ALL, createThumbnailImageUrl, CSS_SELECTOR_IMAGES, filterImagesBySearch, imageAltText, URL_PARAM_IMAGE, URL_PARAM_INDEX } from '../../constant/constants';

@Component({
    imports: [
    ImageOverlayComponent,
    PhotoFeedComponent,
    SearchBarComponent,
    NgOptimizedImage
],
    selector: 'app-images-viewer',
    templateUrl: './images-viewer.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrls: ['./images-viewer.component.scss']
})
export class ImagesViewerComponent implements OnInit, OnChanges, OnDestroy {
  readonly images = input<Image[]>([]);
  /** Names the photos in their alt text when they have no description. */
  readonly projectName = input('');
  /** Every photo's year, project and favorites key by its url; each one with a place gets a heart. */
  readonly photoPlaces = input<ReadonlyMap<string, PhotoPlace>>(new Map());
  /** A heading per picture, as the Favorites grid splits projects from single photos; empty for one plain grid. */
  readonly sections = input<ReadonlyMap<Image, string>>(new Map());
  @Output() enlargedChange = new EventEmitter<boolean>();
  /** The photo the feed is at, null for the grid; the page's previous/next links follow it. */
  readonly shownImageChange = output<Image | null>();
  readonly currentIndex = signal(0);
  readonly isOverlayOpen = signal(false);
  /** The photos one under the other, near full screen, in place of the grid. */
  readonly feedOpen = signal(false);
  /** Where the feed scrolls to; it moves on from there by itself and reports back through `onFeedSettled`. */
  readonly feedStart = signal<FeedStart>({ index: 0 });
  readonly searchTerm = signal('');
  /**
   * One project's photos are few enough to look through, so the search belongs to the views that gather
   * many of them. A year and Favorites arrive with no project name; All arrives as a project named for
   * the group it stands for, so it has to be named here too.
   */
  readonly showSearch = computed(() => !this.projectName() || this.projectName() === ALL);
  readonly filteredImages = computed(() => filterImagesBySearch(this.images(), this.searchTerm()));
  readonly currentImage = computed<Image | undefined>(() => this.filteredImages()[this.currentIndex()]);
  readonly favorites = inject(FavoritesService);
  private readonly gridDescriptions = inject(GridDescriptionsService);
  /** No project name: a year, All, Featured or Favorites view, where photos from many projects sit together. */
  readonly mixed = computed(() => this.projectName().trim() === '');
  /** The grid as runs of photos under the same heading, each photo keeping its index in the whole list. */
  readonly gridRuns = computed(() => {
    const runs: { heading: string; items: { image: Image; index: number }[] }[] = [];
    this.filteredImages().forEach((image, index) => {
      const heading = this.sections().get(image) ?? '';
      const last = runs.at(-1);
      if (last && last.heading === heading) {
        last.items.push({ image, index });
      } else {
        runs.push({ heading, items: [{ image, index }] });
      }
    });
    return runs;
  });
  readonly feedPhotos = computed<FeedPhoto[]>(() =>
    this.filteredImages().map(image => ({ image, alt: this.altText(image), place: this.place(image) })));
  private popStateSubscription?: SubscriptionLike;
  /** The pending scroll back to a grid photo, cleared when the viewer goes. */
  private scrollTimer?: ReturnType<typeof setTimeout>;

  constructor(private route: ActivatedRoute, private location: Location) {
    // Scrolling moves the shown photo without the parent hearing of it otherwise
    effect(() => this.shownImageChange.emit(this.feedOpen() ? this.currentImage() ?? null : null));
  }

  ngOnInit(): void {
    // The URL, since opening a photo from the home page changes it without the router
    const imageParam = this.urlImageName() ?? this.route.snapshot.queryParamMap.get(URL_PARAM_IMAGE);
    if (imageParam !== null && imageParam !== '') {
      const index = this.filteredImages().findIndex(image => image.name === imageParam);
      if (index !== -1) {
        this.openFeed({ index });
      }
    }

    this.checkForIndex(this.route.snapshot.queryParamMap.get(URL_PARAM_INDEX));
    this.emitEnlargedState();

    // Browser/mouse back and forward land here; show whichever image and overlay the entry names.
    this.popStateSubscription = this.location.subscribe(() => this.restoreFromHistory());
  }

  ngOnDestroy(): void {
    this.popStateSubscription?.unsubscribe();
    // A view torn down before its grid scrolled back to the photo has nothing left to scroll
    clearTimeout(this.scrollTimer);
  }

  private restoreFromHistory(): void {
    const imageParam = this.urlImageName();
    const index = imageParam ? this.filteredImages().findIndex(image => image.name === imageParam) : -1;

    if (index === -1) {
      this.feedOpen.set(false);
    } else if (!this.feedOpen() || index !== this.currentIndex()) {
      // Closing the overlay lands here too, with the feed already in place
      this.openFeed({ index });
    }

    const state = this.location.getState() as { overlay?: boolean } | null;
    const isOverlayOpen = this.feedOpen() && state?.overlay === true;
    if (isOverlayOpen !== this.isOverlayOpen()) {
      this.isOverlayOpen.set(isOverlayOpen);
      this.emitEnlargedState();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.searchTerm.set('');

    // Jumping to another project (or back to one) swaps the images under an open viewer; show the
    // image the URL names, else the grid. The parent already cleared its enlarged state.
    if (!changes['images']?.firstChange) {
      const imageParam = this.urlImageName();
      const index = imageParam ? this.filteredImages().findIndex(image => image.name === imageParam) : -1;

      this.openFeed({ index: Math.max(index, 0) });
      this.feedOpen.set(index !== -1);
      this.isOverlayOpen.set(false);
    }
  }

  searchChange(term: string): void {
    this.searchTerm.set(term);
    // The place last looked at was a place in the list before this search
    this.currentIndex.set(0);
  }

  checkForIndex(indexParam: string | null): void {
    if (indexParam !== null && indexParam !== '') {
      const index = parseInt(indexParam, 10);

      clearTimeout(this.scrollTimer);
      this.scrollTimer = setTimeout(() => {
        // jsdom (the specs) has no scrollIntoView
        document.querySelectorAll(CSS_SELECTOR_IMAGES)[index]?.scrollIntoView?.({
          behavior: 'smooth',
          block: 'center'
        });
      }, 100);
    }
  }

  private openFeed(start: FeedStart): void {
    this.currentIndex.set(start.index);
    this.feedStart.set(start);
    this.feedOpen.set(true);
  }

  /** The feed came to rest on another photo: the URL and the page's title follow. */
  onFeedSettled(index: number): void {
    this.currentIndex.set(index);
    this.replaceImageUrlParam(index);
  }

  /** The header's Large view button: into the feed at the photo it was last at, or the first. */
  largeViewClick(): void {
    this.onGridImageClick(this.currentIndex());
  }

  onGridImageClick(index: number): void {
    this.openFeed({ index, focus: true });
    this.emitEnlargedState();

    this.location.go(this.buildImageUrl(this.currentImage()?.name || '', index));
  }

  onFeedImageClick(index: number): void {
    // The one clicked, which needn't be the one the feed is at
    this.onFeedSettled(index);
    this.isOverlayOpen.set(true);
    this.emitEnlargedState();

    // Same URL, marked in history state, so browser/mouse back closes the overlay first.
    this.location.go(this.location.path(), '', { overlay: true });
  }

  closeOverlay(): void {
    this.isOverlayOpen.set(false);
    this.emitEnlargedState();

    const state = this.location.getState() as { overlay?: boolean } | null;
    if (state?.overlay) {
      this.location.back();
    }
  }

  backClick(index: number): void {
    this.currentIndex.set(index);
    this.feedOpen.set(false);
    this.emitEnlargedState();

    this.location.go(this.buildImageUrl(null));
    this.checkForIndex(this.currentIndex().toString());
  }

  toggleFavorite(place: PhotoPlace): void {
    this.favorites.togglePath(place.path);
  }

  place(image: Image): PhotoPlace | null {
    return this.photoPlaces().get(image.url) ?? null;
  }

  /** The project a photo comes from, only where photos of many projects mix; '' for a loose one or one project. */
  source(image: Image): string {
    return this.mixed() ? this.place(image)?.project ?? '' : '';
  }

  /**
   * The photo's own description for its grid tile, without the '(2026 - Project)' a mixed view's copy starts with;
   * '' for none, or with descriptions turned off.
   */
  caption(image: Image): string {
    return this.gridDescriptions.shown() ? (this.place(image)?.image ?? image).desc.trim() : '';
  }

  altText(image: Image): string {
    const place = this.place(image);
    if (!this.mixed() || !place) {
      return imageAltText(image, this.projectName());
    }

    // The project list's own photo, as a mixed view's copy carries '(2026 - Project)' in its description;
    // a photo with no description already names its project in the alt text
    const text = imageAltText(place.image, place.project ?? '');
    const named = place.image.desc.trim() !== '';
    return place.project && named ? `${text}, from ${place.project}` : text;
  }

  getThumbnailImage(url: string): string {
    return createThumbnailImageUrl(url);
  }

  private emitEnlargedState(): void {
    this.enlargedChange.emit(this.isOverlayOpen());
  }

  private replaceImageUrlParam(index: number): void {
    const url = this.buildImageUrl(this.filteredImages()[index]?.name || '', index);

    // Keep the history state, which marks an open overlay
    this.location.replaceState(url, '', this.location.getState());
  }

  /** The photo the URL names: a photo page's own, else the `?image=` param. */
  private urlImageName(): string | null {
    const path = this.location.path();
    return parsePhotoPath(path)?.name ?? new URLSearchParams(path.split('?')[1] ?? '').get(URL_PARAM_IMAGE);
  }

  /**
   * A photo's own page when this view is where it lives (its project, or its year for a photo in no project), so the
   * address bar is a link that previews it; `?image=` in a view mixing many places. The grid is the view's own path.
   */
  private buildImageUrl(imageName: string | null, index: number | null = null): string {
    const queryParams = new URLSearchParams(window.location.search);
    // Location's path, as a photo page's in-app URL only reaches window.location through the browser
    const current = this.location.path().split(/[?#]/)[0] || location.pathname;
    const path = parsePhotoPath(current) ? viewPathOf(current) : location.pathname;
    const image = imageName === null ? undefined : this.filteredImages().find(image => image.name === imageName);
    const place = image ? this.place(image) : null;
    const own = place ? ownPhotoUrl(path, place) : null;

    if (imageName === null || own) {
      queryParams.delete(URL_PARAM_IMAGE);
    } else {
      queryParams.set(URL_PARAM_IMAGE, imageName);
    }

    if (index !== null) {
      queryParams.set(URL_PARAM_INDEX, index.toString());
    }

    return `${own ?? path}?${queryParams.toString()}`;
  }
}
