var settings = require('util/settings/settings.js')

const memoryMonitor = {
  memoryUsage: 0,
  pressureLevel: 'low', // 'low', 'medium', 'high'
  listeners: [],
  intervalId: null,

  // Memory thresholds in MB
  thresholds: {
    medium: 1024,  // 1GB
    high: 2048     // 2GB
  },

  start: function () {
    // Update thresholds from settings
    if (settings.get('memoryThresholdMB')) {
      memoryMonitor.thresholds.high = settings.get('memoryThresholdMB')
      memoryMonitor.thresholds.medium = Math.floor(settings.get('memoryThresholdMB') / 2)
    }

    // Check memory every 30 seconds
    memoryMonitor.intervalId = setInterval(function () {
      memoryMonitor.checkMemory()
    }, 30000)

    // Initial check
    memoryMonitor.checkMemory()
  },

  stop: function () {
    if (memoryMonitor.intervalId) {
      clearInterval(memoryMonitor.intervalId)
      memoryMonitor.intervalId = null
    }
  },

  checkMemory: function () {
    // Use performance.memory if available (Chrome/Electron)
    if (performance && performance.memory) {
      memoryMonitor.memoryUsage = Math.round(performance.memory.usedJSHeapSize / 1024 / 1024)
    } else {
      // Fallback: estimate based on tab count
      var tabCount = 0
      tasks.forEach(function (task) {
        tabCount += task.tabs.count()
      })
      // Rough estimate: ~50MB per active tab
      memoryMonitor.memoryUsage = tabCount * 50
    }

    var previousLevel = memoryMonitor.pressureLevel

    if (memoryMonitor.memoryUsage >= memoryMonitor.thresholds.high) {
      memoryMonitor.pressureLevel = 'high'
    } else if (memoryMonitor.memoryUsage >= memoryMonitor.thresholds.medium) {
      memoryMonitor.pressureLevel = 'medium'
    } else {
      memoryMonitor.pressureLevel = 'low'
    }

    // Notify listeners if pressure level changed
    if (previousLevel !== memoryMonitor.pressureLevel) {
      memoryMonitor.emit('memory-pressure-' + memoryMonitor.pressureLevel, {
        usage: memoryMonitor.memoryUsage,
        previousLevel: previousLevel,
        currentLevel: memoryMonitor.pressureLevel
      })
    }
  },

  on: function (event, fn) {
    memoryMonitor.listeners.push({ event: event, fn: fn })
  },

  off: function (event, fn) {
    memoryMonitor.listeners = memoryMonitor.listeners.filter(function (l) {
      return !(l.event === event && l.fn === fn)
    })
  },

  emit: function (event, data) {
    memoryMonitor.listeners.forEach(function (l) {
      if (l.event === event) {
        l.fn(data)
      }
    })
  },

  getMemoryUsage: function () {
    return memoryMonitor.memoryUsage
  },

  getPressureLevel: function () {
    return memoryMonitor.pressureLevel
  }
}

module.exports = memoryMonitor
