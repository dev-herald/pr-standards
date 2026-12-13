"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = run;
const core = __importStar(require("@actions/core"));
const base_sha_1 = require("./base-sha");
const check_1 = require("./check");
const initiatives_1 = require("./initiatives");
const inputs_1 = require("./inputs");
const lint_1 = require("./lint");
const standards_1 = require("./standards");
async function run() {
    try {
        const inputs = (0, inputs_1.getActionInputs)();
        core.setSecret(inputs.apiKey);
        const hasTitle = inputs.title.trim().length > 0;
        const wantsInitiatives = inputs.initiatives.trim().length > 0 || inputs.initiativesPath.trim().length > 0;
        if (!hasTitle && !wantsInitiatives) {
            core.setFailed('Set title, or set initiatives or initiatives-path.');
            return;
        }
        const failures = [];
        if (hasTitle) {
            try {
                const standards = await (0, standards_1.fetchStandards)(inputs.apiUrl, inputs.apiKey);
                const result = (0, lint_1.lintPullRequest)(inputs.title, inputs.body, standards);
                if (!result.ok) {
                    failures.push(result.message);
                }
                else {
                    core.info('Pull request title and description match project standards.');
                }
            }
            catch (error) {
                failures.push(error instanceof Error ? error.message : String(error));
            }
        }
        if (wantsInitiatives) {
            try {
                const counts = (0, initiatives_1.loadInitiativeCounts)(inputs.initiatives, inputs.initiativesPath);
                if (!counts) {
                    throw new Error('Set initiatives or initiatives-path.');
                }
                for (const [slug, metrics] of Object.entries(counts)) {
                    const parts = Object.entries(metrics)
                        .map(([key, count]) => `${key}=${count}`)
                        .join(' ');
                    core.info(`${slug}: ${parts}`);
                }
                const event = inputs.baseSha.trim().length > 0
                    ? undefined
                    : (0, base_sha_1.readEventPayload)(process.env.GITHUB_EVENT_PATH);
                const baseSha = (0, base_sha_1.resolveBaseSha)(inputs.baseSha, event);
                core.info(`POST ${inputs.initiativesUrl}`);
                const result = await (0, check_1.checkInitiatives)(inputs.initiativesUrl, inputs.apiKey, baseSha, counts);
                const failure = await (0, check_1.publishInitiativeResult)(result);
                if (failure) {
                    failures.push(failure);
                }
            }
            catch (error) {
                failures.push(error instanceof Error ? error.message : String(error));
            }
        }
        if (failures.length > 0) {
            core.setFailed(failures.join('\n\n'));
        }
    }
    catch (error) {
        core.setFailed(error instanceof Error ? error.message : String(error));
    }
}
if (process.env.VITEST !== 'true') {
    void run();
}
//# sourceMappingURL=main.js.map