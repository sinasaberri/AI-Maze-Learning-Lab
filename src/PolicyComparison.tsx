import { useRef, useState, useEffect } from 'react'
import { ArrowRight, GitCompareArrows } from 'lucide-react'
import { snapshotSchema } from './protocol'
import type { Experiment, Snapshot } from './protocol'
import { previewPolicy, shortestPath, tilePosition } from './lab'
import Help from './Help'

const outcomes = {
  goal: 'Reached the coin',
  loop: 'Stuck in a loop',
  unlearned: 'No preferred move yet',
  limit: 'Move limit reached',
}

export default function PolicyComparison({
  experiment,
  snapshot,
  pause,
  busy,
}: {
  experiment: Experiment
  snapshot: Snapshot | null
  pause: () => void
  busy: boolean
}) {
  const request = useRef<AbortController | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ initial: Snapshot; current: Snapshot } | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function compare() {
    if (!snapshot) return
    pause()
    const current = snapshot
    const controller = new AbortController()
    request.current?.abort()
    request.current = controller
    setPending(true)
    setError('')
    try {
      // This endpoint constructs an independent seeded trainer. It cannot reset the active run.
      const response = await fetch('/api/training/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(current.config),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
      })
      if (!response.ok) throw new Error('Baseline unavailable')
      const initial = snapshotSchema.parse(await response.json())
      setResult({ initial, current })
    } catch {
      if (!controller.signal.aborted)
        setError('Could not load the starting model. Your experiment is safe. Try again.')
    } finally {
      if (!controller.signal.aborted) setPending(false)
    }
  }
  const visible =
    result && snapshot && snapshot.total_steps >= result.current.total_steps ? result : null
  const minimum = shortestPath(experiment).length - 1
  const goal = tilePosition(experiment, 'G')
  const start = tilePosition(experiment, 'S')
  return (
    <section className="panel policy-comparison" aria-labelledby="comparison-heading">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">THE REALITY CHECK</span>
          <h2 id="comparison-heading">Can it find the way on its own?</h2>
          <p>Compare its starting memory with what it knows now.</p>
        </div>
        <Help label="Fair comparison">
          Both models use the same maze and seed. Exploration is off and learning is frozen. Exact
          ties use Up, Right, Down, Left order. One route is a demonstration, not a statistical
          guarantee.
        </Help>
      </div>
      <div className="comparison-actions">
        <button
          className="button secondary"
          onClick={compare}
          disabled={!snapshot || busy || pending}
        >
          <GitCompareArrows aria-hidden="true" />
          {pending ? 'Preparing comparison…' : visible ? 'Compare again' : 'Compare before & now'}
        </button>
        <span>Pauses training. Keeps your progress.</span>
      </div>
      {error && (
        <p className="comparison-error" role="alert">
          {error}
        </p>
      )}
      {visible && (
        <div className="comparison-results" aria-live="polite">
          {[
            { title: 'Before learning', model: visible.initial },
            { title: 'Captured model', model: visible.current },
          ].map(({ title, model }) => {
            const test = previewPolicy(experiment, model)
            return (
              <article className="comparison-card" key={title}>
                <div className="comparison-title">
                  <h3>{title}</h3>
                  <span>{model.total_steps.toLocaleString()} experiences</span>
                </div>
                <svg
                  viewBox="0 0 180 160"
                  role="img"
                  aria-label={`${title}: ${outcomes[test.outcome]}, ${test.route.length - 1} moves`}
                >
                  {experiment.rows.flatMap((row, y) =>
                    Array.from(row, (tile, x) => (
                      <rect
                        key={`${y}-${x}`}
                        x={x * 20 + 1}
                        y={y * 20 + 1}
                        width={18}
                        height={18}
                        rx={2}
                        className={tile === '#' ? 'comparison-wall' : 'comparison-floor'}
                      />
                    )),
                  )}
                  <polyline
                    points={test.route.map(([y, x]) => `${x * 20 + 10},${y * 20 + 10}`).join(' ')}
                  />
                  <circle
                    cx={start[1] * 20 + 10}
                    cy={start[0] * 20 + 10}
                    r={5}
                    className="comparison-start"
                  />
                  <circle
                    cx={goal[1] * 20 + 10}
                    cy={goal[0] * 20 + 10}
                    r={5}
                    className="comparison-goal"
                  />
                </svg>
                <strong className={test.outcome === 'goal' ? 'positive' : ''}>
                  {outcomes[test.outcome]}
                </strong>
                <p>
                  {test.route.length - 1} {test.route.length === 2 ? 'move' : 'moves'}{' '}
                  <ArrowRight aria-hidden="true" /> map minimum {minimum}
                </p>
              </article>
            )
          })}
          <p className="comparison-note">
            Frozen at {visible.current.total_steps.toLocaleString()} experiences. The map minimum is
            a viewer reference; the learner never receives it. Training may be uneven, and neither
            model is guaranteed to improve on every run.
          </p>
        </div>
      )}
    </section>
  )
}
