import React from 'react'
import { Field } from './field'
import { lineupFor, type PlayerTarget } from './match-view'
import { Icon, TeamBadge } from './match-display'
import { type Ball, type PublicState, factualLine } from './live'

function count(n:number,unit:string){
  return n+' '+unit+(n===1?'':unit==='six'?'es':'s')
}

function Shirt({name}:{name:string}){
  const initials=name.split(' ').map(n=>n[0]).join('')
  return <svg viewBox="0 0 48 46" className="kit" aria-hidden="true">
    <path fill="var(--kit)" d="M15 3 6 7 1 18 10 22 12 18 11 42Q24 45 37 42L36 18 38 22 47 18 42 7 33 3Q24 8 15 3Z"/>
    <path fill="var(--trim)" d="M15 3Q24 8 33 3L30 9 24 13 18 9ZM1 18 2 15 11 19 10 22ZM38 22 37 19 46 15 47 18ZM11 36 37 32V35L11 39Z"/>
    <path d="m7 7 7 6m27-6-7 6" stroke="var(--trim)" strokeWidth="1.8"/>
    <text x="24" y="28" fill="white" fontWeight="750" fontSize="12" textAnchor="middle">{initials}</text>
  </svg>
}

export function Lineups({state:s,target,select,inspect}:{
  state:PublicState;target:PlayerTarget;select:(t:PlayerTarget)=>void;inspect:(b:Ball)=>void
}){
  return <section className="lineups" aria-labelledby="xi-title">
    <div className="xi-title"><h2 id="xi-title">Playing XI</h2><small>Match {s.cycleId} · Innings {s.innings}</small></div>
    <div className="switch-seven xi-views" role="group" aria-label="Player view">
      <button aria-pressed={!target.field} onClick={()=>select({team:target.team})}>Team lists</button>
      <button aria-pressed={!!target.field} onClick={()=>select({team:s.bowlingTeam,field:true})}>
        <Icon name="stadium" size={17}/> Field map</button>
    </div>
    {target.field?<Field state={s} select={t=>{
      select(t)
      requestAnimationFrame(()=>{const row=document.querySelector<HTMLElement>('.xi-player[aria-expanded=true]')
        row?.focus({preventScroll:true});row?.scrollIntoView({block:'center'})})
    }}/>:<>
    <div className="xi-switch" role="group" aria-label="Choose team">
      {s.teams.map(t=><button key={t.short} aria-pressed={target.team===t.short} onClick={()=>select({team:t.short})}>
        <TeamBadge short={t.short}/>{t.name}</button>)}
    </div>
    <div className="xi-grid">{s.teams.map(team=>{
      const side=team.short,batting=s.battingTeam===side
      return <section className={'xi-team xi-'+side+(target.team===side?' selected':'')} key={side} aria-label={team.name+' playing XI'}>
        <h3><TeamBadge short={side}/>{team.name}<small>{batting?'Batting':'Fielding'}</small></h3>
        <ol>{lineupFor(s,team).map(p=>{
          const expanded=target.team===side&&target.player===p.name
          const bat=p.batter, bowl=p.bowler
          const id='player-'+side+'-'+p.index
          return <li key={p.name} className={p.active?'on-field':''}>
            <button className="xi-player" id={id} aria-expanded={expanded} aria-controls={expanded?id+'-info':undefined}
              onClick={()=>select({team:side,player:expanded?undefined:p.name})}>
              <span className="xi-position">{p.index+1}</span><Shirt name={p.name}/>
              <span className="xi-name"><b>{p.name}</b><small>{p.active&&<i/>}{p.label}</small></span>
              {p.line&&<strong>{p.line}</strong>}<Icon name="chevron" size={15}/>
            </button>
            {expanded&&<div id={id+'-info'} className="xi-detail">
              <div className="xi-metrics"><b>Batting</b><span>{p.status}</span></div>
              {bat&&p.battingLine&&<p>{count(bat.runs,'run')} · {count(bat.balls,'ball')} · {count(bat.fours,'four')} · {count(bat.sixes,'six')}
                <br/>Strike rate {bat.balls?(bat.runs*100/bat.balls).toFixed(2):'—'}</p>}
              <div className="xi-metrics"><b>Bowling</b><span>{p.bowlingLine??'Has not bowled'}</span></div>
              {bowl&&p.bowlingLine&&<p>{count(bowl.wickets,'wicket')} · {count(bowl.runs,'run')} · Economy {bowl.legal?(bowl.runs*6/bowl.legal).toFixed(2):'—'}</p>}
              {p.recent&&<button className="xi-replay" onClick={()=>inspect(p.recent!)}>
                <span>Replay #{p.recent.seq}<small>{factualLine(p.recent)}</small></span><Icon name="right" size={16}/></button>}
            </div>}
          </li>
        })}</ol>
      </section>
    })}</div>
    </>}
  </section>
}
