# Calling the PR standards action

This guide is for a workflow in another repository. Pass the pull request title and description as inputs. The action loads the rules saved for the Dev Herald project selected by the API token, checks those two strings, and fails the step when they break the rules. That step result is what GitHub shows on the pull request.

Save the project API token as a secret named `DEV_HERALD_API_KEY`. Pin `dev-herald/pr-standards@v1`.

## Inputs

| Input | Required | Default | What to pass |
| --- | --- | --- | --- |
| `api-key` | yes | | The project API token. The token selects the project. |
| `title` | yes | | The pull request title. |
| `body` | no | empty string | The pull request description. |
| `api-url` | no | `https://dev-herald.com/api/v1/github/pr-standards` | The standards endpoint, or the Dev Herald origin. |

`api-key` and `title` fail the step when they are omitted. The action masks `api-key` in the log.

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
      "allowBreakingChanges": true
    },
    "description": {
      "heading": "Summary",
      "level": 2,
      "requiredForTypes": ["feat", "fix"]
    }
  }
}
```

`scopeRequirement` is `off`, `optional`, or `required`. `description.level` is `2`. `allowBreakingChanges` is a boolean. `types`, `scopes`, and `requiredForTypes` are arrays of strings. `heading` is a non-empty string. A 200 response in any other shape fails the step with `Dev Herald returned an unexpected PR standards payload.`

The examples below use this sample. A project with different types, scopes, or a different heading fails and passes different titles.

## Example pull request workflow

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

`opened` covers a new pull request. `edited` runs again when the pull request is edited, which includes a title or description change. `reopened` covers a pull request that was closed and opened again. `synchronize` runs again when new commits are pushed. The title and description come from the event, so the job has no checkout step.

An empty description arrives as an empty `body`. That passes when the title type does not require a description section.

GitHub provides `secrets.DEV_HERALD_API_KEY` to this workflow for pull requests opened in the same repository.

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

A passing step logs `Pull request title and description match project standards.` The action sets no outputs. Any failure message below is the step error.

## What the title check requires

The title shape is:

```text
<type>(<scope>)!: <subject>
```

Whether the title includes a scope or a `!` depends on the saved rules below.

The type is the longest configured type that matches the start of the title, compared without regard to case. The next character has to be `(`, `!`, or `:`. With types `fix` and `fixup`, the title `fixup: tidy tests` is a `fixup`. A title that starts with none of the configured types fails with:

```text
Pull request title must use <type>(<scope>)!: <subject>. Allowed types: feat, fix, chore.
```

The list is the project's `types`, comma-separated. An empty list is the word `none`.

### Scope

| `scopeRequirement` | Parentheses | What passes |
| --- | --- | --- |
| `off` | absent | `chore: tidy workflow` |
| `optional` | optional | `feat: add standards` and `feat(api): add standards` |
| `required` | required | `feat(api): add standards` |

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

The colon comes next. If it is missing, the step fails with `Pull request title must use <type>(<scope>)!: <subject>.`

After the colon there is at least one space or tab, then a subject that still has text once its surrounding whitespace is removed. `feat: add standards` passes. `feat:add standards` and `feat:` fail with:

```text
Pull request title must include a space and a non-empty subject after the colon.
```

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

## How a release is published

**Release** (`.github/workflows/release.yml`) is the only workflow in this repository. It runs when someone dispatches it by hand.

In the Actions tab, open **Release** and choose **Run workflow**. The input `version_bump` is `patch` (the default), `minor`, or `major`. Run it from `main` unless you intend to tag another branch. The job checks out the branch you select and pushes the version commit back to that branch.

The workflow has `contents: write` and uses `secrets.GITHUB_TOKEN` for the checkout, the push, and `gh`.

The job does this, in order:

1. Check out the selected branch with full history (`actions/checkout@v4`, `fetch-depth: 0`).
2. Set up pnpm and Node 20.
3. `pnpm install --frozen-lockfile`.
4. `pnpm run package`, which compiles the TypeScript and then bundles `src/main.ts` with ncc into `dist/`.
5. `pnpm version <patch|minor|major> --no-git-tag-version`, which updates the `version` in `package.json`. The git commit and the tags are created in the following steps.
6. Commit `package.json` and `pnpm-lock.yaml` as `chore: bump version to v<version>`, as `github-actions[bot]`, and push that commit.
7. Create an annotated tag `v<version>` with the message `Release v<version>`.
8. Force-update the annotated tag `v<major>` with the message `Update v<major> to v<version>`. The major is the number before the first dot, so `1.2.3` moves `v1`.
9. Push `v<version>`, then force-push `v<major>`.
10. Open a GitHub Release for `v<version>` titled `v<version>`, with notes generated from the commits.

`package.json` on `main` is `1.0.0` until the first dispatch. From that version, `patch` publishes `v1.0.1` and points `v1` at it, `minor` publishes `v1.1.0` and points `v1` at it, and `major` publishes `v2.0.0` and points `v2` at it.

Callers keep using `dev-herald/pr-standards@v1`. That tag moves on every release whose version starts with `1`. A release `v1.2.3` stays on that exact commit. `v1` moves to it.

`dist/` is listed in `.gitignore`. The package step writes the bundle on the runner, including `dist/index.js`, which is the file `action.yml` tells GitHub to run on Node 20. The version commit adds `package.json` and `pnpm-lock.yaml`. The tags point at that commit. The published ref contains the source and the manifest, and leaves the bundle out.
