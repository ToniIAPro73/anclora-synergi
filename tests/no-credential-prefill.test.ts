import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

// Ecosystem standard "no credential prefill": no environment variable may be read to pre-fill or accept credentials.
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : /\.(ts|tsx|js|jsx|mjs)$/.test(name) ? [path] : []
  })
}

test('no source file reads the legacy USER_TEXT / PASS_TEXT / UTILIZAR_USER_TEXT autofill variables', () => {
  const offenders = walk(join(__dirname, '..', 'src')).filter((file) => /\b(USER_TEXT|PASS_TEXT|UTILIZAR_USER_TEXT)\b/.test(readFileSync(file, 'utf8')))
  assert.deepEqual(offenders, [])
})

test('the login page never receives a pre-filled secret', () => {
  const page = readFileSync(join(__dirname, '..', 'src', 'app', 'login', 'page.tsx'), 'utf8')
  assert.equal(/prefillSecret/.test(page), false)
})
