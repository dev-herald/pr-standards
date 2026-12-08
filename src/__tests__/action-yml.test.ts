import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('action.yml', () => {
  const actionYml = readFileSync(path.join(root, 'action.yml'), 'utf8');

  it('does not contain GitHub Actions expressions', () => {
    expect(actionYml).not.toContain('${{');
  });

  it('runs on Node 20 from dist/index.js', () => {
    expect(actionYml).toContain("using: 'node20'");
    expect(actionYml).toContain("main: 'dist/index.js'");
  });
});

describe('workflows', () => {
  it('ships only the manual release workflow', () => {
    const workflowDir = path.join(root, '.github/workflows');
    expect(readdirSync(workflowDir)).toEqual(['release.yml']);

    const release = readFileSync(path.join(workflowDir, 'release.yml'), 'utf8');
    expect(release).toContain('workflow_dispatch:');
    expect(release).not.toContain('pull_request:');
    expect(release).not.toContain('git add dist/');
    expect(release).not.toContain('chore: update dist for release');
  });
});
