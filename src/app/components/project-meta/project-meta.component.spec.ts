import { TestBed } from '@angular/core/testing';
import { ProjectMetaComponent } from './project-meta.component';

describe('ProjectMetaComponent', () => {
  function render(name: string, year = '2024', months: string[] = []) {
    const fixture = TestBed.createComponent(ProjectMetaComponent);
    fixture.componentRef.setInput('year', year);
    fixture.componentRef.setInput('project', { name, desc: 'A bench', images: [] });
    fixture.componentRef.setInput('monthRange', 'March to April');
    fixture.componentRef.setInput('months', months);
    fixture.detectChanges();
    return fixture;
  }

  const stamped = (element: HTMLElement) =>
    [...element.querySelectorAll('.months-stamp')].map(stamp => stamp.textContent!.trim());

  it('should show a project with its favorite pill, when it was built and its description', () => {
    const fixture = render('Oak Bench');
    const toggles: number[] = [];
    fixture.componentInstance.favoriteToggle.subscribe(() => toggles.push(1));
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1.project-title')!.textContent).toContain('Oak Bench');
    expect(element.querySelector('.year-stamp')!.textContent).toContain('2024');
    expect(element.querySelector('.months-stamp')!.textContent).toContain('Built March to April');
    expect(element.querySelector('.meta-desc')!.textContent).toContain('A bench');
    (element.querySelector('.project-favorite') as HTMLButtonElement).click();
    expect(toggles).toEqual([1]);
  });

  it('should offer Large view only when told there are photos to show, and pass on a press', () => {
    const fixture = render('Oak Bench');
    const element = fixture.nativeElement as HTMLElement;
    const presses: number[] = [];
    fixture.componentInstance.largeView.subscribe(() => presses.push(1));
    expect(element.querySelector('.large-view')).toBeNull();

    fixture.componentRef.setInput('canViewLarge', true);
    fixture.detectChanges();
    (element.querySelector('.large-view') as HTMLButtonElement).click();
    expect(presses).toEqual([1]);
  });

  it('should offer the captions switch only when told its state, and pass on a press', () => {
    const fixture = render('Oak Bench');
    const element = fixture.nativeElement as HTMLElement;
    const captions = () => element.querySelector('[role="switch"]') as HTMLButtonElement | null;
    const presses: number[] = [];
    fixture.componentInstance.descriptionsToggle.subscribe(() => presses.push(1));
    expect(captions()).toBeNull();

    fixture.componentRef.setInput('descriptions', false);
    fixture.detectChanges();
    expect(captions()!.getAttribute('aria-checked')).toEqual('false');
    expect(captions()!.textContent!.trim()).toEqual('Captions');
    captions()!.click();
    expect(presses).toEqual([1]);
  });

  it('should make the year the heading for a view with no name', () => {
    const fixture = render('');
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h1.project-title')!.textContent).toContain('2024');
    expect(element.querySelector('.year-stamp')).toBeNull();
    expect(element.querySelector('.project-favorite')).toBeNull();
    expect(element.querySelector('.months-stamp')).toBeNull();
  });

  it('should not stamp a group that is not a year, so All does not show its name twice', () => {
    const element = render('All', 'All', ['March', 'April']).nativeElement as HTMLElement;

    expect(element.querySelector('.year-stamp')).toBeNull();
    expect(element.querySelector('h1.project-title')!.textContent).toContain('All');
    expect(element.querySelector('.meta-head')!.classList).toContain('no-stamp');
    expect(stamped(element)).toEqual([]);
  });

  it('should offer no favorite pill for All, which is the whole gallery and not one project', () => {
    const element = render('All', 'All').nativeElement as HTMLElement;

    expect(element.querySelector('.project-favorite')).toBeNull();
  });

  it('should offer the favorite pill for a real project', () => {
    const element = render('Oak Bench').nativeElement as HTMLElement;

    expect(element.querySelector('.project-favorite')).not.toBeNull();
  });

  it('should stamp a box for each month it was built in', () => {
    const element = render('Oak Bench', '2024', ['March', 'April']).nativeElement as HTMLElement;

    expect(stamped(element)).toEqual(['March', 'April']);
    expect(element.querySelector('.meta-stamp-note')!.textContent).toEqual('Built March to April');
  });

  it('should fall back to the one range box when the months would stack too tall', () => {
    const months = ['June', 'July', 'August', 'September', 'October'];
    const element = render('Oak Bench', '2024', months).nativeElement as HTMLElement;

    expect(stamped(element)).toEqual(['Built March to April']);
  });
});
