var settings = require('util/settings/settings.js')
var modalMode = require('modalMode.js')
var keybindings = require('keybindings.js')
var bangsPlugin = require('searchbar/bangsPlugin.js')

const clipboardManager = {
  history: [],
  maxItems: 100,
  lastClip: '',
  pollInterval: null,

  initialize: function () {
    // register keyboard shortcut
    keybindings.defineShortcut('showClipboardHistory', function () {
      clipboardManager.toggle()
    })

    // register bang command
    bangsPlugin.registerCustomBang({
      phrase: '!clipboard',
      snippet: 'Open clipboard history',
      icon: 'carbon:clipboard',
      isAction: true,
      fn: function () {
        clipboardManager.show()
      }
    })

    // load saved history
    clipboardManager.loadHistory()

    // start polling clipboard
    clipboardManager.startPolling()
  },

  toggle: function () {
    if (clipboardManager.isOpen()) {
      clipboardManager.hide()
    } else {
      clipboardManager.show()
    }
  },

  isOpen: function () {
    var el = document.getElementById('clipboard-viewer')
    return el && !el.hidden
  },

  show: function () {
    var el = document.getElementById('clipboard-viewer')
    if (!el) return

    el.hidden = false
    modalMode.toggle(true, { onDismiss: clipboardManager.hide.bind(clipboardManager) })
    clipboardManager.renderList()
  },

  hide: function () {
    var el = document.getElementById('clipboard-viewer')
    if (el) el.hidden = true
    modalMode.toggle(false)
  },

  startPolling: function () {
    clipboardManager.pollInterval = setInterval(function () {
      try {
        var currentClip = electron.clipboard.readText()
        if (currentClip && currentClip !== clipboardManager.lastClip && currentClip.trim().length > 0) {
          clipboardManager.lastClip = currentClip
          clipboardManager.addClip({
            type: 'text',
            content: currentClip,
            preview: currentClip.substring(0, 200),
            timestamp: Date.now()
          })
        }
      } catch (e) {
        // ignore clipboard read errors
      }
    }, 2000)
  },

  addClip: function (clip) {
    // deduplicate
    clipboardManager.history = clipboardManager.history.filter(function (c) {
      return c.content !== clip.content
    })

    clipboardManager.history.unshift(clip)

    // limit history size
    if (clipboardManager.history.length > clipboardManager.maxItems) {
      clipboardManager.history = clipboardManager.history.slice(0, clipboardManager.maxItems)
    }

    clipboardManager.saveHistory()

    // update UI if open
    if (clipboardManager.isOpen()) {
      clipboardManager.renderList()
    }
  },

  copyClip: function (index) {
    var clip = clipboardManager.history[index]
    if (clip) {
      electron.clipboard.writeText(clip.content)
    }
  },

  deleteClip: function (index) {
    clipboardManager.history.splice(index, 1)
    clipboardManager.saveHistory()
    clipboardManager.renderList()
  },

  clearAll: function () {
    clipboardManager.history = []
    clipboardManager.saveHistory()
    clipboardManager.renderList()
  },

  renderList: function () {
    var listEl = document.getElementById('clipboard-history-list')
    if (!listEl) return

    listEl.innerHTML = ''

    if (clipboardManager.history.length === 0) {
      listEl.innerHTML = '<div style="padding:1rem;text-align:center;opacity:0.5">No clipboard history yet</div>'
      return
    }

    clipboardManager.history.forEach(function (clip, index) {
      var item = document.createElement('div')
      item.className = 'clipboard-item'

      var preview = document.createElement('div')
      preview.className = 'clipboard-preview'
      preview.textContent = clip.preview || clip.content.substring(0, 100)

      var date = document.createElement('div')
      date.className = 'clipboard-date'
      date.textContent = new Date(clip.timestamp).toLocaleTimeString()

      var actions = document.createElement('div')
      actions.className = 'clipboard-actions'

      var copyBtn = document.createElement('button')
      copyBtn.textContent = 'Copy'
      copyBtn.onclick = function () { clipboardManager.copyClip(index) }

      var deleteBtn = document.createElement('button')
      deleteBtn.textContent = 'Delete'
      deleteBtn.onclick = function () { clipboardManager.deleteClip(index) }

      actions.appendChild(copyBtn)
      actions.appendChild(deleteBtn)

      item.appendChild(preview)
      item.appendChild(date)
      item.appendChild(actions)

      item.addEventListener('click', function () {
        clipboardManager.copyClip(index)
      })

      listEl.appendChild(item)
    })
  },

  saveHistory: function () {
    try {
      var path = window.globalArgs['user-data-path'] + '/clipboardHistory.json'
      fs.writeFileSync(path, JSON.stringify(clipboardManager.history))
    } catch (e) {
      console.warn('Failed to save clipboard history:', e)
    }
  },

  loadHistory: function () {
    try {
      var path = window.globalArgs['user-data-path'] + '/clipboardHistory.json'
      var data = fs.readFileSync(path, 'utf-8')
      clipboardManager.history = JSON.parse(data)
    } catch (e) {
      clipboardManager.history = []
    }
  }
}

module.exports = clipboardManager
