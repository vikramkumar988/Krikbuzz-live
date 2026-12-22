import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import webpush from 'web-push'

const keys=webpush.generateVAPIDKeys()
const contents=[
  'POSTGRES_PASSWORD='+randomBytes(32).toString('hex'),
  'REDIS_PASSWORD='+randomBytes(32).toString('hex'),
  'VAPID_PUBLIC_KEY='+keys.publicKey,
  'VAPID_PRIVATE_KEY='+keys.privateKey,
  'VAPID_SUBJECT=',
  'PUBLIC_HOST=',
  'AI_ENABLED=0',
  'GROQ_API_KEY=',
  'GROQ_FREE_PLAN_CONFIRMED=0',
  ''
].join('\n')
await writeFile('.env.zero.local',contents,{flag:'wx',mode:0o600})
console.log('Created .env.zero.local. Fill in PUBLIC_HOST and VAPID_SUBJECT locally.')
