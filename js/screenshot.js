var keybindings = require('keybindings.js')
var bangsPlugin = require('searchbar/bangsPlugin.js')
var searchbarPlugins = require('searchbar/searchbarPlugins.js')
var toast = require('util/toast.js')

const screenshot = {
  initialize: function () {
    // register keyboard shortcut
    keybindings.defineShortcut('takeScreenshot', function () {
      screenshot.capture()
    })

    // register bang command
    bangsPlugin.registerCustomBang({
      phrase: '!screenshot',
      snippet: 'Take a screenshot of the current page',
      icon: 'carbon:image',
      isAction: true,
      fn: function () {
        screenshot.capture()
      }
    })
  },

  capture: function () {
    var tabId = tabs.getSelected()
    if (!tabId) return

    // show placeholder briefly to capture clean view
    ipc.send('captureScreenshot', { id: tabId })
  },

  handleCapture: function (data) {
    if (!data || !data.image) return

    // show toast with copy and save options
    toast.show('Screenshot captured', {
      type: 'success',
      duration: 5000,
      buttons: [
        {
          label: 'Copy',
          click: function () {
            try {
              var nativeImage = electron.nativeImage.createFromDataURL(data.image)
              electron.clipboard.writeImage(nativeImage)
              toast.show('Copied to clipboard', { type: 'success' })
            } catch (e) {
              toast.show('Failed to copy', { type: 'error' })
            }
          }
        },
        {
          label: 'Save',
          click: async function () {
            try {
              var filePath = await ipc.invoke('showSaveDialog', {
                defaultPath: 'screenshot-' + Date.now() + '.png',
                filters: [{ name: 'PNG Image', extensions: ['png'] }]
              })

              if (filePath) {
                var nativeImage = electron.nativeImage.createFromDataURL(data.image)
                var buffer = nativeImage.toPNG()
                fs.writeFileSync(filePath, buffer)
                toast.show('Screenshot saved', { type: 'success' })
              }
            } catch (e) {
              toast.show('Failed to save', { type: 'error' })
            }
          }
        }
      ]
    })
  }
}

module.exports = screenshot
