import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { azureDemoHost } from './azure-plan.mjs'

const [host, fingerprint, expectedRevision] = process.argv.slice(2)
if (!azureDemoHost(host) || !/^SHA256:[A-Za-z0-9+/]{43}$/.test(fingerprint || '') ||
    (expectedRevision !== undefined && !/^[a-f0-9]{40}$/.test(expectedRevision)))
  throw Error('Usage: node tools/azure-enable-ai.mjs <Azure-hostname> <SHA256-fingerprint-from-Cloud-Shell> [deployed-revision]')
const revision = expectedRevision ?? (await readFile('.local/azure-upload/revision.txt', 'utf8')).trim()
if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Invalid Azure deployment revision')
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
const verify = spawnSync(process.execPath, ['tools/verify-deployment.mjs', `https://${host}`, '--authorized', '--expected-revision', revision, '--browser'], { stdio: 'inherit' })
process.exitCode = verify.status ?? 1
