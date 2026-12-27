import { readFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { pathToFileURL } from 'node:url'

const cents = n => Math.round((n + Number.EPSILON) * 100) / 100

// Both the template region and the current VM's region have Azure DNS suffixes.
export function azureDemoHost(host) {
  return typeof host === 'string' &&
    /^[a-z][a-z0-9-]{1,61}[a-z0-9]\.(?:centralindia|indiasouthcentral)\.cloudapp\.azure\.com$/.test(host)
}

// Planning inputs come from the user's Central India calculator screenshots.
// Egress is modelled separately to avoid counting the screenshot's $0.40 twice.
export function estimate({ creditUsd, days = 42, clients = 50 } = {}) {
  if (!(Number.isFinite(creditUsd) && creditUsd > 0) ||
      !(Number.isFinite(days) && days > 0) ||
      !(Number.isInteger(clients) && clients >= 0)) throw Error('Invalid credit, days or clients')
  const hours = days * 24
  const gb = days * 36000 * clients * 1000 * 1.25 / 1e9
  const lines = {
    vm: cents(32.70 * hours / 730),
    disk: cents(2.64 * hours / 730),
    publicIp: cents(3.65 * hours / 730),
    bandwidth: cents(gb * 0.12)
  }
  const subtotal = cents(Object.values(lines).reduce((a, b) => a + b, 0))
  const contingency = cents(subtotal * 0.20)
  const total = cents(subtotal + contingency)
  const reserve = cents(creditUsd - total)
  return { currency: 'USD', days, hours, clients, creditUsd, estimatedEgressGB: gb,
    lines, subtotal, contingency, total, reserve, reservePercent: cents(reserve / creditUsd * 100),
    within20PercentReserve: reserve >= creditUsd * 0.20,
    assumptions: '1000 bytes per delivery including commentary, 25% traffic overhead, $0.12/GB with no free allowance, 20% contingency for transactions, backup and tax. Actual costs may differ.' }
}

export function validateParameters(doc) {
  const p = doc?.parameters ?? {}
  const errors = []
  if (p.location?.value !== 'centralindia') errors.push('location must be centralindia')
  if (!/^[a-z][a-z0-9-]{1,48}[a-z0-9]$/.test(p.dnsLabel?.value ?? ''))
    errors.push('dnsLabel must be a unique lowercase DNS label of 3–50 characters')
  const ip = p.sshSourceIp?.value
  if (isIP(ip ?? '') !== 4 || ip === '0.0.0.0' || ip?.startsWith('127.'))
    errors.push('sshSourceIp must be your public IPv4 address without a CIDR suffix')
  if (!/^(ssh-ed25519|ssh-rsa) [A-Za-z0-9+/]+={0,3}(?: [^\r\n]*)?$/.test(p.sshPublicKey?.value ?? ''))
    errors.push('sshPublicKey must be an SSH public key')
  return errors
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, arg] = process.argv.slice(2)
  if (command === 'estimate' && arg) {
    const result = estimate({ creditUsd: Number(arg) })
    console.log(JSON.stringify(result, null, 2))
    if (!result.within20PercentReserve) process.exitCode = 2
  } else if (command === 'validate' && arg) {
    const errors = validateParameters(JSON.parse(await readFile(arg, 'utf8')))
    if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1 }
    else console.log('Local parameter format checks passed. Azure validation is still required.')
  } else {
    console.error('Usage: node tools/azure-plan.mjs estimate <remaining-credit-USD> | validate <parameters.json>')
    process.exitCode = 1
  }
}
