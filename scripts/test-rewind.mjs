/**
 * End-to-end check of the checkpoint rewind ("back to how round N ended").
 *
 * The plugin runs against the fake Host in `fake-host.mjs`, so the assertions
 * cover both the numbers the panel shows and the bytes on disk:
 *
 *   1. the reported scenario: five rounds, 1..5 files, nothing reviewed, rewind
 *      to round 3 must leave 1+2+3 files pending and drop the other nine;
 *   2. decisions: a rejection made after the checkpoint is redone (its file comes
 *      back), a decision made after the checkpoint is undone, and one made before
 *      it is kept;
 *   3. the dry run writes nothing.
 */
import assert from 'node:assert/strict'
import { abs, count, createHost } from './fake-host.mjs'

const { disk, runRound, act, state } = await createHost()

// ------------------------------------------------- 1. the reported scenario

const FIVE = 'session-five-rounds'
for (const [seq, turn, names] of [
  [101, 1, ['f1.txt']],
  [202, 2, ['f2.txt', 'f3.txt']],
  [303, 3, ['f4.txt', 'f5.txt', 'f6.txt']],
  [404, 4, ['f7.txt', 'f8.txt', 'f9.txt', 'f10.txt']],
  [505, 5, ['f11.txt', 'f12.txt', 'f13.txt', 'f14.txt', 'f15.txt']],
]) {
  const plan = {}
  for (const name of names) plan[name] = `# ${name}\nwritten in round ${turn}\n`
  await runRound(FIVE, seq, turn, plan)
}

const before = await state(FIVE)
assert.equal(before.ok, true)
assert.equal(before.totals.files, 15)
assert.equal(before.totals.pending, 15)
assert.deepEqual(count(before.files), { pending: 15, accepted: 0, rejected: 0, partial: 0 })

const preview = await act({ op: 'rewindPreview', sessionId: FIVE, seq: 303 })
assert.equal(preview.body.ok, true, JSON.stringify(preview.body))
assert.deepEqual(preview.body.statuses, { pending: 6, accepted: 0, rejected: 0, partial: 0 })
assert.equal(preview.body.keep.length, 6)
assert.equal(preview.body.remove.length, 9)
assert.equal(preview.body.exact, true)
// A dry run must be a no-op.
assert.equal(disk.size, 15)
assert.equal((await state(FIVE)).totals.pending, 15)

const rewound = await act({ op: 'rewind', sessionId: FIVE, seq: 303 })
assert.equal(rewound.body.ok, true, JSON.stringify(rewound.body))
assert.equal(rewound.body.statuses.pending, 6)

const after = await state(FIVE)
assert.equal(after.totals.files, 6, 'only the rounds up to the checkpoint remain')
assert.equal(after.totals.pending, 6)
assert.deepEqual(count(after.files), { pending: 6, accepted: 0, rejected: 0, partial: 0 })
for (let index = 7; index <= 15; index += 1) {
  assert.equal(disk.has(abs('f' + index + '.txt')), false, `f${index}.txt should be gone`)
}
for (let index = 1; index <= 6; index += 1) {
  assert.ok(disk.get(abs('f' + index + '.txt'))?.includes(`# f${index}.txt`), `f${index}.txt should survive`)
}

// ------------------------------------------------------- 2. decisions travel

const MIXED = 'session-mixed'
disk.set(abs('base.txt'), 'line A\nline B\nline C\n')
await runRound(MIXED, 111, 1, { 'base.txt': 'line A\nline B step1\nline C\n', 'new1.txt': 'new one\n' })
await runRound(MIXED, 222, 2, { 'new2.txt': 'new two\n' })
await runRound(MIXED, 333, 3, { 'base.txt': 'line A\nline B step3\nline C\nline D\n', 'new3.txt': 'new three\n' })
await runRound(MIXED, 444, 4, { 'new4.txt': 'new four\n' })

// Everything below happens *after* round 3 ended, so the checkpoint must undo it.
const rejected = await act({ op: 'revertFile', sessionId: MIXED, path: 'new1.txt' })
assert.equal(rejected.body.ok, true, JSON.stringify(rejected.body))
assert.equal(disk.has(abs('new1.txt')), false, 'rejecting a creation deletes the file')
assert.equal((await act({ op: 'acceptFile', sessionId: MIXED, path: 'base.txt' })).body.ok, true)
assert.equal((await act({ op: 'acceptFile', sessionId: MIXED, path: 'new4.txt' })).body.ok, true)

const mixedBefore = await state(MIXED)
assert.deepEqual(count(mixedBefore.files), { pending: 2, accepted: 2, rejected: 1, partial: 0 })

const mixedPreview = await act({ op: 'rewindPreview', sessionId: MIXED, seq: 333 })
assert.equal(mixedPreview.body.ok, true, JSON.stringify(mixedPreview.body))
assert.deepEqual(mixedPreview.body.statuses, { pending: 4, accepted: 0, rejected: 0, partial: 0 })
assert.deepEqual(mixedPreview.body.remove, ['new4.txt'])

const mixedRewind = await act({ op: 'rewind', sessionId: MIXED, seq: 333 })
assert.equal(mixedRewind.body.ok, true, JSON.stringify(mixedRewind.body))

const mixedAfter = await state(MIXED)
assert.deepEqual(count(mixedAfter.files), { pending: 4, accepted: 0, rejected: 0, partial: 0 })
assert.equal(disk.get(abs('base.txt')), 'line A\nline B step3\nline C\nline D\n', 'content returns to round 3')
assert.equal(disk.get(abs('new1.txt')), 'new one\n', 'the rejected creation is redone')
assert.equal(disk.has(abs('new4.txt')), false)

// ------------------------------------------------- 3. a decision made before

const KEPT = 'session-kept'
await runRound(KEPT, 11, 1, { 'a.txt': 'a\n', 'b.txt': 'b\n' })
assert.equal((await act({ op: 'acceptFile', sessionId: KEPT, path: 'a.txt' })).body.ok, true)
await runRound(KEPT, 22, 2, { 'c.txt': 'c\n' })

const keptPreview = await act({ op: 'rewindPreview', sessionId: KEPT, seq: 22 })
// The checkpoint is the end of round 2, so `c.txt` is part of it; only the accept
// of `a.txt`, made before that round, survives.
assert.deepEqual(keptPreview.body.statuses, { pending: 2, accepted: 1, rejected: 0, partial: 0 })
const keptRewind = await act({ op: 'rewind', sessionId: KEPT, seq: 22 })
assert.equal(keptRewind.body.ok, true, JSON.stringify(keptRewind.body))
const keptAfter = await state(KEPT)
assert.deepEqual(count(keptAfter.files), { pending: 2, accepted: 1, rejected: 0, partial: 0 }, 'an earlier accept survives')
assert.equal(disk.get(abs('c.txt')), 'c\n', 'a file created by the checkpoint round stays')

// The rewound session keeps working: a later round is listed normally.
await runRound(KEPT, 33, 3, { 'd.txt': 'd\n' })
const keptLater = await state(KEPT)
assert.equal(keptLater.totals.files, 4, 'rounds after the rewind are recorded again')
assert.equal(keptLater.totals.pending, 3)

// Rewinding a second time must tighten the same watermark, not lose track of it.
const againRewind = await act({ op: 'rewind', sessionId: KEPT, seq: 22 })
assert.equal(againRewind.body.ok, true, JSON.stringify(againRewind.body))
const keptFinal = await state(KEPT)
assert.deepEqual(count(keptFinal.files), { pending: 2, accepted: 1, rejected: 0, partial: 0 })
assert.equal(disk.has(abs('d.txt')), false, 'the round recorded after the first rewind is dropped too')

console.log('OK: rewind restores content, keeps earlier decisions, undoes later ones, and drops later rounds')
