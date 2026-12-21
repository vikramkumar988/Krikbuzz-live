// Isolated integration fixture. Never use this as evidence of a real model run.
import { createServer } from 'node:http'
createServer(async(req,res)=>{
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
      result={intent:q.includes('win')||q.includes('999')?'unsupported':q.includes('top')?'top':q.includes('boundary')||q.includes('boundaries')?'boundaries':q.includes('away')?'range':q.includes('wicket')?'wicket':'score'}
    } else if(instruction.startsWith('Choose'))result={style:'plain'}
    else if(instruction.startsWith('Select'))result={ids:data.candidates.slice(0,3).map(c=>c.id)}
    else throw Error('Unknown fixture request')
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choices:[{message:{content:JSON.stringify(result)}}]}))
  } catch {res.writeHead(400).end()}
}).listen(8080,'0.0.0.0')
