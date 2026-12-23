import { oversOf, partnership, playersOf, totals, boundary, type RecordedBall } from '../../packages/cricket/insights.js'

export type Regional = {hindi:boolean;intent:string}|null
export function analyse(intent:string,rows:RecordedBall[],regional:Regional) {
  const say=(en:string,hi:string,roman:string)=>regional?(regional.hindi?hi:roman):en
  const response=(answer:string,evidence:RecordedBall[]=rows)=>({answer,seqs:evidence.map(b=>b.seq)})
  const last=rows.at(-1)
  if(!last)return
  switch(intent){
    case 'partnership': {
      const stand=partnership(rows)!
      const pair=last.striker+' & '+last.nonStriker
      const detail=last.wicket?'The wicket ended the stand.':last.inningsDone?'The innings ended.':''
      return response(say(
        pair+' added '+stand.total+' runs in '+stand.balls+' legal balls in this selection, including '+stand.extras+' extras. '+detail,
        pair+' की साझेदारी में '+stand.balls+' वैध गेंदों पर '+stand.total+' रन आए।',
        pair+' ne '+stand.balls+' legal balls par '+stand.total+' run jode.'),stand.events)
    }
    case 'dots':return response(totals(rows).dots+' dot balls in this selection, excluding wickets.')
    case 'bigOver':case 'lastOver': {
      const complete=oversOf(rows).filter(g=>g.closed)
      if(!complete.length)return response(say('No completed over is recorded in this scope.','अभी तक कोई ओवर पूरा नहीं हुआ।','Abhi tak koi over poora nahi hua.'))
      if(intent==='lastOver'){
        const g=complete.at(-1)!, n=g.end.over
        const partial=g.complete?'':' (selected deliveries only)'
        return response(say('Over '+n+' produced '+g.total+' runs and '+g.wickets+' wickets across '+g.events.length+' deliveries.',
          'ओवर '+n+' में '+g.total+' रन और '+g.wickets+' विकेट।',
          'Over '+n+' mein '+g.total+' run aur '+g.wickets+' wicket.')+partial,g.events)
      }
      const candidates=complete.filter(g=>g.complete)
      if(!candidates.length)return response('No full over is available in this selection.')
      const best=Math.max(...candidates.map(g=>g.total))
      const leaders=candidates.filter(g=>g.total===best)
      return response('Highest scoring completed '+(leaders.length===1?'over ':'overs ')+leaders.map(g=>g.end.over).join(' and ')+
        ' with '+best+' runs'+(leaders.length>1?' each':'')+'. This measures runs, not win probability.',leaders.flatMap(g=>g.events))
    }
    case 'economy':{
      const eligible=playersOf(rows).filter(p=>p.bowling.balls)
      if(!eligible.length)return response('No bowler has delivered a legal ball yet.')
      const best=Math.min(...eligible.map(p=>p.economy!))
      const top=eligible.filter(p=>p.economy===best)
      return response(top.map(p=>p.name).join(' and ')+' conceded the fewest runs per over at '+best.toFixed(2)+
        '. Includes extras and bowlers with at least one legal ball.',rows.filter(b=>top.some(p=>p.name===b.bowler)))
    }
    case 'sixLeader':case 'boundaryRuns':{
      const six=intent==='sixLeader'
      const shots=rows.filter(b=>six?b.batRuns===6:boundary(b))
      if(!shots.length)return response(six?say('No sixes recorded.','अभी तक कोई छक्का नहीं लगा।','Abhi tak koi six nahi laga.'):'No boundary runs recorded.')
      const scores=new Map<string,number>()
      for(const b of shots)scores.set(b.striker,(scores.get(b.striker)||0)+(six?1:b.batRuns))
      const best=Math.max(...scores.values())
      const names=[...scores].filter(([,n])=>n===best).map(([name])=>name).sort()
      const who=names.join(' & ')
      return response(say(who+' led with '+best+(six?best===1?' six':' sixes':' runs from fours and sixes')+(names.length>1?' each':'')+'.',
        who+' ने सबसे अधिक छक्के लगाए ('+best+')।',who+' ne sabse zyada six maare ('+best+').'),shots.filter(b=>names.includes(b.striker)))
    }
  }
}
export function compareAt(rows:RecordedBall[],over:number) {
  const marks=[1,2].map(i=>rows.find(b=>b.innings===i&&b.scoreAfter.legal===over*6))
  const [a,b]=marks
  if(!a||!b)return {answer:'Both teams must reach '+over+' overs before I can compare them.',seqs:[] as number[]}
  const at=(v:RecordedBall)=>v.battingTeam+' '+v.scoreAfter.runs+'/'+v.scoreAfter.wickets
  const delta=a.scoreAfter.runs-b.scoreAfter.runs
  return {answer:'After '+over+' overs, '+at(a)+' and '+at(b)+'. '+(delta===0?'Scores level.':(delta>0?a:b).battingTeam+' ahead by '+Math.abs(delta)+' runs.'),seqs:[a.seq,b.seq]}
}
