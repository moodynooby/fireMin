var webviews = require('webviews.js')
var keybindings = require('keybindings.js')
var PDFViewer = require('pdfViewer.js')
var animations = require('util/animations.js')

var findinpage = {
  container: document.getElementById('findinpage-bar'),
  input: document.getElementById('findinpage-input'),
  counter: document.getElementById('findinpage-count'),
  previous: document.getElementById('findinpage-previous-match'),
  next: document.getElementById('findinpage-next-match'),
  endButton: document.getElementById('findinpage-end'),
  matchCaseButton: document.getElementById('findinpage-match-case'),
  wholeWordButton: document.getElementById('findinpage-whole-word'),
  regexButton: document.getElementById('findinpage-regex'),
  activeTab: null,
  options: {
    matchCase: false,
    wholeWord: false,
    regex: false
  },
  getFindOptions: function () {
    return {
      matchCase: findinpage.options.matchCase,
      wholeWord: findinpage.options.wholeWord,
      regularExpression: findinpage.options.regex
    }
  },
  start: function (options) {
    webviews.releaseFocus()

    findinpage.input.placeholder = l('searchInPage')

    findinpage.activeTab = tabs.getSelected()

    /* special case for PDF viewer */

    if (PDFViewer.isPDFViewer(findinpage.activeTab)) {
      PDFViewer.startFindInPage(findinpage.activeTab)
    }

    findinpage.counter.textContent = ''
    animations.slideDown(findinpage.container)
    findinpage.input.focus()
    findinpage.input.select()

    if (findinpage.input.value) {
      webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, findinpage.getFindOptions()])
    }
  },
  end: function (options) {
    options = options || {}
    var action = options.action || 'keepSelection'

    animations.slideUp(findinpage.container)

    if (findinpage.activeTab) {
      webviews.callAsync(findinpage.activeTab, 'stopFindInPage', action)

      /* special case for PDF viewer */
      if (tabs.get(findinpage.activeTab) && PDFViewer.isPDFViewer(findinpage.activeTab)) {
        PDFViewer.endFindInPage(findinpage.activeTab)
      }

      webviews.callAsync(findinpage.activeTab, 'focus')
    }

    findinpage.activeTab = null
  },
  toggleOption: function (option) {
    findinpage.options[option] = !findinpage.options[option]
    // Update button states
    findinpage.matchCaseButton.classList.toggle('active', findinpage.options.matchCase)
    findinpage.wholeWordButton.classList.toggle('active', findinpage.options.wholeWord)
    findinpage.regexButton.classList.toggle('active', findinpage.options.regex)
    // Re-run search with new options
    if (findinpage.input.value) {
      webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, findinpage.getFindOptions()])
    }
  }
}

findinpage.input.addEventListener('click', function () {
  webviews.releaseFocus()
})

findinpage.endButton.addEventListener('click', function () {
  findinpage.end()
})

findinpage.input.addEventListener('input', function (e) {
  if (this.value) {
    webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, findinpage.getFindOptions()])
  } else {
    webviews.callAsync(findinpage.activeTab, 'stopFindInPage', 'clearSelection')
    findinpage.counter.textContent = ''
  }
})

findinpage.input.addEventListener('keypress', function (e) {
  if (e.keyCode === 13) { // Return/Enter key
    webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, {
      forward: !e.shiftKey, // find previous if Shift is pressed
      findNext: false,
      ...findinpage.getFindOptions()
    }])
  }
})

findinpage.previous.addEventListener('click', function (e) {
  webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, {
    forward: false,
    findNext: false,
    ...findinpage.getFindOptions()
  }])
  findinpage.input.focus()
})

findinpage.next.addEventListener('click', function (e) {
  webviews.callAsync(findinpage.activeTab, 'findInPage', [findinpage.input.value, {
    forward: true,
    findNext: false,
    ...findinpage.getFindOptions()
  }])
  findinpage.input.focus()
})

webviews.bindEvent('view-hidden', function (tabId) {
  if (tabId === findinpage.activeTab) {
    findinpage.end()
  }
})

tasks.on('tab-selected', function (tabId) {
  if (tabId !== findinpage.activeTab) {
    findinpage.end()
  }
})

webviews.bindEvent('did-start-navigation', function (tabId, url, isInPlace, isMainFrame, frameProcessId, frameRoutingId) {
  if (isMainFrame && !isInPlace && tabId === findinpage.activeTab) {
    findinpage.end()
  }
})

webviews.bindEvent('found-in-page', function (tabId, data) {
  if (data.matches !== undefined) {
    var text
    if (data.matches === 1) {
      text = l('findMatchesSingular')
    } else {
      text = l('findMatchesPlural')
    }

    findinpage.counter.textContent = text.replace('%i', data.activeMatchOrdinal).replace('%t', data.matches)
  }
})

keybindings.defineShortcut('followLink', function () {
  findinpage.end({ action: 'activateSelection' })
})

keybindings.defineShortcut({ keys: 'esc' }, function (e) {
  findinpage.end()
})

// Toggle button event listeners
findinpage.matchCaseButton.addEventListener('click', function () {
  findinpage.toggleOption('matchCase')
})

findinpage.wholeWordButton.addEventListener('click', function () {
  findinpage.toggleOption('wholeWord')
})

findinpage.regexButton.addEventListener('click', function () {
  findinpage.toggleOption('regex')
})

module.exports = findinpage
