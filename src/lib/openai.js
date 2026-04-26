import { parseStructuredJson } from './skillProbe'
import { EndpointGuard, TextSanitizer } from './security.js'

export const DEFAULT_MODEL = 'gpt-4o'
export const DEFAULT_OPENAI_ENDPOINT =
  import.meta.env.VITE_OPENAI_API_URL ||
  'https://api.openai.com/v1/chat/completions'

export async function callOpenAI({
  apiKey,
  systemPrompt,
  messages = [],
  model = DEFAULT_MODEL,
  maxTokens = 1200,
  temperature = 0.4,
  endpoint = DEFAULT_OPENAI_ENDPOINT,
  providerLabel = 'Selected platform',
  responseFormat = null,
}) {
  if (isGeminiEndpoint(endpoint)) {
    return callGeminiText({
      apiKey,
      systemPrompt,
      messages,
      model,
      maxTokens,
      temperature,
      endpoint,
      providerLabel,
    })
  }

  // Security: reject non-HTTPS endpoints before sending any credentials.
  if (!isGeminiEndpoint(endpoint) && !EndpointGuard.isHttps(endpoint)) {
    throw new Error(
      `${providerLabel} endpoint must use HTTPS. Plain HTTP is not allowed.`
    )
  }

  if (!apiKey?.trim()) {
    throw new Error(`${providerLabel} API key is required.`)
  }

  const requestMessages = [
    { role: 'system', content: systemPrompt },
    ...messages,
  ]

  let response

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model,
        messages: requestMessages,
        temperature,
        max_tokens: maxTokens,
        ...(responseFormat ? { response_format: responseFormat } : {}),
      }),
    })
  } catch {
    throw new Error(
      `${providerLabel} could not be reached. Check your network connection and try again.`,
    )
  }

  const payload = await parseResponsePayload(response)

  if (!response.ok) {
    const rawMessage =
      payload?.error?.message ||
      payload?.message ||
      sanitizeErrorText(payload?.rawText) ||
      `${providerLabel} request failed with status ${response.status}.`
    // Security: never echo API keys in user-visible error messages.
    throw new Error(TextSanitizer.redactSecrets(rawMessage))
  }

  return extractText(payload, providerLabel)
}

export async function callOpenAIJson(options) {
  if (isGeminiEndpoint(options?.endpoint)) {
    return callGeminiStructuredJson(options)
  }

  if (!shouldUseJsonObjectResponseFormat(options?.endpoint)) {
    const text = await callOpenAI(options)
    return parseStructuredJson(text, options?.providerLabel)
  }

  try {
    const text = await callOpenAI({
      ...options,
      responseFormat: options?.responseFormat || { type: 'json_object' },
    })
    return parseStructuredJson(text, options?.providerLabel)
  } catch (error) {
    if (!supportsJsonResponseFormat(error)) {
      throw error
    }

    const text = await callOpenAI(options)
    return parseStructuredJson(text, options?.providerLabel)
  }
}

async function parseResponsePayload(response) {
  const rawText = await response.text()

  if (!rawText) {
    return null
  }

  try {
    return JSON.parse(rawText)
  } catch {
    return { rawText }
  }
}

function extractText(payload, providerLabel = 'Selected platform') {
  const content = payload?.choices?.[0]?.message?.content

  if (typeof content === 'string') {
    return content.trim()
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => (typeof item?.text === 'string' ? item.text : ''))
      .join('\n')
      .trim()
  }

  throw new Error(`${providerLabel} returned an unexpected response shape.`)
}

function supportsJsonResponseFormat(error) {
  const message = String(error instanceof Error ? error.message : '').toLowerCase()

  return (
    message.includes('response_format') ||
    message.includes('json_object') ||
    message.includes('supported only') ||
    message.includes('unsupported value')
  )
}

function shouldUseJsonObjectResponseFormat(endpoint = '') {
  return !/generativelanguage\.googleapis\.com/i.test(endpoint)
}

function sanitizeErrorText(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()

  if (!text || text.startsWith('<!doctype') || text.startsWith('<html')) {
    return null
  }

  return text.slice(0, 240)
}

async function callGeminiStructuredJson({
  apiKey,
  systemPrompt,
  messages = [],
  model,
  maxTokens = 1200,
  temperature = 0.4,
  endpoint = '',
  providerLabel = 'Gemini',
  jsonSchema = null,
}) {
  if (!apiKey?.trim()) {
    throw new Error(`${providerLabel} API key is required.`)
  }

  if (!model?.trim()) {
    throw new Error(`${providerLabel} model is required.`)
  }

  const geminiEndpoint = buildGeminiGenerateContentEndpoint(endpoint, model)
  const attempts = [
    {
      systemPrompt,
      temperature,
      maxTokens,
      responseMimeType: 'application/json',
      jsonSchema,
    },
    {
      systemPrompt: buildGeminiRecoveryPrompt(systemPrompt),
      temperature: 0,
      maxTokens: Math.max(maxTokens * 2, 5600),
      responseMimeType: 'application/json',
      jsonSchema,
    },
    {
      systemPrompt: buildGeminiRecoveryPrompt(systemPrompt),
      temperature: 0,
      maxTokens: Math.max(maxTokens * 2, 5600),
      responseMimeType: null,
      jsonSchema: null,
    },
  ]
  let lastPreview = null
  let lastFinishReason = null

  for (let index = 0; index < attempts.length; index += 1) {
    const attempt = attempts[index]
    const payload = await requestGeminiGenerateContent({
      geminiEndpoint,
      apiKey,
      systemPrompt: attempt.systemPrompt,
      messages,
      temperature: attempt.temperature,
      maxTokens: attempt.maxTokens,
      providerLabel,
      responseMimeType: attempt.responseMimeType,
      jsonSchema: attempt.jsonSchema,
    })
    const text = extractGeminiText(payload, providerLabel)
    const finishReason = getGeminiFinishReason(payload)

    lastPreview = sanitizeErrorText(text) || lastPreview
    lastFinishReason = finishReason || lastFinishReason

    try {
      return parseStructuredJson(text, providerLabel)
    } catch {
      const isLastAttempt = index === attempts.length - 1
      const shouldRetry =
        !isLastAttempt &&
        (isGeminiMaxTokensFinishReason(finishReason) || looksLikeIncompleteJson(text))

      if (!shouldRetry && !isLastAttempt) {
        continue
      }
    }
  }

  const finishReasonSuffix = lastFinishReason
    ? ` Finish reason: ${lastFinishReason}.`
    : ''

  throw new Error(
    lastPreview
      ? `${providerLabel} returned invalid JSON.${finishReasonSuffix} Response preview: ${lastPreview}`
      : `${providerLabel} returned invalid JSON.${finishReasonSuffix}`.trim(),
  )
}

async function callGeminiText({
  apiKey,
  systemPrompt,
  messages = [],
  model,
  maxTokens = 1200,
  temperature = 0.4,
  endpoint = '',
  providerLabel = 'Gemini',
}) {
  if (!apiKey?.trim()) {
    throw new Error(`${providerLabel} API key is required.`)
  }

  if (!model?.trim()) {
    throw new Error(`${providerLabel} model is required.`)
  }

  const geminiEndpoint = buildGeminiGenerateContentEndpoint(endpoint, model)
  const payload = await requestGeminiGenerateContent({
    geminiEndpoint,
    apiKey,
    systemPrompt,
    messages,
    temperature,
    maxTokens,
    providerLabel,
  })

  return extractGeminiText(payload, providerLabel)
}

async function requestGeminiGenerateContent({
  geminiEndpoint,
  apiKey,
  systemPrompt,
  messages = [],
  temperature = 0.4,
  maxTokens = 1200,
  providerLabel = 'Gemini',
  responseMimeType = null,
  jsonSchema = null,
}) {
  const requestBody = JSON.stringify({
    ...(systemPrompt?.trim()
      ? {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
        }
      : {}),
    contents: buildGeminiContents(messages),
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(responseMimeType ? { responseMimeType } : {}),
      ...(jsonSchema ? { responseJsonSchema: jsonSchema } : {}),
    },
  })

  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response

    try {
      response = await fetch(geminiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: requestBody,
      })
    } catch {
      if (attempt < 2) {
        await sleep(getRetryDelayMs(attempt))
        continue
      }

      throw new Error(
        `${providerLabel} could not be reached. Check your network connection and try again.`,
      )
    }

    const payload = await parseResponsePayload(response)

    if (response.ok) {
      if (payload?.promptFeedback?.blockReason) {
        throw new Error(
          `${providerLabel} blocked the request: ${payload.promptFeedback.blockReason}.`,
        )
      }

      return payload
    }

    if (attempt < 2 && isRetryableGeminiStatus(response.status)) {
      await sleep(getRetryDelayMs(attempt))
      continue
    }

    const rawMessage =
      payload?.error?.message ||
      payload?.message ||
      sanitizeErrorText(payload?.rawText) ||
      formatGeminiHttpError(providerLabel, response.status)
    // Security: strip any accidentally-echoed API keys from error text.
    throw new Error(TextSanitizer.redactSecrets(rawMessage))
  }

  throw new Error(`${providerLabel} request failed. Please try again.`)
}

function isGeminiEndpoint(endpoint = '') {
  return /generativelanguage\.googleapis\.com/i.test(endpoint)
}

function buildGeminiGenerateContentEndpoint(endpoint = '', model = '') {
  const trimmedModel = String(model || '').trim()

  if (!trimmedModel) {
    return 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
  }

  const normalizedEndpoint = String(endpoint || '').trim()
  const modelPath = `models/${encodeURIComponent(trimmedModel)}:generateContent`

  if (/\/models\/[^/]+:generatecontent$/i.test(normalizedEndpoint)) {
    return normalizedEndpoint
  }

  if (/\/openai\/chat\/completions\/?$/i.test(normalizedEndpoint)) {
    return normalizedEndpoint.replace(/\/openai\/chat\/completions\/?$/i, `/${modelPath}`)
  }

  const versionMatch = normalizedEndpoint.match(/^(https:\/\/[^/]+\/v[^/]+)/i)
  const baseUrl = versionMatch
    ? versionMatch[1]
    : 'https://generativelanguage.googleapis.com/v1beta'

  return `${baseUrl}/${modelPath}`
}

function buildGeminiContents(messages = []) {
  if (!Array.isArray(messages) || !messages.length) {
    return [
      {
        role: 'user',
        parts: [{ text: '' }],
      },
    ]
  }

  return messages.map((message) => ({
    role: message?.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: normalizeMessageText(message?.content) }],
  }))
}

function normalizeMessageText(content) {
  if (typeof content === 'string') {
    return content
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') {
          return item
        }

        if (typeof item?.text === 'string') {
          return item.text
        }

        return ''
      })
      .filter(Boolean)
      .join('\n')
  }

  return String(content || '')
}

function buildGeminiRecoveryPrompt(systemPrompt = '') {
  const basePrompt = String(systemPrompt || '').trim()

  return [
    basePrompt,
    'Recovery mode rules:',
    '- Return exactly one valid JSON object and nothing else.',
    '- Do not use markdown or code fences.',
    '- If source text contains quotation marks, paraphrase instead of copying them.',
    '- Escape any backslashes or quotation marks that must appear inside string values.',
    '- Keep strings short and single-line where possible.',
    '- Keep the output compact and avoid long arrays or long explanations.',
  ]
    .filter(Boolean)
    .join('\n')
}

function extractGeminiText(payload, providerLabel = 'Gemini') {
  const parts = payload?.candidates?.[0]?.content?.parts

  if (Array.isArray(parts)) {
    const text = parts
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n')
      .trim()

    if (text) {
      return text
    }
  }

  throw new Error(`${providerLabel} returned an unexpected response shape.`)
}

function getGeminiFinishReason(payload) {
  const value = payload?.candidates?.[0]?.finishReason
  return typeof value === 'string' ? value : null
}

function isGeminiMaxTokensFinishReason(value) {
  return /max[_ ]?tokens/i.test(String(value || ''))
}

function looksLikeIncompleteJson(text) {
  const trimmed = String(text || '').trim()

  if (!trimmed || !/^[[{]/.test(trimmed)) {
    return false
  }

  const lastChar = trimmed[trimmed.length - 1]

  if (lastChar !== '}' && lastChar !== ']') {
    return true
  }

  let curlyDepth = 0
  let squareDepth = 0
  let quote = null
  let escaped = false

  for (const char of trimmed) {
    if (quote) {
      if (escaped) {
        escaped = false
        continue
      }

      if (char === '\\') {
        escaped = true
        continue
      }

      if (char === quote) {
        quote = null
      }

      continue
    }

    if (char === '"' || char === "'") {
      quote = char
      continue
    }

    if (char === '{') {
      curlyDepth += 1
    } else if (char === '}') {
      curlyDepth -= 1
    } else if (char === '[') {
      squareDepth += 1
    } else if (char === ']') {
      squareDepth -= 1
    }
  }

  return Boolean(quote) || curlyDepth !== 0 || squareDepth !== 0
}

function isRetryableGeminiStatus(status) {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504
}

function getRetryDelayMs(attempt) {
  return 800 * 2 ** attempt
}

function formatGeminiHttpError(providerLabel, status) {
  if (status === 429) {
    return `${providerLabel} is rate limiting requests right now. Please retry in a moment.`
  }

  if (status === 503 || status === 502 || status === 504 || status === 500) {
    return `${providerLabel} is temporarily unavailable (${status}). Please retry.`
  }

  return `${providerLabel} request failed with status ${status}.`
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
