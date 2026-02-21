# metaloop

`metaloop` is a CLI for iterative model-to-model review/improve loops.
It supports three SDK-based providers:

- Claude Agent SDK (`@anthropic-ai/claude-agent-sdk`)
- Codex SDK (`@openai/codex-sdk`)
- OpenCode SDK (`@opencode-ai/sdk`)

## Install

```bash
npm install -g metaloop
```

## Quick start

```bash
metaloop init
metaloop run
```

## CLI help / config path

```bash
# top-level help
metaloop --help

# command help
metaloop run --help
metaloop init --help

# run with custom config path
metaloop run -c ./path/to/config.yaml

# run with template override (without editing config)
metaloop run -t ./path/to/review-template.yaml
```

`metaloop init` creates:

- `.metaloop/config.yaml`
- `.metaloop/templates/review-template.yaml`
- `.metaloop/docs/review-template-guide.md`

## Config example

```yaml
projectRoot: .
reviewTemplatePath: ./.metaloop/templates/review-template.yaml

reviewer:
  provider: codex
  model: gpt-5.3-codex
  options:
    sandboxMode: read-only
    approvalPolicy: never

improver:
  provider: claude
  model: claude-sonnet-4-6
  options:
    permissionMode: bypassPermissions
    allowDangerouslySkipPermissions: true

passScore: 4
maxIterations: 3
runOutputDir: ./.metaloop/runs
stopOnNoDiff: true
```

## Review template

Two formats are supported:

1. `criteria` (recommended generic format)
2. legacy `pages.*.checks` matrix format (compatible with your UX checklist style)

See `docs/review-template-guide.md`.

## Output artifacts

Each run writes artifacts to `runOutputDir/<timestamp>/`:

- review/improve prompts
- raw model responses
- parsed JSON outputs
- `summary.json`

## Notes

- For OpenCode provider, set model as `provider/model` (e.g. `openai/gpt-5`) or provide `options.providerID`.
- API keys/auth depend on each SDK/provider runtime configuration.
- Claude provider defaults to:
  - `permissionMode: bypassPermissions`
  - `allowDangerouslySkipPermissions: true`
  You can override both in `reviewer.options` / `improver.options`.
