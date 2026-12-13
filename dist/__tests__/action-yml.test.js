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
    (0, vitest_1.it)('runs on Node 20 from dist/index.js', () => {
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
        const packageAt = release.indexOf('pnpm run package');
        const distAt = release.indexOf('Commit dist changes if any');
        const bumpAt = release.indexOf('Bump version');
        (0, vitest_1.expect)(packageAt).toBeGreaterThan(-1);
        (0, vitest_1.expect)(distAt).toBeGreaterThan(packageAt);
        (0, vitest_1.expect)(bumpAt).toBeGreaterThan(distAt);
        (0, vitest_1.expect)(release).toContain('git add dist/');
        (0, vitest_1.expect)(release).toContain('chore: update dist for release');
        (0, vitest_1.expect)(release).toContain('git push');
    });
    (0, vitest_1.it)('tracks dist so the release commit includes the bundle', () => {
        const gitignore = (0, node_fs_1.readFileSync)(node_path_1.default.join(root, '.gitignore'), 'utf8');
        const ignored = gitignore
            .split('\n')
            .map((line) => line.replace(/#.*$/, '').trim())
            .filter((line) => line.length > 0);
        (0, vitest_1.expect)(ignored).not.toContain('dist');
        (0, vitest_1.expect)(ignored).not.toContain('dist/');
        (0, vitest_1.expect)(ignored).not.toContain('/dist');
        (0, vitest_1.expect)(ignored).not.toContain('/dist/');
    });
});
//# sourceMappingURL=action-yml.test.js.map