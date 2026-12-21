import { spawnSync, execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const base=process.argv[2]||'http://127.0.0.1:58080'
const n=process.argv[3]||'50',count=process.argv[4]||'100'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const report={startedAt:new Date().toISOString(),sourceCommit:git('rev-parse','HEAD'),
  trackedChanges:!!git('status','--porcelain','--untracked-files=no'),origin:new URL(base).origin,
  environment:'Local Compose',clockNote:'Same host. Independent clock offset was not measured.'}
const run=spawnSync(process.execPath,['krikbuzz/checks/live.mjs',base,n,count],{encoding:'utf8',maxBuffer:1024*1024})
report.finishedAt=new Date().toISOString()
report.exitCode=run.status
report.output=run.stdout?.trim()||''
report.error=run.stderr?.trim()||run.error?.message||null
try {report.stats=JSON.parse(report.output.split(/\r?\n/)[0])}catch {report.stats=null}
writeFileSync('evidence/probe-report.json',JSON.stringify(report,null,2)+'\n')
writeFileSync('evidence/live-final.txt',report.output+'\n'+(report.error||''))
console.log(report.output)
if(report.error)console.error(report.error)
process.exitCode=run.status??1
