import { z } from 'zod'
import type { Pool, PoolClient } from 'pg'
import { kinds, type Vote } from '../../packages/cricket/reactions.js'
import { pool, transaction } from './db.js'
import { notice } from './ai.js'
import { HttpError } from './auth.js'

export const choice=z.object({cycleId:z.number().int().positive().max(2147483647),reaction:z.enum(kinds).nullable()}).strict()

export async function readVotes(id:string,cycle:number,user:string|null,db:PoolClient|Pool=pool):Promise<Vote>{
  const {rows:[row]}=await db.query(`SELECT
    count(*) FILTER (WHERE reaction='fire') AS fire,
    count(*) FILTER (WHERE reaction='love') AS love,
    count(*) FILTER (WHERE reaction='wow') AS wow,
    count(*) FILTER (WHERE reaction='nervous') AS nervous,
    coalesce(max(revision),0) AS revision,
    max(reaction) FILTER (WHERE user_id=$3) AS mine
    FROM match_reactions WHERE match_id=$1 AND cycle_id=$2`,[id,cycle,user])
  const {revision,mine,...counts}=row
  return {cycleId:cycle,revision,mine,counts}
}

export async function vote(id:string,user:string,{cycleId,reaction}:z.infer<typeof choice>){
  return transaction(async c=>{
    // Serialize totals across replicas without locking the simulator's match row.
    await c.query('SELECT pg_advisory_xact_lock(73149,hashtext($1))',[id])
    const match=await c.query("SELECT (state->>'cycleId')::int AS cycle FROM matches WHERE id=$1",[id])
    if(match.rows[0]?.cycle!==cycleId)throw new HttpError(409,'This match has ended.')
    const previous=(await c.query(`SELECT reaction,changed_at>clock_timestamp()-interval '1 second' AS cooling
      FROM match_reactions WHERE match_id=$1 AND cycle_id=$2 AND user_id=$3`,[id,cycleId,user])).rows[0]
    if((previous?.reaction??null)===reaction)return readVotes(id,cycleId,user,c)
    if(previous?.cooling)throw new HttpError(429,'1')
    // Retain the revision on withdrawal, even if the last fan removes their vote.
    await c.query(`INSERT INTO match_reactions(match_id,cycle_id,user_id,reaction) VALUES($1,$2,$3,$4)
      ON CONFLICT(match_id,cycle_id,user_id) DO UPDATE SET reaction=excluded.reaction,
      changed_at=excluded.changed_at, revision=excluded.revision`,[id,cycleId,user,reaction])
    const result=await readVotes(id,cycleId,user,c)
    await notice(c,{type:'reactions',cycleId,counts:result.counts,revision:result.revision},id)
    return result
  })
}
