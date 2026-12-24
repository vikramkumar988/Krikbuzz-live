import type { WebSocket } from 'ws'
import { Redis } from 'ioredis'
import { hostname } from 'node:os'
import { randomUUID } from 'node:crypto'
import { getMatch, pool, readBalls } from './db.js'

export type Peer = {socket:WebSocket; cursor:number; buffering:boolean; pending:Map<number,any>}
export function send(socket: WebSocket, value: unknown): Promise<void> {
  return sendFrame(socket,JSON.stringify(value))
}
function sendFrame(socket:WebSocket,data:string):Promise<void>{
  if (socket.readyState !== 1 || socket.bufferedAmount > 1_048_576) { socket.close(1013,'Reconnect to recover'); return Promise.reject(Error('Slow or closed socket')) }
  return new Promise((resolve,reject)=>socket.send(data, e=>e?reject(e):resolve()))
}
export class Hub {
  instance=process.env.INSTANCE_ID||hostname()+'-'+randomUUID().slice(0,8)
  metricTimer?:NodeJS.Timeout
  peers = new Set<Peer>()
  last = 0
  notice = 0
  busy = false
  timer?: NodeJS.Timeout
  pub?: Redis
  sub?: Redis
  async start() {
    this.last = (await getMatch('demo'))!.latest_seq
    this.notice = Number((await pool.query('SELECT coalesce(max(id),0) AS id FROM notifications')).rows[0].id)
    if (process.env.REDIS_URL) {
      this.pub = new Redis(process.env.REDIS_URL,{maxRetriesPerRequest:1,enableOfflineQueue:false})
      this.sub = new Redis(process.env.REDIS_URL)
      this.pub.on('error',()=>{}); this.sub.on('error',()=>{})
      this.sub.on('message',()=>void this.poll())
      void this.sub.subscribe('krikbuzz:changes').catch(()=>{})
      this.metricTimer=setInterval(()=>void this.publishMetrics(),5000)
      void this.publishMetrics()
    }
    // Redis notifications normally wake the hub immediately. The shared
    // database poll also repairs the final event after a lost publication.
    this.timer = setInterval(()=>void this.poll(),200)
  }
  async publishMetrics() {
    if(!this.pub)return
    await this.pub.set('krikbuzz:instance:'+this.instance,JSON.stringify({instance:this.instance,
      sockets:this.peers.size,hubSeq:this.last,sampledAt:new Date().toISOString()}),'EX',15).catch(()=>{})
  }
  async instances() {
    if(!this.pub)return []
    try {
      let cursor='0';const keys:string[]=[]
      do {const r=await this.pub.scan(cursor,'MATCH','krikbuzz:instance:*','COUNT',100);cursor=r[0];keys.push(...r[1])} while(cursor!=='0')
      return keys.length?(await this.pub.mget(...keys)).filter(Boolean).map(x=>JSON.parse(x!)):[]
    } catch {return []}
  }
  async redisHealthy() {
    if (!this.pub || this.pub.status !== 'ready' || this.sub?.status !== 'ready') return false
    let timer: NodeJS.Timeout | undefined
    try {
      return await Promise.race([
        this.pub.ping().then(reply => reply === 'PONG'),
        new Promise<boolean>(resolve => { timer = setTimeout(() => resolve(false), 1000) })
      ])
    } catch { return false } finally { clearTimeout(timer) }
  }
  async notify(ball?:{seq:number}) {
    // writeBall resolves only after commit. The writer's own sockets need not
    // wait for Redis or a second database round trip. Gaps still go through SQL.
    if(ball)this.acceptCommitted(ball)
    void this.poll()
    if(this.pub)await this.pub.publish('krikbuzz:changes','changed').catch(()=>{})
  }
  acceptCommitted(ball:{seq:number}) {
    if(ball.seq!==this.last+1)return false
    this.last=ball.seq
    const frame=JSON.stringify(ball)
    const transmit=(socket:WebSocket)=>sendFrame(socket,frame)
    for(const peer of this.peers)offerPeer(peer,ball,transmit)
    return true
  }
  async poll() {
    if (this.busy) return
    this.busy=true
    try {
      // An indexed read after the cursor avoids fetching the entire materialized
      // score on every poll. A commit racing this read can already be delivered.
      const {rows}=await pool.query(`
        (SELECT 0 AS channel,seq AS id,payload FROM balls
         WHERE match_id='demo' AND seq>$1 ORDER BY seq LIMIT 500)
        UNION ALL
        (SELECT 1 AS channel,id,payload FROM notifications
         WHERE match_id='demo' AND id>$2 ORDER BY id LIMIT 500)
        ORDER BY channel,id`,[this.last,this.notice])
      for(const row of rows){
        if(row.channel===0){
          if(row.id<=this.last)continue
          if(!this.acceptCommitted(row.payload))throw Error('Missing durable ball')
          continue
        }
        this.notice=row.id
        const frame=JSON.stringify(row.payload)
        for (const p of this.peers) if (!p.buffering) void sendFrame(p.socket,frame).catch(()=>p.socket.close())
      }
    } catch (e) { console.error('Hub reconciliation failed', (e as Error).message) } finally { this.busy=false }
  }
  async connect(socket: WebSocket, since: number) {
    const p: Peer = {socket,cursor:since,buffering:true,pending:new Map()}
    this.peers.add(p)
    socket.on('close',()=>this.peers.delete(p))
    socket.on('error',()=>this.peers.delete(p))
    try {
      await completeReplay(p,async()=> (await getMatch('demo'))!.latest_seq,(cursor,h)=>readBalls('demo',cursor,h))
    } catch { socket.close(1013,'Reconnect to recover'); this.peers.delete(p) }
  }
  async close() {
    clearInterval(this.timer)
    clearInterval(this.metricTimer)
    for (const p of this.peers) p.socket.close(1001,'Server shutting down')
    this.sub?.disconnect(); this.pub?.disconnect()
  }
}
export function offerPeer(p:Peer,b:any,transmit=send) {
  if (p.buffering) { p.pending.set(b.seq,b); if (p.pending.size>10000) p.socket.close(1013,'Reconnect') }
  else if (b.seq>p.cursor) {
    if (b.seq!==p.cursor+1) { p.socket.close(1013,'Recover gap'); return }
    p.cursor=b.seq; void transmit(p.socket,b).catch(()=>p.socket.close())
  }
}
export async function completeReplay(p:Peer,highWater:()=>Promise<number>,read:(cursor:number,high:number)=>Promise<any[]>,transmit=send) {
  const high=await highWater()
  if (p.cursor>high) throw Error('Future cursor')
  await transmit(p.socket,{type:'replay_start',through:high})
  await replayThrough(p,high,read,transmit)
  await transmit(p.socket,{type:'replay_complete',seq:high})
  while (p.pending.size) {
    const rows=[...p.pending.values()].sort((a,b)=>a.seq-b.seq); p.pending.clear()
    for (const b of rows) {
      if (b.seq<=p.cursor) continue
      if (b.seq!==p.cursor+1) throw Error('Buffered gap')
      await transmit(p.socket,b); p.cursor=b.seq
    }
  }
  p.buffering=false
}
export async function replayThrough(p: Peer, high: number, read: (cursor:number,high:number)=>Promise<any[]>, transmit = send) {
  while (p.cursor<high) {
    const rows = await read(p.cursor,high)
    if (!rows.length) throw Error('Missing replay history')
    for (const b of rows) {
      if (b.seq !== p.cursor+1 || b.seq>high) throw Error('Invalid replay sequence')
      await transmit(p.socket,b); p.cursor=b.seq
    }
  }
}
