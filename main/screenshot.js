const { clipboard, dialog, BrowserWindow, nativeImage } = require('electron')
const fs = require('fs')
const path = require('path')

const screenshot = {
  initialize: function () {
    // IPC handler for capturing screenshots
    const { ipcMain } = require('electron')

    ipcMain.handle('capture-screenshot', async function (event, options) {
      return screenshot.capture(options)
    })

    ipcMain.handle('save-screenshot', async function (event, imageData, defaultName) {
      return screenshot.save(imageData, defaultName)
    })
  },

  capture: async function (options = {}) {
    var win = BrowserWindow.getFocusedWindow()
    if (!win) return null

    try {
      var bounds = win.getContentBounds()
      var image = await win.webContents.capturePage(bounds)

      if (image.isEmpty()) return null

      var imageData = image.toPNG()

      // If copyOnly, just copy to clipboard
      if (options.copyOnly) {
        clipboard.writeImage(image)
        return { success: true, action: 'copied' }
      }

      return { success: true, imageData: imageData.toString('base64') }
    } catch (e) {
      console.error('Screenshot capture failed:', e)
      return null
    }
  },

  save: async function (imageData, defaultName) {
    var defaultPath = path.join(
      require('electron').app.getPath('downloads'),
      defaultName || 'screenshot-' + Date.now() + '.png'
    )

    var result = await dialog.showSaveDialog({
      defaultPath: defaultPath,
      filters: [
        { name: 'PNG Image', extensions: ['png'] },
        { name: 'JPEG Image', extensions: ['jpg', 'jpeg'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    })

    if (result.canceled || !result.filePath) return null

    try {
      var buffer = Buffer.from(imageData, 'base64')
      fs.writeFileSync(result.filePath, buffer)
      return result.filePath
    } catch (e) {
      console.error('Screenshot save failed:', e)
      return null
    }
  },

  copyToClipboard: function (imageData) {
    try {
      var buffer = Buffer.from(imageData, 'base64')
      var image = nativeImage.createFromBuffer(buffer)
      clipboard.writeImage(image)
      return true
    } catch (e) {
      console.error('Failed to copy screenshot to clipboard:', e)
      return false
    }
  }
}

module.exports = screenshot
