import { DEFAULT_MODEL, DEFAULT_OPENAI_ENDPOINT } from './openai'

export const DEFAULT_PLATFORM_ID = 'openai'

export const PLATFORM_OPTIONS = [
  {
    id: 'openai',
    label: 'OpenAI Platform',
    keyLabel: 'OpenAI API Key',
    keyPlaceholder: 'sk-...',
    endpoint: DEFAULT_OPENAI_ENDPOINT,
    defaultModel: DEFAULT_MODEL,
    endpointEditable: false,
    modelHint: 'Default model for OpenAI Platform. You can replace it if needed.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    keyLabel: 'OpenRouter API Key',
    keyPlaceholder: 'sk-or-v1-...',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'openai/gpt-4o-mini',
    endpointEditable: false,
    modelHint: 'Uses an OpenRouter model id such as openai/gpt-4o-mini.',
  },
  {
    id: 'groq',
    label: 'Groq',
    keyLabel: 'Groq API Key',
    keyPlaceholder: 'gsk_...',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.1-8b-instant',
    endpointEditable: false,
    modelHint: 'Uses a Groq-supported model id such as llama-3.1-8b-instant.',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    keyLabel: 'Gemini API Key',
    keyPlaceholder: 'AIza...',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    defaultModel: 'gemini-2.5-flash',
    endpointEditable: false,
    modelHint: 'Uses a Gemini model id such as gemini-2.5-flash.',
  },
]

export function getPlatformOption(platformId) {
  return (
    PLATFORM_OPTIONS.find((option) => option.id === platformId) ||
    PLATFORM_OPTIONS[0]
  )
}

export function createPlatformProfiles() {
  return Object.fromEntries(
    PLATFORM_OPTIONS.map((option) => [
      option.id,
      {
        apiKey: '',
        endpoint: option.endpoint,
        model: option.defaultModel,
      },
    ]),
  )
}
