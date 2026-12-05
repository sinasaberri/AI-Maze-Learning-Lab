# MazeLab release review — 5 December 2026

## QA inventory

The release is checked against the requested terminal visual language, a readable mobile maze, contextual help, truthful learning visualization, and public deployment. Results and limitations are filled in after execution.

| Area | Functional check | Visual evidence |
| --- | --- | --- |
| First visit | Connected trainer, correct default model and theme | Desktop and phone initial view |
| Phone setup | Expand, switch model/speed/map, collapse | 320, 375, 390, 768 and landscape |
| Guided move | Choose/Try retain old values; Update matches server | Real decision and reward |
| Contextual help | Hover, keyboard focus, touch, Escape and outside dismissal | Map and metric explanations |
| Learning | Both models start, pause, resume and finish | Policy and learning curve |
| Inspection | Select cell, overlay, follow decision, network unit and connection | Notebook and real neural weights |
| Policy evaluation | Frozen model and RNG, ties and loop/goal outcomes | Test result and before/now comparison |
| Recovery | Reload and connection lease retain committed progress | Paused restored state |
| Accessibility | Keyboard, text at 200%, reduced motion, contrast and focus | Both themes and compact viewport |
| Off-happy paths | Cancel replacing a trained run; baseline request failure | Progress survives and retry is available |
| Publication | Preview, production and domain health; real step and recovery | Public release screenshots |

## Scientific review

The implementation is tabular Q-learning or online semi-gradient neural Q-learning. The network has 72 one-hot position inputs, eight tanh hidden units and four linear action-value outputs. It has no replay memory or target network and is not presented as a DQN implementation. Hidden units and connections remain fixed; training changes 620 weight and bias scalars. The visible input fan-out is a compressed view of the one active position input.

Q-values estimate discounted return and are not probabilities. The chart and episode HUD show the undiscounted sum of actual rewards. A goal gives +1, an open step −0.03 and a blocked move −0.12. The map reference is computed separately and is never supplied to training.

**Correction:** the goal is termination, but the externally imposed move limit is truncation. Because remaining time is not part of the 72-position observation, a cutoff retains the next-state bootstrap value. `terminal` remains the legacy episode-end flag; the additive `truncated` field distinguishes this case. Older checkpoints without that field remain readable; historical transition replays retain their recorded values. New experiences use the corrected target.

Sources: [OpenAI RL foundations](https://spinningup.openai.com/en/latest/spinningup/rl_intro.html), [Gymnasium time limits](https://gymnasium.farama.org/tutorials/gymnasium_basics/handling_time_limits/), [PyTorch neural Q-learning tutorial](https://docs.pytorch.org/tutorials/intermediate/reinforcement_q_learning.html). Source content was retrieved on 5 December 2026.

## Results

- **Automated checks:** 28 client tests and 20 Python tests pass. TypeScript, Prettier and the production build pass. New numerical regressions cover positive and negative saturated Huber gradients, plus goal versus move-limit targets in both algorithms.
- **Real browser:** installed Chrome, against a production-style FastAPI build. Choose and Try retain the old prediction; Update matches the committed server values. The inspected neural update changes the expected 16 visible connections, and the selected weight delta matches the server to displayed precision. Replays do not add updates.
- **Learning runs:** the browser completed the default table run in 120 episodes and 3,958 experiences, and the default neural run in 300 episodes and 17,063 experiences. Both frozen policies reached the goal in 15 moves, equal to the map reference. The neural run had 20 successes in its latest 20 episodes and survived a real WebSocket lease reconnection.
- **State integrity:** pause, canceled replacement, policy testing, before/now comparison and reload preserve the checkpoint as appropriate. Neural reload preserves every weight and RNG value. An injected baseline HTTP failure preserves progress; retry succeeds.
- **Responsive checks:** 320 × 740, 375 × 812, 390 × 844, 768 × 1024 and 844 × 390, both themes, plus 200% root text. No page-level horizontal overflow. Contextual help opens by touch and remains inside the viewport; its phone/coarse-pointer targets measure 44 × 44 pixels. Keyboard focus, hover, Escape and reduced-motion behavior were checked.
- **Scientific sample:** nine of nine tabular policies and four of nine neural policies reached the goal across the [18 configured runs](scientific-results.json). The failures are retained in the report. Three selected seeds are not a statistical guarantee and do not establish generalization. Initial nonzero neural predictions are not evidence of learning.
- **Visual evidence:** [desktop](images/mazelab-desktop.png), [network](images/mazelab-network.png), [frozen comparison](images/mazelab-comparison.png) and [phone](images/mazelab-mobile.png). Additional QA screenshots and machine-readable browser reports are kept locally in `output/playwright/release/`.

## Reproduce the checks

```sh
npm test
npm run typecheck
npm run format:check
npm run build
python -m pytest -q
python scripts/scientific_check.py
python -m uvicorn app:app --host 127.0.0.1 --port 8011 --ws websockets-sansio
# In another terminal, with Playwright/Chrome available:
node scripts/browser-qa.cjs
```

`MAZE_QA_URL` selects another origin and `MAZE_BROWSER` can specify a browser executable. Browser checks use isolated contexts and do not publish or modify a user's saved browser session.

## Publication

The [Preview](https://ai-maze-learning-npwqi2tce-sinasaberi2006-5736s-projects.vercel.app) (`dpl_9Xr1zJY29FY993WRArGSN4rYfbiQ`) passed real guided training, old/new prediction checks, pause/replay/reload integrity, comparison and neural weight inspection on Vercel. A one-episode, ten-move browser run confirmed `truncated=true` and a target that retains the next-state estimate (`−0.037125` in that run). No browser runtime errors were observed in the core flow.

The tested application source is commit `13d933f`; the deployed application entry asset is `/assets/index-BSJhcIrr.js`, matching the checked local build. The Preview was promoted to production after those checks; the public Vercel URL returned the same entry asset and a healthy API without authentication. Promotion created deployment `dpl_4TvzsWKzDXr3xCieJCyJnSi7Fp4p` from the tested Preview.

The temporary Vercel automation bypass credential used for private Preview testing was revoked. Deployment authentication was retained. LinkedIn copy and screenshots were prepared as files; nothing was posted to LinkedIn.

**Public release:** [maze.sinasaberri.ir](https://maze.sinasaberri.ir) is attached to the existing `ai-maze-learning-lab` project. HTTPS, `/api/health`, the social-preview image and the main portfolio all returned HTTP 200. The custom hostname serves the same `/assets/index-BSJhcIrr.js` entry asset as the tested build, with its canonical URL set to the custom hostname.

The entire browser core flow and all five responsive/theme/text-size cases were repeated on the custom hostname without Vercel authentication. Neural outputs, the 16 visible connection changes and a selected signed weight delta were checked there as well, including on a phone viewport. All three map selections and all three settings presets were exercised; invalid exploration settings focused the inline error. No core-flow runtime errors or horizontal overflow were observed.

The editable LinkedIn document contains four reviewed pages, Persian and English copy, four embedded screenshots and working demo/source links. The delivery ZIP adds the original image files and this review. A further native screenshot of the live mobile network is included in the ZIP.

## Limits

Mobile checks use Chrome device emulation, not physical phones or Safari. The small online neural approximator has no universal convergence guarantee. The release intentionally retains its failed seeds. Old checkpoints remain readable, but new transitions at a move limit use the corrected bootstrap target. Moving from the Vercel hostname to the custom hostname creates a separate browser storage origin; previous progress on the old hostname does not transfer automatically.
