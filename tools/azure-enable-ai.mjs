import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const [host, fingerprint] = process.argv.slice(2)
if (!/^[a-z0-9][a-z0-9.-]*\.centralindia\.cloudapp\.azure\.com$/.test(host || '') ||
    !/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint || ''))
  throw Error('Usage: node tools/azure-enable-ai.mjs <Azure-hostname> <SHA256-fingerprint-from-Cloud-Shell>')
const env = await readFile('.env', 'utf8')
const get = name => env.match(new RegExp('^' + name + '=(.*)$', 'm'))?.[1]?.trim().replace(/^(['"])(.*)\1$/, '$2')
const key = get('GROQ_API_KEY')
if (!/^gsk_[A-Za-z0-9]+$/.test(key || '') || get('GROQ_FREE_PLAN_CONFIRMED') !== '1')
  throw Error('A Groq key and confirmed free plan are required in the local .env file')
const scan = spawnSync('ssh-keyscan', ['-T', '10', '-t', 'ed25519', host], { encoding: 'utf8' })
const line = scan.stdout?.split(/\r?\n/).find(x => x.includes(' ssh-ed25519 '))
if (!line) throw Error('Could not retrieve the SSH host key')
const blob = line.split(/\s+/)[2]
const actual = 'SHA256:' + createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64').replace(/=+$/, '')
if (actual !== fingerprint) throw Error('SSH host fingerprint does not match Cloud Shell. Stopping.')
const known = resolve('.local/krikbuzz-azure-known-hosts')
await writeFile(known, line + '\n')
const p = spawnSync('ssh', ['-i', resolve('.local/krikbuzz-azure-ssh'), '-o', 'IdentitiesOnly=yes',
  '-o', 'StrictHostKeyChecking=yes', '-o', `UserKnownHostsFile="${known.replace(/\\/g, '/')}"`, `azureuser@${host}`,
  'sudo /usr/local/sbin/krikbuzz-enable-ai'], { input: key + '\n', encoding: 'utf8' })
if (p.status !== 0) throw Error('Secure AI configuration failed. Check SSH access and VM bootstrap status.')
console.log('AI configuration applied over verified SSH. Starting public checks.')
await new Promise(resolve => setTimeout(resolve, 15000))
const revision = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim()
const verify = spawnSync(process.execPath, ['tools/verify-deployment.mjs', `https://${host}`, '--authorized', '--expected-revision', revision, '--browser'], { stdio: 'inherit' })
process.exitCode = verify.status ?? 1
