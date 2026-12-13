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
const initiatives_1 = require("../initiatives");
const tmpDirs = [];
(0, vitest_1.afterEach)(() => {
    for (const dir of tmpDirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
(0, vitest_1.describe)('parseInitiativeCounts', () => {
    (0, vitest_1.it)('accepts different metric keys per initiative, including numeric strings and zero', () => {
        const counts = (0, initiatives_1.parseInitiativeCounts)(`
      drop-ts-ignore:
        directives: " 40 "
      old-build:
        workspaces: 0
        skipped: "3"
    `);
        (0, vitest_1.expect)(counts).toEqual({
            'drop-ts-ignore': { directives: 40 },
            'old-build': { workspaces: 0, skipped: 3 },
        });
    });
    (0, vitest_1.it)('accepts JSON and decimal counts', () => {
        (0, vitest_1.expect)((0, initiatives_1.parseInitiativeCounts)('{"legacy-sdk":{"calls":1}}')).toEqual({
            'legacy-sdk': { calls: 1 },
        });
        (0, vitest_1.expect)((0, initiatives_1.parseInitiativeCounts)('coverage:\n  lines: "87.5"\n  branches: 80.25\n')).toEqual({
            coverage: { lines: 87.5, branches: 80.25 },
        });
    });
    (0, vitest_1.it)('rejects an empty map', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('{}')).toThrow(/initiatives is empty/);
    });
    (0, vitest_1.it)('rejects an initiative with no metrics', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('drop-ts-ignore: {}\n')).toThrow(/drop-ts-ignore has no metrics/);
    });
    (0, vitest_1.it)('rejects negatives, blank values, and non-numeric values', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('old-build:\n  workspaces: -1\n')).toThrow(/old-build\.workspaces must be a non-negative number/);
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('old-build:\n  skipped: ""\n')).toThrow(/old-build\.skipped must be a non-negative number/);
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('coverage:\n  lines: true\n')).toThrow(/coverage\.lines must be a non-negative number/);
    });
    (0, vitest_1.it)('rejects whitespace in a metric key', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('old-build:\n  "still on webpack": 2\n')).toThrow(/metric key "still on webpack" must be non-empty and contain no whitespace/);
    });
    (0, vitest_1.it)('rejects a slug that is not lowercase kebab-case or is longer than 80 characters', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)('Emotion:\n  files: 1\n')).toThrow(/initiative slug "Emotion" must be 1 to 80 lowercase letters, numbers, and hyphens/);
        const slug = 'a'.repeat(81);
        (0, vitest_1.expect)(() => (0, initiatives_1.parseInitiativeCounts)(`${slug}:\n  files: 1\n`)).toThrow(new RegExp(`initiative slug "${slug}"`));
    });
});
(0, vitest_1.describe)('loadInitiativeCounts', () => {
    (0, vitest_1.it)('returns undefined when both inputs are blank', () => {
        (0, vitest_1.expect)((0, initiatives_1.loadInitiativeCounts)(' ', '')).toBeUndefined();
    });
    (0, vitest_1.it)('rejects both inputs at once', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.loadInitiativeCounts)('legacy-sdk:\n  calls: 1\n', 'counts.json')).toThrow(/Set initiatives or initiatives-path, not both/);
    });
    (0, vitest_1.it)('reads a JSON file with open metric keys', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'initiatives-'));
        tmpDirs.push(dir);
        const file = path.join(dir, 'counts.json');
        fs.writeFileSync(file, JSON.stringify({
            'drop-ts-ignore': { directives: 40 },
            'old-build': { workspaces: 2 },
        }));
        (0, vitest_1.expect)((0, initiatives_1.loadInitiativeCounts)('', file)).toEqual({
            'drop-ts-ignore': { directives: 40 },
            'old-build': { workspaces: 2 },
        });
    });
    (0, vitest_1.it)('reports a missing file', () => {
        (0, vitest_1.expect)(() => (0, initiatives_1.loadInitiativeCounts)('', '/tmp/does-not-exist-initiatives.json')).toThrow(/initiatives-path not found/);
    });
});
//# sourceMappingURL=initiatives.test.js.map