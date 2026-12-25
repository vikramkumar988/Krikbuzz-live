// Local, opt-in repair of empty jobs left by the old AI-disabled worker.
// Retains the original status in the result, never touches a recorded result,
// sends no notifications and never calls a model.
import assert from 'node:assert/strict'
import { commentary, fallbackHighlights, line } from '../dist/server/apps/server/ai.js'
import { pool, transaction } from '../dist/server/apps/server/db.js'
const url=new URL(process.env.DATABASE_URL||'postgres://krikbuzz@127.0.0.1:55433/krikbuzz')
assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&/^\/krikbuzz(?:_free_[a-f0-9]{32})?$/.test(url.pathname))
const apply=process.argv.includes('--apply')
try{
  const counts=await transaction(async c=>{
    const {rows}=await c.query(`SELECT id,kind,seq,payload FROM jobs
      WHERE match_id='demo' AND kind IN ('commentary','summary') AND result IS NULL
        AND status='unavailable' AND attempts=0 ORDER BY seq,kind FOR UPDATE`)
    if(!rows.length)return {commentary:0,summary:0}
    const {rows:balls}=await c.query(`SELECT seq,payload FROM balls WHERE match_id='demo' AND seq<=$1 ORDER BY seq`,[rows.at(-1).seq])
    const bySeq=new Map(),groups=new Map()
    for(const b of balls){
      bySeq.set(b.seq,b.payload)
      const key=b.payload.cycleId+'/'+b.payload.innings
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(b)
    }
    const counts={commentary:0,summary:0}
    const changes=rows.map(({id,kind,seq,payload})=>{
      const result={source:'deterministic',recoveredFrom:'unavailable'}
      const b=bySeq.get(seq)
      assert.equal(b.seq,seq)
      if(kind==='commentary'){
        assert.deepEqual(payload,b)
        Object.assign(result,{seq,text:commentary(b)})
      }else{
        assert.equal(b.cycleId,payload.cycleId)
        assert.equal(b.innings,payload.innings)
        assert.equal(b.inningsDone,true)
        assert.equal(b.scoreAfter.runs,payload.score.runs)
        assert.equal(b.scoreAfter.wickets,payload.score.wickets)
        const innings=groups.get(payload.cycleId+'/'+payload.innings).filter(x=>x.seq<=seq)
        const highlights=fallbackHighlights(innings).map(id=>{
          if(id==='total')return {id,seq,text:'Innings total '+payload.score.runs+'/'+payload.score.wickets}
          if(id==='length')return {id,seq,text:payload.score.legal+' legal balls in '+innings.length+' deliveries'}
          const n=Number(id.slice(5))
          return {id,seq:n,text:line(bySeq.get(n))}
        })
        Object.assign(result,payload,{highlights})
      }
      counts[kind]++
      return {id,result}
    })
    if(apply)for(let i=0;i<changes.length;i+=500){
      const batch=changes.slice(i,i+500)
      const r=await c.query(`UPDATE jobs j SET result=x.result,status='done' FROM
        jsonb_to_recordset($1::jsonb) AS x(id bigint,result jsonb)
        WHERE j.id=x.id AND j.status='unavailable' AND j.attempts=0 AND j.result IS NULL`,[JSON.stringify(batch)])
      assert.equal(r.rowCount,batch.length)
    }
    return counts
  })
  console.log(apply?'Recovered local jobs':'Dry run only',counts)
}finally{await pool.end()}
