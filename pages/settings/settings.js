
document.title = l('settingsPreferencesHeading') + ' | FireMin'
var contentTypeBlockingContainer = document.getElementById('content-type-blocking')
var siteThemeCheckbox = document.getElementById('checkbox-site-theme')
var showDividerCheckbox = document.getElementById('checkbox-show-divider')
var userscriptsCheckbox = document.getElementById('checkbox-userscripts')
var userscriptsShowDirectorySection = document.getElementById('userscripts-show-directory')
var separateTitlebarCheckbox = document.getElementById('checkbox-separate-titlebar')
var openTabsInForegroundCheckbox = document.getElementById('checkbox-open-tabs-in-foreground')
var autoPlayCheckbox = document.getElementById('checkbox-enable-autoplay')
var userAgentCheckbox = document.getElementById('checkbox-user-agent')
var userAgentInput = document.getElementById('input-user-agent')



/* content blocking settings */

var trackingLevelContainer = document.getElementById('tracking-level-container')
var trackingLevelOptions = Array.from(trackingLevelContainer.querySelectorAll('input[name=blockingLevel]'))
var blockingExceptionsContainer = document.getElementById('content-blocking-information')
var blockingExceptionsInput = document.getElementById('content-blocking-exceptions')
var blockedRequestCount = document.querySelector('#content-blocking-blocked-requests strong')

settings.listen('filteringBlockedCount', function (value) {
  var count = value || 0
  var valueStr
  if (count > 50000) {
    valueStr = new Intl.NumberFormat(navigator.locale, { notation: 'compact', maximumSignificantDigits: 4 }).format(count)
  } else {
    valueStr = new Intl.NumberFormat().format(count)
  }
  blockedRequestCount.textContent = valueStr
})

function updateBlockingLevelUI(level) {
  var radio = trackingLevelOptions[level]
  radio.checked = true

  if (level === 0) {
    blockingExceptionsContainer.hidden = true
  } else {
    blockingExceptionsContainer.hidden = false
    radio.parentNode.appendChild(blockingExceptionsContainer)
  }

  if (document.querySelector('#tracking-level-container .setting-option.selected')) {
    document.querySelector('#tracking-level-container .setting-option.selected').classList.remove('selected')
  }
  radio.parentNode.classList.add('selected')
}

function changeBlockingLevelSetting(level) {
  settings.get('filtering', function (value) {
    if (!value) {
      value = {}
    }
    value.blockingLevel = level
    settings.set('filtering', value)
    updateBlockingLevelUI(level)
  })
}

function setExceptionInputSize() {
  blockingExceptionsInput.style.height = (blockingExceptionsInput.scrollHeight + 2) + 'px'
}

settings.get('filtering', function (value) {
  // migrate from old settings (<v1.9.0)
  if (value && typeof value.trackers === 'boolean') {
    if (value.trackers === true) {
      value.blockingLevel = 2
    } else if (value.trackers === false) {
      value.blockingLevel = 0
    }
    delete value.trackers
    settings.set('filtering', value)
  }

  if (value && value.blockingLevel !== undefined) {
    updateBlockingLevelUI(value.blockingLevel)
  } else {
    updateBlockingLevelUI(1)
  }

  if (value && value.exceptionDomains && value.exceptionDomains.length > 0) {
    blockingExceptionsInput.value = value.exceptionDomains.join(', ') + ', '
    setExceptionInputSize()
  }
})

trackingLevelOptions.forEach(function (item, idx) {
  item.addEventListener('change', function () {
    changeBlockingLevelSetting(idx)
  })
})

blockingExceptionsInput.addEventListener('input', function () {
  setExceptionInputSize()

  // remove protocols because of https://github.com/minbrowser/min/issues/1428
  var newValue = this.value.split(',').map(i => i.trim().replace('http://', '').replace('https://', '')).filter(i => !!i)

  settings.get('filtering', function (value) {
    if (!value) {
      value = {}
    }
    value.exceptionDomains = newValue
    settings.set('filtering', value)
  })
})

/* content type settings */

var contentTypes = {
  // humanReadableName: contentType
  scripts: 'script',
  images: 'image'
}

// used for showing localized strings
var contentTypeSettingNames = {
  scripts: 'settingsBlockScriptsToggle',
  images: 'settingsBlockImagesToggle'
}

for (var contentType in contentTypes) {
  (function (contentType) {
    settings.get('filtering', function (value) {
      // create the settings section for blocking each content type

      var section = document.createElement('div')
      section.classList.add('setting-section')

      var id = 'checkbox-block-' + contentTypes[contentType]

      var checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.id = id

      if (value && value.contentTypes) {
        checkbox.checked = value.contentTypes.indexOf(contentTypes[contentType]) != -1
      }

      var label = document.createElement('label')
      label.setAttribute('for', id)
      label.textContent = l(contentTypeSettingNames[contentType])

      section.appendChild(checkbox)
      section.appendChild(label)

      contentTypeBlockingContainer.appendChild(section)

      checkbox.addEventListener('change', function (e) {
        settings.get('filtering', function (value) {
          if (!value) {
            value = {}
          }
          if (!value.contentTypes) {
            value.contentTypes = []
          }

          if (e.target.checked) { // add the item to the array
            value.contentTypes.push(contentTypes[contentType])
          } else { // remove the item from the array
            var idx = value.contentTypes.indexOf(contentTypes[contentType])
            value.contentTypes.splice(idx, 1)
          }

          settings.set('filtering', value)
        })
      })
    })
  })(contentType)
}

/* Dark mode setting
 * Values:
 * -1: Never (always light mode)
 *  0: Auto (based on time of day)
 *  1: Always (always dark mode) 
 *  2: System (follow system preference)
 */
var darkModeNever = document.getElementById('dark-mode-never');
var darkModeAlways = document.getElementById('dark-mode-always');
var darkModeSystem = document.getElementById('dark-mode-system');

// Initialize radio buttons based on stored setting
settings.get('darkMode', function (value) {
  // Handle legacy boolean values
  if (value === true) {
    value = 1; // Convert true to "always dark mode"
  } else if (value === false) {
    value = 2; // Convert false to "system preference"
  }

  // Set radio button states based on numeric value
  darkModeNever.checked = (value === -1);
  darkModeAlways.checked = (value === 1);
  darkModeSystem.checked = (value === 2 || value === undefined);


});


darkModeNever.addEventListener('change', function (e) {
  if (this.checked) {
    settings.set('darkMode', -1);
  }
});



darkModeAlways.addEventListener('change', function (e) {
  if (this.checked) {
    settings.set('darkMode', 1);
  }
});

darkModeSystem.addEventListener('change', function (e) {
  if (this.checked) {
    settings.set('darkMode', 2);
  }
});

// Add system theme change listener
if (window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
    if (darkModeSystem.checked) {
    }
  });
}


/* site theme setting */

settings.get('siteTheme', function (value) {
  if (value === true || value === undefined) {
    siteThemeCheckbox.checked = true
  } else {
    siteThemeCheckbox.checked = false
  }
})

siteThemeCheckbox.addEventListener('change', function (e) {
  settings.set('siteTheme', this.checked)
})

/* startup settings */

var startupSettingInput = document.getElementById('startup-options')

settings.get('startupTabOption', function (value = 2) {
  startupSettingInput.value = value
})

startupSettingInput.addEventListener('change', function () {
  settings.set('startupTabOption', parseInt(this.value))
})

/* new window settings */

var newWindowSettingInput = document.getElementById('new-window-options')

settings.get('newWindowOption', function (value = 1) {
  newWindowSettingInput.value = value
})

newWindowSettingInput.addEventListener('change', function () {
  settings.set('newWindowOption', parseInt(this.value))
})

/* userscripts setting */

settings.get('userscriptsEnabled', function (value) {
  if (value === true) {
    userscriptsCheckbox.checked = true
    userscriptsShowDirectorySection.hidden = false
  }
})

userscriptsCheckbox.addEventListener('change', function (e) {
  settings.set('userscriptsEnabled', this.checked)
  userscriptsShowDirectorySection.hidden = !this.checked
})

userscriptsShowDirectorySection.getElementsByTagName('a')[0].addEventListener('click', function () {
  postMessage({ message: 'showUserscriptDirectory' })
})

/* show divider between tabs setting */

settings.get('showDividerBetweenTabs', function (value) {
  if (value === true) {
    showDividerCheckbox.checked = true
  }
})

showDividerCheckbox.addEventListener('change', function (e) {
  settings.set('showDividerBetweenTabs', this.checked)
})

/* language setting*/

var languagePicker = document.getElementById('setting-language-picker')

for (var language in languages) { //from localization.build.js
  var item = document.createElement('option')
  item.textContent = languages[language].name
  item.value = languages[language].identifier
  languagePicker.appendChild(item)
}

languagePicker.value = getCurrentLanguage()

languagePicker.addEventListener('change', function () {
  settings.set('userSelectedLanguage', this.value)
})

/* separate titlebar setting */

settings.get('useSeparateTitlebar', function (value) {
  if (value === true) {
    separateTitlebarCheckbox.checked = true
  }
})

separateTitlebarCheckbox.addEventListener('change', function (e) {
  settings.set('useSeparateTitlebar', this.checked)
})

/* tabs in foreground setting */

settings.get('openTabsInForeground', function (value) {
  if (value === true) {
    openTabsInForegroundCheckbox.checked = true
  }
})

openTabsInForegroundCheckbox.addEventListener('change', function (e) {
  settings.set('openTabsInForeground', this.checked)
})

/* media autoplay setting */

settings.get('enableAutoplay', function (value) {
  autoPlayCheckbox.checked = value
})

autoPlayCheckbox.addEventListener('change', function (e) {
  settings.set('enableAutoplay', this.checked)
})

/* user agent settting */

settings.get('customUserAgent', function (value) {
  if (value) {
    userAgentCheckbox.checked = true
    userAgentInput.style.visibility = 'visible'
    userAgentInput.value = value
  }
})

userAgentCheckbox.addEventListener('change', function (e) {
  if (this.checked) {
    userAgentInput.style.visibility = 'visible'
  } else {
    settings.set('customUserAgent', null)
    userAgentInput.style.visibility = 'hidden'
  }
})

userAgentInput.addEventListener('input', function (e) {
  const value = this.value.slice(0, 200)
  if (value !== this.value) {
    this.value = value
  }
  if (value) {
    settings.set('customUserAgent', value)
  } else {
    settings.set('customUserAgent', null)
  }
})


/* default search engine setting */

var searchEngineDropdown = document.getElementById('default-search-engine')
var searchEngineInput = document.getElementById('custom-search-engine')

searchEngineInput.setAttribute('placeholder', l('customSearchEngineDescription'))

settings.onLoad(function () {
  if (currentSearchEngine.custom) {
    searchEngineInput.hidden = false
    searchEngineInput.value = currentSearchEngine.searchURL
  }

  for (var searchEngine in searchEngines) {
    var item = document.createElement('option')
    item.textContent = searchEngines[searchEngine].name

    if (searchEngines[searchEngine].name == currentSearchEngine.name) {
      item.setAttribute('selected', 'true')
    }

    searchEngineDropdown.appendChild(item)
  }

  // add custom option
  item = document.createElement('option')
  item.textContent = 'custom'
  if (currentSearchEngine.custom) {
    item.setAttribute('selected', 'true')
  }
  searchEngineDropdown.appendChild(item)
})

searchEngineDropdown.addEventListener('change', function (e) {
  if (this.value === 'custom') {
    searchEngineInput.hidden = false
  } else {
    searchEngineInput.hidden = true
    settings.set('searchEngine', { name: this.value })
  }
})

searchEngineInput.addEventListener('input', function (e) {
  settings.set('searchEngine', { url: this.value })
})

/* key map settings */

settings.get('keyMap', function (keyMapSettings) {
  var keyMap = userKeyMap(keyMapSettings)

  var keyMapList = document.getElementById('key-map-list')

  Object.keys(keyMap).forEach(function (action) {
    var li = createKeyMapListItem(action, keyMap)
    keyMapList.appendChild(li)
  })
})

function formatCamelCase(text) {
  var result = text.replace(/([a-z])([A-Z])/g, '$1 $2')
  return result.charAt(0).toUpperCase() + result.slice(1)
}

function createKeyMapListItem(action, keyMap) {
  var li = document.createElement('li')
  var label = document.createElement('label')
  var input = document.createElement('input')
  label.innerText = formatCamelCase(action)
  label.htmlFor = action

  input.type = 'text'
  input.id = input.name = action
  input.value = formatKeyValue(keyMap[action])
  input.addEventListener('input', onKeyMapChange)

  li.appendChild(label)
  li.appendChild(input)

  return li
}

function formatKeyValue(value) {
  // multiple shortcuts should be separated by commas
  if (value instanceof Array) {
    value = value.join(', ')
  }
  // use either command or ctrl depending on the platform
  if (navigator.platform === 'MacIntel') {
    value = value.replace(/\bmod\b/g, 'command')
  } else {
    value = value.replace(/\bmod\b/g, 'ctrl')
    value = value.replace(/\boption\b/g, 'alt')
  }
  if (navigator.platform === 'Win32') {
    value = value.replace(/\bsuper\b/g, 'win')
  }
  return value
}

function parseKeyInput(input) {
  // input may be a single mapping or multiple mappings comma separated.
  var parsed = input.toLowerCase().split(',')
  parsed = parsed.map(function (e) { return e.trim() })
  // Remove empty
  parsed = parsed.filter(Boolean)
  // convert key names back to generic equivalents
  parsed = parsed.map(function (e) {
    if (navigator.platform === 'MacIntel') {
      e = e.replace(/\b(command)|(cmd)\b/g, 'mod')
    } else {
      e = e.replace(/\b(control)|(ctrl)\b/g, 'mod')
      e = e.replace(/\balt\b/g, 'option')
      e = e.replace(/\bwin\b/g, 'super')
    }
    return e
  })
  return parsed.length > 1 ? parsed : parsed[0]
}

function onKeyMapChange(e) {
  var action = this.name
  var newValue = this.value

  settings.get('keyMap', function (keyMapSettings) {
    if (!keyMapSettings) {
      keyMapSettings = {}
    }

    keyMapSettings[action] = parseKeyInput(newValue)
    settings.set('keyMap', keyMapSettings)
  })
}

/* Password auto-fill settings  */

var passwordManagersDropdown = document.getElementById('selected-password-manager')
for (var manager in passwordManagers) {
  var item = document.createElement('option')
  item.textContent = passwordManagers[manager].name
  passwordManagersDropdown.appendChild(item)
}

// Performance settings (inlined since settings page loads via script tags, not browserify)
function initializePerformanceDefaults () {
  settings.get('enableHardwareAcceleration', function (value) {
    if (value === undefined) settings.set('enableHardwareAcceleration', true)
  })
  settings.get('limitTabCaching', function (value) {
    if (value === undefined) settings.set('limitTabCaching', false)
  })
  settings.get('maxCachedTabs', function (value) {
    if (value === undefined) settings.set('maxCachedTabs', 5)
  })
  settings.get('preloadNextPage', function (value) {
    if (value === undefined) settings.set('preloadNextPage', true)
  })
}

initializePerformanceDefaults()

// Setup performance settings handlers
const hardwareAccel = document.getElementById('enable-hardware-acceleration')
const limitTabCache = document.getElementById('limit-tab-caching')
const maxCachedTabs = document.getElementById('max-cached-tabs')
const preloadNextPage = document.getElementById('preload-next-page')

settings.get('enableHardwareAcceleration', function (value) {
  hardwareAccel.checked = !!value
})
settings.get('limitTabCaching', function (value) {
  limitTabCache.checked = !!value
})
settings.get('maxCachedTabs', function (value) {
  maxCachedTabs.value = value || 5
})
settings.get('preloadNextPage', function (value) {
  preloadNextPage.checked = value !== false
})

hardwareAccel.addEventListener('change', function (e) {
  settings.set('enableHardwareAcceleration', e.target.checked)
})

limitTabCache.addEventListener('change', function (e) {
  settings.set('limitTabCaching', e.target.checked)
})

maxCachedTabs.addEventListener('change', function (e) {
  settings.set('maxCachedTabs', parseInt(e.target.value))
})

preloadNextPage.addEventListener('change', function (e) {
  settings.set('preloadNextPage', e.target.checked)
})

// Tab suspension settings
function initializeTabSuspensionDefaults () {
  settings.get('autoSuspendTabs', function (value) {
    if (value === undefined) settings.set('autoSuspendTabs', true)
  })
  settings.get('autoSuspendTimeout', function (value) {
    if (value === undefined) settings.set('autoSuspendTimeout', 10)
  })
  settings.get('autoSuspendOnMemoryPressure', function (value) {
    if (value === undefined) settings.set('autoSuspendOnMemoryPressure', true)
  })
  settings.get('memoryThresholdMB', function (value) {
    if (value === undefined) settings.set('memoryThresholdMB', 2048)
  })
}

initializeTabSuspensionDefaults()

const autoSuspendCheckbox = document.getElementById('auto-suspend-tabs')
const inactivityTimeoutSelect = document.getElementById('inactivity-timeout')
const autoSuspendOnMemoryPressureCheckbox = document.getElementById('auto-suspend-on-memory-pressure')
const memoryThresholdMBInput = document.getElementById('memory-threshold-mb')

settings.get('autoSuspendTabs', function (value) {
  autoSuspendCheckbox.checked = value !== false
})
settings.get('autoSuspendTimeout', function (value) {
  inactivityTimeoutSelect.value = value || 10
})
settings.get('autoSuspendOnMemoryPressure', function (value) {
  autoSuspendOnMemoryPressureCheckbox.checked = value !== false
})
settings.get('memoryThresholdMB', function (value) {
  memoryThresholdMBInput.value = value || 2048
})

autoSuspendCheckbox.addEventListener('change', function (e) {
  settings.set('autoSuspendTabs', e.target.checked)
})

inactivityTimeoutSelect.addEventListener('change', function (e) {
  settings.set('autoSuspendTimeout', parseInt(e.target.value))
})

autoSuspendOnMemoryPressureCheckbox.addEventListener('change', function (e) {
  settings.set('autoSuspendOnMemoryPressure', e.target.checked)
})

memoryThresholdMBInput.addEventListener('change', function (e) {
  settings.set('memoryThresholdMB', parseInt(e.target.value))
})

// AI Settings
function initializeAIDefaults () {
  settings.get('aiEnabled', function (value) {
    if (value === undefined) settings.set('aiEnabled', false)
  })
  settings.get('aiBackend', function (value) {
    if (value === undefined) settings.set('aiBackend', 'hybrid')
  })
  settings.get('aiCloudProvider', function (value) {
    if (value === undefined) settings.set('aiCloudProvider', 'groq')
  })
  settings.get('aiAutoTag', function (value) {
    if (value === undefined) settings.set('aiAutoTag', false)
  })
}

initializeAIDefaults()

var aiProviders = {
  groq: {
    name: 'Groq',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen/qwen3.6-27b'],
    defaultModel: 'llama-3.3-70b-versatile',
    signupUrl: 'https://console.groq.com',
    freeQuota: '30 RPM, 14.4K requests/day'
  },
  gemini: {
    name: 'Google Gemini',
    models: ['gemini-1.5-flash', 'gemini-1.5-pro'],
    defaultModel: 'gemini-1.5-flash',
    signupUrl: 'https://aistudio.google.com',
    freeQuota: '15 RPM, 1M tokens/day'
  },
  mistral: {
    name: 'Mistral AI',
    models: ['mistral-small-latest', 'mistral-7b-instruct', 'open-mistral-7b'],
    defaultModel: 'mistral-small-latest',
    signupUrl: 'https://console.mistral.ai',
    freeQuota: 'Free tier available'
  },
  huggingface: {
    name: 'Hugging Face',
    models: ['openai/gpt-oss-120b', 'deepseek-ai/DeepSeek-R1', 'meta-llama/Llama-3.3-70B-Instruct'],
    defaultModel: 'openai/gpt-oss-120b',
    signupUrl: 'https://huggingface.co/settings/tokens',
    freeQuota: 'Free tier with many models'
  }
}

var aiEnabledCheckbox = document.getElementById('ai-enabled')
var aiBackendSelect = document.getElementById('ai-backend')
var aiCloudProviderSelect = document.getElementById('ai-cloud-provider')
var aiModelSelect = document.getElementById('ai-model')
var aiApiKeyInput = document.getElementById('ai-api-key')
var aiSignupLink = document.getElementById('ai-signup-link')
var cloudProviderSection = document.getElementById('cloud-provider-section')
var aiModelSection = document.getElementById('ai-model-section')
var aiApiKeySection = document.getElementById('ai-api-key-section')
var aiAutoTagCheckbox = document.getElementById('ai-auto-tag')

function updateAIUI () {
  var backend = aiBackendSelect.value
  var provider = aiCloudProviderSelect.value
  var providerInfo = aiProviders[provider]

  cloudProviderSection.hidden = backend === 'local'
  aiModelSection.hidden = backend === 'local'
  aiApiKeySection.hidden = backend === 'local'

  // populate model dropdown
  aiModelSelect.innerHTML = ''
  providerInfo.models.forEach(function (model) {
    var option = document.createElement('option')
    option.value = model
    option.textContent = model
    aiModelSelect.appendChild(option)
  })

  settings.get('aiModel', function (value) {
    if (value && providerInfo.models.indexOf(value) !== -1) {
      aiModelSelect.value = value
    } else {
      aiModelSelect.value = providerInfo.defaultModel
    }
  })

  // update signup link
  aiSignupLink.innerHTML = 'Get free API key at <a href="' + providerInfo.signupUrl + '" target="_blank">' + providerInfo.signupUrl + '</a> (' + providerInfo.freeQuota + ')'
}

settings.get('aiEnabled', function (value) {
  aiEnabledCheckbox.checked = value === true
})
settings.get('aiBackend', function (value) {
  aiBackendSelect.value = value || 'hybrid'
  updateAIUI()
})
settings.get('aiCloudProvider', function (value) {
  aiCloudProviderSelect.value = value || 'groq'
  updateAIUI()
})
settings.get('aiApiKey', function (value) {
  aiApiKeyInput.value = value || ''
})
settings.get('aiAutoTag', function (value) {
  aiAutoTagCheckbox.checked = value === true
})

aiEnabledCheckbox.addEventListener('change', function (e) {
  settings.set('aiEnabled', e.target.checked)
})

aiBackendSelect.addEventListener('change', function (e) {
  settings.set('aiBackend', e.target.value)
  updateAIUI()
})

aiCloudProviderSelect.addEventListener('change', function (e) {
  settings.set('aiCloudProvider', e.target.value)
  updateAIUI()
})

aiModelSelect.addEventListener('change', function (e) {
  settings.set('aiModel', e.target.value)
})

aiApiKeyInput.addEventListener('change', function (e) {
  settings.set('aiApiKey', e.target.value)
})

aiAutoTagCheckbox.addEventListener('change', function (e) {
  settings.set('aiAutoTag', e.target.checked)
})

settings.listen('passwordManager', function (value) {
  passwordManagersDropdown.value = currentPasswordManager.name
})

passwordManagersDropdown.addEventListener('change', function (e) {
  if (this.value === 'none') {
    settings.set('passwordManager', { name: 'none' })
  } else {
    settings.set('passwordManager', { name: this.value })
  }
})

var keychainViewLink = document.getElementById('keychain-view-link')

keychainViewLink.addEventListener('click', function () {
  postMessage({ message: 'showCredentialList' })
})

settings.listen('passwordManager', function (value) {
  keychainViewLink.hidden = !(currentPasswordManager.name === 'Built-in password manager')
})

/* proxy settings */

const proxyTypeInput = document.getElementById('selected-proxy-type')
const proxyInputs = Array.from(document.querySelectorAll('#proxy-settings-container input'))

const toggleProxyOptions = proxyType => {
  document.getElementById('manual-proxy-section').hidden = proxyType != 1
  document.getElementById('pac-option').hidden = proxyType != 2
}

const setProxy = (key, value) => {
  settings.get('proxy', (proxy = {}) => {
    proxy[key] = value
    settings.set('proxy', proxy)
  })
}

settings.get('proxy', (proxy = {}) => {
  toggleProxyOptions(proxy.type)

  proxyTypeInput.options.selectedIndex = proxy.type || 0
  proxyInputs.forEach(item => item.value = proxy[item.name] || '')
})

proxyTypeInput.addEventListener('change', e => {
  const proxyType = e.target.options.selectedIndex
  setProxy('type', proxyType)
  toggleProxyOptions(proxyType)
})

proxyInputs.forEach(item => item.addEventListener('change', e => setProxy(e.target.name, e.target.value)))

settings.get('customBangs', (value) => {
  const bangslist = document.getElementById('custom-bangs')

  if (value) {
    value.forEach(function (bang) {
      bangslist.appendChild(createBang(bang.phrase, bang.snippet, bang.redirect))
    })
  }
})

document.getElementById('add-custom-bang').addEventListener('click', function () {
  const bangslist = document.getElementById('custom-bangs')
  const newListItem = createBang()
  bangslist.appendChild(newListItem)
  document.body.scrollBy(0, Math.round(newListItem.getBoundingClientRect().height))
})

function createBang(bang, snippet, redirect) {
  const li = document.createElement('li')
  li.className = 'custom-bang-item'

  const bangInput = document.createElement('input')
  bangInput.className = 'form-control '
  bangInput.type = 'text'
  bangInput.placeholder = l('settingsCustomBangsPhrase')
  bangInput.value = bang ?? ''

  const snippetInput = document.createElement('input')
  snippetInput.className = 'form-control '
  snippetInput.type = 'text'
  snippetInput.placeholder = l('settingsCustomBangsSnippet')
  snippetInput.value = snippet ?? ''

  const redirectInput = document.createElement('input')
  redirectInput.className = 'form-control'
  redirectInput.type = 'text'
  redirectInput.placeholder = l('settingsCustomBangsRedirect')
  redirectInput.value = redirect ?? ''

  const xButton = document.createElement('button')
  xButton.className = 'btn btn-danger btn-sm'
  xButton.innerHTML = '<i class="i carbon:close"></i> Remove'

  const current = { phrase: bang ?? '', snippet: snippet ?? '', redirect: redirect ?? '' }

  function update(key, input) {
    settings.get('customBangs', function (d) {
      let bangs = d || []
      // Remove the current bang from the list
      bangs = bangs.filter(b => b.phrase !== current.phrase)
      // Add the updated bang
      bangs.push({
        phrase: bangInput.value,
        snippet: snippetInput.value,
        redirect: redirectInput.value
      })
      settings.set('customBangs', bangs)
      current[key] = input.value
    })
  }

  // Event listeners
  bangInput.addEventListener('change', function () {
    if (this.value.startsWith('!')) {
      this.value = this.value.slice(1)
    }
    update('phrase', this)
  })

  snippetInput.addEventListener('change', function () {
    update('snippet', this)
  })

  redirectInput.addEventListener('change', function () {
    update('redirect', this)
  })

  xButton.addEventListener('click', function () {
    settings.get('customBangs', function (d) {
      const bangs = (d || []).filter(b => b.phrase !== bangInput.value)
      settings.set('customBangs', bangs)
      li.remove()
    })
  })

  // Create labels
  const bangLabel = document.createElement('label')
  bangLabel.textContent = 'Bang Trigger (e.g., w for !w)'
  bangLabel.className = 'form-label'

  const snippetLabel = document.createElement('label')
  snippetLabel.textContent = 'Snippet (optional)'
  snippetLabel.className = 'form-label'

  const redirectLabel = document.createElement('label')
  redirectLabel.textContent = 'Redirect URL (use %s for search term)'
  redirectLabel.className = 'form-label'

  // Append elements
  li.appendChild(bangLabel)
  li.appendChild(bangInput)
  li.appendChild(snippetLabel)
  li.appendChild(snippetInput)
  li.appendChild(redirectLabel)
  li.appendChild(redirectInput)
  li.appendChild(xButton)

  return li
}


// Initialize custom bangs
settings.get('customBangs', (value) => {
  const bangslist = document.getElementById('custom-bangs')

  if (value && Array.isArray(value)) {
    value.forEach(function (bang) {
      bangslist.appendChild(createBang(bang.phrase, bang.snippet, bang.redirect))
    })
  }
})

// AI settings
function initializeAIDefaults () {
  settings.get('aiEnabled', function (value) {
    if (value === undefined) settings.set('aiEnabled', false)
  })
  settings.get('aiBackend', function (value) {
    if (value === undefined) settings.set('aiBackend', 'hybrid')
  })
  settings.get('aiCloudProvider', function (value) {
    if (value === undefined) settings.set('aiCloudProvider', 'groq')
  })
  settings.get('aiApiKey', function (value) {
    if (value === undefined) settings.set('aiApiKey', '')
  })
  settings.get('aiModel', function (value) {
    if (value === undefined) settings.set('aiModel', 'llama-3.3-70b-versatile')
  })
  settings.get('aiMaxTokens', function (value) {
    if (value === undefined) settings.set('aiMaxTokens', 4000)
  })
  settings.get('aiAutoTag', function (value) {
    if (value === undefined) settings.set('aiAutoTag', false)
  })
}

initializeAIDefaults()

const aiEnabledCheckbox = document.getElementById('ai-enabled')
const aiBackendSelect = document.getElementById('ai-backend')
const aiCloudProviderSelect = document.getElementById('ai-cloud-provider')
const aiApiKeyInput = document.getElementById('ai-api-key')
const aiModelSelect = document.getElementById('ai-model')
const aiMaxTokensInput = document.getElementById('ai-max-tokens')
const aiAutoTagCheckbox = document.getElementById('ai-auto-tag')
const aiProviderInfo = document.getElementById('ai-provider-info')

const providerUrls = {
  groq: 'Get a free key at <a href="https://console.groq.com" target="_blank">console.groq.com</a>',
  gemini: 'Get a free key at <a href="https://aistudio.google.com" target="_blank">aistudio.google.com</a>',
  mistral: 'Get a free key at <a href="https://console.mistral.ai" target="_blank">console.mistral.ai</a>',
  huggingface: 'Get a free token at <a href="https://huggingface.co/settings/tokens" target="_blank">huggingface.co/settings/tokens</a>'
}

const providerModels = {
  groq: [
    { value: 'llama-3.3-70b-versatile', text: 'Llama 3.3 70B (Recommended)' },
    { value: 'llama-3.1-8b-instant', text: 'Llama 3.1 8B (Faster)' },
    { value: 'qwen/qwen3.6-27b', text: 'Qwen 3.6 27B' }
  ],
  gemini: [
    { value: 'gemini-1.5-flash', text: 'Gemini 1.5 Flash (Recommended)' },
    { value: 'gemini-1.5-pro', text: 'Gemini 1.5 Pro' }
  ],
  mistral: [
    { value: 'mistral-small-latest', text: 'Mistral Small (Recommended)' },
    { value: 'mistral-7b-instruct', text: 'Mistral 7B' },
    { value: 'open-mistral-7b', text: 'Open Mistral 7B' }
  ],
  huggingface: [
    { value: 'openai/gpt-oss-120b', text: 'GPT-OSS 120B (Recommended)' },
    { value: 'deepseek-ai/DeepSeek-R1', text: 'DeepSeek R1' },
    { value: 'meta-llama/Llama-3.3-70B-Instruct', text: 'Llama 3.3 70B' }
  ]
}

function updateProviderUI (provider) {
  aiProviderInfo.innerHTML = providerUrls[provider] || ''

  // Update model dropdown
  aiModelSelect.innerHTML = ''
  var models = providerModels[provider] || []
  models.forEach(function (model) {
    var option = document.createElement('option')
    option.value = model.value
    option.textContent = model.text
    aiModelSelect.appendChild(option)
  })
}

settings.get('aiEnabled', function (value) {
  aiEnabledCheckbox.checked = value !== false
})
settings.get('aiBackend', function (value) {
  aiBackendSelect.value = value || 'hybrid'
})
settings.get('aiCloudProvider', function (value) {
  aiCloudProviderSelect.value = value || 'groq'
  updateProviderUI(value || 'groq')
})
settings.get('aiApiKey', function (value) {
  aiApiKeyInput.value = value || ''
})
settings.get('aiModel', function (value) {
  if (value) aiModelSelect.value = value
})
settings.get('aiMaxTokens', function (value) {
  aiMaxTokensInput.value = value || 4000
})
settings.get('aiAutoTag', function (value) {
  aiAutoTagCheckbox.checked = value !== false
})

aiEnabledCheckbox.addEventListener('change', function (e) {
  settings.set('aiEnabled', e.target.checked)
})

aiBackendSelect.addEventListener('change', function (e) {
  settings.set('aiBackend', e.target.value)
})

aiCloudProviderSelect.addEventListener('change', function (e) {
  settings.set('aiCloudProvider', e.target.value)
  updateProviderUI(e.target.value)
})

aiApiKeyInput.addEventListener('input', function (e) {
  settings.set('aiApiKey', e.target.value)
})

aiModelSelect.addEventListener('change', function (e) {
  settings.set('aiModel', e.target.value)
})

aiMaxTokensInput.addEventListener('change', function (e) {
  settings.set('aiMaxTokens', parseInt(e.target.value))
})

aiAutoTagCheckbox.addEventListener('change', function (e) {
  settings.set('aiAutoTag', e.target.checked)
})

/* Settings search with fuzzy matching */

var Fuse = window.Fuse

var settingsSearchInput = document.getElementById('settings-search-input')
var settingsContainer = document.querySelector('.settings-container')

function buildSettingsIndex () {
  var sections = settingsContainer.querySelectorAll('h3')
  var items = []

  sections.forEach(function (h3) {
    var sectionName = h3.textContent.trim()
    var nextEl = h3.nextElementSibling
    var sectionText = sectionName

    while (nextEl && nextEl.tagName !== 'H3') {
      sectionText += ' ' + (nextEl.textContent || '')
      nextEl = nextEl.nextElementSibling
    }

    items.push({
      element: h3,
      section: sectionName,
      text: sectionText.toLowerCase()
    })
  })

  return items
}

var settingsIndex = []
var fuseInstance = null

function initSettingsSearch () {
  settingsIndex = buildSettingsIndex()
  fuseInstance = new Fuse(settingsIndex, {
    keys: ['section', 'text'],
    threshold: 0.4,
    includeMatches: true
  })
}

function filterSettings (query) {
  if (!fuseInstance) return

  if (!query) {
    settingsContainer.querySelectorAll('h3').forEach(function (h3) {
      h3.removeAttribute('data-hidden')
      var nextEl = h3.nextElementSibling
      while (nextEl && nextEl.tagName !== 'H3') {
        nextEl.removeAttribute('data-hidden')
        nextEl = nextEl.nextElementSibling
      }
    })
    return
  }

  var results = fuseInstance.search(query)
  var matchedSections = new Set(results.map(function (r) { return r.item.section }))

  settingsContainer.querySelectorAll('h3').forEach(function (h3) {
    var sectionName = h3.textContent.trim()
    var isMatch = matchedSections.has(sectionName)
    h3.setAttribute('data-hidden', isMatch ? 'false' : 'true')

    var nextEl = h3.nextElementSibling
    while (nextEl && nextEl.tagName !== 'H3') {
      nextEl.setAttribute('data-hidden', isMatch ? 'false' : 'true')
      nextEl = nextEl.nextElementSibling
    }
  })
}

settingsSearchInput.addEventListener('input', function () {
  filterSettings(this.value.trim())
})

settingsSearchInput.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    this.value = ''
    filterSettings('')
    this.blur()
  }
})

setTimeout(initSettingsSearch, 100)

