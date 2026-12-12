import * as fs from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NUMERIC = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;

const slugSchema = z.string().max(80).regex(SLUG);
const metricKeySchema = z.string().min(1).refine((key) => !/\s/.test(key));
const numericStringSchema = z
  .string()
  .trim()
  .regex(NUMERIC)
  .transform((value) => Number(value));
const countSchema = z.union([
  z.number().nonnegative().max(Number.MAX_SAFE_INTEGER),
  numericStringSchema.pipe(z.number().nonnegative().max(Number.MAX_SAFE_INTEGER)),
]);

const initiativeCountsSchema = z
  .record(slugSchema, z.record(metricKeySchema, countSchema))
  .superRefine((initiatives, ctx) => {
    const slugs = Object.keys(initiatives);
    if (slugs.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'initiatives is empty' });
      return;
    }
    for (const slug of slugs) {
      if (Object.keys(initiatives[slug] ?? {}).length === 0) {
        ctx.addIssue({
          code: 'custom',
          message: `initiative ${slug} has no metrics`,
          path: [slug],
        });
      }
    }
  });

export type InitiativeCounts = z.infer<typeof initiativeCountsSchema>;

export function parseInitiativeCounts(text: string): InitiativeCounts {
  let raw: unknown;
  try {
    raw = parseYaml(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`initiatives must be a map of slug to metric counts: ${detail}`);
  }

  const parsed = initiativeCountsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(initiativeParseMessage(parsed.error));
  }
  return parsed.data;
}

export function loadInitiativeCounts(inline: string, filePath: string): InitiativeCounts | undefined {
  const text = inline.trim();
  const file = filePath.trim();
  if (text.length > 0 && file.length > 0) {
    throw new Error('Set initiatives or initiatives-path, not both.');
  }
  if (text.length === 0 && file.length === 0) {
    return undefined;
  }
  if (file.length > 0) {
    if (!fs.existsSync(file)) {
      throw new Error(`initiatives-path not found: ${file}`);
    }
    return parseInitiativeCounts(fs.readFileSync(file, 'utf8'));
  }
  return parseInitiativeCounts(text);
}

function initiativeParseMessage(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue || (issue.code === 'invalid_type' && issue.path.length === 0)) {
    return 'initiatives must be a map of slug to metric counts';
  }
  if (issue.code === 'custom') {
    return issue.message;
  }
  if (issue.code === 'invalid_type' && issue.path.length === 1) {
    return `initiative ${String(issue.path[0])} must be a map of metric key to count`;
  }
  if (issue.code === 'invalid_key' && issue.path.length === 1) {
    return `initiative slug "${String(issue.path[0])}" must be 1 to 80 lowercase letters, numbers, and hyphens`;
  }
  if (issue.code === 'invalid_key' && issue.path.length >= 2) {
    return `metric key "${String(issue.path[1])}" must be non-empty and contain no whitespace`;
  }
  if (issue.path.length >= 2) {
    return `${String(issue.path[0])}.${String(issue.path[1])} must be a non-negative number`;
  }
  return 'initiatives must be a map of slug to metric counts';
}
