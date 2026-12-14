/**
 * Rejecting a file must survive what the reviewer did before.
 *
 * Two shapes used to trip "文件已漂移：第 N 块与记录不一致":
 *
 *   1. one turn changed two distant regions; the user rejected block 1, which
 *      removed two lines, and then rejected the whole file — the second block was
 *      looked up at its recorded line number, two lines below where it now sits;
 *   2. a file was rejected in full, the agent changed it again, and the user
 *      rejected it again — the first round was unwound a second time.
 *
 * Both are content arithmetic, so they are pinned here rather than left to a real
 * workspace to discover.
 */
import assert from 'node:assert/strict'
import { abs, count, createHost } from './fake-host.mjs'

const { disk, seedRound, runRound, act, state } = await createHost()

/** 1-based numbered lines, so a hunk's expectations are readable. */
const lines = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => `L${from + index}`)
const text = (list) => `${list.join('\n')}\n`

/** A replacement hunk: `context` lines, one removed, `added` inserted, more context. */
const replaceHunk = (oldStart, newStart, contextBefore, removed, added, contextAfter) => ({
  oldStart,
  oldLines: contextBefore.length + 1 + contextAfter.length,
  newStart,
  newLines: contextBefore.length + added.length + contextAfter.length,
  lines: [
    ...contextBefore.map((line) => ` ${line}`),
    `-${removed}`,
    ...added.map((line) => `+${line}`),
    ...contextAfter.map((line) => ` ${line}`),
  ],
})

// ------------------------------------------------- 1. one turn, two distant blocks

const TWO = 'session-two-blocks'
const baseline = lines(1, 20)
disk.set(abs('two.cpp'), text(baseline))

const afterTwo = [
  'L1', 'L2', 'X3a', 'X3b', 'X3c', 'L4', 'L5', 'L6', 'L7', 'L8',
  'L9', 'L10', 'L11', 'L12', 'L13', 'L14', 'X15', 'L16', 'L17', 'L18', 'L19', 'L20',
]
await seedRound(TWO, 100, 1, [{
  path: 'two.cpp',
  text: text(afterTwo),
  diff: {
    kind: 'text',
    before: true,
    after: true,
    hunks: [
      // L3 becomes three lines: the second block sits two lines lower afterwards.
      replaceHunk(1, 1, ['L1', 'L2'], 'L3', ['X3a', 'X3b', 'X3c'], ['L4', 'L5']),
      replaceHunk(13, 15, ['L13', 'L14'], 'L15', ['X15'], ['L16', 'L17']),
    ],
  },
}])

// Block 1 first: it removes two lines above block 2.
const firstBlock = await act({ op: 'rejectHunk', sessionId: TWO, path: 'two.cpp', hunkIdx: 0 })
assert.equal(firstBlock.body.ok, true, JSON.stringify(firstBlock.body))
assert.equal(disk.get(abs('two.cpp')), text([
  'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10',
  'L11', 'L12', 'L13', 'L14', 'X15', 'L16', 'L17', 'L18', 'L19', 'L20',
]))

// Now the whole file: block 2 must be found two lines higher than recorded.
const wholeFile = await act({ op: 'revertFile', sessionId: TWO, path: 'two.cpp' })
assert.equal(wholeFile.body.ok, true, JSON.stringify(wholeFile.body))
assert.equal(disk.get(abs('two.cpp')), text(baseline), 'the file is back to its turn-start content')
assert.deepEqual(count((await state(TWO)).files), { pending: 0, accepted: 0, rejected: 1, partial: 0 })

// ------------------------------------------------- 2. rejected, changed again, rejected

const AGAIN = 'session-reject-again'
disk.set(abs('again.cpp'), text(baseline))
await runRound(AGAIN, 200, 1, { 'again.cpp': text(['L1', 'L2', 'X3', 'L4', ...lines(5, 20)]) })

const firstReject = await act({ op: 'revertFile', sessionId: AGAIN, path: 'again.cpp' })
assert.equal(firstReject.body.ok, true, JSON.stringify(firstReject.body))
assert.equal(disk.get(abs('again.cpp')), text(baseline))

// The agent edits it again in a later turn; the entry comes back as pending.
await runRound(AGAIN, 300, 2, { 'again.cpp': text(['L1', 'L2', 'L3', 'L4', 'Y5', ...lines(6, 20)]) })
assert.equal((await state(AGAIN)).totals.pending, 1)

// Rejecting again must only undo the second round, not re-unwind the first one.
const secondReject = await act({ op: 'revertFile', sessionId: AGAIN, path: 'again.cpp' })
assert.equal(secondReject.body.ok, true, JSON.stringify(secondReject.body))
assert.equal(disk.get(abs('again.cpp')), text(baseline), 'both rounds are undone exactly once')
assert.equal((await state(AGAIN)).totals.pending, 0)

console.log('OK: rejecting a partly-rejected file, and re-rejecting after a later edit, both land on the baseline')
