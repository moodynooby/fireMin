var settings = require('util/settings/settings.js')

const embeddings = {
  cache: new Map(),
  cacheMaxSize: 500,
  extractor: null,
  loading: false,

  loadModel: async function () {
    if (embeddings.extractor || embeddings.loading) return

    embeddings.loading = true
    try {
      const { pipeline } = require('@xenova/transformers')
      embeddings.extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2')
    } catch (e) {
      console.warn('Failed to load embeddings model:', e)
    }
    embeddings.loading = false
  },

  getEmbedding: async function (text) {
    if (!settings.get('aiEnabled')) return null

    var cacheKey = text.substring(0, 200)
    if (embeddings.cache.has(cacheKey)) {
      return embeddings.cache.get(cacheKey)
    }

    await embeddings.loadModel()
    if (!embeddings.extractor) return null

    try {
      var result = await embeddings.extractor(text.substring(0, 512), { pooling: 'mean', normalize: true })
      var embedding = Array.from(result.data)

      // cache the embedding
      if (embeddings.cache.size >= embeddings.cacheMaxSize) {
        var firstKey = embeddings.cache.keys().next().value
        embeddings.cache.delete(firstKey)
      }
      embeddings.cache.set(cacheKey, embedding)

      return embedding
    } catch (e) {
      console.warn('Embedding extraction failed:', e)
      return null
    }
  },

  cosineSimilarity: function (a, b) {
    if (!a || !b || a.length !== b.length) return 0

    var dotProduct = 0
    var normA = 0
    var normB = 0

    for (var i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i]
      normA += a[i] * a[i]
      normB += b[i] * b[i]
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
  }
}

module.exports = embeddings
