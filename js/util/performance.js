var settings = require('util/settings/settings.js')
var tabSuspender = require('tabState/tabSuspender.js')

const performanceSettings = {
  initialize: function () {
    // Initialize default performance settings if not set
    if (settings.get('enableHardwareAcceleration') === undefined) {
      settings.set('enableHardwareAcceleration', true)
    }
    if (settings.get('limitTabCaching') === undefined) {
      settings.set('limitTabCaching', false)
    }
    if (settings.get('maxCachedTabs') === undefined) {
      settings.set('maxCachedTabs', 5)
    }
    if (settings.get('preloadNextPage') === undefined) {
      settings.set('preloadNextPage', true)
    }
    // Initialize tab suspension defaults
    if (settings.get('autoSuspendTabs') === undefined) {
      settings.set('autoSuspendTabs', true)
    }
    if (settings.get('autoSuspendTimeout') === undefined) {
      settings.set('autoSuspendTimeout', 10)
    }
    if (settings.get('autoSuspendOnMemoryPressure') === undefined) {
      settings.set('autoSuspendOnMemoryPressure', true)
    }
    if (settings.get('memoryThresholdMB') === undefined) {
      settings.set('memoryThresholdMB', 2048)
    }
  },

  applySettings: function () {
    // Apply hardware acceleration setting
    if (settings.get('enableHardwareAcceleration')) {
      process.env.DISABLE_GPU = false
    } else {
      process.env.DISABLE_GPU = true
    }

    // Apply tab caching limits - suspend excess tabs
    if (settings.get('limitTabCaching')) {
      const maxTabs = settings.get('maxCachedTabs')
      // Count active (non-suspended) tabs
      var activeTabCount = 0
      tasks.forEach(function (task) {
        task.tabs.forEach(function (tab) {
          if (!tabSuspender.isSuspended(tab.id)) {
            activeTabCount++
          }
        })
      })

      // If we exceed the limit, suspend oldest tabs
      if (activeTabCount > maxTabs) {
        var suspendable = tabSuspender.getTabsByInactivity()
        var toSuspend = activeTabCount - maxTabs
        for (var i = 0; i < Math.min(toSuspend, suspendable.length); i++) {
          tabSuspender.suspend(suspendable[i].id)
        }
      }
    }
  }
}

module.exports = performanceSettings