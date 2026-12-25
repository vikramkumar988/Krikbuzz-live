// Composite two unmodified 390x844 screen captures beside timed captions.
// FFmpeg is a local tool only. No provider calls and no application server here.
import { openBrowser } from './browser-session.mjs'
import { readFile, mkdir, link } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const dir='.local/judge/capture'
const {frames,log}=JSON.parse(await readFile(dir+'/capture.json','utf8'))
const byName=label=>log.find(row=>row.label===label)
assert.ok(byName('finish')&&byName('blocked')?.status===422&&byName('recovered'))
assert.ok(frames.at(-1).ms>=88000)
const chapters=[
  [0,'The live match','Two fans.','One match.','Watch the score and over move together across two independent sessions.'],
  [3,'Predictions','Make a call','before the over.','Asha picks 6–10 runs. The server records one choice and locks the over when it starts.'],
  [12,'Offline mode','One fan','loses signal.','The left phone reloads offline from its saved scorecard. The right phone keeps receiving balls.'],
  [18,'Match chat','Stay in','the stands.','Dev sends a cheer. The server checks the message before showing it to other fans.'],
  [28,'Recovery','What did','Asha miss?','On reconnect, the server replays every delivery after her last saved sequence.'],
  [32,'Catch-up reel','Replay the gap.','Then go live.','Asha can revisit just the missing balls. The score keeps updating while the recap plays.'],
  [44,'Ask the match','Who leads','the innings?','Ask uses stored deliveries. The answer includes its sequence and links to the plays that support it.'],
  [54,'Grounded answers','Who will win?','Too soon to say.','The match has no recorded winner yet. Ask declines to invent one.'],
  [62,'Prediction results','See how the','pick scored.','A completed over earns 10 points for the exact range, 3 for an adjacent range and 0 otherwise.'],
  [66,'Moderation','Cheer, without','the abuse.','A targeted insult is rejected with HTTP 422. The message stays out of the shared chat.'],
  [71,'Match centre','Meet the','playing XI.','Check who is batting and bowling. Select a player to see their performance in this match.'],
  [77,'Highlights','A closer look','at the action.','Browse the turning points by delivery. The field map shows an illustrative formation.'],
  [84,'Krikbuzz Live','Back together.','Still live.','Two fans, one shared score. Recovery, predictions and answers all follow the same recorded play.']
]
const out='.local/judge/render-'+Date.now()
await mkdir(out,{recursive:true})
const browser=await openBrowser()
try{
  const p=await browser.newPage({viewport:{width:1600,height:900}})
  for(const [index,[sec,tag,l1,l2,copy]] of chapters.entries()){
    await p.setContent(`<!doctype html><style>
      *{box-sizing:border-box}
      body{margin:0;color:#ecf4fa;background:radial-gradient(ellipse at 65% 5%,#164447 0%,transparent 58%),#091729;
        font:26px 'Segoe UI',Arial;height:900px;padding:68px 62px;letter-spacing:-.4px}
      header{display:flex;align-items:center;font-weight:750;font-size:36px;color:white;gap:12px;letter-spacing:-1px}
      i{display:inline-block;transform:skew(-16deg);background:#c2f567;border-radius:3px;width:12px;height:33px;box-shadow:17px 0 #53d6bd;margin-right:24px}
      header b,.title b{color:#baf45d}main{margin-top:116px;width:590px}
      label{font-weight:650;color:#77ded2;letter-spacing:3px;font-size:20px;text-transform:uppercase}
      .title{font-weight:740;font-size:61px;line-height:1.07;letter-spacing:-2.5px;margin:26px 0 28px}
      p{color:#cedbe7;font-size:29px;line-height:1.42;margin:0;width:560px}
      footer{position:absolute;bottom:74px;width:540px;display:flex;align-items:center;justify-content:space-between;letter-spacing:2.3px;font-size:16px;font-weight:700;color:#99b2c5}
      .track{width:540px;height:4px;position:absolute;bottom:130px;background:#294059}
      .track span{display:block;height:100%;background:#baf45d}
      .device{position:absolute;top:22px;border-radius:14px;left:714px;width:402px;height:856px;background:#264254;box-shadow:0 12px 35px #01081088}
    </style><header><i></i>Krikbuzz <b>Live</b></header><main><label>${tag}</label>
    <div class="title">${l1}<br><b>${l2}</b></div><p>${copy}</p></main>
    <div class="track"><span style="width:${100*(index+1)/chapters.length}%"></span></div>
    <footer><span>LOCAL DEMO &nbsp; / &nbsp; SIMULATED T5</span><span>${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')} / 01:30</span></footer>
    <div class="device"></div><div class="device" style="left:1154px"></div>`)
    await p.screenshot({path:out+'/chapter'+index+'.png'})
  }
}finally{await browser.close()}
for(let i=0;i<270;i++){
  const sec=i/3
  const j=chapters.findLastIndex(([s])=>sec>=s)
  const f=frames.findLast(row=>row.ms<=1000*sec)??frames[0]
  await link(out+'/chapter'+j+'.png',out+'/c'+i+'.png')
  for(const k of ['a','b'])await link(dir+'/'+k+f.i+'.jpg',out+'/'+k+i+'.jpg')
}
const ffmpeg=process.env.FFMPEG_PATH||'.local/recorder/node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
await mkdir('evidence/judging',{recursive:true})
const output='evidence/judging/Krikbuzz-Live-90s.mp4'
execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',
  ...['c%d.png','a%d.jpg','b%d.jpg'].flatMap(f=>['-thread_queue_size','8','-threads','1','-framerate','3','-i',out+'/'+f]),
  '-filter_complex_threads','1','-filter_complex','[0][1]overlay=720:28[tmp];[tmp][2]overlay=1160:28,format=yuv420p',
  '-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','17','-movflags','+faststart',output],{stdio:'inherit'})
execFileSync(ffmpeg,['-hide_banner','-threads','2','-i',output,'-f','null','-'],{stdio:'inherit'})
console.log('Decoded',output)
