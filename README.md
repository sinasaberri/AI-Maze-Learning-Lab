# AI Maze Learning Lab

**[Open MazeLab](https://maze.sinasaberri.ir)** · [Source](https://github.com/sinasaberri/AI-Maze-Learning-Lab) · [Release and scientific review](docs/RELEASE_REVIEW_2026-12-05.md)

A small, inspectable reinforcement learning lab by [Sina Saberi](https://sinasaberri.ir). Watch an agent choose a direction, receive feedback and change its memory. No machine-learning background is needed to follow a move.

![MazeLab terminal workspace with the real maze and a guided decision](docs/images/mazelab-desktop.png)

The terminal visual language follows the main portfolio. Phone setup collapses to give the maze priority; controls stay beside the explanation. Contextual help works with hover, keyboard focus and touch. Dark and light themes, reduced motion and 200% text are supported.

**Try it:** open **Quick guide**, select **Explain one real move**, then advance through Try and Update. Train at a faster speed, pause, and select **Test policy** or **Compare before & now**. Comparison reconstructs the actual initial model from the same configuration and seed, freezes both models, and preserves the active checkpoint and training RNG.

![Actual neural weights and activations](docs/images/mazelab-network.png)

![Phone layout with touch controls](docs/images/mazelab-mobile.png)

## Scientific scope

This is an educational demonstration of **tabular Q-learning** and **online semi-gradient neural Q-learning**. The small MLP uses position input, rather than a camera or a full-map image. Q-values estimate discounted return; they are not probabilities. Episode returns on the chart are undiscounted reward sums.

The goal is a true termination and has no bootstrap term. The external move limit truncates an attempt and **retains the next-state bootstrap value**. Remaining time is not part of the position observation. The additive `truncated` event field preserves compatibility with old version-1 checkpoints. This distinction follows [Gymnasium’s time-limit guidance](https://gymnasium.farama.org/tutorials/gymnasium_basics/handling_time_limits/).

The [18-run audit](docs/scientific-results.json) covers both models, three maps, seeds 7, 42 and 123, and 300 episodes per run. All nine tabular policies and four of nine neural policies reached the goal in the frozen test. This is a small configured demonstration, not a statistical guarantee. The neural model can fail or loop and is not claimed to outperform the table or generalize to unseen mazes.

See [LinkedIn copy and image captions](docs/LINKEDIN_FA.md) for a ready-to-use project introduction.

## What the lab shows

Train an agent with a Q-table or a small neural network in one of three mazes. Step through a decision, run at different playback speeds, inspect the estimates and greedy policy, and chart the return from completed episodes. The Python trainer computes every transition and the React workspace renders the results.

Choose **Neural network** under **How the agent remembers** to train a real 72 → 8 → 4 network. The training surface can switch between Maze and Neural network. The diagram shows the active position input, eight hidden tanh activations, four predicted action values and real connection weights. Tap a neuron or connection to inspect its activation, bias or before/after weight. Explain mode holds the old weights during Choose and Try, then reveals the actual trained weights in Update. Shared weights can change several predictions at once; initial non-zero predictions are not evidence of learning. The architecture stays fixed while the weights change.

This is online neural Q-learning with Huber loss, implemented in NumPy. It is distinct from DQN with experience replay and a target network. The Q-table mode and existing table checkpoints remain available. Switching models starts a new experiment after the existing replacement confirmation; it does not convert a trained table into neural weights. See [the neural model notes](docs/NEURAL_MODEL.md).

The workspace connects each action to its reward and a live numeric Q-update. Trail, Q-value and policy views explain different aspects of learning; exact ties remain visible. A frozen **Test policy** run follows the learned table without exploration, training updates or RNG changes. The optional shortest-path reference comes from the map and is never supplied to the learner.

The maze presents the goal as a golden **+1 reward coin**, with a distinct robot agent and raised walls. A reward badge follows the latest move; illustrated cards explain the open-step cost (−0.03) and wall/boundary cost (−0.12). The episode HUD shows moves and cumulative return, including the final return after the trainer resets its episode counters. Explain mode reveals the reward at Try and preserves it through Update. The coin represents the existing goal reward; there are no additional collectible states or changes to training. Maze is the initial visualization in both learning modes.

See the [Persian product review and feature roadmap](docs/PRODUCT_REVIEW_FA.md) and [current release verification](docs/RELEASE_REVIEW_2026-12-05.md).

Use the **Field guide** for short experiments with exploration, learning rate and evaluation. **Settings** includes Balanced, Always explore and No exploration presets, along with explanations of each parameter. The recent-success metric covers up to 20 completed episodes; the learning curve retains the latest 80. Goal termination omits future value; a move-limit truncation keeps it.

**Explain** is the default playback mode. Use **Explain a move**, then **Next: try** and **Next: update**, to follow one real experience through its choice, feedback and memory update. **Start training** plays those moments automatically; Pause freezes the explanation. Replay any moment using Choose / Try / Update without adding training steps. The notebook follows the cell where the decision was made and highlights the action whose estimate changes. Switch to 1×, 4× or 16× for faster training. On phones the explanation and controls sit directly below the map.

The trainer commits each experience before its educational replay. The displayed before/after views never become checkpoints; refresh restores the latest committed progress with playback paused. See [the playback notes](docs/LEARNING_PLAYBACK.md) for implementation and verification.

See [the current release review](docs/RELEASE_REVIEW_2026-12-05.md) for verification and remaining limits. [Earlier quality notes](docs/QUALITY_REVIEW.md) describe an older revision.

## Local development

Install Python 3.12 and Node.js 22. From the repository root, create a virtual environment and activate it. Use `.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` on macOS and Linux.

```sh
python -m venv .venv
```

After activation, install the dependencies and start FastAPI in the first terminal.

```sh
python -m pip install '.[dev]'
python -m uvicorn app:app --reload --ws websockets-sansio
```

In a second terminal, start Vite and open the URL it prints.

```sh
npm ci
npm run dev
```

Vite proxies `/api` to FastAPI, including WebSocket upgrades. For a production-style local run, stop the development servers, run `npm run build`, then start `python -m uvicorn app:app --ws websockets-sansio` and open `http://127.0.0.1:8000`.

```sh
npm run typecheck
npm test
npm run format:check
npm run build
python -m pytest -q
```

`npm test` runs client regression tests for session recovery and frozen-policy evaluation. Python tests cover the Q-learning updates, all three maze layouts, deterministic checkpoint replay and the HTTP/WebSocket protocol. Run `npm run format` after editing frontend or client test files.

## Deploy to Vercel

Import this Git repository into one Vercel project. Set the root directory to the repository root and use the **FastAPI** preset. Leave the Vercel Build Command and Output Directory overrides unset. The build command in `pyproject.toml` installs the locked npm dependencies and builds `dist/`. FastAPI registers the result with `app.frontend()`. Vercel promotes those files to its CDN and routes `/api` to the Python function. Both use the same public origin. There is no external backend or database.

`vercel.json` enables Fluid Compute for WebSockets and sets the function limit to 60 seconds within Hobby's documented 300-second limit. The WebSocket lease defaults to 55 seconds. Run these commands from the repository root with the virtual environment active. Create and verify a Preview before promoting to production.

```sh
npx vercel@65.16.0 login
npx vercel@65.16.0 link --project ai-maze-learning-lab
npm ci
npm run build
npx vercel@65.16.0 dev
npx vercel@65.16.0 deploy --yes --environment preview
```

On the Preview URL, open the workspace and check that `/api/health` returns `{"status":"ok","protocol":1}`. Click **Explain a move**, advance through Try and Update, and verify the transition and TD values. Start training, pause, and confirm the step count stops. Resume and let a WebSocket lease expire, then verify the counter continues. Refresh and check that the Q-table and step count restore with training paused. After the Preview checks pass, deploy the same revision to production with `npx vercel@65.16.0 deploy --yes --prod` or merge to the Vercel project's production branch. Repeat the Preview checks on the production URL.

Sources for the deployment setup are [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi), [Vercel WebSockets](https://vercel.com/docs/functions/websockets), [Python runtime](https://vercel.com/docs/functions/runtimes/python), [function duration](https://vercel.com/docs/functions/configuring-functions/duration), and [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

### Environment variables

No application variables are required. See `.env.example` for the optional settings. Set `MAZE_DEV_API_TARGET` in Vite's `.env.local` only if the local API runs at a different address. Set `MAZE_WS_LEASE_SECONDS` in the Python process environment or Vercel project to test reconnection with a shorter lease. Values clamp to 1–55 seconds. For local Uvicorn, pass `--env-file .env.local` to load the Python setting from that file.

## Training protocol and recovery

`GET /api/experiments` provides the maze layouts and defaults. `POST /api/training/start` and `/api/training/reset` return a fresh snapshot for a supplied configuration. `POST /api/training/step` takes a snapshot and an optional count and returns new events and a replacement snapshot. API schemas are available at `/api/docs`.

1. The browser opens `/api/ws` and sends `{"type":"open","config":…,"snapshot":…}`. A fresh run sends `null` for its snapshot. FastAPI validates the checkpoint, starts a connection-scoped trainer and replies with `ready` and a snapshot.
2. The browser sends one `{"type":"advance","count":1}` request at a time. A response contains one to eight transitions and the resulting snapshot. A batch stops at an episode boundary or at the end of training. Each transition includes the state, action, reward, next state, old Q-value, TD target, TD error, new Q-value, episode and step, and exploration decision.
3. Pausing stops new requests and lets any in-flight batch finish. Resuming resumes requests. The connection ends at the lease boundary or goes to standby after 20 seconds of client inactivity. Starting or stepping from standby opens a new connection.
4. The browser checkpoints every accepted batch to IndexedDB. An unexpected disconnect retries at 500 ms, doubling up to 8 seconds. The next connection sends the last accepted checkpoint. If the connection dropped before the browser accepted a batch, the restored PCG64 random state lets the server replay it. The two 128-bit RNG values are stored as decimal strings to preserve precision in JavaScript.

The browser keeps one active experiment per origin and stores its configuration, state, Q-value cache, neural weights when applicable, counters, last 80 completed episodes, latest transition, trail and RNG state. Preview URLs, production, and localhost have independent checkpoints. Refresh restores the checkpoint with playback paused. Replacing an experiment or applying settings resets its checkpoint. If IndexedDB is unavailable, the current page can keep training and recover a connection using its in-memory snapshot.
