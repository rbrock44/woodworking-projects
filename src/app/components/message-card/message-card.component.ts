import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MessageContent } from '../../constant/message-link';
import { createMidsizeImageUrl, imageAltText } from '../../constant/constants';
import { isPlainLeftClick, projectPath } from '../../constant/project-url';
import { PhotoPlace } from '../../type/project.type';
import { ImageOverlayComponent } from '../image-overlay/image-overlay.component';

/** A personal message with its photos, as the person who scans the code sees it; also the builder's preview. */
@Component({
  selector: 'app-message-card',
  imports: [ImageOverlayComponent],
  templateUrl: './message-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './message-card.component.scss'
})
export class MessageCardComponent {
  readonly content = input.required<MessageContent>();
  readonly photos = input<PhotoPlace[]>([]);
  /** In the builder: no links, which would leave the unsaved message, and a smaller heading level. */
  readonly preview = input(false);
  readonly placeSelect = output<PhotoPlace>();

  readonly openIndex = signal<number | null>(null);
  readonly openPhoto = computed(() => this.photos()[this.openIndex() ?? -1] ?? null);

  step(by: number): void {
    const index = (this.openIndex() ?? 0) + by;
    if (index >= 0 && index < this.photos().length) {
      this.openIndex.set(index);
    }
  }

  photoUrl(place: PhotoPlace): string {
    return createMidsizeImageUrl(place.image.url);
  }

  altText(place: PhotoPlace): string {
    return imageAltText(place.image, place.project ?? undefined);
  }

  placeName(place: PhotoPlace): string {
    return place.project ? `${place.project}, ${place.year}` : place.year;
  }

  placePath(place: PhotoPlace): string {
    return projectPath(place.year, place.project);
  }

  placeClick(event: MouseEvent, place: PhotoPlace): void {
    if (isPlainLeftClick(event)) {
      event.preventDefault();
      this.placeSelect.emit(place);
    }
  }
}
