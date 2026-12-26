---
id: plug-and-play-architecture
title: Plug-and-Play Architecture
priority: 100
tags: [architecture, feature, contract]
updated: 2026-12-26
---

# Plug-and-Play Architecture

## Mission

Deliver the smallest **working** independent feature first. One **user-facing feature = one independently installable, disableable, replaceable bundle**. Preserve working products and engines; wrap with a thin adapter rather than rebuilding.

Read `references/REFERENCE.md` for contract detail. When this Skill is installed in Zel4TH Studio, its `docs/PLUG-AND-PLAY-FEATURE-CONTRACT.md` is the mandatory project-specific overlay.

## When to apply

- New repository/app scaffold: install project-level agent instructions and validation before adding the first feature.
- New user-facing feature, extracted reusable component, plugin, widget or tool module.
- Integrating existing source into an app shell, replacing a feature, reviewing a feature PR.
- Backend-only services: follow the same modular lifecycle/contract, with THEME marked `not-applicable` and UI represented by an explicit API/CLI interface.

Do **not** refactor unrelated stable code merely to make it resemble a sample single-file widget.

## Procedure (enforced order)

1. **Discover and preserve.** Inspect existing repository, modules, services, auth, ownership, runtime and tests. Record actual source commit and working status. Never infer that a screenshot or prototype is production-ready.
2. **Choose one vertical slice.** Identify the user action, existing engine to reuse, exact folder/owner, dependencies, host integration and how to disable it.
3. **Define four logical parts.** CONFIG (non-secret options and dependencies), THEME (token-scoped CSS/styles), UI (isolated DOM subtree or non-UI API), LOGIC (mount/start, events, dispose/stop). Separate files are normal. One big HTML file is optional, never required.
4. **Set trust boundaries.** Host owns login, routing, identity, key storage, policy and permissions. Backend verifies all sensitive requests. Per-module access does not leak across modules. No private credentials in the client. No request that the owner manually paste API keys or ports to use a released feature.
5. **Implement via adapter.** Reuse existing code/service and preserve current assets, job state and data. Host mounts a feature only on selection. Unmount detaches listeners, observers, media, polling and transient resources without accidentally killing persistent jobs.
6. **Create/update the feature contract.** Copy `assets/feature.example.json` into the consuming project's `contracts/<feature-id>.feature.json` and edit all values to real source paths/identifiers and evidence. Keep state `experimental` until tested.
7. **Test real flows.** Mount and use actual UI/API; unmount and check cleanup; disable and prove other features still work; re-enable without silent data loss; replace without breaking API; check mobile layouts where relevant; verify backend permissions and service truth.
8. **Review and release.** Report Done / In progress / Blockers / Next / Evidence with commits, test outputs and artifact link. Cross-team integration requires a reviewable PR. Only mark verified when proof exists.

## Non-negotiables

- Reuse first; never duplicate engines/providers/auth merely to satisfy a file template.
- Changes are confined to the feature owner unless reviewed.
- All styles scoped, no unexpected global DOM/CSS mutation.
- No secrets, PIN values, service tokens or private credentials committed or shipped to browser bundles.
- A frontend PIN or hidden route does not count as authorization.
- Disable/unplug must not break login, home, sibling modules or background jobs unless policy explicitly says otherwise.
- Each feature declares owner, version, status, dependencies, protected interface, lifecycle and evidence.
- Do not declare the implementation accepted merely because a contract file exists.

## Output for every feature task

Provide the feature ID and owner, source reused, exact modified paths, four-part mapping, auth boundary, test evidence and status (verified / experimental / unavailable), with a link to the PR/commit. If blocked, say exactly what is unverified.

## Adoption

A Skill is discoverable guidance, **not an automatic policy engine**. For mandatory enforcement in each consuming repository, install root `AGENTS.md` from `assets/AGENTS.template.md`, the validator and CI workflow from this reference repository, then make the CI status check required in GitHub branch rules. Existing project policies must be merged, not overwritten.

## ChatGPT Plugin Runtime Notes

- In ChatGPT, installing this Plugin makes the architecture Skill available to ChatGPT for **relevant project engineering tasks**. This does not globally force every reply or change other repositories by itself.
- The 8 uploaded original source files are archived under `assets/repository-source/`. They are source templates and evidence, not automatically applied policy.
- **Do not directly install the archived Zel4TH-specific root `AGENTS.md` in unrelated projects.** Instead adapt `assets/AGENTS.template.md` and merge it with project-specific rules.
- Project enforcement requires explicitly installing agent rules, manifests, and CI validator/workflow in the target repository, then configuring Required Status Checks in repository branch rules.
- For projects other than Zel4TH, do not copy studio-specific Firebase/Tailscale/branding rules unless the project actually uses them. Preserve local policy and runtime evidence.
- If no repository/project source is available, output a proposed contract and ask for the target only if necessary to perform actions. Never claim CI, E2E, or policy installation occurred without tool evidence.
