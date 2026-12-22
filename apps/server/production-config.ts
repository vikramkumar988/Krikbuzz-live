import { createECDH, timingSafeEqual } from 'node:crypto'

// Render Blueprints cannot interpolate service references into a URL.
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
  if (env.AI_ENABLED !== '0' && env.AI_ENABLED !== '1') errors.push('AI_ENABLED must be 0 or 1')
  if (env.AI_ENABLED === '1') {
    requireValue('OPENAI_API_KEY'); requireValue('OPENAI_MODEL')
    if (!/^[1-9]\d*$/.test(env.AI_DAILY_REQUEST_LIMIT || '') ||
        Number(env.AI_DAILY_REQUEST_LIMIT) > 10000000) errors.push('AI_DAILY_REQUEST_LIMIT must be 1 to 10000000')
    try {
      const url = new URL(env.OPENAI_BASE_URL || 'https://api.openai.com/v1')
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw Error()
    } catch { errors.push('OPENAI_BASE_URL must be an HTTPS URL without credentials, query or fragment') }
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
  if (env.TICK_ENABLED === '0' || env.WORKER_ENABLED === '0') errors.push('Simulation and workers must be enabled')
  return errors
}
