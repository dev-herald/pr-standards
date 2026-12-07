"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchStandards = fetchStandards;
exports.failureMessage = failureMessage;
exports.parseStandardsPayload = parseStandardsPayload;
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
function failureMessage(status, payload) {
    const error = firstError(payload);
    if (status === 404 && error?.code === 'PR_STANDARDS_NOT_CONFIGURED') {
        return error.message || 'Pull request standards are not configured for this project.';
    }
    if (error?.message) {
        return error.message;
    }
    return `Dev Herald PR standards request failed (${status}).`;
}
function parseStandardsPayload(payload) {
    if (!isRecord(payload) || !isRecord(payload.data)) {
        throw new Error('Dev Herald returned an unexpected PR standards payload.');
    }
    const title = payload.data.title;
    const description = payload.data.description;
    if (!isRecord(title) || !isRecord(description)) {
        throw new Error('Dev Herald returned an unexpected PR standards payload.');
    }
    const types = readStringArray(title.types);
    const scopes = readStringArray(title.scopes);
    const requiredForTypes = readStringArray(description.requiredForTypes);
    const scopeRequirement = title.scopeRequirement;
    const heading = description.heading;
    if (!types ||
        !scopes ||
        !requiredForTypes ||
        (scopeRequirement !== 'off' && scopeRequirement !== 'optional' && scopeRequirement !== 'required') ||
        typeof title.allowBreakingChanges !== 'boolean' ||
        typeof heading !== 'string' ||
        heading.trim().length === 0 ||
        description.level !== 2) {
        throw new Error('Dev Herald returned an unexpected PR standards payload.');
    }
    return {
        title: {
            types,
            scopes,
            scopeRequirement,
            allowBreakingChanges: title.allowBreakingChanges,
        },
        description: {
            heading,
            level: 2,
            requiredForTypes,
        },
    };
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
    if (!isRecord(payload) || !Array.isArray(payload.errors)) {
        return undefined;
    }
    const error = payload.errors[0];
    if (!isRecord(error)) {
        return undefined;
    }
    return {
        message: typeof error.message === 'string' ? error.message : undefined,
        code: typeof error.code === 'string' ? error.code : undefined,
    };
}
function readStringArray(value) {
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        return undefined;
    }
    return value;
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
//# sourceMappingURL=standards.js.map