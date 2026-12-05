import json

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app import app
from lab import Configuration, Snapshot, Trainer
from neural import NeuralValues


def test_backpropagation_matches_finite_difference_of_the_actual_loss():
    network = NeuralValues(np.random.default_rng(7))
    index, action, rate = 3, 1, 1e-4
    target = float(network.predictions()[index, action] + 0.2)
    coordinates = [(network.w1, (index, 3)), (network.b1, (3,)),
                   (network.w2, (3, action)), (network.b2, (action,))]
    expected = []
    for weights, coordinate in coordinates:
        value = weights[coordinate]
        weights[coordinate] = value + 1e-6
        plus = 0.5 * (target - network.predictions()[index, action])**2
        weights[coordinate] = value - 1e-6
        minus = 0.5 * (target - network.predictions()[index, action])**2
        weights[coordinate] = value
        expected.append(value - rate * (plus - minus) / 2e-6)
    untouched = network.w1[0].copy()
    network.update(index, action, target, rate)
    for (weights, coordinate), value in zip(coordinates, expected):
        assert weights[coordinate] == pytest.approx(value, abs=1e-10)
    np.testing.assert_array_equal(network.w1[0], untouched)
    assert network.loss == pytest.approx(0.02)
    assert network.updates == 1


def test_neural_snapshot_restores_weights_rng_and_future_transitions():
    original = Trainer(Configuration(algorithm="neural", alpha=0.1, max_steps=20, episodes=15))
    for _ in range(13):
        original.advance(7)
    saved = original.snapshot()
    restored = Trainer(saved.config, Snapshot.model_validate_json(saved.model_dump_json()))
    assert restored.snapshot() == saved
    for _ in range(35):
        assert restored.advance(8) == original.advance(8)
    assert restored.snapshot() == original.snapshot()


@pytest.mark.parametrize("offset", [-2.0, 2.0])
def test_huber_saturated_gradient_matches_finite_differences(offset):
    network = NeuralValues(np.random.default_rng(7))
    index, action, rate = 3, 1, 1e-4
    target = float(network.predictions()[index, action] + offset)
    coordinates = [(network.w1, (index, 3)), (network.b1, (3,)),
                   (network.w2, (3, action)), (network.b2, (action,))]
    expected = []
    for weights, coordinate in coordinates:
        value = weights[coordinate]
        weights[coordinate] = value + 1e-6
        plus = abs(target - network.predictions()[index, action]) - 0.5
        weights[coordinate] = value - 1e-6
        minus = abs(target - network.predictions()[index, action]) - 0.5
        weights[coordinate] = value
        expected.append(value - rate * (plus - minus) / 2e-6)
    network.update(index, action, target, rate)
    for (weights, coordinate), value in zip(coordinates, expected):
        assert weights[coordinate] == pytest.approx(value, abs=1e-10)
    assert network.loss == pytest.approx(1.5)


def test_legacy_tabular_checkpoint_remains_readable_and_neural_corruption_is_rejected():
    legacy = Trainer(Configuration()).snapshot().model_dump(mode="json")
    legacy["config"].pop("algorithm")
    legacy.pop("neural")
    assert Snapshot.model_validate(legacy).config.algorithm == "tabular"
    neural = Trainer(Configuration(algorithm="neural")).snapshot().model_dump(mode="json")
    neural["q"][0][0] += 0.1
    with pytest.raises(ValidationError, match="predictions"):
        Snapshot.model_validate(neural)
    neural["q"][0][0] -= 0.1
    neural["neural"]["w1"][0].pop()
    with pytest.raises(ValidationError):
        Snapshot.model_validate(neural)


def test_neural_http_and_websocket_replay_share_the_same_model():
    config = Configuration(algorithm="neural", alpha=0.1).model_dump(mode="json")
    with TestClient(app) as client:
        start = client.post("/api/training/start", json=config)
        assert start.status_code == 200
        saved = start.json()
        assert len(json.dumps({"type": "open", "config": config, "snapshot": saved}).encode()) < 65_536
        with client.websocket_connect("/api/ws") as wire:
            wire.send_json({"type": "open", "config": config, "snapshot": saved})
            assert wire.receive_json()["snapshot"] == saved
            wire.send_json({"type": "advance", "count": 1})
            batch = wire.receive_json()
        http = client.post("/api/training/step", json={"snapshot": saved, "count": 1})
        assert http.status_code == 200
        assert http.json() == batch
        assert batch["snapshot"]["neural"]["updates"] == 1
        event = batch["events"][0]
        assert batch["snapshot"]["q"][event["state"][0]*9 + event["state"][1]][event["action"]] == event["q_after"]


@pytest.mark.parametrize("maze", ["switchback", "crossroads", "courtyard"])
def test_network_predictions_stay_finite_in_each_environment(maze):
    trainer = Trainer(Configuration(algorithm="neural", maze=maze, alpha=0.1))
    for _ in range(30):
        trainer.advance(8)
    assert np.isfinite(trainer.q).all()
    assert trainer.snapshot().neural.updates == trainer.total_steps


def test_default_neural_switchback_experiment_learns_a_successful_policy():
    trainer = Trainer(Configuration(algorithm="neural", alpha=0.1, episodes=300,
                                    max_steps=160, epsilon_decay=0.99))
    while not trainer.done:
        trainer.advance(8)
    assert sum(episode.success for episode in trainer.history[-20:]) >= 18
    position, seen = trainer.start, set()
    directions = ((-1, 0), (0, 1), (1, 0), (0, -1))
    while position != trainer.goal:
        assert position not in seen
        seen.add(position)
        dy, dx = directions[int(trainer.values(position).argmax())]
        r, c = position[0]+dy, position[1]+dx
        assert 0 <= r < 8 and 0 <= c < 9 and trainer.rows[r][c] != "#"
        position = r, c
