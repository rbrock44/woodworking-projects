import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { EMPTY_MESSAGE, MessageContent, decodeMessage, encodeMessage, messageUrl, photoRef, photosAtRefs } from '../../constant/message-link';
import { createThumbnailImageUrl, filterPhotoPlacesBySearch, imageAltText } from '../../constant/constants';
import { projectSlug } from '../../constant/project-url';
import { messageQrCode, qrCodeSvg } from '../../constant/qr-code';
import { SITE_URL } from '../../services/seo.service';
import { SavedMessage, SavedMessagesService } from '../../services/saved-messages.service';
import { PhotoPlace } from '../../type/project.type';
import { MessageCardComponent } from '../message-card/message-card.component';
import { SearchBarComponent } from '../search-bar/search-bar.component';

type TextField = Exclude<keyof MessageContent, 'photos'>;

/** A project's photos, or a year's photos in no project, to pick from. */
interface Album {
  key: string;
  name: string;
  places: PhotoPlace[];
}

/** Writes a personal message, picks its photos and makes the QR code to print. Nothing leaves the browser. */
@Component({
  selector: 'app-message-builder',
  imports: [MessageCardComponent, SearchBarComponent],
  templateUrl: './message-builder.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './message-builder.component.scss'
})
export class MessageBuilderComponent {
  readonly photoPlaces = input<ReadonlyMap<string, PhotoPlace>>(new Map());

  private readonly document = inject(DOCUMENT);
  private readonly savedMessages = inject(SavedMessagesService);
  readonly saved = this.savedMessages.saved;

  readonly text = signal<MessageContent>(EMPTY_MESSAGE);
  readonly selected = signal<PhotoPlace[]>([]);
  readonly content = computed<MessageContent>(() => ({ ...this.text(), photos: this.selected().map(photoRef) }));

  /** The path of the selected photo being dragged. */
  readonly dragging = signal<string | null>(null);

  readonly photoSearch = signal('');
  readonly openAlbums = signal<ReadonlySet<string>>(new Set());
  private readonly allPlaces = computed(() => [...this.photoPlaces().values()]);
  readonly matchingPlaces = computed(() => filterPhotoPlacesBySearch(this.allPlaces(), this.photoSearch()));
  readonly photoCount = computed(() => this.allPlaces().length);
  readonly albums = computed(() => {
    const albums = new Map<string, Album>();
    for (const place of this.matchingPlaces()) {
      const key = `${place.year}/${place.project ?? ''}`;
      const album = albums.get(key) ?? { key, name: `${place.project ?? 'Photos in no project'}, ${place.year}`, places: [] };
      album.places.push(place);
      albums.set(key, album);
    }
    return [...albums.values()];
  });

  /** What's still needed before there's a code to print. */
  readonly missing = computed(() => [
    ...(this.text().to.trim() ? [] : ["who it's for"]),
    ...(this.text().message.trim() ? [] : ['a message']),
    ...(this.selected().length > 0 ? [] : ['a photo']),
  ]);

  /** The finished message's code, null until it's ready. */
  readonly code = signal<string | null>(null);
  readonly qr = computed(() => {
    const code = this.code();
    return code === null ? null : messageQrCode(SITE_URL, code);
  });
  readonly copied = signal(false);
  private copiedTimer?: ReturnType<typeof setTimeout>;

  private tag?: HTMLElement;

  constructor() {
    effect(onCleanup => {
      let current = true;
      onCleanup(() => current = false);
      const content = this.content();
      if (this.missing().length > 0) {
        this.code.set(null);
        return;
      }
      encodeMessage(content).then(code => {
        if (current) {
          this.code.set(code);
        }
      });
    });
    effect(() => this.updateTag());

    inject(DestroyRef).onDestroy(() => {
      this.tag?.remove();
      clearTimeout(this.copiedTimer);
    });
  }

  setField(key: TextField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    this.text.update(text => ({ ...text, [key]: value }));
  }

  toggleAlbum(key: string): void {
    this.openAlbums.update(open => {
      const next = new Set(open);
      if (!next.delete(key)) {
        next.add(key);
      }
      return next;
    });
  }

  /** The photo's place in the message counted from 1, 0 when it isn't in it. */
  position(place: PhotoPlace): number {
    return this.selected().findIndex(selected => selected.path === place.path) + 1;
  }

  togglePhoto(place: PhotoPlace): void {
    this.selected.update(selected => this.position(place) > 0
      ? selected.filter(other => other.path !== place.path)
      : [...selected, place]);
  }

  movePhoto(index: number, by: number): void {
    this.selected.update(selected => {
      const next = [...selected];
      next.splice(index + by, 0, ...next.splice(index, 1));
      return next;
    });
  }

  /**
   * Dragging a selected photo into place, by mouse or finger. The list itself holds the pointer: the photos move
   * around under it, and one that moves in the page would lose it.
   */
  startDrag(event: PointerEvent): void {
    const list = event.currentTarget as HTMLElement;
    const index = this.photoIndexAt(list, event.target as Element);
    if (event.button !== 0 || !(event.target as Element).matches('img') || index === -1) {
      return;
    }

    event.preventDefault();
    list.setPointerCapture(event.pointerId);
    this.dragging.set(this.selected()[index].path);
  }

  drag(event: PointerEvent): void {
    const from = this.selected().findIndex(place => place.path === this.dragging());
    if (from === -1) {
      return;
    }

    const to = this.photoIndexAt(event.currentTarget as HTMLElement, this.document.elementFromPoint(event.clientX, event.clientY));
    if (to !== -1 && to !== from) {
      this.movePhoto(from, to - from);
    }
  }

  endDrag(): void {
    this.dragging.set(null);
  }

  private photoIndexAt(list: HTMLElement, element: Element | null): number {
    return [...list.children].findIndex(item => item.contains(element));
  }

  thumbnail(place: PhotoPlace): string {
    return createThumbnailImageUrl(place.image.url);
  }

  altText(place: PhotoPlace): string {
    return imageAltText(place.image, place.project ?? undefined);
  }

  /** The message on this copy of the site, to try before printing. */
  previewPath(code: string): string {
    return messageUrl('', code);
  }

  print(): void {
    this.remember();
    this.document.defaultView?.print();
  }

  async copyLink(): Promise<void> {
    const code = this.code();
    if (code === null) {
      return;
    }

    this.remember();
    const url = messageUrl(SITE_URL, code);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Copy this link to the message', url);
      return;
    }

    this.copied.set(true);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), 2000);
  }

  downloadSvg(): void {
    const qr = this.qr();
    if (qr) {
      this.remember();
      this.download(new Blob([qrCodeSvg(qr)], { type: 'image/svg+xml' }), 'svg');
    }
  }

  downloadPng(): void {
    const qr = this.qr();
    const canvas = this.document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!qr || !context) {
      return;
    }

    this.remember();
    const scale = 12;
    canvas.width = canvas.height = qr.size * scale;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.scale(scale, scale);
    context.fillStyle = '#000';
    context.fill(new Path2D(qr.path));
    canvas.toBlob(blob => blob && this.download(blob, 'png'));
  }

  /** Starts a new message from one made before. */
  async reuse(message: SavedMessage): Promise<void> {
    const content = await decodeMessage(message.code);
    if (content) {
      this.text.set({ ...content, photos: [] });
      this.selected.set(photosAtRefs(this.photoPlaces().values(), content.photos));
    }
  }

  forget(message: SavedMessage): void {
    this.savedMessages.remove(message.code);
  }

  private remember(): void {
    const code = this.code();
    if (code !== null) {
      this.savedMessages.add(code, this.text().to.trim());
    }
  }

  private download(blob: Blob, extension: string): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = `message-${projectSlug(this.text().to) || 'qr-code'}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  /**
   * What prints: the name with the code under it. It sits straight in the body, hidden on screen, so printing can
   * hide the whole app around it (`.print-tag` in styles.scss).
   */
  private updateTag(): void {
    const qr = this.qr();
    this.tag?.remove();
    this.tag = undefined;
    if (!qr) {
      return;
    }

    const tag = this.document.createElement('div');
    tag.className = 'print-tag';
    const name = this.document.createElement('p');
    name.textContent = `TO: ${this.text().to.trim()}`;
    const code = this.document.createElement('div');
    code.innerHTML = qrCodeSvg(qr); // only numbers and path commands, nothing typed
    tag.append(name, code);
    this.document.body.append(tag);
    this.tag = tag;
  }
}
