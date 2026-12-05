import { BrainCircuit, Shuffle, Sparkles } from 'lucide-react'
import type { Experiment, Position, Snapshot } from './protocol'
import type { Lesson } from './lesson'
import { actionIcons } from './actions'
import Help from './Help'
import {
  actionNames,
  bestActions,
  coordinate,
  equals,
  fixed,
  signed,
  stateIndex,
  tilePosition,
} from './lab'

export default function Inspector({
  snapshot,
  selected,
  previewPosition,
  experiment,
  lesson,
}: {
  snapshot: Snapshot | null
  selected: Position | null
  previewPosition: Position | null
  experiment: Experiment | undefined
  lesson: Lesson | null
}) {
  const position = selected ?? previewPosition ?? lesson?.event.state ?? snapshot?.state ?? [0, 0]
  const event = snapshot?.last
  const neural = snapshot?.config.algorithm === 'neural'
  const values = snapshot?.q[stateIndex(position)] ?? [0, 0, 0, 0]
  const best = bestActions(values)
  const known = values.some((value) => value !== 0)
  const isGoal = !!experiment && equals(position, tilePosition(experiment, 'G'))
  const scale = Math.max(0.05, ...values.map(Math.abs))
  const blocked = !!event && equals(event.state, event.next_state)
  const outcome = !event
    ? 'Explain a move. Follow one decision from action to reward to a new estimate.'
    : event.terminal
      ? event.reward > 0
        ? 'Goal reached. This episode ends with a +1 reward.'
        : 'Step limit reached. The episode ends here.'
      : blocked
        ? 'A wall or boundary blocked the move. The state stays the same.'
        : 'An open move costs a little, encouraging shorter routes.'
  return (
    <aside className="panel inspector" aria-labelledby="inspect-heading">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">THE AGENT’S NOTEBOOK</span>
          <h2 id="inspect-heading">Four estimates. One decision.</h2>
        </div>
        <Help label="Action values">
          Each number estimates the discounted sum of future rewards after choosing that direction.
          Higher is more promising. These values can be negative and are not probabilities.
        </Help>
      </div>
      <div className="inspector-body">
        <div className="inspector-caption">
          <h3>
            Action values at <span className="token">{coordinate(position)}</span>
          </h3>
          <span className="small muted">
            {selected
              ? 'Selected cell'
              : previewPosition
                ? 'Policy test'
                : lesson
                  ? 'Cell where the decision was made'
                  : 'Following agent'}
          </span>
        </div>
        <div className="action-values">
          {values.map((value, index) => {
            const Icon = actionIcons[index]
            return (
              <div
                key={index}
                className={`action-value${known && !isGoal && best.includes(index) ? ' best' : ''}${lesson && equals(position, lesson.event.state) && index === lesson.event.action ? ' chosen-action' : ''}`}
              >
                <span>
                  <Icon aria-hidden="true" />
                  {actionNames[index]}
                </span>
                <span className="value-track" aria-hidden="true">
                  <i
                    style={{
                      width: `${(Math.abs(value) / scale) * 50}%`,
                      left: value < 0 ? `${50 - (Math.abs(value) / scale) * 50}%` : '50%',
                    }}
                  />
                </span>
                <strong>{fixed(value, 4)}</strong>
              </div>
            )
          })}
        </div>
        <p className="value-explainer">
          {isGoal
            ? 'Terminal goal state. The episode ends here; the agent chooses no further action.'
            : known
              ? `${best.map((action) => actionNames[action]).join(' / ')} ${best.length > 1 ? 'tie for the best estimate' : 'has the best estimate'}. Higher means a better expected return.`
              : 'All values start at zero. The agent has no preferred move here yet.'}
          {neural &&
            ' These are network predictions, including in cells not yet visited. Non-zero values alone do not mean the model has learned.'}
        </p>
        {lesson && (
          <p className="notebook-caption">
            {previewPosition
              ? 'Policy test: these estimates are frozen. The decision details describe the last training experience.'
              : !equals(position, lesson.event.state)
                ? 'Inspecting another cell. Use Follow decision to return to the cell where this experience updates memory.'
                : lesson.phase < 2
                  ? 'These are the estimates before this experience. Watch the chosen row change in Update.'
                  : neural
                    ? 'Feedback targets the highlighted action. Updating shared weights can also change other action values and other cells.'
                    : 'This experience updates only the highlighted row. The other values stay the same.'}
          </p>
        )}
        <details className="technical-details">
          <summary>
            Decision details & {neural ? 'neural learning maths' : 'Q-learning maths'}
          </summary>
          <div className="inspector-caption update-title">
            <h3>Latest training decision</h3>
            <span className="small muted">
              {event ? `Ep ${event.episode} · Step ${event.step}` : 'Waiting for a step'}
            </span>
          </div>
          {event ? (
            <>
              <div className={`decision-badge ${event.explored ? 'explore' : 'exploit'}`}>
                {event.explored ? <Shuffle aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                <strong>{event.explored ? 'Explore' : 'Exploit'}</strong>
                <span>{event.explored ? 'a random action' : 'a highest-valued action'}</span>
              </div>
              <div className="transition-strip">
                <span>
                  <small>STATE</small>
                  <strong>{coordinate(event.state)}</strong>
                </span>
                <span>
                  <small>ACTION</small>
                  <strong>{actionNames[event.action]}</strong>
                </span>
                <span>
                  <small>NEXT STATE</small>
                  <strong>{coordinate(event.next_state)}</strong>
                </span>
                <span className={event.reward > 0 ? 'positive' : 'negative'}>
                  <small>REWARD</small>
                  <strong>{signed(event.reward)}</strong>
                </span>
              </div>
            </>
          ) : (
            <div className="decision-placeholder">
              <Shuffle aria-hidden="true" />A decision will appear here.
            </div>
          )}
          <p className="decision-explainer">{outcome}</p>
          <div className="q-update">
            <div className="inspector-caption">
              <h3>{neural ? 'Shared weights get updated' : 'One Q-value gets updated'}</h3>
              <span className="token">
                {event ? `${coordinate(event.state)} · ${actionNames[event.action]}` : 'Q(s, a)'}
              </span>
            </div>
            {neural ? (
              <p className="symbolic-formula">
                θ<sub>new</sub> = θ<sub>old</sub> − α × ∇Huber(Q, target)
                <br />
                Backpropagation changes the weights; the target is held fixed.
              </p>
            ) : (
              <p className="symbolic-formula">
                Q<sub>new</sub> = Q<sub>old</sub> + <b>α</b> × (target − Q<sub>old</sub>)
              </p>
            )}
            {neural ? (
              <div className="memory-change">
                <span>
                  <small>Prediction before</small>
                  <b>{fixed(event?.q_before, 4)}</b>
                </span>
                <span aria-hidden="true">→</span>
                <span>
                  <small>Prediction after</small>
                  <b>{fixed(event?.q_after, 4)}</b>
                </span>
              </div>
            ) : (
              <div
                className="numeric-formula"
                aria-label="Q-learning numeric update, rounded to four decimal places"
              >
                <span>
                  {fixed(event?.q_before, 4)}
                  <small>old estimate</small>
                </span>
                <b>+</b>
                <span>
                  {fixed(snapshot?.config.alpha)}
                  <small>learning rate</small>
                </span>
                <b>×</b>
                <span>
                  {fixed(event?.td_error, 4)}
                  <small>TD error</small>
                </span>
                <b>≈</b>
                <span className="result">
                  {fixed(event?.q_after, 4)}
                  <small>new estimate</small>
                </span>
              </div>
            )}
            <p className="target-formula">
              {event
                ? event.terminal && !event.truncated
                  ? `Terminal target = reward = ${fixed(event.td_target, 3)}. No future value is added.`
                  : `Target ${fixed(event.td_target, 3)} = reward ${signed(event.reward)} + γ ${fixed(snapshot?.config.gamma)} × best next-state Q.`
                : 'Target = reward + γ × best next-state Q. At the goal, target = reward. A move-limit cutoff keeps the future-value term.'}
            </p>
          </div>
        </details>
        <div className="learning-principle">
          <span className="section-kicker">HOW THE ROUTE GETS LEARNED</span>
          <h3>A good next move gives this move value.</h3>
          <p>
            The target combines the reward now with the best estimate in the next cell. After
            reaching the goal, later experiences can carry that value back along the route.
          </p>
          {lesson && (
            <div className="target-breakdown">
              <span>
                <small>Reward now</small>
                <b>{signed(lesson.event.reward)}</b>
              </span>
              <span aria-hidden="true">+</span>
              <span>
                <small>Future, discounted</small>
                <b>
                  {lesson.event.terminal && !lesson.event.truncated
                    ? '0.0000'
                    : fixed(
                        lesson.after.config.gamma *
                          Math.max(...lesson.before.q[stateIndex(lesson.event.next_state)]),
                        4,
                      )}
                </b>
              </span>
              <span aria-hidden="true">≈</span>
              <span>
                <small>Target</small>
                <b>{fixed(lesson.event.td_target, 4)}</b>
              </span>
            </div>
          )}
          {lesson?.event.terminal && (
            <p>
              {lesson.event.truncated
                ? 'The move limit cuts this attempt short; it is not the goal. The target still includes the next cell’s estimated value.'
                : 'The goal is terminal, so this target includes only the immediate reward.'}
            </p>
          )}
          <p className="learning-caution">
            Learning is uneven. Exploration still tries other moves; one good episode does not mean
            every route is learned.
          </p>
        </div>
      </div>
    </aside>
  )
}
