import * as core from '@actions/core';

export const STANDARDS_PATH = '/api/v1/github/pr-standards';
export const DEFAULT_API_URL = 'https://dev-herald.com/api/v1/github/pr-standards';

export interface ActionInputs {
  apiKey: string;
  apiUrl: string;
  title: string;
  body: string;
}

export function getActionInputs(): ActionInputs {
  const apiKey = core.getInput('api-key', { required: true });
  const apiUrl = resolveApiUrl(core.getInput('api-url') || DEFAULT_API_URL);
  const title = core.getInput('title', { required: true });
  const body = core.getInput('body');

  return { apiKey, apiUrl, title, body };
}

export function resolveApiUrl(apiUrl: string): string {
  const trimmed = apiUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith(STANDARDS_PATH)) {
    return trimmed;
  }
  return `${trimmed}${STANDARDS_PATH}`;
}
