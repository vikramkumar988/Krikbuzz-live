import { bowlerIndex, overs, type Innings } from '../../../packages/cricket/engine'
import type { PublicState } from './live'

type Snapshot=Pick<PublicState,'state'|'teams'|'battingTeam'|'bowlingTeam'|'cycleId'|'innings'|'balls'|'over'>
export type PlayerTarget={team:string;player?:string;field?:boolean}

// The scoreboard's next bowler and the prediction window advance immediately.
// The strip describes the last delivery, including a final ball that switched innings.
export function deliveryStrip(s:Snapshot){
  const last=s.balls.at(-1)
  const over=last?.over??s.over
  const changed=!!last&&(last.cycleId!==s.cycleId||last.innings!==s.innings)
  const previous=s.state.lastResult
  const inning=!changed?s.state.current:last.cycleId===s.cycleId?s.state.first:
    previous?.cycleId===last.cycleId?(last.innings===1?previous.first:previous.innings):null
  const events=last?s.balls.filter(b=>b.cycleId===last.cycleId&&b.innings===last.innings&&b.over===over):[]
  const legal=last?.scoreAfter.legal??s.state.current.legal
  const count=legal-(over-1)*6
  const complete=!!last&&(last.inningsDone||count===6)
  return {
    previousCount:inning?.overEvents[over-1]??0,
    events,over,complete,remaining:complete?0:6-count,
    runs:inning?.overRuns[over]??0,
    closedTeam:changed?last.battingTeam:null,
    truncated:(inning?.overEvents[over]??0)>events.length
  }
}

function battingStatus(innings:Innings|null,index:number){
  if(!innings)return 'Yet to bat'
  if(innings.batters[index].out)return 'Out'
  if(innings.done)return index<innings.next?'Not out':'Did not bat'
  if(index===innings.striker)return 'Striker'
  if(index===innings.nonStriker)return 'Non-striker'
  return index===innings.next?'Next in':'Yet to bat'
}

// The fielding side's figures are stored on its opponent's batting innings.
export function lineupFor(s:Snapshot,team:Snapshot['teams'][number]){
  const batting=team.short===s.battingTeam
  const bat=batting?s.state.current:s.state.first
  const bowl=batting?s.state.first:s.state.current
  return team.players.map((name,index)=>{
    const status=battingStatus(bat,index)
    const nowBowling=!batting&&bowlerIndex(s.state.current.legal)===index
    const batter=bat?.batters[index]
    const bowler=bowl?.bowlers[index]
    const hasBowled=!!bowler&&!!(bowler.legal||bowler.runs||bowler.wickets)
    const hasBatted=!!bat&&index<bat.next
    const active=nowBowling||status==='Striker'||status==='Non-striker'
    const bowlingLine=bowler&&(nowBowling||hasBowled)?bowler.wickets+'/'+bowler.runs+' ('+overs(bowler.legal)+')':null
    const battingLine=batter&&hasBatted?batter.runs+' ('+batter.balls+')':null
    const recent=s.balls.findLast(b=>b.cycleId===s.cycleId&&(b.striker===name||b.bowler===name))
    return {name,index,active,status,batter,bowler,battingLine,bowlingLine,recent,
      label:nowBowling?'Bowling now':!batting&&hasBowled?'Bowling figures':!batting&&!bat?'Fielding':status,
      line:batting?battingLine:bowlingLine??battingLine}
  })
}
