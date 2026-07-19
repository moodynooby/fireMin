var aiService = require('ai/aiService.js')
var browserUI = require('browserUI.js')
var webviews = require('webviews.js')
var places = require('places/places.js')
var tabSuspender = require('tabState/tabSuspender.js')
var readerView = require('readerView.js')
var contentBlockingToggle = require('navbar/contentBlockingToggle.js')
var settings = require('util/settings/settings.js')
var toast = require('util/toast.js')
var bangsPlugin = require('searchbar/bangsPlugin.js')
var searchbarPlugins = require('searchbar/searchbarPlugins.js')
var keybindings = require('keybindings.js')
var tabEditor = require('navbar/tabEditor.js')

const aiActionAgent = {
  actionHistory: [],
  maxActionsPerMinute: 5,
  lastActionTime: 0,

  actions: {
    navigate: async function (params) {
      var url = params.url
      if (!url) return { success: false, error: 'No URL provided' }
      if (!url.startsWith('http://') && !url.startsWith('https://') && !url.startsWith('min://')) {
        url = 'https://' + url
      }
      webviews.update(tabs.getSelected(), url)
      return { success: true, message: 'Navigated to ' + url }
    },

    closeTab: async function (params) {
      var tabId = params.tabIndex !== undefined
        ? tabs.getAtIndex(params.tabIndex) && tabs.getAtIndex(params.tabIndex).id
        : tabs.getSelected()
      if (!tabId) return { success: false, error: 'No tab to close' }
      browserUI.closeTab(tabId)
      return { success: true, message: 'Tab closed' }
    },

    switchTab: async function (params) {
      var tab = tabs.getAtIndex(params.tabIndex || 0)
      if (!tab) return { success: false, error: 'Tab not found' }
      browserUI.switchToTab(tab.id)
      return { success: true, message: 'Switched to tab ' + ((params.tabIndex || 0) + 1) }
    },

    addTab: async function (params) {
      var newTab = tabs.add({ url: params.url, private: params.private })
      browserUI.addTab(newTab, { enterEditMode: !params.url })
      return { success: true, message: 'New tab opened' }
    },

    reload: async function () {
      webviews.callAsync(tabs.getSelected(), 'reload')
      return { success: true, message: 'Page reloaded' }
    },

    goBack: async function () {
      webviews.callAsync(tabs.getSelected(), 'goBack')
      return { success: true, message: 'Went back' }
    },

    goForward: async function () {
      webviews.callAsync(tabs.getSelected(), 'goForward')
      return { success: true, message: 'Went forward' }
    },

    search: async function (params) {
      if (!params.query) return { success: false, error: 'No search query' }
      var searchEngine = settings.get('searchEngine') || 'duckduckgo'
      var url = 'https://' + searchEngine + '.com/?q=' + encodeURIComponent(params.query)
      webviews.update(tabs.getSelected(), url)
      return { success: true, message: 'Searching for: ' + params.query }
    },

    bookmark: async function (params) {
      var url = tabs.get(tabs.getSelected()).url
      if (!url) return { success: false, error: 'No page to bookmark' }
      places.updateItem(url, {
        isBookmarked: true,
        tags: params.tags || []
      })
      return { success: true, message: 'Page bookmarked' }
    },

    suspend: async function (params) {
      var tabId = params.tabIndex !== undefined
        ? tabs.getAtIndex(params.tabIndex) && tabs.getAtIndex(params.tabIndex).id
        : tabs.getSelected()
      if (!tabId) return { success: false, error: 'No tab to suspend' }
      tabSuspender.suspend(tabId)
      return { success: true, message: 'Tab suspended to save memory' }
    },

    summarize: async function () {
      var tabId = tabs.getSelected()
      if (!tabId || !webviews.hasViewForTab(tabId)) {
        return { success: false, error: 'No page loaded' }
      }
      try {
        var pageText = await new Promise(function (resolve, reject) {
          webviews.callAsync(tabId, 'executeJavaScript',
            '(function(){ return document.body ? document.body.innerText.substring(0,5000) : "" })()',
            function (err, text) { err ? reject(err) : resolve(text) }
          )
        })
        var summary = await aiService.summarize(pageText)
        toast.show(summary, { duration: 8000 })
        return { success: true, message: summary }
      } catch (e) {
        return { success: false, error: 'Failed to summarize: ' + e.message }
      }
    },

    ask: async function (params) {
      if (!params.question) return { success: false, error: 'No question provided' }
      var tabId = tabs.getSelected()
      if (!tabId || !webviews.hasViewForTab(tabId)) {
        return { success: false, error: 'No page loaded' }
      }
      try {
        var pageText = await new Promise(function (resolve, reject) {
          webviews.callAsync(tabId, 'executeJavaScript',
            '(function(){ return document.body ? document.body.innerText.substring(0,5000) : "" })()',
            function (err, text) { err ? reject(err) : resolve(text) }
          )
        })
        var answer = await aiService.ask(pageText, params.question)
        toast.show(answer, { duration: 8000 })
        return { success: true, message: answer }
      } catch (e) {
        return { success: false, error: 'Failed to answer: ' + e.message }
      }
    },

    setSetting: async function (params) {
      if (!params.setting) return { success: false, error: 'No setting specified' }
      settings.set(params.setting, params.value)
      return { success: true, message: 'Setting updated: ' + params.setting }
    },

    findInPage: async function (params) {
      if (!params.text) return { success: false, error: 'No text to find' }
      tabEditor.show(tabs.getSelected(), params.text)
      return { success: true, message: 'Finding: ' + params.text }
    },

    toggleReader: async function () {
      var tabId = tabs.getSelected()
      if (readerView.isReader(tabId)) {
        readerView.exit(tabId)
        return { success: true, message: 'Exited reader mode' }
      } else {
        readerView.enter(tabId)
        return { success: true, message: 'Entered reader mode' }
      }
    },

    clearHistory: async function () {
      places.deleteAllHistory()
      return { success: true, message: 'History cleared' }
    },

    closeAllTabs: async function () {
      var tset = tabs.get()
      for (var i = 0; i < tset.length; i++) {
        browserUI.destroyTab(tset[i].id)
      }
      browserUI.addTab()
      return { success: true, message: 'All tabs closed' }
    },

    switchTask: async function (params) {
      var taskList = tasks.filter(function (t) { return !t.collapsed })
      var task = params.taskIndex !== undefined ? taskList[params.taskIndex] : tasks.getSelected()
      if (!task) return { success: false, error: 'Task not found' }
      browserUI.switchToTask(task.id)
      return { success: true, message: 'Switched to task' }
    },

    addTask: async function (params) {
      var newTask = tasks.add({ name: params.name })
      browserUI.switchToTask(newTask.id)
      return { success: true, message: 'New task created' }
    },

    closeTask: async function (params) {
      var taskList = tasks.filter(function (t) { return !t.collapsed })
      var task = params.taskIndex !== undefined ? taskList[params.taskIndex] : tasks.getSelected()
      if (!task) return { success: false, error: 'Task not found' }
      browserUI.closeTask(task.id)
      return { success: true, message: 'Task closed' }
    }
  },

  destructiveActions: ['clearHistory', 'closeAllTabs', 'closeTask'],

  parseCommand: async function (command) {
    if (!aiService.isEnabled()) {
      return { action: 'error', error: 'AI features are disabled. Enable in settings.' }
    }

    var prompt = 'You are a browser action parser. Convert this command into JSON.\n\nCommand: "' + command + '"\n\nAvailable actions and their params:\n- navigate: {url} - Go to URL\n- closeTab: {tabIndex?} - Close tab (0-based, default: current)\n- switchTab: {tabIndex} - Switch to tab\n- addTab: {url?, private?} - New tab\n- reload: {} - Reload page\n- goBack: {} - Go back\n- goForward: {} - Go forward\n- search: {query} - Web search\n- bookmark: {tags?[]} - Bookmark page\n- suspend: {tabIndex?} - Suspend tab for memory\n- summarize: {} - Summarize page\n- ask: {question} - Ask about page\n- setSetting: {setting, value} - Change setting\n- findInPage: {text} - Find on page\n- toggleReader: {} - Toggle reader mode\n- clearHistory: {} - Clear history (DESTRUCTIVE)\n- closeAllTabs: {} - Close all tabs (DESTRUCTIVE)\n- switchTask: {taskIndex?} - Switch task\n- addTask: {name?} - New task\n- closeTask: {taskIndex?} - Close task (DESTRUCTIVE)\n\nReturn ONLY valid JSON: {"action":"name","params":{...}}\n\nExamples:\n"open youtube.com" -> {"action":"navigate","params":{"url":"youtube.com"}}\n"close this tab" -> {"action":"closeTab","params":{}}\n"search for cats" -> {"action":"search","params":{"query":"cats"}}\n"what is this page about" -> {"action":"ask","params":{"question":"what is this page about"}}\n"enable dark mode" -> {"action":"setSetting","params":{"setting":"darkMode","value":"always"}}'

    try {
      var result = await aiService.ask('', prompt)
      var jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
      return { action: 'error', error: 'Could not understand command' }
    } catch (e) {
      return { action: 'error', error: 'Failed to parse command: ' + e.message }
    }
  },

  execute: async function (command) {
    var now = Date.now()
    if (now - aiActionAgent.lastActionTime < 12000) {
      return { success: false, error: 'Please wait before sending another command' }
    }
    aiActionAgent.lastActionTime = now

    var parsed = await aiActionAgent.parseCommand(command)

    if (parsed.action === 'error') {
      return { success: false, error: parsed.error }
    }

    if (!aiActionAgent.actions[parsed.action]) {
      return { success: false, error: 'Unknown action: ' + parsed.action }
    }

    if (aiActionAgent.destructiveActions.includes(parsed.action)) {
      var confirmed = confirm('This action cannot be undone. Continue?')
      if (!confirmed) {
        return { success: false, error: 'Action cancelled' }
      }
    }

    try {
      var result = await aiActionAgent.actions[parsed.action](parsed.params || {})
      aiActionAgent.actionHistory.push({ command: command, action: parsed.action, time: now })
      return result
    } catch (e) {
      return { success: false, error: 'Action failed: ' + e.message }
    }
  },

  initialize: function () {
    keybindings.defineShortcut('aiAction', function () {
      tabEditor.show(tabs.getSelected(), '!do ')
    })

    bangsPlugin.registerCustomBang({
      phrase: '!do',
      snippet: 'Tell AI to perform a browser action',
      icon: 'carbon:ai-status-complete',
      isAction: false,
      showSuggestions: function (text, input, event) {
        searchbarPlugins.reset('bangs')

        var examples = [
          'open youtube.com',
          'close this tab',
          'search for cats',
          'summarize this page',
          'what is this article about',
          'enable reader mode',
          'bookmark this page',
          'suspend inactive tabs',
          'switch to task 2',
          'clear my history'
        ]

        var filtered = text
          ? examples.filter(function (e) { return e.includes(text.toLowerCase()) })
          : examples.slice(0, 5)

        filtered.forEach(function (example, idx) {
          searchbarPlugins.addResult('bangs', {
            title: example,
            icon: 'carbon:ai-status-complete',
            fakeFocus: text && idx === 0,
            click: function () {
              tabEditor.hide()
              aiActionAgent.execute(example).then(function (result) {
                if (result.success) {
                  toast.show(result.message, { type: 'success' })
                } else {
                  toast.show(result.error, { type: 'error' })
                }
              })
            }
          })
        })
      },
      fn: function (text) {
        if (!text) return

        aiActionAgent.execute(text).then(function (result) {
          if (result.success) {
            toast.show(result.message, { type: 'success', duration: 5000 })
          } else {
            toast.show(result.error, { type: 'error', duration: 5000 })
          }
        })
      }
    })
  }
}

module.exports = aiActionAgent
