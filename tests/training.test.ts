import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TrainingSession } from '../src/training'
import type { Checkpoints } from '../src/checkpoints'
import { config, experiment, freshSnapshot, move } from './fixtures'

class FakeSocket {
  static OPEN = 1
  static instances: FakeSocket[] = []
  readyState = 0
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  sent: { type: string; count?: number; snapshot?: unknown }[] = []
  constructor() {
    FakeSocket.instances.push(this)
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  receive(value: unknown) {
    this.onmessage?.({ data: JSON.stringify(value) })
  }
  send(value: string) {
    this.sent.push(JSON.parse(value))
  }
  close() {
    this.readyState = 3
    this.onclose?.({ code: 1000 })
  }
}

describe('training session recovery and controls', () => {
  let checkpoints: Checkpoints
  let session: TrainingSession
  beforeEach(() => {
    vi.useFakeTimers()
    FakeSocket.instances = []
    vi.stubGlobal('window', {
      location: { href: 'http://localhost:5173/' },
      setTimeout,
      clearTimeout,
    })
    vi.stubGlobal('WebSocket', FakeSocket)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [experiment] }))
    checkpoints = {
      load: vi.fn().mockResolvedValue(null),
      save: vi.fn().mockResolvedValue(undefined),
    }
    session = new TrainingSession(checkpoints)
  })
  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  async function connect() {
    await session.initialize()
    const socket = FakeSocket.instances.at(-1)!
    socket.open()
    socket.receive({ type: 'ready', snapshot: freshSnapshot() })
    return socket
  }
  it('clears a connection error after a successful automatic reconnection', async () => {
    const socket = await connect()
    socket.onclose?.({ code: 1006 })
    expect(session.getState().error).toContain('Connection lost')
    await vi.advanceTimersByTimeAsync(500)
    expect(session.getState().error).toContain('Connection lost')
    const next = FakeSocket.instances.at(-1)!
    next.open()
    next.receive({ type: 'ready', snapshot: freshSnapshot() })
    expect(session.getState().connection).toBe('connected')
    expect(session.getState().error).toBeNull()
    expect(next.sent[0].snapshot).toEqual(freshSnapshot())
  })
  it('permits one batch in flight and sends no new work after pausing', async () => {
    const socket = await connect()
    session.toggle()
    session.step()
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(1)
    session.pause()
    const snapshot = freshSnapshot()
    snapshot.total_steps = 4
    socket.receive({ type: 'batch', snapshot, events: [] })
    await vi.advanceTimersByTimeAsync(1000)
    expect(session.getState().running).toBe(false)
    expect(session.getState().snapshot?.total_steps).toBe(4)
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(1)
  })
  it('steps exactly once from standby and restores paused progress after a reload', async () => {
    const snapshot = freshSnapshot()
    snapshot.total_steps = 17
    vi.mocked(checkpoints.load).mockResolvedValue(snapshot)
    await session.initialize()
    const first = FakeSocket.instances.at(-1)!
    first.open()
    first.receive({ type: 'ready', snapshot })
    expect(session.getState().running).toBe(false)
    expect(first.sent[0].snapshot).toEqual(snapshot)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(session.getState().connection).toBe('standby')
    session.step()
    session.step()
    const next = FakeSocket.instances.at(-1)!
    next.open()
    next.receive({ type: 'ready', snapshot })
    await vi.advanceTimersByTimeAsync(0)
    expect(next.sent.filter((message) => message.type === 'advance')).toEqual([
      { type: 'advance', count: 1 },
    ])
    next.receive({ type: 'batch', snapshot: { ...snapshot, total_steps: 18 }, events: [] })
    expect(session.getState().busy).toBe(false)
    expect(session.getState().snapshot?.total_steps).toBe(18)
  })
  it('keeps working in memory when browser persistence fails', async () => {
    vi.mocked(checkpoints.save).mockRejectedValue(new Error('quota exceeded'))
    await connect()
    await vi.advanceTimersByTimeAsync(0)
    expect(session.getState().storageError).toBe(true)
    session.step()
    expect(FakeSocket.instances.at(-1)!.sent.at(-1)).toEqual({ type: 'advance', count: 1 })
  })
  it('replaces the run without accepting late messages from its old connection', async () => {
    const old = await connect()
    session.toggle()
    session.reset({ ...config, seed: 7 })
    old.receive({ type: 'batch', snapshot: freshSnapshot(), events: [] })
    expect(session.getState().snapshot).toBeNull()
    expect(session.getState().config?.seed).toBe(7)
    expect(session.getState().running).toBe(false)
  })
  it('explains one real experience in three moments without sending extra training work', async () => {
    const socket = await connect()
    session.step()
    const after = freshSnapshot()
    after.last = move
    after.total_steps = 1
    after.state = move.next_state
    after.q[0][1] = move.q_after
    socket.receive({ type: 'batch', snapshot: after, events: [move] })
    expect(session.getState().lesson?.phase).toBe(0)
    expect(session.getState().snapshot?.q[0][1]).toBe(move.q_after)
    session.step()
    expect(session.getState().lesson?.phase).toBe(1)
    session.step()
    expect(session.getState().lesson?.phase).toBe(2)
    session.showLessonPhase(0)
    session.step()
    expect(session.getState().lesson?.phase).toBe(1)
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(1)
  })
  it('freezes the educational playback when paused and resumes from that moment', async () => {
    const socket = await connect()
    session.toggle()
    socket.receive({
      type: 'batch',
      snapshot: { ...freshSnapshot(), total_steps: 1, last: move },
      events: [move],
    })
    await vi.advanceTimersByTimeAsync(1500)
    expect(session.getState().lesson?.phase).toBe(1)
    session.pause()
    await vi.advanceTimersByTimeAsync(5000)
    expect(session.getState().lesson?.phase).toBe(1)
    session.toggle()
    await vi.advanceTimersByTimeAsync(1500)
    expect(session.getState().lesson?.phase).toBe(2)
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1500)
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(2)
  })
  it('finishes explaining the final experience before marking playback complete', async () => {
    const socket = await connect()
    session.toggle()
    const terminal = { ...move, terminal: true }
    socket.receive({
      type: 'batch',
      snapshot: { ...freshSnapshot(), completed: config.episodes, last: terminal },
      events: [terminal],
    })
    expect(session.getState().running).toBe(true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(session.getState().lesson?.phase).toBe(2)
    expect(session.getState().running).toBe(false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(socket.sent.filter((message) => message.type === 'advance')).toHaveLength(1)
  })
  it('switches out of an explanation and continues fast playback without replaying it', async () => {
    const socket = await connect()
    session.toggle()
    socket.receive({
      type: 'batch',
      snapshot: { ...freshSnapshot(), total_steps: 1, last: move },
      events: [move],
    })
    session.setSpeed('4×')
    expect(session.getState().lesson).toBeNull()
    await vi.advanceTimersByTimeAsync(80)
    expect(socket.sent.at(-1)).toEqual({ type: 'advance', count: 4 })
  })
  it('keeps a paused lesson through standby, then reconnects from the committed checkpoint', async () => {
    const socket = await connect()
    session.step()
    const after = { ...freshSnapshot(), total_steps: 1, last: move }
    socket.receive({ type: 'batch', snapshot: after, events: [move] })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(session.getState().connection).toBe('standby')
    session.step()
    session.step()
    expect(session.getState().lesson?.phase).toBe(2)
    expect(FakeSocket.instances).toHaveLength(1)
    session.step()
    const resumed = FakeSocket.instances.at(-1)!
    resumed.open()
    expect(resumed.sent[0].snapshot).toEqual(after)
    resumed.receive({ type: 'ready', snapshot: after })
    await vi.advanceTimersByTimeAsync(0)
    expect(resumed.sent.at(-1)).toEqual({ type: 'advance', count: 1 })
  })
})
