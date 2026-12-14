/**
 * A fake DeepSeek Harness for the plugin's own tests.
 *
 * `apply()` is the real thing — the fake provides only what it talks to: a change
 * recorder that replays scripted rounds, a filesystem held in a Map, and the
 * plugin's HTTP surface called directly instead of over a socket. Every test then
 * asserts on what the panel would show and on the bytes that would be on disk.
 *
 * The plugin persists under `$DSH_HOME`, so a throwaway directory is pinned
 * before it loads: a test run can never touch the user's real review state.
 */
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const NS = '/dsh-changes'
export const cwd = 'C:\\fake-workspace'

/** Absolute path of a workspace file, joined the way the plugin resolves it. */
export const abs = (name) => join(cwd, name)

const linesOf = (text) => {
  const lines = text.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** One hunk between two line arrays, in the shape the recorder reports. */
const hunkOf = (before, after) => {
  let head = 0
  while (head < before.length && head < after.length && before[head] === after[head]) head += 1
  let tail = 0
  while (
    tail < before.length - head
    && tail < after.length - head
    && before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) tail += 1
  const removed = before.slice(head, before.length - tail)
  const added = after.slice(head, after.length - tail)
  const context = before.slice(Math.max(0, head - 2), head)
  const start = Math.max(0, head - 2) + 1
  return {
    oldStart: start,
    oldLines: context.length + removed.length,
    newStart: start,
    newLines: context.length + added.length,
    lines: [
      ...context.map((line) => ` ${line}`),
      ...removed.map((line) => `-${line}`),
      ...added.map((line) => `+${line}`),
    ],
  }
}

/** A recording's comparison: turn baseline → the file at that moment. */
const comparisonOf = (beforeText, afterText) => {
  const after = linesOf(afterText)
  if (beforeText === undefined) {
    return {
      kind: 'text',
      before: false,
      after: true,
      hunks: [{ oldStart: 1, oldLines: 0, newStart: 1, newLines: after.length, lines: after.map((line) => `+${line}`) }],
    }
  }
  return { kind: 'text', before: true, after: true, hunks: [hunkOf(linesOf(beforeText), after)] }
}

/** Review counts by state, as the panel shows them. */
export const count = (files) => {
  const counts = { pending: 0, accepted: 0, rejected: 0, partial: 0 }
  for (const file of files) counts[file.status] = (counts[file.status] ?? 0) + 1
  return counts
}

/**
 * Start the plugin against a fresh fake Host.
 * @returns `{ disk, runRound, act, state, rm }` — `rm` deletes a file behind the
 *   plugin's back, which is how "the agent deleted it later" is simulated.
 */
export async function createHost() {
  process.env.DSH_HOME = mkdtempSync(join(tmpdir(), 'dsh-changes-test-'))
  const { apply } = await import('../index.js')

  const disk = new Map()
  const fakeFs = {
    async resolve(target) {
      return target
    },
    async readText(target) {
      if (!disk.has(target)) throw new Error(`ENOENT: ${target}`)
      return disk.get(target)
    },
    async writeText(target, text) {
      disk.set(target, text)
    },
    async deleteFile(target) {
      disk.delete(target)
    },
  }

  const summaries = new Map()
  const comparisons = new Map()
  const recorder = {
    summary(sessionId, seq) {
      return summaries.get(`${sessionId}\u0000${seq}`)
    },
    async diff(sessionId, seq, index) {
      return comparisons.get(`${sessionId}\u0000${seq}`)?.[index]
    },
  }

  const handlers = new Map()
  const routes = []
  const ctx = {
    get(service) {
      if (service === 'workspaceChanges') return recorder
      if (service === 'fs') return fakeFs
      if (service === 'webServer') {
        return {
          register(entry) {
            routes.push(entry)
            return () => {}
          },
        }
      }
      return undefined
    },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, [])
      handlers.get(event).push(handler)
      return () => {}
    },
    effect(fn) {
      const dispose = fn()
      return () => {
        if (typeof dispose === 'function') dispose()
      }
    },
  }

  apply(ctx, {})

  /** One agent round: the files it wrote, and the comparison the recorder reports. */
  const runRound = async (sessionId, seq, turn, plan) => {
    const files = []
    const diffs = []
    for (const [path, text] of Object.entries(plan)) {
      const absolute = abs(path)
      const before = disk.get(absolute)
      diffs.push(comparisonOf(before, text))
      files.push({ path, display: path, added: 1, deleted: 0 })
      disk.set(absolute, text)
    }
    summaries.set(`${sessionId}\u0000${seq}`, { cwd, turn, files })
    comparisons.set(`${sessionId}\u0000${seq}`, diffs)
    for (const handler of handlers.get('session/event') ?? []) {
      handler({ id: sessionId }, { type: 'workspace/changes', seq, data: { turn } })
    }
    // captureTurn runs on a zero-delay timer, off the event's own stack.
    await new Promise((resolve) => setTimeout(resolve, 10))
  }

  /**
   * One round with hand-built comparisons.
   *
   * `runRound` derives a single-hunk comparison, which is enough for most cases
   * but not for a turn that touches two distant regions of one file — the shape
   * that made "reject block 1, then reject the file" drift.
   *
   * @param entries - `{ path, text, diff }`: the file's new content and the exact
   *   comparison the recorder would report for it.
   */
  const seedRound = async (sessionId, seq, turn, entries) => {
    const files = []
    const diffs = []
    for (const entry of entries) {
      files.push({ path: entry.path, display: entry.path, added: 1, deleted: 0 })
      diffs.push(entry.diff)
      if (entry.text !== undefined) disk.set(abs(entry.path), entry.text)
    }
    summaries.set(`${sessionId}\u0000${seq}`, { cwd, turn, files })
    comparisons.set(`${sessionId}\u0000${seq}`, diffs)
    for (const handler of handlers.get('session/event') ?? []) {
      handler({ id: sessionId }, { type: 'workspace/changes', seq, data: { turn } })
    }
    await new Promise((resolve) => setTimeout(resolve, 10))
  }

  const act = async (body) => {
    const route = routes.find((entry) => entry.path === `${NS}/act`)
    assert.ok(route !== undefined, 'the act route must be registered')
    const text = JSON.stringify(body)
    const request = {
      method: 'POST',
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(text, 'utf8')
      },
    }
    let status = 0
    let payload = ''
    const response = {
      writeHead(value) {
        status = value
      },
      end(value) {
        payload = value
      },
    }
    await route.handler(request, response)
    return { status, body: JSON.parse(payload) }
  }

  const state = async (sessionId) => {
    const route = routes.find((entry) => entry.path === NS)
    assert.ok(route !== undefined, 'the state route must be registered')
    const response = await route.resource({
      url: `http://127.0.0.1${NS}/state?sessionId=${sessionId}`,
      signal: new AbortController().signal,
    })
    return response.json()
  }

  /** Delete a file without telling the plugin — what an agent's `rm` looks like. */
  const rm = (name) => {
    disk.delete(abs(name))
  }

  return { disk, runRound, seedRound, act, state, rm }
}
