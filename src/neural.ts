import type { Config, NeuralState } from './protocol'

// A matching forward pass for inspecting the server's real weights. Never trains in the browser.
export function forward(network: NeuralState, index: number) {
  const hidden = network.b1.map((bias, unit) => Math.tanh(network.w1[index][unit] + bias))
  const output = network.b2.map(
    (bias, action) =>
      bias + hidden.reduce((sum, value, unit) => sum + value * network.w2[unit][action], 0),
  )
  return { hidden, output }
}

export function modelConfig(config: Config, algorithm: Config['algorithm']): Config {
  return {
    ...config,
    algorithm,
    alpha: algorithm === 'neural' ? 0.1 : 0.25,
    episodes: algorithm === 'neural' ? 300 : 120,
    max_steps: algorithm === 'neural' ? 160 : 120,
    epsilon: 1,
    epsilon_min: 0.05,
    epsilon_decay: algorithm === 'neural' ? 0.99 : 0.96,
  }
}
