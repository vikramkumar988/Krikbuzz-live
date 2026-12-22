// Explicitly opt in only after verifying the Groq account is on its free plan.
import { z } from 'zod'
import { aiEnabled, moderate, ask, model } from '../apps/server/ai.js'
import { providerConfig, providerHealth } from '../apps/server/provider.js'
import { pool } from '../apps/server/db.js'

if(process.env.CONFIRM_GROQ_FREE!=='1'||!aiEnabled()||providerConfig()?.provider!=='groq')
  throw Error('Requires verified Groq free account, backend configuration and CONFIRM_GROQ_FREE=1')
try {
  const row=(await pool.query("SELECT latest_seq FROM matches WHERE id='demo'")).rows[0]
  if(!row?.latest_seq)throw Error('Record a delivery before running the smoke test')
  await moderate('That was a well-placed boundary.')
  await model('Choose a concise commentary style for each supplied event category. Output {"styles":{category:"plain|action|scorecard"}}.',
    {categories:['four','six','wicket']},z.object({styles:z.record(z.string(),z.enum(['plain','action','scorecard']))}).strict(),'commentary')
  const answer=await ask('demo','Who is the top scorer?')
  if(answer.source!=='model')throw Error('Ask used the database fallback')
  const health=await providerHealth()
  console.log(JSON.stringify({status:'live Groq smoke passed',source:answer.source,usage:health.usage}))
} finally {await pool.end()}
