# MazeLab quality and learning-experience review

Reviewed and improved locally on 2026-11-23.

## Result

The workspace now explains the relationship between a decision, immediate reward and updated estimate, with the maze as its main visual surface. It retains the existing React/Vite frontend, Python/FastAPI trainer, same-origin API and resumable checkpoint protocol.

The visual direction uses a restrained green, yellow and ink palette, a dark map surface, editorial typography, compact instrument controls and distinct light/dark themes. The layout stacks on phones. The live inspector and complete maze fit the intended 1440 × 1080 desktop startup view; smaller screens use a scrollable workspace.

## Learning improvements

- State action values include signed bars, exact ties, a selected-cell indicator and explicit terminal-goal messaging.
- The latest training decision identifies exploration versus exploitation, the transition, reward and reason for a blocked or terminal step.
- The numeric Q-update displays the real old estimate, learning rate, TD error and new estimate. Approximation notation reflects rounding. The target explanation distinguishes terminal updates from bootstrapped updates.
- Trail, Q-values and Policy views have visible explanations. Q-values estimate return, not probability; arrows expose all exact best-action ties.
- Policy tests run from the start against a frozen table. They neither mutate Q/counters nor consume training RNG. Tests stop at an unknown state, loop, goal or configured step limit. Preview tie breaking is explicitly deterministic; training breaks ties randomly.
- The inspector follows the preview agent while clearly labeling the last *training* decision. Reduced-motion preference shows the completed test route immediately.
- The dashed shortest route is computed separately from the environment. It is a teaching reference and never enters the training algorithm.
- A recent-success metric, exploration probability bar, reward key and three interactive field-guide concepts connect the displayed data to their meaning.
- Settings explain α, γ and ε, include three presets, and describe the reset consequence. No-exploration can still choose randomly between equally valued actions, as explained in the guide.

## Reliability and maintainability

- Pausing stops new batches while allowing an in-flight batch to finish. Opening a guide, settings or replacement dialog pauses the run.
- Connection errors remain visible during a retry handshake and clear when a valid response arrives.
- Canceling settings discards the draft. Reopening shows the active configuration. Related exploration-field errors expose invalid state, descriptive help and focused feedback.
- Existing replacement confirmation protects a trained table. Canceling keeps the run paused and retains its progress.
- `Inspector`, `TrainingSettings`, `LearningNotes` and `Modal` are separate components. Pure map and evaluation functions live in `src/lab.ts`; transport and persistence remain in their existing modules.
- Prettier provides repeatable formatting. The Inter font loads a local Latin subset. Chart code remains a separate lazy-loaded chunk.
- Diagnostic graph files and browser artifacts are excluded from Git and deployment inputs.

## Verification

Automated checks:

```sh
npm run typecheck
npm test
npm run format:check
npm run build
python -m pytest -q
```

The client suite has 11 passing regressions, and the Python suite has 8 passing tests. The client checks exact ties, legal shortest paths, frozen evaluation, loop/unknown/step-limit outcomes, pause behavior, single-step recovery from standby, persistence failures, reconnect feedback and stale messages after replacing a run. Python covers learning in all three mazes, TD arithmetic, collisions, terminal updates, HTTP/WebSocket replay and lease expiration.

Browser checks used a locally installed Chromium build with the real Vite and FastAPI servers:

- The production build was also served directly by FastAPI at the local API origin. The page loaded and completed one real WebSocket training step without JavaScript errors.

- Default Switchback run: 120 episodes, 3,924 training transitions, and 20 successful episodes in the last 20. Frozen policy reached the goal in 15 moves, equal to the map reference. The entire persisted snapshot was identical before and after evaluation.
- Step, run, pause and playback controls; settled step counter after pause; all three maze choices; reset/apply confirmation and cancellation.
- All overlays, reference toggle, keyboard cell selection, Follow agent, inspector synchronization, terminal-state explanation and unknown-policy feedback.
- Settings range/cross-field feedback, preset values, cancel/reopen behavior, guide Escape dismissal and all three concept buttons.
- Refresh restored the checkpoint paused. A blocked experiment request showed the offline message; Retry restored the saved run and cleared the notice.
- Light and dark desktop states, populated chart/event log, phone map and settings, 375 × 812, 768 × 1024, 1024 × 900, 1440 × 1080 and 812 × 375 layouts. Enlarged text and reduced motion were checked separately.
- No unexpected JavaScript errors, page-level horizontal overflow, clipped controls or overlapping labels remained in the reviewed states. This is a scoped visual/keyboard review, not a WCAG conformance certification.

Screenshots are local ignored artifacts in `output/`, including `redesign-desktop-final.png`, `redesign-dark-desktop.png`, `redesign-mobile-board.png`, `redesign-mobile-settings.png` and `redesign-learning-curves.png`.

## Limits and review context

- No deployment, remote production check, Safari/Firefox pass or physical-phone test was performed in this change.
- The lab demonstrates tabular Q-learning with a finite episode cap. It does not train a neural network or establish generalization to new maps. A single successful seeded run is not a universal learning guarantee.
- The auto-generated architecture graph is supporting navigation only. Its extractor reported 21 unresolved endpoints and 34 overlapping undirected edge pairs; it is incomplete and is not evidence of runtime behavior. The owning source and tests were inspected directly. Details are in the ignored `graphify-out/GRAPH_DIAGNOSTICS.md` and `GRAPH_REPORT.md`.
- Existing upstream Zod annotation warnings appear during Vite builds; the build succeeds. Dependency upgrades were not part of this review.

Concept explanations were checked against the primary [Spinning Up introduction to reinforcement learning](https://spinningup.openai.com/en/latest/spinningup/rl_intro.html). The episode-cap behavior is an explicit convention of this lab, rather than a statement about every reinforcement-learning environment.
