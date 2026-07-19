/* list of the available custom commands */

const { ipcRenderer } = require('electron')
const fs = require('fs')
const quickScore = require('quick-score').quickScore

const bangsPlugin = require('searchbar/bangsPlugin.js')

const webviews = require('webviews.js')
const browserUI = require('browserUI.js')
const focusMode = require('focusMode.js')
const places = require('places/places.js')
const contentBlockingToggle = require('navbar/contentBlockingToggle.js')
const taskOverlay = require('taskOverlay/taskOverlay.js')
const bookmarkConverter = require('bookmarkConverter.js')
const searchbarPlugins = require('searchbar/searchbarPlugins.js')
const tabEditor = require('navbar/tabEditor.js')
const formatRelativeDate = require('util/relativeDate.js')
const tabSuspender = require('tabState/tabSuspender.js')
const aiService = require('ai/aiService.js')
const aiService = require('ai/aiService.js')

function moveToTaskCommand (taskId) {
  // remove the tab from the current task

  const currentTab = tabs.get(tabs.getSelected())
  tabs.destroy(currentTab.id)

  // make sure the task has at least one tab in it
  if (tabs.count() === 0) {
    tabs.add()
  }

  const newTask = tasks.get(taskId)

  newTask.tabs.add(currentTab, { atEnd: true })

  browserUI.switchToTask(newTask.id)
  browserUI.switchToTab(currentTab.id)

  taskOverlay.show()

  setTimeout(function () {
    taskOverlay.hide()
  }, 600)
}

function switchToTaskCommand (taskId) {
  /* disabled in focus mode */
  if (focusMode.enabled()) {
    focusMode.warn()
    return
  }

  // no task was specified, show all of the tasks
  if (!taskId) {
    taskOverlay.show()
    return
  }

  browserUI.switchToTask(taskId)
}

// returns a task with the same name or index ("1" returns the first task, etc.)
function getTaskByNameOrNumber (text) {
  const textAsNumber = parseInt(text)

  return tasks.find((task, index) => (task.name && task.name.toLowerCase() === text) || index + 1 === textAsNumber
  )
}

// return an array of tasks sorted by last activity
// if a search string is present, filter the results with a basic fuzzy search
function searchAndSortTasks (text) {
  let taskResults = tasks
    .filter(t => t.id !== tasks.getSelected().id)
    .map(t => Object.assign({}, { task: t }, { lastActivity: tasks.getLastActivity(t.id) }))

  taskResults = taskResults.sort(function (a, b) {
    return b.lastActivity - a.lastActivity
  })

  if (text !== '') {
    // fuzzy search
    const searchText = text.toLowerCase()

    taskResults = taskResults.filter(function (t) {
      const task = t.task
      const taskName = (task.name ? task.name : l('defaultTaskName').replace('%n', tasks.getIndex(task.id) + 1)).toLowerCase()
      const exactMatch = taskName.indexOf(searchText) !== -1
      const fuzzyTitleScore = quickScore(taskName, searchText)

      return (exactMatch || fuzzyTitleScore > 0.4)
    })
  }

  return taskResults
}

function initialize () {
  bangsPlugin.registerCustomBang({
    phrase: '!settings',
    snippet: l('viewSettings'),
    icon: 'carbon:settings',
    isAction: true,
    fn: function (text) {
      webviews.update(tabs.getSelected(), 'min://settings')
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!back',
    snippet: l('goBack'),
    isAction: true,
    fn: function (text) {
      webviews.callAsync(tabs.getSelected(), 'goBack')
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!forward',
    snippet: l('goForward'),
    isAction: true,
    fn: function (text) {
      webviews.callAsync(tabs.getSelected(), 'goForward')
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!clearhistory',
    snippet: l('clearHistory'),
    icon: 'carbon:trash-can',
    isAction: true,
    fn: function (text) {
      if (confirm(l('clearHistoryConfirmation'))) {
        places.deleteAllHistory()
        ipc.invoke('clearStorageData')
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!enableblocking',
    snippet: l('enableBlocking'),
    isAction: true,
    fn: function (text) {
      contentBlockingToggle.enableBlocking(tabs.get(tabs.getSelected()).url)
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!disableblocking',
    snippet: l('disableBlocking'),
    isAction: true,
    fn: function (text) {
      contentBlockingToggle.disableBlocking(tabs.get(tabs.getSelected()).url)
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!movetotask',
    snippet: l('moveToTask'),
    icon: 'carbon:folder-move-to',
    isAction: false,
    showSuggestions: function (text, input, event) {
      searchbarPlugins.reset('bangs')

      const taskResults = searchAndSortTasks(text)

      taskResults.forEach(function (t, idx) {
        const task = t.task
        const lastActivity = t.lastActivity

        const taskName = (task.name ? task.name : l('defaultTaskName').replace('%n', tasks.getIndex(task.id) + 1))

        const data = {
          title: taskName,
          secondaryText: formatRelativeDate(lastActivity),
          fakeFocus: text && idx === 0,
          click: function () {
            tabEditor.hide()

            /* disabled in focus mode */
            if (focusMode.enabled()) {
              focusMode.warn()
              return
            }

            moveToTaskCommand(task.id)
          }
        }

        searchbarPlugins.addResult('bangs', data)
      })
    },

    fn: function (text) {
      /* disabled in focus mode */
      if (focusMode.enabled()) {
        focusMode.warn()
        return
      }

      // use the first search result
      // if there is no search text or no result, need to create a new task
      let task = searchAndSortTasks(text)[0]?.task
      if (!text || !task) {
        task = tasks.get(tasks.add({
          name: text
        }, tasks.getIndex(tasks.getSelected().id) + 1))
      }

      return moveToTaskCommand(task.id)
    }

  })

  bangsPlugin.registerCustomBang({
    phrase: '!task',
    snippet: l('switchToTask'),
    icon: 'carbon:folder',
    isAction: false,
    showSuggestions: function (text, input, event) {
      searchbarPlugins.reset('bangs')

      const taskResults = searchAndSortTasks(text)

      taskResults.forEach(function (t, idx) {
        const task = t.task
        const lastActivity = t.lastActivity

        const taskName = (task.name ? task.name : l('defaultTaskName').replace('%n', tasks.getIndex(task.id) + 1))

        const data = {
          title: taskName,
          secondaryText: formatRelativeDate(lastActivity),
          fakeFocus: text && idx === 0,
          click: function () {
            tabEditor.hide()
            switchToTaskCommand(task.id)
          }
        }

        searchbarPlugins.addResult('bangs', data)
      })
    },
    fn: function (text) {
      if (text) {
      // switch to the first search result
        switchToTaskCommand(searchAndSortTasks(text)[0].task.id)
      } else {
        taskOverlay.show()
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!newtask',
    snippet: l('createTask'),
    icon: 'carbon:folder-add',
    isAction: true,
    fn: function (text) {
      /* disabled in focus mode */
      if (focusMode.enabled()) {
        focusMode.warn()
        return
      }

      taskOverlay.show()

      setTimeout(function () {
        browserUI.addTask()
        if (text) {
          tasks.update(tasks.getSelected().id, {name: text})
        }
      }, 600)
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!closetask',
    snippet: l('closeTask'),
    icon: 'carbon:folder-off',
    isAction: false,
    fn: function (text) {
      const currentTask = tasks.getSelected()
      let taskToClose

      if (text) {
        taskToClose = getTaskByNameOrNumber(text)
      } else {
        taskToClose = tasks.getSelected()
      }

      if (taskToClose) {
        browserUI.closeTask(taskToClose.id)
        if (currentTask.id === taskToClose.id) {
          taskOverlay.show()
          setTimeout(function () {
            taskOverlay.hide()
          }, 600)
        }
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!nametask',
    snippet: l('nameTask'),
    isAction: false,
    fn: function (text) {
      tasks.update(tasks.getSelected().id, {name: text})
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!importbookmarks',
    snippet: l('importBookmarks'),
    icon: 'carbon:upload',
    isAction: true,
    fn: async function () {
      const filePath = await ipc.invoke('showOpenDialog', {
        filters: [
          { name: 'HTML files', extensions: ['htm', 'html'] }
        ]
      })

      if (!filePath) {
        return
      }
      fs.readFile(filePath[0], 'utf-8', function (err, data) {
        if (err || !data) {
          console.warn(err)
          return
        }
        bookmarkConverter.import(data)
      })
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!exportbookmarks',
    snippet: l('exportBookmarks'),
    icon: 'carbon:download',
    isAction: true,
    fn: async function () {
      const data = await bookmarkConverter.exportAll()
      // save the result
      const savePath = await ipc.invoke('showSaveDialog', { defaultPath: 'bookmarks.html' })
      require('fs').writeFileSync(savePath, data)
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!addbookmark',
    snippet: l('addBookmark'),
    icon: 'carbon:star',
    fn: function (text) {
      const url = tabs.get(tabs.getSelected()).url
      if (url) {
        places.updateItem(url, {
          isBookmarked: true,
          tags: (text ? text.split(/\s/g).map(t => t.replace('#', '').trim()) : [])
        })
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!suspend',
    snippet: 'Suspend current tab to save memory',
    icon: 'carbon:snowflake',
    isAction: true,
    fn: function (text) {
      tabSuspender.suspend(tabs.getSelected())
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!unsuspend',
    snippet: 'Unsuspend the current tab',
    icon: 'carbon:snowflake',
    isAction: true,
    fn: function (text) {
      tabSuspender.unsuspend(tabs.getSelected())
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!togglesuspend',
    snippet: 'Toggle suspend state of current tab',
    icon: 'carbon:snowflake',
    isAction: true,
    fn: function (text) {
      tabSuspender.toggleSuspend(tabs.getSelected())
    }
  })

  // AI bangs
  bangsPlugin.registerCustomBang({
    phrase: '!summarize',
    snippet: 'Summarize the current page using AI',
    icon: 'carbon:document',
    isAction: true,
    fn: async function (text) {
      var tabId = tabs.getSelected()
      var tab = tabs.get(tabId)
      if (!tab || !tab.url) return

      searchbarPlugins.setTopAnswer('bangs', {
        title: 'Summarizing...',
        icon: 'carbon:document',
        descriptionBlock: 'Please wait while AI summarizes the page content.'
      })

      try {
        // Get page text via executeJavaScript
        webviews.callAsync(tabId, 'executeJavaScript', `
          (function() {
            var text = '';
            var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
            while(walk.nextNode()) {
              var node = walk.currentNode;
              if (node.parentElement && 
                  !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(node.parentElement.tagName) &&
                  node.textContent.trim().length > 0) {
                text += node.textContent.trim() + ' ';
              }
            }
            return text.substring(0, 8000);
          })()
        `, async function (err, pageText) {
          if (err || !pageText) {
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'Error',
              icon: 'carbon:warning',
              descriptionBlock: 'Could not extract page content.'
            })
            return
          }

          try {
            var summary = await aiService.summarize(pageText)
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'Summary',
              icon: 'carbon:document',
              descriptionBlock: summary
            })
          } catch (e) {
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'AI Error',
              icon: 'carbon:warning',
              descriptionBlock: 'Failed to generate summary. Check your AI settings.'
            })
          }
        })
      } catch (e) {
        searchbarPlugins.setTopAnswer('bangs', {
          title: 'Error',
          icon: 'carbon:warning',
          descriptionBlock: 'Failed to extract page content.'
        })
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!ask',
    snippet: 'Ask a question about the current page',
    icon: 'carbon:chat',
    isAction: false,
    fn: async function (question) {
      if (!question) return

      var tabId = tabs.getSelected()
      var tab = tabs.get(tabId)
      if (!tab || !tab.url) return

      searchbarPlugins.setTopAnswer('bangs', {
        title: 'Thinking...',
        icon: 'carbon:chat',
        descriptionBlock: 'Processing your question...'
      })

      try {
        webviews.callAsync(tabId, 'executeJavaScript', `
          (function() {
            var text = '';
            var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
            while(walk.nextNode()) {
              var node = walk.currentNode;
              if (node.parentElement && 
                  !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(node.parentElement.tagName) &&
                  node.textContent.trim().length > 0) {
                text += node.textContent.trim() + ' ';
              }
            }
            return text.substring(0, 8000);
          })()
        `, async function (err, pageText) {
          if (err || !pageText) {
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'Error',
              icon: 'carbon:warning',
              descriptionBlock: 'Could not extract page content.'
            })
            return
          }

          try {
            var answer = await aiService.ask(pageText, question)
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'Answer',
              icon: 'carbon:chat',
              descriptionBlock: answer,
              attribution: 'Based on current page content'
            })
          } catch (e) {
            searchbarPlugins.setTopAnswer('bangs', {
              title: 'AI Error',
              icon: 'carbon:warning',
              descriptionBlock: 'Failed to get answer. Check your AI settings.'
            })
          }
        })
      } catch (e) {
        searchbarPlugins.setTopAnswer('bangs', {
          title: 'Error',
          icon: 'carbon:warning',
          descriptionBlock: 'Failed to extract page content.'
        })
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!suspend',
    snippet: 'Suspend current tab to save memory',
    icon: 'carbon:snowflake',
    isAction: true,
    fn: function (text) {
      var tabId = tabs.getSelected()
      if (tabId) {
        tabSuspender.suspend(tabId)
        tabBar.updateAll()
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!unsuspend',
    snippet: 'Restore a suspended tab',
    icon: 'carbon:zoom-in',
    isAction: true,
    fn: function (text) {
      var tabId = tabs.getSelected()
      if (tabId && tabSuspender.isSuspended(tabId)) {
        tabSuspender.unsuspend(tabId)
        tabBar.updateAll()
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!restoretabs',
    snippet: 'Restore all suspended tabs',
    icon: 'carbon:renew',
    isAction: true,
    fn: function (text) {
      tabSuspender.restoreAll()
      tabBar.updateAll()
    }
  })

  // AI bangs
  bangsPlugin.registerCustomBang({
    phrase: '!summarize',
    snippet: 'Summarize the current page using AI',
    icon: 'carbon:ai-status-complete',
    isAction: true,
    fn: async function (text) {
      if (!aiService.isEnabled()) {
        searchbarPlugins.addResult('bangs', {
          title: 'AI features are disabled. Enable in settings.',
          icon: 'carbon:warning'
        })
        return
      }

      var tabId = tabs.getSelected()
      if (!tabId || !webviews.hasViewForTab(tabId)) {
        searchbarPlugins.addResult('bangs', {
          title: 'No page loaded to summarize',
          icon: 'carbon:warning'
        })
        return
      }

      searchbarPlugins.addResult('bangs', {
        title: 'Summarizing...',
        icon: 'carbon:hourglass'
      })

      try {
        var pageText = await new Promise(function (resolve, reject) {
          webviews.callAsync(tabId, 'executeJavaScript', `
            (function() {
              return document.body ? document.body.innerText.substring(0, 5000) : ''
            })()
          `, function (err, text) {
            if (err) reject(err)
            else resolve(text)
          })
        })

        var summary = await aiService.summarize(pageText)

        searchbarPlugins.reset('bangs')
        searchbarPlugins.setTopAnswer('bangs', {
          title: 'Summary',
          descriptionBlock: summary,
          icon: 'carbon:ai-status-complete'
        })
      } catch (e) {
        searchbarPlugins.reset('bangs')
        searchbarPlugins.addResult('bangs', {
          title: 'Error: ' + e.message,
          icon: 'carbon:error'
        })
      }
    }
  })

  bangsPlugin.registerCustomBang({
    phrase: '!ask',
    snippet: 'Ask a question about the current page',
    icon: 'carbon:chat',
    isAction: false,
    showSuggestions: function (text, input, event) {
      searchbarPlugins.reset('bangs')

      searchbarPlugins.addResult('bangs', {
        title: 'Type your question...',
        secondaryText: 'e.g., !ask what is this article about',
        icon: 'carbon:chat'
      })
    },
    fn: async function (text) {
      if (!aiService.isEnabled()) {
        searchbarPlugins.addResult('bangs', {
          title: 'AI features are disabled. Enable in settings.',
          icon: 'carbon:warning'
        })
        return
      }

      if (!text) {
        searchbarPlugins.addResult('bangs', {
          title: 'Please provide a question after !ask',
          icon: 'carbon:warning'
        })
        return
      }

      var tabId = tabs.getSelected()
      if (!tabId || !webviews.hasViewForTab(tabId)) {
        searchbarPlugins.addResult('bangs', {
          title: 'No page loaded to ask about',
          icon: 'carbon:warning'
        })
        return
      }

      searchbarPlugins.addResult('bangs', {
        title: 'Thinking...',
        icon: 'carbon:hourglass'
      })

      try {
        var pageText = await new Promise(function (resolve, reject) {
          webviews.callAsync(tabId, 'executeJavaScript', `
            (function() {
              return document.body ? document.body.innerText.substring(0, 5000) : ''
            })()
          `, function (err, text) {
            if (err) reject(err)
            else resolve(text)
          })
        })

        var answer = await aiService.ask(pageText, text)

        searchbarPlugins.reset('bangs')
        searchbarPlugins.setTopAnswer('bangs', {
          title: text,
          descriptionBlock: answer,
          icon: 'carbon:ai-status-complete'
        })
      } catch (e) {
        searchbarPlugins.reset('bangs')
        searchbarPlugins.addResult('bangs', {
          title: 'Error: ' + e.message,
          icon: 'carbon:error'
        })
      }
    }
  })
}

module.exports = { initialize }
