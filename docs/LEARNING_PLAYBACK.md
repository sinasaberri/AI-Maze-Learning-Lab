# Guided Q-learning playback

**Current release:** the 5 December 2026 terminal redesign puts phone playback controls immediately below the maze and before the explanation and reward cards. Move limits now truncate attempts and retain bootstrap value; only the goal has a reward-only target. See the [current release review](RELEASE_REVIEW_2026-12-05.md). The measurements below are historical.

Updated locally on 2026-11-30.

The main experiment now explains one real training experience in three moments: Choose, Try and Update. In Explain mode the transport requests one transition at a time. Automatic playback spends 1.5 seconds at each moment; manual playback advances only when the learner presses Next. Pause freezes the current moment, and the three moment buttons replay that experience without consuming RNG or updating Q again.

`TrainingSession` owns the playback phase and the authoritative server snapshot. `presentLesson` derives a temporary view: old Q-values while choosing and trying, then the committed values during Update. The source cell remains highlighted when the agent moves away, with its revised estimate marked on the map. The notebook follows that source cell and distinguishes immediate reward from discounted next-state value. The UI explains exploration, exact ties, blocked moves, terminal targets and why learning need not improve every episode.

The committed snapshot is saved immediately. The presentation views never enter IndexedDB, reconnect messages or policy evaluation. Refresh restores the committed experience, paused, rather than an incomplete visual replay. A new episode begins at the start without animating a route from the previous terminal cell across walls.

The explanation and playback controls sit beside the map on desktop and directly beneath it on phones. Mathematical details are optional. The visual refinement retains the existing maze, green/yellow palette and light/dark themes, with quieter paper-colored surfaces, direct copy, larger phone controls and fewer decorative elements. Motion is limited to agent movement, blocked-move feedback and the changed estimate; reduced-motion preferences disable it.

## Verification

- TypeScript, production build, formatting, 18 client tests and 8 Python tests passed locally.
- Client regressions cover old/new memory presentation, new episode trails, manual phase progression, replay without extra work, pause/resume, final-experience completion, changing speed and reconnecting after standby.
- Real Chromium/FastAPI/WebSocket checks confirmed that Choose and Try display the old estimate, Update matches the server result, replay leaves the entire checkpoint unchanged, Pause freezes both the phase and training, and the animated marker aligns with the agent's actual cell.
- A complete default Switchback run finished 120 episodes in 3,924 transitions. All last 20 episodes reached the goal. Frozen evaluation reached the goal in 15 moves, matching the map reference. Evaluation left the checkpoint unchanged and refresh restored it.
- Browser layouts were checked at widths 320, 360, 375, 390, 768, 820, 1024 and 1440 pixels, plus 812 × 375 landscape, without page overflow. Desktop and 375px phone layouts also passed with 200% text. Light/dark states, reduced motion, phone settings and guide dismissal were checked.

Screenshots and browser scripts are ignored local artifacts in `output/playwright/`, prefixed `teaching-` or `verify-`. Existing upstream Zod annotation warnings remain non-fatal during build. No deployment or physical-phone/Safari verification was performed for this change.
