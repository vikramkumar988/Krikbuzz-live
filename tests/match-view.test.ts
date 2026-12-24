import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, describeMatch, newMatch } from '../packages/cricket/engine.js'
import { deliveryStrip, lineupFor } from '../apps/web/src/match-view.js'
import type { Ball } from '../apps/web/src/live.js'

function fixture(...events:(number|string)[]){
  let match=newMatch()
  const balls:Ball[]=[]
  for(const token of events){
    const d={batRuns:typeof token==='number'?token:token==='nb4'?4:0,wide:token==='wd',noBall:token==='nb4',wicket:token==='W'}
    const next=advance(match,d)
    balls.push({type:'ball',matchId:'demo',recordedAtMs:0,seq:balls.length+1,...next.detail,
      batRuns:d.batRuns,wicket:d.wicket,extras:{wide:+d.wide,noBall:+d.noBall}})
    match=next.match
  }
  return {...describeMatch(match,balls.length),balls}
}

test('the sixth legal ball remains on screen until another delivery arrives',()=>{
  const first=[1,0,2,3,4]
  assert.equal(deliveryStrip(fixture()).remaining,6)
  assert.equal(deliveryStrip(fixture(...first)).remaining,1)
  for(const final of [0,1,2,3,4,6,'W']){
    const s=fixture(...first,final), strip=deliveryStrip(s)
    assert.equal(strip.complete,true)
    assert.equal(strip.events.length,6)
    assert.equal(strip.events.at(-1)?.seq,6)
    assert.equal(strip.over,1)
    assert.equal(strip.runs,10+(typeof final==='number'?final:0))
    assert.equal(strip.remaining,0)
    assert.equal(s.over,2)
    assert.equal(s.nextPrediction.over,2)
    const next=deliveryStrip(fixture(...first,final,'wd'))
    assert.deepEqual(next.events.map(b=>b.seq),[7])
    assert.equal(next.over,2)
    assert.equal(next.remaining,6)
  }
})

test('extras do not use a circle for a legal delivery and over totals survive a short history',()=>{
  const first=[4,0,2,0,1,'wd','nb4']
  const open=deliveryStrip(fixture(...first))
  assert.equal(open.complete,false)
  assert.equal(open.remaining,1)
  const s=fixture(...first,6), done=deliveryStrip(s)
  assert.equal(done.events.length,8)
  assert.equal(done.remaining,0)
  assert.equal(done.runs,19)
  const short=deliveryStrip({...s,balls:s.balls.slice(-2)})
  assert.equal(short.truncated,true)
  assert.equal(short.runs,19)
})

test('last over stays attached to its own innings and match even on early endings',()=>{
  const first=Array(30).fill(0)
  const closed=deliveryStrip(fixture(...first))
  assert.equal(closed.over,5)
  assert.equal(closed.closedTeam,'KAS')
  assert.equal(closed.events.length,6)
  const won=deliveryStrip(fixture(...first,'wd'))
  assert.equal(won.closedTeam,'HOW')
  assert.equal(won.runs,1)
  assert.equal(won.remaining,0)
  assert.equal(won.events.length,1)
  const again=deliveryStrip(fixture(...first,'wd',4))
  assert.equal(again.runs,4)
  assert.equal(again.events.length,1)
  assert.equal(again.closedTeam,null)
  const allOut=deliveryStrip(fixture(...Array(10).fill('W')))
  assert.equal(allOut.events.length,4)
  assert.equal(allOut.remaining,0)
})

test('lineups use the correct batting and bowling innings for all 22 players',()=>{
  const state=fixture(4,0,2,0,1,'wd','nb4',6,'W')
  const [a,b]=state.teams.map(t=>lineupFor(state,t))
  assert.equal(new Set([...a,...b].map(p=>p.name)).size,22)
  assert.deepEqual(a.filter(p=>p.active).map(p=>p.label),['Non-striker','Striker'])
  assert.equal(a[0].status,'Out')
  assert.equal(a[0].battingLine,'7 (6)')
  assert.equal(a[1].battingLine,'10 (1)')
  assert.equal(a[3].status,'Next in')
  assert.equal(b[8].bowlingLine,'0/19 (1.0)')
  assert.equal(b[9].bowlingLine,'1/0 (0.1)')
  assert.equal(b[9].recent?.seq,9)
  assert.equal(b[9].label,'Bowling now')
  assert.equal(b[0].status,'Yet to bat')
})

test('chase switches batting order and a new game clears player history',()=>{
  const first=[6,...Array(29).fill(0)]
  const chase=fixture(...first,4)
  const [a,b]=chase.teams.map(t=>lineupFor(chase,t))
  assert.equal(a[0].status,'Not out')
  assert.equal(a[10].status,'Did not bat')
  assert.equal(a[8].bowlingLine,'0/4 (0.1)')
  assert.equal(b[0].battingLine,'4 (1)')
  assert.equal(b[8].bowlingLine,'0/6 (1.0)')
  const fresh=fixture(...first,4,4)
  assert.equal(fresh.cycleId,2)
  const rows=fresh.teams.flatMap(t=>lineupFor(fresh,t))
  assert.equal(rows.some(p=>p.recent),false)
  assert.equal(rows.find(p=>p.name==='Ayan Bose')?.label,'Striker')
})
