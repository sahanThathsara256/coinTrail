import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../modules/ai/ai.routes.js'
import '../modules/auth/auth.routes.js'
import '../modules/budgets/budgets.routes.js'
import '../modules/categories/categories.routes.js'
import '../modules/goals/goals.routes.js'
import '../modules/records/records.routes.js'
import '../modules/recurring/recurring.routes.js'
import '../modules/reports/reports.routes.js'
import { buildOpenApiDocument } from './document.js'

const document = buildOpenApiDocument()
const target = resolve(process.cwd(), 'openapi.json')

writeFileSync(target, `${JSON.stringify(document, null, 2)}\n`, 'utf8')

process.stdout.write(`OpenAPI document written to ${target}\n`)
