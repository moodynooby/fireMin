const { clipboard, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const clipboardMonitor = {
  history: [],
  maxItems: 100,
  lastContent: '',
  intervalId: null,
  savePath: null,

  initialize: function (userDataPath) {
    clipboardMonitor.savePath = path.join(userDataPath, 'clipboardHistory.json')
    clipboardMonitor.loadHistory()

    // Start monitoring
    clipboardMonitor.start()
  },

  start: function () {
    clipboardMonitor.intervalId = setInterval(function () {
      clipboardMonitor.checkClipboard()
    }, 2000)
  },

  stop: function () {
    if (clipboardMonitor.intervalId) {
      clearInterval(clipboardMonitor.intervalId)
      clipboardMonitor.intervalId = null
    }
  },

  checkClipboard: function () {
    try {
      var text = clipboard.readText()
      var image = clipboard.readImage()

      if (text && text !== clipboardMonitor.lastContent) {
        clipboardMonitor.lastContent = text
        clipboardMonitor.addItem({
          type: 'text',
          content: text,
          timestamp: Date.now()
        })
      } else if (image && !image.isEmpty()) {
        // Convert image to data URL for storage
        var dataUrl = image.toDataURL()
        clipboardMonitor.addItem({
          type: 'image',
          content: dataUrl,
          timestamp: Date.now()
        })
      }
    } catch (e) {
      // Ignore clipboard read errors
    }
  },

  addItem: function (item) {
    // Remove duplicate if exists
    clipboardMonitor.history = clipboardMonitor.history.filter(function (h) {
      return h.content !== item.content
    })

    // Add to beginning
    clipboardMonitor.history.unshift(item)

    // Trim to max items
    if (clipboardMonitor.history.length > clipboardMonitor.maxItems) {
      clipboardMonitor.history = clipboardMonitor.history.slice(0, clipboardMonitor.maxItems)
    }

    // Save and notify
    clipboardMonitor.saveHistory()
    clipboardMonitor.notifyRenderer(item)
  },

  notifyRenderer: function (item) {
    var windows = BrowserWindow.getAllWindows()
    windows.forEach(function (win) {
      if (!win.isDestroyed()) {
        win.webContents.send('clipboard-change', item)
      }
    })
  },

  getHistory: function () {
    return clipboardMonitor.history
  },

  copyToClipboard: function (index) {
    var item = clipboardMonitor.history[index]
    if (!item) return

    if (item.type === 'text') {
      clipboard.writeText(item.content)
    } else if (item.type === 'image') {
      // For images, we'd need to convert data URL back to native image
      // This is a simplified version
    }
  },

  removeItem: function (index) {
    clipboardMonitor.history.splice(index, 1)
    clipboardMonitor.saveHistory()
  },

  clearHistory: function () {
    clipboardMonitor.history = []
    clipboardMonitor.saveHistory()
  },

  loadHistory: function () {
    try {
      if (fs.existsSync(clipboardMonitor.savePath)) {
        var data = fs.readFileSync(clipboardMonitor.savePath, 'utf8')
        clipboardMonitor.history = JSON.parse(data)
      }
    } catch (e) {
      console.warn('Failed to load clipboard history:', e)
    }
  },

  saveHistory: function () {
    try {
      fs.writeFileSync(clipboardMonitor.savePath, JSON.stringify(clipboardMonitor.history, null, 2))
    } catch (e) {
      console.warn('Failed to save clipboard history:', e)
    }
  }
}

module.exports = clipboardMonitor
