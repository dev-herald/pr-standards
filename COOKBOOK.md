# Calling the PR standards action

This guide is for a workflow in another repository. Pass the pull request title and description, initiative counts, or both. The action loads the rules saved for the Dev Herald project selected by the API token. It fails the step when the title or description breaks those rules, or when an initiative regression check does not pass. That step result is what GitHub shows on the pull request.

Save the project API token as a secret named `DEV_HERALD_API_KEY`. Pin `dev-herald/pr-standards@v1`.

## Inputs

| Input | Required | Default | What to pass |
| --- | --- | --- | --- |
| `api-key` | yes | | The project API token. The token selects the project. |
| `title` | no | empty string | The pull request title. Omit it to skip the title and description check. |
| `body` | no | empty string | The pull request description. Used only when `title` is set. |
| `initiatives` | no | empty string | YAML or JSON map of initiative slug to metric counts. |
| `initiatives-path` | no | empty string | Path to a JSON or YAML file with that same map. |
| `base-sha` | no | the event base commit | Base commit for an initiative check. |
| `api-url` | no | `https://dev-herald.com/api/v1/github/pr-standards` | The standards endpoint, or the Dev Herald origin. |

`api-key` fails the step when it is omitted. The action masks `api-key` in the log. A step that omits `title`, `initiatives`, and `initiatives-path` fails with `Set title, or set initiatives or initiatives-path.` Setting both `initiatives` and `initiatives-path` fails with `Set initiatives or initiatives-path, not both.`

### `api-url`

The action trims the value and removes trailing slashes.

- A URL that already ends with `/api/v1/github/pr-standards` is used as given. `https://dev-herald.com/api/v1/github/pr-standards/` becomes `https://dev-herald.com/api/v1/github/pr-standards`.
- Any other origin gets that path appended. `https://dev-herald.com` and `http://localhost:3000/` both become the standards endpoint on that host.

Leave `api-url` unset for production. Set it when the runner should call another Dev Herald host. The runner sends the request, so that host has to be reachable from the runner. `http://localhost:3000` is the runner's own loopback.

### The request

```http
GET https://dev-herald.com/api/v1/github/pr-standards
Accept: application/json
Authorization: Bearer <api-key>
```

There is no query string and no body. The request does not include an owner, a repository name, or a project id.

To see the rules a token will enforce:

```bash
curl -sS \
  -H "Authorization: Bearer $DEV_HERALD_API_KEY" \
  -H "Accept: application/json" \
  https://dev-herald.com/api/v1/github/pr-standards
```

A saved configuration looks like this. Every type, scope, and heading comes from the project that owns the token.

```json
{
  "data": {
    "title": {
      "types": ["feat", "fix", "chore"],
      "scopes": ["api", "web"],
      "scopeRequirement": "optional",
      "allowBreakingChanges": true,
      "titleDelimiter": "colon"
    },
    "description": {
      "heading": "Summary",
      "level": 2,
      "requiredForTypes": ["feat", "fix"]
    }
  }
}
```

`scopeRequirement` is `off`, `optional`, or `required`. `titleDelimiter` is `colon`, `slash`, or `both`. A missing `titleDelimiter` is treated as `colon`. `description.level` is `2`. `allowBreakingChanges` is a boolean. `types`, `scopes`, and `requiredForTypes` are arrays of strings. `heading` is a non-empty string. A 200 response in any other shape fails the step with `Dev Herald returned an unexpected PR standards payload.`

The examples below use this sample. A project with different types, scopes, or a different heading fails and passes different titles.

## How to run the checks

Run the title check, the initiative check, or both. Each block below is one step. `api-key` is the project token. GitHub provides `secrets.DEV_HERALD_API_KEY` for pull requests opened in the same repository.

`opened` covers a new pull request. `edited` runs again when the title or description changes. `reopened` covers a pull request that was closed and opened again. `synchronize` runs again when new commits are pushed.

### Title and description only

No checkout. The title and description come from the event. Omit `initiatives`.

```yaml
name: Dev Herald — PR standards

on:
  pull_request:
    types: [opened, edited, reopened, synchronize]

jobs:
  pr-standards:
    runs-on: ubuntu-latest
    steps:
      - name: Check pull request title and description
        uses: dev-herald/pr-standards@v1
        with:
          api-key: ${{ secrets.DEV_HERALD_API_KEY }}
          title: ${{ github.event.pull_request.title }}
          body: ${{ github.event.pull_request.body }}
```

An empty description arrives as an empty `body`. That passes when the title type does not require a description section. A passing step logs `Pull request title and description match project standards.`

### Initiatives only

Omit `title`. The action does not load title standards. `base-sha` defaults to the pull request base commit. Record that commit's snapshot with the [health action](https://github.com/dev-herald/health) on the target branch. This step does not record one.

```yaml
name: Dev Herald — Initiative standards

on:
  pull_request:
    types: [opened, synchronize, reopened]

jobs:
  initiatives:
    runs-on: ubuntu-latest
    steps:
      - name: Check initiative standards
        uses: dev-herald/pr-standards@v1
        with:
          api-key: ${{ secrets.DEV_HERALD_API_KEY }}
          initiatives: |
            emotion-to-panda:
              files: 12
              usages: 96
```

A passing initiative logs `<name>: passed.`

### Title and initiatives together

Pass `title`, `body`, and `initiatives` to the same step. A failing title does not skip the initiative check. The step fails if either check fails. The title message stays the same as a title-only run, and the initiative message follows it after a blank line.

```yaml
name: Dev Herald — PR standards

on:
  pull_request:
    types: [opened, edited, reopened, synchronize]

jobs:
  pr-standards:
    runs-on: ubuntu-latest
    steps:
      - name: Check pull request standards
        uses: dev-herald/pr-standards@v1
        with:
          api-key: ${{ secrets.DEV_HERALD_API_KEY }}
          title: ${{ github.event.pull_request.title }}
          body: ${{ github.event.pull_request.body }}
          initiatives: |
            emotion-to-panda:
              files: 12
              usages: 96
```

To call another host, add `api-url`. An origin is enough:

```yaml
      - name: Check pull request title and description
        uses: dev-herald/pr-standards@v1
        with:
          api-key: ${{ secrets.DEV_HERALD_API_KEY }}
          api-url: https://dev-herald.com
          title: ${{ github.event.pull_request.title }}
          body: ${{ github.event.pull_request.body }}
```

The action sets no outputs. Any failure message below is the step error.

## What the title check requires

`title.titleDelimiter` chooses the unscoped title shape:

| `titleDelimiter` | Unscoped titles that pass |
| --- | --- |
| `colon` (also when the field is missing) | `feat: add standards` |
| `slash` | `feat/calculator widget` |
| `both` | `feat: add standards` and `feat/calculator widget` |

The colon shape is:

```text
<type>(<scope>)!: <subject>
```

The slash shape is unscoped:

```text
<type>/<subject>
```

Whether the title includes a scope or a `!` depends on the saved rules below. Parentheses stay the only scope form. A scoped title still uses a colon: `feat(api): add standards`. Slash titles cannot carry a scope or a `!`, so `feat(api)/calculator widget` and `feat!/calculator widget` fail. `scopeRequirement: required` still rejects an unscoped slash title.

The type is the longest configured type that matches the start of the title, compared without regard to case. The next character has to be `(`, `!`, or `:`. When the delimiter is `slash` or `both`, `/` is also a type terminator. With types `fix` and `fixup`, the title `fixup: tidy tests` is a `fixup`. A title that starts with none of the configured types fails with a shape message for that delimiter, then `Allowed types:` and the project's `types`. Under the sample (`titleDelimiter: colon`) that message is:

```text
Pull request title must use <type>(<scope>)!: <subject>. Allowed types: feat, fix, chore.
```

When the delimiter is `both`, the shape is `<type>(<scope>)!: <subject> or <type>/<subject>`. When the delimiter is `slash`, the shape is `<type>/<subject> or <type>(<scope>)!: <subject>`.

The list is the project's `types`, comma-separated. An empty list is the word `none`.

### Scope

| `scopeRequirement` | Parentheses | What passes |
| --- | --- | --- |
| `off` | absent | `chore: tidy workflow` |
| `optional` | optional | `feat: add standards` and `feat(api): add standards` |
| `required` | required | `feat(api): add standards` |

When the delimiter allows slash, `feat/calculator widget` is unscoped. It passes for `off` and `optional`, and fails for `required` with the same missing-scope message as `feat: add standards`.

When parentheses are present, the text inside them is trimmed and compared to `scopes` without regard to case. `feat(API): add standards` matches a scope of `api`.

| Title | Result under the sample |
| --- | --- |
| `chore(api): tidy` with scope `off` | `Pull request title must not include a scope.` |
| `feat(api: add standards` | `Pull request title has an unclosed scope.` |
| `feat(): add standards` | `Pull request title has an empty scope.` |
| `feat(docs): add standards` | `Pull request title has an unknown scope "docs". Allowed scopes: api, web.` |
| `feat: add standards` with scope `required` | `Pull request title must include a scope. Allowed scopes: api, web.` |

### Breaking change and subject

`!` sits immediately before the colon: `feat!: add standards` or `feat(api)!: add standards`. It is accepted when `allowBreakingChanges` is true. When that flag is false the step fails with:

```text
Pull request title marks a breaking change with "!", which this project does not allow.
```

Omitting `!` satisfies the breaking-change rule whether or not the project allows the marker.

The colon comes next on a colon title. If it is missing, the step fails with the shape message for the project's delimiter. Under the sample that message is `Pull request title must use <type>(<scope>)!: <subject>.`

After the colon there is at least one space or tab, then a subject that still has text once its surrounding whitespace is removed. `feat: add standards` passes. `feat:add standards` and `feat:` fail with:

```text
Pull request title must include a space and a non-empty subject after the colon.
```

A slash in a colon subject stays in the subject. `feat: calculator/widget` is type `feat` with subject `calculator/widget`.

When the delimiter is `slash` or `both`, an unscoped title may use `/` immediately after the type. Whitespace after the slash is optional. The subject still has to contain text once surrounding whitespace is removed. `feat/calculator widget` and `feat/ calculator widget` pass. `feat/` and `feat/   ` fail with:

```text
Pull request title must include a non-empty subject after the slash.
```

Only the first slash after the type is the delimiter. `feat/calculator/widget` is type `feat` with subject `calculator/widget`. `feat/api/calculator widget` is an unscoped `feat` whose subject is `api/calculator widget`, not a slash scope.

When the delimiter is `slash`, an unscoped colon title such as `feat: add standards` fails. A scoped title still uses the colon form, because parentheses are the only scope form.

## What the description check requires

The description is checked only when the matched type is listed in `requiredForTypes`. The comparison ignores case. Under the sample, `feat` and `fix` need a section, and `chore: tidy workflow` passes with an empty body.

The section is an ATX heading at level 2 whose text matches `description.heading`. Matching trims the text, collapses whitespace, and ignores case. `## Summary`, `## Summary ##`, and `##   summary` all match a heading of `Summary`. Up to three spaces may precede the hashes. A heading inside an HTML comment is ignored.

For a `feat` title and a heading of `Summary`, a missing section fails with:

```text
Pull request description must include a non-empty ## Summary section when the title type is feat.
```

The heading in that sentence is the saved heading, prefixed with `##`. The type is the configured type token that matched.

The section runs from that heading through later lines and stops at the next heading of level 1 or level 2. A `###` heading stays inside the section, and its text counts. This body passes:

```markdown
## Summary

### Detail

The change itself.
```

This body fails, because the Summary section ends at `## Other` before any text:

```markdown
## Summary

## Other

This is not the summary.
```

A later heading with the same text can supply the content. An empty `## Summary` followed by a second `## Summary` that has text passes.

The section is empty when the only text under the heading is whitespace or HTML comments. Comments may span lines, and they do not count as content. The step then fails with:

```text
Pull request description has an empty ## Summary section. Add content under that heading for type feat.
```

A fenced code block (a line of at least three backticks or tildes) is skipped while the action looks for headings. A `## Summary` inside a fence leaves the section unopened. Fence lines that already sit under the real heading are section text, so they count as content.

A passing description for the sample:

```markdown
## Summary

Describe the change.
```

## When standards are not configured

Configure standards for the project that owns the API token before relying on the check. When that project is not configured, Dev Herald answers:

```http
HTTP/1.1 404
```

```json
{
  "errors": [
    {
      "message": "Pull request standards are not configured for this project.",
      "code": "PR_STANDARDS_NOT_CONFIGURED"
    }
  ]
}
```

The step fails with `errors[0].message`. When that 404 carries the code and omits the message, the step fails with `Pull request standards are not configured for this project.`

Any other non-OK response fails the step with `errors[0].message` when that field is present. A private project on the free plan is one of those responses: `Private repositories require a Pro plan. Please upgrade to enable this project.` When the body has no message, the step fails with `Dev Herald PR standards request failed (<status>).` When the host cannot be reached, the message is `Could not reach Dev Herald PR standards at <url>: <reason>`.

## Initiative regression checks

An initiative check compares the counts from this pull request with the snapshot stored for the base commit. The [health action](https://github.com/dev-herald/health) records that snapshot, usually on pushes to the target branch. This action does not record a snapshot and does not post a comment.

The policy for each initiative (`track`, `warn`, or `block`) is saved in Dev Herald. This step sends counts and fails from the result. It does not need saved title standards, so a step can omit `title` and only check initiatives.

`initiatives` and `initiatives-path` use the same map the health action accepts: a slug, then each metric key and its count. Slugs are 1 to 80 characters of lowercase letters, numbers, and single hyphens. Metric keys are non-empty and contain no whitespace. Counts are non-negative numbers, including decimals such as coverage. A numeric string such as `"96"` is accepted. An empty map, an initiative with no metrics, a negative count, and a non-numeric value fail the step before the request.

Relative `initiatives-path` values are resolved from `GITHUB_WORKSPACE`. An absolute path is used as given.

`base-sha` defaults to `pull_request.base.sha` on `pull_request` and `pull_request_target`, and to `merge_group.base_sha` on `merge_group`. The action reads that value from the event payload. It does not use `GITHUB_SHA`, which on a pull request is the merge commit. Pass `base-sha` when the workflow is not one of those events. The value is lowercased and must be 7 to 40 hex characters. When neither the input nor the event has a base commit, the step fails with `base-sha is required to check initiatives. Pass the pull request base commit, or run on pull_request or merge_group.`

The workflows in [How to run the checks](#how-to-run-the-checks) show the title check, the initiative check, and both in one step.

A file works the same way:

```yaml
      - name: Check initiative standards
        uses: dev-herald/pr-standards@v1
        with:
          api-key: ${{ secrets.DEV_HERALD_API_KEY }}
          initiatives-path: initiatives.yaml
```

### The request

`api-url` is still the standards endpoint or the app origin. The action posts to that URL plus `/initiatives`.

```http
POST https://dev-herald.com/api/v1/github/pr-standards/initiatives
Accept: application/json
Content-Type: application/json
Authorization: Bearer <api-key>

{
  "baseSha": "abc123def4567890abc123def4567890abc123de",
  "initiatives": {
    "emotion-to-panda": { "files": 12, "usages": 96 }
  }
}
```

There is no owner, repository name, or project id. A completed check returns 200 even when `data.passed` is false. The step exits non-zero from that flag, and also when any initiative conclusion is `fail`.

A 200 body in another shape fails with `Dev Herald returned an unexpected initiative check payload.` A non-OK response fails with `errors[0].message` when that field is present. When the body has no message, the step fails with `Dev Herald initiative check failed (<status>).` When the host cannot be reached, the message is `Could not reach Dev Herald initiative check at <url>: <reason>`.

### What the step does with the result

| Conclusion | Step |
| --- | --- |
| `pass` | Logs `<name>: passed.` |
| `skipped` | Logs `<name>: tracked, not enforced.` A `track` policy uses this conclusion. |
| `warn` | Logs a warning and does not fail the step. |
| `fail` | Fails the step. |

A regression annotation names the initiative, then each metric as `<label>: <base> → <head> (<change>)`. Change is the head count minus the base count, with a sign. Labels come from the API. The annotation then says how many metrics moved backward and tells the author to resolve the regressions before merging.

```text
Migrate Emotion to Panda CSS: this pull request introduces a regression.
Affected files: 12 → 13 (+1)
Legacy usages: 96 → 104 (+8)
Regression policy violated: 2 metrics.
Resolve the regressions before merging this pull request.
```

A missing baseline does not invent a delta:

```text
Migrate Emotion to Panda CSS: no snapshot is stored for base commit abc123def4567890abc123def4567890abc123de.
Record initiative measurements for that commit before enforcing this check.
```

The job summary heading is `Dev Herald — Initiative standards`. Each failing or warning initiative gets a Metric / Base / PR / Change table. A summary write error is logged and does not turn a passing check into a failure.

Make the check required in branch protection so a failing step blocks the merge. Run the health action on the target branch so the base commit has a snapshot before the pull request is judged.

## How a release is published

**Release** (`.github/workflows/release.yml`) is the only workflow in this repository. It runs when someone dispatches it by hand.

In the Actions tab, open **Release** and choose **Run workflow**. The input `version_bump` is `patch` (the default), `minor`, or `major`. Run it from `main` unless you intend to tag another branch. The job checks out the branch you select and pushes the dist commit, when the bundle changed, and the version commit back to that branch.

The workflow has `contents: write` and uses `secrets.GITHUB_TOKEN` for the checkout, the push, and `gh`.

The job does this, in order:

1. Check out the selected branch with full history (`actions/checkout@v4`, `fetch-depth: 0`).
2. Set up pnpm and Node 20.
3. `pnpm install --frozen-lockfile`.
4. `pnpm run package`, which compiles the TypeScript and then bundles `src/main.ts` with ncc into `dist/`.
5. Stage `dist/`. When that diff is non-empty, commit it as `chore: update dist for release`, as `github-actions[bot]`, and push. This runs before the version bump.
6. `pnpm version <patch|minor|major> --no-git-tag-version`, which updates the `version` in `package.json`. The git commit and the tags are created in the following steps.
7. Commit `package.json` and `pnpm-lock.yaml` as `chore: bump version to v<version>`, as `github-actions[bot]`, and push that commit.
8. Create an annotated tag `v<version>` with the message `Release v<version>`.
9. Force-update the annotated tag `v<major>` with the message `Update v<major> to v<version>`. The major is the number before the first dot, so `1.2.3` moves `v1`.
10. Push `v<version>`, then force-push `v<major>`.
11. Open a GitHub Release for `v<version>` titled `v<version>`, with notes generated from the commits.

`package.json` on `main` is `1.0.0` until the first dispatch. From that version, `patch` publishes `v1.0.1` and points `v1` at it, `minor` publishes `v1.1.0` and points `v1` at it, and `major` publishes `v2.0.0` and points `v2` at it.

Callers keep using `dev-herald/pr-standards@v1`. That tag moves on every release whose version starts with `1`. A release `v1.2.3` stays on that exact commit. `v1` moves to it.

`dist/` is tracked. The package step writes the bundle on the runner, including `dist/index.js`, which is the file `action.yml` tells GitHub to run on Node 20. When the bundle changed, that commit is pushed before the version bump. The version commit adds `package.json` and `pnpm-lock.yaml`. The tags point at that commit, so the published ref contains the bundle.
