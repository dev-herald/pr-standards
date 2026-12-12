import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getInput, setFailed, setSecret, info, warning, summary } = vi.hoisted(() => {
  const summary = {
    addHeading: vi.fn(),
    addRaw: vi.fn(),
    addTable: vi.fn(),
    write: vi.fn(),
  };
  summary.addHeading.mockReturnValue(summary);
  summary.addRaw.mockReturnValue(summary);
  summary.addTable.mockReturnValue(summary);
  summary.write.mockResolvedValue(undefined);
  return {
    getInput: vi.fn(),
    setFailed: vi.fn(),
    setSecret: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    summary,
  };
});

vi.mock('@actions/core', () => ({
  getInput: (...args: unknown[]) => getInput(...args),
  setFailed: (...args: unknown[]) => setFailed(...args),
  setSecret: (...args: unknown[]) => setSecret(...args),
  info: (...args: unknown[]) => info(...args),
  warning: (...args: unknown[]) => warning(...args),
  summary,
}));

import { run } from '../main';

const baseSha = 'abc123def4567890abc123def4567890abc123de';
const standards = {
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
};

const passingInitiatives = {
  passed: true,
  baseSha,
  initiatives: [
    {
      slug: 'emotion-to-panda',
      name: 'Migrate Emotion to Panda CSS',
      policy: 'block',
      conclusion: 'pass',
      metrics: [
        {
          key: 'files',
          label: 'Affected files',
          direction: 'decrease',
          base: 13,
          head: 12,
          movement: 'forward',
        },
      ],
    },
  ],
};

const tmpDirs: string[] = [];

beforeEach(() => {
  getInput.mockReset();
  setFailed.mockReset();
  setSecret.mockReset();
  info.mockReset();
  warning.mockReset();
  summary.write.mockClear();
  vi.unstubAllGlobals();
  delete process.env.GITHUB_EVENT_PATH;
  delete process.env.GITHUB_SHA;
});

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  delete process.env.GITHUB_EVENT_PATH;
  delete process.env.GITHUB_SHA;
});

describe('run', () => {
  it('fails when neither title nor initiatives are set', async () => {
    setInputs({});
    await run();
    expect(setFailed).toHaveBeenCalledWith('Set title, or set initiatives or initiatives-path.');
  });

  it('checks a title without calling the initiatives endpoint', async () => {
    setInputs({ title: 'chore: tidy workflow', body: '' });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: standards }));
    vi.stubGlobal('fetch', fetchMock);

    await run();

    expect(setFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET' });
    expect(info).toHaveBeenCalledWith('Pull request title and description match project standards.');
  });

  it('checks initiatives without loading title standards', async () => {
    setInputs({
      initiatives: 'emotion-to-panda:\n  files: 12\n  usages: 96\n',
    });
    process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
    process.env.GITHUB_EVENT_PATH = writeEvent({ pull_request: { base: { sha: baseSha } } });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: passingInitiatives }));
    vi.stubGlobal('fetch', fetchMock);

    await run();

    expect(setFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://dev-herald.com/api/v1/github/pr-standards/initiatives');
    expect(request.method).toBe('POST');
    expect(JSON.parse(String(request.body))).toEqual({
      baseSha,
      initiatives: { 'emotion-to-panda': { files: 12, usages: 96 } },
    });
    expect(info).toHaveBeenCalledWith('Migrate Emotion to Panda CSS: passed.');
  });

  it('still checks initiatives when the title fails', async () => {
    setInputs({
      title: 'nope',
      initiatives: 'emotion-to-panda:\n  files: 13\n',
      'base-sha': baseSha,
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(200, { data: standards }))
      .mockResolvedValueOnce(
        jsonResponse(200, {
          data: {
            passed: false,
            baseSha,
            initiatives: [
              {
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
                ],
              },
            ],
          },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await run();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET' });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'POST' });
    const message = setFailed.mock.calls[0][0] as string;
    expect(message).toContain('Pull request title must use <type>(<scope>)!: <subject>.');
    expect(message).toContain('Migrate Emotion to Panda CSS: this pull request introduces a regression.');
    expect(message).toContain('Regression policy violated: 1 metric.');
    expect(message.indexOf('Pull request title')).toBeLessThan(message.indexOf('Migrate Emotion'));
    expect(message).toContain('\n\n');
  });

  it('prefers an explicit base sha over the event and over GITHUB_SHA', async () => {
    const explicit = '1234567890abcdef';
    setInputs({
      initiatives: 'emotion-to-panda:\n  files: 12\n',
      'base-sha': explicit,
    });
    process.env.GITHUB_SHA = 'ffffffffffffffffffffffffffffffffffffffff';
    process.env.GITHUB_EVENT_PATH = writeEvent({ pull_request: { base: { sha: baseSha } } });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { data: passingInitiatives }));
    vi.stubGlobal('fetch', fetchMock);

    await run();

    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).baseSha).toBe(explicit);
  });
});

function setInputs(values: Record<string, string>): void {
  getInput.mockImplementation((name: string) => values[name] ?? '');
}

function writeEvent(payload: unknown): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-standards-event-'));
  tmpDirs.push(dir);
  const file = path.join(dir, 'event.json');
  fs.writeFileSync(file, JSON.stringify(payload));
  return file;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
