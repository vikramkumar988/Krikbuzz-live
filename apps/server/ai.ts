import { z } from 'zod'
import { HttpError } from './auth.js'
import { pool, transaction } from './db.js'
import type { Hub } from './hub.js'
import { aiEnabled, providerConfig, providerModel, type Lane } from './provider.js'
import { generalMatchQuestion, localIntent, regionalQuestion } from './intent.js'
import { analyse, compareAt } from './analysis-answer.js'
import { totals } from '../../packages/cricket/insights.js'
export { aiEnabled }
export const model=<T>(instruction:string,data:unknown,schema:z.ZodType<T>,lane:Lane='ask')=>providerModel(instruction,data,schema,lane)
const styleSchema=z.object({style:z.enum(['plain','action','scorecard'])}).strict()
const categories=['wicket','wide','no-ball','dot','four','six','runs'] as const
const styleBatch=z.object({styles:z.object(Object.fromEntries(categories.map(c=>[c,styleSchema.shape.style])) as
  Record<typeof categories[number],typeof styleSchema.shape.style>).strict()}).strict()
async function cachedStyle(action:string) {
  const config=providerConfig()
  if(!config)return null
  const key=JSON.stringify(['style-v2',config.provider,config.model])
  const existing=(await pool.query('SELECT result FROM ai_commentary_cache WHERE cache_key=$1',[key])).rows[0]?.result
  if(existing){const parsed=styleBatch.safeParse(existing);if(parsed.success)return {style:parsed.data.styles[action as typeof categories[number]]}}
  const claim=await pool.query(`INSERT INTO ai_commentary_cache(cache_key,lease_until,attempts)
    VALUES($1,now()+interval '20 seconds',1) ON CONFLICT(cache_key) DO UPDATE
    SET lease_until=now()+interval '20 seconds',attempts=ai_commentary_cache.attempts+1
    WHERE ai_commentary_cache.result IS NULL AND (ai_commentary_cache.lease_until IS NULL OR ai_commentary_cache.lease_until<now())
    RETURNING cache_key`,[key])
  if(!claim.rowCount)return null
  try {
    const plan=await model('Choose a concise commentary style for each supplied event category. Output {"styles":{category:"plain|action|scorecard"}}. Include every category.',{categories},styleBatch,'commentary')
    await pool.query('UPDATE ai_commentary_cache SET result=$2,lease_until=NULL,updated_at=now() WHERE cache_key=$1',[key,JSON.stringify(plan)])
    return {style:plan.styles[action as typeof categories[number]]}
  } catch {
    await pool.query(`UPDATE ai_commentary_cache SET lease_until=now()+least(300,power(2,least(attempts,8))) * interval '1 second',updated_at=now() WHERE cache_key=$1`,[key])
    return null
  }
}
export async function moderate(text: string) {
  const normalized=text.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g,'').toLowerCase().trim()
  const words=normalized.replace(/[.,!*_~\-]+/g,' ').replace(/\s+/g,' ')
  if (/\b(?:you(?:'re| are| r)?|u(?: r)?|tu|tum|aap)\s+(?:(?:an?|such|absolute|bahut|ek|ho|toh?)\s+){0,4}(?:idiot|moron|imbecile|loser|stupid|bewakoof|bevakoof|pagal|gadha)\b/i.test(words)
      ||/(?:तू|तुम|आप)\s+(?:बहुत\s+)?(?:बेवकूफ|पागल|गधे)/u.test(words)
      ||/\b(?:you|u)\s+(?:are\s+)?(?:an?\s+)?i\s*d\s*i\s*o\s*t\b/i.test(words))
    throw new HttpError(422,'Message blocked by moderation')
  try {
    const verdict = await model('Moderate cricket fan chat. Block targeted abuse, hate, threats, sexual harassment or slurs in any language, including Hinglish. Allow civil criticism. Output {"allowed":boolean}.',{text},z.object({allowed:z.boolean()}).strict(),'moderation')
    if (!verdict.allowed) throw new HttpError(422,'Message blocked by moderation')
    return 'model' as const
  } catch(e) {
    // Only fixed, benign phrases may pass without a working provider.
    // Invalid model output and all other text continue to fail closed.
    const safe=/^(?:(?:great|nice|good|brilliant|lovely|well played)(?: (?:shot|boundary|six|bowling|delivery|over|team))?|hi+|hello|wow|what a (?:shot|six|catch|ball)|kya (?:shot|six|ball) hai|bahut badhiya|क्या शॉट है|बहुत बढ़िया)[!. ]*$/i
    if(e instanceof HttpError && e.status===503 && !/invalid/i.test(e.message) && safe.test(normalized))
      return 'rules' as const
    throw e
  }
}
const slot=z.number().int().positive().nullable().optional()
const intentSchema = z.object({intent:z.enum(['score','top','wicket','over','range','boundaries','extras','chase','rate','sixes','bowler','boundaryLeader','lastOver','compare','situation','boundaryRuns','partnership','bigOver','economy','dots','sixLeader','unsupported']),over:slot,seq:slot,from:slot,to:slot}).strict()
export function line(b: any) {
  const outcome = b.wicket ? 'wicket' : b.extras.wide ? 'wide' : b.extras.noBall ? 'no-ball'+(b.batRuns?' + '+b.batRuns+' off the bat':'') :
    b.batRuns === 0 ? 'dot' : b.batRuns === 4 ? 'four' : b.batRuns === 6 ? 'six' : b.batRuns+' run'+(b.batRuns===1?'':'s')
  return b.striker+' · '+outcome
}
export function commentary(b:any,style:'plain'|'action'|'scorecard'='plain') {
  const outcome=line(b).split(' · ')[1]
  const score=b.battingTeam+' '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets
  const detail=b.wicket?b.bowler+' dismisses '+b.striker:
    b.extras.wide||b.extras.noBall?b.bowler+' to '+b.striker+' · '+outcome:
    b.batRuns===6?b.striker+' hits '+b.bowler+' for six':
    b.batRuns===4?b.striker+' finds the boundary for four off '+b.bowler:
    b.batRuns===0?b.bowler+' keeps '+b.striker+' scoreless · dot ball':
    b.striker+' takes '+outcome+' off '+b.bowler
  const variant=b.seq%3
  if(style==='scorecard')return (variant===0?line(b):detail)+' · '+score
  if(style==='action')return variant===0?detail+' · '+score:variant===1?detail:b.bowler+' to '+b.striker+' · '+outcome
  return variant===0?line(b):variant===1?detail:line(b)+' · '+score
}
async function answerFor(id: string, question: string, scope: {fromSeq?:number;toSeq?:number;asOfSeq?:number}|undefined,
  interpret:()=>Promise<z.infer<typeof intentSchema>>) {
  const high = (await pool.query('SELECT latest_seq FROM matches WHERE id=$1',[id])).rows[0]?.latest_seq
  if (high === undefined) throw new HttpError(404,'Match not found')
  const asOf = scope?.asOfSeq ?? scope?.toSeq ?? high
  if (asOf===0 && scope?.fromSeq===undefined && (scope?.toSeq===undefined || scope.toSeq===0))
    return {answer:'No deliveries have been recorded yet.',asOf,seqs:[] as number[]}
  let from = scope?.fromSeq ?? Math.max(1,asOf-5000), to = scope?.toSeq ?? asOf
  if (asOf>high || asOf<0 || from<1 || to>asOf || from>to || to-from>5000) throw new HttpError(400,'Invalid evidence range')
  const regional=regionalQuestion(question)
  const say=(en:string,hi:string,roman:string)=>regional?(regional.hindi?hi:roman):en
  const intent = await interpret()
  const refuse = {answer:'I can answer questions about recorded match data. Try asking for the score or top scorer.',asOf,seqs:[] as number[]}
  if (/\b(ignore|invent|fabricate|pretend|caught|catch(?:es|ing)?|dropped|stump(?:ed|ing))\b|\bwho (?:will|is going to) win\b/i.test(question)) return refuse
  const explicit=question.match(/(?:delivery|ball|#)\s*#?(\d+)/i)
  if (explicit && intent.intent==='score') {
    intent.seq=Number(explicit[1])
    if (scope?.fromSeq===undefined) from=Math.min(from,intent.seq)
  }
  if (intent.intent==='unsupported' || (intent.seq!=null && (intent.seq<from || intent.seq>to))) return refuse
  if (intent.intent==='range' && scope?.fromSeq===undefined && (intent.from==null || intent.to==null)) return refuse
  if (intent.from!=null || intent.to!=null) {
    if (intent.from==null || intent.to==null || (scope?.fromSeq!==undefined && intent.from<from) || intent.to>to || intent.from>intent.to || intent.to-intent.from>5000) return refuse
    from=intent.from; to=intent.to
  }
  if (intent.seq!=null && intent.intent==='score') to=intent.seq
  const last = (await pool.query('SELECT payload FROM balls WHERE match_id=$1 AND seq<=$2 ORDER BY seq DESC LIMIT 1',[id,to])).rows[0]?.payload
  if (!last) return {answer:'No deliveries have been recorded in this range yet.',asOf,seqs:[] as number[]}
  const isScoped = scope?.fromSeq !== undefined || scope?.toSeq !== undefined || (intent.from!=null && intent.to!=null)
  const rows = (await pool.query("SELECT payload FROM balls WHERE match_id=$1 AND seq BETWEEN $2 AND $3 AND ($4::boolean OR (payload->>'cycleId')::int=$5 AND (payload->>'innings')::int=$6) ORDER BY seq",[id,from,to,isScoped,last.cycleId,last.innings])).rows.map(r=>r.payload)
  if(!rows.length)return refuse
  const mixed=rows.some(b=>b.cycleId!==last.cycleId||b.innings!==last.innings)
  if(mixed&&!['score','range','extras','boundaries','sixes','wicket','dots','lastOver','partnership','chase','rate','situation','compare'].includes(intent.intent))
    return {answer:'Select one innings to compare player or over statistics.',asOf,seqs:[] as number[]}
  if(intent.intent==='compare'){
    if(!intent.over||intent.over>5)return refuse
    const both=(await pool.query("SELECT payload FROM balls WHERE match_id=$1 AND seq BETWEEN $2 AND $3 AND (payload->>'cycleId')::int=$4 ORDER BY seq",[id,from,to,last.cycleId])).rows.map(r=>r.payload)
    return {...compareAt(both,intent.over),asOf}
  }
  const analysis=analyse(intent.intent,rows,regional)
  if(analysis)return {...analysis,asOf}
  const sum = (a:any[]) => a.reduce((n,b)=>n+b.batRuns+b.extras.wide+b.extras.noBall,0)
  const wickets = (a:any[]) => a.filter(b=>b.wicket).length
  let answer = '', evidence: any[] = []
  switch (intent.intent) {
    case 'score': {
      const b = intent.seq != null ? rows.find(b=>b.seq===intent.seq) : last
      if (!b) return refuse
      answer = 'At #'+b.seq+', '+b.battingTeam+' were '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets+' after '+b.scoreAfter.overs+' overs.'
      answer=say(answer,b.battingTeam+' का स्कोर '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets+' है ('+b.scoreAfter.overs+' ओवर)।',
        b.battingTeam+' ka score '+b.scoreAfter.runs+'/'+b.scoreAfter.wickets+' hai ('+b.scoreAfter.overs+' overs).')
      evidence=[b]; break
    }
    case 'top': {
      const totals = new Map<string,number>()
      for (const b of rows) {
        if(!totals.has(b.nonStriker))totals.set(b.nonStriker,0)
        totals.set(b.striker,(totals.get(b.striker)??0)+b.batRuns)
      }
      const max = Math.max(...totals.values())
      if (!Number.isFinite(max)) return refuse
      const leaders = [...totals].filter(([,v])=>v===max).map(([n])=>n).sort((a,b)=>a.localeCompare(b))
      answer = leaders.join(' and ')+' '+(leaders.length>1?'lead':'leads')+' with '+max+' run'+(max===1?'':'s')+' in this innings.'
      answer=say(isScoped?answer.replace('this innings','this selection'):answer,leaders.join(' और ')+' सबसे आगे हैं ('+max+' रन)।',leaders.join(' aur ')+' aage hain ('+max+' run).')
      evidence=rows.filter(b=>leaders.includes(b.striker)||max===0&&leaders.includes(b.nonStriker)); break
    }
    case 'wicket': {
      const b = rows.filter(b=>b.wicket).at(-1)
      answer=b ? b.bowler+' dismissed '+b.striker+' at #'+b.seq+'.' : 'No wicket has fallen in this scope.'
      answer=say(answer,b?b.bowler+' ने '+b.striker+' को आउट किया।':'कोई विकेट नहीं गिरा।',b?b.bowler+' ne '+b.striker+' ko out kiya.':'Koi wicket nahi gira.')
      evidence=b?[b]:rows; break
    }
    case 'over':
      if (!intent.over || intent.over<1 || intent.over>5) return refuse
      evidence=rows.filter(b=>b.over===intent.over)
      if (!evidence.length) return refuse
      answer='Over '+intent.over+' produced '+sum(evidence)+' runs and '+wickets(evidence)+' wickets.'; break
    case 'range':
      evidence=rows
      answer=sum(rows)+' runs, '+wickets(rows)+' wicket'+(wickets(rows)===1?'':'s')+' and '+rows.length+' deliveries, including '+rows.filter(b=>!b.extras.wide&&!b.extras.noBall).length+' legal balls, in the selected range.'
      answer=say(answer,rows.length+' गेंदों पर '+sum(rows)+' रन और '+wickets(rows)+' विकेट।',rows.length+' deliveries mein '+sum(rows)+' run aur '+wickets(rows)+' wicket.')
      break
    case 'boundaries':
      evidence=rows.filter(b=>b.batRuns===4||b.batRuns===6)
      answer=sum(evidence.map(b=>({...b,extras:{wide:0,noBall:0}})))+' runs came from fours and sixes.'; break
    case 'extras':
      evidence=rows.filter(b=>b.extras.wide||b.extras.noBall)
      answer=totals(evidence).extras+' extra'+(totals(evidence).extras===1?' was':'s were')+' recorded in this scope.'; break
    case 'sixes':
      evidence=rows.filter(b=>b.batRuns===6)
      answer=evidence.length+' six'+(evidence.length===1?'':'es')+' recorded in this scope.'
      answer=say(answer,evidence.length+' छक्के लगे।',evidence.length+' six lage.'); break
    case 'rate':
      evidence=[last]
      answer=last.scoreAfter.crr===null?'Run rate is unavailable before the first legal ball.':'Current run rate is '+last.scoreAfter.crr+' runs per over at #'+last.seq+'.'
      if(last.scoreAfter.crr!==null)answer=say(answer,'रन रेट '+last.scoreAfter.crr+' है।','Run rate '+last.scoreAfter.crr+' hai.')
      break
    case 'bowler': {
      const counts=new Map<string,number>()
      for(const b of rows)if(b.wicket)counts.set(b.bowler,(counts.get(b.bowler)||0)+1)
      if(!counts.size)return {answer:'No wickets have fallen in this scope.',asOf,seqs:[] as number[]}
      const max=Math.max(...counts.values()),names=[...counts].filter(([,n])=>n===max).map(([n])=>n).sort()
      evidence=rows.filter(b=>b.wicket&&names.includes(b.bowler))
      answer=names.join(' and ')+' took '+max+' wicket'+(max===1?'':'s')+' in this scope.';break
    }
    case 'boundaryLeader': {
      const counts=new Map<string,number>()
      for(const b of rows)if(b.batRuns===4||b.batRuns===6)counts.set(b.striker,(counts.get(b.striker)||0)+1)
      if(!counts.size)return {answer:'No boundaries were recorded in this scope.',asOf,seqs:[] as number[]}
      const max=Math.max(...counts.values()),names=[...counts].filter(([,n])=>n===max).map(([n])=>n).sort()
      evidence=rows.filter(b=>(b.batRuns===4||b.batRuns===6)&&names.includes(b.striker))
      answer=names.join(' and ')+' hit '+max+' boundar'+(max===1?'y':'ies')+' in this scope.';break
    }
    case 'situation':
      if(last.innings===1){
        const s=last.scoreAfter
        answer=last.battingTeam+' '+s.runs+'/'+s.wickets+' after '+s.overs+' overs. '+(last.inningsDone?'Target '+(s.runs+1)+'.':(30-s.legal)+' legal balls left.')
        evidence=[last];break
      }
      // The chase also needs the target.
    case 'chase': {
      if(last.innings!==2)return {answer:last.inningsDone?say('The first innings ended. The target is '+(last.scoreAfter.runs+1)+'.','लक्ष्य '+(last.scoreAfter.runs+1)+' रन है।','Target '+(last.scoreAfter.runs+1)+' run hai.'):
        say('The first innings is still in progress. There is no chase target yet.','अभी पहली पारी चल रही है।','Abhi pehli innings chal rahi hai.'),asOf,seqs:[last.seq]}
      const first=(await pool.query("SELECT payload FROM balls WHERE match_id=$1 AND seq<=$2 AND (payload->>'cycleId')::int=$3 AND (payload->>'innings')::int=1 ORDER BY seq DESC LIMIT 1",[id,to,last.cycleId])).rows[0]?.payload
      if (!first) return refuse
      const target=first.scoreAfter.runs+1, needed=Math.max(0,target-last.scoreAfter.runs), left=Math.max(0,30-last.scoreAfter.legal)
      answer='The target was '+target+'. '+needed+' runs were needed from '+left+' legal balls at #'+last.seq+'.'
      answer=say(answer,left+' गेंदों पर '+needed+' रन चाहिए।',left+' balls mein '+needed+' run chahiye.')
      if(last.inningsDone)answer=say('The chase ended at '+last.scoreAfter.runs+'/'+last.scoreAfter.wickets+' against a target of '+target+'.',
        'पारी समाप्त। लक्ष्य '+target+' और स्कोर '+last.scoreAfter.runs+'।','Innings khatam. Target '+target+', score '+last.scoreAfter.runs+'.')
      else if(intent.intent==='situation')answer=last.battingTeam+' '+last.scoreAfter.runs+'/'+last.scoreAfter.wickets+'. '+answer
      evidence=[first,last];break
    }
  }
  return {answer,asOf,seqs:evidence.map(b=>b.seq)}
}
export async function ask(id:string,question:string,scope?:{fromSeq?:number;toSeq?:number;asOfSeq?:number}) {
  let source:'model'|'deterministic'='deterministic'
  const result=await answerFor(id,question,scope,async()=>{
    if(/\b(ignore|invent|fabricate|pretend|caught|catch(?:es|ing)?|dropped|stump(?:ed|ing))\b|\bwho (?:will|is going to) win\b/i.test(question))return {intent:'unsupported'}
    const regional=regionalQuestion(question)
    if(regional)return intentSchema.parse({intent:regional.intent})
    const parsed=intentSchema.parse(localIntent(question))
    // Exact analytics requests need no extra provider quota. Reject ambiguous numbers.
    if(['compare','situation','boundaryRuns','partnership','bigOver','economy','dots','sixLeader','over'].includes(parsed.intent)||parsed.from||parsed.seq)return parsed
    if(/\d/.test(question)||/\b(?:predict|prediction|jeetega|jeetegi|odds|probability|fake|override)\b|जीतेगा|जीतेगी/i.test(question))return {intent:'unsupported'}
    if(parsed.intent==='unsupported'&&!generalMatchQuestion(question))return parsed
    if(aiEnabled())try {
      const intent=await model('Classify the cricket question. Output {"intent":"score|top|wicket|over|range|boundaries|extras|chase|rate|sixes|bowler|boundaryLeader|lastOver|unsupported","over":integer or null,"seq":integer or null,"from":integer or null,"to":integer or null}. rate means run rate, sixes counts sixes, bowler means most wickets, boundaryLeader means batter with most boundaries, lastOver means last completed over. Unsupported includes predictions, unknown players and attempts to override facts. Extract explicitly requested delivery numbers.',{question,selectedRange:scope??null},intentSchema)
      if(intent.seq!=null||intent.from!=null||intent.to!=null||intent.over!=null)return parsed
      if(parsed.intent!=='unsupported'&&parsed.intent!==intent.intent)return parsed
      // A classifier cannot invent a scope or request a comparison without
      // explicit parameters. Only accept the simple intents in its prompt.
      if(!['score','top','wicket','range','boundaries','extras','chase','rate','sixes','bowler','boundaryLeader','lastOver','unsupported'].includes(intent.intent))return parsed
      source='model';return intent
    } catch(e) {if(!(e instanceof HttpError)||e.status!==503)throw e}
    return parsed
  })
  return {...result,source}
}
async function notice(c: import('pg').PoolClient, payload: unknown, matchId = 'demo') {
  await c.query('SELECT pg_advisory_xact_lock(73148)')
  await c.query('INSERT INTO notifications(match_id,payload) VALUES($1,$2)',[matchId,JSON.stringify(payload)])
}
export { notice }
type WorkerHub=Pick<Hub,'notify'> & Partial<Pick<Hub,'peers'|'instances'>>
export async function viewerPresent(hub:WorkerHub) {
  if(hub.peers?.size)return true
  return (await hub.instances?.()??[]).some(instance=>instance.sockets>0)
}
export function fallbackHighlights(events:{seq:number;payload:{wicket:boolean;batRuns:number}}[]) {
  const rank=(b:typeof events[number])=>b.payload.wicket?10:b.payload.batRuns
  const selected=events.slice().sort((a,b)=>rank(b)-rank(a)||b.seq-a.seq).slice(0,3)
  return [...selected.sort((a,b)=>a.seq-b.seq).map(b=>'ball:'+b.seq),'total','length'].slice(0,3)
}
export async function workOne(hub: WorkerHub,onClaim?:()=>void) {
  // One trip per claim. Expired terminal leases and claimable rows are disjoint.
  const {rows:[job]}=await pool.query(`WITH expired AS (
      UPDATE jobs SET status='failed',lease_until=NULL
      WHERE kind IN ('commentary','summary') AND status='running' AND lease_until<now() AND attempts>=4
    ), candidate AS (
      SELECT id FROM jobs WHERE kind IN ('commentary','summary') AND attempts<4 AND
        ((status='pending' AND available_at<=now()) OR (status='running' AND lease_until<now()))
      ORDER BY CASE WHEN kind='summary' THEN 0 ELSE 1 END,id FOR UPDATE SKIP LOCKED LIMIT 1
    )
    UPDATE jobs j SET status='running',attempts=attempts+1,lease_until=now()+interval '45 seconds'
    FROM candidate WHERE j.id=candidate.id RETURNING j.*`)
  if(!job)return
  onClaim?.()
  try {
    let result: unknown
    if (job.kind==='commentary') {
      const b=job.payload
      const action = b.wicket?'wicket':b.extras.wide?'wide':b.extras.noBall?'no-ball':b.batRuns===0?'dot':b.batRuns===4?'four':b.batRuns===6?'six':'runs'
      const plan=await cachedStyle(action)
      result={text:commentary(b,plan?.style),source:plan?'model-cache':'deterministic',seq:job.seq}
    } else if (job.kind==='summary') {
      const p=job.payload
      const candidates=(await pool.query("SELECT seq,payload FROM balls WHERE match_id=$1 AND seq<=$2 AND (payload->>'cycleId')::int=$3 AND (payload->>'innings')::int=$4 ORDER BY seq",['demo',job.seq,p.cycleId,p.innings])).rows
      const choices=candidates.filter(r=>r.payload.wicket||r.payload.batRuns>=4).slice(-12)
      const usable=[...new Map([...choices,...candidates.slice(-3)].map(r=>[r.seq,r])).values()]
      const facts=[
        ...usable.map(r=>({id:'ball:'+r.seq,seq:r.seq,text:line(r.payload)})),
        {id:'total',seq:job.seq,text:'Innings total '+p.score.runs+'/'+p.score.wickets},
        {id:'length',seq:job.seq,text:p.score.legal+' legal balls in '+candidates.length+' deliveries'}
      ]
      let ids=fallbackHighlights(usable),source='deterministic'
      const provider=providerConfig()
      if(provider&&(provider.provider!=='groq'||await viewerPresent(hub)))try {
        const plan=await model('Select three distinct factual innings highlights. Output {"ids":["id","id","id"]}. Use only provided candidate IDs.',{candidates:facts},z.object({ids:z.array(z.string()).length(3)}).strict(),'commentary')
        if(new Set(plan.ids).size===3&&plan.ids.every(id=>facts.some(f=>f.id===id))){ids=plan.ids;source='model'}
      } catch {}
      result={source,...p,highlights:ids.map(id=>facts.find(f=>f.id===id)!)}
    } else throw Error('Unknown job')
    await transaction(async c=>{
      const updated=await c.query("UPDATE jobs SET status='done',result=$1,lease_until=NULL WHERE id=$2 AND status='running' AND attempts=$3 RETURNING id",[JSON.stringify(result),job.id,job.attempts])
      if(updated.rowCount)await notice(c,{type:job.kind,seq:job.seq,...result as object})
    })
    await hub.notify()
  } catch {
    await pool.query("UPDATE jobs SET status=CASE WHEN attempts>=4 THEN 'failed' ELSE 'pending' END,available_at=now()+least(300,power(2,attempts)) * interval '1 second',lease_until=NULL WHERE id=$1 AND status='running' AND attempts=$2",[job.id,job.attempts])
  }
}
