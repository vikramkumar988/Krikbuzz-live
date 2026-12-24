import { legal, totals, predictionStats, type PickResult, type playersOf } from '../../../packages/cricket/insights'
import type { Ball, PublicState } from './live'
import type { deliveryStrip } from './match-view'

type PairState=Pick<PublicState,'cycleId'|'innings'|'balls'|'state'|'striker'|'nonStriker'>

// Current stand, including extras, from the first delivery after the last wicket.
// A truncated opening stand must never look like a complete stand.
export function liveStand(s:PairState){
  const inning=s.state.current
  const names=[s.striker,s.nonStriker]
  if(inning.striker>inning.nonStriker)names.reverse()
  const players=names.map(name=>({name,runs:0,balls:0}))
  let events=0,extras=0,balls=0
  for(let i=s.balls.length-1;i>=0;i--){
    const b=s.balls[i]
    if(b.cycleId!==s.cycleId||b.innings!==s.innings)break
    if(b.wicket)break
    const batter=players.find(p=>p.name===b.striker)
    if(!batter)return null
    batter.runs+=b.batRuns
    batter.balls+=Number(legal(b))
    balls+=Number(legal(b))
    extras+=b.extras.wide+b.extras.noBall
    events++
  }
  const size=Object.values(inning.overEvents).reduce((a,b)=>a+b,0)
  if(events<size&&!s.balls.at(-events-1)?.wicket)return null
  return {players,extras,balls,runs:players[0].runs+players[1].runs+extras}
}

export function overComparison(balls:Ball[],strip:ReturnType<typeof deliveryStrip>){
  const last=strip.events.at(-1)
  if(!last||last.over===1||strip.truncated)return null
  const end=balls.length-strip.events.length
  const previous=balls.slice(Math.max(0,end-strip.previousCount),end)
  if(previous.some(b=>b.cycleId!==last.cycleId||b.innings!==last.innings||b.over!==last.over-1))return null
  // Includes any leading wides or no-balls in the previous over.
  const prior=totals(previous)
  if(prior.balls!==6||previous.length!==strip.previousCount)return null
  const current=totals(strip.events)
  let atSameBall=0
  if(current.balls){
    const i=previous.findIndex(b=>legal(b)&&b.scoreAfter.legal%6===current.balls%6)
    atSameBall=totals(previous.slice(0,i+1)).total
  }
  return {previous,prior,current,atSameBall,delta:current.total-atSameBall}
}

export const wicketValue=12
export function matchAward(players:ReturnType<typeof playersOf<Ball>>){
  const ranked=players.map(p=>({...p,impact:p.bat+wicketValue*p.bowling.wickets}))
  const highest=ranked.reduce((n,p)=>Math.max(n,p.impact),0)
  return ranked.filter(p=>highest>0&&p.impact===highest).map(p=>{
    const best=p.bowled.find(b=>b.wicket)??p.faced.reduce((a,b)=>a.batRuns>=b.batRuns?a:b)
    return {...p,best}
  })
}

const crosses25=(n:number,add:number)=>Math.floor(n/25)>Math.floor((n-add)/25)?Math.floor(n/25)*25:0

export function milestones(rows:Ball[],result?:string){
  const moments:{ball:Ball;labels:string[];kind:'wicket'|'landmark'|'over'|'close'}[]=[]
  const batting=new Map<string,number>(), streaks=new Map<string,number>()
  let stand=0,overRuns=0
  for(const [i,b] of rows.entries()){
    const prev=rows[i-1], start=!prev||prev.innings!==b.innings||prev.cycleId!==b.cycleId
    if(start){batting.clear();streaks.clear();stand=0}
    if(start||prev.over!==b.over)overRuns=0
    const runs=b.batRuns+b.extras.wide+b.extras.noBall
    const bat=(batting.get(b.striker)??0)+b.batRuns
    batting.set(b.striker,bat)
    const streak=b.wicket?(streaks.get(b.bowler)??0)+1:0
    streaks.set(b.bowler,streak)
    overRuns+=runs
    stand+=runs
    const labels:string[]=[]
    if(start)labels.push(b.battingTeam+' begin '+(b.innings===1?'batting':'the chase'))
    if(b.wicket){
      labels.push((streak===3?'Hat-trick! ':'')+b.bowler+' dismisses '+b.striker)
      stand=0
    }
    const teamMark=crosses25(b.scoreAfter.runs,runs), batMark=crosses25(bat,b.batRuns), pairMark=crosses25(stand,runs)
    if(teamMark)labels.push(b.battingTeam+' reach '+teamMark)
    if(batMark)labels.push(b.striker+' reaches '+batMark)
    if(pairMark)labels.push(pairMark+' partnership · '+b.striker+' & '+b.nonStriker)
    const landmark=labels.length>0
    if(legal(b)&&b.legalBalls%6===0)labels.push('Over '+b.over+' · '+overRuns+(overRuns===1?' run':' runs'))
    if(b.inningsDone)labels.push(b.innings===1?b.bowlingTeam+' need '+(b.scoreAfter.runs+1)+' to win':result??'Match complete')
    if(labels.length)moments.push({ball:b,labels,kind:b.inningsDone?'close':b.wicket?'wicket':landmark?'landmark':'over'})
  }
  return moments
}

export type Entry=PickResult & {id:string;cycle_id:number;innings:number;over_no:number;bucket:string;actual:number|null}
export type Range='All matches'|'This match'|'Last 10'
export function accuracy(picks:Entry[],cycle:number,range:Range){
  const selected=range==='This match'?picks.filter(p=>p.cycle_id===cycle):picks
  const settled=selected.filter(p=>p.status==='settled'&&p.points!=null)
  const sample=range==='Last 10'?settled.slice(0,10):settled
  const form=predictionStats(sample)
  return {...form,miss:form.count-form.exact-form.adjacent,
    breakdown:['0-5','6-10','11+'].map(bucket=>({bucket,...predictionStats(sample.filter(p=>p.bucket===bucket))}))}
}
