import { describe, expect, it } from 'vitest';

import readme from '../../README.md?raw';
import { BUG_PAGES } from '../../vite.config.ts';
import { BUG_IDS, BUGS, bugById } from './catalog.ts';
import { FINDINGS } from './findings.ts';

const pages = import.meta.glob<string>('../../bugs/*/index.html', { query: '?raw', import: 'default', eager: true });
const EM_DASH = '\u2014';

describe('bug pages', () => {
  it('has one built page per bug, naming its bug', () => {
    expect(BUGS.map(({ id }) => id)).toEqual(BUG_IDS);
    expect(BUGS.map(({ slug }) => slug)).toEqual(BUG_PAGES);
    expect(Object.keys(pages).sort()).toEqual(BUG_PAGES.map((slug) => `../../bugs/${slug}/index.html`).sort());
    for (const { id, slug } of BUGS) {
      expect(pages[`../../bugs/${slug}/index.html`]).toContain(`data-bug="${id}"`);
      expect(bugById(id)?.slug).toBe(slug);
    }
  });

  it('explains every bug and says what to look for on each of its boards', () => {
    for (const bug of BUGS) {
      for (const text of [bug.summary, bug.problem, bug.cause, bug.fix, ...bug.tryIt, ...bug.steps, ...bug.code]) {
        expect(text).not.toBe('');
      }
      expect(bug.tryIt.length).toBeGreaterThanOrEqual(1);
      expect(bug.builds.length).toBeGreaterThanOrEqual(2);
      expect(new Set(bug.builds).size).toBe(bug.builds.length);
      expect(Object.keys(bug.see).sort()).toEqual([...bug.builds].sort());
      expect(Object.keys(bug.lookFor).sort()).toEqual([...bug.builds].sort());
      expect(JSON.stringify(bug)).not.toContain(EM_DASH);
    }
  });

  it('compares stock with fixed for bugs on main, and the builds around each regression', () => {
    expect(bugById('R1')?.builds).toEqual(['handlers', 'handlersReviewed']);
    expect(bugById('R2')?.builds).toEqual(['optimized', 'optimizedReviewed', 'simple', 'stock']);
    expect(BUGS.filter(({ id }) => id.startsWith('B')).every(({ builds }) => builds.join() === 'stock,fixed')).toBe(true);
  });
});

describe('review findings', () => {
  it('has unique ids, complete rows, and links only to existing pages', () => {
    expect(new Set(FINDINGS.map(({ id }) => id)).size).toBe(FINDINGS.length);
    for (const finding of FINDINGS) {
      for (const text of [finding.finding, finding.livedIn, finding.fix, finding.demo]) expect(text).not.toBe('');
      expect(JSON.stringify(finding)).not.toContain(EM_DASH);
      if (finding.page) expect(bugById(finding.page)).toBeDefined();
      if (!finding.page && !finding.scenarios) expect(finding.demo).toMatch(/^No demo: /);
    }
  });

  it('covers every bug page and lists each finding in the README table', () => {
    const covered = new Set(FINDINGS.flatMap(({ page }) => (page ? [page] : [])));
    for (const id of BUG_IDS) expect(covered.has(id)).toBe(true);
    for (const { id } of FINDINGS) expect(readme).toMatch(new RegExp(`^\\| ${id} \\|`, 'm'));
  });
});
