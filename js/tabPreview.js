var settings = require('util/settings/settings.js')

var tabPreview = {
  tooltip: null,
  showTimeout: null,
  hideTimeout: null,
  currentTabId: null,

  create: function () {
    if (tabPreview.tooltip) return
    tabPreview.tooltip = document.createElement('div')
    tabPreview.tooltip.id = 'tab-preview-tooltip'
    tabPreview.tooltip.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;opacity:0;transition:opacity 0.12s ease;border-radius:8px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.25);background:#fff'
    document.body.appendChild(tabPreview.tooltip)
  },

  show: function (tabId, anchorEl) {
    if (!settings.get('showTabPreviews')) return

    var tab = tabs.get(tabId)
    if (!tab || !tab.previewImage) return

    tabPreview.create()
    tabPreview.currentTabId = tabId

    var tooltip = tabPreview.tooltip
    tooltip.innerHTML = ''

    var img = document.createElement('img')
    img.src = tab.previewImage
    img.style.cssText = 'width:240px;height:150px;object-fit:cover;display:block'
    tooltip.appendChild(img)

    var label = document.createElement('div')
    label.style.cssText = 'padding:6px 10px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px'
    label.textContent = tab.title || tab.url || 'New Tab'
    tooltip.appendChild(label)

    var rect = anchorEl.getBoundingClientRect()
    tooltip.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - 256)) + 'px'
    tooltip.style.top = (rect.bottom + 4) + 'px'

    requestAnimationFrame(function () {
      tooltip.style.opacity = '1'
    })
  },

  hide: function () {
    if (tabPreview.tooltip) {
      tabPreview.tooltip.style.opacity = '0'
      tabPreview.currentTabId = null
    }
  },

  initialize: function () {
    if (settings.get('showTabPreviews') === undefined) {
      settings.set('showTabPreviews', true)
    }
  }
}

module.exports = tabPreview
