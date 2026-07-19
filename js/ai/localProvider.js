var settings = require('util/settings/settings.js')

const localProvider = {
  pipeline: null,
  classifier: null,
  loading: false,

  loadModel: async function () {
    if (localProvider.pipeline || localProvider.loading) return

    localProvider.loading = true
    try {
      const { pipeline } = require('@xenova/transformers')
      localProvider.pipeline = pipeline
    } catch (e) {
      console.warn('Failed to load local AI model:', e)
    }
    localProvider.loading = false
  },

  summarize: async function (text, options) {
    await localProvider.loadModel()
    if (!localProvider.pipeline) {
      return text.substring(0, 200) + '...'
    }

    try {
      const summarizer = await localProvider.pipeline('summarization', 'Xenova/distilbart-cnn-12-6')
      const maxInputLength = 1024
      const truncatedText = text.substring(0, maxInputLength)
      const result = await summarizer(truncatedText, { max_length: 150, min_length: 30 })
      return result[0].summary_text
    } catch (e) {
      console.warn('Local summarization failed:', e)
      return text.substring(0, 200) + '...'
    }
  },

  ask: async function (context, question) {
    await localProvider.loadModel()
    if (!localProvider.pipeline) {
      return 'Local AI model not available. Please configure a cloud provider in settings.'
    }

    try {
      const qa = await localProvider.pipeline('question-answering', 'Xenova/distilbert-base-cased-distilled-squad')
      const truncatedContext = context.substring(0, 2000)
      const result = await qa(question, truncatedContext)
      return result.answer || 'No answer found in the provided content.'
    } catch (e) {
      console.warn('Local Q&A failed:', e)
      return 'Unable to process question with local model.'
    }
  },

  classify: async function (text) {
    await localProvider.loadModel()

    // use compromise for basic NLP if transformers not available
    try {
      const compromise = require('compromise')
      const doc = compromise(text)

      var topics = doc.topics().out('array')
      var people = doc.people().out('array')
      var places = doc.places().out('array')

      return {
        topic: topics[0] || 'general',
        sentiment: '',
        entities: [...new Set([...people, ...places])].slice(0, 5)
      }
    } catch (e) {
      return { topic: 'general', sentiment: '', entities: [] }
    }
  },

  suggestTags: async function (text) {
    try {
      var result = await localProvider.classify(text)
      var tags = []

      if (result.topic) tags.push(result.topic.toLowerCase())
      if (result.entities) {
        result.entities.forEach(function (entity) {
          var tag = entity.toLowerCase().replace(/[^a-z0-9]/g, '-')
          if (tag.length > 2) tags.push(tag)
        })
      }

      return [...new Set(tags)].slice(0, 5)
    } catch (e) {
      return []
    }
  }
}

module.exports = localProvider
