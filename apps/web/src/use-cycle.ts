import { useEffect, useMemo, useState } from 'react'
import { api, type PublicState, type Ball } from './live'
import type { Innings } from '../../../packages/cricket/engine'

const deliveries=(s?:Innings|null)=>s?Object.values(s.overEvents).reduce((a,v)=>a+v,0):0
// A snapshot can begin partway through an innings. Only request the missing
// prefix of the selected match, stopping at the pinned boundary.
export function useCycle(state:PublicState,previous:boolean){
  const match=state.state, result=match.lastResult
  const cycle=previous&&result?result.cycleId:match.cycleId
  const currentSize=deliveries(match.first)+deliveries(match.current)
  const count=previous&&result?deliveries(result.first)+deliveries(result.innings):currentSize
  const end=state.latestSeq-(previous?currentSize:0), start=end-count+1
  const local=useMemo(()=>state.balls.filter(b=>b.cycleId===cycle&&b.seq>=start&&b.seq<=end),[state.balls,cycle,start,end])
  const through=(local[0]?.seq??end+1)-1
  const [prefix,setPrefix]=useState<Ball[]>([]), [failed,setFailed]=useState(false),[retry,setRetry]=useState(0)
  useEffect(()=>{
    setFailed(false)
    if(through<start)return
    let active=true
    async function load(){
      const list:Ball[]=[]
      let cursor=start-1
      while(active&&cursor<through){
        const {balls}=await api<{balls:Ball[]}>('/matches/demo/history?since='+cursor+'&limit='+Math.min(200,through-cursor))
        if(!balls.length)throw Error()
        for(const b of balls){
          if(b.cycleId!==cycle||b.seq!==cursor+1||b.seq>through)throw Error()
          list.push(b);cursor++
        }
      }
      if(active)setPrefix(list)
    }
    void load().catch(()=>{if(active)setFailed(true)})
    return ()=>{active=false}
  },[cycle,start,through,retry])
  const rows=useMemo(()=>[...prefix.filter(b=>b.cycleId===cycle&&b.seq>=start&&b.seq<=through),...local],[cycle,start,through,prefix,local])
  const full=rows.length===count&&rows.every((b,i)=>b.seq===start+i)
  return {rows,cycle,full,failed,retry:()=>setRetry(n=>n+1)}
}
