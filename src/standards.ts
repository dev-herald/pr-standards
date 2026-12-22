import { z } from 'zod';

const standardsResponseSchema = z.object({
  data: z.object({
    title: z.object({
      types: z.array(z.string()),
      scopes: z.array(z.string()),
      scopeRequirement: z.enum(['off', 'optional', 'required']),
      allowBreakingChanges: z.boolean(),
      titleDelimiter: z.enum(['colon', 'slash', 'both']).default('colon'),
    }),
    description: z.object({
      heading: z.string().refine((heading) => heading.trim().length > 0),
      level: z.literal(2),
      requiredForTypes: z.array(z.string()),
    }),
  }),
});

const apiErrorsSchema = z.object({
  errors: z.array(
    z.object({
      message: z.string().optional(),
      code: z.string().optional(),
    }),
  ),
});

export type TitleRules = z.infer<typeof standardsResponseSchema>['data']['title'];
export type DescriptionRules = z.infer<typeof standardsResponseSchema>['data']['description'];
export type PrStandards = z.infer<typeof standardsResponseSchema>['data'];

const UNEXPECTED = 'Dev Herald returned an unexpected PR standards payload.';

export async function fetchStandards(apiUrl: string, apiKey: string): Promise<PrStandards> {
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not reach Dev Herald PR standards at ${apiUrl}: ${reason}`);
  }

  const text = await response.text();
  const payload = text.length > 0 ? parseJson(text) : undefined;

  if (!response.ok) {
    throw new Error(failureMessage(response.status, payload));
  }

  return parseStandardsPayload(payload);
}

export function failureMessage(status: number, payload: unknown, fallback?: string): string {
  const error = firstError(payload);
  if (status === 404 && error?.code === 'PR_STANDARDS_NOT_CONFIGURED') {
    return error.message || 'Pull request standards are not configured for this project.';
  }
  if (error?.message) {
    return error.message;
  }
  return fallback ?? `Dev Herald PR standards request failed (${status}).`;
}

export function parseStandardsPayload(payload: unknown): PrStandards {
  const parsed = standardsResponseSchema.safeParse(payload);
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

function firstError(payload: unknown): { message?: string; code?: string } | undefined {
  const parsed = apiErrorsSchema.safeParse(payload);
  return parsed.success ? parsed.data.errors[0] : undefined;
}
