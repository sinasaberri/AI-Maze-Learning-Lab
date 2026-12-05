import { Bot, Coins, Focus, Route, ScanEye, ShieldX, Footprints } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import type { Lesson } from './lesson'
import type { Experiment, Position, Snapshot } from './protocol'
import { actionIcons } from './actions'
import RewardFeedback from './RewardFeedback'
import Help from './Help'
import { episodeFeedback, rewardKind } from './rewards'
import {
  bestActions,
  coordinate,
  equals,
  previewPolicy,
  shortestPath,
  signed,
  stateIndex,
  tilePosition,
} from './lab'

const overlays = ['Trail', 'Q-values', 'Policy'] as const
type Overlay = (typeof overlays)[number]
const overlayDescriptions: Record<Overlay, string> = {
  Trail:
    'The line follows the current episode. Select a cell to inspect what the agent has learned there.',
  'Q-values':
    'Each cell shows its best action value. Positive is teal; negative is rose. Values estimate future return, not probability.',
  Policy:
    'Arrows show highest-valued actions, including ties. A dot means all four values are still zero.',
}
const outcomes = {
  goal: 'Goal reached',
  loop: 'Policy gets stuck in a loop',
  unlearned: 'Reached an unlearned state',
  limit: 'Step limit reached',
}
const keyOffsets: Partial<Record<string, Position>> = {
  ArrowUp: [-1, 0],
  ArrowRight: [0, 1],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
}

export default function Maze({
  experiment,
  snapshot,
  selected,
  onSelect,
  onPreviewChange,
  running,
  busy,
  lesson,
  explaining,
  story,
  controls,
  network,
}: {
  experiment: Experiment
  snapshot: Snapshot | null
  selected: Position | null
  onSelect: (position: Position | null) => void
  onPreviewChange: (position: Position | null) => void
  running: boolean
  busy: boolean
  lesson: Lesson | null
  explaining: boolean
  story: ReactNode
  controls: ReactNode
  network: ReactNode
}) {
  const [view, setView] = useState<'maze' | 'network'>('maze')
  const [overlay, setOverlay] = useState<Overlay>('Trail')
  const [reference, setReference] = useState(false)
  const [previewSource, setPreviewSource] = useState<Snapshot | null>(null)
  const [frame, setFrame] = useState(0)
  const buttons = useRef(new Map<number, HTMLButtonElement>())
  const shortest = useMemo(() => shortestPath(experiment), [experiment])
  const preview = useMemo(
    () => (snapshot && previewSource === snapshot ? previewPolicy(experiment, snapshot) : null),
    [experiment, snapshot, previewSource],
  )
  const playing = !!preview && frame < preview.route.length - 1
  const agent = preview
    ? preview.route[Math.min(frame, preview.route.length - 1)]
    : (snapshot?.state ?? tilePosition(experiment, 'S'))
  const active = selected ?? agent
  const trail = preview ? preview.route.slice(0, frame + 1) : (snapshot?.trail ?? [agent])
  const visited = new Set(trail.map(stateIndex))
  const teaching = explaining && lesson && !preview ? lesson : null
  const feedback = episodeFeedback(snapshot, teaching)
  const reward = !preview ? feedback.event : null
  const kind = reward ? rewardKind(reward) : null
  const collected = preview ? equals(agent, tilePosition(experiment, 'G')) : kind === 'goal'
  const points = (route: Position[]) =>
    route.map(([r, c]) => `${c * 100 + 50},${r * 100 + 50}`).join(' ')

  useEffect(() => {
    onPreviewChange(preview ? agent : null)
  }, [preview, agent, onPreviewChange])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setFrame((value) => value + 1), 190)
    return () => window.clearTimeout(timer)
  }, [playing, frame, preview])

  function move(event: KeyboardEvent, [row, column]: Position) {
    const offset = keyOffsets[event.key]
    if (!offset) return
    event.preventDefault()
    let next: Position = [row + offset[0], column + offset[1]]
    while (experiment.rows[next[0]]?.[next[1]] === '#')
      next = [next[0] + offset[0], next[1] + offset[1]]
    if (!experiment.rows[next[0]]?.[next[1]]) return
    onSelect(next)
    buttons.current.get(stateIndex(next))?.focus()
  }

  return (
    <section className="panel maze-panel" aria-labelledby="maze-heading">
      <div className="panel-heading maze-heading">
        <div>
          <span className="section-kicker">THE ENVIRONMENT</span>
          <h2 id="maze-heading">
            {experiment.name}{' '}
            <span className="muted">
              {view === 'network' ? '/ the learner' : '/ the environment'}
            </span>
          </h2>
        </div>
        <span className="token">9 × 8</span>
      </div>
      {network && (
        <div className="environment-views" role="group" aria-label="Training visualization">
          <button aria-pressed={view === 'maze'} onClick={() => setView('maze')}>
            Maze
          </button>
          <button aria-pressed={view === 'network'} onClick={() => setView('network')}>
            Neural network
          </button>
        </div>
      )}
      {view === 'network' && (
        <div className="mobile-story neural-mobile-story">
          {story}
          {controls}
        </div>
      )}
      <div className="board-toolbar" hidden={view !== 'maze'}>
        <div className="segmented" role="group" aria-label="Maze overlay">
          {overlays.map((label) => (
            <button key={label} aria-pressed={overlay === label} onClick={() => setOverlay(label)}>
              {label}
            </button>
          ))}
        </div>
        <Help label="Map views">
          Trail shows the path in this attempt. Q-values show estimated future return, not
          probability. Policy arrows show the best estimated directions, including exact ties.
          Selecting a cell only inspects memory.
        </Help>
        <button
          className="text-button reference-toggle"
          aria-label={reference ? 'Hide reference' : 'Show shortest-path reference'}
          aria-pressed={reference}
          onClick={() => setReference((value) => !value)}
        >
          <Route aria-hidden="true" />
          <span>{reference ? 'Hide reference' : 'Shortest path'}</span>
        </button>
      </div>
      <div hidden={view !== 'maze'}>
        <div className="maze-mission">
          <span className="mission-coin">
            <Coins aria-hidden="true" />
          </span>
          <div>
            <h3>Find the coin. Learn the way.</h3>
            <p>Choose → try → learn. Each move gives real feedback.</p>
          </div>
        </div>
        <div
          className={`board-stage${preview ? ' previewing' : ''}`}
          data-phase={teaching?.phase}
          data-reward={kind}
          data-blocked={
            teaching ? equals(teaching.event.state, teaching.event.next_state) : undefined
          }
        >
          <div className="board-label">
            <span>
              {preview
                ? 'POLICY TEST · NO LEARNING'
                : teaching
                  ? `${['01 CHOOSE A DIRECTION', '02 RECEIVE FEEDBACK', '03 UPDATE THE MEMORY'][teaching.phase]}`
                  : 'LIVE TRAINING ENVIRONMENT'}
            </span>
            <span className="board-live-dot" aria-hidden="true" />
          </div>
          <div
            className="episode-hud"
            aria-label={preview ? 'Policy test progress' : 'Current episode progress'}
          >
            <div>
              <span>{preview ? 'FROZEN POLICY' : `EPISODE ${feedback.episode}`}</span>
              <strong>
                {preview
                  ? playing
                    ? 'Testing route'
                    : 'Test finished'
                  : feedback.complete
                    ? 'Episode finished'
                    : 'The coin is waiting'}
              </strong>
            </div>
            <div>
              <span>{preview ? 'TEST MOVES' : 'MOVES'}</span>
              <strong>{preview ? frame : feedback.moves}</strong>
            </div>
            {!preview && (
              <div>
                <span>EPISODE RETURN</span>
                <strong className={feedback.total < 0 ? 'score-negative' : 'score-positive'}>
                  {signed(feedback.total)}
                </strong>
              </div>
            )}
          </div>
          <div className="maze-coordinates">
            <div className="x-axis" aria-hidden="true">
              {'ABCDEFGHI'.split('').map((letter) => (
                <span key={letter}>{letter}</span>
              ))}
            </div>
            <div className="y-axis" aria-hidden="true">
              {experiment.rows.map((_, row) => (
                <span key={row}>{row + 1}</span>
              ))}
            </div>
            <div
              className="maze-grid"
              role="group"
              aria-label="Maze cells. Use arrow keys to select a cell; this does not move the training agent."
            >
              <svg className="trail-lines" viewBox="0 0 900 800" aria-hidden="true">
                {reference && <polyline className="reference-line" points={points(shortest)} />}
                {(overlay === 'Trail' || preview) && (
                  <polyline className="trail-line" points={points(trail)} />
                )}
                {teaching && (
                  <line
                    className={`decision-line ${teaching.phase === 0 ? 'choosing' : ''}`}
                    x1={teaching.event.state[1] * 100 + 50}
                    y1={teaching.event.state[0] * 100 + 50}
                    x2={
                      (teaching.event.state[1] + [0, 1, 0, -1][teaching.event.action] * 0.65) *
                        100 +
                      50
                    }
                    y2={
                      (teaching.event.state[0] + [-1, 0, 1, 0][teaching.event.action] * 0.65) *
                        100 +
                      50
                    }
                  />
                )}
              </svg>
              {experiment.rows.flatMap((line, row) =>
                Array.from(line, (tile, column) => {
                  const position: Position = [row, column]
                  const index = stateIndex(position)
                  const values = snapshot?.q[index] ?? [0, 0, 0, 0]
                  const best = Math.max(...values)
                  const known = values.some((value) => value !== 0)
                  const isAgent = equals(agent, position)
                  const isSelected = selected !== null && equals(selected, position)
                  const isLearning = !!teaching && equals(teaching.event.state, position)
                  const isVisited = visited.has(index) && (overlay === 'Trail' || !!preview)
                  const shade =
                    overlay === 'Q-values' && known
                      ? ({
                          '--heat': `${Math.min(Math.abs(best) * 75 + 12, 78)}%`,
                          '--heat-color':
                            best < 0 ? 'var(--heat-negative)' : 'var(--heat-positive)',
                        } as CSSProperties)
                      : undefined
                  if (tile === '#')
                    return <div key={index} className="cell wall" aria-hidden="true" />
                  const name = [
                    coordinate(position),
                    tile === 'S' ? 'start' : tile === 'G' ? 'goal coin, +1 reward' : 'open',
                    isAgent ? 'agent' : null,
                    overlay === 'Q-values' ? `best Q ${best.toFixed(3)}` : null,
                  ]
                    .filter(Boolean)
                    .join(', ')
                  return (
                    <button
                      key={index}
                      ref={(button) => {
                        if (button) buttons.current.set(index, button)
                        else buttons.current.delete(index)
                      }}
                      className={`cell${tile === 'S' ? ' start' : ''}${tile === 'G' ? ` goal${collected ? ' collected' : ''}` : ''}${isVisited ? ' visited' : ''}${isAgent ? ' agent' : ''}${isSelected ? ' selected' : ''}${isLearning ? ` learning-cell phase-${teaching.phase}` : ''}`}
                      aria-label={name}
                      aria-pressed={isSelected}
                      tabIndex={equals(active, position) ? 0 : -1}
                      style={shade}
                      onClick={() => onSelect(position)}
                      onKeyDown={(event) => move(event, position)}
                    >
                      {tile === 'G' ? (
                        <span className="goal-coin" aria-hidden="true">
                          <span>1</span>
                        </span>
                      ) : overlay === 'Policy' && known ? (
                        <span className="policy-arrows">
                          {bestActions(values).map((action) => {
                            const Icon = actionIcons[action]
                            return <Icon key={action} aria-hidden="true" />
                          })}
                        </span>
                      ) : overlay === 'Q-values' && known ? (
                        <span className="heat-value">{best.toFixed(2)}</span>
                      ) : tile === 'S' ? (
                        <span className="start-letter">S</span>
                      ) : (
                        <span className="cell-dot" />
                      )}
                      {isLearning && teaching.phase === 2 && (
                        <span className="cell-update" key={`${teaching.after.total_steps}`}>
                          {teaching.event.q_after.toFixed(2)}
                        </span>
                      )}
                    </button>
                  )
                }),
              )}
              <span
                className="moving-agent"
                aria-hidden="true"
                style={
                  {
                    '--agent-column': agent[1],
                    '--agent-row': agent[0],
                    '--bump-x': `${lesson ? [0, 1, 0, -1][lesson.event.action] * 5 : 0}px`,
                    '--bump-y': `${lesson ? [-1, 0, 1, 0][lesson.event.action] * 5 : 0}px`,
                  } as CSSProperties
                }
              >
                <span className="agent-marker">
                  <Bot />
                </span>
              </span>
              {reward && (
                <span
                  key={`${reward.episode}-${reward.step}`}
                  className={`map-reward ${kind}`}
                  aria-hidden="true"
                  style={
                    {
                      '--reward-column': reward.next_state[1],
                      '--reward-row': reward.next_state[0],
                    } as CSSProperties
                  }
                >
                  {kind === 'goal' ? <Coins /> : kind === 'blocked' ? <ShieldX /> : <Footprints />}
                  {signed(reward.reward)}
                </span>
              )}
            </div>
          </div>
          <div className="board-bottom">
            <span>
              START <strong>A1</strong>
            </span>
            <span>
              <Coins aria-hidden="true" /> COIN <strong>I8 · +1.00</strong>
            </span>
          </div>
        </div>
      </div>
      <div hidden={view !== 'network'}>{network}</div>
      {view === 'maze' && (
        <div className="mobile-story">
          {controls}
          {story}
        </div>
      )}
      {view === 'maze' && !preview && (
        <RewardFeedback feedback={feedback} choosing={teaching?.phase === 0} running={running} />
      )}
      <div className="maze-footer">
        <ul className="legend" aria-label="Maze legend">
          <li>
            <Bot aria-hidden="true" />
            Agent
          </li>
          <li>
            <Coins aria-hidden="true" />
            Goal coin
          </li>
          <li>
            <span className="legend-wall" />
            Wall
          </li>
          {overlay === 'Q-values' ? (
            <li>
              <span className="legend-negative" />
              Negative Q
            </li>
          ) : (
            <li>
              <span className="legend-visited" />
              Trail
            </li>
          )}
        </ul>
        <button className="text-button" onClick={() => onSelect(null)} disabled={selected === null}>
          <Focus aria-hidden="true" />
          {explaining ? 'Follow decision' : 'Follow agent'}
        </button>
      </div>
      <p className="overlay-hint">
        {overlayDescriptions[overlay]}
        {snapshot?.config.algorithm === 'neural' &&
          ' In neural mode these are network predictions. Random initial weights make non-zero predictions even before training.'}
        {reference &&
          ` Dashed path: ${shortest.length - 1} moves, computed from the map. The learner never receives this route.`}
      </p>
      <div className="policy-test">
        <div>
          <h3>
            What has it actually learned?{' '}
            <Help label="Frozen policy test">
              The agent follows its current highest action estimates from the start. No random
              exploration, weight updates or training RNG changes occur. A loop means this captured
              policy cannot finish this test.
            </Help>
          </h3>
          <p>
            {running || busy
              ? 'Pause training to test the frozen model.'
              : 'Run from the start with exploration off. Q-values stay unchanged.'}
          </p>
        </div>
        <button
          className="button secondary"
          disabled={!snapshot || running || busy || playing}
          onClick={() => {
            const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            setFrame(
              reduceMotion && snapshot ? previewPolicy(experiment, snapshot).route.length - 1 : 0,
            )
            setPreviewSource(snapshot)
          }}
        >
          <ScanEye aria-hidden="true" />
          {playing ? 'Testing…' : 'Test policy'}
        </button>
      </div>
      {preview && (
        <div
          className={`preview-result ${preview.outcome === 'goal' ? 'success' : ''}`}
          role="status"
        >
          <strong>{playing ? `Testing · ${frame} moves` : outcomes[preview.outcome]}</strong>
          <span>
            {playing
              ? 'Following the highest Q-value at every state.'
              : `${preview.route.length - 1} moves · map minimum ${shortest.length - 1}. ${preview.outcome === 'goal' ? 'Try comparing this route with the reference.' : 'Keep training, or increase exploration in Settings.'}`}
          </span>
          {preview.ties && (
            <small>
              Preview breaks ties in Up / Right / Down / Left order; training breaks ties randomly.
            </small>
          )}
          <button className="text-button" onClick={() => setPreviewSource(null)}>
            Back to training view
          </button>
        </div>
      )}
    </section>
  )
}
