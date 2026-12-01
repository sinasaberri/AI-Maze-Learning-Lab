import type { Experiment, Position, Snapshot } from './protocol'

export const actionNames = ['Up', 'Right', 'Down', 'Left']
export const directions: Position[] = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
]
export const coordinate = ([row, column]: Position) =>
  `${String.fromCharCode(65 + column)}${row + 1}`
export const equals = (a: Position, b: Position) => a[0] === b[0] && a[1] === b[1]
export const stateIndex = ([row, column]: Position) => row * 9 + column
export const fixed = (value: number | undefined, places = 2) =>
  value === undefined ? '—' : (Math.abs(value) < 0.5 * 10 ** -places ? 0 : value).toFixed(places)
export const signed = (value: number, places = 2) =>
  `${value > 0 ? '+' : ''}${fixed(value, places)}`
export const bestActions = (values: readonly number[]) => {
  const best = Math.max(...values)
  return values.flatMap((value, index) => (value === best ? [index] : []))
}

export function tilePosition(experiment: Experiment, tile: 'S' | 'G'): Position {
  const row = experiment.rows.findIndex((line) => line.includes(tile))
  return [row, experiment.rows[row].indexOf(tile)]
}

export function destination(experiment: Experiment, position: Position, action: number): Position {
  const [dy, dx] = directions[action]
  const next: Position = [position[0] + dy, position[1] + dx]
  const tile = experiment.rows[next[0]]?.[next[1]]
  return !tile || tile === '#' ? position : next
}

// This is an environment reference for teaching, never input to the learner.
export function shortestPath(experiment: Experiment): Position[] {
  const start = tilePosition(experiment, 'S')
  const goal = tilePosition(experiment, 'G')
  const queue: Position[][] = [[start]]
  const seen = new Set([stateIndex(start)])
  for (let index = 0; index < queue.length; index++) {
    const route = queue[index]
    const position = route[route.length - 1]
    if (equals(position, goal)) return route
    for (let action = 0; action < 4; action++) {
      const next = destination(experiment, position, action)
      if (seen.has(stateIndex(next))) continue
      seen.add(stateIndex(next))
      queue.push([...route, next])
    }
  }
  return []
}

export type PolicyPreview = {
  route: Position[]
  outcome: 'goal' | 'loop' | 'unlearned' | 'limit'
  ties: boolean
}

// Evaluate a frozen table. This deliberately neither updates Q nor consumes training RNG.
export function previewPolicy(experiment: Experiment, snapshot: Snapshot): PolicyPreview {
  const route = [tilePosition(experiment, 'S')]
  const goal = tilePosition(experiment, 'G')
  const seen = new Set([stateIndex(route[0])])
  let ties = false
  for (let step = 0; step < snapshot.config.max_steps; step++) {
    const position = route[route.length - 1]
    const values = snapshot.q[stateIndex(position)]
    if (snapshot.config.algorithm !== 'neural' && values.every((value) => value === 0))
      return { route, outcome: 'unlearned', ties }
    const actions = bestActions(values)
    ties ||= actions.length > 1
    const next = destination(experiment, position, actions[0])
    route.push(next)
    if (equals(next, goal)) return { route, outcome: 'goal', ties }
    if (seen.has(stateIndex(next))) return { route, outcome: 'loop', ties }
    seen.add(stateIndex(next))
  }
  return { route, outcome: 'limit', ties }
}
