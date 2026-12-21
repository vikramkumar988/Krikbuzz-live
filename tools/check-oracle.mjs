import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir=mkdtempSync(join(tmpdir(),'krikbuzz-oracle-'))
try {
  const run=(...args)=>execFileSync(process.execPath,args,{encoding:'utf8'})
  writeFileSync(join(dir,'input.json'),run('krikbuzz/checks/oracle.mjs','--input'))
  writeFileSync(join(dir,'actual.json'),run('tools/export-engine.mjs',join(dir,'input.json')))
  process.stdout.write(run('krikbuzz/checks/oracle.mjs',join(dir,'actual.json')))
} finally {rmSync(dir,{recursive:true,force:true})}
