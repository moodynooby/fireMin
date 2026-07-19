var webviews = require('webviews.js')
var keybindings = require('keybindings.js')
var animations = require('util/animations.js')

var palette = {
  overlay: null,
  input: null,
  results: null,
  allItems: [],
  filteredItems: [],
  selectedIndex: -1,
  isOpen: false,

  getActions: function () {
    var items = [
      { section: 'Tabs', items: [
        { label: 'New Tab', icon: 'bi bi-plus-circle', shortcut: 'Ctrl+T', action: function () { require('browserUI.js').addTab() } },
        { label: 'New Private Tab', icon: 'bi bi-eye-slash', action: function () { require('browserUI.js').addTab(tabs.add({ private: true })) } },
        { label: 'Close Tab', icon: 'bi bi-x-circle', shortcut: 'Ctrl+W', action: function () { require('browserUI.js').closeTab(tabs.getSelected()) } },
        { label: 'Restore Closed Tab', icon: 'bi bi-arrow-counterclockwise', shortcut: 'Ctrl+Shift+T', action: function () {
          var restoredTab = tasks.getSelected().tabHistory.pop()
          if (restoredTab) require('browserUI.js').addTab(tabs.add(restoredTab), { enterEditMode: false })
        }},
        { label: 'Duplicate Tab', icon: 'bi bi-files', action: function () {
          var s = tabs.get(tabs.getSelected())
          require('browserUI.js').addTab(tabs.add(Object.assign({}, s, { id: undefined })), { enterEditMode: false })
        }},
        { label: 'New Task (Tab Group)', icon: 'bi bi-folder-plus', shortcut: 'Ctrl+N', action: function () {
          var bUI = require('browserUI.js'); bUI.addTask()
        }},
        { label: 'View Tasks', icon: 'bi bi-collection', shortcut: 'Ctrl+Shift+E', action: function () {
          document.getElementById('switch-task-button').click()
        }},
      ]},
      { section: 'Navigation', items: [
        { label: 'Go Back', icon: 'bi bi-arrow-left', action: function () { webviews.callAsync(tabs.getSelected(), 'goBack') } },
        { label: 'Go Forward', icon: 'bi bi-arrow-right', action: function () { webviews.callAsync(tabs.getSelected(), 'goForward') } },
        { label: 'Reload Page', icon: 'bi bi-arrow-clockwise', shortcut: 'Ctrl+R', action: function () { webviews.callAsync(tabs.getSelected(), 'reload') } },
        { label: 'Copy Page URL', icon: 'bi bi-link-45deg', action: function () {
          var tab = tabs.get(tabs.getSelected())
          var url = require('util/urlParser.js').getSourceURL(tab.url)
          if (url) electron.clipboard.writeText(url)
        }},
      ]},
      { section: 'Features', items: [
        { label: 'Toggle Reader View', icon: 'carbon:notebook', action: function () {
          var rv = require('readerView.js')
          if (rv.isReader(tabs.getSelected())) rv.exit(tabs.getSelected())
          else rv.enter(tabs.getSelected())
        }},
        { label: 'Find in Page', icon: 'bi bi-search', shortcut: 'Ctrl+F', action: function () {
          require('findinpage.js').start()
        }},
        { label: 'Show Bookmarks', icon: 'bi bi-bookmark', shortcut: 'Ctrl+Shift+B', action: function () {
          require('navbar/tabEditor.js').show(tabs.getSelected(), '!bookmarks ')
        }},
        { label: 'Show History', icon: 'bi bi-clock-history', shortcut: 'Ctrl+Shift+H', action: function () {
          require('navbar/tabEditor.js').show(tabs.getSelected(), '!history ')
        }},
        { label: 'Add Bookmark', icon: 'bi bi-bookmark-plus', shortcut: 'Ctrl+D', action: function () {
          var te = require('navbar/tabEditor.js')
          te.show(tabs.getSelected(), null, false)
          te.container.querySelector('.bookmarks-button').click()
        }},
      ]},
      { section: 'Open Tabs', items: palette.getOpenTabs() }
    ]
    return items
  },

  getOpenTabs: function () {
    try {
      return tabs.get().filter(function (t) { return t.url && t.url !== '' }).map(function (t) {
        return {
          label: t.title || t.url || 'New Tab',
          icon: t.private ? 'bi bi-eye-slash' : 'bi bi-file-earmark',
          isTab: true,
          action: function () { require('browserUI.js').switchToTab(t.id) }
        }
      })
    } catch (e) { return [] }
  },

  flattenItems: function () {
    var items = []
    palette.getActions().forEach(function (section) {
      section.items.forEach(function (item) {
        item.section = section.section
        items.push(item)
      })
    })
    return items
  },

  matchesQuery: function (item, query) {
    if (!query) return true
    return item.label.toLowerCase().indexOf(query.toLowerCase()) !== -1
  },

  create: function () {
    if (palette.overlay) return

    palette.overlay = document.createElement('div')
    palette.overlay.id = 'palette-overlay'
    palette.overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.4);display:flex;justify-content:center;padding-top:15vh;z-index:10000;opacity:0;transition:opacity 0.15s ease'

    var container = document.createElement('div')
    container.style.cssText = 'width:560px;max-height:420px;background:#fff;border-radius:12px;box-shadow:0 16px 48px rgba(0,0,0,0.25);display:flex;flex-direction:column;overflow:hidden;align-self:flex-start;font-family:inherit'

    if (document.body.classList.contains('dark-mode') || document.body.classList.contains('dark-theme')) {
      container.style.background = 'rgb(41, 44, 52)'
      container.style.boxShadow = '0 16px 48px rgba(0,0,0,0.5)'
    }

    var inputWrapper = document.createElement('div')
    inputWrapper.style.cssText = 'display:flex;align-items:center;padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.08);gap:10px'

    var searchIcon = document.createElement('span')
    searchIcon.className = 'i bi bi-search'
    searchIcon.style.cssText = 'color:rgba(0,0,0,0.35);font-size:18px;flex-shrink:0'

    palette.input = document.createElement('input')
    palette.input.type = 'text'
    palette.input.placeholder = 'Search actions, tabs, settings...'
    palette.input.style.cssText = 'flex:1;border:none;outline:none;font-size:16px;background:transparent;color:inherit;font-family:inherit'

    inputWrapper.appendChild(searchIcon)
    inputWrapper.appendChild(palette.input)

    palette.results = document.createElement('div')
    palette.results.style.cssText = 'flex:1;overflow-y:auto;padding:6px;max-height:340px'

    var footer = document.createElement('div')
    footer.style.cssText = 'padding:8px 16px;border-top:1px solid rgba(0,0,0,0.08);font-size:12px;color:rgba(0,0,0,0.3);display:flex;gap:16px'
    footer.innerHTML = '<span><kbd style="background:rgba(0,0,0,0.06);padding:1px 5px;border-radius:3px;font-size:11px">\u2191</kbd><kbd style="background:rgba(0,0,0,0.06);padding:1px 5px;border-radius:3px;font-size:11px">\u2193</kbd> navigate</span>' +
      '<span><kbd style="background:rgba(0,0,0,0.06);padding:1px 5px;border-radius:3px;font-size:11px">\u21B5</kbd> select</span>' +
      '<span><kbd style="background:rgba(0,0,0,0.06);padding:1px 5px;border-radius:3px;font-size:11px">esc</kbd> close</span>'

    container.appendChild(inputWrapper)
    container.appendChild(palette.results)
    container.appendChild(footer)
    palette.overlay.appendChild(container)
    document.body.appendChild(palette.overlay)

    palette.overlay.addEventListener('click', function (e) {
      if (e.target === palette.overlay) palette.close()
    })

    palette.input.addEventListener('input', function () {
      palette.renderResults(this.value)
    })

    palette.input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        palette.selectedIndex = Math.min(palette.selectedIndex + 1, palette.filteredItems.length - 1)
        palette.updateSelection()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        palette.selectedIndex = Math.max(palette.selectedIndex - 1, 0)
        palette.updateSelection()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (palette.filteredItems[palette.selectedIndex]) {
          palette.executeItem(palette.filteredItems[palette.selectedIndex])
        }
      } else if (e.key === 'Escape') {
        palette.close()
      }
    })
  },

  renderResults: function (query) {
    palette.allItems = palette.flattenItems()
    palette.filteredItems = palette.allItems.filter(function (item) { return palette.matchesQuery(item, query) })
    palette.selectedIndex = palette.filteredItems.length > 0 ? 0 : -1

    if (palette.filteredItems.length === 0) {
      palette.results.innerHTML = '<div style="padding:24px;text-align:center;color:rgba(0,0,0,0.35);font-size:14px">No results found</div>'
      return
    }

    var html = ''
    var currentSection = ''
    palette.filteredItems.forEach(function (item, i) {
      if (item.section !== currentSection) {
        currentSection = item.section
        html += '<div style="padding:6px 12px 4px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;color:rgba(0,0,0,0.35)">' + currentSection + '</div>'
      }
      var bg = i === palette.selectedIndex ? 'rgba(0,0,0,0.06)' : 'transparent'
      html += '<div class="palette-item" data-index="' + i + '" style="display:flex;align-items:center;padding:8px 12px;border-radius:8px;cursor:pointer;gap:12px;font-size:14px;background:' + bg + ';color:inherit">'
      html += '<span class="i ' + item.icon + '" style="width:20px;text-align:center;color:rgba(0,0,0,0.45);flex-shrink:0;font-size:16px"></span>'
      html += '<span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + item.label + '</span>'
      if (item.shortcut) {
        html += '<span style="font-size:12px;color:rgba(0,0,0,0.3);flex-shrink:0">' + item.shortcut + '</span>'
      }
      html += '</div>'
    })

    palette.results.innerHTML = html

    palette.results.querySelectorAll('.palette-item').forEach(function (el) {
      el.addEventListener('click', function () {
        var idx = parseInt(el.getAttribute('data-index'))
        palette.executeItem(palette.filteredItems[idx])
      })
      el.addEventListener('mouseenter', function () {
        palette.selectedIndex = parseInt(el.getAttribute('data-index'))
        palette.updateSelection()
      })
    })
  },

  updateSelection: function () {
    var items = palette.results.querySelectorAll('.palette-item')
    items.forEach(function (el, i) {
      el.style.background = i === palette.selectedIndex ? 'rgba(0,0,0,0.06)' : 'transparent'
    })
    if (items[palette.selectedIndex]) {
      items[palette.selectedIndex].scrollIntoView({ block: 'nearest' })
    }
  },

  executeItem: function (item) {
    if (item && item.action) {
      palette.close()
      item.action()
    }
  },

  open: function () {
    if (palette.isOpen) return
    palette.isOpen = true
    palette.create()
    palette.input.value = ''
    palette.renderResults('')
    requestAnimationFrame(function () {
      palette.overlay.style.opacity = '1'
      palette.input.focus()
    })
  },

  close: function () {
    if (!palette.isOpen) return
    palette.isOpen = false
    palette.overlay.style.opacity = '0'
    setTimeout(function () {
      if (palette.overlay && palette.overlay.parentNode) {
        palette.overlay.parentNode.removeChild(palette.overlay)
        palette.overlay = null
      }
    }, 150)
  },

  initialize: function () {
    keybindings.defineShortcut('openCommandPalette', function () {
      if (palette.isOpen) {
        palette.close()
      } else {
        palette.open()
      }
    })
  }
}

module.exports = palette
