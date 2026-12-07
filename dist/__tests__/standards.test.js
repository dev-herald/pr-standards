"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const standards_1 = require("../standards");
const endpoint = 'https://dev-herald.com/api/v1/github/pr-standards';
const standards = {
    title: {
        types: ['feat', 'fix', 'chore'],
        scopes: ['api', 'web'],
        scopeRequirement: 'optional',
        allowBreakingChanges: true,
    },
    description: {
        heading: 'Summary',
        level: 2,
        requiredForTypes: ['feat', 'fix'],
    },
};
(0, vitest_1.describe)('fetchStandards', () => {
    (0, vitest_1.afterEach)(() => {
        vitest_1.vi.unstubAllGlobals();
    });
    (0, vitest_1.it)('sends the project token and no repository identity', async () => {
        const fetchMock = vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: standards }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, vitest_1.expect)((0, standards_1.fetchStandards)(endpoint, 'dv_abc')).resolves.toEqual(standards);
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledWith(endpoint, {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                Authorization: 'Bearer dv_abc',
            },
        });
        const request = JSON.stringify(fetchMock.mock.calls[0]);
        (0, vitest_1.expect)(request).not.toContain('owner');
        (0, vitest_1.expect)(request).not.toContain('repo');
    });
    (0, vitest_1.it)('fails with the API message when standards are not configured', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(404, {
            errors: [
                {
                    message: 'Pull request standards are not configured for this project.',
                    code: 'PR_STANDARDS_NOT_CONFIGURED',
                },
            ],
        })));
        await (0, vitest_1.expect)((0, standards_1.fetchStandards)(endpoint, 'dv_abc')).rejects.toThrow('Pull request standards are not configured for this project.');
    });
    (0, vitest_1.it)('keeps a clear message when the 404 body omits one', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(404, { errors: [{ code: 'PR_STANDARDS_NOT_CONFIGURED' }] })));
        await (0, vitest_1.expect)((0, standards_1.fetchStandards)(endpoint, 'dv_abc')).rejects.toThrow('Pull request standards are not configured for this project.');
    });
    (0, vitest_1.it)('passes through other API error messages', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(403, {
            errors: [{ message: 'Private repositories require a Pro plan. Please upgrade to enable this project.', code: 'FORBIDDEN' }],
        })));
        await (0, vitest_1.expect)((0, standards_1.fetchStandards)(endpoint, 'dv_abc')).rejects.toThrow('Private repositories require a Pro plan. Please upgrade to enable this project.');
    });
    (0, vitest_1.it)('rejects an unexpected success payload', async () => {
        vitest_1.vi.stubGlobal('fetch', vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: {} })));
        await (0, vitest_1.expect)((0, standards_1.fetchStandards)(endpoint, 'dv_abc')).rejects.toThrow('Dev Herald returned an unexpected PR standards payload.');
    });
});
function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
//# sourceMappingURL=standards.test.js.map