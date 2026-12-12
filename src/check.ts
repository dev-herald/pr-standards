import * as core from '@actions/core';
import { z } from 'zod';
import type { InitiativeCounts } from './initiatives';
import { failureMessage } from './standards';

const metricSchema = z.object({
  key: z.string(),
  label: z.string(),
  direction: z.enum(['decrease', 'increase']),
  base: z.number().nullable(),
  head: z.number(),
  movement: z.enum(['forward', 'backward', 'unchanged']).nullable(),
});

const initiativeSchema = z.object({
  slug: z.string(),
  name: z.string(),
  policy: z.enum(['track', 'warn', 'block']),
  conclusion: z.enum(['pass', 'warn', 'fail', 'skipped']),
  reason: z.enum(['regression', 'missing-baseline']).optional(),
  metrics: z.array(metricSchema),
});

const checkResultSchema = z.object({
  passed: z.boolean(),
  baseSha: z.string(),
  initiatives: z.array(initiativeSchema),
});

const checkResponseSchema = z.object({
  data: checkResultSchema,
});

export type MetricResult = z.infer<typeof metricSchema>;
export type InitiativeResult = z.infer<typeof initiativeSchema>;
export type CheckResult = z.infer<typeof checkResultSchema>;

const UNEXPECTED = 'Dev Herald returned an unexpected initiative check payload.';

export async function checkInitiatives(
  apiUrl: string,
  apiKey: string,
  baseSha: string,
  initiatives: InitiativeCounts,
): Promise<CheckResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ baseSha, initiatives }),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not reach Dev Herald initiative check at ${apiUrl}: ${reason}`);
  }

  const text = await response.text();
  const payload = text.length > 0 ? parseJson(text) : undefined;
  if (!response.ok) {
    throw new Error(
      failureMessage(response.status, payload, `Dev Herald initiative check failed (${response.status}).`),
    );
  }

  return parseCheckPayload(payload);
}

export function initiativeCheckFailed(result: CheckResult): boolean {
  return !result.passed || result.initiatives.some((initiative) => initiative.conclusion === 'fail');
}

export function formatCheckFailure(result: CheckResult): string {
  const failed = result.initiatives.filter((initiative) => initiative.conclusion === 'fail');
  if (failed.length === 0) {
    return `Initiative standards failed for base ${result.baseSha}.`;
  }
  return failed
    .map((initiative) => formatInitiativeMessage(initiative, result.baseSha, 'fail'))
    .join('\n\n');
}

export function formatInitiativeMessage(
  initiative: InitiativeResult,
  baseSha: string,
  mode: 'fail' | 'warn',
): string {
  if (initiative.reason === 'missing-baseline') {
    const lines = [`${initiative.name}: no snapshot is stored for base commit ${baseSha}.`];
    if (mode === 'fail') {
      lines.push('Record initiative measurements for that commit before enforcing this check.');
    }
    return lines.join('\n');
  }

  const lines = [`${initiative.name}: this pull request introduces a regression.`];
  for (const metric of initiative.metrics) {
    if (metric.base === null) {
      lines.push(`${metric.label}: ${formatNumber(metric.head)}`);
      continue;
    }
    const change = formatDelta(metric.base, metric.head);
    lines.push(
      `${metric.label}: ${formatNumber(metric.base)} → ${formatNumber(metric.head)} (${change})`,
    );
  }

  if (mode === 'fail') {
    const backward = initiative.metrics.filter((metric) => metric.movement === 'backward').length;
    const noun = backward === 1 ? 'metric' : 'metrics';
    lines.push(`Regression policy violated: ${backward} ${noun}.`);
    lines.push('Resolve the regressions before merging this pull request.');
  }

  return lines.join('\n');
}

export async function publishInitiativeResult(result: CheckResult): Promise<string | undefined> {
  await writeInitiativeSummary(result);

  for (const initiative of result.initiatives) {
    if (initiative.conclusion === 'warn') {
      core.warning(formatInitiativeMessage(initiative, result.baseSha, 'warn'));
    } else if (initiative.conclusion === 'pass') {
      core.info(`${initiative.name}: passed.`);
    } else if (initiative.conclusion === 'skipped') {
      core.info(`${initiative.name}: tracked, not enforced.`);
    }
  }

  if (!initiativeCheckFailed(result)) {
    if (result.initiatives.length === 0) {
      core.info(`Initiative standards passed for base ${result.baseSha}.`);
    }
    return undefined;
  }

  return formatCheckFailure(result);
}

async function writeInitiativeSummary(result: CheckResult): Promise<void> {
  const notable = result.initiatives.filter(
    (initiative) => initiative.conclusion === 'fail' || initiative.conclusion === 'warn',
  );
  if (notable.length === 0) {
    return;
  }

  try {
    core.summary.addHeading('Dev Herald — Initiative standards', 2);
    for (const initiative of notable) {
      core.summary.addHeading(initiative.name, 3);
      if (initiative.reason === 'missing-baseline') {
        core.summary.addRaw(`No snapshot is stored for base commit \`${result.baseSha}\`.\n\n`);
      } else {
        core.summary.addRaw('This pull request introduces a regression.\n\n');
      }
      if (initiative.metrics.length > 0) {
        core.summary.addTable([
          [
            { data: 'Metric', header: true },
            { data: 'Base', header: true },
            { data: 'PR', header: true },
            { data: 'Change', header: true },
          ],
          ...initiative.metrics.map((metric) => [
            { data: metric.label },
            { data: metric.base === null ? '—' : formatNumber(metric.base) },
            { data: formatNumber(metric.head) },
            { data: metric.base === null ? '—' : formatDelta(metric.base, metric.head) },
          ]),
        ]);
      }
      if (initiative.conclusion === 'fail' && initiative.reason !== 'missing-baseline') {
        const backward = initiative.metrics.filter((metric) => metric.movement === 'backward').length;
        const noun = backward === 1 ? 'metric' : 'metrics';
        core.summary.addRaw(`Regression policy violated: ${backward} ${noun}.\n\n`);
        core.summary.addRaw('Resolve the regressions before merging this pull request.\n\n');
      }
    }
    await core.summary.write();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    core.warning(`Could not write the initiative check summary: ${reason}`);
  }
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  const negative = value < 0;
  const text = Math.abs(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  return negative ? `-${text}` : text;
}

function formatDelta(base: number, head: number): string {
  const delta = head - base;
  if (delta === 0) {
    return '0';
  }
  const text = formatNumber(delta);
  return delta > 0 ? `+${text}` : text;
}

export function parseCheckPayload(payload: unknown): CheckResult {
  const parsed = checkResponseSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(UNEXPECTED);
  }
  return parsed.data.data;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
