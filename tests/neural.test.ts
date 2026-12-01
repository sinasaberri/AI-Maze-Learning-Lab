import { describe, expect, it } from 'vitest'
import { forward, modelConfig } from '../src/neural'
import { snapshotSchema } from '../src/protocol'
import type { NeuralState } from '../src/protocol'
import { presentLesson } from '../src/lesson'
import { previewPolicy } from '../src/lab'
import { config, experiment, freshSnapshot, move } from './fixtures'

function network(): NeuralState {
  return {
    w1: Array.from({ length: 72 }, () => [0, 0, 0, 0, 0, 0, 0, 0]),
    b1: [0, 0, 0, 0, 0, 0, 0, 0],
    w2: Array.from({ length: 8 }, () => [0, 0, 0, 0]),
    b2: [0, 0, 0, 0],
    updates: 0,
    loss: 0,
  }
}

describe('real neural model presentation and compatibility', () => {
  it('includes the active one-hot row, hidden nonlinearity, and both biases in prediction', () => {
    const weights = network()
    weights.w1[10][2] = 0.4
    weights.b1[2] = 0.1
    weights.w2[2][1] = 2
    weights.b2[1] = 0.3
    const prediction = forward(weights, 10)
    expect(prediction.hidden[2]).toBeCloseTo(0.46211715726, 10)
    expect(prediction.output[1]).toBeCloseTo(1.22423431452, 10)
    expect(prediction.output[0]).toBe(0)
    expect(forward(weights, 0).output[1]).toBeCloseTo(0.49933598925, 10)
  })
  it('loads legacy table checkpoints but rejects a neural mode without valid weights', () => {
    const legacy = JSON.parse(JSON.stringify(freshSnapshot()))
    delete legacy.config.algorithm
    expect(snapshotSchema.parse(legacy).config.algorithm).toBe('tabular')
    legacy.config.algorithm = 'neural'
    expect(snapshotSchema.safeParse(legacy).success).toBe(false)
    legacy.neural = network()
    expect(snapshotSchema.safeParse(legacy).success).toBe(true)
    legacy.neural.updates = 1
    expect(snapshotSchema.safeParse(legacy).success).toBe(false)
  })
  it('holds the old network through Choose and Try and reveals the real network in Update', () => {
    const before = freshSnapshot()
    before.config.algorithm = 'neural'
    before.neural = network()
    const after = structuredClone(before)
    after.neural!.w2[0][1] = 0.125
    after.neural!.updates = 1
    after.total_steps = 1
    const lesson = { before, after, event: move, phase: 0 as const }
    expect(presentLesson(lesson).neural?.w2[0][1]).toBe(0)
    expect(presentLesson({ ...lesson, phase: 1 }).neural?.w2[0][1]).toBe(0)
    expect(presentLesson({ ...lesson, phase: 2 }).neural?.w2[0][1]).toBe(0.125)
    expect(before.neural.w2[0][1]).toBe(0)
  })
  it('evaluates a frozen neural model without interpreting zero outputs as an unseen table cell', () => {
    const saved = freshSnapshot()
    saved.config.algorithm = 'neural'
    saved.neural = network()
    const original = structuredClone(saved)
    expect(previewPolicy(experiment, saved).outcome).toBe('loop')
    expect(saved).toEqual(original)
  })
  it('selects model-specific settings while preserving the maze and seed', () => {
    const neural = modelConfig(config, 'neural')
    expect(neural).toMatchObject({
      algorithm: 'neural',
      maze: config.maze,
      seed: config.seed,
      episodes: 300,
      alpha: 0.1,
    })
    expect(modelConfig(neural, 'tabular')).toMatchObject({
      algorithm: 'tabular',
      episodes: 120,
      alpha: 0.25,
    })
  })
})
