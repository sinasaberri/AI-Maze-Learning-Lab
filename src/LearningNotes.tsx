import { BrainCircuit, Shuffle, Target } from 'lucide-react'
import { useState } from 'react'

const lessons = [
  {
    label: 'Explore',
    icon: Shuffle,
    title: 'Try things before you know things.',
    body: 'The agent begins with a blank Q-table. With probability ε it picks a random action; otherwise it uses a highest-valued action. Equal values are tied, so even exploitation can look random.',
    task: 'Try “Always explore” in Settings. Watch the amber decisions, then compare with the Balanced preset.',
  },
  {
    label: 'Learn',
    icon: BrainCircuit,
    title: 'A reward changes an expectation.',
    body: 'A reward is immediate feedback. A Q-value estimates the discounted return after taking an action. Learning rate α controls how far the old estimate moves toward the new target; γ weights the future.',
    task: 'Choose Explain and advance through Choose, Try and Update. Watch the highlighted action value change. Increase α in Settings to make each correction larger.',
  },
  {
    label: 'Evaluate',
    icon: Target,
    title: 'A good learner needs a fair test.',
    body: 'Training includes exploration. Test policy removes exploration and follows the current estimates without changing them. A loop or an unlearned state reveals why more training may be needed.',
    task: 'Train a run, pause, then Test policy. Compare with the dashed shortest-path reference. Reaching the goal is different from finding the shortest route.',
  },
]
export default function LearningNotes({ neural }: { neural: boolean }) {
  const [active, setActive] = useState(0)
  const lesson = lessons[active]
  return (
    <section className="learning-notes" id="learn" aria-labelledby="learn-heading">
      <div className="notes-heading">
        <span className="section-kicker">A FIELD GUIDE TO REINFORCEMENT LEARNING</span>
        <h2 id="learn-heading">
          A few things <br />
          to try.
        </h2>
        <p>
          {neural
            ? 'The network turns a position into four action estimates. Experience changes shared weights; it does not add new neurons or connections.'
            : 'States, actions, rewards, and a table that learns through experience. Switch to Neural network to compare a model with shared weights.'}
        </p>
        <a
          className="text-link"
          href="https://spinningup.openai.com/en/latest/spinningup/rl_intro.html"
          target="_blank"
          rel="noreferrer"
        >
          Read the RL foundations
        </a>
      </div>
      <div className="lesson-card">
        <div className="lesson-tabs" role="group" aria-label="Learning concepts">
          {lessons.map((item, index) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                aria-pressed={active === index}
                onClick={() => setActive(index)}
              >
                <Icon aria-hidden="true" />
                {item.label}
              </button>
            )
          })}
        </div>
        <h3>{lesson.title}</h3>
        <p>
          {neural && active === 0
            ? 'The network starts with random weights, so its first predictions contain no learned route. With probability ε it explores; otherwise it picks a highest-valued action. More training does not guarantee improvement on every attempt.'
            : neural && active === 1
              ? 'The network predicts Q from its weights. A reward and the best next-state estimate form a target. Backpropagation adjusts shared weights using Huber loss, with the target held fixed. Several predictions can change together.'
              : lesson.body}
        </p>
        <div className="try-this">
          <strong>TRY THIS IN THE LAB</strong>
          <p>{lesson.task}</p>
        </div>
      </div>
    </section>
  )
}
