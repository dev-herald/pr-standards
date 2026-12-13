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
const base_sha_1 = require("../base-sha");
const tmpDirs = [];
const base = 'abc123def4567890abc123def4567890abc123de';
(0, vitest_1.afterEach)(() => {
    for (const dir of tmpDirs.splice(0)) {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    delete process.env.GITHUB_SHA;
});
(0, vitest_1.describe)('resolveBaseSha', () => {
    (0, vitest_1.it)('uses an explicit sha and lowercases it', () => {
        (0, vitest_1.expect)((0, base_sha_1.resolveBaseSha)('ABC123DEF456', { pull_request: { base: { sha: base } } })).toBe('abc123def456');
    });
    (0, vitest_1.it)('reads the pull request base sha and ignores GITHUB_SHA', () => {
        process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
        (0, vitest_1.expect)((0, base_sha_1.resolveBaseSha)('', { pull_request: { base: { sha: base } } })).toBe(base);
    });
    (0, vitest_1.it)('reads the merge group base sha', () => {
        (0, vitest_1.expect)((0, base_sha_1.resolveBaseSha)('', {
            merge_group: { base_sha: base, head_sha: 'ffffffffffffffffffffffffffffffffffffffff' },
        })).toBe(base);
    });
    (0, vitest_1.it)('fails when the event has no base commit', () => {
        process.env.GITHUB_SHA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
        (0, vitest_1.expect)(() => (0, base_sha_1.resolveBaseSha)('', { sha: process.env.GITHUB_SHA })).toThrow(/base-sha is required to check initiatives/);
    });
    (0, vitest_1.it)('rejects a sha that is not 7 to 40 hex characters', () => {
        (0, vitest_1.expect)(() => (0, base_sha_1.resolveBaseSha)('abc12', undefined)).toThrow(/base-sha must be a 7 to 40 character hex commit SHA/);
        (0, vitest_1.expect)(() => (0, base_sha_1.resolveBaseSha)('abc123z', undefined)).toThrow(/base-sha must be a 7 to 40 character hex commit SHA/);
    });
});
(0, vitest_1.describe)('readEventPayload', () => {
    (0, vitest_1.it)('returns undefined when no path is set', () => {
        (0, vitest_1.expect)((0, base_sha_1.readEventPayload)(undefined)).toBeUndefined();
        (0, vitest_1.expect)((0, base_sha_1.readEventPayload)('')).toBeUndefined();
    });
    (0, vitest_1.it)('reads a pull request payload from disk', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-'));
        tmpDirs.push(dir);
        const file = path.join(dir, 'event.json');
        fs.writeFileSync(file, JSON.stringify({ pull_request: { base: { sha: base } } }));
        (0, vitest_1.expect)((0, base_sha_1.resolveBaseSha)('', (0, base_sha_1.readEventPayload)(file))).toBe(base);
    });
});
//# sourceMappingURL=base-sha.test.js.map