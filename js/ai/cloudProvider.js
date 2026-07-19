var settings = require('util/settings/settings.js')

const PROVIDERS = {
  groq: {
    name: 'Groq',
    baseURL: 'https://api.groq.com/openai/v1',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen/qwen3.6-27b'],
    defaultModel: 'llama-3.3-70b-versatile',
    signupUrl: 'https://console.groq.com',
    freeQuota: '30 RPM, 14.4K RPD',
    usesOpenAI: true
  },
  gemini: {
    name: 'Google Gemini',
    models: ['gemini-1.5-flash', 'gemini-1.5-pro'],
    defaultModel: 'gemini-1.5-flash',
    signupUrl: 'https://aistudio.google.com',
    freeQuota: '15 RPM, 1M tokens/day',
    usesOpenAI: false
  },
  mistral: {
    name: 'Mistral AI',
    baseURL: 'https://api.mistral.ai/v1',
    models: ['mistral-small-latest', 'mistral-7b-instruct', 'open-mistral-7b'],
    defaultModel: 'mistral-small-latest',
    signupUrl: 'https://console.mistral.ai',
    freeQuota: 'Free tier available',
    usesOpenAI: true
  },
  huggingface: {
    name: 'Hugging Face',
    baseURL: 'https://router.huggingface.co/v1',
    models: ['openai/gpt-oss-120b', 'deepseek-ai/DeepSeek-R1', 'meta-llama/Llama-3.3-70B-Instruct'],
    defaultModel: 'openai/gpt-oss-120b',
    signupUrl: 'https://huggingface.co/settings/tokens',
    freeQuota: 'Free tier with many models',
    usesOpenAI: true
  }
}

const cloudProvider = {
  client: null,
  geminiClient: null,

  initialize: function () {
    var provider = settings.get('aiCloudProvider') || 'groq'
    var apiKey = settings.get('aiApiKey')

    if (!apiKey) return

    if (provider === 'gemini') {
      try {
        var { GoogleGenerativeAI } = require('@google/generative-ai')
        cloudProvider.geminiClient = new GoogleGenerativeAI(apiKey)
      } catch (e) {
        console.warn('Failed to initialize Gemini client:', e)
      }
    } else {
      try {
        var OpenAI = require('openai')
        var providerConfig = PROVIDERS[provider]
        if (providerConfig && providerConfig.baseURL) {
          cloudProvider.client = new OpenAI({
            apiKey: apiKey,
            baseURL: providerConfig.baseURL,
            dangerouslyAllowBrowser: true
          })
        }
      } catch (e) {
        console.warn('Failed to initialize OpenAI-compatible client:', e)
      }
    }
  },

  getClient: function () {
    if (!cloudProvider.client && !cloudProvider.geminiClient) {
      cloudProvider.initialize()
    }
    return { openai: cloudProvider.client, gemini: cloudProvider.geminiClient }
  },

  getProviderInfo: function () {
    var provider = settings.get('aiCloudProvider') || 'groq'
    return PROVIDERS[provider]
  },

  getModels: function () {
    var provider = settings.get('aiCloudProvider') || 'groq'
    return PROVIDERS[provider] ? PROVIDERS[provider].models : []
  },

  getDefaultModel: function () {
    var provider = settings.get('aiCloudProvider') || 'groq'
    return PROVIDERS[provider] ? PROVIDERS[provider].defaultModel : null
  },

  chat: async function (messages, options = {}) {
    var provider = settings.get('aiCloudProvider') || 'groq'
    var model = options.model || settings.get('aiModel') || cloudProvider.getDefaultModel()
    var maxTokens = options.maxTokens || settings.get('aiMaxTokens') || 4000

    var clients = cloudProvider.getClient()

    if (provider === 'gemini' && clients.gemini) {
      return cloudProvider.chatGemini(messages, model, maxTokens)
    } else if (clients.openai) {
      return cloudProvider.chatOpenAI(messages, model, maxTokens)
    }

    throw new Error('No AI provider configured. Please set an API key in settings.')
  },

  chatOpenAI: async function (messages, model, maxTokens) {
    var clients = cloudProvider.getClient()
    if (!clients.openai) throw new Error('OpenAI client not initialized')

    var response = await clients.openai.chat.completions.create({
      model: model,
      messages: messages,
      max_tokens: maxTokens
    })

    return response.choices[0].message.content
  },

  chatGemini: async function (messages, model, maxTokens) {
    var clients = cloudProvider.getClient()
    if (!clients.gemini) throw new Error('Gemini client not initialized')

    var genModel = clients.gemini.getGenerativeModel({ model: model })

    // Convert messages to Gemini format
    var prompt = messages.map(m => m.content).join('\n\n')

    var result = await genModel.generateContent(prompt)
    var response = await result.response

    return response.text()
  }
}

// Initialize on module load
cloudProvider.initialize()

module.exports = cloudProvider
