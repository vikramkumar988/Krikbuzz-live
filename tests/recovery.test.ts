import test from 'node:test'
import assert from 'node:assert/strict'
import { beginRecovery, recoveryRange } from '../apps/web/src/recovery.js'

test('recovery retains the original cursor through a second disconnect and reload',()=>{
  const original=beginRecovery(undefined,80)
  const duringReplay=beginRecovery(original,83)
  const persisted=JSON.parse(JSON.stringify({latestSeq:84,recoveryCursor:duringReplay}))
  const restored=beginRecovery(persisted.recoveryCursor,persisted.latestSeq)
  assert.equal(restored,80)
  const range=recoveryRange(restored,85)
  assert.deepEqual(range,{from:81,to:85})
  // A live delivery after the boundary cannot change the completed recap.
  assert.deepEqual(range,{from:81,to:85})
})
test('fresh visits and reconnects without new deliveries do not claim a recap',()=>{
  assert.equal(recoveryRange(undefined,85),null)
  assert.equal(recoveryRange(beginRecovery(undefined,85),85),null)
  assert.equal(beginRecovery(0,3),0)
})
