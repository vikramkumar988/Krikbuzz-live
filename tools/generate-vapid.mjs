import { writeFile } from 'node:fs/promises'
import webpush from 'web-push'

const subject = process.argv[2]
try {
  const url = new URL(subject)
  if (!['mailto:', 'https:'].includes(url.protocol) || (!url.pathname && !url.hostname)) throw Error()
} catch {
  console.error('Usage: node tools/generate-vapid.mjs mailto:your-contact@example.com')
  process.exit(1)
}
const keys = webpush.generateVAPIDKeys()
await writeFile('.env.vapid.local', `VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nVAPID_SUBJECT=${subject}\n`, {flag:'wx', mode:0o600})
console.log('Created .env.vapid.local. Keep it private and copy its values into hosting secrets.')
