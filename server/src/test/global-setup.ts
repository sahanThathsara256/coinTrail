import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { Client } from 'pg'

function loadEnv(): void {
  const envFile = resolve(process.cwd(), '.env')
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile)
  }
}

export default async function globalSetup(): Promise<void> {
  loadEnv()

  const testUrl = process.env.TEST_DATABASE_URL
  if (!testUrl) {
    process.stdout.write('TEST_DATABASE_URL is not set; database tests will be skipped.\n')
    return
  }

  const url = new URL(testUrl)
  const schema = url.searchParams.get('schema')
  url.searchParams.delete('schema')

  if (schema) {
    const client = new Client({ connectionString: url.toString() })
    await client.connect()
    await client.query(`create schema if not exists "${schema}"`)
    await client.end()
  }

  execSync('npx prisma migrate deploy', {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'inherit',
  })
}
