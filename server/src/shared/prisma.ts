import { PrismaPg } from '@prisma/adapter-pg'
import { config } from './config.js'
import { PrismaClient } from '../generated/prisma/client.js'

const url = new URL(config.databaseUrl)
const schema = url.searchParams.get('schema') ?? undefined
url.searchParams.delete('schema')

const adapter = new PrismaPg({ connectionString: url.toString() }, { schema })

export const prisma = new PrismaClient({ adapter })
