import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newMatch, type Match } from '../packages/cricket/engine.js'
import type { Ball } from '../apps/web/src/live.js'
import { matchHighlights } from '../apps/web/src/highlights.js'

function play(tokens:string) {
  let state:Match=newMatch()
  const balls:Ball[]=[]
  for(const token of tokens.split(' ')) {
    const input={wide:token==='wd',noBall:token.startsWith('nb'),wicket:token==='W',batRuns:parseInt(token.replace('nb',''))||0}
    const next=advance(state,input)
    balls.push({type:'ball',matchId:'demo',seq:balls.length+1,recordedAtMs:0,...next.detail,
      batRuns:input.batRuns,wicket:input.wicket,extras:{wide:+input.wide,noBall:+input.noBall}})
    state=next.match
  }
  return {state,balls,latestSeq:balls.length}
}
test('headlines use actual player attribution and ignore dots and ordinary extras',()=>{
  const snap=play('1 wd 4 nb6 0 W 2 1')
  const stories=matchHighlights(snap)
  assert.deepEqual(stories.map(s=>[s.kind,s.ball.seq]),[['wicket',6],['six',4],['four',3]])
  assert.equal(stories[0].headline,'Soham Das dismisses Dev Mehta')
  assert.equal(stories[1].headline,'Dev Mehta hits a six off a no-ball')
  assert.equal(stories[2].ball.scoreAfter.runs,6)
  assert.equal(stories[1].ball.legalBalls,2)
  assert.deepEqual(matchHighlights(play('wd 0 nb0 1 3')),[])
})
test('the score threshold is crossed once and resets at the innings break',()=>{
  const snap=play('6 6 6 6 6 6 6 6 1 wd 1 2')
  const milestones=matchHighlights(snap).filter(x=>x.kind==='milestone')
  assert.equal(milestones.length,1)
  assert.equal(milestones[0].ball.seq,10)
  assert.match(milestones[0].headline,/50 runs/)
})
test('chase and result headlines keep the closing delivery even when a cycle rolls over',()=>{
  const snap=play([...Array(30).fill('0'),'wd','1'].join(' '))
  const stories=matchHighlights(snap)
  assert.deepEqual(stories.map(s=>[s.kind,s.ball.seq]),[['result',31],['innings',30]])
  assert.equal(stories[1].headline,'HOW need 1 to win')
  assert.equal(stories[0].headline,'Howrah Hawks won by 10 wickets')
  assert.equal(stories[0].ball.scoreAfter.legal,0)
  assert.equal(snap.state.cycleId,2)
  assert.equal(matchHighlights(play([...Array(30).fill('0'),'6'].join(' ')))[0].ball.batRuns,6)
  assert.equal(matchHighlights(play(Array(60).fill('0').join(' ')))[0].headline,'Match tied')
})
test('reconnected and new tabs agree at a cursor, excluding superseded and future deliveries',()=>{
  const snap=play(Array(80).fill('4').join(' '))
  const live=matchHighlights(snap)
  assert.deepEqual(live,matchHighlights({...snap,balls:snap.balls.slice(-60)}))
  assert.ok(live.every(s=>s.ball.seq>20&&s.ball.seq<=80))
  assert.equal(matchHighlights({...snap,latestSeq:79})[0].ball.seq,79)
})
test('a hat-trick needs three successive wickets from one bowler',()=>{
  assert.equal(matchHighlights(play('W W W'))[0].kind,'hat-trick')
  for(const tokens of ['W W 0 W','W wd W W','0 0 0 0 W W W','W W W W']){
    assert.equal(matchHighlights(play(tokens))[0].kind,'wicket')
  }
})
test('a boundary crossing a team milestone keeps its no-ball attribution',()=>{
  const stories=matchHighlights(play('6 6 6 6 6 6 6 1 nb6 4'))
  assert.equal(stories[1].kind,'six')
  assert.match(stories[1].headline,/off a no-ball · KAS reach 50/)
  assert.doesNotMatch(stories[0].headline,/reach/)
})
