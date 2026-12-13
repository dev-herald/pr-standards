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
exports.normalizeSha = normalizeSha;
exports.readEventPayload = readEventPayload;
exports.resolveBaseSha = resolveBaseSha;
const fs = __importStar(require("node:fs"));
const zod_1 = require("zod");
const shaSchema = zod_1.z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[0-9a-f]{7,40}$/);
const pullRequestBaseSchema = zod_1.z.object({
    pull_request: zod_1.z.object({
        base: zod_1.z.object({
            sha: zod_1.z.string().trim().min(1),
        }),
    }),
});
const mergeGroupBaseSchema = zod_1.z.object({
    merge_group: zod_1.z.object({
        base_sha: zod_1.z.string().trim().min(1),
    }),
});
function normalizeSha(value) {
    const parsed = shaSchema.safeParse(value);
    if (!parsed.success) {
        throw new Error('base-sha must be a 7 to 40 character hex commit SHA.');
    }
    return parsed.data;
}
function readEventPayload(eventPath) {
    if (!eventPath || eventPath.trim().length === 0) {
        return undefined;
    }
    let text;
    try {
        text = fs.readFileSync(eventPath, 'utf8');
    }
    catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new Error(`Could not read the GitHub event payload at ${eventPath}: ${reason}`);
    }
    try {
        return JSON.parse(text);
    }
    catch {
        throw new Error(`Could not read the GitHub event payload at ${eventPath}: invalid JSON.`);
    }
}
function resolveBaseSha(explicit, event) {
    const given = explicit.trim();
    if (given.length > 0) {
        return normalizeSha(given);
    }
    const fromEvent = readEventSha(event);
    if (fromEvent) {
        return normalizeSha(fromEvent);
    }
    throw new Error('base-sha is required to check initiatives. Pass the pull request base commit, or run on pull_request or merge_group.');
}
function readEventSha(event) {
    const pullRequest = pullRequestBaseSchema.safeParse(event);
    if (pullRequest.success) {
        return pullRequest.data.pull_request.base.sha;
    }
    const mergeGroup = mergeGroupBaseSchema.safeParse(event);
    if (mergeGroup.success) {
        return mergeGroup.data.merge_group.base_sha;
    }
    return undefined;
}
//# sourceMappingURL=base-sha.js.map