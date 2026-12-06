import { config } from '../../shared/config.js'
import { sendMail } from '../../shared/mailer.js'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export interface VerificationEmailInput {
  to: string
  name: string
  token: string
}

export async function sendVerificationEmail(input: VerificationEmailInput): Promise<void> {
  const link = `${config.clientOrigin}/verify-email?token=${encodeURIComponent(input.token)}`
  const greeting = escapeHtml(input.name)

  await sendMail({
    to: input.to,
    subject: 'Verify your CoinTrail email',
    text: [
      `Hi ${input.name},`,
      '',
      'Confirm your email address to finish creating your CoinTrail account:',
      link,
      '',
      `This link expires in ${Math.round(config.verificationTokenTtlMs / 3_600_000)} hours.`,
      'If you did not create a CoinTrail account, you can ignore this email.',
    ].join('\n'),
    html: [
      `<p>Hi ${greeting},</p>`,
      '<p>Confirm your email address to finish creating your CoinTrail account.</p>',
      `<p><a href="${link}">Verify my email</a></p>`,
      `<p>This link expires in ${Math.round(config.verificationTokenTtlMs / 3_600_000)} hours.</p>`,
      '<p>If you did not create a CoinTrail account, you can ignore this email.</p>',
    ].join(''),
  })
}
