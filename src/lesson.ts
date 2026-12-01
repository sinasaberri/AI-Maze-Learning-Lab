import type { Snapshot, Transition } from './protocol'

export type LessonPhase = 0 | 1 | 2
export interface Lesson {
  before: Snapshot
  after: Snapshot
  event: Transition
  phase: LessonPhase
}

// Presentation only. The committed checkpoint always remains the server's snapshot.
export function presentLesson(lesson: Lesson): Snapshot {
  const { before, after, event, phase } = lesson
  if (phase === 2) return after
  return {
    ...before,
    state: phase === 0 ? event.state : event.next_state,
    trail: phase === 0 ? after.trail.slice(0, -1) : after.trail,
    last: event,
  }
}

export const lessonPhases = ['Choose', 'Try', 'Update'] as const
