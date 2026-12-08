import { readdir, readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { getDevMailDirectory } from '../shared/mailer.js'

export interface DevMail {
  to: string
  subject: string
  text: string
  html: string
  sentAt: string
}

export async function clearMailbox(): Promise<void> {
  await rm(getDevMailDirectory(), { recursive: true, force: true })
}

export async function readMailbox(): Promise<DevMail[]> {
  const directory = getDevMailDirectory()

  let files: string[]
  try {
    files = await readdir(directory)
  } catch {
    return []
  }

  const messages = await Promise.all(
    files
      .filter((file) => file.endsWith('.json'))
      .sort()
      .map(async (file) => {
        const contents = await readFile(resolve(directory, file), 'utf8')
        return JSON.parse(contents) as DevMail
      }),
  )

  return messages
}

export async function latestVerificationToken(): Promise<string> {
  const messages = await readMailbox()
  const message = messages.at(-1)

  if (!message) {
    throw new Error('The development mailbox is empty.')
  }

  const match = /[?&]token=([A-Za-z0-9_-]+)/.exec(message.text)

  if (!match?.[1]) {
    throw new Error('The verification email does not contain a token.')
  }

  return match[1]
}

export async function latestPasswordResetToken(): Promise<string> {
  const messages = await readMailbox()
  const message = messages.findLast((mail) => mail.subject.includes('Reset'))

  if (!message) {
    throw new Error('The development mailbox has no password reset email.')
  }

  const match = /[?&]token=([A-Za-z0-9_-]+)/.exec(message.text)

  if (!match?.[1]) {
    throw new Error('The password reset email does not contain a token.')
  }

  return match[1]
}

export async function latestEmailChangeToken(): Promise<string> {
  const messages = await readMailbox()
  const message = messages.findLast((mail) => mail.subject.includes('new CoinTrail email'))

  if (!message) {
    throw new Error('The development mailbox has no email change verification email.')
  }

  const match = /[?&]token=([A-Za-z0-9_-]+)/.exec(message.text)

  if (!match?.[1]) {
    throw new Error('The email change verification email does not contain a token.')
  }

  return match[1]
}
