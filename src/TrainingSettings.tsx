import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { configSchema } from './protocol'
import type { Config } from './protocol'
import Help from './Help'

const settingsFields: {
  key: Exclude<keyof Config, 'maze' | 'algorithm'>
  label: string
  hint: string
  min: number
  max: number
  step: number
}[] = [
  {
    key: 'alpha',
    label: 'Learning rate · α',
    hint: 'How much each new experience changes an estimate.',
    min: 0.01,
    max: 1,
    step: 0.01,
  },
  {
    key: 'gamma',
    label: 'Discount factor · γ',
    hint: 'How much future rewards matter compared with now.',
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: 'epsilon',
    label: 'Initial exploration · ε',
    hint: 'Chance of choosing a random action. 1 = always random.',
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: 'epsilon_min',
    label: 'Minimum exploration',
    hint: 'Keep some exploration after the initial decay.',
    min: 0,
    max: 1,
    step: 0.01,
  },
  {
    key: 'epsilon_decay',
    label: 'Exploration decay',
    hint: 'Multiply ε by this after each episode. 1 = no decay.',
    min: 0.01,
    max: 1,
    step: 0.01,
  },
  {
    key: 'episodes',
    label: 'Episodes',
    hint: 'Number of attempts in this experiment.',
    min: 1,
    max: 2000,
    step: 1,
  },
  {
    key: 'max_steps',
    label: 'Step limit per episode',
    hint: 'An attempt ends at the goal or this limit.',
    min: 10,
    max: 500,
    step: 1,
  },
  {
    key: 'seed',
    label: 'Random seed',
    hint: 'Same settings and seed reproduce the same run.',
    min: 0,
    max: 2 ** 32 - 1,
    step: 1,
  },
]

export default function Settings({
  config,
  onApply,
  close,
}: {
  config: Config
  onApply: (config: Config) => void
  close: () => void
}) {
  const [error, setError] = useState('')
  const errorRef = useRef<HTMLParagraphElement>(null)
  const [draft, setDraft] = useState(config)
  useEffect(() => {
    if (error) errorRef.current?.focus()
  }, [error])
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = configSchema.safeParse(draft)
    if (!parsed.success) {
      setError('Minimum exploration must be at most initial exploration.')
      return
    }
    onApply(parsed.data)
    close()
  }
  return (
    <form onSubmit={submit}>
      <p className="dialog-intro">
        Change one idea at a time. Applying settings starts a fresh run and replaces saved progress.
      </p>
      <div className="preset-buttons" aria-label="Learning presets">
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft({
              ...config,
              alpha: config.algorithm === 'neural' ? 0.1 : 0.25,
              gamma: 0.95,
              epsilon: 1,
              epsilon_min: 0.05,
              epsilon_decay: config.algorithm === 'neural' ? 0.99 : 0.96,
            })
            setError('')
          }}
        >
          Balanced
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft({ ...config, epsilon: 1, epsilon_min: 1, epsilon_decay: 1 })
            setError('')
          }}
        >
          Always explore
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={() => {
            setDraft({ ...config, epsilon: 0, epsilon_min: 0 })
            setError('')
          }}
        >
          No exploration
        </button>
      </div>
      <div className="fields">
        {settingsFields.map((field) => (
          <div key={field.key} className="setting-field">
            <div className="setting-label">
              <label htmlFor={`setting-${field.key}`}>{field.label}</label>
              <Help label={field.label}>
                {field.key === 'alpha' && config.algorithm === 'neural'
                  ? 'The SGD step size used to adjust network weights from the Huber loss gradient. It is not a direct percentage change in the Q prediction.'
                  : field.hint}
              </Help>
            </div>
            <input
              id={`setting-${field.key}`}
              required
              type="number"
              name={field.key}
              min={field.min}
              max={field.max}
              step={field.step}
              value={Number.isNaN(draft[field.key]) ? '' : draft[field.key]}
              onChange={(event) => {
                setDraft((value) => ({ ...value, [field.key]: event.target.valueAsNumber }))
                setError('')
              }}
              aria-invalid={!!error && (field.key === 'epsilon' || field.key === 'epsilon_min')}
              aria-describedby={`hint-${field.key}${error && (field.key === 'epsilon' || field.key === 'epsilon_min') ? ' settings-error' : ''}`}
            />
            <small id={`hint-${field.key}`}>
              {field.key === 'alpha' && config.algorithm === 'neural'
                ? 'Step size for the network’s weight updates.'
                : field.hint}
            </small>
          </div>
        ))}
      </div>
      {error && (
        <p className="error-text" id="settings-error" role="alert" tabIndex={-1} ref={errorRef}>
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" className="button secondary" onClick={close}>
          Cancel
        </button>
        <button className="button primary" type="submit">
          Apply and reset
        </button>
      </div>
    </form>
  )
}
