import { TestBed } from '@angular/core/testing';
import { SITE } from '../site.config';
import { GridDescriptionsService } from './grid-descriptions.service';

describe('GridDescriptionsService', () => {
  const offered = SITE.gridDescriptions;
  beforeEach(() => {
    SITE.gridDescriptions = true;
    localStorage.removeItem('grid-descriptions');
  });
  afterEach(() => {
    SITE.gridDescriptions = offered;
    localStorage.removeItem('grid-descriptions');
  });

  it('should show descriptions until they are turned off, and remember it', () => {
    const service = TestBed.inject(GridDescriptionsService);
    expect(service.shown()).toBe(true);

    service.toggle();
    expect(service.shown()).toBe(false);

    TestBed.resetTestingModule();
    const nextVisit = TestBed.inject(GridDescriptionsService);
    expect(nextVisit.shown()).toBe(false);
    nextVisit.toggle();
    expect(nextVisit.shown()).toBe(true);
  });

  it('should never show them when the site has them off, whatever was chosen', () => {
    localStorage.setItem('grid-descriptions', 'on');
    SITE.gridDescriptions = false;

    const service = TestBed.inject(GridDescriptionsService);
    expect(service.offered).toBe(false);
    expect(service.shown()).toBe(false);
  });
});
