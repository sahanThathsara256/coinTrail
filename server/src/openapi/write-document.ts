import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../modules/auth/auth.routes.js'
import { buildOpenApiDocument } from './document.js'

const document = buildOpenApiDocument()
const target = resolve(process.cwd(), 'openapi.json')

writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`, 'utf8')

process.stdout.write(`OpenAPI document written to ${target}\n`)
