import { describe, expect, it } from 'vitest'
import {
  bestActions,
  destination,
  directions,
  equals,
  previewPolicy,
  shortestPath,
  stateIndex,
} from '../src/lab'
import { experiment, freshSnapshot } from './fixtures'

describe('map reference and policy evaluation', () => {
  it('finds a shortest legal route from the environment, independently of the Q-table', () => {
    const route = shortestPath(experiment)
    expect(route[0]).toEqual([0, 0])
    expect(route.at(-1)).toEqual([7, 8])
    expect(route).toHaveLength(16)
    for (let index = 1; index < route.length; index++) {
      expect(experiment.rows[route[index][0]][route[index][1]]).not.toBe('#')
      expect(
        Math.abs(route[index][0] - route[index - 1][0]) +
          Math.abs(route[index][1] - route[index - 1][1]),
      ).toBe(1)
    }
  })
  it('keeps the state unchanged for both walls and map boundaries', () => {
    expect(destination(experiment, [0, 0], 0)).toEqual([0, 0])
    expect(destination(experiment, [0, 1], 2)).toEqual([0, 1])
    expect(destination(experiment, [0, 0], 1)).toEqual([0, 1])
  })
  it('shows exact ties, matching the Python trainer, without inventing near ties', () => {
    expect(bestActions([0, 0, 0, 0])).toEqual([0, 1, 2, 3])
    expect(bestActions([-0.1, 0.2, 0.2, -0.3])).toEqual([1, 2])
    expect(bestActions([0, 1e-12, 0, 0])).toEqual([1])
  })
  it('stops at an unlearned cell instead of presenting an arbitrary route as learned', () => {
    expect(previewPolicy(experiment, freshSnapshot())).toEqual({
      outcome: 'unlearned',
      route: [[0, 0]],
      ties: false,
    })
    const snapshot = freshSnapshot()
    snapshot.q[0][1] = 0.5
    expect(previewPolicy(experiment, snapshot).route).toEqual([
      [0, 0],
      [0, 1],
    ])
    expect(previewPolicy(experiment, snapshot).outcome).toBe('unlearned')
  })
  it('reaches the goal using a frozen policy, ignoring training exploration and preserving all state', () => {
    const snapshot = freshSnapshot()
    const route = shortestPath(experiment)
    route.slice(0, -1).forEach((position, index) => {
      const next = route[index + 1]
      const action = directions.findIndex(([dy, dx]) =>
        equals([position[0] + dy, position[1] + dx], next),
      )
      snapshot.q[stateIndex(position)][action] = 0.5
    })
    const before = structuredClone(snapshot)
    expect(previewPolicy(experiment, snapshot)).toEqual({ outcome: 'goal', route, ties: false })
    expect(snapshot).toEqual(before)
    snapshot.config.max_steps = 10
    expect(previewPolicy(experiment, snapshot).outcome).toBe('limit')
    expect(previewPolicy(experiment, snapshot).route).toHaveLength(11)
  })
  it('detects stuck policies and makes its deterministic tie rule explicit', () => {
    const snapshot = freshSnapshot()
    snapshot.q[0] = [1, 1, 0, 0]
    expect(previewPolicy(experiment, snapshot)).toEqual({
      outcome: 'loop',
      route: [
        [0, 0],
        [0, 0],
      ],
      ties: true,
    })
  })
})
