import { clampPhotoStep, PHOTO_SIZE_DEFAULT, PHOTO_SIZE_MAX, PHOTO_SIZE_MIN, PHOTO_SIZE_NAMES, PHOTO_SIZES } from './photo-size.service';

describe('clampPhotoStep', () => {
  it('should keep a step that is already in range, rounded to a whole one', () => {
    expect(clampPhotoStep(2)).toBe(2);
    expect(clampPhotoStep(3.4)).toBe(3);
  });

  it('should pull a step outside the slider back to its ends', () => {
    expect(clampPhotoStep(0)).toBe(PHOTO_SIZE_MIN);
    expect(clampPhotoStep(99)).toBe(PHOTO_SIZE_MAX);
  });

  it('should fall back to the middle step for one that is not a number', () => {
    expect(clampPhotoStep(Number.NaN)).toBe(PHOTO_SIZE_DEFAULT);
    expect(clampPhotoStep(Number.POSITIVE_INFINITY)).toBe(PHOTO_SIZE_DEFAULT);
  });
});

describe('photo sizes', () => {
  it('should name every step and grow from one to the next', () => {
    expect(PHOTO_SIZE_NAMES.length).toBe(PHOTO_SIZES.length);
    const rising = PHOTO_SIZES.every((size, i) => i === 0 || size > PHOTO_SIZES[i - 1]);
    expect(rising).toBe(true);
  });

  it('should draw the thumbnails at their own 150px width in the middle', () => {
    expect(PHOTO_SIZES[PHOTO_SIZE_DEFAULT - 1]).toBe(150);
  });
});
