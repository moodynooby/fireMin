var settings = require('util/settings/settings.js')
var cloudProvider = require('ai/cloudProvider.js')

const aiService = {
  cache: new Map(),
  maxCacheSize: 100,
  rateLimiter: {
    lastCall: 0,
    minInterval: 2000 // 2 seconds between calls
  },

  // Summarize text
  summarize: async function (text, options = {}) {
    if (!text || text.length < 100) {
      return text // Too short to summarize
    }

    var cacheKey = 'summarize:' + aiService.hashText(text.substring(0, 500))
    if (aiService.cache.has(cacheKey)) {
      return aiService.cache.get(cacheKey)
    }

    var prompt = `Summarize the following text in 2-3 sentences. Be concise and informative:\n\n${text.substring(0, 4000)}`

    var result = await aiService.callAI(prompt, options)
    aiService.cacheSet(cacheKey, result)
    return result
  },

  // Answer a question based on context
  ask: async function (context, question, options = {}) {
    if (!context || !question) {
      return 'Please provide both context and a question.'
    }

    var prompt = `Based on the following context, answer the question. Be concise and accurate.\n\nContext:\n${context.substring(0, 4000)}\n\nQuestion: ${question}`

    return aiService.callAI(prompt, options)
  },

  // Classify text and extract topics
  classify: async function (text, options = {}) {
    if (!text || text.length < 50) {
      return { topics: [], sentiment: 'neutral', entities: [] }
    }

    var prompt = `Analyze the following text and return a JSON object with:
- topics: array of main topics (max 5)
- sentiment: one of "positive", "negative", "neutral"
- entities: array of important named entities (max 10)

Text: ${text.substring(0, 2000)}

Return ONLY the JSON object, no other text.`

    var result = await aiService.callAI(prompt, options)

    try {
      // Try to parse JSON from the response
      var jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
    } catch (e) {
      // If parsing fails, return default
    }

    return { topics: [], sentiment: 'neutral', entities: [] }
  },

  // Suggest tags for text
  suggestTags: async function (text, existingTags = [], options = {}) {
    if (!text || text.length < 50) {
      return []
    }

    var existingTagsStr = existingTags.length > 0 ? `Existing tags: ${existingTags.join(', ')}` : ''

    var prompt = `Suggest 3-5 relevant tags for the following content. Tags should be single words or short phrases, lowercase.
${existingTagsStr ? '\n' + existingTagsStr : ''}

Content: ${text.substring(0, 2000)}

Return ONLY a JSON array of tag strings, no other text.`

    var result = await aiService.callAI(prompt, options)

    try {
      var jsonMatch = result.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
    } catch (e) {
      // If parsing fails, return empty
    }

    return []
  },

  // Core AI call function
  callAI: async function (prompt, options = {}) {
    var backend = settings.get('aiBackend') || 'hybrid'

    // Rate limiting
    var now = Date.now()
    if (now - aiService.rateLimiter.lastCall < aiService.rateLimiter.minInterval) {
      await new Promise(resolve => setTimeout(resolve, aiService.rateLimiter.minInterval - (now - aiService.rateLimiter.lastCall)))
    }
    aiService.rateLimiter.lastCall = Date.now()

    if (backend === 'local' || backend === 'hybrid') {
      // Try local first, fall back to cloud
      try {
        // Local provider would go here - for now, use cloud
        if (backend === 'local') {
          throw new Error('Local provider not yet implemented')
        }
      } catch (e) {
        if (backend === 'local') throw e
        // Fall through to cloud for hybrid mode
      }
    }

    // Use cloud provider
    if (backend === 'cloud' || backend === 'hybrid') {
      var messages = [
        { role: 'system', content: 'You are a helpful AI assistant. Be concise and accurate.' },
        { role: 'user', content: prompt }
      ]

      return await cloudProvider.chat(messages, options)
    }

    throw new Error('No AI backend available. Please configure an API key in settings.')
  },

  // Cache helpers
  hashText: function (text) {
    var hash = 0
    for (var i = 0; i < text.length; i++) {
      var char = text.charCodeAt(i)
      hash = ((hash << 5) - hash) + char
      hash = hash & hash
    }
    return hash.toString(36)
  },

  cacheSet: function (key, value) {
    if (aiService.cache.size >= aiService.maxCacheSize) {
      // Delete oldest entry
      var firstKey = aiService.cache.keys().next().value
      aiService.cache.delete(firstKey)
    }
    aiService.cache.set(key, value)
  },

  cacheGet: function (key) {
    return aiService.cache.get(key)
  },

  clearCache: function () {
    aiService.cache.clear()
  }
}

module.exports = aiService
