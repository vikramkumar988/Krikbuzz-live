import { readFileSync } from 'node:fs'
import { createInnings, applyDelivery, overs, crr, points } from '../dist/server/packages/cricket/engine.js'
const input=JSON.parse(readFileSync(process.argv[2],'utf8'))
const scores=input.cases.map(c=>{
  let state=createInnings(c.target,c.limit)
  const rows=c.inputs.map((delivery,i)=>{
    const over=Math.floor(state.legal/6)+1
    state=applyDelivery(state,delivery,c.target,c.limit)
    return {seq:i+1,over,runs:state.runs,wickets:state.wickets,legal:state.legal,bat:state.bat,
      extras:state.extras,overs:overs(state.legal),crr:crr(state.runs,state.legal),freeHitNext:state.freeHit,done:state.done}
  })
  return {id:c.id,rows}
})
const pointsResult=input.totals.map(runs=>({runs,byBucket:['0-5','6-10','11+'].map(b=>points(b,runs))}))
console.log(JSON.stringify({scores,points:pointsResult},null,2))
