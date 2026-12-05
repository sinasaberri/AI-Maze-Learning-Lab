import { equals } from './lab'
import type { Lesson } from './lesson'
import type { Snapshot, Transition } from './protocol'

export type RewardKind = 'goal' | 'step' | 'blocked'

export function rewardKind(event: Transition): RewardKind {
  return event.reward > 0 ? 'goal' : equals(event.state, event.next_state) ? 'blocked' : 'step'
}

// A terminal checkpoint resets its counters. Explain playback also holds the old
// checkpoint until Update. Keep the score tied to the experience being shown.
export function episodeFeedback(snapshot: Snapshot | null, lesson: Lesson | null) {
  if (lesson) {
    const { before, event, phase } = lesson
    const previousReturn = event.step === 1 ? 0 : before.episode_reward
    return {
      episode: event.episode,
      moves: event.step - (phase === 0 ? 1 : 0),
      total: previousReturn + (phase === 0 ? 0 : event.reward),
      complete: phase > 0 && event.terminal,
      event: phase === 0 ? null : event,
    }
  }
  const event = snapshot?.last ?? null
  const finished = event?.terminal
    ? snapshot?.history.find((item) => item.episode === event.episode)
    : null
  return {
    episode: event?.episode ?? 1,
    moves: event?.step ?? 0,
    total: finished?.reward ?? snapshot?.episode_reward ?? 0,
    complete: !!event?.terminal,
    event,
  }
}
