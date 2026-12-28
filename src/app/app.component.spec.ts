import { ImagesViewerComponent } from './components/images-viewer/images-viewer.component';
import { SITE } from './site.config';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TransferState } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { Title } from '@angular/platform-browser';
import { AppComponent } from './app.component';
import { CommandPaletteComponent } from './components/command-palette/command-palette.component';
import { routes } from './app.routes';
import { PROJECTS_STATE_KEY } from './services/project.service';
import { FavoritesService } from './services/favorites.service';
import { PALETTE_LABEL } from './services/command-palette.service';
import { ALL, FAVORITES } from './constant/constants';
import { ProjectsByYear } from './type/project.type';
import { EMPTY_MESSAGE, encodeMessage } from './constant/message-link';

const FAVORITES_STORAGE_KEY = 'favorite-projects';

function image(name: string) {
  return { name, desc: '', url: `https://example.com/${name}.jpg` };
}

const PROJECTS: ProjectsByYear[] = [
  {
    year: '2023',
    projects: [
      { name: 'Oak Bench', desc: 'A bench', images: [image('20230301_1200'), image('20230415_1200')] },
      { name: 'Walnut Box', images: [image('20230601_1200')] },
    ],
  },
  {
    year: '2024',
    projects: [
      { name: 'Baby Rattles', images: [image('20241013_1750')] },
    ],
  },
];

// The component's first render waits on promises, not template events, so let them run.
const settle = () => new Promise(resolve => setTimeout(resolve));

describe('AppComponent', () => {
  let storedFavorites: string | null;

  beforeEach(async () => {
    storedFavorites = localStorage.getItem(FAVORITES_STORAGE_KEY);
    localStorage.removeItem(FAVORITES_STORAGE_KEY);

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideLocationMocks()],
    }).compileComponents();

    // As the prerendered page hands it over, so nothing is fetched
    TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, PROJECTS);
  });

  afterEach(() => {
    if (storedFavorites === null) {
      localStorage.removeItem(FAVORITES_STORAGE_KEY);
    } else {
      localStorage.setItem(FAVORITES_STORAGE_KEY, storedFavorites);
    }
  });

  async function openAt(url: string) {
    await TestBed.inject(Router).navigateByUrl(url);

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    await settle();
    fixture.detectChanges();

    return { fixture, app: fixture.componentInstance, location: TestBed.inject(Location) };
  }

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have the 'woodworking-projects' title`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('woodworking-projects');
  });

  it('should render title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Woodworking Projects');
  });

  describe('opening a URL', () => {
    it('should show the project list at home, newest year first after All', async () => {
      const { app, fixture } = await openAt('/');

      expect(app.dataLoaded()).toBe(true);
      expect(app.selectedProject()).toBeUndefined();
      expect(app.data().projectsByYear.map(group => group.year)).toEqual([ALL, '2024', '2023']);
      expect(app.totalProjectCount()).toEqual(3);
      expect(fixture.nativeElement.querySelector('app-project-list')).not.toBeNull();
      expect(TestBed.inject(Title).getTitle()).toEqual('Woodworking Projects by Ryan Brock');
    });

    it('should select the project a project path names', async () => {
      const { app, fixture } = await openAt('/2023/oak-bench');

      expect(app.selectedProject()?.name).toEqual('Oak Bench');
      expect(app.selectedYear()).toEqual('2023');
      expect(app.selectedMonthRange()).toEqual('March – April');
      expect(fixture.nativeElement.querySelector('app-images-viewer')).not.toBeNull();
      expect(TestBed.inject(Title).getTitle()).toEqual('Oak Bench (2023) - Woodworking Projects by Ryan Brock');
    });

    it('should show every image of a year for a year path', async () => {
      const { app } = await openAt('/2023');

      expect(app.selectedYear()).toEqual('2023');
      expect(app.selectedProject()?.desc).toEqual('All of 2023');
      expect(app.selectedProject()?.images.map(image => image.name))
        .toEqual(['20230301_1200', '20230415_1200', '20230601_1200']);
    });

    it('should show every image of every year for /all', async () => {
      const { app } = await openAt('/all');

      expect(app.selectedYear()).toEqual(ALL);
      expect(app.selectedProject()?.images.length).toEqual(4);
    });

    it('should fall back to home for a project that does not exist', async () => {
      const { app, location } = await openAt('/2023/missing');

      expect(app.selectedProject()).toBeUndefined();
      expect(location.isCurrentPathEqualTo('/')).toBe(true);
    });

    it('should fall back to home for a year that does not exist', async () => {
      const { app, location } = await openAt('/1999');

      expect(app.selectedProject()).toBeUndefined();
      expect(location.isCurrentPathEqualTo('/')).toBe(true);
    });

    it('should fall back to home for /favorites with no favorites', async () => {
      const { app, location } = await openAt('/favorites');

      expect(app.selectedProject()).toBeUndefined();
      expect(location.isCurrentPathEqualTo('/')).toBe(true);
    });

    it('should take a shared link straight into favorites when there are none yet', async () => {
      const { app, location } = await openAt('/favorites?shared=2024/baby-rattles,2023/walnut-box,2023/missing');

      const favorites = TestBed.inject(FavoritesService);
      expect(favorites.isFavorite('2024', PROJECTS[1].projects[0])).toBe(true);
      expect(favorites.isFavorite('2023', PROJECTS[0].projects[1])).toBe(true);
      expect(app.sharedPaths()).toEqual([]);
      expect(app.selectedYear()).toEqual(FAVORITES);
      expect(app.selectedProject()?.images.length).toEqual(2);
      expect(location.isCurrentPathEqualTo('/favorites')).toBe(true);
    });

    it('should open favorites without asking when a shared link adds nothing new', async () => {
      TestBed.inject(FavoritesService).toggle('2024', PROJECTS[1].projects[0]);

      const { app, location } = await openAt('/favorites?shared=2024/baby-rattles');

      expect(app.sharedPaths()).toEqual([]);
      expect(location.isCurrentPathEqualTo('/favorites')).toBe(true);
    });

    it('should show a shared link and ask before merging into existing favorites', async () => {
      const favorites = TestBed.inject(FavoritesService);
      favorites.toggle('2024', PROJECTS[1].projects[0]);

      const { app, fixture, location } = await openAt('/favorites?shared=2023/oak-bench');

      expect(app.selectedProject()?.desc).toEqual('Shared favorites');
      expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['20230301_1200', '20230415_1200']);
      expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(false);
      expect(fixture.nativeElement.querySelector('.shared-prompt')).not.toBeNull();

      (fixture.nativeElement.querySelector('.shared-prompt-button.primary') as HTMLElement).click();
      fixture.detectChanges();

      expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(true);
      expect(favorites.isFavorite('2024', PROJECTS[1].projects[0])).toBe(true);
      expect(app.selectedProject()?.images.length).toEqual(3);
      expect(fixture.nativeElement.querySelector('.shared-prompt')).toBeNull();
      expect(location.isCurrentPathEqualTo('/favorites')).toBe(true);
    });

    it('should keep viewing a shared link without merging it', async () => {
      const favorites = TestBed.inject(FavoritesService);
      favorites.toggle('2024', PROJECTS[1].projects[0]);

      const { app, fixture } = await openAt('/favorites?shared=2023/oak-bench');

      (fixture.nativeElement.querySelector('.shared-prompt-button:not(.primary)') as HTMLElement).click();
      fixture.detectChanges();

      expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(false);
      expect(app.selectedProject()?.desc).toEqual('Shared favorites');
      expect(fixture.nativeElement.querySelector('.shared-prompt')).toBeNull();
    });

    it('should show the favorited images for /favorites', async () => {
      TestBed.inject(FavoritesService).toggle('2024', PROJECTS[1].projects[0]);

      const { app } = await openAt('/favorites');

      expect(app.selectedYear()).toEqual(FAVORITES);
      expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['20241013_1750']);
    });

    describe('favorited photos in no project', () => {
      const withLoose: ProjectsByYear[] = [
        PROJECTS[0],
        { ...PROJECTS[1], images: [image('loose'), image('other')] },
      ];

      beforeEach(() => TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, withLoose));

      it('should include them in /favorites and the favorite count', async () => {
        const favorites = TestBed.inject(FavoritesService);
        favorites.toggle('2024', PROJECTS[1].projects[0]);
        favorites.togglePhoto('2024', 'loose');

        const { app } = await openAt('/favorites');

        expect(app.favoriteCount()).toEqual(2);
        // Favorited projects first, then the single photos, each under its own heading
        expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['20241013_1750', 'loose']);
      });

      it('should open /favorites with only a favorited photo', async () => {
        TestBed.inject(FavoritesService).togglePhoto('2024', 'other');

        const { app } = await openAt('/favorites');

        expect(app.selectedYear()).toEqual(FAVORITES);
        expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['other']);
      });

      it('should restore shared photos and skip ones that no longer exist', async () => {
        const { app, location } = await openAt('/favorites?shared=2024/photo/loose,2024/photo/gone,2023/oak-bench');

        const favorites = TestBed.inject(FavoritesService);
        expect(favorites.isPhotoFavorite('2024', 'loose')).toBe(true);
        expect(favorites.hasPath('/2024/photo/gone')).toBe(false);
        expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(true);
        expect(app.favoriteCount()).toEqual(2);
        expect(location.isCurrentPathEqualTo('/favorites')).toBe(true);
      });

      it('should hand the viewer the year of each loose photo only', async () => {
        const { app } = await openAt('/');

        expect([...app.loosePhotoYears()]).toEqual([
          ['https://example.com/loose.jpg', '2024'],
          ['https://example.com/other.jpg', '2024'],
        ]);
      });

      it('should narrow favorited photos by the search like a year', async () => {
        const favorites = TestBed.inject(FavoritesService);
        favorites.togglePhoto('2024', 'loose');
        favorites.toggle('2023', PROJECTS[0].projects[0]);
        const { app } = await openAt('/');

        app.searchChange('2024');
        expect(app.filteredFavoriteProjects()).toEqual([]);
        expect(app.filteredFavoritePhotos().map(place => place.image)).toEqual([image('loose')]);

        app.searchChange('bench');
        expect(app.filteredFavoriteProjects()).toEqual([{ year: '2023', projects: [PROJECTS[0].projects[0]] }]);
        expect(app.filteredFavoritePhotos()).toEqual([]);
      });
    });

    describe('favorited photos inside a project', () => {
      const withLoose: ProjectsByYear[] = [
        PROJECTS[0],
        { ...PROJECTS[1], images: [image('loose')] },
      ];
      const projectsHeading = 'Projects';
      const photosHeading = 'Photos';

      beforeEach(() => TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, withLoose));

      it('should split /favorites into projects and photos', async () => {
        const favorites = TestBed.inject(FavoritesService);
        favorites.toggle('2024', PROJECTS[1].projects[0]);
        favorites.togglePhoto('2023', '20230415_1200', 'Oak Bench');
        favorites.togglePhoto('2024', 'loose');

        const { app, fixture } = await openAt('/favorites');

        expect(app.favoriteCount()).toEqual(3);
        // Photos newest year first, as the home page lists them
        expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['20241013_1750', 'loose', '20230415_1200']);
        const headings = Array.from(fixture.nativeElement.querySelectorAll('.grid-section')) as HTMLElement[];
        expect(headings.map(heading => heading.textContent?.trim())).toEqual([projectsHeading, photosHeading]);
        const cells = Array.from(fixture.nativeElement.querySelectorAll('.image-cell')) as HTMLElement[];
        expect(cells.length).toEqual(3);
        expect(cells.every(cell => !!cell.querySelector('.tile-heart'))).toBe(true);
        // Mixed views say which project a picture is from
        expect(cells.map(cell => cell.querySelector('.image-source')?.textContent?.trim() ?? null))
          .toEqual(['Baby Rattles', null, 'Oak Bench']);
      });

      it('should split the home page Favorites group into projects and photos', async () => {
        const favorites = TestBed.inject(FavoritesService);
        favorites.toggle('2024', PROJECTS[1].projects[0]);
        favorites.togglePhoto('2023', '20230415_1200', 'Oak Bench');

        const { fixture } = await openAt('/');
        const group = fixture.nativeElement.querySelector('.favorites-group') as HTMLElement;

        expect(Array.from(group.querySelectorAll('.favorites-kind')).map(kind => kind.textContent?.trim()))
          .toEqual([projectsHeading, photosHeading]);
        expect(Array.from(group.querySelectorAll('.project-name')).map(name => name.textContent?.trim())).toEqual(['Baby Rattles']);
        expect(group.querySelectorAll('.photo-tile').length).toEqual(1);
      });

      it('should open a favorited project photo in its project, at that photo', async () => {
        TestBed.inject(FavoritesService).togglePhoto('2023', '20230415_1200', 'Oak Bench');
        const { app, fixture, location } = await openAt('/');
        const goSpy = vi.spyOn(location, 'go');

        (fixture.nativeElement.querySelector('.favorites-group .photo-button') as HTMLElement).click();
        fixture.detectChanges();

        expect(app.selectedProject()?.name).toEqual('Oak Bench');
        expect(app.selectedYear()).toEqual('2023');
        // The photo's own page, which the viewer opens at that photo
        expect(goSpy).toHaveBeenCalledWith('/2023/oak-bench/photo/20230415_1200');
      });

      it('should give every tile of a year view a heart, project photos included', async () => {
        const { fixture } = await openAt('/2023');
        const cells = Array.from(fixture.nativeElement.querySelectorAll('.image-cell')) as HTMLElement[];

        expect(cells.length).toEqual(3);
        expect(cells.every(cell => !!cell.querySelector('.tile-heart'))).toBe(true);
        (cells[1].querySelector('.tile-heart') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(TestBed.inject(FavoritesService).hasPath('/2023/oak-bench/photo/20230415_1200')).toBe(true);
        expect(fixture.nativeElement.querySelector('.photo-feed')).toBeNull();
      });

      it('should restore a shared project photo and count both kinds in the merge prompt', async () => {
        const favorites = TestBed.inject(FavoritesService);
        favorites.toggle('2024', PROJECTS[1].projects[0]);

        const { app, fixture } = await openAt('/favorites?shared=2023/oak-bench,2023/walnut-box/photo/20230601_1200,2024/photo/loose,2023/oak-bench/photo/gone');

        expect(app.sharedPaths()).toEqual(['/2023/oak-bench', '/2024/photo/loose', '/2023/walnut-box/photo/20230601_1200']);
        expect(fixture.nativeElement.querySelector('.shared-prompt-title').textContent.trim())
          .toEqual(`Someone shared 1 project and 2 photos with you`);
        expect(fixture.nativeElement.querySelector('.shared-prompt-text').textContent.trim()).toContain('3');
        expect((Array.from(fixture.nativeElement.querySelectorAll('.grid-section')) as HTMLElement[])
          .map(heading => heading.textContent?.trim())).toEqual([projectsHeading, photosHeading]);

        (fixture.nativeElement.querySelector('.shared-prompt-button.primary') as HTMLElement).click();
        fixture.detectChanges();

        expect(favorites.isPhotoFavorite('2023', '20230601_1200', 'Walnut Box')).toBe(true);
        expect(favorites.isPhotoFavorite('2024', 'loose')).toBe(true);
        expect(app.favoriteCount()).toEqual(4);
      });
    });

    describe('the captions switch', () => {
      const offered = SITE.gridDescriptions;
      const captions = (fixture: ComponentFixture<AppComponent>) =>
        fixture.nativeElement.querySelector('[role="switch"]') as HTMLButtonElement | null;
      beforeEach(() => {
        SITE.gridDescriptions = true;
        TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, [
          PROJECTS[0],
          { year: '2024', projects: [{ name: 'Baby Rattles', images: [{ ...image('20241013_1750'), desc: 'Glue up' }] }] },
        ]);
      });
      afterEach(() => {
        SITE.gridDescriptions = offered;
        localStorage.removeItem('grid-descriptions');
      });

      it('should take the descriptions off the tiles and put them back', async () => {
        const { fixture } = await openAt('/2024/baby-rattles');
        const shown = () => fixture.nativeElement.querySelectorAll('.image-caption').length;
        expect(shown()).toEqual(1);

        captions(fixture)!.click();
        fixture.detectChanges();
        expect(shown()).toEqual(0);
        expect(captions(fixture)!.getAttribute('aria-checked')).toEqual('false');

        captions(fixture)!.click();
        fixture.detectChanges();
        expect(shown()).toEqual(1);
      });

      it('should not show where no photo has a description', async () => {
        expect(captions((await openAt('/2023/oak-bench')).fixture)).toBeNull();
      });

      it('should not show on an opened photo, which always has its description', async () => {
        expect(captions((await openAt('/2024/baby-rattles/photo/20241013_1750')).fixture)).toBeNull();
      });

      it('should not show when the site has descriptions off', async () => {
        SITE.gridDescriptions = false;
        expect(captions((await openAt('/2024/baby-rattles')).fixture)).toBeNull();
      });
    });

    describe('the project heart', () => {
      it('should favorite the whole project from its own page', async () => {
        const { fixture } = await openAt('/2023/oak-bench');
        const favorites = TestBed.inject(FavoritesService);
        const button = () => fixture.nativeElement.querySelector('.project-favorite') as HTMLButtonElement;

        expect(button().getAttribute('aria-pressed')).toEqual('false');
        expect(button().getAttribute('aria-label')).toEqual(`Add the project Oak Bench to favorites`);
        expect(button().textContent?.trim()).toEqual(`Favorite this project`);

        button().click();
        fixture.detectChanges();

        expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(true);
        expect(favorites.isPhotoFavorite('2023', '20230301_1200', 'Oak Bench')).toBe(false);
        expect(button().getAttribute('aria-pressed')).toEqual('true');
        expect(button().getAttribute('aria-label')).toEqual(`Remove the project Oak Bench from favorites`);
      });

      it('should not show on a year or the favorites view', async () => {
        const { fixture } = await openAt('/2023');

        expect(fixture.nativeElement.querySelector('.project-favorite')).toBeNull();
      });

      it('should sit apart from the photo hearts in the feed', async () => {
        const { fixture } = await openAt('/2023/oak-bench?image=20230415_1200');
        const photoHeart = fixture.nativeElement.querySelectorAll('.photo-feed .tile-heart')[1] as HTMLButtonElement;

        expect(photoHeart.getAttribute('aria-label')).toContain('Add the photo ');
        photoHeart.click();
        fixture.detectChanges();

        const favorites = TestBed.inject(FavoritesService);
        expect(favorites.isPhotoFavorite('2023', '20230415_1200', 'Oak Bench')).toBe(true);
        expect(favorites.isFavorite('2023', PROJECTS[0].projects[0])).toBe(false);
        expect(fixture.nativeElement.querySelector('.project-favorite').getAttribute('aria-pressed')).toEqual('false');
        // One project's own page doesn't repeat its name under each picture
        expect(fixture.nativeElement.querySelector('.piece-source')).toBeNull();
      });
    });

    describe("a photo's own page", () => {
      it('should open a project photo page in its project at that photo, keeping the URL', async () => {
        const { app, fixture, location } = await openAt('/2023/oak-bench/photo/20230415_1200');

        expect(app.selectedProject()?.name).toEqual('Oak Bench');
        expect(fixture.nativeElement.querySelector('.photo-feed')).not.toBeNull();
        expect(location.path()).toEqual('/2023/oak-bench/photo/20230415_1200');
        // The page itself becomes the feed, with no card around it
        expect(fixture.nativeElement.querySelector('main').classList).toContain('feed');
        expect(TestBed.inject(Title).getTitle()).toEqual('Oak Bench, photo - Oak Bench (2023) - Woodworking Projects by Ryan Brock');
      });

      it('should open the project at its grid for a photo that is gone', async () => {
        const { app, fixture, location } = await openAt('/2023/oak-bench/photo/nope');

        expect(app.selectedProject()?.name).toEqual('Oak Bench');
        expect(fixture.nativeElement.querySelector('.photo-feed')).toBeNull();
        expect(location.path()).toEqual('/2023/oak-bench');
      });

      it('should put the page back to its usual look when leaving an open photo for home or stats', async () => {
        const { app, fixture, location } = await openAt('/2023/oak-bench/photo/20230415_1200');
        const main = fixture.nativeElement.querySelector('main') as HTMLElement;
        expect(main.classList).toContain('feed');

        (fixture.nativeElement.querySelector('.home-button') as HTMLButtonElement).click();
        fixture.detectChanges();
        expect(main.classList).not.toContain('feed');
        expect(fixture.nativeElement.querySelector('.container').classList).not.toContain('feed');
        expect(location.path()).toEqual('/');

        app.photoClick('2023', '20230415_1200', 'Oak Bench');
        fixture.detectChanges();
        fixture.detectChanges();
        expect(main.classList).toContain('feed');
        (fixture.nativeElement.querySelector('.stats-link') as HTMLElement).click();
        fixture.detectChanges();
        expect(main.classList).not.toContain('feed');
      });

      it('should open the photos from Large view, which goes while they are open or a search finds none', async () => {
        const { fixture, location } = await openAt('/2023');
        const large = () => fixture.nativeElement.querySelector('.large-view') as HTMLButtonElement | null;
        const viewer = fixture.debugElement.query(By.directive(ImagesViewerComponent)).componentInstance as ImagesViewerComponent;

        viewer.searchChange('nothing like it');
        fixture.detectChanges();
        expect(large()).toBeNull();
        viewer.searchChange('');
        fixture.detectChanges();

        large()!.click();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.photo-feed')).not.toBeNull();
        expect(location.path()).toContain('image=');
        expect(large()).toBeNull();
      });

      it('should go back to the project path from the feed', async () => {
        const { fixture, location } = await openAt('/2023/oak-bench/photo/20230415_1200');

        (fixture.nativeElement.querySelector('.back-button') as HTMLButtonElement).click();
        fixture.detectChanges();

        expect(location.path().split('?')[0]).toEqual('/2023/oak-bench');
      });
    });

    it('should show the stats page for /stats', async () => {
      const { app, fixture, location } = await openAt('/stats');

      expect(app.showStats()).toBe(true);
      expect(app.selectedProject()).toBeUndefined();
      expect(location.path()).toEqual('/stats');
      expect(fixture.nativeElement.querySelector('.home-button')).toBeTruthy();
    });

    it('should redirect an old ?year=&project= link to the project path', async () => {
      const { app, location } = await openAt('/?year=2023&project=Walnut%20Box');

      expect(app.selectedProject()?.name).toEqual('Walnut Box');
      expect(location.path()).toEqual('/2023/walnut-box');
    });
  });

  describe('history', () => {
    it('should slot home in under a deep link so back lands on home', async () => {
      const { app, location } = await openAt('/2023/oak-bench');

      location.back();

      expect(app.selectedProject()).toBeUndefined();
      expect(TestBed.inject(Title).getTitle()).toEqual('Woodworking Projects by Ryan Brock');
    });

    it('should show the previous project on back and the next on forward', async () => {
      const { app, location } = await openAt('/');

      app.projectClick(PROJECTS[0].projects[0], '2023');
      app.projectClick(PROJECTS[1].projects[0], '2024');
      expect(location.path()).toEqual('/2024/baby-rattles');

      location.back();
      expect(app.selectedProject()?.name).toEqual('Oak Bench');

      location.forward();
      expect(app.selectedProject()?.name).toEqual('Baby Rattles');
    });

    it('should leave the project selected when only its image params change', async () => {
      const { app, location } = await openAt('/2023/oak-bench');
      const project = app.selectedProject();

      location.go('/2023/oak-bench?image=20230415_1200&index=1');
      location.back();

      expect(app.selectedProject()).toBe(project);
    });
  });

  describe('navigating', () => {
    it('should move the URL and title when a project is clicked', async () => {
      const { app, location } = await openAt('/');

      app.projectClick(PROJECTS[0].projects[1], '2023');

      expect(app.selectedProject()?.name).toEqual('Walnut Box');
      expect(location.path()).toEqual('/2023/walnut-box');
      expect(TestBed.inject(Title).getTitle()).toEqual('Walnut Box (2023) - Woodworking Projects by Ryan Brock');
    });

    it('should limit a year to the projects matching the search', async () => {
      const { app, location } = await openAt('/');

      app.searchChange('walnut');
      app.allProjectsByYear('2023');

      expect(location.path()).toEqual('/2023');
      expect(app.selectedProject()?.images.map(image => image.name)).toEqual(['20230601_1200']);
    });

    it('should clear the selection and go to / on home', async () => {
      const { app, location } = await openAt('/2023/oak-bench');
      app.isImageEnlarged.set(true);

      app.homeClick();

      expect(app.selectedProject()).toBeUndefined();
      expect(app.selectedYear()).toEqual('');
      expect(app.isImageEnlarged()).toBe(false);
      expect(location.isCurrentPathEqualTo('/')).toBe(true);
    });

    it("should go back to the list from a project's back button, which says where it goes", async () => {
      const { app, fixture, location } = await openAt('/2023/oak-bench');

      const back = fixture.nativeElement.querySelector('.back-button') as HTMLButtonElement;
      const label = 'All projects';
      expect([back.textContent?.trim(), back.getAttribute('aria-label'), back.title]).toEqual([label, label, label]);
      expect(fixture.nativeElement.querySelector('button[aria-label="Home"]')).toBeNull();

      back.click();

      expect(app.selectedProject()).toBeUndefined();
      expect(location.path()).toEqual('/');
    });

    it('should come back to where the home list was left, and open projects at the top', async () => {
      const { app, fixture } = await openAt('/');
      const list = () => fixture.nativeElement.querySelector('app-project-list') as HTMLElement;
      const scrollY = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(700);
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
      try {
        list().scrollTop = 340;

        app.projectClick(app.data().projectsByYear.find(group => group.year === '2023')!.projects[0], '2023');
        fixture.detectChanges();
        expect(scrollTo.mock.calls).toEqual([[{ top: 0, behavior: 'instant' }]]);

        // Stepping to another project keeps the place in the list
        scrollY.mockReturnValue(0);
        app.jumpToProject(app.data().projectsByYear.find(group => group.year === '2024')!.projects[0], '2024');
        fixture.detectChanges();
        app.homeClick();
        fixture.detectChanges();
        await fixture.whenStable();

        expect(list().scrollTop).toEqual(340);
        expect(scrollTo).toHaveBeenLastCalledWith({ top: 700, behavior: 'instant' });
      } finally {
        scrollY.mockRestore();
        scrollTo.mockRestore();
      }
    });

    it('should go home from a Home button while a photo is open', async () => {
      const { app, fixture } = await openAt('/2023/oak-bench/photo/20230415_1200');

      const home = fixture.nativeElement.querySelector('button[aria-label="Home"]') as HTMLElement;
      expect(home.tagName).toEqual('BUTTON');
      expect(home.getAttribute('aria-label')).toEqual('Home');
      expect(home.getAttribute('title')).toEqual('Home');
      expect(home.querySelector('svg')?.getAttribute('aria-hidden')).toEqual('true');

      home.click();

      expect(app.selectedProject()).toBeUndefined();
    });

    it('should ignore a jump to the project already shown', async () => {
      const { app, location } = await openAt('/2023/oak-bench');
      const goSpy = vi.spyOn(location, 'go');

      app.jumpToProject(app.selectedProject()!, '2023');

      expect(goSpy).not.toHaveBeenCalled();
    });

    it('should close an enlarged image when jumping to another project', async () => {
      const { app } = await openAt('/2023/oak-bench');
      app.isImageEnlarged.set(true);

      app.jumpToProject(PROJECTS[1].projects[0], '2024');

      expect(app.isImageEnlarged()).toBe(false);
      expect(app.selectedProject()?.name).toEqual('Baby Rattles');
    });

    describe('jumping to a photo in no project', () => {
      beforeEach(() => TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, [
        PROJECTS[0],
        { ...PROJECTS[1], images: [{ ...image('loose'), desc: 'Barn Owl' }, image('other')] },
      ]));

      const choose = (fixture: ComponentFixture<AppComponent>, query: string) => {
        const palette = fixture.debugElement.query(By.directive(CommandPaletteComponent)).componentInstance as CommandPaletteComponent;
        palette.palette.open();
        fixture.detectChanges();
        palette.onQuery(query);
        palette.onKeydown(new KeyboardEvent('keydown', { key: 'Enter' }));
        fixture.detectChanges();
      };

      it('should open it in its year through the same handler as its home page thumbnail', async () => {
        const { app, fixture, location } = await openAt('/2023/oak-bench');
        app.isImageEnlarged.set(true);
        const photoClick = vi.spyOn(app, 'photoClick');
        const goSpy = vi.spyOn(location, 'go');

        choose(fixture, 'barn owl');

        expect(photoClick).toHaveBeenCalledWith('2024', 'loose');
        expect(app.isImageEnlarged()).toBe(false);
        expect(app.selectedYear()).toEqual('2024');
        expect(goSpy).toHaveBeenCalledWith('/2024/photo/loose');
      });

      it('should drop a home search that would hide the photo, and keep one that shows it', async () => {
        const { app, fixture } = await openAt('/');

        app.searchChange('rattles');
        choose(fixture, 'barn owl');
        expect(app.searchTerm()).toEqual('');
        expect(app.selectedProject()?.images.map(image => image.name)).toContain('loose');

        app.searchChange('owl');
        app.jumpToPhoto('2024', 'loose');
        expect(app.searchTerm()).toEqual('owl');
      });
    });

    const navLinks = (fixture: ComponentFixture<AppComponent>): HTMLAnchorElement[] =>
      Array.from(fixture.nativeElement.querySelectorAll('.project-nav-link'));

    it('should link to the previous and next projects in home page order', async () => {
      const { fixture } = await openAt('/2023/oak-bench');

      const links = navLinks(fixture);
      expect(links.map(link => link.getAttribute('href'))).toEqual(['/2024/baby-rattles', '/2023/walnut-box']);
      expect(links.map(link => link.querySelector('.project-nav-name')!.textContent)).toEqual(['2024 Baby Rattles', '2023 Walnut Box']);
      expect(links.map(link => link.querySelector('.project-nav-label')!.textContent!.replace(/\s+/g, ' ').trim()))
        .toEqual(['← Previous Project', 'Project Next →']);
    });

    it('should mark each link as a project and say so in its name', async () => {
      const { fixture } = await openAt('/2023/oak-bench');

      const links = navLinks(fixture);
      expect(links.map(link => link.querySelector('.project-nav-kind')!.classList.contains('photo'))).toEqual([false, false]);
      expect(links.map(link => link.getAttribute('aria-label'))).toEqual([
        'Previous project: Baby Rattles, 2024',
        'Next project: Walnut Box, 2023',
      ]);
    });

    it('should leave out the side with nothing there', async () => {
      const first = await openAt('/2024/baby-rattles');
      expect(navLinks(first.fixture).map(link => link.classList.contains('next'))).toEqual([true]);
    });

    it('should leave out next on the last project', async () => {
      const { fixture } = await openAt('/2023/walnut-box');
      expect(navLinks(fixture).map(link => link.classList.contains('previous'))).toEqual([true]);
    });

    describe('with photos in no project', () => {
      // 2024: loose photos before and after its project; 2023: projects only
      const withLoose: ProjectsByYear[] = [
        PROJECTS[0],
        {
          ...PROJECTS[1],
          images: [
            { ...image('owl'), desc: 'Carved owl' },
            { ...image('20241101_0900'), desc: 'Fox sketch', after: 'Baby Rattles' },
            { ...image('20241102_0900'), after: 'Baby Rattles' },
          ],
        },
      ];
      beforeEach(() => TestBed.inject(TransferState).set(PROJECTS_STATE_KEY, withLoose));

      it('should open a photo in no project in its year at that photo', async () => {
        const { app, fixture, location } = await openAt('/2024/photo/20241101_0900');

        expect(app.selectedYear()).toEqual('2024');
        expect(fixture.nativeElement.querySelector('.photo-feed')).not.toBeNull();
        expect(location.path()).toEqual('/2024/photo/20241101_0900');
      });

      it('should step from a project onto the photos beside it, marked as photos', async () => {
        const { fixture } = await openAt('/2024/baby-rattles');

        const links = navLinks(fixture);
        expect(links.map(link => link.getAttribute('href'))).toEqual(['/2024/photo/owl', '/2024/photo/20241101_0900']);
        expect(links.map(link => link.querySelector('.project-nav-name')!.textContent)).toEqual(['2024 Carved owl', '2024 Fox sketch']);
        expect(links.map(link => link.querySelector('.project-nav-kind')!.classList.contains('photo'))).toEqual([true, true]);
        expect(links.map(link => link.querySelector('.project-nav-kind')!.textContent!.trim())).toEqual(['Photo', 'Photo']);
        expect(links.map(link => link.getAttribute('aria-label'))).toEqual([
          'Previous photo: Carved owl, 2024',
          'Next photo: Fox sketch, 2024',
        ]);
      });

      it('should open the photo on its own the way the home page does', async () => {
        const { app, fixture, location } = await openAt('/2024/baby-rattles');
        const photoClick = vi.spyOn(app, 'photoClick');
        const goSpy = vi.spyOn(location, 'go');

        const next = fixture.nativeElement.querySelector('.project-nav-link.next') as HTMLAnchorElement;
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        next.dispatchEvent(click);
        fixture.detectChanges();

        expect(click.defaultPrevented).toBe(true);
        expect(photoClick).toHaveBeenCalledWith('2024', '20241101_0900');
        expect(goSpy).toHaveBeenCalledWith('/2024/photo/20241101_0900');
        expect(app.selectedYear()).toEqual('2024');
      });

      it('should show the sequence from a photo opened on its own and step on to a project', async () => {
        const { app, fixture, location } = await openAt('/2024?image=20241102_0900');
        fixture.detectChanges();

        const links = navLinks(fixture);
        expect(links.map(link => link.getAttribute('href'))).toEqual(['/2024/photo/20241101_0900', '/2023/oak-bench']);
        expect(links[0].getAttribute('aria-label')).toEqual('Previous photo: Fox sketch, 2024');
        expect(links[1].getAttribute('aria-label')).toEqual('Next project: Oak Bench, 2023');

        links[1].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
        fixture.detectChanges();

        expect(app.selectedProject()?.name).toEqual('Oak Bench');
        expect(location.path()).toEqual('/2023/oak-bench');
      });

      it('should name a photo with no description by its year', async () => {
        const { fixture } = await openAt('/2024?image=20241101_0900');
        fixture.detectChanges();

        expect(navLinks(fixture)[1].getAttribute('aria-label')).toEqual('Next photo: Photo from 2024, 2024');
      });

      it('should have no previous on the first photo of the newest year', async () => {
        const { fixture } = await openAt('/2024?image=owl');
        fixture.detectChanges();

        expect(navLinks(fixture).map(link => link.classList.contains('next'))).toEqual([true]);
      });

      it('should show no links in the year grid', async () => {
        const grid = await openAt('/2024');
        expect(grid.fixture.nativeElement.querySelector('.project-nav')).toBeNull();
      });

      it('should show no links for a project photo opened in its year', async () => {
        const { fixture } = await openAt('/2024?image=20241013_1750');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.project-nav')).toBeNull();
      });
    });

    it('should show no project links for a whole year', async () => {
      const { fixture } = await openAt('/2023');

      expect(fixture.nativeElement.querySelector('.project-nav')).toBeNull();
    });

    it('should swap to the next project in place on a plain click', async () => {
      const { app, fixture, location } = await openAt('/2024/baby-rattles');

      const next = fixture.nativeElement.querySelector('.project-nav-link.next') as HTMLAnchorElement;
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
      next.dispatchEvent(click);

      expect(click.defaultPrevented).toBe(true);
      expect(app.selectedProject()?.name).toEqual('Oak Bench');
      expect(location.path()).toEqual('/2023/oak-bench');
    });

    it('should show jump and stats as labelled icon buttons', async () => {
      const { fixture } = await openAt('/');

      const jump = fixture.nativeElement.querySelector(`button[aria-label="${PALETTE_LABEL}"]`) as HTMLButtonElement;
      expect(PALETTE_LABEL).toEqual('Jump to a project or photo');
      expect(jump.title).toEqual(`${PALETTE_LABEL} (Ctrl K)`);
      expect(jump.getAttribute('aria-haspopup')).toEqual('dialog');
      expect(jump.textContent?.trim()).toEqual('');
      expect(jump.querySelector('svg')?.getAttribute('aria-hidden')).toEqual('true');

      const stats = fixture.nativeElement.querySelector('a[aria-label="Stats"]') as HTMLAnchorElement;
      expect(stats.getAttribute('href')).toEqual('/stats');
      expect(stats.title).toEqual('Stats');
      expect(stats.textContent?.trim()).toEqual('');
      expect(stats.querySelector('svg')?.getAttribute('aria-hidden')).toEqual('true');
    });

    it('should open the command palette from the jump button', async () => {
      const { app, fixture } = await openAt('/');

      (fixture.nativeElement.querySelector(`button[aria-label="${PALETTE_LABEL}"]`) as HTMLButtonElement).click();

      expect(app.palette.isOpen()).toBe(true);
    });

    it('should open the stats page from its link and come back home', async () => {
      const { app, fixture, location } = await openAt('/');

      const stats = fixture.nativeElement.querySelector('a[aria-label="Stats"]') as HTMLAnchorElement;
      stats.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
      fixture.detectChanges();

      expect(app.showStats()).toBe(true);
      expect(location.path()).toEqual('/stats');
      expect(TestBed.inject(Title).getTitle()).toEqual('Shop Stats - Woodworking Projects by Ryan Brock');
      expect(fixture.nativeElement.querySelector('app-stats')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('app-project-list')).toBeNull();

      app.homeClick();
      fixture.detectChanges();

      expect(app.showStats()).toBe(false);
      expect(fixture.nativeElement.querySelector('app-project-list')).toBeTruthy();
    });

    it('should leave the stats page for a project picked from it', async () => {
      const { app, location } = await openAt('/stats');

      app.jumpToProject(PROJECTS[1].projects[0], '2024');

      expect(app.showStats()).toBe(false);
      expect(location.path()).toEqual('/2024/baby-rattles');
    });

    it('should leave a ctrl click to the browser so it opens a new tab', async () => {
      const { app, fixture } = await openAt('/2023/oak-bench');

      const next = fixture.nativeElement.querySelector('.project-nav-link.next') as HTMLAnchorElement;
      next.addEventListener('click', event => event.preventDefault()); // keep jsdom from navigating
      const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true });
      next.dispatchEvent(click);

      expect(app.selectedProject()?.name).toEqual('Oak Bench');
    });
  });

  describe('messages', () => {
    const content = { ...EMPTY_MESSAGE, to: 'The Smiths', message: 'Hello', photos: [] as string[] };

    it('should show the message in the link on its own, without the site tools', async () => {
      const { fixture, app, location } = await openAt(`/message#${await encodeMessage(content)}`);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('h1').textContent).toBe('For The Smiths');
      });

      expect(app.messageView()).toBe('read');
      expect(location.path(true)).toContain('#');
      expect(fixture.nativeElement.querySelector('.top-bar, app-command-palette, app-project-list')).toBeNull();
      expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    });

    it("should open a photo's project, and home, from a message", async () => {
      const { fixture, app, location } = await openAt(`/message#${await encodeMessage(content)}`);
      app.openPlace([...app.placesByUrl().values()].find(place => place.project === 'Oak Bench')!);
      fixture.detectChanges();
      expect(location.path()).toBe('/2023/oak-bench');
      expect(app.messageView()).toBeNull();
      expect(fixture.nativeElement.querySelector('app-message-page')).toBeNull();

      app.homeClick();
      expect(location.path()).toBe('/');
    });

    it('should open the page that writes one only from its address', async () => {
      const { fixture } = await openAt('/message/new');
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('app-message-builder')).not.toBeNull();
      });
      fixture.componentInstance.homeClick();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('a[href*="message"]')).toBeNull();
    });
  });
});
