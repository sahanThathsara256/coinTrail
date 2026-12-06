import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Resend } from 'resend'
import { config } from './config.js'
import { logger } from './logger.js'

export interface MailMessage {
  to: string
  subject: string
  text: string
  html: string
}

export function getDevMailDirectory(): string {
  return resolve(process.cwd(), config.devMailDir)
}

async function writeToDevMailbox(message: MailMessage): Promise<void> {
  const directory = getDevMailDirectory()
  await mkdir(directory, { recursive: true })

  const fileName = `${Date.now()}-${randomBytes(6).toString('hex')}.json`
  const payload = {
    ...message,
    sentAt: new Date().toISOString(),
  }

  await writeFile(resolve(directory, fileName), `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  logger.debug({ fileName }, 'Verification email written to the development mailbox')
}

export async function sendMail(message: MailMessage): Promise<void> {
  if (config.resendApiKey) {
    const resend = new Resend(config.resendApiKey)
    const { error } = await resend.emails.send({
      from: config.emailFrom,
      to: message.to,
      subject: message.subject,
      html: message.html,
      text: message.text,
    })

    if (error) {
      throw new Error(`Resend could not send the email: ${error.message}`)
    }

    return
  }

  if (config.isProduction) {
    throw new Error('RESEND_API_KEY is required in production.')
  }

  await writeToDevMailbox(message)
}
