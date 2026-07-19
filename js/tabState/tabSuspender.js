var webviews = require('webviews.js')
var settings = require('util/settings/settings.js')

const tabSuspender = {
  suspendedTabs: new Set(),

  suspend: function (tabId) {
    if (!tabId) return false

    var tab = tabs.get(tabId)
    if (!tab) return false

    // Don't suspend if already suspended
    if (tabSuspender.suspendedTabs.has(tabId)) return false

    // Don't suspend pinned tabs
    if (tab.pinned) return false

    // Don't suspend tabs with audio
    if (tab.hasAudio) return false

    // Don't suspend private tabs (they may have sensitive state)
    if (tab.private) return false

    // Don't suspend the currently selected tab
    if (tabId === tabs.getSelected()) return false

    // Don't suspend min:// internal pages
    if (tab.url && tab.url.startsWith('min://')) return false

    // Mark as suspended before destroying view
    tabSuspender.suspendedTabs.add(tabId)

    // Update tab state to indicate suspension
    tabs.update(tabId, {
      suspended: true
    })

    // Destroy the webview to free memory
    // webviews.destroy() sets hasWebContents to false and sends destroyView IPC
    webviews.destroy(tabId)

    // Re-emit tab-updated so the tab bar can update the indicator
    tasks.getTaskContainingTab(tabId).tabs.update(tabId, {
      suspended: true
    })

    return true
  },

  unsuspend: function (tabId) {
    if (!tabId) return false

    var tab = tabs.get(tabId)
    if (!tab) return false

    if (!tabSuspender.suspendedTabs.has(tabId)) return false

    // Remove from suspended set
    tabSuspender.suspendedTabs.delete(tabId)

    // Update tab state to remove suspension flag
    tabs.update(tabId, {
      suspended: false
    })

    // Re-emit tab-updated so the tab bar can update the indicator
    tasks.getTaskContainingTab(tabId).tabs.update(tabId, {
      suspended: false
    })

    // The view will be recreated when setSelected() is called
    // because hasWebContents is false after destroy()

    return true
  },

  toggleSuspend: function (tabId) {
    if (!tabId) tabId = tabs.getSelected()
    if (!tabId) return

    if (tabSuspender.isSuspended(tabId)) {
      tabSuspender.unsuspend(tabId)
    } else {
      tabSuspender.suspend(tabId)
    }
  },

  isSuspended: function (tabId) {
    return tabSuspender.suspendedTabs.has(tabId)
  },

  getSuspendedCount: function () {
    return tabSuspender.suspendedTabs.size
  },

  getSuspendedTabs: function () {
    return Array.from(tabSuspender.suspendedTabs)
  },

  // Auto-suspend tabs based on inactivity
  autoSuspendByInactivity: function () {
    if (!settings.get('autoSuspendTabs')) return

    var timeoutMinutes = settings.get('autoSuspendTimeout') || 10
    var timeoutMs = timeoutMinutes * 60 * 1000
    var now = Date.now()

    var suspendedCount = 0

    tabs.forEach(function (tab) {
      // Skip already suspended, selected, pinned, audio, private tabs
      if (tabSuspender.isSuspended(tab.id)) return
      if (tab.id === tabs.getSelected()) return
      if (tab.pinned) return
      if (tab.hasAudio) return
      if (tab.private) return
      if (tab.url && tab.url.startsWith('min://')) return

      // Check if tab has been inactive for longer than timeout
      var inactiveTime = now - (tab.lastActivity || 0)
      if (inactiveTime > timeoutMs) {
        if (tabSuspender.suspend(tab.id)) {
          suspendedCount++
        }
      }
    })

    return suspendedCount
  },

  // Get tabs sorted by inactivity (oldest first) - for memory pressure eviction
  getTabsByInactivity: function () {
    var suspendable = []

    tabs.forEach(function (tab) {
      if (tabSuspender.isSuspended(tab.id)) return
      if (tab.id === tabs.getSelected()) return
      if (tab.pinned) return
      if (tab.hasAudio) return
      if (tab.private) return
      if (tab.url && tab.url.startsWith('min://')) return

      suspendable.push({
        id: tab.id,
        lastActivity: tab.lastActivity || 0
      })
    })

    // Sort by lastActivity ascending (oldest first)
    suspendable.sort(function (a, b) {
      return a.lastActivity - b.lastActivity
    })

    return suspendable
  }
}

module.exports = tabSuspender
