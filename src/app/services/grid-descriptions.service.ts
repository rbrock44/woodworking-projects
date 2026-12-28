import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { SITE } from '../site.config';

const STORAGE_KEY = 'grid-descriptions';

/**
 * Whether the grid tiles show their photos' descriptions: the site has to offer them (`SITE.gridDescriptions`), and
 * then each viewer can turn them off for themselves, kept in localStorage between visits. Prerendering has no
 * storage, so the server draws them and the browser takes them away after.
 */
@Injectable({ providedIn: 'root' })
export class GridDescriptionsService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly wanted = signal(true);

  /** The site has them at all; without it there's nothing to choose. */
  readonly offered = SITE.gridDescriptions;
  readonly shown = computed(() => this.offered && this.wanted());

  constructor() {
    if (this.isBrowser) {
      this.wanted.set(readStored());
    }
  }

  toggle(): void {
    this.wanted.update(wanted => !wanted);
    try {
      localStorage.setItem(STORAGE_KEY, this.wanted() ? 'on' : 'off');
    } catch {
      // keep the choice for this visit only
    }
  }
}

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}
