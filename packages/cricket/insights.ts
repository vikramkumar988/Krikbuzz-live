// Recorded outcomes only. Overs count legal deliveries, including wickets.
export type RecordedBall = {
  seq:number; cycleId:number; innings:number; over:number
  battingTeam:string; striker:string; nonStriker:string; bowler:string
  wicket:boolean; batRuns:number; extras:{noBall:number;wide:number}
  scoreAfter:{runs:number;wickets:number;legal:number;overs:string}; inningsDone:boolean
}
export const legal = (b:RecordedBall) => !(b.extras.wide || b.extras.noBall)
export const runs = (b:RecordedBall) => b.batRuns+b.extras.noBall+b.extras.wide
export const boundary = (b:RecordedBall) => b.batRuns===4 || b.batRuns===6
export function totals(rows:RecordedBall[]) {
  let total=0, balls=0, wickets=0, extras=0, fours=0, sixes=0, dots=0
  for(const b of rows) {
    total+=runs(b)
    balls+=Number(legal(b))
    wickets+=Number(b.wicket)
    extras+=b.extras.noBall+b.extras.wide
    fours+=Number(b.batRuns===4)
    sixes+=Number(b.batRuns===6)
    dots+=Number(runs(b)===0&&!b.wicket)
  }
  return {total,balls,wickets,extras,fours,sixes,dots}
}
export function oversOf<T extends RecordedBall>(rows:T[]) {
  const groups=new Map<string,T[]>()
  for(const b of rows) {
    const key=[b.cycleId,b.innings,b.over].join('/')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(b)
  }
  return [...groups.values()].map(events=>{
    const end=events.at(-1)!
    const stats=totals(events)
    const start=events[0].scoreAfter.legal-Number(legal(events[0]))
    const closed=stats.balls===6||end.inningsDone
    return {...stats,events,end,closed,complete:closed&&start===(end.over-1)*6}
  })
}
// The pair on the latest delivery, even when that delivery broke the stand.
export function partnership<T extends RecordedBall>(rows:T[]) {
  const end=rows.at(-1)
  if(!end)return null
  const events:T[]=[]
  for(let i=rows.length-1;i>=0;i--){
    const b=rows[i]
    if(b.innings!==end.innings||b.cycleId!==end.cycleId||(b.wicket&&b!==end))break
    events.push(b)
  }
  return {...totals(events),end,events:events.reverse()}
}
export function playerFigures<T extends RecordedBall>(rows:T[],name:string) {
  const faced=rows.filter(b=>b.striker===name)
  const bowled=rows.filter(b=>b.bowler===name)
  const batting=totals(faced), bowling=totals(bowled)
  const bat=batting.total-batting.extras
  return {name,bat,batting,bowling,faced,bowled,
    strikeRate:batting.balls?100*bat/batting.balls:null,
    economy:bowling.balls?6*bowling.total/bowling.balls:null}
}
export function playersOf<T extends RecordedBall>(rows:T[]) {
  const names=new Set(rows.flatMap(b=>[b.striker,b.nonStriker,b.bowler]))
  return [...names].map(name=>playerFigures(rows,name))
}
export type PickResult={status:string;points:number|null}
export function predictionStats(newestFirst:PickResult[]) {
  const settled=newestFirst.filter(p=>p.status==='settled'&&p.points!=null)
  let points=0, exact=0, adjacent=0, streak=0, best=0
  for(const p of [...settled].reverse()){
    points+=p.points!
    if(p.points===10){exact++;streak++}
    else {if(p.points===3)adjacent++;streak=0}
    best=Math.max(streak,best)
  }
  return {points,exact,adjacent,streak,best,count:settled.length,
    accuracy:settled.length?Math.round(100*exact/settled.length):null}
}
