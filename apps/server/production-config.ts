import { createECDH, timingSafeEqual } from 'node:crypto'

// Accept separately supplied Redis host and password where needed.
export function configurePrivateRedis(env: NodeJS.ProcessEnv) {
  if (env.REDIS_URL || !env.REDIS_HOST || !env.REDIS_PASSWORD) return
  if (!/^[a-zA-Z0-9.-]+$/.test(env.REDIS_HOST)) throw Error('Invalid REDIS_HOST')
  const url = new URL('redis://' + env.REDIS_HOST + ':6379')
  url.username = 'default'; url.password = env.REDIS_PASSWORD
  env.REDIS_URL = url.href
}

// Return variable names only. Connection strings and credentials must never enter logs.
export function validateProductionConfig(env: NodeJS.ProcessEnv): string[] {
  const errors: string[] = []
  const requireValue = (key: string) => {
    if (!env[key]?.trim()) errors.push(key + ' is required')
  }
  const connection = (key: string, protocols: string[], password: boolean) => {
    try {
      const url = new URL(env[key] || '')
      if (!protocols.includes(url.protocol) || !url.hostname ||
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
          (password && (!url.username || !url.password || url.pathname.length < 2))) throw Error()
    } catch { errors.push(key + ' must be a valid non-loopback service URL' + (password ? ' with database credentials' : '')) }
  }
  connection('DATABASE_URL', ['postgres:', 'postgresql:'], true)
  connection('REDIS_URL', ['redis:', 'rediss:'], false)
  try { if (!new URL(env.REDIS_URL || '').password) throw Error() }
  catch { errors.push('REDIS_URL must include a password') }
  if (env.AI_ENABLED !== '0' && env.AI_ENABLED !== '1') errors.push('AI_ENABLED must be 0 or 1')
  if (env.AI_ENABLED === '1') {
    requireValue('GROQ_API_KEY')
    if (env.AI_PROVIDER && env.AI_PROVIDER !== 'groq') errors.push('Production AI_PROVIDER must be groq')
    if (env.GROQ_MODEL && env.GROQ_MODEL !== 'openai/gpt-oss-20b') errors.push('GROQ_MODEL must use the configured free-tier model')
    const caps: Record<string, number> = {AI_DAILY_REQUEST_LIMIT:100, AI_COMMENTARY_RPD:40,
      AI_ASK_RPD:30, AI_MODERATION_RPD:30, AI_RPM:8, AI_TPM:7000, AI_TPD:180000}
    for (const [key, max] of Object.entries(caps)) {
      if (env[key] && (!/^[1-9]\d*$/.test(env[key]!) || Number(env[key]) > max))
        errors.push(key + ' must be between 1 and ' + max)
    }
  }
  if (env.REQUIRE_PUSH === '1' || env.VAPID_PUBLIC_KEY || env.VAPID_PRIVATE_KEY || env.VAPID_SUBJECT) {
    try {
      const publicKey = env.VAPID_PUBLIC_KEY || '', privateKey = env.VAPID_PRIVATE_KEY || ''
      if (!/^[A-Za-z0-9_-]+$/.test(publicKey) || !/^[A-Za-z0-9_-]+$/.test(privateKey)) throw Error()
      const pub = Buffer.from(publicKey, 'base64url'), priv = Buffer.from(privateKey, 'base64url')
      if (pub.length !== 65 || priv.length !== 32) throw Error()
      const ecdh = createECDH('prime256v1'); ecdh.setPrivateKey(priv)
      if (!timingSafeEqual(ecdh.getPublicKey(), pub)) throw Error()
      const subject = new URL(env.VAPID_SUBJECT || '')
      if (!['mailto:', 'https:'].includes(subject.protocol) || !subject.pathname && !subject.hostname) throw Error()
    } catch { errors.push('VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT must form a valid push configuration') }
  }
  if (env.PROCESS_ROLE !== 'web' && env.PROCESS_ROLE !== 'worker' && env.PROCESS_ROLE !== 'simulator' &&
      (env.TICK_ENABLED === '0' || env.WORKER_ENABLED === '0')) errors.push('Simulation and workers must be enabled in the combined role')
  return errors
}
