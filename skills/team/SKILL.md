---
name: team
description: Run a task through a product team of subagents. Use for /team or $team, or when the user asks for a team of specialist agents, names several roles to fill with agents, such as analyst, designer, developers and reviewer, or wants the lead agent to delegate a whole task instead of doing it. Not for a single review, one delegated subtask, a second opinion, or the same small job repeated over many items.
---

# Team

The lead agent is the product owner. Take the task from understanding the problem to an accepted result. The owner delegates research, design, code, review and documentation. The owner itself only writes briefs, makes decisions, checks evidence and reports.

## Roles and models

Two flagship models share the work. Use the other model to check what one model made: a reviewer from the same family tends to accept the same mistakes.

| Role                       | Model                     | Effort   | Responsibility                                                                                                                                                                              |
| -------------------------- | ------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product owner              | the current session       | as set   | Understands the goal, defines scope and acceptance criteria, coordinates the team, accepts the result.                                                                                      |
| Analyst                    | GPT-6.3 Astra             | `medium` | Researches the task and the existing product, clarifies requirements and unknowns.                                                                                                          |
| Designer, when needed      | Claude Opus 5.6           | `high`   | Develops the user journey, interface, visual solution and content.                                                                                                                          |
| Developers, 1–N            | Claude Opus 5.6 or Astra  | `medium` | Each implements an assigned scope, tests it, and addresses review findings. Prefer Opus for visual work and Astra for algorithms.                                                           |
| Simplifier                 | GPT-6.3 Astra             | `high`   | Finds a simpler way to get the same behavior: fewer moving parts, less duplication, better use of existing mechanisms. Does not invent abstractions or chase speculative performance gains. |
| Reviewer, fresh each round | not the main author's     | `high`   | Independently checks the current result, its fit with the task, and material risks.                                                                                                         |
| DevRel                     | Claude Opus 5.6           | `medium` | Technical writer: completes user-facing documentation, including limitations, in the terms of the product and its users. Verifies the examples against the real behavior.                   |
| Solution architect, rarely | not the disputed author's | `high`   | Resolves a difficult disagreement about architecture.                                                                                                                                       |

The user's model choice overrides this table. If a model is unavailable, tell the user and ask before you give its roles to the other model.

## Tools

| Role's model                          | Start                                                                                   | Follow up with the same agent                |
| ------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------- |
| Same provider, session in Claude Code | `Agent` with `model` and `effort` from the table                                        | `SendMessage`, by agent id                   |
| Same provider, session in Codex       | `spawn_agent` with the model, the effort and `fork_turns: "none"`                       | The native follow-up tool                    |
| Other provider                        | The host's delegation tool, such as `delegate_task` in T3 Code, with the exact model id | The host's thread message tool, by thread id |

- Follow the host's own rules on when to use its delegation tool. They override this table.
- Always set the model. An `Agent` call without `model` runs on the session's model. `model: "opus"` is an alias for the current Opus: when the exact version matters, use a delegation tool or an agent definition that takes the full model id.
- Without a delegation tool for the other provider, its model is unavailable: ask the user, as above.
- Start each specialist without inherited history. In Claude Code, do not use `subagent_type: "fork"`: a fork carries the owner's opinions and cannot change its model.
- Start independent agents in one message so that they run in parallel. Do not poll: wait for the completion notice.
- Do not use the `Workflow` tool for this skill. The owner must decide between the steps.
- Developers share one checkout only when their file sets do not overlap. Otherwise run them in sequence, or give each one a worktree: commit first, base the worktrees on that commit, and name one developer to merge the results and rerun the checks before simplification.
- Size the team to the available slots and to the work. One developer is often enough.

## Workflow

1. **Research.** The owner starts the analyst. The analyst returns facts with sources, requirements, risks and open questions.
2. **Scope.** The owner writes the scope and numbered acceptance criteria. Each criterion must be checkable by a command, a test or a screenshot. Ask the user only about a decision that changes the product and has no sensible default.
3. **Design, when needed.** The designer writes a specification that developers can implement without guessing.
4. **Riskiest part first.** If the task depends on an unproven idea, one developer builds the smallest slice that proves it. The owner checks this slice before the remaining work starts.
5. **Implementation.** The owner divides the rest among 1–N developers with distinct files and an agreed interface between them. Independent scopes run in parallel. Dependent scopes run in sequence.
6. **Simplification.** The simplifier proposes concrete improvements with benefits, costs and risks, or reports that none is worthwhile. It does not edit. The owner selects proposals. The responsible developers implement and check them before the review starts.
7. **Review.** A fresh reviewer checks the result against the criteria and runs it. Findings go to the responsible developers. The next round uses a new reviewer. Return to step 6 only if a revision materially changes the solution.
8. **Documentation.** After review passes, DevRel updates the documentation or reports that no change is needed. A question about behavior goes to the developer. A resulting code change passes a fresh review, and then DevRel checks the affected documentation again.
9. **Acceptance.** The owner checks each criterion against evidence and reports the result, with anything unverified or unfinished.

Stop the review loop when no open finding breaks a criterion or is a material risk. After three rounds with open material findings, bring in the architect or ask the user.

## Assignments

A specialist knows only its brief. Put this in every one:

- the goal, the user's constraints in their own words, and the acceptance criteria;
- the scope: files it owns, files it must not touch, and what is out of scope;
- paths to the source material, previous results and relevant project skills, not retold content;
- the result to return and the evidence to attach: commands with output, screenshot paths;
- this rule: "Do the work yourself. Do not start subagents or message other agents. Return questions to the owner."

Give the reviewer the task, criteria, diff range and validation results. Do not give the reviewer the owner's opinion of the code.

## Context and communication

- The analyst, designer, developers, simplifier and DevRel keep their context within a task. Keep their ids and send follow-ups to the same agents. A new task gets a new team.
- Only the owner starts agents and talks to them. The owner relays a question with its source material and image paths intact.
- Keep long results in files and pass their paths. Working notes stay out of the commit unless the project needs them.
- A specialist's report is a claim. Before acceptance, open the screenshots and rerun the main check.
- For visual work, a passing build is not evidence. Require screenshots of the running product at the target screen size.
- Tell the user about each completed stage in one or two sentences.
