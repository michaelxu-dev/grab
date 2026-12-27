// Run with `npm run admin:password`. Asks for the new admin password twice, without
// showing it; only its hash is kept.
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { MIN_PASSWORD_LENGTH, setPassword } from './services/adminAuth.ts'

const fail = (message: string): never => {
  console.error(message)
  process.exit(1)
}

if (!process.stdin.isTTY) fail('Needs a terminal to type in. With Docker, use: docker exec -it …')

const silent = new Writable({ write: (_chunk, _encoding, done) => done() })
const rl = createInterface({ input: process.stdin, output: silent, terminal: true })
rl.on('SIGINT', () => process.exit(130))

const ask = async (label: string) => {
  process.stdout.write(label)
  const answer = await rl.question('')
  process.stdout.write('\n')
  return answer
}

const password = await ask(`New admin password (at least ${MIN_PASSWORD_LENGTH} characters, not shown as you type): `)
if (password.length < MIN_PASSWORD_LENGTH) fail('Too short. Nothing changed.')
if ((await ask('Type it again: ')) !== password) fail('The two do not match. Nothing changed.')
rl.close()

await setPassword(password)
console.log('Password saved. You can log in on /admin now.')
