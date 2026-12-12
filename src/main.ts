import * as core from '@actions/core';
import { readEventPayload, resolveBaseSha } from './base-sha';
import { checkInitiatives, publishInitiativeResult } from './check';
import { loadInitiativeCounts } from './initiatives';
import { getActionInputs } from './inputs';
import { lintPullRequest } from './lint';
import { fetchStandards } from './standards';

export async function run(): Promise<void> {
  try {
    const inputs = getActionInputs();
    core.setSecret(inputs.apiKey);

    const hasTitle = inputs.title.trim().length > 0;
    const wantsInitiatives =
      inputs.initiatives.trim().length > 0 || inputs.initiativesPath.trim().length > 0;

    if (!hasTitle && !wantsInitiatives) {
      core.setFailed('Set title, or set initiatives or initiatives-path.');
      return;
    }

    const failures: string[] = [];

    if (hasTitle) {
      try {
        const standards = await fetchStandards(inputs.apiUrl, inputs.apiKey);
        const result = lintPullRequest(inputs.title, inputs.body, standards);
        if (!result.ok) {
          failures.push(result.message);
        } else {
          core.info('Pull request title and description match project standards.');
        }
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    }

    if (wantsInitiatives) {
      try {
        const counts = loadInitiativeCounts(inputs.initiatives, inputs.initiativesPath);
        if (!counts) {
          throw new Error('Set initiatives or initiatives-path.');
        }
        for (const [slug, metrics] of Object.entries(counts)) {
          const parts = Object.entries(metrics)
            .map(([key, count]) => `${key}=${count}`)
            .join(' ');
          core.info(`${slug}: ${parts}`);
        }

        const event =
          inputs.baseSha.trim().length > 0
            ? undefined
            : readEventPayload(process.env.GITHUB_EVENT_PATH);
        const baseSha = resolveBaseSha(inputs.baseSha, event);
        core.info(`POST ${inputs.initiativesUrl}`);
        const result = await checkInitiatives(inputs.initiativesUrl, inputs.apiKey, baseSha, counts);
        const failure = await publishInitiativeResult(result);
        if (failure) {
          failures.push(failure);
        }
      } catch (error) {
        failures.push(error instanceof Error ? error.message : String(error));
      }
    }

    if (failures.length > 0) {
      core.setFailed(failures.join('\n\n'));
    }
  } catch (error) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}

if (process.env.VITEST !== 'true') {
  void run();
}
