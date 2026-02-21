# Metaloop Review Template Guide

## 1. Recommended format (generic)
Use `criteria` list.

```yaml
meta:
  name: My Product UX Review
  version: "1.0"
scale:
  min: 0
  max: 5
criteria:
  - id: hierarchy
    title: Information Hierarchy
    weight: 1
    description: |
      What good looks like for this criterion.
```

## 2. Score design
- Score range is usually `0..5`.
- `passScore` in config is the target weighted average.
- Keep `weight` > 1 only for truly critical dimensions.

## 3. Criteria writing tips
- Prefer one concern per criterion.
- Use concrete and observable wording.
- Keep IDs stable so history and logs stay comparable.

## 4. Legacy checklist compatibility
Metaloop can read checklist style templates with `pages.*.checks` (like your UX checklist sample).
Each `page.check` is flattened into one criterion ID: `<pageId>.<checkId>`.
Use `templatePageIds` in config if you only want a subset of pages.

## 5. OpenCode model notation
For `opencode`, set model as `provider/model` (example: `openai/gpt-5`) or set
`options.providerID` and keep model as model ID only.
