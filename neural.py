"""A small, inspectable neural action-value function, trained one experience at a time."""
from typing import Annotated

import numpy as np
from pydantic import BaseModel, ConfigDict, Field

Weight = Annotated[float, Field(allow_inf_nan=False, ge=-1000, le=1000)]
Hidden = tuple[Weight, Weight, Weight, Weight, Weight, Weight, Weight, Weight]
Output = tuple[Weight, Weight, Weight, Weight]


class NeuralState(BaseModel):
    model_config = ConfigDict(extra="forbid")
    w1: list[Hidden] = Field(min_length=72, max_length=72)
    b1: Hidden
    w2: list[Output] = Field(min_length=8, max_length=8)
    b2: Output
    updates: int = Field(default=0, ge=0, le=1_000_000)
    loss: float = Field(default=0, ge=0, le=1e8, allow_inf_nan=False)


class NeuralValues:
    """72 one-hot inputs -> 8 tanh units -> 4 linear Q estimates.

    Online semi-gradient Q-learning with Huber loss (delta=1). The bootstrap
    target is held constant during differentiation. No replay or target network;
    this is deliberately called neural Q-learning, rather than DQN.
    """
    def __init__(self, rng: np.random.Generator, state: NeuralState | None = None):
        if state is None:
            self.w1 = rng.normal(0, 0.2, (72, 8))
            self.w2 = rng.normal(0, 0.15, (8, 4))
            self.b1 = np.zeros(8)
            self.b2 = np.zeros(4)
            self.updates = 0
            self.loss = 0.0
        else:
            self.w1, self.b1 = np.array(state.w1), np.array(state.b1)
            self.w2, self.b2 = np.array(state.w2), np.array(state.b2)
            self.updates, self.loss = state.updates, state.loss

    def predictions(self):
        return np.tanh(self.w1 + self.b1) @ self.w2 + self.b2

    def update(self, index: int, action: int, target: float, rate: float):
        hidden = np.tanh(self.w1[index] + self.b1)
        prediction = float(hidden @ self.w2[:, action] + self.b2[action])
        error = target - prediction
        self.loss = float(0.5 * error**2 if abs(error) <= 1 else abs(error) - 0.5)
        correction = float(np.clip(error, -1, 1))
        # Use pre-update weights when differentiating the hidden layer.
        hidden_correction = correction * self.w2[:, action] * (1 - hidden**2)
        self.w2[:, action] += rate * correction * hidden
        self.b2[action] += rate * correction
        self.w1[index] += rate * hidden_correction
        self.b1 += rate * hidden_correction
        self.updates += 1

    def snapshot(self):
        return NeuralState(w1=self.w1.tolist(), b1=self.b1.tolist(),
                           w2=self.w2.tolist(), b2=self.b2.tolist(),
                           updates=self.updates, loss=self.loss)
