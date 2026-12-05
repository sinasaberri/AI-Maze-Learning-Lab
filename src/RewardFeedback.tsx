import { Coins, Footprints, Navigation, ShieldX } from 'lucide-react'
import { signed } from './lab'
import { rewardKind } from './rewards'
import type { episodeFeedback } from './rewards'

const rewards = [
  { kind: 'goal', Icon: Coins, value: '+1.00', title: 'Collect the coin', hint: 'Reach the goal' },
  {
    kind: 'step',
    Icon: Footprints,
    value: '−0.03',
    title: 'Take a step',
    hint: 'A small move cost',
  },
  {
    kind: 'blocked',
    Icon: ShieldX,
    value: '−0.12',
    title: 'Hit a wall',
    hint: 'Stay in the same cell',
  },
] as const

export default function RewardFeedback({
  feedback,
  choosing,
  running,
}: {
  feedback: ReturnType<typeof episodeFeedback>
  choosing: boolean
  running: boolean
}) {
  const { event, complete } = feedback
  const kind = event ? rewardKind(event) : null
  const Icon = rewards.find((item) => item.kind === kind)?.Icon ?? Navigation
  return (
    <div className="reward-feedback">
      <div className="reward-cards" aria-label="Reward rules">
        {rewards.map(({ kind: cardKind, Icon: CardIcon, value, title, hint }) => (
          <div
            key={cardKind}
            className={`reward-card ${cardKind}${kind === cardKind ? ' is-current' : ''}`}
          >
            <span className="reward-card-icon">
              <CardIcon aria-hidden="true" />
            </span>
            <b>{value}</b>
            <strong>{title}</strong>
            <small>{hint}</small>
          </div>
        ))}
      </div>
      <div
        className={`reward-receipt ${kind ?? 'ready'}`}
        aria-live={running ? 'off' : 'polite'}
        aria-atomic="true"
      >
        <Icon aria-hidden="true" />
        <div>
          <strong>
            {choosing
              ? 'Choosing a direction…'
              : !event
                ? 'A little explorer. One golden goal.'
                : kind === 'goal'
                  ? 'Coin collected!'
                  : kind === 'blocked'
                    ? 'Bump! That way is blocked.'
                    : 'An open step has a small cost.'}
          </strong>
          <p>
            {choosing
              ? 'The reward appears after the agent tries its move.'
              : !event
                ? 'Watch a move to see its reward here.'
                : `${signed(event.reward)} reward · ${kind === 'goal' ? 'The episode ends. Its return includes all earlier move costs.' : kind === 'blocked' ? 'A wall or boundary costs more than an open step.' : 'Every open step has a cost, even when moving away from the goal.'}${complete && kind !== 'goal' ? ' Step limit reached; this episode ends.' : ''}`}
          </p>
        </div>
        {event && <b className="receipt-value">{signed(event.reward)}</b>}
      </div>
      <p className="reward-explainer">
        The coin is worth +1 reward. Episode return adds the coin and all move costs.
      </p>
    </div>
  )
}
