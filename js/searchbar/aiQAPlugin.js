var searchbarPlugins = require('searchbar/searchbarPlugins.js')
var aiService = require('ai/aiService.js')
var webviews = require('webviews.js')

const aiQAPlugin = {
  initialize: function () {
    searchbarPlugins.register('aiQA', {
      index: 3,

      trigger: function (text) {
        return text.startsWith('?') || text.startsWith('!ask ')
      },

      showResults: function (text, input, inputFlags) {
        var query = text.startsWith('!ask ') ? text.substring(5) : text.substring(1)

        if (!query || query.trim().length < 2) {
          searchbarPlugins.addResult('aiQA', {
            title: 'Ask a question about the current page',
            secondaryText: 'Type your question after ?',
            icon: 'carbon:ai-status-complete'
          })
          return
        }

        searchbarPlugins.addResult('aiQA', {
          title: 'Thinking...',
          icon: 'carbon:hourglass',
          click: function () {}
        })

        var tabId = tabs.getSelected()
        if (!tabId || !webviews.hasViewForTab(tabId)) {
          searchbarPlugins.reset('aiQA')
          searchbarPlugins.addResult('aiQA', {
            title: 'No page loaded to ask about',
            icon: 'carbon:warning'
          })
          return
        }

        // extract text from current page
        webviews.callAsync(tabId, 'executeJavaScript', `
          (function() {
            var textContent = document.body ? document.body.innerText : ''
            return textContent.substring(0, 5000)
          })()
        `, async function (err, pageText) {
          if (err || !pageText) {
            searchbarPlugins.reset('aiQA')
            searchbarPlugins.addResult('aiQA', {
              title: 'Could not extract page content',
              icon: 'carbon:error'
            })
            return
          }

          try {
            var answer = await aiService.ask(pageText, query)

            searchbarPlugins.reset('aiQA')
            searchbarPlugins.setTopAnswer('aiQA', {
              title: query,
              descriptionBlock: answer,
              attribution: 'AI answer based on current page content',
              icon: 'carbon:ai-status-complete',
              click: function () {
                navigator.clipboard.writeText(answer)
              }
            })
          } catch (e) {
            searchbarPlugins.reset('aiQA')
            searchbarPlugins.addResult('aiQA', {
              title: 'Error: ' + e.message,
              icon: 'carbon:error'
            })
          }
        })
      }
    })
  }
}

module.exports = aiQAPlugin
