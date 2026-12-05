import { describe, expect, it } from 'vitest'
import { episodeFeedback } from '../src/rewards'
import { freshSnapshot, move } from './fixtures'
import type { Lesson } from '../src/lesson'

describe('visible episode rewards', () => {
  it('reveals feedback at Try and keeps the same return at Update', () => {
    const before = freshSnapshot()
    before.episode_reward = -0.12
    const event = { ...move, step: 2 }
    const lesson: Lesson = { before, after: freshSnapshot(), event, phase: 0 }
    expect(episodeFeedback(before, lesson)).toMatchObject({ moves: 1, total: -0.12, event: null })
    const tried = episodeFeedback(before, { ...lesson, phase: 1 })
    expect(tried.moves).toBe(2)
    expect(tried.total).toBeCloseTo(-0.15)
    expect(tried.event).toBe(event)
    expect(episodeFeedback(lesson.after, { ...lesson, phase: 2 })).toEqual(tried)
  })

  it.each([
    { reward: 1, success: true, total: 0.58 },
    { reward: -0.12, success: false, total: -0.54 },
  ])(
    'keeps the terminal return after the trainer resets counters ($success)',
    ({ reward, success, total }) => {
      const snapshot = freshSnapshot()
      snapshot.completed = 1
      snapshot.last = { ...move, reward, step: 15, terminal: true }
      snapshot.history = [{ episode: 1, steps: 15, reward: total, success }]
      const original = structuredClone(snapshot)
      expect(episodeFeedback(snapshot, null)).toMatchObject({
        episode: 1,
        moves: 15,
        total,
        complete: true,
      })
      expect(snapshot).toEqual(original)
    },
  )

  it('includes the final coin immediately at Try before terminal counters are committed on screen', () => {
    const before = freshSnapshot()
    before.episode_reward = -0.42
    const event = { ...move, reward: 1, step: 15, terminal: true }
    const feedback = episodeFeedback(before, { before, after: freshSnapshot(), event, phase: 1 })
    expect(feedback.total).toBeCloseTo(0.58)
    expect(feedback.complete).toBe(true)
  })

  it('starts the next episode with no reward or move from the previous episode', () => {
    const before = freshSnapshot()
    before.last = { ...move, reward: 1, terminal: true }
    before.history = [{ episode: 1, steps: 15, reward: 0.58, success: true }]
    const lesson: Lesson = {
      before,
      after: freshSnapshot(),
      event: { ...move, episode: 2 },
      phase: 0,
    }
    expect(episodeFeedback(before, lesson)).toMatchObject({
      episode: 2,
      total: 0,
      moves: 0,
      event: null,
      complete: false,
    })
    expect(episodeFeedback(before, { ...lesson, phase: 1 }).total).toBe(-0.03)
  })
})
