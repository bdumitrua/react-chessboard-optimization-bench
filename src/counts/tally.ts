import { CATEGORIES, type Category } from './fiberCounts.ts';

export type CategoryCounts = Record<Category, number>;
export type CategorySummary = Record<Category, { total: number; peak: number }>;

function zero(): CategoryCounts {
  return Object.fromEntries(CATEGORIES.map((category) => [category, 0])) as CategoryCounts;
}

/** Render counts per category for each scripted step: totals for the run and the most renders in a single step. */
export class StepTally {
  private open: CategoryCounts | null = null;
  private readonly totals = zero();
  private readonly peaks = zero();
  steps = 0;

  get isOpen(): boolean {
    return this.open !== null;
  }

  begin() {
    this.open = zero();
  }

  /** Renders outside a step, such as resetting the board between drags, are not counted. */
  add(category: Category) {
    if (this.open) this.open[category] += 1;
  }

  end() {
    if (!this.open) return;
    for (const category of CATEGORIES) {
      this.totals[category] += this.open[category];
      this.peaks[category] = Math.max(this.peaks[category], this.open[category]);
    }
    this.steps += 1;
    this.open = null;
  }

  summary(): CategorySummary {
    return Object.fromEntries(
      CATEGORIES.map((category) => [category, { total: this.totals[category], peak: this.peaks[category] }]),
    ) as CategorySummary;
  }
}
