"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const lint_1 = require("../lint");
function standards(overrides) {
    return {
        title: {
            types: ['feat', 'fix', 'chore'],
            scopes: ['api', 'web'],
            scopeRequirement: 'optional',
            allowBreakingChanges: true,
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
(0, vitest_1.describe)('title', () => {
    (0, vitest_1.it)('accepts a type and a non-empty subject', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('matches the type without regard to case', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('Feat: add standards', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('accepts an allowed scope', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat(api): add standards', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('accepts a breaking-change marker when the project allows it', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat(api)!: add standards', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('rejects a type that is not configured', () => {
        const result = (0, lint_1.lintPullRequest)('docs: add standards', summaryBody(), standards());
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: vitest_1.expect.stringContaining('Allowed types: feat, fix, chore'),
        });
    });
    (0, vitest_1.it)('prefers the longest matching type', () => {
        const result = (0, lint_1.lintPullRequest)('fixup: tidy tests', '', standards({
            title: { types: ['fix', 'fixup', 'chore'] },
            description: { requiredForTypes: [] },
        }));
        (0, vitest_1.expect)(result.ok).toBe(true);
    });
    (0, vitest_1.it)('rejects an empty subject', () => {
        const result = (0, lint_1.lintPullRequest)('feat:   ', summaryBody(), standards());
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: 'Pull request title must include a space and a non-empty subject after the colon.',
        });
    });
    (0, vitest_1.it)('rejects a subject that is not separated by whitespace', () => {
        const result = (0, lint_1.lintPullRequest)('feat:add standards', summaryBody(), standards());
        (0, vitest_1.expect)(result).toMatchObject({ ok: false });
    });
    (0, vitest_1.it)('rejects a scope when scopes are off', () => {
        const result = (0, lint_1.lintPullRequest)('chore(api): tidy', '', standards({ title: { scopeRequirement: 'off', scopes: [] } }));
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: 'Pull request title must not include a scope.',
        });
    });
    (0, vitest_1.it)('requires a scope when the project says so', () => {
        const result = (0, lint_1.lintPullRequest)('feat: add standards', summaryBody(), standards({ title: { scopeRequirement: 'required' } }));
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: vitest_1.expect.stringContaining('must include a scope'),
        });
    });
    (0, vitest_1.it)('rejects an unknown scope', () => {
        const result = (0, lint_1.lintPullRequest)('feat(docs): add standards', summaryBody(), standards());
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: 'Pull request title has an unknown scope "docs". Allowed scopes: api, web.',
        });
    });
    (0, vitest_1.it)('matches scope tokens without regard to case', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat(API): add standards', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('rejects a breaking-change marker when the project does not allow it', () => {
        const result = (0, lint_1.lintPullRequest)('feat!: add standards', summaryBody(), standards({ title: { allowBreakingChanges: false } }));
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: vitest_1.expect.stringContaining('breaking change'),
        });
    });
});
(0, vitest_1.describe)('description', () => {
    (0, vitest_1.it)('skips the description when the type is not required', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('chore: tidy workflow', '', standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('requires a non-empty level-2 section for a required type', () => {
        const result = (0, lint_1.lintPullRequest)('feat: add standards', '', standards());
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: 'Pull request description must include a non-empty ## Summary section when the title type is feat.',
        });
    });
    (0, vitest_1.it)('accepts a matching heading with content', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('fix: handle 404', summaryBody(), standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('accepts a closing hash on the heading', () => {
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', '## Summary ##\n\nDescribe the change.\n', standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('matches the heading without regard to case or repeated whitespace', () => {
        const body = '##   summary   of work  \n\nShipped the check.\n';
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', body, standards({ description: { heading: 'Summary of work' } })).ok).toBe(true);
    });
    (0, vitest_1.it)('rejects a heading that has no content', () => {
        const result = (0, lint_1.lintPullRequest)('feat: add standards', '## Summary\n\n', standards());
        (0, vitest_1.expect)(result).toMatchObject({
            ok: false,
            message: vitest_1.expect.stringContaining('empty ## Summary section'),
        });
    });
    (0, vitest_1.it)('does not count HTML comments as section content', () => {
        const body = '## Summary\n\n<!-- hidden -->\n';
        const result = (0, lint_1.lintPullRequest)('feat: add standards', body, standards());
        (0, vitest_1.expect)(result.ok).toBe(false);
    });
    (0, vitest_1.it)('accepts content around an HTML comment', () => {
        const body = '## Summary\n\n<!-- hidden -->\nVisible text.\n';
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', body, standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('ignores headings inside fenced code', () => {
        const body = ['```md', '## Summary', 'not a section', '```', '', '## Other', '', 'nope'].join('\n');
        const result = (0, lint_1.lintPullRequest)('feat: add standards', body, standards());
        (0, vitest_1.expect)(result.ok).toBe(false);
    });
    (0, vitest_1.it)('reads a real heading that follows a fence', () => {
        const body = ['```', '## Summary', '```', '', '## Summary', '', 'Actual change.'].join('\n');
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', body, standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('keeps subsection text in the section', () => {
        const body = '## Summary\n\n### Detail\n\nThe change itself.\n';
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', body, standards()).ok).toBe(true);
    });
    (0, vitest_1.it)('stops the section at the next level-2 heading', () => {
        const body = '## Summary\n\n## Other\n\nThis is not the summary.\n';
        const result = (0, lint_1.lintPullRequest)('feat: add standards', body, standards());
        (0, vitest_1.expect)(result.ok).toBe(false);
    });
    (0, vitest_1.it)('accepts a later matching section when an earlier one is empty', () => {
        const body = '## Summary\n\n## Summary\n\nNow there is content.\n';
        (0, vitest_1.expect)((0, lint_1.lintPullRequest)('feat: add standards', body, standards()).ok).toBe(true);
    });
});
function summaryBody() {
    return '## Summary\n\nDescribe the change.\n';
}
//# sourceMappingURL=lint.test.js.map