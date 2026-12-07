import { beforeEach, describe, expect, it, vi } from 'vitest';

const getInput = vi.fn();

vi.mock('@actions/core', () => ({
  getInput: (...args: unknown[]) => getInput(...args),
  setFailed: vi.fn(),
  setSecret: vi.fn(),
  info: vi.fn(),
}));

import { DEFAULT_API_URL, getActionInputs, resolveApiUrl } from '../inputs';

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
      title: 'feat: add standards',
      body: '## Summary\n\nText',
    });
    expect(getInput).toHaveBeenCalledWith('api-key', { required: true });
    expect(getInput).toHaveBeenCalledWith('title', { required: true });
    expect(getInput).toHaveBeenCalledWith('api-url');
    expect(getInput).toHaveBeenCalledWith('body');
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
