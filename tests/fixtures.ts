import type { Config, Experiment, Snapshot, Transition } from '../src/protocol'

export const config: Config = {
  algorithm: 'tabular',
  maze: 'courtyard',
  episodes: 120,
  max_steps: 120,
  alpha: 0.25,
  gamma: 0.95,
  epsilon: 1,
  epsilon_min: 0.05,
  epsilon_decay: 0.96,
  seed: 42,
}
export const experiment: Experiment = {
  id: 'courtyard',
  name: 'Courtyard',
  config,
  rows: [
    'S........',
    '.#######.',
    '.........',
    '.#.....#.',
    '.#.....#.',
    '.#######.',
    '.........',
    '........G',
  ],
}
export function freshSnapshot(): Snapshot {
  return {
    version: 1,
    config: { ...config },
    q: Array.from({ length: 72 }, () => [0, 0, 0, 0]),
    completed: 0,
    wins: 0,
    total_steps: 0,
    episode_steps: 0,
    episode_reward: 0,
    epsilon: 1,
    state: [0, 0],
    trail: [[0, 0]],
    history: [],
    last: null,
    rng: { state: '1', inc: '3', has_uint32: 0, uinteger: 0 },
  }
}

export const move: Transition = {
  state: [0, 0],
  action: 1,
  next_state: [0, 1],
  reward: -0.03,
  q_before: 0,
  q_after: -0.0075,
  td_target: -0.03,
  td_error: -0.03,
  episode: 1,
  step: 1,
  terminal: false,
  explored: true,
  epsilon: 1,
}
