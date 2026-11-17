/**
 * CLI entry point: `npm run server`.
 *
 * Loads .env (if present) and starts the Express server. Kept separate from
 * server/index.js so that file stays importable by tests and by hosts that
 * only want the app object.
 */
import fs from 'node:fs'
import path from 'node:path'
import { startServer } from './index.js'

/** Minimal .env loader — no dependency, no surprises. */
function loadEnv(file = '.env') {
  const full = path.resolve(process.cwd(), file)
  if (!fs.existsSync(full)) return
  const text = fs.readFileSync(full, 'utf8')
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

loadEnv()

const server = await startServer()

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    console.log('\nShutting down…')
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000)
  })
}
