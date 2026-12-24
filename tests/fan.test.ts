import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeCrowd } from '../packages/cricket/reactions.js'
import { cardText, replayNumber } from '../apps/web/src/score-card.js'
import type { Ball } from '../apps/web/src/live.js'

test('late votes and earlier match totals cannot overwrite the current pulse',()=>{
  const first={cycleId:3,revision:16,counts:{fire:1,love:0,wow:0,nervous:0}}
  const removed={...first,revision:17,counts:{...first.counts,fire:0}}
  assert.equal(mergeCrowd(null,first,3),first)
  assert.equal(mergeCrowd(first,removed,3),removed)
  assert.equal(mergeCrowd(removed,first,3),removed)
  assert.equal(mergeCrowd(first,removed,4),null)
  assert.equal(mergeCrowd(removed,{...first,cycleId:2,revision:20},3),removed)
})

test('only a positive safe delivery number opens a shared replay',()=>{
  assert.equal(replayNumber('?ball=57'),57)
  for(const value of ['','0','-5','abc','2.5','1e5','9007199254740992'])
    assert.equal(replayNumber('?ball='+value),undefined)
})

test('a score export uses the recorded extras, actors, match and frozen sequence',()=>{
  const ball={cycleId:9,seq:291,battingTeam:'KAS',bowlingTeam:'HOW',innings:2,
    striker:'Pran Sen',batRuns:6,extras:{wide:0,noBall:1},scoreAfter:{runs:50,wickets:2,overs:'4.2'}} as Ball
  const text=cardText({ball,result:'Kashi Kites won by 8 wickets'})
  assert.match(text,/Simulated T5 · Match 9/)
  assert.match(text,/KAS 50\/2 in 4.2 overs vs HOW/)
  assert.match(text,/Delivery #291 · Pran Sen · no-ball \+ 6 off the bat/)
  assert.match(text,/won by 8 wickets/)
})
