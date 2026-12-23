import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, effect, inject, input, output, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { MessageContent, decodeMessage, photosAtRefs } from '../../constant/message-link';
import { isPlainLeftClick } from '../../constant/project-url';
import { PhotoPlace } from '../../type/project.type';
import { MessageCardComponent } from '../message-card/message-card.component';

/** What a gift's QR code opens: the message packed in the link, with its photos. */
@Component({
  selector: 'app-message-page',
  imports: [MessageCardComponent],
  templateUrl: './message-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './message-page.component.scss'
})
export class MessagePageComponent {
  /** The link's part after the `#`. */
  readonly code = input('');
  readonly photoPlaces = input<ReadonlyMap<string, PhotoPlace>>(new Map());
  readonly placeSelect = output<PhotoPlace>();
  readonly homeSelect = output<void>();

  /** Undefined while the link is being read, null when it holds no message. */
  readonly content = signal<MessageContent | null | undefined>(undefined);
  readonly photos = computed(() => photosAtRefs(this.photoPlaces().values(), this.content()?.photos ?? []));

  constructor() {
    // The server never sees what's after the #, so the prerendered page stays at 'opening' for the browser to finish
    if (!isPlatformBrowser(inject(PLATFORM_ID))) {
      return;
    }

    effect(onCleanup => {
      let current = true;
      onCleanup(() => current = false);
      decodeMessage(this.code()).then(content => {
        if (current) {
          this.content.set(content);
        }
      });
    });
  }

  homeClick(event: MouseEvent): void {
    if (isPlainLeftClick(event)) {
      event.preventDefault();
      this.homeSelect.emit();
    }
  }
}
