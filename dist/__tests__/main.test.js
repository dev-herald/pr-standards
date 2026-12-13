"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs = __importStar(require("node:fs"));
const os = __importStar(require("node:os"));
const path = __importStar(require("node:path"));
const vitest_1 = require("vitest");
const { getInput, setFailed, setSecret, info, warning, summary } = vitest_1.vi.hoisted(() => {
    const summary = {
        addHeading: vitest_1.vi.fn(),
        addRaw: vitest_1.vi.fn(),
        addTable: vitest_1.vi.fn(),
        write: vitest_1.vi.fn(),
    };
    summary.addHeading.mockReturnValue(summary);
    summary.addRaw.mockReturnValue(summary);
    summary.addTable.mockReturnValue(summary);
    summary.write.mockResolvedValue(undefined);
    return {
        getInput: vitest_1.vi.fn(),
        setFailed: vitest_1.vi.fn(),
        setSecret: vitest_1.vi.fn(),
        info: vitest_1.vi.fn(),
        warning: vitest_1.vi.fn(),
        summary,
    };
});
vitest_1.vi.mock('@actions/core', () => ({
    getInput: (...args) => getInput(...args),
    setFailed: (...args) => setFailed(...args),
    setSecret: (...args) => setSecret(...args),
    info: (...args) => info(...args),
    warning: (...args) => warning(...args),
    summary,
}));
const main_1 = require("../main");
const baseSha = 'abc123def4567890abc123def4567890abc123de';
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
const passingInitiatives = {
    passed: true,
    baseSha,
    initiatives: [
        {
            slug: 'emotion-to-panda',
            name: 'Migrate Emotion to Panda CSS',
            policy: 'block',
            conclusion: 'pass',
            metrics: [
                {
                    key: 'files',
                    label: 'Affected files',
                    direction: 'decrease',
                    base: 13,
                    head: 12,
                    movement: 'forward',
                },
            ],
        },
    ],
};
const tmpDirs = [];
(0, vitest_1.beforeEach)(() => {
    getInput.mockReset();
    setFailed.mockReset();
    setSecret.mockReset();
    info.mockReset();
    warning.mockReset();
    summary.write.mockClear();
    vitest_1.vi.unstubAllGlobals();
    delete process.env.GITHUB_EVENT_PATH;
    delete process.env.GITHUB_SHA;
});
(0, vitest_1.afterEach)(() => {
    for (const dir of tmpDirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    delete process.env.GITHUB_EVENT_PATH;
    delete process.env.GITHUB_SHA;
});
(0, vitest_1.describe)('run', () => {
    (0, vitest_1.it)('fails when neither title nor initiatives are set', async () => {
        setInputs({});
        await (0, main_1.run)();
        (0, vitest_1.expect)(setFailed).toHaveBeenCalledWith('Set title, or set initiatives or initiatives-path.');
    });
    (0, vitest_1.it)('checks a title without calling the initiatives endpoint', async () => {
        setInputs({ title: 'chore: tidy workflow', body: '' });
        const fetchMock = vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: standards }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, main_1.run)();
        (0, vitest_1.expect)(setFailed).not.toHaveBeenCalled();
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledTimes(1);
        (0, vitest_1.expect)(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET' });
        (0, vitest_1.expect)(info).toHaveBeenCalledWith('Pull request title and description match project standards.');
    });
    (0, vitest_1.it)('checks initiatives without loading title standards', async () => {
        setInputs({
            initiatives: 'emotion-to-panda:\n  files: 12\n  usages: 96\n',
        });
        process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
        process.env.GITHUB_EVENT_PATH = writeEvent({ pull_request: { base: { sha: baseSha } } });
        const fetchMock = vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: passingInitiatives }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, main_1.run)();
        (0, vitest_1.expect)(setFailed).not.toHaveBeenCalled();
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledTimes(1);
        const [url, request] = fetchMock.mock.calls[0];
        (0, vitest_1.expect)(url).toBe('https://dev-herald.com/api/v1/github/pr-standards/initiatives');
        (0, vitest_1.expect)(request.method).toBe('POST');
        (0, vitest_1.expect)(JSON.parse(String(request.body))).toEqual({
            baseSha,
            initiatives: { 'emotion-to-panda': { files: 12, usages: 96 } },
        });
        (0, vitest_1.expect)(info).toHaveBeenCalledWith('Migrate Emotion to Panda CSS: passed.');
    });
    (0, vitest_1.it)('still checks initiatives when the title fails', async () => {
        setInputs({
            title: 'nope',
            initiatives: 'emotion-to-panda:\n  files: 13\n',
            'base-sha': baseSha,
        });
        const fetchMock = vitest_1.vi
            .fn()
            .mockResolvedValueOnce(jsonResponse(200, { data: standards }))
            .mockResolvedValueOnce(jsonResponse(200, {
            data: {
                passed: false,
                baseSha,
                initiatives: [
                    {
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
                        ],
                    },
                ],
            },
        }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, main_1.run)();
        (0, vitest_1.expect)(fetchMock).toHaveBeenCalledTimes(2);
        (0, vitest_1.expect)(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET' });
        (0, vitest_1.expect)(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST' });
        const message = setFailed.mock.calls[0][0];
        (0, vitest_1.expect)(message).toContain('Pull request title must use <type>(<scope>)!: <subject>.');
        (0, vitest_1.expect)(message).toContain('Migrate Emotion to Panda CSS: this pull request introduces a regression.');
        (0, vitest_1.expect)(message).toContain('Regression policy violated: 1 metric.');
        (0, vitest_1.expect)(message.indexOf('Pull request title')).toBeLessThan(message.indexOf('Migrate Emotion'));
        (0, vitest_1.expect)(message).toContain('\n\n');
    });
    (0, vitest_1.it)('prefers an explicit base sha over the event and over GITHUB_SHA', async () => {
        const explicit = '1234567890abcdef';
        setInputs({
            initiatives: 'emotion-to-panda:\n  files: 12\n',
            'base-sha': explicit,
        });
        process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
        process.env.GITHUB_EVENT_PATH = writeEvent({ pull_request: { base: { sha: baseSha } } });
        const fetchMock = vitest_1.vi.fn().mockResolvedValue(jsonResponse(200, { data: passingInitiatives }));
        vitest_1.vi.stubGlobal('fetch', fetchMock);
        await (0, main_1.run)();
        (0, vitest_1.expect)(JSON.parse(String(fetchMock.mock.calls[0][1].body)).baseSha).toBe(explicit);
    });
});
function setInputs(values) {
    getInput.mockImplementation((name) => values[name] ?? '');
}
function writeEvent(payload) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-standards-event-'));
    tmpDirs.push(dir);
    const file = path.join(dir, 'event.json');
    fs.writeFileSync(file, JSON.stringify(payload));
    return file;
}
function jsonResponse(status, body) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}
//# sourceMappingURL=main.test.js.map