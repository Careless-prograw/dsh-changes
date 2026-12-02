/**
 * A file can disappear between the round that changed it and the review.
 *
 * The change recorder never reports deletions, so an agent that deletes a file —
 * or folds it into another one — leaves a pending entry whose bytes are gone. That
 * is how the panel ended up reporting a raw `cannot read ...: not found` when the
 * user pressed "revert all", and why one such entry blocked the whole bulk action.
 *
 * The rules this pins down:
 *   - rejecting a vanished file explains itself, and never echoes `ENOENT`;
 *   - the entry stays pending, because nothing was written;
 *   - "revert all" reverts what it can and lists the vanished ones separately;
 *   - accepting is the documented way to clear such an entry;
 *   - a *creation* that is already gone is already undone, so rejecting settles it.
 */
import assert from 'node:assert/strict'
import { abs, count, createHost } from './fake-host.mjs'

const { disk, runRound, act, state, rm } = await createHost()

const S = 'session-gone'
// Round 1 creates two files, round 2 edits one of them.
await runRound(S, 10, 1, { 'gone.txt': 'a\nb\nc\n', 'kept.txt': 'x\n' })
await runRound(S, 20, 2, { 'gone.txt': 'a\nB\nc\n' })
// The agent removes one of them afterwards; the recorder says nothing about it.
rm('gone.txt')

assert.deepEqual(count((await state(S)).files), { pending: 2, accepted: 0, rejected: 0, partial: 0 })

const single = await act({ op: 'revertFile', sessionId: S, path: 'gone.txt' })
assert.equal(single.body.ok, false)
assert.equal(single.body.code, 'missing')
assert.match(single.body.error, /不在磁盘上/)
assert.ok(
  !/ENOENT|ENOTDIR|not found/i.test(single.body.error ?? ''),
  `a raw filesystem error leaked: ${single.body.error}`,
)
assert.equal((await state(S)).totals.pending, 2, 'nothing was written, so nothing was settled')

const all = await act({ op: 'rejectAll', sessionId: S })
assert.equal(all.body.ok, true, JSON.stringify(all.body))
assert.equal(all.body.handled, 1)
assert.deepEqual(all.body.missing, ['gone.txt'])
assert.equal(all.body.failures.length, 0, 'a vanished file is not a failure of the bulk action')
assert.equal(disk.has(abs('kept.txt')), false, 'the file that still exists was reverted')

assert.deepEqual(count((await state(S)).files), { pending: 1, accepted: 0, rejected: 1, partial: 0 })

// Accepting is the way out: the change no longer exists, so keeping it is a no-op.
assert.equal((await act({ op: 'acceptFile', sessionId: S, path: 'gone.txt' })).body.ok, true)
assert.equal((await state(S)).totals.pending, 0)

// A creation that is already gone needs no undo at all.
const T = 'session-created-then-gone'
await runRound(T, 30, 1, { 'temp.txt': 'only\n' })
rm('temp.txt')
const settled = await act({ op: 'revertFile', sessionId: T, path: 'temp.txt' })
assert.equal(settled.body.ok, true, JSON.stringify(settled.body))
assert.equal(settled.body.alreadyGone, undefined, 'the response stays the plain success shape')
assert.equal((await state(T)).totals.pending, 0, 'the entry is settled instead of stuck')

console.log('OK: a vanished file reports itself, revert-all skips it, and a vanished creation settles')
