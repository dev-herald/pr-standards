import * as core from '@actions/core';
import { getActionInputs } from './inputs';
import { lintPullRequest } from './lint';
import { fetchStandards } from './standards';

export async function run(): Promise<void> {
  try {
    const inputs = getActionInputs();
    core.setSecret(inputs.apiKey);

    const standards = await fetchStandards(inputs.apiUrl, inputs.apiKey);
    const result = lintPullRequest(inputs.title, inputs.body, standards);
    if (!result.ok) {
      core.setFailed(result.message);
      return;
    }

    core.info('Pull request title and description match project standards.');
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}

void run();
