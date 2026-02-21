export const DEFAULT_CONFIG_YAML = `# metaloop config
# projectRoot: target repository root for agents
projectRoot: .

# Review template YAML
reviewTemplatePath: ./.metaloop/templates/review-template.yaml

# Optional: only evaluate specific pages when using legacy checklist templates
# templatePageIds: ["s01_top", "s02_onboarding"]

author: null

reviewer:
  provider: codex # codex | claude | opencode
  model: gpt-5-codex
  options:
    sandboxMode: read-only
    approvalPolicy: never
    skipGitRepoCheck: true

improver:
  provider: claude # codex | claude | opencode
  model: claude-sonnet-4-6
  options:
    permissionMode: bypassPermissions
    allowDangerouslySkipPermissions: true
    maxTurns: 20

# score threshold to stop the loop (0-5)
passScore: 4

# max review/improve iterations
maxIterations: 3

# output directory for logs and artifacts
runOutputDir: ./.metaloop/runs

# stop if an improve step produced no git diff change
stopOnNoDiff: true

# Optional additional instruction appended to reviewer prompt
# reviewerInstruction: "Prioritize WCAG 2.2 AA concerns"

# Optional additional instruction appended to improver prompt
# improverInstruction: "Do not introduce new dependencies"
`;

export const DEFAULT_TEMPLATE_YAML = `meta:
  name: Generic UX + Code Review
  version: "1.0"
scale:
  min: 0
  max: 5
criteria:
  - id: hierarchy
    title: Information Hierarchy
    weight: 1
    description: |
      Priorities are visually clear. Primary information and actions are easy to identify.

  - id: cta_clarity
    title: CTA Clarity
    weight: 1
    description: |
      Primary action is unambiguous and not competing with too many secondary actions.

  - id: error_feedback
    title: Error Feedback
    weight: 1
    description: |
      Error states provide immediate, actionable guidance and recovery paths.

  - id: accessibility
    title: Accessibility
    weight: 1
    description: |
      Keyboard navigation, semantic structure, and color contrast are addressed.

  - id: responsive
    title: Responsive Behavior
    weight: 1
    description: |
      Layout is stable and usable on both mobile and desktop.

  - id: code_quality
    title: Code Quality
    weight: 1
    description: |
      Implementation is maintainable, avoids regressions, and includes necessary validation.
`;

export const TEMPLATE_GUIDE_MD = `# Metaloop Review Template Guide

## 1. Recommended format (generic)
Use \`criteria\` list.

\`\`\`yaml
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
\`\`\`

## 2. Score design
- Score range is usually \`0..5\`.
- \`passScore\` in config is the target weighted average.
- Keep \`weight\` > 1 only for truly critical dimensions.

## 3. Criteria writing tips
- Prefer one concern per criterion.
- Use concrete and observable wording.
- Keep IDs stable so history and logs stay comparable.

## 4. Legacy checklist compatibility
Metaloop can also read checklist style templates with \`pages.*.checks\` (like your UX checklist sample). It flattens each \`page.check\` into one criterion ID:\n\`<pageId>.<checkId>\`.

## 5. OpenCode model notation
For \`opencode\`, set model as \`provider/model\` (example: \`openai/gpt-5\`) or set \`options.providerID\` and model only.
`;
