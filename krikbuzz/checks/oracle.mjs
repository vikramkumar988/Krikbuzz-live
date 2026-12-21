// Run from repository root with Node 24. No application imports in this oracle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const scenarios = [
 ['extras','1 wd 4 nb2 0 W 2 1',[12,1,6]],
 ['illegal-first','wd nb0 6 0 0 0 0 0',[8,0,6]],
 ['over-transition','0 0 0 0 0 1 wd 4',[6,0,7]],
 ['free-hit-carried','nb0 wd 2 W',[4,1,2]],
 ['maiden','0 0 0 0 0 0',[0,0,6]],
 ['all-out','W W W W W W W W W W',[0,10,10]],
 ['winning-wide','4 wd',[5,0,1],5],
 ['winning-no-ball','nb0',[1,0,0],1],
 ['tie','0 1 1 1 1 0',[4,0,6],5,6]
]
function vector([id,actions,final,target=null,limit=30]){
 let runs=0, wickets=0, legal=0, bat=0, extras=0, free=false, done=false
 const steps=actions.split(' ').map((token,i)=>{
  assert(!done)
  const nb=token.startsWith('nb'), wide=token==='wd', wicket=token==='W'
  const valid=!nb&&!wide
  assert(!(free && wicket))
  const batRuns=wide||wicket?0:Number(nb?token.slice(2):token)
  const input={batRuns,wide,noBall:nb,wicket}
  const over=1+Math.floor(legal/6)
  bat+=batRuns; extras+=Number(!valid); legal+=Number(valid)
  wickets+=Number(wicket); runs=bat+extras
  free=nb||(free&&wide)
  done=wickets===10||legal===limit||(target!==null&&runs>=target)
  const expected={seq:i+1,over,runs,wickets,legal,bat,extras,overs:Math.floor(legal/6)+'.'+legal%6,
   crr:legal?Number((6*runs/legal).toFixed(2)):null,freeHitNext:free&&!done,done}
  return {input,expected}
 })
 assert.deepEqual([runs,wickets,legal],final)
 return {id,target,limit,steps}
}
const cases=scenarios.map(vector)
const points=[0,5,6,10,11,18].map(runs=>({runs,byBucket:runs<6?[10,3,0]:runs<11?[3,10,3]:[0,3,10]}))
const expected={scores:cases.map(c=>({id:c.id,rows:c.steps.map(s=>s.expected)})),points}
if(process.argv[2]==='--input'){
 console.log(JSON.stringify({cases:cases.map(({id,target,limit,steps})=>({id,target,limit,inputs:steps.map(s=>s.input)})),totals:points.map(p=>p.runs)},null,2))
}else if(process.argv[2]==='--example')console.log(JSON.stringify(expected,null,2))
else if(process.argv[2]){
 assert.deepEqual(JSON.parse(readFileSync(process.argv[2],'utf8')),expected)
 console.log('PASS reducer export matches all prefixes and 18 bucket outcomes')
}else console.log('Oracle self-check only.',cases.length,'scenarios,',cases.reduce((a,c)=>a+c.steps.length,0),'deliveries')
