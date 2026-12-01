import { describe, expect, it } from 'vitest'
import { presentLesson } from '../src/lesson'
import type { Lesson } from '../src/lesson'
import { freshSnapshot, move } from './fixtures'

describe('educational presentation of a committed experience', () => {
  it('holds the old memory through the move, then reveals exactly the committed update', () => {
    const before = freshSnapshot()
    const after = freshSnapshot()
    after.state = move.next_state
    after.total_steps = 1
    after.q[0][1] = move.q_after
    after.trail.push(move.next_state)
    after.last = move
    const original = structuredClone(after)
    const lesson: Lesson = { before, after, event: move, phase: 0 }
    expect(presentLesson(lesson).state).toEqual(move.state)
    expect(presentLesson(lesson).q[0][1]).toBe(0)
    const tried = presentLesson({ ...lesson, phase: 1 })
    expect(tried.state).toEqual(move.next_state)
    expect(tried.q[0][1]).toBe(0)
    expect(presentLesson({ ...lesson, phase: 2 })).toBe(after)
    expect(after).toEqual(original)
  })

  it('starts a new episode at the start rather than replaying the previous terminal trail', () => {
    const before = freshSnapshot()
    before.state = [7, 8]
    before.trail = [
      [0, 0],
      [7, 8],
    ]
    const after = freshSnapshot()
    after.state = move.next_state
    after.trail = [move.state, move.next_state]
    const view = presentLesson({ before, after, event: move, phase: 0 })
    expect(view.state).toEqual([0, 0])
    expect(view.trail).toEqual([[0, 0]])
  })
})
