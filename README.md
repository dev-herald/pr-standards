# pr-standards

GitHub Action that checks a pull request title and description against the standards saved for a Dev Herald project.

The action sends the project API token to `GET https://dev-herald.com/api/v1/github/pr-standards` and checks the title and description you pass in. The token selects the project. The request does not include an owner or a repository.

## Use it from another repository

Save the project API token as a secret named `DEV_HERALD_API_KEY`, then call the action on `pull_request` and pass the title, description, and token:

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
