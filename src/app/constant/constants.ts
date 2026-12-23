import { ImageSize, Image, PhotoPlace, Projects, ProjectsByYear, Project } from "../type/project.type";

export const PROJECT_LIST: string = 'project-list.json';
export const ALL: string = 'All';
export const FAVORITES: string = 'Favorites';

export const URL_PARAM_IMAGE: string = 'image';
export const URL_PARAM_PROJECT: string = 'project';
export const URL_PARAM_YEAR: string = 'year';
export const URL_PARAM_INDEX: string = 'index';
export const URL_PARAM_SHARED: string = 'shared';

export const CSS_SELECTOR_IMAGES: string = '.image-item img'

export const IMAGE_SIZE_DEFAULT: ImageSize = { height: 400, width: 300 };
const IMAGE_SIZE_SUPER_TINY: ImageSize = { height: 150, width: 112.5 };
const IMAGE_SIZE_TINY: ImageSize = { height: 200, width: 150 };
const IMAGE_SIZE_SMALL: ImageSize = { height: 267, width: 200 };
const IMAGE_SIZE_LARGE: ImageSize = { height: 533, width: 400 };

export function adjustImageToScreenSize(width: number, height: number): ImageSize {
    let widthImage = { height: 0, width: 0 };
    let heightImage = { height: 0, width: 0 };

    if (width < 315) {
        widthImage = { ...IMAGE_SIZE_TINY };
    } else if (width < 500) {
        widthImage = { ...IMAGE_SIZE_SMALL };
    } else if (width > 900) {
        widthImage = { ...IMAGE_SIZE_LARGE };
    } else {
        widthImage = { ...IMAGE_SIZE_DEFAULT };
    }

    if (height < 500) {
        heightImage = { ...IMAGE_SIZE_SUPER_TINY };
    } else if (height < 600) {
        heightImage = { ...IMAGE_SIZE_TINY };
    } else if (height < 700) {
        heightImage = { ...IMAGE_SIZE_SMALL };
    } else if (height > 800) {
        heightImage = { ...IMAGE_SIZE_LARGE };
    } else {
        heightImage = { ...IMAGE_SIZE_DEFAULT };
    }

    if (widthImage.height > heightImage.height) {
        return heightImage;
    } else {
        return widthImage;
    }
}

export function createThumbnailImageUrl(url: string): string {
    if (url.endsWith('.jpg')) {
        return url.slice(0, -4) + '-150x200.jpg';
    } else {
        return url;
    }
}

/**
 * The photo that stands for a project: the one its `cover` names, else the last one, which is usually the
 * finished piece since photos are in date order. Undefined only for a project with no photos.
 */
export function projectCover(project: Project): Image | undefined {
    return project.images.find(image => image.name === project.cover) ?? project.images.at(-1);
}

/** The 150x200 thumbnail of a project's cover photo, or null for a project with no photos. */
export function projectThumbnailUrl(project: Project): string | null {
    const cover = projectCover(project);
    return cover ? createThumbnailImageUrl(cover.url) : null;
}

/** The 900x1200 .webp copy of a photo made by the images repo's create-midsize-images.ps1, ~200KB instead of ~1MB. */
export function createMidsizeImageUrl(url: string): string {
    if (url.endsWith('.jpg')) {
        return url.slice(0, -4) + '-900x1200.webp';
    } else {
        return url;
    }
}

export function createImageForAll(year: string, projectName: string | null, image: Image): Image {
    const source = projectName ? `${year} - ${projectName}` : year;

    return {
        name: image.name,
        desc: `(${source})` + (image.desc.trim() !== '' ? ` - ${image.desc}` : ''),
        url: image.url
    }
}

export function extractAllImages(projectsData: Projects): Image[] {
    // OLD flatmap method, fast but no way to trace project name and year to image
    // const allImages = projectsData.projectsByYear
    //   .flatMap(entry => entry.projects)
    //   .flatMap(project => project.images);

    const allImages: Image[] = [];

    // NEW method - placing year and project name into image description
    projectsData.projectsByYear.forEach(projectsByYear => {
        allImages.push(...extractImagesByYear(projectsByYear));
    });

    return allImages;
}

/** One line of a year on the home page: a project, or a run of photos that belong to no project. */
export type YearEntry = { project: Project } | { photos: Image[] };

/**
 * A year's projects and loose photos in list order. A loose photo sits after the project its `after`
 * names, or before every project without one; one naming a project that isn't there goes last.
 */
export function yearEntries(projectsByYear: ProjectsByYear): YearEntry[] {
    const loose = looseImages(projectsByYear);
    const names = new Set(projectsByYear.projects.map(project => project.name));
    const entries: YearEntry[] = [];
    const addPhotos = (photos: Image[]) => {
        if (photos.length === 0) {
            return;
        }
        const last = entries.at(-1);
        if (last && 'photos' in last) {
            last.photos.push(...photos);
        } else {
            entries.push({ photos: [...photos] });
        }
    };

    addPhotos(loose.filter(image => !image.after));
    projectsByYear.projects.forEach(project => {
        entries.push({ project });
        addPhotos(loose.filter(image => image.after === project.name));
    });
    addPhotos(loose.filter(image => image.after && !names.has(image.after)));

    return entries;
}

/** A year's photos in the order the home page lists them, loose ones labeled with only the year. */
export function extractImagesByYear(projectsByYear: ProjectsByYear): Image[] {
    return yearEntries(projectsByYear).flatMap(entry => 'project' in entry
        ? entry.project.images.map(image => createImageForAll(projectsByYear.year, entry.project.name, image))
        : entry.photos.map(image => createImageForAll(projectsByYear.year, null, image)));
}

/** How many projects and loose photos a grouped list holds. */
export function countEntries(projectsByYear: ProjectsByYear[]): number {
    return projectsByYear.reduce((total, group) => total + group.projects.length + looseImages(group).length, 0);
}

/** The photos in a year that belong to no project. */
export function looseImages(projectsByYear: ProjectsByYear): Image[] {
    return projectsByYear.images ?? [];
}

function createAllProjectsByYear(images: Image[]): ProjectsByYear {
    const allProject: Project = {
        name: ALL,
        desc: 'All of the projects from all of the years',
        images: images,
    };

    const allProjectsByYear: ProjectsByYear = {
        year: ALL,
        projects: [allProject],
    };

    return allProjectsByYear;
}

export function addAllProjectsByYear(projectsData: Projects): Projects {
    const allImages: Image[] = extractAllImages(projectsData);
    const allProjectsByYear: ProjectsByYear = createAllProjectsByYear(allImages);

    const updatedProjects: Projects = {
        projectsByYear: [allProjectsByYear, ...projectsData.projectsByYear],
    };

    return updatedProjects;
}

export const MONTHS: string[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * The distinct months a project's photos were taken in, oldest first, counted from year 0 so that back-to-back
 * months differ by 1 even across a new year. A name whose date makes no sense, like a 13th month, is left out.
 */
function photoMonths(images: Image[]): number[] {
    return [...new Set(images
        .map(image => /^(\d{4})(\d{2})\d{2}/.exec(image.name))
        .filter(match => match !== null && Number(match[2]) >= 1 && Number(match[2]) <= 12)
        .map(match => Number(match![1]) * 12 + Number(match![2]) - 1))]
        .sort((a, b) => a - b);
}

/**
 * The months a project's photos were taken in, read from their YYYYMMDD names. Back-to-back months join into a
 * range and gaps are listed: 'March 2024', 'March – May 2024', 'February, May 2024', 'July 2023 – February 2024'.
 * The year is left off when every month falls in `projectYear`, since the page already shows it: 'March – May'.
 */
export function projectMonthRange(images: Image[], projectYear?: string): string | null {
    const months = photoMonths(images);

    if (months.length === 0) {
        return null;
    }

    const runs: [number, number][] = [];
    months.forEach(month => {
        const run = runs.at(-1);
        if (run && month === run[1] + 1) {
            run[1] = month;
        } else {
            runs.push([month, month]);
        }
    });

    const year = (month: number) => Math.floor(month / 12);
    const monthName = (month: number) => MONTHS[month % 12];
    const hideYears = months.every(month => String(year(month)) === projectYear);
    // A year is written once, after the last month in it, the way 'February, May 2024' reads
    const label = (month: number, yearEndsHere: boolean) =>
        hideYears || !yearEndsHere ? monthName(month) : `${monthName(month)} ${year(month)}`;

    return runs.map(([first, last], i) => {
        const next = runs[i + 1];
        const lastLabel = label(last, !next || year(next[0]) !== year(last));

        return first === last ? lastLabel : `${label(first, year(first) !== year(last))} – ${lastLabel}`;
    }).join(', ');
}

/**
 * The same months as `projectMonthRange`, but one to a string and oldest first, for stamping a box per month:
 * ['May', 'June']. Every month carries its year once any of them falls outside `projectYear`, since then the
 * boxes no longer all belong to the year above them: ['December 2023', 'January 2024'].
 */
export function projectMonths(images: Image[], projectYear?: string): string[] {
    const months = photoMonths(images);
    const year = (month: number) => Math.floor(month / 12);
    const hideYears = months.every(month => String(year(month)) === projectYear);

    return months.map(month => hideYears ? MONTHS[month % 12] : `${MONTHS[month % 12]} ${year(month)}`);
}

/**
 * Alt text for a photo: its description when it has one, otherwise the project and the date in its YYYYMMDD name,
 * like 'Baby Rattles, photo from October 13, 2024'.
 */
export function imageAltText(image: Image, projectName?: string): string {
    if (image.desc.trim() !== '') {
        return image.desc;
    }

    const subject = projectName?.trim() ? `${projectName.trim()}, photo` : 'Woodworking project photo';
    const match = /^(\d{4})(\d{2})(\d{2})/.exec(image.name);
    const month = match ? Number(match[2]) : 0;

    return month >= 1 && month <= 12
        ? `${subject} from ${MONTHS[month - 1]} ${Number(match![3])}, ${match![1]}`
        : subject;
}

/** What to call a photo in no project in lists and links: its description, else 'Photo from <year>'. */
export function photoLabel(image: Pick<Image, 'desc'>, year: string): string {
    return image.desc.trim() !== '' ? image.desc : `Photo from ${year}`;
}

export function splitSearchTerms(search: string): string[] {
    return search.toLowerCase().split(/\s+/).filter(term => term !== '');
}

function matchesAllTerms(terms: string[], ...fields: (string | undefined)[]): boolean {
    const haystack = fields.filter(field => field !== undefined).join(' ').toLowerCase();

    return terms.every(term => haystack.includes(term));
}

export function filterProjectsBySearch(projectsByYear: ProjectsByYear[], search: string): ProjectsByYear[] {
    const terms = splitSearchTerms(search);

    if (terms.length === 0) {
        return projectsByYear;
    }

    // The year is part of every project's haystack, so 'bench' and '2023 bench' both work
    const filtered: ProjectsByYear[] = [];

    projectsByYear.forEach(yearGroup => {
        const projects = yearGroup.projects.filter(project =>
            matchesAllTerms(terms, yearGroup.year, project.name, project.desc));
        // Photos outside any project match on their own descriptions, or all of them on the year
        const images = looseImages(yearGroup).filter(image => matchesAllTerms(terms, yearGroup.year, image.desc));

        if (projects.length > 0 || images.length > 0) {
            filtered.push(images.length > 0 ? { year: yearGroup.year, projects, images } : { year: yearGroup.year, projects });
        }
    });

    return filtered;
}

/** Favorited photos matching every search term in their year, project, title or description. */
export function filterPhotoPlacesBySearch(places: PhotoPlace[], search: string): PhotoPlace[] {
    const terms = splitSearchTerms(search);

    return terms.length === 0
        ? places
        : places.filter(place => matchesAllTerms(terms, place.year, place.project ?? undefined, place.image.desc));
}

export function countProjects(projectsByYear: ProjectsByYear[]): number {
    return projectsByYear.reduce((total, yearGroup) => total + yearGroup.projects.length, 0);
}

export function filterImagesBySearch(images: Image[], search: string): Image[] {
    const terms = splitSearchTerms(search);

    if (terms.length === 0) {
        return images;
    }

    return images.filter(image => matchesAllTerms(terms, image.name, image.desc));
}

export type SwipeDirection = 'previous' | 'next';

/** How far, in px, a finger has to travel sideways before a touch counts as a swipe. */
export const SWIPE_MIN_DISTANCE: number = 50;

/**
 * 'next' for a swipe to the left, 'previous' for one to the right, null for a tap, a short drag or anything more
 * vertical than sideways, so scrolling the page never flips a photo.
 */
export function swipeDirection(deltaX: number, deltaY: number): SwipeDirection | null {
    if (Math.abs(deltaX) < SWIPE_MIN_DISTANCE || Math.abs(deltaX) <= Math.abs(deltaY) * 1.5) {
        return null;
    }

    return deltaX < 0 ? 'next' : 'previous';
}

/** Remembers where a touch started so its end can be read as a swipe. A second finger (pinch zoom) cancels it. */
export class SwipeTracker {
    private start: { x: number; y: number } | null = null;

    begin(event: TouchEvent): void {
        const touch = event.touches.length === 1 ? event.changedTouches[0] : undefined;
        this.start = touch ? { x: touch.clientX, y: touch.clientY } : null;
    }

    end(event: TouchEvent): SwipeDirection | null {
        const touch = event.changedTouches[0];
        const start = this.start;
        this.start = null;

        return start && touch ? swipeDirection(touch.clientX - start.x, touch.clientY - start.y) : null;
    }
}

/**
 * The photos either side of the one shown, so the next arrow or swipe is instant: midsize copies in the single
 * view, originals in the full screen overlay since that is what it loads.
 */
export function neighborImageUrls(images: Image[], index: number, fullSize: boolean): string[] {
    return [images[index + 1], images[index - 1]]
        .filter((image): image is Image => image !== undefined)
        .map(image => fullSize ? image.url : createMidsizeImageUrl(image.url));
}

/**
 * Phones scroll the whole page rather than the card's own lists, so a newly shown view would open wherever the last
 * one was scrolled to; this puts it back at the top. Elsewhere the page never scrolls and this does nothing.
 */
export function scrollPageToTop(): void {
    if (typeof window !== 'undefined' && window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
}
