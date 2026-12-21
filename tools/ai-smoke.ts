import { z } from 'zod'
import { aiEnabled, moderate, ask, model } from '../apps/server/ai.js'
import { pool } from '../apps/server/db.js'
if(process.env.CONFIRM_AI_SPEND!=='1'||!aiEnabled())throw Error('Real provider smoke requires AI configuration and CONFIRM_AI_SPEND=1')
try {
  await moderate('That was a well-placed boundary.')
  await model('Choose a concise commentary style. Output {"style":"plain|action|scorecard"}.',{striker:'Asha',action:'four'},z.object({style:z.enum(['plain','action','scorecard'])}).strict())
  await model('Select three distinct factual innings highlights. Output {"ids":["id","id","id"]}.',{candidates:[{id:'a',text:'12 runs'},{id:'b',text:'1 wicket'},{id:'c',text:'6 legal balls'}]},z.object({ids:z.array(z.string()).length(3)}).strict())
  const answer=await ask('demo','Who is the top scorer?')
  if(!answer.answer)throw Error('Ask returned no answer')
  console.log('PASS real provider structured moderation, commentary, summary and Ask smoke')
} finally {await pool.end()}
