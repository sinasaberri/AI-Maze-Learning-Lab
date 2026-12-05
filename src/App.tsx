import {
  Activity,
  ChevronDown,
  CircleHelp,
  FlaskConical,
  History,
  Moon,
  Pause,
  Play,
  Radio,
  RotateCcw,
  SkipForward,
  Sun,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { BrowserCheckpoints } from './checkpoints'
import Maze from './Maze'
import { actionIcons } from './actions'
import Inspector from './Inspector'
import Modal from './Modal'
import Settings from './TrainingSettings'
import LearningNotes from './LearningNotes'
import Help from './Help'
import PolicyComparison from './PolicyComparison'
import { actionNames, coordinate, fixed, signed } from './lab'
import type { Config, Position, Snapshot, Transition } from './protocol'
import { TrainingSession } from './training'
import type { Speed } from './training'
import { presentLesson } from './lesson'
import LearningStory from './LearningStory'
import { modelConfig } from './neural'

const Performance = lazy(() => import('./Performance'))
const NeuralNetwork = lazy(() => import('./NeuralNetwork'))
const training = new TrainingSession(new BrowserCheckpoints())
const emptyHistory: Snapshot['history'] = []
const speeds: Speed[] = ['Explain', '1×', '4×', '16×']
const connectionLabels = {
  connecting: 'Connecting',
  connected: 'Trainer connected',
  reconnecting: 'Reconnecting',
  standby: 'Ready on demand',
  offline: 'Trainer offline',
}

function EventFeed({ events }: { events: Transition[] }) {
  return (
    <section className="panel events" aria-labelledby="event-heading">
      <div className="panel-heading">
        <div>
          <span className="section-kicker">THE EXPERIENCE LOG</span>
          <h2 id="event-heading">Every move is feedback.</h2>
        </div>
        <Radio className="section-icon" aria-hidden="true" />
      </div>
      {events.length ? (
        <ol className="event-list">
          {events.map((event) => {
            const Icon = actionIcons[event.action]
            return (
              <li key={`${event.episode}-${event.step}`}>
                <span className={`event-icon ${event.explored ? 'explore' : ''}`}>
                  <Icon aria-hidden="true" />
                </span>
                <span>
                  <strong>
                    {coordinate(event.state)} · {actionNames[event.action]} ·{' '}
                    {coordinate(event.next_state)}
                  </strong>
                  <small>
                    Ep {event.episode} / {event.step} · {event.explored ? 'Explore' : 'Exploit'}
                    {event.terminal ? (event.reward > 0 ? ' · Goal' : ' · Step limit') : ''}
                  </small>
                </span>
                <span className={event.reward > 0 ? 'positive' : 'negative'}>
                  {signed(event.reward)}
                </span>
              </li>
            )
          })}
        </ol>
      ) : (
        <div className="event-empty">
          <History aria-hidden="true" />
          <p>No experiences yet.</p>
          <span>Take a step to create the first one.</span>
        </div>
      )}
    </section>
  )
}

export default function App() {
  const state = useSyncExternalStore(training.subscribe, training.getState)
  const { config, running, connection, lesson } = state
  const snapshot = useMemo(
    () => (lesson ? presentLesson(lesson) : state.snapshot),
    [lesson, state.snapshot],
  )
  const [selected, setSelected] = useState<Position | null>(null)
  const [previewPosition, setPreviewPosition] = useState<Position | null>(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('maze-theme') === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })
  const confirmation = useRef<HTMLDialogElement>(null)
  const [replacement, setReplacement] = useState<Config | null>(null)
  const experiment = state.experiments.find((item) => item.id === config?.maze)
  const complete =
    !!state.snapshot &&
    state.snapshot.completed === config?.episodes &&
    (!lesson || lesson.phase === 2)
  const completed = snapshot?.completed ?? 0
  const recent = snapshot?.history.slice(-20) ?? []
  const recentWins = recent.filter((episode) => episode.success).length
  const epsilon = snapshot?.epsilon ?? config?.epsilon ?? 1

  useEffect(() => {
    void training.initialize()
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'light' ? '#f4f7f5' : '#0a0e14')
    try {
      localStorage.setItem('maze-theme', theme)
    } catch {
      /* Keep this page's theme. */
    }
  }, [theme])

  function apply(next: Config) {
    setSelected(null)
    training.reset(next)
  }
  function replace(next: Config) {
    training.pause()
    if (!state.snapshot?.total_steps) {
      apply(next)
      return
    }
    setReplacement(next)
    confirmation.current?.showModal()
  }
  const runLabel = running
    ? 'Pause training'
    : complete
      ? 'Training complete'
      : snapshot?.total_steps
        ? 'Resume training'
        : 'Start training'
  const stepLabel =
    state.speed !== 'Explain'
      ? 'Step'
      : !lesson
        ? 'Explain a move'
        : lesson.phase === 0
          ? 'Next: try'
          : lesson.phase === 1
            ? 'Next: update'
            : 'Next decision'
  const playback = (
    <div className="playback-dock">
      <div className="playback-context">
        <span className="playback-dot" />
        <span>
          {state.speed === 'Explain'
            ? 'One experience at a time'
            : `${state.speed} playback · batches of real experiences`}
        </span>
      </div>
      <div className="playback-buttons">
        <button
          className="button secondary step"
          disabled={!config || running || state.busy || complete}
          onClick={training.step}
        >
          <SkipForward aria-hidden="true" />
          {stepLabel}
        </button>
        <button
          className="button primary run"
          disabled={!config || complete}
          onClick={training.toggle}
        >
          {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {runLabel}
        </button>
      </div>
    </div>
  )
  const story =
    state.speed === 'Explain' ? (
      <LearningStory
        lesson={lesson}
        running={running}
        onPhase={training.showLessonPhase}
        hasProgress={!!state.snapshot?.total_steps}
        neural={config?.algorithm === 'neural'}
      />
    ) : (
      <div className="fast-playback-note">
        <span>Training faster. Switch to Explain to see how one move changes memory.</span>
        <button
          className="text-button"
          onClick={() => {
            training.pause()
            training.setSpeed('Explain')
          }}
        >
          Slow it down
        </button>
      </div>
    )
  return (
    <>
      <a href="#workspace" className="skip-link">
        Skip to training workspace
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a href="#top" className="brand">
            <span className="brand-icon">
              <FlaskConical aria-hidden="true" />
            </span>
            <span>
              maze<span>lab</span>
              <small>SINA / INTERACTIVE EXPERIMENTS</small>
            </span>
          </a>
          <nav aria-label="Main navigation">
            <a href="#workspace">The lab</a>
            <a href="#metrics">Learning curves</a>
            <a href="#learn">Field guide</a>
          </nav>
          <div className="header-actions">
            <Modal title="Your first experiment" trigger="Quick guide" onOpen={training.pause}>
              {(close) => (
                <div className="guide">
                  <p>
                    Give an agent a maze, but no directions. It discovers useful moves through trial
                    and error.
                  </p>
                  <ol>
                    <li>
                      <strong>Explain a move.</strong> Follow Choose → Try → Update beneath the
                      maze. Use Next to move through each moment at your own pace.
                    </li>
                    <li>
                      <strong>Start training.</strong> Compare the amber exploration decisions with
                      teal exploitation decisions. Increase playback speed to finish episodes
                      faster.
                    </li>
                    <li>
                      <strong>Inspect the map.</strong> Switch to Q-values or Policy. Select any
                      open cell to see its four action values.
                    </li>
                    <li>
                      <strong>Pause and test.</strong> Test policy starts at A1 without exploration
                      or further learning. Compare its route with the shortest-path reference.
                    </li>
                  </ol>
                  <p>
                    An episode ends at the goal or step limit. Return is the sum of rewards; it can
                    be negative even when the goal is reached. At the goal, future value is zero. A
                    move-limit cutoff ends the attempt but keeps the future-value term for learning.
                  </p>
                  <div className="dialog-actions">
                    <button
                      className="button primary"
                      disabled={!config || state.busy}
                      onClick={() => {
                        training.setSpeed('Explain')
                        training.step()
                        close()
                        document.getElementById('maze-heading')?.scrollIntoView({ block: 'start' })
                      }}
                    >
                      Explain one real move
                    </button>
                  </div>
                </div>
              )}
            </Modal>
            <button
              className="button icon-button theme-button"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>
      <main id="top" className="shell">
        <section className="hero" aria-labelledby="page-title">
          <div>
            <div className="eyebrow">
              <span aria-hidden="true">&gt; </span>SINA@LAB / REINFORCEMENT LEARNING
            </div>
            <h1 id="page-title">
              Watch an agent <em>learn its way.</em>
            </h1>
            <p>
              A choice. A reward. A better estimate. Follow the learning, one real move at a time.
            </p>
          </div>
          <div className="hero-note">
            <span className="section-kicker">run maze --learn</span>
            <span>
              A 9 × 8 maze. Four possible moves.
              <br />
              {config?.algorithm === 'neural'
                ? 'A neural network that learns from feedback.'
                : 'A table that changes with experience.'}
            </span>
          </div>
        </section>
        {(state.error || state.storageError) && (
          <div className="notice" role="status">
            <CircleHelp aria-hidden="true" />
            <span>
              {[
                state.error,
                state.storageError &&
                  'Browser storage is unavailable. Keep this tab open to retain progress.',
              ]
                .filter(Boolean)
                .join(' ')}
            </span>
            {state.error && (
              <button className="text-button" onClick={training.reconnect}>
                Retry now
              </button>
            )}
          </div>
        )}
        <section id="workspace" className="workspace" aria-label="Training workspace">
          <div className="workspace-heading">
            <span className="section-kicker">YOUR EXPERIMENT</span>
            <div className="connection" data-status={connection} role="status">
              <span />
              {connectionLabels[connection]}
            </div>
          </div>
          <div className="setup-shell" data-expanded={setupOpen}>
            <button
              className="setup-toggle"
              aria-expanded={setupOpen}
              aria-controls="experiment-setup"
              onClick={() => setSetupOpen((value) => !value)}
            >
              <span>
                Experiment setup{' '}
                <small>
                  {experiment?.name ?? 'Loading'} /{' '}
                  {config?.algorithm === 'neural' ? 'Neural network' : 'Q-table'}
                </small>
              </span>
              <ChevronDown aria-hidden="true" />
            </button>
            <div className="setup-content" id="experiment-setup">
              <div className="toolbar">
                <label className="experiment-picker">
                  <span className="field-icon">
                    <FlaskConical aria-hidden="true" />
                  </span>
                  <span className="picker-label">Maze</span>
                  <select
                    value={experiment?.id ?? ''}
                    onChange={(event) => {
                      const next = state.experiments.find((item) => item.id === event.target.value)
                      if (next)
                        replace(
                          config?.algorithm === 'neural'
                            ? modelConfig(next.config, 'neural')
                            : next.config,
                        )
                    }}
                    aria-label="Experiment"
                    disabled={!experiment}
                  >
                    {!experiment && <option value="">Loading…</option>}
                    {state.experiments.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="select-caret" aria-hidden="true" />
                </label>
                <div className="toolbar-actions">
                  <div className="speed-picker" role="group" aria-label="Playback speed">
                    {speeds.map((speed) => (
                      <button
                        key={speed}
                        aria-label={
                          speed === 'Explain' ? 'Explain each move' : `${speed} playback speed`
                        }
                        aria-pressed={state.speed === speed}
                        onClick={() => training.setSpeed(speed)}
                      >
                        {speed}
                      </button>
                    ))}
                  </div>
                  {config && (
                    <Modal title="Training settings" trigger="Settings" onOpen={training.pause}>
                      {(close) => (
                        <Settings
                          key={JSON.stringify(config)}
                          config={config}
                          onApply={apply}
                          close={close}
                        />
                      )}
                    </Modal>
                  )}
                  <button
                    className="button icon-button reset"
                    disabled={!config}
                    aria-label="Reset training"
                    title="Reset training"
                    onClick={() => config && replace(config)}
                  >
                    <RotateCcw aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className="model-switcher">
                <div>
                  <span className="section-kicker">HOW THE AGENT REMEMBERS</span>
                  <p>
                    {config?.algorithm === 'neural'
                      ? 'A neural network shares what it learns through its weights.'
                      : 'A table stores a separate estimate for each cell and direction.'}
                  </p>
                </div>
                <div className="segmented" role="group" aria-label="Learning model">
                  <button
                    disabled={!config}
                    aria-pressed={config?.algorithm === 'tabular'}
                    onClick={() =>
                      config &&
                      config.algorithm !== 'tabular' &&
                      replace(modelConfig(config, 'tabular'))
                    }
                  >
                    Q-table
                  </button>
                  <button
                    disabled={!config}
                    aria-pressed={config?.algorithm === 'neural'}
                    onClick={() =>
                      config &&
                      config.algorithm !== 'neural' &&
                      replace(modelConfig(config, 'neural'))
                    }
                  >
                    Neural network
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="metrics" aria-label="Training metrics">
            <div className="metric">
              <span className="metric-label">
                Completed episodes{' '}
                <Help label="Episodes">
                  One attempt starts at A1 and ends at the coin or the move limit. This counter
                  counts finished attempts, not only successful ones.
                </Help>
              </span>
              <strong data-testid="episodes">
                {completed}
                <small> / {config?.episodes ?? '—'}</small>
              </strong>
              <div className="metric-progress" aria-hidden="true">
                <i style={{ width: `${config ? (completed / config.episodes) * 100 : 0}%` }} />
              </div>
            </div>
            <div className="metric">
              <span className="metric-label">
                Recent success <small>last {recent.length || 20}</small>
                <Help label="Recent success">
                  The share of up to 20 completed training attempts that reached the coin. Training
                  includes random exploration, so this is different from a frozen policy test.
                </Help>
              </span>
              <strong>
                {recent.length ? `${Math.round((recentWins / recent.length) * 100)}%` : '—'}
              </strong>
              <span className="metric-detail">
                {recent.length
                  ? `${recentWins} of ${recent.length} reached the goal`
                  : 'Waiting for completed episodes'}
              </span>
            </div>
            <div className="metric exploration-metric">
              <span className="metric-label">
                Explore vs. exploit <span className="mono">ε {fixed(epsilon)}</span>
                <Help label="Exploration">
                  With probability ε, the agent tries a random direction. Otherwise it uses one of
                  its highest-valued actions. Random exploration can still pick that same action.
                </Help>
              </span>
              <div className="exploration-bar" aria-hidden="true">
                <i style={{ width: `${epsilon * 100}%` }} />
              </div>
              <span className="metric-detail">
                <b>{Math.round(epsilon * 100)}% random</b>
                <span>{Math.round((1 - epsilon) * 100)}% use Q</span>
              </span>
            </div>
            <div className="metric">
              <span className="metric-label">
                Total experiences{' '}
                <Help label="Experiences">
                  One experience is a state, chosen action, reward and next state. Each real
                  experience updates the model once. Replaying Choose, Try or Update does not train
                  again.
                </Help>
              </span>
              <strong data-testid="total-steps">
                {(snapshot?.total_steps ?? 0).toLocaleString('en-US')}
              </strong>
              <span className="metric-detail">
                {complete
                  ? 'Run complete · test the policy'
                  : running
                    ? 'Learning from every action'
                    : snapshot?.total_steps
                      ? 'Paused · progress saved in browser'
                      : 'Ready for the first step'}
              </span>
            </div>
          </div>
          <div className="panel-grid">
            {experiment ? (
              <Maze
                key={`${experiment.id}-${config?.algorithm}`}
                experiment={experiment}
                snapshot={snapshot}
                selected={selected}
                onSelect={setSelected}
                onPreviewChange={setPreviewPosition}
                running={running}
                busy={state.busy || (!!lesson && lesson.phase < 2)}
                lesson={lesson}
                explaining={state.speed === 'Explain'}
                story={story}
                controls={playback}
                network={
                  config?.algorithm === 'neural' ? (
                    <Suspense
                      fallback={<div className="network-loading">Loading the network view…</div>}
                    >
                      <NeuralNetwork
                        snapshot={snapshot}
                        lesson={lesson}
                        experiment={experiment}
                        position={
                          selected ??
                          previewPosition ??
                          lesson?.event.state ??
                          snapshot?.state ?? [0, 0]
                        }
                        testing={!!previewPosition}
                        running={running}
                      />
                    </Suspense>
                  ) : null
                }
              />
            ) : (
              <div className="panel loading-panel">
                {state.error
                  ? 'The maze will load when the trainer reconnects.'
                  : 'Preparing your environment…'}
              </div>
            )}
            <div className="learning-sidebar">
              <div className="panel desktop-story">
                {story}
                {playback}
              </div>
              <Inspector
                snapshot={snapshot}
                selected={selected}
                previewPosition={previewPosition}
                experiment={experiment}
                lesson={lesson}
              />
            </div>
          </div>
        </section>
        <div className="panel-grid lower-grid" id="metrics">
          <section className="panel" aria-labelledby="performance-heading">
            <div className="panel-heading chart-heading">
              <div>
                <span className="section-kicker">THE LEARNING CURVE</span>
                <h2 id="performance-heading">Is experience paying off?</h2>
                <p>Total reward per episode · latest 80 episodes</p>
              </div>
              <Activity className="section-icon" aria-hidden="true" />
            </div>
            <div className="chart-legend">
              <span>Episode return</span>
              <span>Up to 10-episode average</span>
            </div>
            <Suspense fallback={<div className="chart" aria-label="Loading chart" />}>
              <Performance history={snapshot?.history ?? emptyHistory} />
            </Suspense>
            <p className="chart-note">
              Higher return means less costly attempts. Success alone does not guarantee the
              shortest route.
            </p>
          </section>
          <EventFeed events={state.events} />
        </div>
        {experiment && (
          <PolicyComparison
            key={JSON.stringify(config)}
            experiment={experiment}
            snapshot={state.snapshot}
            pause={training.pause}
            busy={state.busy}
          />
        )}
        <LearningNotes neural={config?.algorithm === 'neural'} />
        <footer className="footer">
          <span>
            <FlaskConical aria-hidden="true" /> MazeLab{' '}
            <span className="muted">· A playground for understanding AI</span>
          </span>
          <div className="footer-links">
            <a href="https://sinasaberri.ir" target="_blank" rel="noreferrer">
              Made by Sina Saberi
            </a>
            <a
              href="https://github.com/sinasaberri/AI-Maze-Learning-Lab"
              target="_blank"
              rel="noreferrer"
            >
              Source on GitHub
            </a>
            <a href="/api/docs" target="_blank" rel="noreferrer">
              API docs
            </a>
          </div>
        </footer>
      </main>
      <dialog className="dialog" ref={confirmation} aria-label="Replace current training run">
        <div className="dialog-heading">
          <h2>Start a new experiment?</h2>
          <button
            className="button icon-button"
            aria-label="Close dialog"
            onClick={() => confirmation.current?.close()}
          >
            <X aria-hidden="true" />
          </button>
        </div>
        <p className="dialog-intro">
          This replaces the current model and saved progress. Training is paused.
        </p>
        <div className="dialog-actions">
          <button
            className="button secondary"
            autoFocus
            onClick={() => confirmation.current?.close()}
          >
            Keep this run
          </button>
          <button
            className="button primary"
            onClick={() => {
              if (replacement) apply(replacement)
              confirmation.current?.close()
            }}
          >
            Start fresh
          </button>
        </div>
      </dialog>
    </>
  )
}
