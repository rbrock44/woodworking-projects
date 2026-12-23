import { countProjects, yearEntries, createMidsizeImageUrl, extractImagesByYear, filterImagesBySearch, filterPhotoPlacesBySearch, filterProjectsBySearch, imageAltText, neighborImageUrls, photoLabel, projectCover, projectMonthRange, projectMonths, projectThumbnailUrl, scrollPageToTop, splitSearchTerms, SwipeTracker, swipeDirection } from './constants';
import { Image, ProjectsByYear } from '../type/project.type';

const projectsByYear: ProjectsByYear[] = [
  {
    year: '2023',
    projects: [
      { name: 'Walnut Bench', desc: 'Built for the back porch', images: [] },
      { name: 'Cutting Board', desc: 'Maple and cherry', images: [] },
    ],
  },
  {
    year: '2024',
    projects: [
      { name: 'Oak Bench', desc: undefined, images: [] },
    ],
  },
];

describe('filterProjectsBySearch', () => {
  it('should return everything for an empty search', () => {
    expect(filterProjectsBySearch(projectsByYear, '')).toBe(projectsByYear);
    expect(filterProjectsBySearch(projectsByYear, '   ')).toBe(projectsByYear);
  });

  it('should match on project name across years', () => {
    const result = filterProjectsBySearch(projectsByYear, 'bench');

    expect(countProjects(result)).toEqual(2);
    expect(result.map(group => group.year)).toEqual(['2023', '2024']);
  });

  it('should match on description', () => {
    const result = filterProjectsBySearch(projectsByYear, 'maple');

    expect(countProjects(result)).toEqual(1);
    expect(result[0].projects[0].name).toEqual('Cutting Board');
  });

  it('should match every term, including the year', () => {
    const result = filterProjectsBySearch(projectsByYear, '2024 bench');

    expect(countProjects(result)).toEqual(1);
    expect(result[0].year).toEqual('2024');
  });

  it('should drop years with no matches', () => {
    expect(filterProjectsBySearch(projectsByYear, 'birdhouse')).toEqual([]);
  });

  it('should ignore case', () => {
    expect(countProjects(filterProjectsBySearch(projectsByYear, 'WALNUT'))).toEqual(1);
  });
});

describe('photos outside any project', () => {
  const photo = (name: string, desc = '') => ({ name, desc, url: `https://example.com/${name}.jpg` });
  const year = { year: '2025', projects: [{ name: 'Owl', images: [photo('a')] }], images: [{ ...photo('b', 'Barn at dusk'), after: 'Owl' }, { ...photo('c'), after: 'Owl' }] };

  it('should follow the project photos in the year view, labeled with only the year', () => {
    expect(extractImagesByYear(year).map(image => image.desc)).toEqual(['(2025 - Owl)', '(2025) - Barn at dusk', '(2025)']);
  });

  it('should keep a year whose loose photos match a search even when no project does', () => {
    expect(filterProjectsBySearch([year], 'barn')).toEqual([{ year: '2025', projects: [], images: [{ ...photo('b', 'Barn at dusk'), after: 'Owl' }] }]);
  });

  it('should keep every loose photo when the search names the year', () => {
    expect(filterProjectsBySearch([year], '2025')[0].images?.length).toEqual(2);
  });
});

describe('yearEntries', () => {
  const photo = (name: string, after?: string) => ({ name, desc: '', url: `${name}.jpg`, ...(after ? { after } : {}) });
  const owl = { name: 'Owl', images: [] };
  const fox = { name: 'Fox', images: [] };
  const names = (entries: ReturnType<typeof yearEntries>) =>
    entries.map(entry => 'project' in entry ? entry.project.name : entry.photos.map(image => image.name));

  it('should put photos before, between and after projects as their after says', () => {
    const year = { year: '2025', projects: [owl, fox], images: [photo('a'), photo('b', 'Owl'), photo('c'), photo('d', 'Fox')] };

    expect(names(yearEntries(year))).toEqual([['a', 'c'], 'Owl', ['b'], 'Fox', ['d']]);
  });

  it('should list photos after a project that is gone last, in one row with the photos of the last project', () => {
    const year = { year: '2025', projects: [owl], images: [photo('a', 'Gone'), photo('b', 'Owl')] };

    expect(names(yearEntries(year))).toEqual(['Owl', ['b', 'a']]);
  });

  it('should be only projects when every photo is in one', () => {
    expect(names(yearEntries({ year: '2025', projects: [owl, fox] }))).toEqual(['Owl', 'Fox']);
  });

  it('should order the year view the same way', () => {
    const year = { year: '2025', projects: [{ name: 'Owl', images: [photo('o')] }], images: [photo('b', 'Owl'), photo('a')] };

    expect(extractImagesByYear(year).map(image => image.name)).toEqual(['a', 'o', 'b']);
  });
});

describe('filterImagesBySearch', () => {
  const images: Image[] = [
    { name: '20230101_1200', desc: '(2023 - Walnut Bench) - glue up', url: 'a.jpg' },
    { name: '20240202_1300', desc: '', url: 'b.jpg' },
  ];

  it('should return everything for an empty search', () => {
    expect(filterImagesBySearch(images, '')).toBe(images);
  });

  it('should match on description', () => {
    expect(filterImagesBySearch(images, 'glue')).toEqual([images[0]]);
  });

  it('should match on name', () => {
    expect(filterImagesBySearch(images, '20240202')).toEqual([images[1]]);
  });

  it('should return nothing when no image matches', () => {
    expect(filterImagesBySearch(images, 'lathe')).toEqual([]);
  });
});

describe('splitSearchTerms', () => {
  it('should lowercase and drop empty terms', () => {
    expect(splitSearchTerms('  Walnut   BENCH ')).toEqual(['walnut', 'bench']);
  });
});

describe('projectMonthRange', () => {
  const photos = (...names: string[]): Image[] => names.map(name => ({ name, desc: '', url: '' }));

  it('should show a single month', () => {
    expect(projectMonthRange(photos('20240305_1200', '20240322_0900'))).toEqual('March 2024');
  });

  it('should show a range within one year, whatever order the photos are in', () => {
    expect(projectMonthRange(photos('20240512_1200', '20240305_1200', '20240401_1200'))).toEqual('March – May 2024');
  });

  it('should show both years when the range crosses one', () => {
    expect(projectMonthRange(photos('20231115_1200', '20231203_1200', '20240103_1200'))).toEqual('November 2023 – January 2024');
  });

  it('should list months with gaps between them instead of spanning the gap', () => {
    expect(projectMonthRange(photos('20250210_1200', '20250502_1200', '20250214_1200'))).toEqual('February, May 2025');
    expect(projectMonthRange(photos('20250110_1200', '20250210_1200', '20250502_1200'), '2025')).toEqual('January – February, May');
    expect(projectMonthRange(photos('20231105_1200', '20231201_1200', '20240110_1200', '20240401_1200')))
      .toEqual('November 2023 – January, April 2024');
    expect(projectMonthRange(photos('20231105_1200', '20240401_1200'))).toEqual('November 2023, April 2024');
  });

  it('should leave the year off when the whole range is in the project year', () => {
    expect(projectMonthRange(photos('20240305_1200'), '2024')).toEqual('March');
    expect(projectMonthRange(photos('20240305_1200', '20240420_1200', '20240512_1200'), '2024')).toEqual('March – May');
    expect(projectMonthRange(photos('20240305_1200'), '2023')).toEqual('March 2024');
    expect(projectMonthRange(photos('20231215_1200', '20240103_1200'), '2023')).toEqual('December 2023 – January 2024');
  });

  it('should skip names that are not a date and return null when none are', () => {
    expect(projectMonthRange(photos('cover', '20241399_0000', '20240601_1200'))).toEqual('June 2024');
    expect(projectMonthRange(photos('cover'))).toBeNull();
    expect(projectMonthRange([])).toBeNull();
  });
});

describe('projectMonths', () => {
  const photos = (...names: string[]): Image[] => names.map(name => ({ name, desc: '', url: '' }));

  it('should list each month once, oldest first, whatever order the photos are in', () => {
    expect(projectMonths(photos('20240512_1200', '20240305_1200', '20240401_1200', '20240415_0900'), '2024'))
      .toEqual(['March', 'April', 'May']);
  });

  it('should keep a gap as a gap rather than filling it in', () => {
    expect(projectMonths(photos('20250210_1200', '20250502_1200'), '2025')).toEqual(['February', 'May']);
  });

  it('should carry the year on every month once one falls outside the project year', () => {
    expect(projectMonths(photos('20231215_1200', '20240103_1200'), '2023')).toEqual(['December 2023', 'January 2024']);
    expect(projectMonths(photos('20240305_1200'), '2023')).toEqual(['March 2024']);
    expect(projectMonths(photos('20240305_1200'))).toEqual(['March 2024']);
  });

  it('should skip names that are not a date and return nothing when none are', () => {
    expect(projectMonths(photos('cover', '20241399_0000', '20240601_1200'), '2024')).toEqual(['June']);
    expect(projectMonths(photos('cover'))).toEqual([]);
    expect(projectMonths([])).toEqual([]);
  });
});

describe('photoLabel', () => {
  const image = (desc: string): Image => ({ name: 'x', desc, url: 'https://example.com/x.jpg' });

  it('should label a loose photo by its description, else its year', () => {
    expect([photoLabel(image('Fox sketch'), '2024'), photoLabel(image('  '), '2024')]).toEqual(['Fox sketch', 'Photo from 2024']);
  });
});

describe('imageAltText', () => {
  const image = (name: string, desc = ''): Image => ({ name, desc, url: `https://example.com/${name}.jpg` });

  it('should use the description when there is one', () => {
    expect(imageAltText(image('20241013_1750', 'Sanded smooth'), 'Baby Rattles')).toEqual('Sanded smooth');
  });

  it('should fall back to the project and the date in the name', () => {
    expect(imageAltText(image('20241013_1750'), 'Baby Rattles')).toEqual('Baby Rattles, photo from October 13, 2024');
    expect(imageAltText(image('20120307_0045'))).toEqual('Woodworking project photo from March 7, 2012');
  });

  it('should leave the date off when the name is not one', () => {
    expect(imageAltText(image('cover'), 'Baby Rattles')).toEqual('Baby Rattles, photo');
    expect(imageAltText(image('20241399_0000'), ' ')).toEqual('Woodworking project photo');
  });
});

describe('createMidsizeImageUrl', () => {
  it('should point a .jpg at its 900x1200 .webp copy', () => {
    expect(createMidsizeImageUrl('https://example.com/2024/rattles/20241013_1750.jpg'))
      .toEqual('https://example.com/2024/rattles/20241013_1750-900x1200.webp');
  });

  it('should leave any other url alone', () => {
    expect(createMidsizeImageUrl('https://example.com/a.png')).toEqual('https://example.com/a.png');
  });
});

describe('swipeDirection', () => {
  it('should read a swipe to the left as next and to the right as previous', () => {
    expect(swipeDirection(-80, 5)).toEqual('next');
    expect(swipeDirection(80, -5)).toEqual('previous');
  });

  it('should ignore taps and short drags', () => {
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(-49, 0)).toBeNull();
  });

  it('should ignore mostly vertical drags so scrolling never flips a photo', () => {
    expect(swipeDirection(-80, 60)).toBeNull();
    expect(swipeDirection(80, -200)).toBeNull();
  });
});

describe('SwipeTracker', () => {
  const touch = (x: number, y: number, fingers = 1) =>
    ({ touches: Array(fingers).fill({}), changedTouches: [{ clientX: x, clientY: y }] }) as unknown as TouchEvent;

  it('should measure from where the touch began', () => {
    const tracker = new SwipeTracker();
    tracker.begin(touch(200, 100));

    expect(tracker.end(touch(100, 110, 0))).toEqual('next');
  });

  it('should ignore an end with no start', () => {
    expect(new SwipeTracker().end(touch(100, 100, 0))).toBeNull();
  });

  it('should cancel when a second finger lands, as in pinch zoom', () => {
    const tracker = new SwipeTracker();
    tracker.begin(touch(200, 100));
    tracker.begin(touch(250, 100, 2));

    expect(tracker.end(touch(50, 100, 1))).toBeNull();
  });
});

describe('neighborImageUrls', () => {
  const images: Image[] = ['a', 'b', 'c'].map(name => ({ name, desc: '', url: `https://example.com/${name}.jpg` }));

  it('should give the midsize copies of the next and previous photos', () => {
    expect(neighborImageUrls(images, 1, false)).toEqual([
      'https://example.com/c-900x1200.webp',
      'https://example.com/a-900x1200.webp',
    ]);
  });

  it('should give the originals for the full screen overlay', () => {
    expect(neighborImageUrls(images, 1, true)).toEqual(['https://example.com/c.jpg', 'https://example.com/a.jpg']);
  });

  it('should leave out a side past either end', () => {
    expect(neighborImageUrls(images, 0, false)).toEqual(['https://example.com/b-900x1200.webp']);
    expect(neighborImageUrls(images, 2, false)).toEqual(['https://example.com/b-900x1200.webp']);
    expect(neighborImageUrls(images.slice(0, 1), 0, false)).toEqual([]);
  });
});

describe('projectCover', () => {
  const images: Image[] = ['20240101_1200', '20240102_1200', '20240103_1200']
    .map(name => ({ name, desc: '', url: `https://example.com/${name}.jpg` }));

  it('should use the photo the cover names', () => {
    expect(projectCover({ name: 'Bench', cover: '20240102_1200', images })?.name).toEqual('20240102_1200');
  });

  it('should fall back to the last photo with no cover', () => {
    expect(projectCover({ name: 'Bench', images })?.name).toEqual('20240103_1200');
    expect(projectCover({ name: 'Bench', cover: '', images })?.name).toEqual('20240103_1200');
  });

  it('should fall back to the last photo when the cover names no photo', () => {
    expect(projectCover({ name: 'Bench', cover: '20991231_0000', images })?.name).toEqual('20240103_1200');
  });

  it('should be undefined for a project with no photos', () => {
    expect(projectCover({ name: 'Bench', images: [] })).toBeUndefined();
  });
});

describe('projectThumbnailUrl', () => {
  it("should give the thumbnail of the project's cover", () => {
    const images: Image[] = ['a', 'b'].map(name => ({ name, desc: '', url: `https://example.com/${name}.jpg` }));

    expect(projectThumbnailUrl({ name: 'Bench', cover: 'a', images })).toEqual('https://example.com/a-150x200.jpg');
    expect(projectThumbnailUrl({ name: 'Bench', images })).toEqual('https://example.com/b-150x200.jpg');
    expect(projectThumbnailUrl({ name: 'Bench', images: [] })).toBeNull();
  });
});

describe('scrollPageToTop', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should scroll a scrolled page back to the top', () => {
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(900);
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    scrollPageToTop();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  it('should leave a page already at the top alone', () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    scrollPageToTop();

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('should narrow favorited photos by year, project or description', () => {
    const lid = { year: '2023', project: 'Lidded Box', path: '/2023/lidded-box/photo/lid', image: { name: 'lid', desc: 'Walnut lid', url: '/l.jpg' } };
    const stamp = { year: '2024', project: null, path: '/2024/photo/stamp', image: { name: 'stamp', desc: 'A stamp', url: '/s.jpg' } };

    expect(filterPhotoPlacesBySearch([lid, stamp], '')).toEqual([lid, stamp]);
    expect(filterPhotoPlacesBySearch([lid, stamp], 'box')).toEqual([lid]);
    expect(filterPhotoPlacesBySearch([lid, stamp], 'walnut 2023')).toEqual([lid]);
    expect(filterPhotoPlacesBySearch([lid, stamp], 'stamp 2024')).toEqual([stamp]);
    expect(filterPhotoPlacesBySearch([lid, stamp], 'nothing')).toEqual([]);
  });
});
