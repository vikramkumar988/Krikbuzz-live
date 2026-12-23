import { spawnSync } from 'node:child_process'
import { mkdir, copyFile, readFile, writeFile, access } from 'node:fs/promises'
import { resolve, join } from 'node:path'

function run(command, args, options = {}) {
  const p = spawnSync(command, args, { encoding: 'utf8', ...options })
  if (p.error || p.status !== 0) throw Error(`${command} failed: ${p.error?.message || p.stderr || p.status}`)
  return p.stdout?.trim()
}
const root = resolve('.local'), stage = join(root, 'azure-upload'), key = join(root, 'krikbuzz-azure-ssh')
await mkdir(stage, { recursive: true })
try { await access(key) } catch {
  run('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', key])
}
const revision = run('git', ['rev-parse', 'HEAD'])
if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid Git revision')
// Explicit allowlist excludes .env files, credentials, evidence and Git metadata.
run('git', ['archive', '--format=tar.gz', `--output=${join(stage, 'source.tar.gz')}`, 'HEAD',
  '.dockerignore', 'Dockerfile', 'package.json', 'package-lock.json', 'tsconfig.server.json',
  'tsconfig.web.json', 'vite.config.ts', 'apps', 'packages', 'db', 'compose.zero.yaml',
  'ops/Caddyfile', 'ops/frontend.conf', 'ops/azure/krikbuzz-health',
  'ops/azure/krikbuzz-health.service', 'ops/azure/krikbuzz-health.timer'])
for (const name of ['student-vm.json', 'cloud-deploy.sh', 'vm-bootstrap.sh', 'enable-ai.sh']) {
  const contents = await readFile(resolve('ops/azure', name), 'utf8')
  await writeFile(join(stage, name), contents.replace(/\r\n/g, '\n'))
}
await copyFile(key + '.pub', join(stage, 'ssh-public-key.txt'))
await writeFile(join(stage, 'revision.txt'), revision + '\n')
run('tar', ['-czf', join(root, 'krikbuzz-azure-upload.tar.gz'), '-C', stage,
  'source.tar.gz', 'student-vm.json', 'cloud-deploy.sh', 'vm-bootstrap.sh', 'enable-ai.sh',
  'ssh-public-key.txt', 'revision.txt'])
console.log('Upload this archive to Azure Cloud Shell:', join(root, 'krikbuzz-azure-upload.tar.gz'))
console.log('SSH private key stays local:', key)
