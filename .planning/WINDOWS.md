---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 1
total_count: 1
last_updated: 2027-01-01T20:54:50.788Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 1 | deviation | .planning/phases/01-site-dannye-i-karkas-uslug/01-07-SUMMARY.md |  | Rule 3: lint-tokens в чистом worktree требует копирования существующих node_modules + build/tokens.css (без установок) | fixed | обход в скилле ssq-add-service-content (гейт 1): cp design-os/node_modules + build/{tokens,theme}.css | 2026-12-21T20:34:34.877Z | 2027-01-01T20:54:50.788Z |

````json
[
  {
    "id": 1,
    "kind": "deviation",
    "phase": "1",
    "file": ".planning/phases/01-site-dannye-i-karkas-uslug/01-07-SUMMARY.md",
    "line": null,
    "description": "Rule 3: lint-tokens в чистом worktree требует копирования существующих node_modules + build/tokens.css (без установок)",
    "status": "fixed",
    "reason": "обход описан в скилле ssq-add-service-content (гейт 1): копирование design-os/node_modules и build/{tokens,theme}.css в чистый worktree вместо установки зависимостей",
    "recorded_at": "2026-12-21T20:34:34.877Z",
    "resolved_at": "2027-01-01T20:54:50.788Z",
    "milestone": "v1.0"
  }
]
````
