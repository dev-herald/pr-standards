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
exports.checkInitiatives = checkInitiatives;
exports.initiativeCheckFailed = initiativeCheckFailed;
exports.formatCheckFailure = formatCheckFailure;
exports.formatInitiativeMessage = formatInitiativeMessage;
exports.publishInitiativeResult = publishInitiativeResult;
exports.parseCheckPayload = parseCheckPayload;
const core = __importStar(require("@actions/core"));
const zod_1 = require("zod");
const standards_1 = require("./standards");
const metricSchema = zod_1.z.object({
    key: zod_1.z.string(),
    label: zod_1.z.string(),
    direction: zod_1.z.enum(['decrease', 'increase']),
    base: zod_1.z.number().nullable(),
    head: zod_1.z.number(),
    movement: zod_1.z.enum(['forward', 'backward', 'unchanged']).nullable(),
});
const initiativeSchema = zod_1.z.object({
    slug: zod_1.z.string(),
    name: zod_1.z.string(),
    policy: zod_1.z.enum(['track', 'warn', 'block']),
    conclusion: zod_1.z.enum(['pass', 'warn', 'fail', 'skipped']),
    reason: zod_1.z.enum(['regression', 'missing-baseline']).optional(),
    metrics: zod_1.z.array(metricSchema),
});
const checkResultSchema = zod_1.z.object({
    passed: zod_1.z.boolean(),
    baseSha: zod_1.z.string(),
    initiatives: zod_1.z.array(initiativeSchema),
});
const checkResponseSchema = zod_1.z.object({
    data: checkResultSchema,
});
const UNEXPECTED = 'Dev Herald returned an unexpected initiative check payload.';
async function checkInitiatives(apiUrl, apiKey, baseSha, initiatives) {
    let response;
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
    }
    catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Could not reach Dev Herald initiative check at ${apiUrl}: ${reason}`);
    }
    const text = await response.text();
    const payload = text.length > 0 ? parseJson(text) : undefined;
    if (!response.ok) {
        throw new Error((0, standards_1.failureMessage)(response.status, payload, `Dev Herald initiative check failed (${response.status}).`));
    }
    return parseCheckPayload(payload);
}
function initiativeCheckFailed(result) {
    return !result.passed || result.initiatives.some((initiative) => initiative.conclusion === 'fail');
}
function formatCheckFailure(result) {
    const failed = result.initiatives.filter((initiative) => initiative.conclusion === 'fail');
    if (failed.length === 0) {
        return `Initiative standards failed for base ${result.baseSha}.`;
    }
    return failed
        .map((initiative) => formatInitiativeMessage(initiative, result.baseSha, 'fail'))
        .join('\n\n');
}
function formatInitiativeMessage(initiative, baseSha, mode) {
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
        lines.push(`${metric.label}: ${formatNumber(metric.base)} → ${formatNumber(metric.head)} (${change})`);
    }
    if (mode === 'fail') {
        const backward = initiative.metrics.filter((metric) => metric.movement === 'backward').length;
        const noun = backward === 1 ? 'metric' : 'metrics';
        lines.push(`Regression policy violated: ${backward} ${noun}.`);
        lines.push('Resolve the regressions before merging this pull request.');
    }
    return lines.join('\n');
}
async function publishInitiativeResult(result) {
    await writeInitiativeSummary(result);
    for (const initiative of result.initiatives) {
        if (initiative.conclusion === 'warn') {
            core.warning(formatInitiativeMessage(initiative, result.baseSha, 'warn'));
        }
        else if (initiative.conclusion === 'pass') {
            core.info(`${initiative.name}: passed.`);
        }
        else if (initiative.conclusion === 'skipped') {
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
async function writeInitiativeSummary(result) {
    const notable = result.initiatives.filter((initiative) => initiative.conclusion === 'fail' || initiative.conclusion === 'warn');
    if (notable.length === 0) {
        return;
    }
    try {
        core.summary.addHeading('Dev Herald — Initiative standards', 2);
        for (const initiative of notable) {
            core.summary.addHeading(initiative.name, 3);
            if (initiative.reason === 'missing-baseline') {
                core.summary.addRaw(`No snapshot is stored for base commit \`${result.baseSha}\`.\n\n`);
            }
            else {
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
    }
    catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        core.warning(`Could not write the initiative check summary: ${reason}`);
    }
}
function formatNumber(value) {
    if (Number.isInteger(value)) {
        return String(value);
    }
    const negative = value < 0;
    const text = Math.abs(value).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    return negative ? `-${text}` : text;
}
function formatDelta(base, head) {
    const delta = head - base;
    if (delta === 0) {
        return '0';
    }
    const text = formatNumber(delta);
    return delta > 0 ? `+${text}` : text;
}
function parseCheckPayload(payload) {
    const parsed = checkResponseSchema.safeParse(payload);
    if (!parsed.success) {
        throw new Error(UNEXPECTED);
    }
    return parsed.data.data;
}
function parseJson(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=check.js.map