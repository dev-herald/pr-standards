import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchStandards, parseStandardsPayload } from '../standards';

const endpoint = 'https://dev-herald.com/api/v1/github/pr-standards';

const standards = {
  title: {
    types: ['feat', 'fix', 'chore'],
    scopes: ['api', 'web'],
    scopeRequirement: 'optional',
    allowBreakingChanges: true,
    titleDelimiter: 'colon',
  },
  description: {
    heading: 'Summary',
    level: 2,
    requiredForTypes: ['feat', 'fix'],
  },
};

describe('fetchStandards', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the project token and no repository identity', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: standards }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchStandards(endpoint, 'dv_abc')).resolves.toEqual(standards);

    expect(fetchMock).toHaveBeenCalledWith(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer dv_abc',
      },
    });
    const request = JSON.stringify(fetchMock.mock.calls[0]);
    expect(request).not.toContain('owner');
    expect(request).not.toContain('repo');
  });

  it('fails with the API message when standards are not configured', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(404, {
          errors: [
            {
              message: 'Pull request standards are not configured for this project.',
              code: 'PR_STANDARDS_NOT_CONFIGURED',
            },
          ],
        }),
      ),
    );

    await expect(fetchStandards(endpoint, 'dv_abc')).rejects.toThrow(
      'Pull request standards are not configured for this project.',
    );
  });

  it('keeps a clear message when the 404 body omits one', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(404, { errors: [{ code: 'PR_STANDARDS_NOT_CONFIGURED' }] }),
      ),
    );

    await expect(fetchStandards(endpoint, 'dv_abc')).rejects.toThrow(
      'Pull request standards are not configured for this project.',
    );
  });

  it('passes through other API error messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(403, {
          errors: [{ message: 'Private repositories require a Pro plan. Please upgrade to enable this project.', code: 'FORBIDDEN' }],
        }),
      ),
    );

    await expect(fetchStandards(endpoint, 'dv_abc')).rejects.toThrow(
      'Private repositories require a Pro plan. Please upgrade to enable this project.',
    );
  });

  it('rejects an unexpected success payload', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { data: {} })));

    await expect(fetchStandards(endpoint, 'dv_abc')).rejects.toThrow(
      'Dev Herald returned an unexpected PR standards payload.',
    );
  });
});

describe('parseStandardsPayload', () => {
  const payload = {
    data: {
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
    },
  };

  it('treats a missing titleDelimiter as colon', () => {
    expect(parseStandardsPayload(payload).title.titleDelimiter).toBe('colon');
  });

  it('keeps a slash or both titleDelimiter from the payload', () => {
    expect(
      parseStandardsPayload({
        data: { ...payload.data, title: { ...payload.data.title, titleDelimiter: 'slash' } },
      }).title.titleDelimiter,
    ).toBe('slash');
    expect(
      parseStandardsPayload({
        data: { ...payload.data, title: { ...payload.data.title, titleDelimiter: 'both' } },
      }).title.titleDelimiter,
    ).toBe('both');
  });

  it('ignores a delimiter field and stays colon-only', () => {
    expect(
      parseStandardsPayload({
        data: { ...payload.data, title: { ...payload.data.title, delimiter: 'both' } },
      }).title.titleDelimiter,
    ).toBe('colon');
  });

  it('rejects an unknown titleDelimiter', () => {
    expect(() =>
      parseStandardsPayload({
        data: { ...payload.data, title: { ...payload.data.title, titleDelimiter: 'pipe' } },
      }),
    ).toThrow('Dev Herald returned an unexpected PR standards payload.');
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
