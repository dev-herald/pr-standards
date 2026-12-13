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
exports.parseInitiativeCounts = parseInitiativeCounts;
exports.loadInitiativeCounts = loadInitiativeCounts;
const fs = __importStar(require("node:fs"));
const yaml_1 = require("yaml");
const zod_1 = require("zod");
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const NUMERIC = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;
const slugSchema = zod_1.z.string().max(80).regex(SLUG);
const metricKeySchema = zod_1.z.string().min(1).refine((key) => !/\s/.test(key));
const numericStringSchema = zod_1.z
    .string()
    .trim()
    .regex(NUMERIC)
    .transform((value) => Number(value));
const countSchema = zod_1.z.union([
    zod_1.z.number().nonnegative().max(Number.MAX_SAFE_INTEGER),
    numericStringSchema.pipe(zod_1.z.number().nonnegative().max(Number.MAX_SAFE_INTEGER)),
]);
const initiativeCountsSchema = zod_1.z
    .record(slugSchema, zod_1.z.record(metricKeySchema, countSchema))
    .superRefine((initiatives, ctx) => {
    const slugs = Object.keys(initiatives);
    if (slugs.length === 0) {
        ctx.addIssue({ code: 'custom', message: 'initiatives is empty' });
        return;
    }
    for (const slug of slugs) {
        if (Object.keys(initiatives[slug] ?? {}).length === 0) {
            ctx.addIssue({
                code: 'custom',
                message: `initiative ${slug} has no metrics`,
                path: [slug],
            });
        }
    }
});
function parseInitiativeCounts(text) {
    let raw;
    try {
        raw = (0, yaml_1.parse)(text);
    }
    catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`initiatives must be a map of slug to metric counts: ${detail}`);
    }
    const parsed = initiativeCountsSchema.safeParse(raw);
    if (!parsed.success) {
        throw new Error(initiativeParseMessage(parsed.error));
    }
    return parsed.data;
}
function loadInitiativeCounts(inline, filePath) {
    const text = inline.trim();
    const file = filePath.trim();
    if (text.length > 0 && file.length > 0) {
        throw new Error('Set initiatives or initiatives-path, not both.');
    }
    if (text.length === 0 && file.length === 0) {
        return undefined;
    }
    if (file.length > 0) {
        if (!fs.existsSync(file)) {
            throw new Error(`initiatives-path not found: ${file}`);
        }
        return parseInitiativeCounts(fs.readFileSync(file, 'utf8'));
    }
    return parseInitiativeCounts(text);
}
function initiativeParseMessage(error) {
    const issue = error.issues[0];
    if (!issue || (issue.code === 'invalid_type' && issue.path.length === 0)) {
        return 'initiatives must be a map of slug to metric counts';
    }
    if (issue.code === 'custom') {
        return issue.message;
    }
    if (issue.code === 'invalid_type' && issue.path.length === 1) {
        return `initiative ${String(issue.path[0])} must be a map of metric key to count`;
    }
    if (issue.code === 'invalid_key' && issue.path.length === 1) {
        return `initiative slug "${String(issue.path[0])}" must be 1 to 80 lowercase letters, numbers, and hyphens`;
    }
    if (issue.code === 'invalid_key' && issue.path.length >= 2) {
        return `metric key "${String(issue.path[1])}" must be non-empty and contain no whitespace`;
    }
    if (issue.path.length >= 2) {
        return `${String(issue.path[0])}.${String(issue.path[1])} must be a non-negative number`;
    }
    return 'initiatives must be a map of slug to metric counts';
}
//# sourceMappingURL=initiatives.js.map