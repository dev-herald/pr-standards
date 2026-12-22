import { describe, expect, it } from 'vitest';
import { lintPullRequest } from '../lint';
import type { PrStandards } from '../standards';

function standards(overrides?: {
  title?: Partial<PrStandards['title']>;
  description?: Partial<PrStandards['description']>;
}): PrStandards {
  return {
    title: {
      types: ['feat', 'fix', 'chore'],
      scopes: ['api', 'web'],
      scopeRequirement: 'optional',
      allowBreakingChanges: true,
      titleDelimiter: 'colon',
      ...overrides?.title,
    },
    description: {
      heading: 'Summary',
      level: 2,
      requiredForTypes: ['feat', 'fix'],
      ...overrides?.description,
    },
  };
}

describe('title', () => {
  it('accepts a type and a non-empty subject', () => {
    expect(lintPullRequest('feat: add standards', summaryBody(), standards()).ok).toBe(true);
  });

  it('matches the type without regard to case', () => {
    expect(lintPullRequest('Feat: add standards', summaryBody(), standards()).ok).toBe(true);
  });

  it('accepts an allowed scope', () => {
    expect(lintPullRequest('feat(api): add standards', summaryBody(), standards()).ok).toBe(true);
  });

  it('accepts a breaking-change marker when the project allows it', () => {
    expect(lintPullRequest('feat(api)!: add standards', summaryBody(), standards()).ok).toBe(true);
  });

  it('rejects a type that is not configured', () => {
    const result = lintPullRequest('docs: add standards', summaryBody(), standards());
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining('Allowed types: feat, fix, chore'),
    });
  });

  it('prefers the longest matching type', () => {
    const result = lintPullRequest(
      'fixup: tidy tests',
      '',
      standards({
        title: { types: ['fix', 'fixup', 'chore'] },
        description: { requiredForTypes: [] },
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects an empty subject', () => {
    const result = lintPullRequest('feat:   ', summaryBody(), standards());
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must include a space and a non-empty subject after the colon.',
    });
  });

  it('rejects a subject that is not separated by whitespace', () => {
    const result = lintPullRequest('feat:add standards', summaryBody(), standards());
    expect(result).toMatchObject({ ok: false });
  });

  it('rejects a scope when scopes are off', () => {
    const result = lintPullRequest(
      'chore(api): tidy',
      '',
      standards({ title: { scopeRequirement: 'off', scopes: [] } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must not include a scope.',
    });
  });

  it('requires a scope when the project says so', () => {
    const result = lintPullRequest(
      'feat: add standards',
      summaryBody(),
      standards({ title: { scopeRequirement: 'required' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining('must include a scope'),
    });
  });

  it('rejects an unknown scope', () => {
    const result = lintPullRequest('feat(docs): add standards', summaryBody(), standards());
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title has an unknown scope "docs". Allowed scopes: api, web.',
    });
  });

  it('matches scope tokens without regard to case', () => {
    expect(lintPullRequest('feat(API): add standards', summaryBody(), standards()).ok).toBe(true);
  });

  it('rejects a breaking-change marker when the project does not allow it', () => {
    const result = lintPullRequest(
      'feat!: add standards',
      summaryBody(),
      standards({ title: { allowBreakingChanges: false } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining('breaking change'),
    });
  });

  it('keeps a slash in a colon subject', () => {
    expect(lintPullRequest('feat: calculator/widget', summaryBody(), standards()).ok).toBe(true);
  });

  it('rejects a slash title when the delimiter is colon', () => {
    const result = lintPullRequest('feat/calculator widget', summaryBody(), standards());
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must use <type>(<scope>)!: <subject>. Allowed types: feat, fix, chore.',
    });
  });
});

describe('slash delimiter', () => {
  it('accepts an unscoped slash title when the delimiter is both', () => {
    expect(
      lintPullRequest('feat/calculator widget', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('accepts optional whitespace after the slash', () => {
    expect(
      lintPullRequest('feat/ calculator widget', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('keeps extra slashes in a slash subject', () => {
    expect(
      lintPullRequest('feat/calculator/widget', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('matches a slash type without regard to case', () => {
    expect(
      lintPullRequest('Feat/calculator widget', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('still accepts a colon title when the delimiter is both', () => {
    expect(
      lintPullRequest('feat: add standards', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('still accepts a scoped colon title when the delimiter is both', () => {
    expect(
      lintPullRequest('feat(api): add standards', summaryBody(), standards({ title: { titleDelimiter: 'both' } })).ok,
    ).toBe(true);
  });

  it('rejects an empty slash subject', () => {
    const result = lintPullRequest('feat/', summaryBody(), standards({ title: { titleDelimiter: 'both' } }));
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must include a non-empty subject after the slash.',
    });
  });

  it('rejects a whitespace-only slash subject', () => {
    const result = lintPullRequest('feat/   ', summaryBody(), standards({ title: { titleDelimiter: 'both' } }));
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must include a non-empty subject after the slash.',
    });
  });

  it('rejects a scoped slash title', () => {
    const result = lintPullRequest(
      'feat(api)/calculator widget',
      summaryBody(),
      standards({ title: { titleDelimiter: 'both' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must use <type>(<scope>)!: <subject> or <type>/<subject>.',
    });
  });

  it('rejects a breaking slash title', () => {
    const result = lintPullRequest(
      'feat!/calculator widget',
      summaryBody(),
      standards({ title: { titleDelimiter: 'both' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must use <type>(<scope>)!: <subject> or <type>/<subject>.',
    });
  });

  it('rejects an unscoped slash title when a scope is required', () => {
    const result = lintPullRequest(
      'feat/calculator widget',
      summaryBody(),
      standards({ title: { titleDelimiter: 'both', scopeRequirement: 'required' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining('must include a scope'),
    });
  });

  it('accepts an unscoped slash title when the delimiter is slash', () => {
    expect(
      lintPullRequest('feat/calculator widget', summaryBody(), standards({ title: { titleDelimiter: 'slash' } })).ok,
    ).toBe(true);
  });

  it('rejects an unscoped colon title when the delimiter is slash', () => {
    const result = lintPullRequest(
      'feat: add standards',
      summaryBody(),
      standards({ title: { titleDelimiter: 'slash' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message: 'Pull request title must use <type>/<subject> or <type>(<scope>)!: <subject>.',
    });
  });

  it('still accepts a scoped colon title when the delimiter is slash', () => {
    expect(
      lintPullRequest(
        'feat(api): add standards',
        summaryBody(),
        standards({ title: { titleDelimiter: 'slash' } }),
      ).ok,
    ).toBe(true);
  });
});

describe('description', () => {
  it('skips the description when the type is not required', () => {
    expect(lintPullRequest('chore: tidy workflow', '', standards()).ok).toBe(true);
  });

  it('requires a description for a slash title when the type needs one', () => {
    const result = lintPullRequest(
      'feat/calculator widget',
      '',
      standards({ title: { titleDelimiter: 'both' } }),
    );
    expect(result).toMatchObject({
      ok: false,
      message:
        'Pull request description must include a non-empty ## Summary section when the title type is feat.',
    });
  });

  it('requires a non-empty level-2 section for a required type', () => {
    const result = lintPullRequest('feat: add standards', '', standards());
    expect(result).toMatchObject({
      ok: false,
      message:
        'Pull request description must include a non-empty ## Summary section when the title type is feat.',
    });
  });

  it('accepts a matching heading with content', () => {
    expect(lintPullRequest('fix: handle 404', summaryBody(), standards()).ok).toBe(true);
  });

  it('accepts a closing hash on the heading', () => {
    expect(lintPullRequest('feat: add standards', '## Summary ##\n\nDescribe the change.\n', standards()).ok).toBe(
      true,
    );
  });

  it('matches the heading without regard to case or repeated whitespace', () => {
    const body = '##   summary   of work  \n\nShipped the check.\n';
    expect(
      lintPullRequest('feat: add standards', body, standards({ description: { heading: 'Summary of work' } })).ok,
    ).toBe(true);
  });

  it('rejects a heading that has no content', () => {
    const result = lintPullRequest('feat: add standards', '## Summary\n\n', standards());
    expect(result).toMatchObject({
      ok: false,
      message: expect.stringContaining('empty ## Summary section'),
    });
  });

  it('does not count HTML comments as section content', () => {
    const body = '## Summary\n\n<!-- hidden -->\n';
    const result = lintPullRequest('feat: add standards', body, standards());
    expect(result.ok).toBe(false);
  });

  it('accepts content around an HTML comment', () => {
    const body = '## Summary\n\n<!-- hidden -->\nVisible text.\n';
    expect(lintPullRequest('feat: add standards', body, standards()).ok).toBe(true);
  });

  it('ignores headings inside fenced code', () => {
    const body = ['```md', '## Summary', 'not a section', '```', '', '## Other', '', 'nope'].join('\n');
    const result = lintPullRequest('feat: add standards', body, standards());
    expect(result.ok).toBe(false);
  });

  it('reads a real heading that follows a fence', () => {
    const body = ['```', '## Summary', '```', '', '## Summary', '', 'Actual change.'].join('\n');
    expect(lintPullRequest('feat: add standards', body, standards()).ok).toBe(true);
  });

  it('keeps subsection text in the section', () => {
    const body = '## Summary\n\n### Detail\n\nThe change itself.\n';
    expect(lintPullRequest('feat: add standards', body, standards()).ok).toBe(true);
  });

  it('stops the section at the next level-2 heading', () => {
    const body = '## Summary\n\n## Other\n\nThis is not the summary.\n';
    const result = lintPullRequest('feat: add standards', body, standards());
    expect(result.ok).toBe(false);
  });

  it('accepts a later matching section when an earlier one is empty', () => {
    const body = '## Summary\n\n## Summary\n\nNow there is content.\n';
    expect(lintPullRequest('feat: add standards', body, standards()).ok).toBe(true);
  });
});

function summaryBody(): string {
  return '## Summary\n\nDescribe the change.\n';
}
