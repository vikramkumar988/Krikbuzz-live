import React, { useState } from 'react'
import type { PublicState } from './live'
import type { PlayerTarget } from './match-view'

// Tactical examples, in percent of the drawing. No tracking data is inferred.
const positions={
  Bowler:[50,73,'Delivers from the lower end of the pitch.'],
  'Wicketkeeper':[50,20,'Stands behind the striker to collect balls that pass the bat.'],
  'Third man':[25,16,'Guards the boundary behind point on the off side.'],
  Slip:[35,29,'Looks for an outside edge close to the keeper.'],
  Point:[19,41,'Cuts off square shots on the off side.'],
  Cover:[29,58,'Stops drives through the off side.'],
  'Mid-off':[34,74,'Protects the off side of a straight drive.'],
  'Mid-on':[66,72,'Protects the leg side of a straight drive.'],
  Midwicket:[74,54,'Covers pulls and flicks in front of square.'],
  'Square leg':[76,36,'Patrols the leg side level with the striker.'],
  'Fine leg':[74,16,'Covers glances behind the striker on the leg side.'],
  'Deep cover':[12,62,'Guards the boundary against cover drives.'],
  'Long-off':[34,88,'Patrols the straight boundary on the off side.'],
  'Long-on':[66,88,'Patrols the straight boundary on the leg side.'],
  'Deep midwicket':[88,62,'Covers powerful hits across the line.'],
  'Short fine leg':[65,26,'Stops a leg glance inside the circle.'],
  'Backward point':[25,23,'Protects the gap behind point against a late cut.'],
  'Extra cover':[32,44,'Closes the gap between point and cover.']
} as const
const plans:Record<'Attack'|'Defend',(keyof typeof positions)[]>={
  Attack:['Bowler','Wicketkeeper','Third man','Slip','Point','Cover','Mid-off','Mid-on','Midwicket','Square leg','Fine leg'],
  Defend:['Bowler','Wicketkeeper','Backward point','Extra cover','Point','Deep cover','Long-off','Long-on','Deep midwicket','Square leg','Short fine leg']
}
export function Field({state:s,select}:{state:PublicState;select:(t:PlayerTarget)=>void}){
  const [plan,setPlan]=useState<keyof typeof plans>('Attack')
  const [selected,pick]=useState(0)
  const team=s.teams.find(t=>t.short===s.bowlingTeam)!
  const names=[...team.players]
  const at=names.indexOf(s.bowler)
  names[at]=names[0];names[0]=s.bowler
  const initials=names.map(name=>name.split(' ').map(n=>n[0]).join(''))
  const spots=plans[plan]
  const spot=spots[selected]
  return <section className="field-view" aria-label="Illustrative field map">
    <div className="field-canvas">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <defs>
          <pattern id="mown" width="48" height="48" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
            <rect width="48" height="48" fill="#167459"/><rect width="24" height="48" fill="#116950"/>
          </pattern>
          <radialGradient id="edge"><stop offset=".64" stopColor="#055c43" stopOpacity="0"/><stop offset="1" stopColor="#052b30" stopOpacity=".58"/></radialGradient>
        </defs>
        <circle cx="200" cy="200" r="197" fill="url(#mown)"/>
        <circle cx="200" cy="200" r="197" fill="url(#edge)" stroke="#0c4b45" strokeWidth="6"/>
        <circle cx="200" cy="200" r="188" stroke="#b5eed0" strokeWidth="2" fill="none"/>
        <rect x="78" y="60" width="244" height="280" rx="122" stroke="#bceddb" opacity=".8" strokeDasharray="5 5" fill="none" strokeWidth="1.8"/>
        <rect x="180" y="140" width="40" height="118" rx="3" fill="#deb880"/>
        <path d="M174 156h52m-52 85h52m-45-96h38m-38 108h38" stroke="#fffbdb" strokeWidth="2"/>
        <g fill="#f9d166" stroke="#573e23" strokeWidth="2"><circle cx="200" cy="161" r="8"/><circle cx="224" cy="236" r="8"/></g>
      </svg>
      {spots.map((label,i)=>{
        const [x,y]=positions[label]
        return <button key={i} className="field-pin" style={{left:x+'%',top:y+'%'}} title={label+' · '+names[i]}
          aria-label={label+' · '+names[i]} aria-pressed={selected===i} onClick={()=>pick(i)}>
          {initials.indexOf(initials[i])===initials.lastIndexOf(initials[i])?initials[i]:names[i].slice(0,2)+initials[i].slice(-1)}
        </button>
      })}
    </div>
    <div className="field-info">
      <div className="map-label">{team.name} · Fielding</div>
      <h3>Illustrative field</h3>
      <p>Try two setups for a right-handed striker. Only the bowler’s role comes from the match.</p>
      <div className="switch-seven" role="group" aria-label="Field setup">
        {(['Attack','Defend'] as const).map(p=><button key={p} aria-pressed={plan===p} onClick={()=>setPlan(p)}>{p}</button>)}
      </div>
      <div className="field-role" aria-live="polite">
        <small>{spot}</small><strong>{names[selected]}</strong>
        <p>{positions[spot][2]}</p>
        <button className="text-button" onClick={()=>select({team:team.short,player:names[selected]})}>View player <span aria-hidden="true">→</span></button>
      </div>
      <small>Choose an initial on the pitch. Gold dots mark the batters.</small>
    </div>
  </section>
}
