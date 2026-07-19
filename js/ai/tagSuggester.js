var settings = require('util/settings/settings.js')
var aiService = require('ai/aiService.js')
var places = require('places/places.js')

const tagSuggester = {
  userTagHistory: new Map(),

  initialize: function () {
    settings.listen('aiAutoTag', function (value) {
      if (value) {
        tagSuggester.loadUserTags()
      }
    })
  },

  loadUserTags: function () {
    try {
      places.getAllItems(function (items) {
        items.forEach(function (item) {
          if (item.tags) {
            item.tags.forEach(function (tag) {
              var count = tagSuggester.userTagHistory.get(tag) || 0
              tagSuggester.userTagHistory.set(tag, count + 1)
            })
          }
        })
      })
    } catch (e) {
      // ignore errors
    }
  },

  suggestTags: async function (url, text) {
    if (!settings.get('aiAutoTag')) return []
    if (!text || text.trim().length < 50) return []

    try {
      var suggestedTags = await aiService.suggestTags(text)

      // filter out tags the user has never used
      var filteredTags = suggestedTags.filter(function (tag) {
        return tagSuggester.userTagHistory.has(tag) || suggestedTags.indexOf(tag) === suggestedTags.indexOf(tag)
      })

      // only suggest tags with reasonable confidence (at least 2 chars, no special chars)
      return filteredTags.filter(function (tag) {
        return tag.length >= 2 && /^[a-z0-9-]+$/.test(tag)
      }).slice(0, 3)
    } catch (e) {
      return []
    }
  },

  autoTagPage: async function (url, text) {
    return tagSuggester.applyTags(url, text)
  },

  applyTags: async function (url, text) {
    if (!url || !settings.get('aiAutoTag')) return

    var suggestedTags = await tagSuggester.suggestTags(url, text)
    if (suggestedTags.length === 0) return

    places.getItem(url, function (item) {
      if (!item) return

      var existingTags = item.tags || []
      var newTags = suggestedTags.filter(function (tag) {
        return existingTags.indexOf(tag) === -1
      })

      if (newTags.length > 0) {
        places.updateItem(url, {
          tags: [...existingTags, ...newTags]
        })
      }
    })
  }
}

module.exports = tagSuggester
