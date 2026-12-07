"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const getInput = vitest_1.vi.fn();
vitest_1.vi.mock('@actions/core', () => ({
    getInput: (...args) => getInput(...args),
    setFailed: vitest_1.vi.fn(),
    setSecret: vitest_1.vi.fn(),
    info: vitest_1.vi.fn(),
}));
const inputs_1 = require("../inputs");
(0, vitest_1.describe)('getActionInputs', () => {
    (0, vitest_1.beforeEach)(() => {
        getInput.mockReset();
    });
    (0, vitest_1.it)('reads token, title, and description, and defaults the endpoint', () => {
        getInput.mockImplementation((name) => {
            const values = {
                'api-key': 'dv_test',
                'api-url': '',
                title: 'feat: add standards',
                body: '## Summary\n\nText',
            };
            return values[name] ?? '';
        });
        (0, vitest_1.expect)((0, inputs_1.getActionInputs)()).toEqual({
            apiKey: 'dv_test',
            apiUrl: inputs_1.DEFAULT_API_URL,
            title: 'feat: add standards',
            body: '## Summary\n\nText',
        });
        (0, vitest_1.expect)(getInput).toHaveBeenCalledWith('api-key', { required: true });
        (0, vitest_1.expect)(getInput).toHaveBeenCalledWith('title', { required: true });
        (0, vitest_1.expect)(getInput).toHaveBeenCalledWith('api-url');
        (0, vitest_1.expect)(getInput).toHaveBeenCalledWith('body');
        (0, vitest_1.expect)(inputs_1.DEFAULT_API_URL).toBe('https://dev-herald.com/api/v1/github/pr-standards');
    });
});
(0, vitest_1.describe)('resolveApiUrl', () => {
    (0, vitest_1.it)('keeps the full standards endpoint', () => {
        (0, vitest_1.expect)((0, inputs_1.resolveApiUrl)('https://dev-herald.com/api/v1/github/pr-standards')).toBe('https://dev-herald.com/api/v1/github/pr-standards');
        (0, vitest_1.expect)((0, inputs_1.resolveApiUrl)('https://dev-herald.com/api/v1/github/pr-standards/')).toBe('https://dev-herald.com/api/v1/github/pr-standards');
    });
    (0, vitest_1.it)('appends the standards path when given the app origin', () => {
        (0, vitest_1.expect)((0, inputs_1.resolveApiUrl)('https://dev-herald.com')).toBe('https://dev-herald.com/api/v1/github/pr-standards');
        (0, vitest_1.expect)((0, inputs_1.resolveApiUrl)('http://localhost:3000/')).toBe('http://localhost:3000/api/v1/github/pr-standards');
    });
});
//# sourceMappingURL=inputs.test.js.map