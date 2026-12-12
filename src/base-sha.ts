import * as fs from 'node:fs';
import { z } from 'zod';

const shaSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{7,40}$/);

const pullRequestBaseSchema = z.object({
  pull_request: z.object({
    base: z.object({
      sha: z.string().trim().min(1),
    }),
  }),
});

const mergeGroupBaseSchema = z.object({
  merge_group: z.object({
    base_sha: z.string().trim().min(1),
  }),
});

export function normalizeSha(value: string): string {
  const parsed = shaSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error('base-sha must be a 7 to 40 character hex commit SHA.');
  }
  return parsed.data;
}

export function readEventPayload(eventPath: string | undefined): unknown {
  if (!eventPath || eventPath.trim().length === 0) {
    return undefined;
  }
  let text: string;
  try {
    text = fs.readFileSync(eventPath, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not read the GitHub event payload at ${eventPath}: ${reason}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`Could not read the GitHub event payload at ${eventPath}: invalid JSON.`);
  }
}

export function resolveBaseSha(explicit: string, event: unknown): string {
  const given = explicit.trim();
  if (given.length > 0) {
    return normalizeSha(given);
  }

  const fromEvent = readEventSha(event);
  if (fromEvent) {
    return normalizeSha(fromEvent);
  }

  throw new Error(
    'base-sha is required to check initiatives. Pass the pull request base commit, or run on pull_request or merge_group.',
  );
}

function readEventSha(event: unknown): string | undefined {
  const pullRequest = pullRequestBaseSchema.safeParse(event);
  if (pullRequest.success) {
    return pullRequest.data.pull_request.base.sha;
  }

  const mergeGroup = mergeGroupBaseSchema.safeParse(event);
  if (mergeGroup.success) {
    return mergeGroup.data.merge_group.base_sha;
  }

  return undefined;
}
