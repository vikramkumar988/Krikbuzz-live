import { configurePrivateRedis, validateProductionConfig } from './production-config.js'

configurePrivateRedis(process.env)
const errors = validateProductionConfig(process.env)
if (errors.length) {
  console.error('Production configuration rejected:', errors.join('; '))
  process.exitCode = 1
} else {
  if(process.env.AI_ENABLED==='1'&&!process.env.GROQ_API_KEY)
    console.warn('AI provider key missing. Database fallback remains available.')
  else if(process.env.AI_ENABLED==='1'&&process.env.GROQ_FREE_PLAN_CONFIRMED!=='1')
    console.warn('Groq free plan unconfirmed. Database fallback remains available.')
  await import('./main.js')
}
