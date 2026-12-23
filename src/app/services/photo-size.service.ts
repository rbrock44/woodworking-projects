import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

const STORAGE_KEY = 'photo-size';

/** How wide a photo in the grid is drawn, from smallest to largest. The thumbnails are 150x200, so the
 *  steps past the middle one draw them above their own size and soften a little. */
export const PHOTO_SIZES = [110, 130, 150, 190, 230];
export const PHOTO_SIZE_NAMES = ['Smallest', 'Small', 'Normal', 'Large', 'Largest'];
export const PHOTO_SIZE_DEFAULT = 3;
export const PHOTO_SIZE_MIN = 1;
export const PHOTO_SIZE_MAX = PHOTO_SIZES.length;

/** Holds a step inside the slider; anything unusable falls back to the middle one. */
export function clampPhotoStep(step: number): number {
  if (!Number.isFinite(step)) {
    return PHOTO_SIZE_DEFAULT;
  }
  return Math.min(PHOTO_SIZE_MAX, Math.max(PHOTO_SIZE_MIN, Math.round(step)));
}

/**
 * How big the photos in the grid are drawn, kept in localStorage so it holds between visits. Prerendering
 * has no storage, so the server always draws the middle step and the browser picks the stored one up after.
 */
@Injectable({ providedIn: 'root' })
export class PhotoSizeService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly value = signal(PHOTO_SIZE_DEFAULT);

  /** The chosen step, 1 to 5. */
  readonly step = this.value.asReadonly();
  /** That step in pixels, for the grid to lay its photos out against. */
  readonly size = computed(() => PHOTO_SIZES[this.value() - 1]);
  /** What the step is called, so a screen reader hears a word rather than a number. */
  readonly name = computed(() => PHOTO_SIZE_NAMES[this.value() - 1]);

  constructor() {
    if (this.isBrowser) {
      this.value.set(readStoredStep());
    }
  }

  set(step: number): void {
    const clamped = clampPhotoStep(step);
    this.value.set(clamped);
    if (this.isBrowser) {
      writeStoredStep(clamped);
    }
  }
}

function readStoredStep(): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return stored ? clampPhotoStep(stored) : PHOTO_SIZE_DEFAULT;
  } catch {
    return PHOTO_SIZE_DEFAULT;
  }
}

function writeStoredStep(step: number): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(step));
  } catch {
    // keep the size for this visit only
  }
}
