# Dev Herald GitHub Action

Enforce pull request title and description standards via [Dev Herald](https://dev-herald.com) — load the rules saved for your project and fail CI when a PR does not match.

[Docs](https://dev-herald.com/docs)

[Release Notes](https://dev-herald.com/docs/release-notes)

---

## Why You'll ❤️ This

- Project-scoped rules — the API key selects the Dev Herald project; no owner or repository in the request
- Conventional titles — `<type>(<scope>)!: <subject>` with your types, scopes, scope requirement, and breaking-change flag
- Required description sections — when a title type is listed in `requiredForTypes`, the body needs a non-empty matching heading
- Fast CI feedback — fail the check as soon as the title or description drifts from the saved standards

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

## Points of Reference

- 🏠 [Home](https://dev-herald.com)
- 📚 [Full docs](https://dev-herald.com/docs)
- 📄 [Release notes](https://dev-herald.com/docs/release-notes)
- 💬 [PR Comments action](https://github.com/dev-herald/comment)

---

## License

MIT
