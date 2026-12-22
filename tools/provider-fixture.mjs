// Isolated integration fixture. Never use this as evidence of a real model run.
import { createServer } from 'node:http'
createServer(async(req,res)=>{
  if(req.method==='GET'&&req.url==='/health'){res.writeHead(200).end('ready');return}
  if(req.method!=='POST'||req.url!=='/v1/chat/completions'){res.writeHead(404).end();return}
  try {
    let raw='';for await(const part of req)raw+=part
    const body=JSON.parse(raw), instruction=body.messages[0].content, data=JSON.parse(body.messages[1].content)
    let result
    if(instruction.startsWith('Moderate')) {
      if(data.text==='fixture malformed')result={allowed:'yes'}
      else {if(data.text==='fixture slow')await new Promise(r=>setTimeout(r,1500));result={allowed:data.text!=='fixture abuse'}}
    } else if(instruction.startsWith('Classify')) {
      const q=data.question.toLowerCase()
      const intent=q.includes('will win')||q.includes('999')||q.includes('dropped')?'unsupported':
        q.includes('required to win')?'chase':q.includes('last over')?'lastOver':q.includes('run rate')?'rate':
        q.includes('most wickets')?'bowler':q.includes('most boundaries')?'boundaryLeader':q.includes('how many sixes')?'sixes':
        q.includes('top')||q.includes('scored the most')?'top':q.includes('boundary')||q.includes('boundaries')||q.includes('fours and sixes')?'boundaries':
        q.includes('extras')?'extras':q.includes('away')||q.includes('changed')||q.includes('miss between')?'range':q.includes('wicket')?'wicket':'score'
      result={intent}
    } else if(instruction.startsWith('Choose'))result=data.categories?{styles:Object.fromEntries(data.categories.map(c=>[c,'plain']))}:{style:'plain'}
    else if(instruction.startsWith('Select'))result={ids:data.candidates.slice(0,3).map(c=>c.id)}
    else throw Error('Unknown fixture request')
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}],
      usage:{prompt_tokens:100,completion_tokens:20}}))
  } catch {res.writeHead(400).end()}
}).listen(Number(process.env.FIXTURE_LISTEN_PORT||8080),process.env.FIXTURE_LISTEN_HOST||'0.0.0.0')
