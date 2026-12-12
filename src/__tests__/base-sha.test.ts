import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readEventPayload, resolveBaseSha } from '../base-sha';

const tmpDirs: string[] = [];
const base = 'abc123def4567890abc123def4567890abc123de';

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  delete process.env.GITHUB_SHA;
});

describe('resolveBaseSha', () => {
  it('uses an explicit sha and lowercases it', () => {
    expect(resolveBaseSha('ABC123DEF456', { pull_request: { base: { sha: base } } })).toBe('abc123def456');
  });

  it('reads the pull request base sha and ignores GITHUB_SHA', () => {
    process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
    expect(resolveBaseSha('', { pull_request: { base: { sha: base } } })).toBe(base);
  });

  it('reads the merge group base sha', () => {
    expect(
      resolveBaseSha('', {
        merge_group: { base_sha: base, head_sha: 'ffffffffffffffffffffffffffffffffffffffff' },
      }),
    ).toBe(base);
  });

  it('fails when the event has no base commit', () => {
    process.env.GITHUB_SHA = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    expect(() => resolveBaseSha('', { sha: process.env.GITHUB_SHA })).toThrow(
      /base-sha is required to check initiatives/,
    );
  });

  it('rejects a sha that is not 7 to 40 hex characters', () => {
    expect(() => resolveBaseSha('abc12', undefined)).toThrow(
      /base-sha must be a 7 to 40 character hex commit SHA/,
    );
    expect(() => resolveBaseSha('abc123z', undefined)).toThrow(
      /base-sha must be a 7 to 40 character hex commit SHA/,
    );
  });
});

describe('readEventPayload', () => {
  it('returns undefined when no path is set', () => {
    expect(readEventPayload(undefined)).toBeUndefined();
    expect(readEventPayload('')).toBeUndefined();
  });

  it('reads a pull request payload from disk', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-'));
    tmpDirs.push(dir);
    const file = path.join(dir, 'event.json');
    fs.writeFileSync(file, JSON.stringify({ pull_request: { base: { sha: base } } }));
    expect(resolveBaseSha('', readEventPayload(file))).toBe(base);
  });
});
