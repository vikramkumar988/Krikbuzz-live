import test from 'node:test'
import assert from 'node:assert/strict'
import { createInnings, applyDelivery, advance, newMatch, generate, points, overs, crr, nextPrediction, battingTeam, bowlerIndex, teams } from '../packages/cricket/engine.js'
const d=(batRuns=0,wide=false,noBall=false,wicket=false)=>({batRuns,wide,noBall,wicket})
test('extras, free hits, attribution and strike rotation',()=>{
  let s=createInnings()
  for(const x of [d(1),d(0,true),d(4),d(2,false,true)])s=applyDelivery(s,x)
  assert.deepEqual([s.runs,s.legal,s.wickets,s.extras,s.freeHit],[9,2,0,2,true])
  assert.throws(()=>applyDelivery(s,d(0,false,false,true)))
  for(const x of [d(),d(0,false,false,true),d(2),d(1)])s=applyDelivery(s,x)
  assert.deepEqual([s.runs,s.legal,s.wickets,s.bat,s.extras],[12,6,1,10,2])
  assert.equal(s.batters.reduce((n,b)=>n+b.runs,0),10)
  assert.equal(s.bowlers.reduce((n,b)=>n+b.runs,0),12)
  assert.equal(s.bowlers.reduce((n,b)=>n+b.wickets,0),1)
  assert.equal(overs(s.legal),'1.0');assert.equal(crr(s.runs,s.legal),12);assert.equal(crr(1,0),null)
})
test('winning extra and all-out close immediately',()=>{
  const won=applyDelivery(createInnings(1),d(0,true),1)
  assert.equal(won.done,true);assert.equal(won.legal,0);assert.throws(()=>applyDelivery(won,d()))
  let s=createInnings()
  for(let i=0;i<10;i++)s=applyDelivery(s,d(0,false,false,true))
  assert.equal(s.wickets,10);assert.equal(s.done,true)
})
test('recovery fixture preserves the pinned range through the next ball',()=>{
  let s=createInnings()
  for(const x of [...Array.from({length:10},()=>d(6)),d(3),d(0,false,false,true),d(0,false,false,true),...Array.from({length:9},()=>d())])s=applyDelivery(s,x)
  assert.deepEqual([s.runs,s.wickets,overs(s.legal)],[63,2,'3.4'])
  const rows=[]
  for(const x of [d(0,true),d(4),d(0,false,false,true),d(1),d(6),d(2)]){
    s=applyDelivery(s,x);rows.push({runs:s.runs,wickets:s.wickets,overs:overs(s.legal)})
  }
  assert.deepEqual(rows,[
    {runs:64,wickets:2,overs:'3.4'},{runs:68,wickets:2,overs:'3.5'},
    {runs:68,wickets:3,overs:'4.0'},{runs:69,wickets:3,overs:'4.1'},
    {runs:75,wickets:3,overs:'4.2'},{runs:77,wickets:3,overs:'4.3'}])
})
test('prediction scoring boundaries and opening on an extra',()=>{
  for(const [n,v] of [[0,[10,3,0]],[5,[10,3,0]],[6,[3,10,3]],[10,[3,10,3]],[11,[0,3,10]],[18,[0,3,10]]] as const)
    assert.deepEqual(['0-5','6-10','11+'].map(b=>points(b,n)),v)
  const m=newMatch();assert.equal(nextPrediction(m).over,1)
  const n=advance(m,d(0,true)).match
  assert.equal(nextPrediction(n).over,2);assert.equal(n.current.legal,0)
})
test('100 seeded simulations preserve player figures, strike, totals and replay',()=>{
  for(let seed=1;seed<=100;seed++){
    let match=newMatch(), seq=seed, count=0, runs=0, wickets=0, legal=0, cycles=0
    let striker=0,nonStriker=1,next=2
    let batters=Array.from({length:11},()=>({runs:0,balls:0,fours:0,sixes:0,out:false}))
    let bowlers=Array.from({length:11},()=>({runs:0,legal:0,wickets:0}))
    const deliveries:ReturnType<typeof generate>[]=[]
    while(cycles<2 && count<1000){
      const before=match, x=generate(before,seq++), out=advance(before,x)
      deliveries.push(x)
      const context='seed '+seed+' delivery '+count
      const team=battingTeam(before), bi=bowlerIndex(legal), valid=!x.wide&&!x.noBall
      assert.equal(out.detail.striker,teams[team].players[striker],context)
      assert.equal(out.detail.nonStriker,teams[team].players[nonStriker],context)
      assert.equal(out.detail.bowler,teams[1-team].players[bi],context)
      const batter=batters[striker], bowler=bowlers[bi]
      batter.runs+=x.batRuns;batter.balls+=Number(valid)
      batter.fours+=Number(x.batRuns===4);batter.sixes+=Number(x.batRuns===6);batter.out=x.wicket
      bowler.runs+=x.batRuns+Number(!valid);bowler.legal+=Number(valid);bowler.wickets+=Number(x.wicket)
      runs+=x.batRuns+Number(x.wide||x.noBall);wickets+=Number(x.wicket);legal+=Number(!x.wide&&!x.noBall)
      assert.deepEqual([out.detail.scoreAfter.runs,out.detail.scoreAfter.wickets,out.detail.scoreAfter.legal],[runs,wickets,legal], 'seed '+seed)
      assert.ok(wickets<=10 && legal<=30)
      assert.equal(out.detail.battingTeam,battingTeam(before)===0?'KAS':'HOW')
      const innings=applyDelivery(before.current,x,before.innings===2?before.first!.runs+1:null)
      assert.deepEqual(innings.batters,batters,context);assert.deepEqual(innings.bowlers,bowlers,context)
      if(x.wicket&&!innings.done)striker=next++
      if(x.batRuns%2)[striker,nonStriker]=[nonStriker,striker]
      if(valid&&legal%6===0)[striker,nonStriker]=[nonStriker,striker]
      assert.deepEqual([innings.striker,innings.nonStriker],[striker,nonStriker],context)
      if(innings.done)assert.throws(()=>applyDelivery(innings,{batRuns:0,wide:false,noBall:false,wicket:false}))
      match=out.match;count++
      if(out.inningsDone){
        runs=0;wickets=0;legal=0;striker=0;nonStriker=1;next=2
        batters=Array.from({length:11},()=>({runs:0,balls:0,fours:0,sixes:0,out:false}))
        bowlers=Array.from({length:11},()=>({runs:0,legal:0,wickets:0}))
        if(before.innings===2)cycles++
      }
    }
    assert.equal(cycles,2,'seed '+seed)
    const replay=deliveries.reduce((m,x)=>advance(m,x).match,newMatch())
    assert.deepEqual(replay,match,'replay seed '+seed)
  }
})
