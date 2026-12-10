import { z } from 'zod'
import { config } from '../../shared/config.js'

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface Provider {
  name: string
  isConfigured: boolean
  complete: (messages: AiChatMessage[], signal: AbortSignal) => Promise<string>
}

const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
})

const geminiSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })).min(1),
        }),
      }),
    )
    .min(1),
})

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`AI provider returned ${response.status}`)
  }

  return response.json()
}

async function openAiCompatible(
  url: string,
  apiKey: string,
  model: string,
  messages: AiChatMessage[],
  signal: AbortSignal,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const response = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: messages.map((message) => ({ role: message.role, content: message.content })),
    }),
  })

  const body = completionSchema.parse(await readJson(response))
  const content = body.choices[0]?.message.content

  if (!content?.trim()) {
    throw new Error('AI provider returned an empty answer')
  }

  return content
}

async function completeWithGemini(messages: AiChatMessage[], signal: AbortSignal): Promise<string> {
  const system = messages.find((message) => message.role === 'system')?.content
  const contents = messages
    .filter((message) => message.role !== 'system')
    .map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    }))

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      config.geminiModel,
    )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
    {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents,
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    },
  )

  const body = geminiSchema.parse(await readJson(response))
  const content = body.candidates[0]?.content.parts
    .map((part) => part.text ?? '')
    .join('')
    .trim()

  if (!content) {
    throw new Error('AI provider returned an empty answer')
  }

  return content
}

const providers: Provider[] = [
  {
    name: 'gemini',
    isConfigured: Boolean(config.geminiApiKey),
    complete: completeWithGemini,
  },
  {
    name: 'groq',
    isConfigured: Boolean(config.groqApiKey),
    complete: (messages, signal) =>
      openAiCompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        config.groqApiKey,
        config.groqModel,
        messages,
        signal,
      ),
  },
  {
    name: 'mistral',
    isConfigured: Boolean(config.mistralApiKey),
    complete: (messages, signal) =>
      openAiCompatible(
        'https://api.mistral.ai/v1/chat/completions',
        config.mistralApiKey,
        config.mistralModel,
        messages,
        signal,
      ),
  },
  {
    name: 'openrouter',
    isConfigured: Boolean(config.openRouterApiKey),
    complete: (messages, signal) =>
      openAiCompatible(
        'https://openrouter.ai/api/v1/chat/completions',
        config.openRouterApiKey,
        config.openRouterModel,
        messages,
        signal,
        { 'HTTP-Referer': config.clientOrigin, 'X-Title': 'CoinTrail' },
      ),
  },
]

export interface ProviderAnswer {
  provider: string
  content: string
}

/**
 * Extracts the first JSON object from a provider answer, tolerating code fences
 * and prose around it. Returns null when the answer holds no parsable object.
 */
export function extractJsonObject(content: string): unknown | null {
  let text = content.trim()
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)

  if (fenced?.[1]) {
    text = fenced[1].trim()
  }

  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')

  if (start === -1 || end <= start) {
    return null
  }

  try {
    return JSON.parse(text.slice(start, end + 1))
  } catch {
    return null
  }
}

/**
 * Tries the configured providers in the documented order and returns the first
 * answer that passes the provider's response shape. Any failure moves on.
 */
export async function completeWithProviders(messages: AiChatMessage[]): Promise<ProviderAnswer> {
  const configured = providers.filter((provider) => provider.isConfigured)

  for (const provider of configured) {
    try {
      const content = await provider.complete(
        messages,
        AbortSignal.timeout(config.aiRequestTimeoutMs),
      )

      return { provider: provider.name, content }
    } catch {
      // A failed or malformed provider must not stop the next one.
    }
  }

  throw new Error('No AI provider answered')
}

export function configuredProviderNames(): string[] {
  return providers.filter((provider) => provider.isConfigured).map((provider) => provider.name)
}
