"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchStandards = fetchStandards;
exports.failureMessage = failureMessage;
exports.parseStandardsPayload = parseStandardsPayload;
const zod_1 = require("zod");
const standardsResponseSchema = zod_1.z.object({
    data: zod_1.z.object({
        title: zod_1.z.object({
            types: zod_1.z.array(zod_1.z.string()),
            scopes: zod_1.z.array(zod_1.z.string()),
            scopeRequirement: zod_1.z.enum(['off', 'optional', 'required']),
            allowBreakingChanges: zod_1.z.boolean(),
        }),
        description: zod_1.z.object({
            heading: zod_1.z.string().refine((heading) => heading.trim().length > 0),
            level: zod_1.z.literal(2),
            requiredForTypes: zod_1.z.array(zod_1.z.string()),
        }),
    }),
});
const apiErrorsSchema = zod_1.z.object({
    errors: zod_1.z.array(zod_1.z.object({
        message: zod_1.z.string().optional(),
        code: zod_1.z.string().optional(),
    })),
});
const UNEXPECTED = 'Dev Herald returned an unexpected PR standards payload.';
async function fetchStandards(apiUrl, apiKey) {
    let response;
    try {
        response = await fetch(apiUrl, {
            method: 'GET',
            headers: {
                Accept: 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
        });
    }
    catch (error) {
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
function failureMessage(status, payload, fallback) {
    const error = firstError(payload);
    if (status === 404 && error?.code === 'PR_STANDARDS_NOT_CONFIGURED') {
        return error.message || 'Pull request standards are not configured for this project.';
    }
    if (error?.message) {
        return error.message;
    }
    return fallback ?? `Dev Herald PR standards request failed (${status}).`;
}
function parseStandardsPayload(payload) {
    const parsed = standardsResponseSchema.safeParse(payload);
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
function firstError(payload) {
    const parsed = apiErrorsSchema.safeParse(payload);
    return parsed.success ? parsed.data.errors[0] : undefined;
}
//# sourceMappingURL=standards.js.map