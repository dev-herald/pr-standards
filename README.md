# Dev Herald GitHub Action

Enforce pull request title and description standards via [Dev Herald](https://dev-herald.com) — load the rules saved for your project and fail CI when a PR does not match.

[Docs](https://dev-herald.com/docs)

---

## Why You'll ❤️ This

- Project-scoped rules — the API key selects the Dev Herald project; no owner or repository in the request
- Conventional titles — `<type>(<scope>)!: <subject>` with your types, scopes, scope requirement, and breaking-change flag
- Required description sections — when a title type is listed in `requiredForTypes`, the body needs a non-empty matching heading
- Fast CI feedback — fail the check as soon as the title or description drifts from the saved standards

## Simple Example

Save the project API token as `DEV_HERALD_API_KEY`, then call the action on `pull_request`:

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

`api-key` is the project API token. `title` is the pull request title. `body` is the pull request description. `api-url` is optional and defaults to `https://dev-herald.com/api/v1/github/pr-standards`. You can instead pass the Dev Herald origin, such as `https://dev-herald.com` or `http://localhost:3000`, and the action requests `/api/v1/github/pr-standards` on that host.

The action fails when the title or description does not match the saved rules, and when Dev Herald responds with `404` and `PR_STANDARDS_NOT_CONFIGURED`.

## What it checks

The title must match `<type>(<scope>)!: <subject>` using the project's types, scopes, scope requirement, and breaking-change flag. The subject after the colon has to be non-empty. Parentheses are omitted when scope is off, optional when scope is optional, and required when scope is required.

When the title type is listed in `requiredForTypes`, the description must include a non-empty level-2 section whose heading matches the configured heading. HTML comments do not count as content. Text inside a fenced code block does not count as a heading.

Pin `@v1`.

## Points of Reference

- 🏠 [Home](https://dev-herald.com)
- 📚 [Full docs](https://dev-herald.com/docs)
- 💬 [PR Comments action](https://github.com/dev-herald/comment)

---

## License

MIT
