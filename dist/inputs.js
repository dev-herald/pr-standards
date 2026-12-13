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
exports.DEFAULT_API_URL = exports.STANDARDS_PATH = void 0;
exports.getActionInputs = getActionInputs;
exports.resolveApiUrl = resolveApiUrl;
exports.resolveInitiativesUrl = resolveInitiativesUrl;
exports.resolveInitiativesPath = resolveInitiativesPath;
const core = __importStar(require("@actions/core"));
const path = __importStar(require("node:path"));
exports.STANDARDS_PATH = '/api/v1/github/pr-standards';
exports.DEFAULT_API_URL = 'https://dev-herald.com/api/v1/github/pr-standards';
function getActionInputs() {
    const apiKey = core.getInput('api-key', { required: true });
    const apiUrl = resolveApiUrl(core.getInput('api-url') || exports.DEFAULT_API_URL);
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
function resolveApiUrl(apiUrl) {
    const trimmed = apiUrl.trim().replace(/\/+$/, '');
    if (trimmed.endsWith(exports.STANDARDS_PATH)) {
        return trimmed;
    }
    return `${trimmed}${exports.STANDARDS_PATH}`;
}
function resolveInitiativesUrl(standardsUrl) {
    const trimmed = standardsUrl.trim().replace(/\/+$/, '');
    if (trimmed.endsWith('/initiatives')) {
        return trimmed;
    }
    return `${trimmed}/initiatives`;
}
function resolveInitiativesPath(filePath) {
    const file = filePath.trim();
    if (file.length === 0 || path.isAbsolute(file)) {
        return file;
    }
    const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
    return path.join(workspace, file);
}
//# sourceMappingURL=inputs.js.map