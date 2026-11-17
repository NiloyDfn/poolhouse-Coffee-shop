/**
 * Starts the API and the Vite dev server together, so `npm run dev:all`
 * gives a working end-to-end app with one command.
 */
import { spawn } from 'node:child_process'

const children = []

function run(name, command, args, color) {
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: false })
  children.push(child)

  const prefix = `\x1b[${color}m[${name}]\x1b[0m `
  const pipe = (stream, target) => {
    stream.setEncoding('utf8')
    let buffer = ''
    stream.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop()
      for (const line of lines) target.write(prefix + line + '\n')
    })
  }
  pipe(child.stdout, process.stdout)
  pipe(child.stderr, process.stderr)

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${prefix}exited with code ${code}`)
    }
  })
  return child
}

run('api', process.execPath, ['server/start.js'], '33')
run('web', process.execPath, ['node_modules/vite/bin/vite.js'], '36')

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
