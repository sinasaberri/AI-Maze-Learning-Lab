# Live neural Q-learning

**Release update, 5 December 2026:** external move limits now truncate attempts while retaining bootstrap value; only the goal is a true terminal state. See the [current review](RELEASE_REVIEW_2026-12-05.md) and [18-run results](scientific-results.json). The verification below records the earlier revision and is not a current convergence guarantee.

Implemented locally on 2026-11-30. The Q-table remains the default for existing sessions; Neural network is an explicit model choice in the training workspace.

## Model and learning

The real model in `neural.py` has 72 one-hot position inputs, eight tanh hidden units, and four linear action-value outputs. It contains 620 trainable scalars: 576 input weights, eight hidden biases, 32 output weights and four output biases. The diagram compresses the input layer into a position key and draws its eight active connections plus all 32 hidden-to-output connections. The remaining 71 input signals are zero. The map drawn in the position key is context for the viewer; walls and routes are not extra network inputs.

For each real environment transition, the trainer computes a one-step Q-learning target. It differentiates Huber loss with delta 1 against that fixed target and applies a plain SGD update. Hidden derivatives use the pre-update output weights. There is no browser-side training, replay buffer, target network, optimizer momentum or neural topology growth. This is an online neural Q-learning demonstration, rather than a DQN implementation.

The trainer recomputes the 72 × 4 prediction cache from the weights after every update. `Transition.q_before` and `q_after` are actual forward-pass predictions. The table formula `Q_new = Q_old + alpha * TD_error` is not presented as the neural update. Biases and output weights are shared, so predictions for other actions or cells can change too. A non-zero initial prediction or a successful seeded run does not establish a learned route or generalization to another maze.

The neural preset uses alpha 0.1, gamma 0.95, 300 episodes, 160 steps per episode, epsilon decay 0.99 and seed 42. These settings provide a demonstrable default Switchback experiment. Learning can be uneven and is not guaranteed on every layout, seed or parameter choice. The tabular model is a useful comparison, not a baseline that the neural model is promised to outperform.

Conceptual references: [Sutton and Barto, chapters 9–11](https://web.stanford.edu/class/psych209/Readings/SuttonBartoRL.pdf) for function approximation and semi-gradient learning; [the official PyTorch Q-learning tutorial](https://docs.pytorch.org/tutorials/intermediate/reinforcement_q_learning.html) for neural action values, Huber loss and the additional replay/target-network machinery used by DQN. This implementation uses NumPy and does not add PyTorch as a dependency.

## Presentation and recovery

Choose / Try / Update shows a real committed experience. `presentLesson` holds both the old Q predictions and old neural weights during Choose and Try. Update reveals the server's actual new weights. Connection color/style indicates sign, line thickness indicates magnitude, hidden fill indicates activation strength, and the update highlight identifies changed visible weights. A selected connection exposes its signed numeric delta, including zero if that connection did not change. Biases are available through neuron inspection. A keyboard-accessible connection selector provides the same inspection as clicking a line.

The layout places the network beside the explanation on desktop. On phones a compact explanation and playback controls come before the graph. Optional numerical inspection expands on demand. Light/dark themes and reduced motion are supported. A policy test freezes all weights; the neural model has the same loop, goal and step-limit evaluation outcomes as the table model, without treating an all-zero network prediction as proof of an unseen state.

`Configuration.algorithm` accepts `tabular` or `neural` and defaults to `tabular` for old data. Version-1 table checkpoints continue to load. A neural snapshot additionally contains bounded fixed-shape `w1`, `b1`, `w2`, `b2`, `updates` and `loss`. The server checks the update count against total transitions and checks the prediction cache against the weights. Checkpoints include all network parameters and RNG state, making reconnect/reload deterministic. Temporary presentation views never become saved checkpoints. Model switching uses the existing replacement confirmation; canceling preserves the current model.

## Verification

- 23 client tests and 16 Python tests pass, along with TypeScript, formatting and the production build.
- A finite-difference test checks input/output weight and bias gradients against the actual loss. Tests also cover all three maps producing finite predictions, exact neural checkpoint/RNG replay, HTTP/WebSocket equivalence, old table checkpoints and invalid neural shapes/prediction caches.
- The seeded default neural Switchback experiment reaches a successful greedy policy after 300 episodes; this scoped regression is not a universal convergence guarantee.
- A complete browser/WebSocket run finished 300 episodes and 21,846 weight updates, with 20 successes in the latest 20 episodes. Frozen evaluation reached the goal in 15 moves, matching the map reference, and left the entire checkpoint unchanged. Canceling a model replacement preserved the trained network. The trained checkpoint was about 25 KB, within the existing reconnect message bound.
- Real browser checks match displayed predictions and weight deltas to committed server snapshots, check old weights through Try, confirm 16 changed visible connections for the inspected nonzero update, and verify pause, phase replay, all-weight reload, keyboard-accessible inspection, switching between map/network, dark mode and reduced motion.
- Layouts at widths 320, 375, 768, 1024 and 1440, plus 812 × 375 landscape, were checked without page overflow. The 375px layout also passed with 200% text.

Browser scripts and screenshots are ignored local artifacts under `output/playwright/`, prefixed `neural-` or `verify-neural`. No deployment or physical-phone/Safari verification is included in this change. The local Vite proxy uses port 8001 for the updated API; the original local API process remains on 8000. `.env.local` holds that ignored development override.
