# Reatom agent skills

## Repository layout

**Edit only `skills/`.** Every other skills path and several external readmes are symlinks to files here.

```mermaid
flowchart TD
  subgraph canonical ["skills/ — edit here"]
    R["reatom/REFERENCE.md"]
    RJ["reatom-jsx/REFERENCE.md"]
    SkillsTree["SKILL.md files + skills/README.md"]
  end

  subgraph agentDirs ["Agent discovery — directory symlinks"]
    Cursor[".cursor/skills → ../skills"]
    Agents[".agents/skills → ../skills"]
    Claude[".claude/skills → ../skills"]
  end

  subgraph external ["External readmes — file symlinks"]
    Root["summary.md"]
    Docs["docs/src/content/docs/summary.md"]
    Core["packages/core/README.md"]
    JSX["packages/jsx/README.md"]
  end

  SkillsTree --> Cursor
  SkillsTree --> Agents
  SkillsTree --> Claude
  R --> Root
  R --> Docs
  R --> Core
  RJ --> JSX
```

| Path              | Role                                        |
| ----------------- | ------------------------------------------- |
| `skills/`         | Canonical skill files — **only edit here**  |
| `.cursor/skills/` | Symlink → `skills/` (Cursor discovery)      |
| `.agents/skills/` | Symlink → `skills/` (Codex discovery)       |
| `.claude/skills/` | Symlink → `skills/` (Claude Code discovery) |

| Symlink                            | Points to                        |
| ---------------------------------- | -------------------------------- |
| `summary.md`                       | `skills/reatom/REFERENCE.md`     |
| `docs/src/content/docs/summary.md` | `skills/reatom/REFERENCE.md`     |
| `packages/core/README.md`          | `skills/reatom/REFERENCE.md`     |
| `packages/jsx/README.md`           | `skills/reatom-jsx/REFERENCE.md` |

**Do not diff, merge, or sync symlink targets.** Paths like `summary.md` and `packages/core/README.md` are the same content as `skills/reatom/REFERENCE.md`. Comparing them wastes time and tokens.

---

Agent skills for [Reatom v1001](https://v1001.reatom.dev). Install with the [skills CLI](https://skills.sh/):

```bash
# All skills
npx skills add reatom/reatom

# Individual skills
npx skills add reatom/reatom --skill reatom
npx skills add reatom/reatom --skill reatom-async
npx skills add reatom/reatom --skill reatom-jsx
npx skills add reatom/reatom --skill reatom-review
npx skills add reatom/reatom --skill reatom-api-design
npx skills add reatom/reatom --skill reatom-rpc
npx skills add reatom/reatom --skill kahraman
npx skills add reatom/reatom --skill kahraman-reatom
```

| Skill                                             | Bundled reference                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| [`reatom`](reatom/SKILL.md)                       | `REFERENCE.md` — compact v1001 API reference                        |
| [`reatom-async`](reatom-async/SKILL.md)           | `REFERENCE.md` — async flows, cancellation, sampling, and Suspense  |
| [`reatom-jsx`](reatom-jsx/SKILL.md)               | `REFERENCE.md` — `@reatom/jsx` package docs                         |
| [`reatom-review`](reatom-review/SKILL.md)         | review checklist (loads `reatom` skill for API reference)           |
| [`reatom-api-design`](reatom-api-design/SKILL.md) | API discovery, counterexamples and engineering with the Zen rubric  |
| [`reatom-rpc`](reatom-rpc/SKILL.md)               | Guarded RPC adapters and the proposed isomorphic action model       |
| [`team`](team/SKILL.md)                           | product-owner workflow that runs a task through a team of subagents |

## Executable specifications

The workspace root and test packages use the same `kahraman` dev dependency
through the [pnpm catalog](../pnpm-workspace.yaml). Declare `"kahraman": "catalog:"`
in a new consumer and keep its Storybook peer compatible.

Use [kahraman](kahraman/SKILL.md) to write executable specifications in one
product vocabulary across Storybook, module and unit tests. The separately maintained
[upstream skill](kahraman-storybook-testing/SKILL.md) covers Kahraman mechanics
and optional Storybook integrations.

Add [kahraman-reatom](kahraman-reatom/SKILL.md) for Reatom projects. It covers
the split between stories, models and API tests, plus isolation and review.
Both skills include review checks so authors and reviewers use the same rules.
Use [reatom-review](reatom-review/SKILL.md) for a wider code review.

Full docs: [v1001.reatom.dev](https://v1001.reatom.dev)
