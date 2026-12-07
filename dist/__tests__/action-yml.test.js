"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = require("node:fs");
const node_path_1 = __importDefault(require("node:path"));
const vitest_1 = require("vitest");
const root = process.cwd();
(0, vitest_1.describe)('action.yml', () => {
    const actionYml = (0, node_fs_1.readFileSync)(node_path_1.default.join(root, 'action.yml'), 'utf8');
    (0, vitest_1.it)('does not contain GitHub Actions expressions', () => {
        (0, vitest_1.expect)(actionYml).not.toContain('${{');
    });
    (0, vitest_1.it)('runs the committed Node 20 bundle', () => {
        (0, vitest_1.expect)(actionYml).toContain("using: 'node20'");
        (0, vitest_1.expect)(actionYml).toContain("main: 'dist/index.js'");
    });
});
(0, vitest_1.describe)('workflows', () => {
    (0, vitest_1.it)('ships only the manual release workflow', () => {
        const workflowDir = node_path_1.default.join(root, '.github/workflows');
        (0, vitest_1.expect)((0, node_fs_1.readdirSync)(workflowDir)).toEqual(['release.yml']);
        const release = (0, node_fs_1.readFileSync)(node_path_1.default.join(workflowDir, 'release.yml'), 'utf8');
        (0, vitest_1.expect)(release).toContain('workflow_dispatch:');
        (0, vitest_1.expect)(release).not.toContain('pull_request:');
    });
});
//# sourceMappingURL=action-yml.test.js.map