import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getInput = vi.fn();

vi.mock('@actions/core', () => ({
  getInput: (...args: unknown[]) => getInput(...args),
  setFailed: vi.fn(),
  setSecret: vi.fn(),
  info: vi.fn(),
}));

import {
  DEFAULT_API_URL,
  getActionInputs,
  resolveApiUrl,
  resolveInitiativesPath,
  resolveInitiativesUrl,
} from '../inputs';

describe('getActionInputs', () => {
  beforeEach(() => {
    getInput.mockReset();
  });

  it('reads token, title, and description, and defaults the endpoint', () => {
    getInput.mockImplementation((name: string) => {
      const values: Record<string, string> = {
        'api-key': 'dv_test',
        'api-url': '',
        title: 'feat: add standards',
        body: '## Summary\n\nText',
      };
      return values[name] ?? '';
    });

    expect(getActionInputs()).toEqual({
      apiKey: 'dv_test',
      apiUrl: DEFAULT_API_URL,
      initiativesUrl: `${DEFAULT_API_URL}/initiatives`,
      title: 'feat: add standards',
      body: '## Summary\n\nText',
      initiatives: '',
      initiativesPath: '',
      baseSha: '',
    });
    expect(getInput).toHaveBeenCalledWith('api-key', { required: true });
    expect(getInput).toHaveBeenCalledWith('title');
    expect(getInput).toHaveBeenCalledWith('api-url');
    expect(getInput).toHaveBeenCalledWith('body');
    expect(getInput).toHaveBeenCalledWith('initiatives');
    expect(getInput).toHaveBeenCalledWith('initiatives-path');
    expect(getInput).toHaveBeenCalledWith('base-sha');
    expect(DEFAULT_API_URL).toBe('https://dev-herald.com/api/v1/github/pr-standards');
  });
});

describe('resolveApiUrl', () => {
  it('keeps the full standards endpoint', () => {
    expect(resolveApiUrl('https://dev-herald.com/api/v1/github/pr-standards')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards',
    );
    expect(resolveApiUrl('https://dev-herald.com/api/v1/github/pr-standards/')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards',
    );
  });

  it('appends the standards path when given the app origin', () => {
    expect(resolveApiUrl('https://dev-herald.com')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards',
    );
    expect(resolveApiUrl('http://localhost:3000/')).toBe(
      'http://localhost:3000/api/v1/github/pr-standards',
    );
  });
});

describe('resolveInitiativesUrl', () => {
  it('appends /initiatives to the standards endpoint', () => {
    expect(resolveInitiativesUrl('https://dev-herald.com/api/v1/github/pr-standards')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards/initiatives',
    );
    expect(resolveInitiativesUrl('https://dev-herald.com/api/v1/github/pr-standards/')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards/initiatives',
    );
  });

  it('keeps a url that already ends with /initiatives', () => {
    expect(resolveInitiativesUrl('https://dev-herald.com/api/v1/github/pr-standards/initiatives')).toBe(
      'https://dev-herald.com/api/v1/github/pr-standards/initiatives',
    );
  });
});

describe('resolveInitiativesPath', () => {
  it('resolves a relative path from the workspace and keeps an absolute path', () => {
    const previous = process.env.GITHUB_WORKSPACE;
    process.env.GITHUB_WORKSPACE = '/work/repo';

    expect(resolveInitiativesPath('counts.yaml')).toBe(path.join('/work/repo', 'counts.yaml'));
    expect(resolveInitiativesPath('/tmp/counts.yaml')).toBe('/tmp/counts.yaml');
    expect(resolveInitiativesPath('')).toBe('');

    if (previous === undefined) {
      delete process.env.GITHUB_WORKSPACE;
    } else {
      process.env.GITHUB_WORKSPACE = previous;
    }
  });
});
