import { beforeEach, describe, expect, it, vi } from 'vitest';

const { warning, info, summary } = vi.hoisted(() => {
  const summary = {
    addHeading: vi.fn(),
    addRaw: vi.fn(),
    addTable: vi.fn(),
    write: vi.fn(),
  };
  summary.addHeading.mockReturnValue(summary);
  summary.addRaw.mockReturnValue(summary);
  summary.addTable.mockReturnValue(summary);
  return {
    warning: vi.fn(),
    info: vi.fn(),
    summary,
  };
});

vi.mock('@actions/core', () => ({
  warning: (...args: unknown[]) => warning(...args),
  info: (...args: unknown[]) => info(...args),
  summary,
}));

import {
  checkInitiatives,
  formatCheckFailure,
  formatInitiativeMessage,
  parseCheckPayload,
  publishInitiativeResult,
  type CheckResult,
  type InitiativeResult,
} from '../check';

const endpoint = 'https://dev-herald.com/api/v1/github/pr-standards/initiatives';
const baseSha = 'abc123def4567890abc123def4567890abc123de';

const regression: InitiativeResult = {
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
    {
      key: 'usages',
      label: 'Legacy usages',
      direction: 'decrease',
      base: 96,
      head: 104,
      movement: 'backward',
    },
  ],
};

function result(overrides?: Partial<CheckResult>): CheckResult {
  return {
    passed: false,
    baseSha,
    initiatives: [regression],
    ...overrides,
  };
}

describe('checkInitiatives', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the base sha and counts with the project token and no repository identity', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: result({ passed: true, initiatives: [] }) }));
    vi.stubGlobal('fetch', fetchMock);

    await checkInitiatives(endpoint, 'dv_abc', baseSha, { 'emotion-to-panda': { files: 13, usages: 104 } });

    expect(fetchMock).toHaveBeenCalledWith(endpoint, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer dv_abc',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        baseSha,
        initiatives: { 'emotion-to-panda': { files: 13, usages: 104 } },
      }),
    });
    const request = JSON.stringify(fetchMock.mock.calls[0]);
    expect(request).not.toContain('owner');
    expect(request).not.toContain('repo');
  });

  it('passes through API error messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(401, { errors: [{ message: 'Invalid or missing API key.', code: 'UNAUTHORIZED' }] }),
      ),
    );
    await expect(checkInitiatives(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(
      'Invalid or missing API key.',
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(400, { errors: [{ message: 'Unknown initiative "coverage".' }] }),
      ),
    );
    await expect(checkInitiatives(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(
      'Unknown initiative "coverage".',
    );
  });

  it('names the initiatives url when the host cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED')));
    await expect(checkInitiatives(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(
      `Could not reach Dev Herald initiative check at ${endpoint}: connect ECONNREFUSED`,
    );
  });

  it('uses a status fallback when the error body has no message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(500, {})));
    await expect(checkInitiatives(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(
      'Dev Herald initiative check failed (500).',
    );
  });

  it('rejects an unexpected success payload', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200, { data: {} })));
    await expect(checkInitiatives(endpoint, 'dv_abc', baseSha, { coverage: { lines: 1 } })).rejects.toThrow(
      'Dev Herald returned an unexpected initiative check payload.',
    );
  });
});

describe('formatCheckFailure', () => {
  it('describes each regressed metric and the policy count', () => {
    expect(formatCheckFailure(result())).toBe(
      [
        'Migrate Emotion to Panda CSS: this pull request introduces a regression.',
        'Affected files: 12 → 13 (+1)',
        'Legacy usages: 96 → 104 (+8)',
        'Regression policy violated: 2 metrics.',
        'Resolve the regressions before merging this pull request.',
      ].join('\n'),
    );
  });

  it('describes a missing baseline without a fake delta', () => {
    const missing: InitiativeResult = {
      ...regression,
      reason: 'missing-baseline',
      metrics: [
        {
          key: 'files',
          label: 'Affected files',
          direction: 'decrease',
          base: null,
          head: 13,
          movement: null,
        },
      ],
    };
    expect(formatInitiativeMessage(missing, baseSha, 'fail')).toBe(
      [
        `Migrate Emotion to Panda CSS: no snapshot is stored for base commit ${baseSha}.`,
        'Record initiative measurements for that commit before enforcing this check.',
      ].join('\n'),
    );
  });

  it('fails closed when passed is false and no conclusion is fail', () => {
    expect(formatCheckFailure(result({ initiatives: [{ ...regression, conclusion: 'warn' }] }))).toBe(
      `Initiative standards failed for base ${baseSha}.`,
    );
  });
});

describe('publishInitiativeResult', () => {
  beforeEach(() => {
    warning.mockReset();
    info.mockReset();
    summary.addHeading.mockClear();
    summary.addRaw.mockClear();
    summary.addTable.mockClear();
    summary.write.mockReset();
    summary.write.mockResolvedValue(undefined);
  });

  it('does not fail a warn conclusion and writes the summary table', async () => {
    const warned = result({
      passed: true,
      initiatives: [{ ...regression, policy: 'warn', conclusion: 'warn' }],
    });

    await expect(publishInitiativeResult(warned)).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('this pull request introduces a regression.'));
    expect(summary.addHeading).toHaveBeenCalledWith('Dev Herald — Initiative standards', 2);
    expect(summary.addTable).toHaveBeenCalled();
    expect(summary.write).toHaveBeenCalled();
  });

  it('returns the failure text when passed is false', async () => {
    const failure = await publishInitiativeResult(result());
    expect(failure).toContain('Regression policy violated: 2 metrics.');
    expect(warning).not.toHaveBeenCalled();
  });

  it('returns the failure text when passed is true but a conclusion is fail', async () => {
    const failure = await publishInitiativeResult(result({ passed: true }));
    expect(failure).toContain('Resolve the regressions before merging this pull request.');
  });

  it('logs a summary write error without failing a passing check', async () => {
    summary.write.mockRejectedValueOnce(new Error('disk full'));
    const warned = result({
      passed: true,
      initiatives: [{ ...regression, policy: 'warn', conclusion: 'warn' }],
    });

    await expect(publishInitiativeResult(warned)).resolves.toBeUndefined();
    expect(warning).toHaveBeenCalledWith('Could not write the initiative check summary: disk full');
  });

  it('logs pass and skipped initiatives', async () => {
    await publishInitiativeResult(
      result({
        passed: true,
        initiatives: [
          { ...regression, conclusion: 'pass', reason: undefined, policy: 'block' },
          {
            ...regression,
            slug: 'coverage',
            name: 'Test coverage',
            policy: 'track',
            conclusion: 'skipped',
            reason: undefined,
          },
        ],
      }),
    );
    expect(info).toHaveBeenCalledWith('Migrate Emotion to Panda CSS: passed.');
    expect(info).toHaveBeenCalledWith('Test coverage: tracked, not enforced.');
  });
});

describe('parseCheckPayload', () => {
  it('rejects a metric with a bad movement', () => {
    expect(() =>
      parseCheckPayload({
        data: {
          passed: true,
          baseSha,
          initiatives: [
            {
              ...regression,
              metrics: [{ ...regression.metrics[0], movement: 'sideways' }],
            },
          ],
        },
      }),
    ).toThrow(/unexpected initiative check payload/);
  });
});

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
