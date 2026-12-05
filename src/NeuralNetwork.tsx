import { ArrowRight, BrainCircuit } from 'lucide-react'
import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { Experiment, Position, Snapshot } from './protocol'
import type { Lesson } from './lesson'
import { actionNames, bestActions, coordinate, fixed, signed, stateIndex } from './lab'
import { forward } from './neural'
import Help from './Help'

type Selection =
  | { kind: 'input' | 'hidden' | 'output'; index: number }
  | { kind: 'weight'; layer: 1 | 2; from: number; to: number }

export default function NeuralNetwork({
  snapshot,
  lesson,
  position,
  experiment,
  testing,
  running,
}: {
  snapshot: Snapshot | null
  lesson: Lesson | null
  position: Position
  experiment: Experiment
  testing: boolean
  running: boolean
}) {
  const [selection, setSelection] = useState<Selection>({ kind: 'hidden', index: 0 })
  const [inspectionOpen, setInspectionOpen] = useState(false)
  function inspect(next: Selection) {
    setSelection(next)
    setInspectionOpen(true)
  }
  const network = snapshot?.neural
  if (!network) return <div className="network-loading">Preparing the neural network…</div>
  const index = stateIndex(position)
  const { hidden, output } = forward(network, index)
  const before = lesson?.before.neural
  const updating = !!lesson && lesson.phase === 2 && !testing
  const learningHere = updating && stateIndex(lesson.event.state) === index
  const best = experiment.rows[position[0]][position[1]] === 'G' ? [] : bestActions(output)
  const chosen = lesson && stateIndex(lesson.event.state) === index ? lesson.event.action : null
  const weights = [
    ...hidden.map((_, unit) => ({
      layer: 1 as const,
      from: index,
      to: unit,
      value: network.w1[index][unit],
      old: before?.w1[index][unit],
      x1: 24,
      y1: 50,
      x2: 50,
      y2: 8 + 12 * unit,
      label: `${coordinate(position)} → H${unit + 1}`,
    })),
    ...hidden.flatMap((_, unit) =>
      output.map((_, action) => ({
        layer: 2 as const,
        from: unit,
        to: action,
        value: network.w2[unit][action],
        old: before?.w2[unit][action],
        x1: 50,
        y1: 8 + 12 * unit,
        x2: 84,
        y2: 20 + 20 * action,
        label: `H${unit + 1} → ${actionNames[action]}`,
      })),
    ),
  ]
  const selectedWeight =
    selection.kind === 'weight'
      ? weights.find(
          (w) =>
            w.layer === selection.layer &&
            (w.layer === 1 || w.from === selection.from) &&
            w.to === selection.to,
        )
      : null
  const weightKey = selectedWeight
    ? `${selectedWeight.layer}:${selectedWeight.from}:${selectedWeight.to}`
    : ''
  const description =
    selection.kind === 'input'
      ? {
          title: `Position input · ${coordinate(position)}`,
          value: '1.0000',
          bias: null,
          text: 'One input is 1 for the inspected cell. The other 71 are 0. This tells the network where the agent is; it does not tell it a route.',
        }
      : selection.kind === 'hidden'
        ? {
            title: `Hidden neuron H${selection.index + 1}`,
            value: fixed(hidden[selection.index], 4),
            bias: network.b1[selection.index],
            text: 'Adds its weighted input and bias, then applies tanh. Its activation is between −1 and +1. It is a learned feature, not a named maze rule.',
          }
        : selection.kind === 'output'
          ? {
              title: `${actionNames[selection.index]} · output estimate`,
              value: fixed(output[selection.index], 4),
              bias: network.b2[selection.index],
              text: 'Combines all eight hidden activations and a bias. Higher Q means a better estimated discounted return. The value is not a probability.',
            }
          : {
              title: selectedWeight?.label ?? 'Connection',
              value: fixed(selectedWeight?.value, 4),
              bias: null,
              text: 'A trainable weight multiplies the signal on this connection. Positive and negative weights affect the destination differently; a larger weight does not by itself mean a better action.',
            }

  return (
    <section className="neural-network" aria-label="Live neural network">
      <div className="network-intro">
        <div>
          <span className="section-kicker">INSIDE THE LEARNER</span>
          <h3>A small network. Real learning.</h3>
        </div>
        <span className="network-architecture">
          <span className="token">72 → 8 → 4</span>
          <Help label="Network architecture">
            72 possible positions, eight tanh hidden units and four linear action-value outputs.
            Only the current position input is 1. The mini-map is context for you; walls are not
            extra inputs. Training adjusts weights and biases, not the architecture.
          </Help>
        </span>
      </div>
      <p className="network-context">
        {experiment.rows[position[0]][position[1]] === 'G'
          ? 'The goal is terminal. Predictions are shown for inspection; no action is taken here.'
          : testing
            ? 'Frozen policy test · weights stay unchanged.'
            : lesson
              ? `Decision at ${coordinate(lesson.event.state)} · ${['follow the signal forward', 'receive feedback from the maze', 'adjust shared weights'][lesson.phase]}.`
              : running
                ? `Live predictions at ${coordinate(position)}. Use Explain to slow down the forward pass and learning.`
                : `Inspecting ${coordinate(position)}. Choose Explain a move to watch a forward pass and a weight update.`}
      </p>
      <div className="network-layer-labels" aria-hidden="true">
        <span>Position input</span>
        <span>Hidden · tanh</span>
        <span>Action values</span>
      </div>
      <div className="network-graph" data-phase={testing ? 'test' : (lesson?.phase ?? 'idle')}>
        <svg
          className="network-wires"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {weights.map((w) => {
            const changed = updating && w.old !== undefined && Math.abs(w.value - w.old) > 1e-12
            const focused =
              selection.kind === 'hidden'
                ? (w.layer === 1 ? w.to : w.from) === selection.index
                : selection.kind === 'output'
                  ? w.layer === 2 && w.to === selection.index
                  : selectedWeight === w
            return (
              <line
                key={`${w.layer}-${w.from}-${w.to}`}
                x1={w.x1}
                y1={w.y1}
                x2={w.x2}
                y2={w.y2}
                className={`network-wire${w.value < 0 ? ' inhibitory' : ''}${changed ? ' changed' : ''}${focused ? ' focused' : ''}`}
                style={
                  {
                    '--wire-opacity': Math.min(0.75, 0.18 + Math.abs(w.value) * 0.5),
                    '--wire-width': Math.min(3.5, 0.8 + Math.abs(w.value) * 1.5),
                  } as CSSProperties
                }
                onClick={() => inspect({ kind: 'weight', layer: w.layer, from: w.from, to: w.to })}
              />
            )
          })}
        </svg>
        <button
          className="network-input"
          onClick={() => inspect({ kind: 'input', index })}
          aria-pressed={selection.kind === 'input'}
          aria-label={`Inspect position input ${coordinate(position)}, one active input out of 72`}
        >
          <span className="network-mini-map" aria-hidden="true">
            {experiment.rows.flatMap((line, row) =>
              Array.from(line, (tile, column) => (
                <i
                  key={`${row}-${column}`}
                  className={`${tile === '#' ? 'wall ' : ''}${row * 9 + column === index ? 'active' : ''}`}
                />
              )),
            )}
          </span>
          <b>{coordinate(position)} = 1</b>
          <small>Other inputs = 0</small>
        </button>
        {hidden.map((value, unit) => (
          <button
            key={unit}
            className={`network-neuron hidden-neuron${value < 0 ? ' negative-activation' : ''}${learningHere ? ' learning-neuron' : ''}`}
            style={
              {
                top: `${8 + 12 * unit}%`,
                '--activation': 0.06 + 0.26 * Math.abs(value),
              } as CSSProperties
            }
            aria-label={`Inspect hidden neuron H${unit + 1}, activation ${fixed(value, 4)}`}
            aria-pressed={selection.kind === 'hidden' && selection.index === unit}
            onClick={() => inspect({ kind: 'hidden', index: unit })}
          >
            H{unit + 1}
          </button>
        ))}
        {output.map((value, action) => (
          <button
            key={action}
            className={`network-neuron output-neuron${best.includes(action) ? ' best-output' : ''}${chosen === action ? ' chosen-output' : ''}`}
            style={{ top: `${20 + 20 * action}%` }}
            aria-pressed={selection.kind === 'output' && selection.index === action}
            aria-label={`Inspect ${actionNames[action]} output, Q ${fixed(value, 4)}${chosen === action ? ', chosen action' : ''}`}
            onClick={() => inspect({ kind: 'output', index: action })}
          >
            <span>
              {actionNames[action]}{' '}
              {chosen === action ? '· chosen' : best.includes(action) ? '· best' : ''}
            </span>
            <b>{fixed(value, 3)}</b>
          </button>
        ))}
      </div>
      <div className="network-legend">
        <span>
          <i />
          Positive weight
        </span>
        <span>
          <i className="negative-wire" />
          Negative
        </span>
        <span>
          <i className="updated-wire" />
          Changed in Update
        </span>
      </div>
      <p className="network-scope">
        Showing the active input’s 8 connections and all 32 output connections. The remaining input
        signals are zero. Line thickness shows weight magnitude; neuron fill shows activation
        strength.
      </p>
      <details
        className="network-details"
        open={inspectionOpen}
        onToggle={(event) => setInspectionOpen(event.currentTarget.open)}
      >
        <summary>Inspect neurons &amp; connections</summary>
        <div
          className="network-inspection"
          aria-live={running ? 'off' : 'polite'}
          aria-atomic="true"
        >
          <div className="network-selection-title">
            <h4>{description.title}</h4>
            <strong>{description.value}</strong>
          </div>
          {description.bias !== null && (
            <span className="network-bias">
              Bias {signed(description.bias, 4)} · included in the calculation
            </span>
          )}
          <p>{description.text}</p>
          {selectedWeight && updating && selectedWeight.old !== undefined && (
            <div className="network-weight-change">
              <span>Before {fixed(selectedWeight.old, 4)}</span>
              <ArrowRight aria-hidden="true" />
              <span>After {fixed(selectedWeight.value, 4)}</span>
              <b>Δ {signed(selectedWeight.value - selectedWeight.old, 6)}</b>
            </div>
          )}
          <label className="network-connection-picker">
            Inspect a connection
            <select
              value={weightKey}
              onChange={(event) => {
                const [layer, from, to] = event.target.value.split(':').map(Number)
                inspect({ kind: 'weight', layer: layer as 1 | 2, from, to })
              }}
            >
              <option value="" disabled>
                Select a weight…
              </option>
              {weights.map((w) => (
                <option key={`${w.layer}:${w.from}:${w.to}`} value={`${w.layer}:${w.from}:${w.to}`}>
                  {w.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </details>
      <div className="network-training-note">
        <BrainCircuit aria-hidden="true" />
        <span>
          <b>{network.updates.toLocaleString('en-US')} weight updates</b> ·{' '}
          {network.updates
            ? `Latest Huber loss ${fixed(network.loss, 6)}`
            : 'Random initial weights · not trained yet'}
          <br />
          Online neural Q-learning · fixed architecture, changing weights. Shared weights can change
          predictions in other cells, too.
        </span>
      </div>
    </section>
  )
}
