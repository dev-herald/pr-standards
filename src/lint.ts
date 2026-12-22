import type { DescriptionRules, PrStandards, TitleRules } from './standards';

export interface LintSuccess {
  ok: true;
}

export interface LintFailure {
  ok: false;
  message: string;
}

export type LintResult = LintSuccess | LintFailure;

const success: LintSuccess = { ok: true };

export function lintPullRequest(title: string, body: string, standards: PrStandards): LintResult {
  const titleResult = checkTitle(title, standards.title);
  if (!titleResult.ok) {
    return titleResult;
  }

  const type = titleResult.type.toLowerCase();
  const requiresDescription = standards.description.requiredForTypes.some(
    (required) => required.toLowerCase() === type,
  );
  if (!requiresDescription) {
    return success;
  }

  return checkDescription(body, standards.description, titleResult.type);
}

function checkTitle(
  title: string,
  rules: TitleRules,
): { ok: true; type: string } | LintFailure {
  const delimiter = rules.titleDelimiter ?? 'colon';
  const matched = matchType(title, rules.types, delimiter);
  if (!matched) {
    return fail(
      `Pull request title must use ${titleShape(delimiter)}. Allowed types: ${formatList(rules.types)}.`,
    );
  }

  let index = matched.length;

  if (title[index] === '/') {
    return checkSlashTitle(title, index, matched, rules, delimiter);
  }

  if (title[index] === '(') {
    if (rules.scopeRequirement === 'off') {
      return fail('Pull request title must not include a scope.');
    }

    const close = title.indexOf(')', index + 1);
    if (close === -1) {
      return fail('Pull request title has an unclosed scope.');
    }

    const scope = title.slice(index + 1, close).trim();
    index = close + 1;
    if (scope.length === 0) {
      return fail('Pull request title has an empty scope.');
    }

    const allowed = rules.scopes.some((item) => item.toLowerCase() === scope.toLowerCase());
    if (!allowed) {
      return fail(
        `Pull request title has an unknown scope "${scope}". Allowed scopes: ${formatList(rules.scopes)}.`,
      );
    }
  } else if (rules.scopeRequirement === 'required') {
    return fail(
      `Pull request title must include a scope. Allowed scopes: ${formatList(rules.scopes)}.`,
    );
  }

  if (title[index] === '!') {
    if (!rules.allowBreakingChanges) {
      return fail('Pull request title marks a breaking change with "!", which this project does not allow.');
    }
    index += 1;
  }

  if (title[index] !== ':') {
    return fail(`Pull request title must use ${titleShape(delimiter)}.`);
  }

  if (delimiter === 'slash' && title[matched.length] !== '(') {
    return fail(`Pull request title must use ${titleShape(delimiter)}.`);
  }

  const afterColon = title.slice(index + 1);
  const subject = /^[ \t]+([\s\S]*)$/.exec(afterColon);
  if (!subject || subject[1].trim().length === 0) {
    return fail('Pull request title must include a space and a non-empty subject after the colon.');
  }

  return { ok: true, type: matched };
}

function checkSlashTitle(
  title: string,
  slashIndex: number,
  type: string,
  rules: TitleRules,
  delimiter: TitleRules['titleDelimiter'],
): { ok: true; type: string } | LintFailure {
  if (delimiter === 'colon') {
    return fail(`Pull request title must use ${titleShape(delimiter)}.`);
  }

  if (rules.scopeRequirement === 'required') {
    return fail(
      `Pull request title must include a scope. Allowed scopes: ${formatList(rules.scopes)}.`,
    );
  }

  const subject = title.slice(slashIndex + 1);
  if (subject.trim().length === 0) {
    return fail('Pull request title must include a non-empty subject after the slash.');
  }

  return { ok: true, type };
}

function checkDescription(body: string, rules: DescriptionRules, type: string): LintResult {
  const heading = `${'#'.repeat(rules.level)} ${rules.heading}`;
  const section = findSection(body, rules.heading, rules.level);

  if (!section.found) {
    return fail(
      `Pull request description must include a non-empty ${heading} section when the title type is ${type}.`,
    );
  }
  if (!section.hasContent) {
    return fail(
      `Pull request description has an empty ${heading} section. Add content under that heading for type ${type}.`,
    );
  }
  return success;
}

interface SectionMatch {
  found: boolean;
  hasContent: boolean;
}

function findSection(body: string, heading: string, level: number): SectionMatch {
  const target = normalizeHeading(heading);
  const lines = body.split(/\r?\n/);
  let fence: { char: string; length: number } | null = null;
  let inComment = false;
  let capturing = false;
  let found = false;
  let hasContent = false;
  let chunks: string[] = [];

  const finish = (): void => {
    if (!capturing) {
      return;
    }
    found = true;
    if (chunks.join('\n').trim().length > 0) {
      hasContent = true;
    }
    capturing = false;
    chunks = [];
  };

  for (const line of lines) {
    if (fence) {
      const closing = matchFence(line);
      if (closing && closing.char === fence.char && closing.length >= fence.length && closing.closer) {
        fence = null;
      }
      if (capturing) {
        chunks.push(line);
      }
      continue;
    }

    const stripped = stripComments(line, inComment);
    inComment = stripped.inComment;

    if (!inComment) {
      const opening = matchFence(stripped.visible);
      if (opening) {
        fence = { char: opening.char, length: opening.length };
        if (capturing) {
          chunks.push(line);
        }
        continue;
      }
    }

    const headingMatch = inComment ? null : matchAtx(stripped.visible);
    if (headingMatch && headingMatch.level <= level) {
      finish();
      if (headingMatch.level === level && normalizeHeading(headingMatch.text) === target) {
        capturing = true;
      }
      continue;
    }

    if (capturing) {
      chunks.push(stripped.visible);
    }
  }

  finish();
  return { found, hasContent };
}

function matchType(
  title: string,
  types: string[],
  delimiter: TitleRules['titleDelimiter'],
): string | undefined {
  const ranked = [...types].sort((left, right) => right.length - left.length);
  const lower = title.toLowerCase();
  const allowSlash = delimiter === 'slash' || delimiter === 'both';

  for (const type of ranked) {
    const token = type.toLowerCase();
    if (token.length === 0 || !lower.startsWith(token)) {
      continue;
    }
    const next = title[token.length];
    if (next === '(' || next === '!' || next === ':' || (allowSlash && next === '/')) {
      return type;
    }
  }

  return undefined;
}

function titleShape(delimiter: TitleRules['titleDelimiter']): string {
  if (delimiter === 'slash') {
    return '<type>/<subject> or <type>(<scope>)!: <subject>';
  }
  if (delimiter === 'both') {
    return '<type>(<scope>)!: <subject> or <type>/<subject>';
  }
  return '<type>(<scope>)!: <subject>';
}

function matchAtx(line: string): { level: number; text: string } | null {
  const match = /^( {0,3})(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
  if (!match) {
    return null;
  }
  return {
    level: match[2].length,
    text: match[3],
  };
}

function matchFence(line: string): { char: string; length: number; closer: boolean } | null {
  const match = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const marker = match[2];
  return {
    char: marker[0],
    length: marker.length,
    closer: match[3].trim().length === 0,
  };
}

function stripComments(line: string, inComment: boolean): { visible: string; inComment: boolean } {
  let visible = '';
  let index = 0;

  while (index < line.length) {
    if (inComment) {
      const end = line.indexOf('-->', index);
      if (end === -1) {
        return { visible, inComment: true };
      }
      inComment = false;
      index = end + 3;
      continue;
    }

    const start = line.indexOf('<!--', index);
    if (start === -1) {
      visible += line.slice(index);
      break;
    }
    visible += line.slice(index, start);
    inComment = true;
    index = start + 4;
  }

  return { visible, inComment };
}

function normalizeHeading(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(', ') : 'none';
}

function fail(message: string): LintFailure {
  return { ok: false, message };
}
