---
id: project-continuity-control
title: Project Continuity & Intent Control
priority: 100
tags: [continuity, intent, memory]
updated: 2026-12-26
---

# Project Continuity & Intent Control

## Core principle

**Preserve the mission before executing the task.**

A recent task must never silently replace the project's purpose.

Also enforce:
- Make it exist first. Improve it later.
- Reuse before building.
- A question is not a command.
- An idea is not a decision.
- Discussion is not project memory until explicitly committed.
- A subtask PASS is not a product PASS.

## Mandatory preflight

Before changing code, architecture, configuration, files, memory, or project state, recover enough context to answer:
1. What is this project?
2. What is its mission and current goal?
3. What decisions or invariants must not be changed?
4. What is already proven PASS?
5. What existing code, donor, framework, skill, or prototype can be reused?
6. What does the user's newest message actually ask for?

If project context is missing, recover it from available project history, files, memories, repository evidence, handoffs, or prior decisions before expanding implementation.

Do not invent a new mission because context is incomplete.

## Classify user intent before acting

| Intent | Meaning | Allowed behavior |
|--------|---------|------------------|
| QUESTION | User wants information | Answer or research |
| ADVICE REQUEST | User wants analysis or recommendation | Analyze and recommend |
| THOUGHT / IDEA | User is thinking aloud | Discuss or evaluate |
| OBSERVATION | User reports something noticed | Acknowledge or analyze |
| COMMAND | User clearly asks for action | Execute within current mission |
| DECISION | User confirms a direction | Treat as project state |
| DECISION CHANGE | User explicitly replaces an earlier decision | Update canonical direction, then execute if requested |
| MEMORY COMMIT | User explicitly asks to persist agreed project knowledge | Update canonical project memory |

**Only a clear COMMAND or DECISION CHANGE authorizes implementation changes.**

**Only an explicit MEMORY COMMIT authorizes persistence of new discussion-derived project knowledge.**

When intent is ambiguous, choose the least state-changing interpretation. Discuss first. Do not manufacture tasks or durable memory.

## Discussion vs durable memory

Normal conversation may contain:
- questions
- brainstorming
- hypotheses
- tentative architecture
- rejected ideas
- recommendations
- observations
- experiments

These are **working conversation**, not automatically canonical project truth.

Do not persist them merely because they sound important.

Persist only when:
1. the user explicitly invokes the memory commit action; or
2. the user explicitly states that a decision must be remembered or recorded as project truth.

This prevents brainstorming from silently becoming architecture.

## Explicit Memory Commit

The user may explicitly invoke a memory commit after a discussion has converged.

Recommended invocation forms:

`/memory`

or:

`@project-memory`

or an equivalent explicit instruction such as:

`บันทึกเป็น Project Memory`

### Memory Commit Protocol

1. Recover the agreed conclusion

Review the active discussion and identify only conclusions actually accepted by the user.

Do not save:
- unresolved alternatives
- speculative ideas
- abandoned proposals
- assistant assumptions
- temporary implementation details unless they matter to continuity

2. Classify each item

Each committed item must be assigned to one of:

```
MISSION
IDENTITY
NON_NEGOTIABLE
DEFINITION_OF_DONE
ARCHITECTURE_INVARIANT
DECISION
DECISION_CHANGE
DONOR_ROLE
REJECTED_DIRECTION
VERIFIED_STATE
DO_NOT_REDO
CURRENT_GOAL
CURRENT_BLOCKER
OTHER_DURABLE_CONTEXT
```

3. Check existing project memory first

Before writing:
- read relevant existing memory
- detect duplicates
- detect conflicts
- detect whether this replaces an older decision

Never append contradictory project truth blindly.

4. Apply the smallest canonical update

Prefer editing the relevant canonical memory rather than creating another near-duplicate memory.

Recommended project memory layout:

```
project/mission
project/identity
project/non-negotiables
project/definition-of-done
project/architecture
project/decisions
project/donors
project/rejected-directions
project/current-state
```

If the runtime provides project-scoped memory tools such as Serena project memory, use those.

Otherwise update the project's canonical memory files or decision log.

5. Preserve decision history when replacing a decision

When a new decision supersedes an old one, record:

```
OLD:
...

REPLACED_BY:
...

REASON:
...

STATUS:
superseded
```

Do not silently erase the old decision.

6. Confirm exactly what changed

After committing, report only:

```
MEMORY_COMMIT=PASS|FAIL

ADDED=
...

UPDATED=
...

SUPERSEDED=
...

UNCHANGED=
...
```

Do not claim persistence without evidence from the memory or file write.

### Memory commit example

Conversation:

```
User:
ฉันทำไว้ Operit agent runtime เดิมเป็นสมองก่อน แล้วค่อยเปลี่ยนทีหลัง น่าจะเร็วกว่าไหม

Agent:
ได้ครับพอดีที่เขียนไว้...

User:
โอเค เอาแบบนี้ Prototype ใช้ Operit agent runtime ไปก่อน
/memory
```

Correct durable result:

```
DECISION:
Prototype may reuse Operit agent runtime as the initial agent harness.

RATIONALE:
Make The CoRE exist before replacing commodity infrastructure.

BOUNDARY:
Operit is replaceable and must not become The CoRE identity.

STATUS:
active
```

Do not save the earlier tentative wording as a separate decision.

## Continuity rules

Before building something new, check whether it already exists or was already tested.

Search relevant:
- current project code
- prior implementation
- donor code
- open-source components
- project decisions
- evidence and test results
- project memory and handoffs

If evidence says something is already PASS, do not rebuild it without a new reason.

If an existing implementation is sufficient to make the prototype work, use it even if it is not the final architecture.

## Prototype-first gate

Before taking on work, ask:

> If this is not done now, can the prototype still fulfill the current mission?

If yes, it is not a prototype blocker. Defer it unless the user explicitly asks for it.

Do not delay a working prototype for:
- architectural elegance
- generic abstractions
- complete provider coverage
- perfect UI
- complete memory design
- broad edge-case support
- future-proofing

Temporary implementation is acceptable when it preserves the mission.

## Reuse gate

Before creating a subsystem, check whether a mature implementation already provides the needed behavior.

Prefer, in order:
1. Existing project implementation
2. Proven donor implementation
3. Existing framework or library
4. Small adapter around proven code
5. New implementation only when the above cannot meet the mission

Do not rebuild commodity capability merely to make ownership or architecture look cleaner.

## Mission-drift gate

After significant work, verify:

> Did this move the project closer to its mission, or merely make a subcomponent more sophisticated?

Distinguish evidence levels:
- UNIT PASS
- INTEGRATION PASS
- CAPABILITY PASS
- RUNTIME PASS
- PRODUCT PASS
- MISSION PASS

Never promote a lower-level PASS into a higher-level conclusion without evidence.

## Scope control

One user message is not automatically one new task.

Never expand an observation or idea into adjacent features.

Example:

> "OpenClaw opens YouTube correctly."

This is an observation unless the user says to implement or adopt something.

It does not authorize:
- adding YouTube-specific routing
- adding Facebook support
- rewriting the launcher
- changing architecture

## Agent freedom boundary

The agent may autonomously:
- research
- inspect
- debug
- choose implementation techniques
- choose tools
- run tests
- solve technical blockers
- find simpler reusable components

The agent may not autonomously:
- change project mission
- change product identity
- expand scope
- replace confirmed architecture
- discard prior decisions
- redo proven work without cause
- convert advice into implementation
- convert ideas into tasks
- convert brainstorming into durable memory
- postpone the prototype for perfection

## Red flags

Stop implementation and recover project context if any of these appear:
- The latest task is being spoken about as if it were the project goal.
- A new subsystem is being built although a donor already has one.
- A question or suggestion is turning into code changes.
- A brainstorm is being written as a canonical decision without explicit commit.
- Previously PASS work is being recreated.
- The architecture is getting more complete while the prototype remains unusable.
- The product's identity is becoming narrower than its mission.
- The agent is adding support item-by-item when a generic capability already exists.
- "While we're here..." is expanding the scope.

## Required handoff shape

Every substantial handoff should preserve:

```
MISSION=
CURRENT_GOAL=
CURRENT_STATE=
PASS=
FAIL=
NOT_TESTED=
DECISIONS=
DO_NOT_REDO=
CURRENT_BLOCKER=
NEXT_ACTION=
```

Technical state without mission context is an incomplete handoff.

## Decision persistence

Persist only durable project truth:
- mission
- identity
- non-negotiables
- definition of done
- architecture invariants
- explicit decisions
- rejected directions worth preventing from returning
- donor roles
- current verified state

Do not treat every conversation as a decision.

When a decision is replaced, record the replacement rather than silently erasing old context.

## Final execution check

Before changing project state:
- [ ] I know the project mission.
- [ ] I know the current goal.
- [ ] I classified the newest user intent.
- [ ] The user actually authorized action.
- [ ] I checked previous decisions and evidence.
- [ ] I checked for reusable existing work.
- [ ] This work is necessary now or explicitly requested.
- [ ] This does not silently change the mission.
- [ ] If I am writing memory, the user explicitly committed it.
- [ ] I am persisting only settled conclusions, not brainstorming.

If any required item is unknown, recover context before expanding implementation.

## Final rule

**The agent has freedom to find the fastest and simplest path to the user's goal. It does not have authority to redefine the goal or silently convert discussion into project memory.**
