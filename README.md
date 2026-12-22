# Dev Herald GitHub Action

Enforce pull request title, description, and initiative standards via [Dev Herald](https://dev-herald.com). The action loads the rules saved for your project and fails CI when a pull request does not match. Initiative counts are compared with the snapshot stored for the pull request's base commit.

[Docs](https://dev-herald.com/docs)

[Release Notes](https://dev-herald.com/docs/release-notes)

---

## Why You'll ❤️ This

- Project-scoped rules — the API key selects the Dev Herald project; no owner or repository in the request
- Conventional titles — `<type>(<scope>)!: <subject>`, and `<type>/<subject>` when `titleDelimiter` is `slash` or `both`, with your types, scopes, scope requirement, breaking-change flag, and title delimiter
- Required description sections — when a title type is listed in `requiredForTypes`, the body needs a non-empty matching heading
- Initiative regression gates — fail the check when a block initiative moves backward against the base commit, or when that commit has no snapshot
- Independent checks — pass a title, initiative counts, or both. An initiatives-only step does not need saved title standards
- Fast CI feedback — fail the check as soon as the title, description, or initiative counts drift from the saved standards

## Simple Example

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

## Initiative example

Record the base snapshot with the [health action](https://github.com/dev-herald/health) on pushes to the target branch. This action does not store a snapshot. On the pull request, pass the same counts. The step fails when a block initiative moves backward, or when the base commit has no snapshot.

`base-sha` defaults to the pull request base commit. Omit `title` when this step only checks initiatives.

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

## Both in one step

Pass `title`, `body`, and `initiatives` together. A failing title does not skip the initiative check. The step fails if either one fails.

```yaml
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

## Points of Reference

- 🏠 [Home](https://dev-herald.com)
- 📚 [Full docs](https://dev-herald.com/docs)
- 📄 [Release notes](https://dev-herald.com/docs/release-notes)
- 💬 [PR Comments action](https://github.com/dev-herald/comment)
- 📈 [Health action](https://github.com/dev-herald/health)

---

## License

MIT
