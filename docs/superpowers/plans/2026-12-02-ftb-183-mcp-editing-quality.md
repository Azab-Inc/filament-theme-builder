# FTB-183 — Effective MCP theme editing

**Status:** local implementation and actual-client acceptance saved in `95142da`, with prerequisite `15ba61a`; neither pushed. See the [final evidence and criterion map](../../verification/ftb-183.md#current-acceptance-checkpoint-after-the-retrospective). Historical proposal wording below records the original preflight, not a new approval requirement.
**User priority:** #1, completed locally. Existing unrelated prerequisites and release gates still apply.
**Owner record:** [FTB-183](../../../TICKETS.md#ftb-183) / [GitHub #185](https://github.com/Azab-Inc/filament-theme-builder/issues/185), Done — local acceptance.
**Scope:** local builder and normal coding-agent MCP usage. The existing connection repairs remain delivered in the uncommitted worktree. This plan addresses editing quality and verifiable effects; hosted connectivity and Advanced Custom CSS remain separate work.

## Outcome

A user supplies a pairing ID and describes a theme. The agent discovers supported edits, obtains the correct current draft, stages a coherent multi-setting proposal and receives a useful preview. After explicit browser confirmation, it verifies the saved target and actual requested effects. It can revise that same theme without recreating full schema documents, guessing target shapes or manually maintaining provenance.

Design taste remains a model/human responsibility. The MCP must make supported choices discoverable and their effects reliable; it must not claim to measure artistic quality or promise unsupported visual effects.

## Evidence and retained baseline

- `testing-mcp-9.md`, session `ses_dca08304affeZkACABUm8W74Nf`, demonstrates successful native pairing and confirmed imports followed by weak/invisible shape changes. The local transcript may be untracked and unavailable on GitHub; keep any future regression fixture minimal and sanitized.
- The first accepted theme kept default geometry and system typography. Later payloads changed radius/border width but omitted `radius`, `borderWidth` and `shadow` from `foundations.explicitPaths`. `foundation-projection.ts` only emits those mappings when explicit.
- Rejected payloads included nonempty `customCss`, which `foundation-state-validation.util.ts` explicitly rejects. `radius: none`, `borderWidth: 2` and `shadow: md` themselves are valid values; the generic rejection did not identify the actual problem.
- Discovery advertised target kinds without complete target shapes. The agent guessed `palette` where the palette target expects `name`. A read returned the entire export despite that malformed target, providing misleading apparent confirmation before preview failed.
- Palette `shades` are derived data; exact shade edits require overrides. The agent supplied handcrafted ramps with empty `overrides` and did not verify their effective values.
- After the first import, verification targeted the old theme ID instead of the returned imported record. The final Night City Gold proposal was still pending at the end of the supplied transcript; do not report it as applied.
- Previous verification is connection/regression evidence, not proof this plan is implemented: one restricted native-primary AI/browser journey passed, then normal Build routing was separately diagnosed and corrected in global instructions. A short read-only normal Build probe called MCP first after that correction.
- Latest existing local canonical checkpoint passed 905 builder tests, 292 PHP tests, build/static checks and the selected browser groups. Copy/countdown and menu persistence have focused browser coverage. See [verification](../../verification/ftb-183.md). Preserve this baseline and the extensive unrelated WIP.
- The alternate-model transcript `testing-mcp-10.md` is now available. Sol used the native MCP, corrected invalid palette `.shades.*` provenance on retry, and read back a saved active import. Its accepted payload also contains explicit branding `topbar`, which the import validator accepts but the preview bridge's explicit-settings allowlist omits. This is a confirmed code-contract mismatch; reproduce the live rendering failure before fixing it. The screenshot is not embedded in the text transcript, so no independent visual comparison is claimed. No extra model run is requested by this tracker update.

## Implementation sequence

### 0. Fix the confirmed preview-validator mismatch first

**Seams:** `panel-branding-validation.ts`, `preview-bridge.blade.php` (`isSafeBranding`, `isAcceptedTheme`, `updateTheme`, rejection publication), existing import/bridge browser tests.

- Reproduce with a sanitized equivalent of the accepted v2 theme: explicit branding `topbar`, cyan primary and dark surfaces. Demonstrate saved/active state independently of the iframe outcome.
- Align accepted explicit branding keys, including `topbar`, across builder import and iframe validation. Retain strict boolean/null semantics and rejection of unknown keys; do not bypass the complete theme validator.
- Add parameterized parity coverage for supported branding keys and inherited/enabled/disabled topbar. A real browser test must change yellow to cyan, toggle both modes, check parent/iframe agreement, reload and verify styles remain attached to the active theme.
- Extend safe preview-rejection feedback beyond the current unique-ID collision case, and correlate preview acknowledgements with the submitted theme identity/revision or digest and mode. Preserve trusted-origin/source/protocol checks; stale acknowledgements cannot establish success.
- Keep persisted status distinct from preview-applied and visually observed status. MCP disconnect alone must not be presented as the cause of stale saved-theme rendering.

**Exit:** a valid theme containing explicit `topbar` updates real preview colors and mode; malformed themes remain rejected with an actionable current-draft error rather than silently showing stale output. This slice precedes the broader editing-quality changes below.

### 1. Capture the failures as contract regressions

**Seams:** existing relay intent, import, palette, projection and result tests; `e2e/ftb-183-pair-approval-diagnostics.spec.ts` and the real-client harness.

- Build small fixtures for malformed palette targets, a valid radius change without explicit provenance, custom CSS rejection, a custom shade override, and verification of the wrong theme ID after creation.
- Separate expected current behavior from desired behavior: preserving inherited values is correct; silently accepting an intended edit that produces no effective change is an operability gap.
- Write and run failing tests before each behavioral change, including the Playwright CLI regression before user-visible preview work. Record exact assertion failures, not just test counts.

**Exit:** each subsequent slice has a reproducible failing behavior at its actual boundary. No full exported chat, credentials or expired operation identifiers are needed in fixtures.

### 2. Make discovery and reads authoritative

**Seams:** `demo/app/Mcp/Tools/LocalThemeTokenOperation.php`, browser registry/model validators, current list/export/read boundaries, capability inventory.

- Expose bounded, filterable target descriptors generated from the existing registry and canonical validators. Avoid a second hand-maintained PHP list of all Vue rules.
- For each implemented editable target, return its exact input shape, value type, enum/range/unit, supported actions, shared versus mode-specific scope, current effective value and provenance. Include minimal valid examples.
- Start with the requested design settings already supported by the builder: palette base and shade overrides, surfaces, borders, text, radius, border width, shadows, density and supported typography. Report unsupported/unmapped targets explicitly.
- Validate reads and mutations consistently. A malformed target must not appear to work by returning an unrelated full export.
- Return the selected theme ID and current revision with context. Distinguish active preview mode from the document's light/dark values; a stored dark value does not prove that the user is viewing dark mode.
- Advertise `customCss` as unavailable for nonempty content. Report advanced effects outside the supported grammar as unavailable rather than suggesting arbitrary CSS as a fallback.

**Exit:** an agent can discover exact inputs and limits without repository reads or trial-and-error. Unknown fields such as `palette` receive an actionable validation result.

### 3. Return actionable validation and recovery results

**Seams:** `LocalThemeTool::safe`, intent/import validators, browser rejection publication, operation status and controller DTOs.

- Preserve meaningful categories: unauthorized/expired pairing, invalid target/value, unsupported capability, stale revision, locked value, no effective change and transient transport failure.
- For validated authorized requests, include safe field/target paths, expected types or allowed values, and the next supported step. For example, identify `customCss` as unsupported instead of reporting only `invalid_theme`.
- Carry browser-domain validation details through the existing relay, with bounded allowlisted error structures. Do not expose arbitrary exception messages, stack traces, cookies, tokens or another client's theme data.
- Distinguish waiting for pairing approval, waiting for browser review, expired operation and successful completion. Bind recovery guidance to observed state; do not suggest reusing an inaccessible old operation after a new pairing.

**Exit:** the agent can repair one invalid field from the returned contract and can distinguish an unsupported edit from an authorization failure. Failure has no partial mutation.

### 4. Stage typed, multi-setting edits through canonical actions

**Seams:** `use-theme-foundation-actions`, `use-theme-palette-actions`, `applyThemeRelayIntent`, existing multi-value/lock boundary, canonical store mutations and confirmation grants.

- Prefer a bounded typed change list over full-document reconstruction for ordinary theme edits. Support an explicit edit-current versus create-new destination; resolve naming only for creation and return the resulting identity.
- Apply the proposal to a clone of the chosen draft using the same domain actions as UI controls. These actions must record provenance, mode isolation, palette override semantics and lock behavior automatically.
- Inspect the existing `apply-values` and lock materializers before reuse: `materializeFoundation` currently writes paths directly, so it is not evidence that typed edits already activate provenance. Reuse the smallest correct action seam, not an unchecked path writer.
- Compile and validate the complete proposal before staging. Invalid entries reject the proposal without partial changes. Preserve existing lock semantics and explicitly report locked/skipped entries rather than silently claiming they were applied.
- Reuse the existing revision/digest-bound browser preview and explicit confirmation. Revalidate the target, revision, authorization, locks and candidate when applying; preserve the five-second apply-grant contract.
- Make status/result handling retry-safe and bounded. Duplicate requests must not create duplicate themes or reapply an edit.
- Keep full-document import for genuine file/document import. Its preview must identify non-effective or normalized values, including missing provenance and generated shade ramps; do not globally mark every imported literal explicit or overwrite inheritance.

**Exit:** requesting square corners, a supported border width, a shadow choice and exact accent shades produces those effective changes without agent-authored `explicitPaths`. Light-only edits preserve explicit dark choices and vice versa. A normal edit updates the selected draft rather than accumulating replacement themes.

### 5. Preview and verify effective changes

**Seams:** `theme-import-preview.ts`, `use-theme-import.ts`, preview dialog/model/DTO, foundation projection and result publication.

- Show and return a bounded before/after summary of effective changes: target, mode/scope, previous value, proposed effective value, explicit/inherited state and affected preview mappings.
- Include normalization, unsupported effects, locked/skipped values and no-op edits. Keep schema/migration information as supporting detail, not the only summary.
- Use one shared projection/diff source for browser preview and MCP responses. Bind the reviewed candidate to the existing revision and digest checks.
- Return the actual resulting theme ID, new revision and applied/skipped changes. Readback must use that identity, not a previously active theme.
- Keep proof levels distinct: validated proposal, confirmed/saved state and observed rendering. Report rendered verification only when the preview bridge or browser test observed it. Any new preview-read capability needs its own bounded registry-backed contract; do not accept arbitrary evaluation scripts/selectors from the agent.

**Exit:** a proposal advertising square corners visibly demonstrates that effect in the affected real Filament controls after confirmation and reload, while the unrelated theme/mode remains unchanged.

### 6. Verify normal-client usability and model-independent behavior

- Use the normal Build agent with its ordinary tools enabled; no MCP-only whitelist, embedded canonical JSON or tool-by-tool user prompt. Capture the chosen first tool and fail if it substitutes browser editing or repository implementation.
- Keep the browser controller responsible for explicit user approval and confirmation. Include a realistic review pause and closing Tools during the operation.
- Run two separate checks: a broad style request for usability and a precise request for machine-verifiable colors, radius, border width and a supported typography/shadow choice. Do not score a vague artistic prompt against unrequested exact hex codes.
- Assert exact target identity, saved/effective values, provenance and real computed styles/geometry in both modes, plus refresh, history, rejection, stale state, locks and cross-client/tab isolation.
- Test invalid input repair from actionable errors and unsupported custom CSS refusal. Specifically cover the invalid `palettes.primary.shades.50` provenance in `testing-mcp-10.md`; valid custom shades use `palettes.primary.overrides.50` and corresponding override data. Unit/stdio tests establish domain correctness; an actual AI client establishes tool usability.
- Incorporate the user's alternate-model result when available, preserving its actual model/settings and outcomes. Compare the same requested behaviors; separate artistic preference from deterministic app behavior. Do not claim universal model reliability from one successful run.
- Refresh setup guidance, tool schemas and capability inventory together. Reconnect long-lived clients to load new schemas/instructions. Keep hosted support and new dependencies outside this local slice.

**Exit:** the exact scenario that previously produced an accepted-but-ineffective geometry change now passes in the real client/browser journey, and all planned assertions map to recorded evidence.

## Verification stages

| Stage | Required evidence |
| --- | --- |
| A — focused | Failing-first descriptor, target/value validation, effective diff, provenance, palette and batch-action tests; PHP schema/result contracts; TypeScript standards |
| B — integration | Existing paired stdio/browser helpers; malformed/unsupported/unauthorized/stale/locked rejection; no partial apply; duplicate handling; isolation; canonical export/import round trip |
| C — actual behavior | Normal Build native MCP journey with browser approval; computed geometry/colors and saved identity after reload; affected builder units/build and PHP checks; one warranted canonical checkpoint and current-state/handoff validation |

Select exact commands and criterion-to-assertion references in the implementation preflight; reuse existing fixtures and valid evidence. Do not run broad or model-quota checks while the contract is still changing. The present planning/synchronization request runs no application suite and proves none of the proposed behavior.

## Original preflight decisions (historical)

1. Extend the existing token-operation interface or add one focused proposal tool; choose based on actual schema expressiveness and shared action ownership, not a second mutation stack.
2. Define create-versus-edit behavior and atomic validation versus explicitly reported lock skips so a model cannot infer silent partial success.
3. Decide the bounded representation for rendered preview observations. Until implemented, label results as saved/effective state only.
4. Confirm the user's alternate-model evidence changes requirements, if at all. It is not a prerequisite for deterministic contract and provenance fixes.

The subsequent approved implementation extends the existing token-operation interface with canonical typed proposals, atomic validation and reported lock skips. Preview acknowledgements remain separate from visual observation. Keep the current branch, user work and repository gates. FTB-023 owns unrestricted/custom CSS work; FTB-048 owns later Composer-package parity. This plan does not close either issue or enable hosted MCP. Further paid verification is subject to the explicit remaining allowance, not this historical plan.
