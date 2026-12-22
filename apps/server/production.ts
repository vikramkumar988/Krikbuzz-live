import { configurePrivateRedis, validateProductionConfig } from './production-config.js'

configurePrivateRedis(process.env)
const errors = validateProductionConfig(process.env)
if (errors.length) {
  console.error('Production configuration rejected:', errors.join('; '))
  process.exitCode = 1
} else {
  await import('./main.js')
}
