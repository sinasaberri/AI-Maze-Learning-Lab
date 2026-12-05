"""Reproducible, small multi-seed audit; no convergence or generalization claim."""
import json
import sys
from collections import deque
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import numpy as np
from lab import Configuration, DIRECTIONS, MAZES, Trainer


def evaluate(trainer):
    position, seen, route = trainer.start, {trainer.start}, [trainer.start]
    while len(route) <= trainer.config.max_steps:
        values = trainer.values(position)
        if not trainer.neural and np.all(values == 0):
            return "unlearned", len(route) - 1
        dy, dx = DIRECTIONS[int(values.argmax())]
        r, c = position[0] + dy, position[1] + dx
        nxt = (r, c) if 0 <= r < 8 and 0 <= c < 9 and trainer.rows[r][c] != "#" else position
        route.append(nxt)
        if nxt == trainer.goal:
            return "goal", len(route) - 1
        if nxt in seen:
            return "loop", len(route) - 1
        seen.add(nxt)
        position = nxt
    return "limit", len(route) - 1


def minimum(trainer):
    queue, seen = deque([(trainer.start, 0)]), {trainer.start}
    while queue:
        (r, c), distance = queue.popleft()
        if (r, c) == trainer.goal:
            return distance
        for dy, dx in DIRECTIONS:
            nxt = r + dy, c + dx
            if 0 <= nxt[0] < 8 and 0 <= nxt[1] < 9 and trainer.rows[nxt[0]][nxt[1]] != "#" and nxt not in seen:
                seen.add(nxt)
                queue.append((nxt, distance + 1))


def main():
    results = []
    for algorithm in ("tabular", "neural"):
        for maze in MAZES:
            for seed in (7, 42, 123):
                config = Configuration(algorithm=algorithm, maze=maze, seed=seed, episodes=300,
                                       max_steps=160, alpha=0.1 if algorithm == "neural" else 0.25,
                                       epsilon_decay=0.99 if algorithm == "neural" else 0.96)
                trainer = Trainer(config)
                initial = evaluate(trainer)
                while not trainer.done:
                    trainer.advance(8)
                frozen = trainer.snapshot().model_dump_json()
                outcome, moves = evaluate(trainer)
                assert trainer.snapshot().model_dump_json() == frozen
                assert np.isfinite(trainer.q).all()
                results.append(dict(algorithm=algorithm, maze=maze, seed=seed, episodes=300,
                                    steps=trainer.total_steps, initial=initial[0], outcome=outcome,
                                    moves=moves, minimum=minimum(trainer),
                                    recent_success=sum(e.success for e in trainer.history[-20:]),
                                    evaluation_unchanged=True))
                print(json.dumps(results[-1]), flush=True)
    output = Path(__file__).resolve().parents[1] / "docs/scientific-results.json"
    output.write_text(json.dumps({"date": "2026-12-05", "tie_break": "Up, Right, Down, Left",
                                  "scope": "18 configured demonstrations; not a statistical guarantee",
                                  "runs": results}, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
