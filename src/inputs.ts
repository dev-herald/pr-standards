import * as core from '@actions/core';
import * as path from 'node:path';

export const STANDARDS_PATH = '/api/v1/github/pr-standards';
export const DEFAULT_API_URL = 'https://dev-herald.com/api/v1/github/pr-standards';

export interface ActionInputs {
  apiKey: string;
  apiUrl: string;
  initiativesUrl: string;
  title: string;
  body: string;
  initiatives: string;
  initiativesPath: string;
  baseSha: string;
}

export function getActionInputs(): ActionInputs {
  const apiKey = core.getInput('api-key', { required: true });
  const apiUrl = resolveApiUrl(core.getInput('api-url') || DEFAULT_API_URL);
  const title = core.getInput('title');
  const body = core.getInput('body');
  const initiatives = core.getInput('initiatives');
  const initiativesPath = resolveInitiativesPath(core.getInput('initiatives-path'));
  const baseSha = core.getInput('base-sha');

  return {
    apiKey,
    apiUrl,
    initiativesUrl: resolveInitiativesUrl(apiUrl),
    title,
    body,
    initiatives,
    initiativesPath,
    baseSha,
  };
}

export function resolveApiUrl(apiUrl: string): string {
  const trimmed = apiUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith(STANDARDS_PATH)) {
    return trimmed;
  }
  return `${trimmed}${STANDARDS_PATH}`;
}

export function resolveInitiativesUrl(standardsUrl: string): string {
  const trimmed = standardsUrl.trim().replace(/\/+$/, '');
  if (trimmed.endsWith('/initiatives')) {
    return trimmed;
  }
  return `${trimmed}/initiatives`;
}

export function resolveInitiativesPath(filePath: string): string {
  const file = filePath.trim();
  if (file.length === 0 || path.isAbsolute(file)) {
    return file;
  }
  const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
  return path.join(workspace, file);
}
