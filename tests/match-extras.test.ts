import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, describeMatch, newMatch } from '../packages/cricket/engine.js'
import { playersOf } from '../packages/cricket/insights.js'
import { accuracy, liveStand, matchAward, milestones, overComparison } from '../apps/web/src/match-extras.js'
import { deliveryStrip } from '../apps/web/src/match-view.js'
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

test('current partnership keeps stable player order and separates extras, even on a no-ball boundary',()=>{
  const s=fixture(1,'nb4','wd',4)
  assert.deepEqual(liveStand(s),{players:[{name:'Arjun Rao',runs:1,balls:1},{name:'Dev Mehta',runs:8,balls:1}],
    extras:2,runs:11,balls:2})
  assert.equal(liveStand({...s,balls:s.balls.slice(-3)}),null)
  const after=fixture(1,'nb4','wd',4,'W')
  assert.equal(liveStand(after)?.runs,0)
  assert.deepEqual(liveStand(after)?.players.map(p=>p.name),['Arjun Rao','Kabir Shah'])
  const reset=fixture(...Array(30).fill(0))
  assert.equal(liveStand(reset)?.balls,0)
  assert.equal(liveStand(fixture(...Array(30).fill(0),'wd'))?.runs,0)
})

test('over comparison uses equal legal-ball counts, includes extras and stays on the last strip at rollover',()=>{
  const seq=['wd',2,'wd',1,0,0,0,4]
  const compare=(...events:(number|string)[])=>{
    const s=fixture(...seq,...events)
    return overComparison(s.balls,deliveryStrip(s))
  }
  assert.equal(compare(),null)
  assert.equal(compare('wd')?.current.balls,0)
  assert.equal(compare('wd','nb4',1)?.atSameBall,3)
  assert.equal(compare('wd','nb4',1)?.delta,4)
  assert.equal(compare(1,0)?.atSameBall,5)
  assert.equal(compare(1,0,'W',0,0,2)?.delta,-6)
  const partial=fixture(...seq,2)
  assert.equal(overComparison(partial.balls.slice(1),deliveryStrip(partial)),null)
  const chase=fixture(...seq,...Array(24).fill(0),1)
  assert.equal(overComparison(chase.balls,deliveryStrip(chase)),null)
})

test('award includes all-round contributions, recognises ties and omits zero-impact results',()=>{
  const winners=(...input:(number|string)[])=>matchAward(playersOf(fixture(...input).balls))
  assert.deepEqual(winners(...Array(60).fill(0)),[])
  const tied=winners(6,6,'W',...Array(57).fill(0))
  assert.deepEqual(tied.map(p=>[p.name,p.impact,p.best.seq]),[['Arjun Rao',12,1],['Soham Das',12,3]])
  const top=winners('W','W',...Array(28).fill(0), ...Array(8).fill('W'),4)
  assert.equal(top[0].name,'Yash Gill')
  assert.equal(top[0].impact,72)
  // Seven wickets bring Soham in. A single puts him back on strike.
  const both=winners('W','W',6,6,...Array(26).fill(0),...Array(3).fill(['W','W',0,0,0,0]).flat(),'W',0,0,0,0,0,1,4,0,0,0,0)
  assert.equal(both[0].name,'Soham Das')
  assert.equal(both[0].impact,28)
})

test('milestones combine events on one delivery, count crossings and reset at innings breaks',()=>{
  const s=fixture(6,6,6,6,'wd',6,'W',...Array(24).fill(0),6,6,6,6,6,1,...Array(24).fill(0))
  const marks=milestones(s.balls,s.state.lastResult!.text)
  assert.equal(marks.filter(m=>m.ball.seq===5).length,1)
  assert.ok(marks.find(m=>m.ball.seq===5)?.labels.includes('KAS reach 25'))
  assert.ok(marks.find(m=>m.ball.seq===5)?.labels.some(l=>l.includes('25 partnership')))
  assert.ok(marks.find(m=>m.ball.seq===6)?.labels.includes('Arjun Rao reaches 25'))
  assert.ok(marks.find(m=>m.ball.seq===7)?.labels.includes('Over 1 · 31 runs'))
  assert.equal(marks.filter(m=>m.kind==='close').length,2)
  assert.ok(marks.at(-1)?.labels.includes('Match tied'))
  const streak=milestones(fixture('W','W','W').balls)
  assert.ok(streak[2].labels[0].includes('Hat-trick'))
})

test('accuracy ranges ignore pending and void picks and preserve newest-first settled order',()=>{
  const rows=[null,10,3,0,...Array(9).fill(10),null].map((points,i)=>({
    id:String(i),points,status:i===0?'pending':points===null?'void':'settled',
    bucket:i===2?'11+':'0-5',actual:null,cycle_id:i<4?2:1,innings:1,over_no:1
  }))
  const current=accuracy(rows,2,'This match')
  assert.deepEqual([current.accuracy,current.streak,current.points,current.miss,current.adjacent],[33,1,13,1,1])
  assert.deepEqual(current.breakdown.map(b=>b.accuracy),[50,null,0])
  assert.equal(accuracy(rows,2,'All matches').accuracy,83)
  assert.equal(accuracy(rows,2,'Last 10').accuracy,80)
  assert.equal(accuracy(rows,3,'This match').accuracy,null)
})
