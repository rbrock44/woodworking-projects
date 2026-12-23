import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Project } from '../../type/project.type';

/** Past this many months the stamps stop being a short stack and start being a column of their own */
const MAX_MONTH_STAMPS = 4;

/**
 * What's open above the photos: for a real project its stamped year, its name as the page heading with the whole
 * project's favorite pill, when it was built and its description. A year, All or Favorites view has no name, so the
 * year itself is the heading.
 */
@Component({
  selector: 'app-project-meta',
  templateUrl: './project-meta.component.html',
  styleUrl: './project-meta.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectMetaComponent {
  readonly year = input.required<string>();
  readonly project = input.required<Project>();
  readonly monthRange = input<string | null>(null);
  /** The same months one to a string, for stamping a box each */
  readonly months = input<readonly string[]>([]);
  /** The open project's own favorite state; false for a view with no name. */
  readonly isFavorite = input(false);
  readonly favoriteToggle = output<void>();
  /** The year is stamped only when it really is one: All and Favorites are groups, not years. */
  readonly stampYear = computed(() => (/^\d{4}$/.test(this.year()) ? this.year() : null));

  /**
   * A box per month, but only up to four: a project shot across most of a year would stack a tower of boxes
   * taller than the name and description beside it, so a long spread falls back to the one range box.
   */
  readonly monthStamps = computed(() => {
    const months = this.months();
    return this.stampYear() && months.length <= MAX_MONTH_STAMPS ? months : [];
  });
}
