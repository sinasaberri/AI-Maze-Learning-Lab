import { ArrowRight, BookOpen, Coins, Footprints, ShieldX } from 'lucide-react'
import { actionIcons } from './actions'
import { actionNames, bestActions, coordinate, equals, fixed, signed, stateIndex } from './lab'
import { lessonPhases } from './lesson'
import type { Lesson, LessonPhase } from './lesson'

export default function LearningStory({
  lesson,
  running,
  onPhase,
  hasProgress,
  neural,
}: {
  lesson: Lesson | null
  running: boolean
  onPhase: (phase: LessonPhase) => void
  hasProgress: boolean
  neural: boolean
}) {
  const event = lesson?.event
  const phase = lesson?.phase ?? 0
  const blocked = !!event && equals(event.state, event.next_state)
  const Icon = event
    ? phase === 1
      ? event.reward > 0
        ? Coins
        : blocked
          ? ShieldX
          : Footprints
      : actionIcons[event.action]
    : BookOpen
  const change = event ? event.q_after - event.q_before : 0
  const tied = lesson
    ? bestActions(lesson.before.q[stateIndex(lesson.event.state)]).length > 1
    : false
  const title = !event
    ? hasProgress
      ? 'Look closely at the next move.'
      : 'Start with one move.'
    : phase === 0
      ? `${coordinate(event.state)}: choose ${actionNames[event.action].toLowerCase()}.`
      : phase === 1
        ? event.reward > 0
          ? 'The goal coin gives positive feedback.'
          : blocked
            ? 'That move is blocked.'
            : 'One move, a small cost.'
        : change > 0
          ? 'This move looks more promising.'
          : change < 0
            ? 'This move looks less promising.'
            : 'The estimate already matches.'
  const description = !event
    ? `${hasProgress ? 'The model already has experience.' : neural ? 'Random starting weights contain no learned route.' : 'The agent knows no route.'} Explain a move to follow its choice, the feedback, and ${neural ? 'the weights it adjusts' : 'the one memory it changes'}.`
    : phase === 0
      ? event.explored
        ? `Exploration: a random direction, with a ${Math.round(event.epsilon * 100)}% chance of exploring. It can try a move even when its estimate is poor.`
        : `Exploitation: use a highest-valued direction in this cell.${tied ? ' Several directions tie; training chooses randomly between them.' : ''}`
      : phase === 1
        ? `${coordinate(event.state)} → ${coordinate(event.next_state)}. ${event.reward > 0 ? 'Collecting the goal coin earns +1 and ends the episode.' : blocked ? 'A wall or boundary keeps it in the same cell and costs −0.12.' : 'An open step costs −0.03, so long routes add up to a larger cost.'}${event.terminal && event.reward <= 0 ? ' The move limit cuts this attempt short; the next-state estimate still contributes to learning.' : ''} The memory has not changed on screen yet.`
        : neural
          ? `Feedback for ${actionNames[event.action].toLowerCase()} at ${coordinate(event.state)} adjusts the network’s weights through backpropagation. The chosen prediction changes from ${fixed(event.q_before, 4)} to ${fixed(event.q_after, 4)}. Shared weights can change other predictions too.`
          : `Only ${actionNames[event.action].toLowerCase()} at ${coordinate(event.state)} changes. ${change === 0 ? 'No correction is needed this time.' : `The old estimate moves ${Math.round((lesson?.after.config.alpha ?? 0) * 100)}% toward the new target.`} Next time, the agent can use this revised estimate; exploration can still choose another direction.`
  return (
    <section className="learning-story" aria-label="One decision, explained">
      <div className="story-heading">
        <span className="section-kicker">ONE MOVE, THREE MOMENTS</span>
        <span className="mono small muted">
          {event ? `Ep ${event.episode} · Move ${event.step}` : 'Guided playback'}
        </span>
      </div>
      <div className="story-phases" role="group" aria-label="Replay moments of this decision">
        {lessonPhases.map((name, index) => (
          <button
            key={name}
            disabled={!lesson}
            aria-pressed={!!lesson && phase === index}
            onClick={() => onPhase(index as LessonPhase)}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            {name}
            {lesson && phase > index && (
              <span className="phase-done" aria-label="shown">
                ✓
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="story-content" aria-live={running ? 'off' : 'polite'} aria-atomic="true">
        <div className={`story-signal ${event?.explored && phase === 0 ? 'explore' : ''}`}>
          <Icon aria-hidden="true" />
          <span>
            {!event
              ? hasProgress
                ? 'Continue your experiment'
                : neural
                  ? 'Random initial weights'
                  : 'Blank memory'
              : phase === 0
                ? event.explored
                  ? 'Explore'
                  : 'Use memory'
                : phase === 1
                  ? `${signed(event.reward)} reward`
                  : 'Memory updated'}
          </span>
        </div>
        <h3>{title}</h3>
        <p>{description}</p>
        {event && phase === 2 && (
          <div
            className="memory-change"
            aria-label="The action estimate before and after this experience"
          >
            <span>
              <small>Before</small>
              <b>{fixed(event.q_before, 4)}</b>
            </span>
            <ArrowRight aria-hidden="true" />
            <span className="memory-after">
              <small>After</small>
              <b>{fixed(event.q_after, 4)}</b>
            </span>
            <span className="memory-difference">{signed(change, 4)} change</span>
          </div>
        )}
      </div>
      <p className="story-footnote">
        {lesson
          ? 'Replay any moment above. The same experience is shown; replay does not train again.'
          : 'Use the next button for each moment, or press Start training to play automatically.'}
      </p>
    </section>
  )
}
