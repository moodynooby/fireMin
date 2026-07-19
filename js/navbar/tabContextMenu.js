const remoteMenu = require('remoteMenuRenderer.js')
const browserUI = require('browserUI.js')
const webviews = require('webviews.js')
const readerView = require('readerView.js')
const urlParser = require('util/urlParser.js')
const tabAudio = require('tabAudio.js')
const tabSuspender = require('tabState/tabSuspender.js')
const tabSuspender = require('tabState/tabSuspender.js')

const tabContextMenu = {
  show: function (tabId) {
    const tab = tabs.get(tabId)
    const currentIndex = tabs.getIndex(tabId)
    const tabCount = tabs.count()

    const tabMenu = [
      [
        // Close tab
        {
          label: '❌ '+l('tabMenuCloseTab'),
          click: function () {
            browserUI.closeTab(tabId)
          }
        },
        // Close other tabs
        {
          label: '❌ '+l('tabMenuCloseOtherTabs'),
          click: function () {
            var tabsToClose = []
            tabs.forEach(function (t) {
              if (t.id !== tabId) {
                tabsToClose.push(t.id)
              }
            })
            tabsToClose.forEach(function (id) {
              browserUI.destroyTab(id)
            })
          }
        },
        // Close tabs to the right
        {
          label: '❌ '+l('tabMenuCloseTabsToRight'),
          click: function () {
            var tabsToClose = []
            tabs.forEach(function (t, i) {
              if (i > currentIndex) {
                tabsToClose.push(t.id)
              }
            })
            tabsToClose.forEach(function (id) {
              browserUI.destroyTab(id)
            })
          },
          enabled: currentIndex < tabCount - 1
        },
        { type: 'separator' },
        // Pin/Unpin tab
        {
          label: tab.pinned ? '📌 '+l('tabMenuUnpinTab') : '📌 '+l('tabMenuPinTab'),
          click: function () {
            tabs.update(tabId, { pinned: !tab.pinned })
            tabBar.updateAll()
          }
        },
        // Duplicate tab
        {
          label: '🔁 '+l('appMenuDuplicateTab'),
          click: function () {
            const sourceTab = tabs.get(tabId)
            // strip tab id so that a new one is generated
            const newTab = tabs.add({ ...sourceTab, id: undefined })

            browserUI.addTab(newTab, { enterEditMode: false })
          }
        },
        // Move to new window
        {
          label: '⧉ '+l('tabMenuNewWindow'),
          click: function () {
            // insert after current task
            let index
            if (tasks.getSelected()) {
              index = tasks.getIndex(tasks.getSelected().id) + 1
            }
            const newTask = tasks.get(tasks.add({}, index))

            const targetTab = tabs.get(tabId)
            tabs.destroy(targetTab.id)

            newTask.tabs.add(targetTab)

            ipc.send('newWindow', { initialTask: newTask.id })

            browserUI.switchToTask(tasks.getSelected().id)
          }
        },
        { type: 'separator' },
        // Mute/Unmute tab
        {
          label: tab.muted ? '🔊 '+l('tabMenuUnmuteTab') : '🔇 '+l('tabMenuMuteTab'),
          click: function () {
            tabAudio.toggleAudio(tabId)
          }
        },
        { type: 'separator' },
        // Suspend/Unsuspend tab
        {
          label: tabSuspender.isSuspended(tabId) ? '❄️ '+l('tabMenuUnsuspendTab') : '❄️ '+l('tabMenuSuspendTab'),
          click: function () {
            tabSuspender.toggleSuspend(tabId)
          }
        },
        { type: 'separator' },
        // Suspend/Unsuspend tab
        {
          label: tabSuspender.isSuspended(tabId) ? '⚡ '+l('tabMenuUnsuspendTab') : '❄️ '+l('tabMenuSuspendTab'),
          click: function () {
            if (tabSuspender.isSuspended(tabId)) {
              tabSuspender.unsuspend(tabId)
            } else {
              tabSuspender.suspend(tabId)
            }
            tabBar.updateAll()
          }
        }
      ]
    ]

    // Reader view options
    if (tab.url && (readerView.isReader(tabId) || !urlParser.isInternalURL(tab.url))) {
      if (!readerView.isReader(tabId)) {
        tabMenu[0].push({
          label: '📖 '+l('enterReaderView'),
          click: function () {
            readerView.enter(tabId, tab.url)
          }
        })
      } else {
        tabMenu[0].push({
          label: '❌ '+l('exitReaderView'),
          click: function () {
            readerView.exit(tabId)
          }
        })
      }
    }

    // Reload
    tabMenu[0].push({
      label: '🔄 '+l('tabMenuReload'),
      click: function () {
        if (tab.url.startsWith(webviews.internalPages.error)) {
          // reload the original page rather than show the error page again
          webviews.update(tabId, new URL(tab.url).searchParams.get('url'))
        } else {
          // this can't be an error page, use the normal reload method
          webviews.callAsync(tabId, 'reload')
        }
      }
    })

    remoteMenu.open(tabMenu)
  },
  initialize: function () {
    const container = document.getElementById('tabs-inner')
    container.addEventListener('contextmenu', function (e) {
      let node = e.target

      while (node) {
        if (node.classList.contains('tab-item')) {
          tabContextMenu.show(node.getAttribute('data-tab'))
          e.stopPropagation()
          break
        }
        node = node.parentNode
      }
    })
  }
}

module.exports = tabContextMenu
