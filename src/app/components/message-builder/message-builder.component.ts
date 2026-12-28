import { ChangeDetectionStrategy, Component, DOCUMENT, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { EMPTY_MESSAGE, MessageContent, decodeMessage, encodeMessage, messageUrl, photoRef, photosAtRefs } from '../../constant/message-link';
import { createThumbnailImageUrl, filterPhotoPlacesBySearch, imageAltText } from '../../constant/constants';
import { PRINT_SIZES, PrintSize, sheetLayout, tagLayout } from '../../constant/print-layout';
import { safeFileName, uniqueNames } from '../../constant/file-name';
import { messageQrCode, paddedInches, printedQrCodeSvg, qrCodeSvg } from '../../constant/qr-code';
import { NamedQrCode, qrCodePng, qrCodeSheetPng } from '../../constant/qr-image';
import { zipFiles } from '../../constant/zip';
import { SITE_URL } from '../../services/seo.service';
import { SavedMessage, SavedMessagesService } from '../../services/saved-messages.service';
import { PhotoPlace } from '../../type/project.type';
import { MessageCardComponent } from '../message-card/message-card.component';
import { SearchBarComponent } from '../search-bar/search-bar.component';

type TextField = Exclude<keyof MessageContent, 'photos'>;

/** Plenty for one message, and few enough that a slip of the finger can't print a ream. */
const MAX_COPIES = 100;

/** What a folder or image of several codes is called when it isn't given a name. */
const DEFAULT_BULK_NAME = 'Messages';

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

  /** The copies field as typed, which may be empty or out of range until it's left. */
  readonly copiesText = signal('1');
  /** Prints as many as one page holds instead of the copies typed. */
  readonly fillPaper = signal(false);
  /** How many of the tag to print. */
  readonly copies = computed(() => this.sheet()?.copies ?? Math.min(Math.max(Math.floor(Number(this.copiesText())) || 1, 1), MAX_COPIES));
  readonly maxCopies = MAX_COPIES;
  readonly printSize = signal<PrintSize>('normal');
  readonly printSizes = PRINT_SIZES;
  private readonly tagName = computed(() => this.text().to.trim());
  /** A page full of tags, null when not filling the paper. Stretched tags fill it already. */
  readonly sheet = computed(() => {
    const qr = this.qr();
    const size = this.printSize();
    return qr && this.fillPaper() && size !== 'fill' ? sheetLayout(size, paddedInches(qr), this.tagName()) : null;
  });
  private readonly layout = computed(() => {
    const qr = this.qr();
    return this.sheet()?.layout ?? (qr && tagLayout(this.printSize(), paddedInches(qr), this.copies(), this.tagName()));
  });
  readonly printedInches = computed(() => Math.round((this.layout()?.code ?? 0) * 100) / 100);
  readonly tooManyToFill = computed(() => this.printSize() === 'fill' && this.layout()?.width === null);

  private readonly pickedCodes = signal<ReadonlySet<string>>(new Set());
  /** The messages made before that are ticked to download together. */
  readonly picked = computed(() => this.saved().filter(message => this.pickedCodes().has(message.code)));
  readonly bulkName = signal('');
  readonly defaultBulkName = DEFAULT_BULK_NAME;
  /** What went wrong with the last download of several. */
  readonly bulkProblem = signal('');

  private tags?: HTMLElement;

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
    effect(() => this.updateTags());

    inject(DestroyRef).onDestroy(() => {
      this.tags?.remove();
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

  setCopies(event: Event): void {
    this.copiesText.set((event.target as HTMLInputElement).value);
  }

  setFillPaper(event: Event): void {
    this.fillPaper.set((event.target as HTMLInputElement).checked);
  }

  setPrintSize(event: Event): void {
    this.printSize.set((event.target as HTMLSelectElement).value as PrintSize);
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
      this.download(new Blob([qrCodeSvg(qr)], { type: 'image/svg+xml' }), this.fileName(), 'svg');
    }
  }

  async downloadPng(): Promise<void> {
    const qr = this.qr();
    if (qr) {
      const name = this.fileName();
      this.remember();
      this.download(await qrCodePng(this.document, qr), name, 'png');
    }
  }

  isPicked(message: SavedMessage): boolean {
    return this.pickedCodes().has(message.code);
  }

  togglePicked(message: SavedMessage): void {
    this.pickedCodes.update(codes => {
      const next = new Set(codes);
      if (!next.delete(message.code)) {
        next.add(message.code);
      }
      return next;
    });
  }

  pickAll(event: Event): void {
    const all = (event.target as HTMLInputElement).checked;
    this.pickedCodes.set(new Set(all ? this.saved().map(message => message.code) : []));
  }

  setBulkName(event: Event): void {
    this.bulkName.set((event.target as HTMLInputElement).value);
  }

  /** The ticked codes as a zipped folder, a PNG for each named after who it's for. */
  downloadFolder(): Promise<void> {
    return this.downloadPicked('zip', async codes => {
      const names = uniqueNames(codes.map(({ name }) => safeFileName(name, 'qr-code')));
      return zipFiles(await Promise.all(codes.map(async ({ qr }, index) => ({
        name: `${names[index]}.png`,
        data: new Uint8Array(await (await qrCodePng(this.document, qr)).arrayBuffer()),
      }))));
    });
  }

  /** The ticked codes in one PNG, each under who it's for. */
  downloadSheet(): Promise<void> {
    return this.downloadPicked('png', codes =>
      qrCodeSheetPng(this.document, codes, getComputedStyle(this.document.body).fontFamily || 'sans-serif'));
  }

  private async downloadPicked(extension: string, make: (codes: NamedQrCode[]) => Promise<Blob>): Promise<void> {
    const name = safeFileName(this.bulkName(), DEFAULT_BULK_NAME);
    const all = this.picked().map(({ code, to }) => ({ name: to, qr: messageQrCode(SITE_URL, code) }));
    const codes = all.filter((code): code is NamedQrCode => code.qr !== null);
    const left = all.filter(({ qr }) => qr === null).map(code => code.name);
    this.bulkProblem.set(left.length > 0 ? `Left out, too long for a code: ${left.join(', ')}.` : '');
    if (codes.length === 0) {
      return;
    }

    try {
      this.download(await make(codes), name, extension);
    } catch {
      this.bulkProblem.set('The download could not be made. Try fewer messages.');
    }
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

  /** Downloads are named after who the message is for. */
  private fileName(): string {
    return safeFileName(this.text().to, 'qr-code');
  }

  private download(blob: Blob, name: string, extension: string): void {
    const url = URL.createObjectURL(blob);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = `${name}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  /**
   * What prints: the name with the code under it, once per copy. They sit straight in the body, hidden on screen, so
   * printing can hide the whole app around them and fill each page (`.print-tags` in styles.scss).
   */
  private updateTags(): void {
    const qr = this.qr();
    const layout = this.layout();
    this.tags?.remove();
    this.tags = undefined;
    if (!qr || !layout) {
      return;
    }

    const tag = this.document.createElement('div');
    tag.className = 'print-tag';
    const name = this.document.createElement('p');
    name.textContent = this.tagName();
    name.style.fontSize = `${layout.font}pt`;
    const code = this.document.createElement('div');
    code.innerHTML = printedQrCodeSvg(qr, layout.code); // only numbers and path commands, nothing typed
    tag.append(name, code);
    if (layout.width === null) {
      tag.style.maxWidth = `${Math.max(3, layout.code)}in`;
      // Several fit more to a page with the name wrapped over the code instead of on one wide line
      tag.style.width = this.copies() > 1 ? 'min-content' : '';
    } else {
      tag.style.width = `${layout.width}in`;
    }

    const tags = this.document.createElement('div');
    tags.className = 'print-tags';
    tags.append(tag, ...Array.from({ length: this.copies() - 1 }, () => tag.cloneNode(true)));
    this.document.body.append(tags);
    this.tags = tags;
  }
}
