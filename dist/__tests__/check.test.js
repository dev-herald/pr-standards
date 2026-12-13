"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const { warning, info, summary } = vitest_1.vi.hoisted(() => {
    const summary = {
        addHeading: vitest_1.vi.fn(),
        addRaw: vitest_1.vi.fn(),
        addTable: vitest_1.vi.fn(),
        write: vitest_1.vi.fn(),
    };
    summary.addHeading.mockReturnValue(summary);
    summary.addRaw.mockReturnValue(summary);
    summary.addTable.mockReturnValue(summary);
    return {
        warning: vitest_1.vi.fn(),
        info: vitest_1.vi.fn(),
        summary,
    };
});
vitest_1.vi.mock('@actions/core', () => ({
    warning: (...args) => warning(...args),
    info: (...args) => info(...args),
    summary,
}));
const check_1 = require("../check");
const endpoint = 'https://dev-herald.com/api/v1/github/pr-standards/initiatives';
const baseSha = 'abc123def4567890abc123def4567890abc123de';
const regression = {
    slug: 'emotion-to-panda',
    name: 'Migrate Emotion to Panda CSS',
    policy: 'block',
    conclusion: 'fail',
    reason: 'regression',
    metrics: [
        {
            key: 'files',
            label: 'Affected files',
            direction: 'decrease',
            base: 12,
            head: 13,
            movement: 'backward',
        },
        {
            key: 'usages',
            label: 'Legacy usages',
            direction: 'decrease',
            base: 96,
            head: 104,
            movement: 'backward',
        },
    ],
};
function result(overrides) {
    return {
        passed: false,
        baseSha,
        initiatives: [regression],
        ...overrides,
    };
}
(0, vitest_1.describe)('checkInitiatives', () => {
    (0, vitest_1.beforeEach)(() => {
        vitest_1.vi.unstubAllGlobals();
    });
    (0, vitest_1.it)('posts the base sha and counts with the project token and no repository identity', async () => {
        const fetchMock = vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: result({ passed: true, initiatives: [] }) }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { 'emotion-to-panda': { files: 13, usages: 104 } });
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledWith(endpoint, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                Authorization: 'Bearer dv_abc',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                baseSha,
                initiatives: { 'emotion-to-panda': { files: 13, usages: 104 } },
            }),
        });
        const request = JSON.stringify(fetchMock.mock.calls[0]);
        (0, vitest_1.expect)(request).not.toContain('owner');
        (0, vitest_1.expect)(request).not.toContain('repo');
    });
    (0, vitest_1.it)('passes through API error messages', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(401, { errors: [{ message: 'Invalid or missing API key.', code: 'UNAUTHORIZED' }] })));
        await (0, vitest_1.expect)((0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow('Invalid or missing API key.');
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(400, { errors: [{ message: 'Unknown initiative "coverage".' }] })));
        await (0, vitest_1.expect)((0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow('Unknown initiative "coverage".');
    });
    (0, vitest_1.it)('names the initiatives url when the host cannot be reached', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));
        await (0, vitest_1.expect)((0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(`Could not reach Dev Herald initiative check at ${endpoint}: connect ECONNREFUSED`);
    });
    (0, vitest_1.it)('uses a status fallback when the error body has no message', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(500, {})));
        await (0, vitest_1.expect)((0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow('Dev Herald initiative check failed (500).');
    });
    (0, vitest_1.it)('rejects an unexpected success payload', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: {} })));
        await (0, vitest_1.expect)((0, check_1.checkInitiatives)(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow('Dev Herald returned an unexpected initiative check payload.');
    });
});
(0, vitest_1.describe)('formatCheckFailure', () => {
    (0, vitest_1.it)('describes each regressed metric and the policy count', () => {
        (0, vitest_1.expect)((0, check_1.formatCheckFailure)(result())).toBe([
            'Migrate Emotion to Panda CSS: this pull request introduces a regression.',
            'Affected files: 12 → 13 (+1)',
            'Legacy usages: 96 → 104 (+8)',
            'Regression policy violated: 2 metrics.',
            'Resolve the regressions before merging this pull request.',
        ].join('\n'));
    });
    (0, vitest_1.it)('describes a missing baseline without a fake delta', () => {
        const missing = {
            ...regression,
            reason: 'missing-baseline',
            metrics: [
                {
                    key: 'files',
                    label: 'Affected files',
                    direction: 'decrease',
                    base: null,
                    head: 13,
                    movement: null,
                },
            ],
        };
        (0, vitest_1.expect)((0, check_1.formatInitiativeMessage)(missing, baseSha, 'fail')).toBe([
            `Migrate Emotion to Panda CSS: no snapshot is stored for base commit ${baseSha}.`,
            'Record initiative measurements for that commit before enforcing this check.',
        ].join('\n'));
    });
    (0, vitest_1.it)('fails closed when passed is false and no conclusion is fail', () => {
        (0, vitest_1.expect)((0, check_1.formatCheckFailure)(result({ initiatives: [{ ...regression, conclusion: 'warn' }] }))).toBe(`Initiative standards failed for base ${baseSha}.`);
    });
});
(0, vitest_1.describe)('publishInitiativeResult', () => {
    (0, vitest_1.beforeEach)(() => {
        warning.mockReset();
        info.mockReset();
        summary.addHeading.mockClear();
        summary.addRaw.mockClear();
        summary.addTable.mockClear();
        summary.write.mockReset();
        summary.write.mockResolvedValue(undefined);
    });
    (0, vitest_1.it)('does not fail a warn conclusion and writes the summary table', async () => {
        const warned = result({
            passed: true,
            initiatives: [{ ...regression, policy: 'warn', conclusion: 'warn' }],
        });
        await (0, vitest_1.expect)((0, check_1.publishInitiativeResult)(warned)).resolves.toBeUndefined();
        (0, vitest_1.expect)(warning).toHaveBeenCalledWith(vitest_1.expect.stringContaining('this pull request introduces a regression.'));
        (0, vitest_1.expect)(summary.addHeading).toHaveBeenCalledWith('Dev Herald — Initiative standards', 2);
        (0, vitest_1.expect)(summary.addTable).toHaveBeenCalled();
        (0, vitest_1.expect)(summary.write).toHaveBeenCalled();
    });
    (0, vitest_1.it)('returns the failure text when passed is false', async () => {
        const failure = await (0, check_1.publishInitiativeResult)(result());
        (0, vitest_1.expect)(failure).toContain('Regression policy violated: 2 metrics.');
        (0, vitest_1.expect)(warning).not.toHaveBeenCalled();
    });
    (0, vitest_1.it)('returns the failure text when passed is true but a conclusion is fail', async () => {
        const failure = await (0, check_1.publishInitiativeResult)(result({ passed: true }));
        (0, vitest_1.expect)(failure).toContain('Resolve the regressions before merging this pull request.');
    });
    (0, vitest_1.it)('logs a summary write error without failing a passing check', async () => {
        summary.write.mockRejectedValueOnce(new Error('disk full'));
        const warned = result({
            passed: true,
            initiatives: [{ ...regression, policy: 'warn', conclusion: 'warn' }],
        });
        await (0, vitest_1.expect)((0, check_1.publishInitiativeResult)(warned)).resolves.toBeUndefined();
        (0, vitest_1.expect)(warning).toHaveBeenCalledWith('Could not write the initiative check summary: disk full');
    });
    (0, vitest_1.it)('logs pass and skipped initiatives', async () => {
        await (0, check_1.publishInitiativeResult)(result({
            passed: true,
            initiatives: [
                { ...regression, conclusion: 'pass', reason: undefined, policy: 'block' },
                {
                    ...regression,
                    slug: 'coverage',
                    name: 'Test coverage',
                    policy: 'track',
                    conclusion: 'skipped',
                    reason: undefined,
                },
            ],
        }));
        (0, vitest_1.expect)(info).toHaveBeenCalledWith('Migrate Emotion to Panda CSS: passed.');
        (0, vitest_1.expect)(info).toHaveBeenCalledWith('Test coverage: tracked, not enforced.');
    });
});
(0, vitest_1.describe)('parseCheckPayload', () => {
    (0, vitest_1.it)('rejects a metric with a bad movement', () => {
        (0, vitest_1.expect)(() => (0, check_1.parseCheckPayload)({
            data: {
                passed: true,
                baseSha,
                initiatives: [
                    {
                        ...regression,
                        metrics: [{ ...regression.metrics[0], movement: 'sideways' }],
                    },
                ],
            },
        })).toThrow(/unexpected initiative check payload/);
    });
});
function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
//# sourceMappingURL=check.test.js.map