/** Parts of the site that can be turned on or off without taking their code out. */
export interface SiteConfig {
  /** Each photo's description under its tile in the grids. Off, a description shows only once the photo is opened. */
  gridDescriptions: boolean;
}

export const SITE: SiteConfig = {
  gridDescriptions: true,
};
