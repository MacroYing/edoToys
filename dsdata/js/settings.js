/* settings.js — persisted user preferences + DOM application.
 *
 *   DS.settings.init()                 load + apply (called once by app.js)
 *   DS.settings.get()                  full settings object (live)
 *   DS.settings.get('chat.fontSize')   single value
 *   DS.settings.set('chat.fontSize', 16)     persist + apply + notify
 *   DS.settings.patch({ chat: { lineHeight: 1.8 } })
 *   DS.settings.replace(obj)           used when importing a settings file
 *   DS.settings.reset()
 *   DS.settings.onChange(fn)           fn({ settings, changed: ['chat.fontSize'] })
 *   DS.settings.DEFAULTS
 */
;(function () {
  'use strict'
  var DS = (window.DS = window.DS || {})
  var STORAGE_KEY = 'dsdata.settings.v1'

  var DEFAULTS = {
    language: 'auto',
    theme: 'auto',
    density: 'comfortable',
    fontScale: 1,
    motion: 'auto',
    chat: {
      viewMode: 'bubble',
      fontSize: 15,
      lineHeight: 1.7,
      timeFormat: 'relative',
      showAvatars: true,
      showThinking: 'auto',
      showTools: 'collapsed',
      showSearchResults: 'collapsed',
      showFiles: 'inline',
      showTokens: true,
      showBranchPager: true,
      markdown: true,
      codeWrap: 'wrap',
      showMessageActions: true,
      expandLongText: 4000
    },
    stats: {
      defaultRange: 'all',
      metric: 'tokens',
      granularity: 'day',
      topN: 10,
      showHeatmap: true,
      showTables: true,
      chartStyle: 'bar',
      percentMode: 'tokens'
    },
    data: {
      autoSaveCache: true,
      cacheAttachments: true,
      cacheLimitMB: 512
    }
  }

  var settings = null
  var listeners = []
  var media = null

  function isObject(v) {
    return v != null && typeof v === 'object' && !Array.isArray(v)
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v))
  }

  function merge(base, extra) {
    var out = clone(base)
    if (!isObject(extra)) return out
    Object.keys(extra).forEach(function (key) {
      var val = extra[key]
      if (isObject(val) && isObject(out[key])) out[key] = merge(out[key], val)
      else if (val !== undefined) out[key] = clone(val)
    })
    return out
  }

  function getPath(obj, path) {
    var parts = String(path).split('.')
    var cur = obj
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return undefined
      cur = cur[parts[i]]
    }
    return cur
  }

  function setPath(obj, path, value) {
    var parts = String(path).split('.')
    var cur = obj
    for (var i = 0; i < parts.length - 1; i++) {
      if (!isObject(cur[parts[i]])) cur[parts[i]] = {}
      cur = cur[parts[i]]
    }
    cur[parts[parts.length - 1]] = value
  }

  function readStored() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY)
      return raw ? JSON.parse(raw) : null
    } catch (e) {
      return null
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch (e) {
      console.warn('settings could not be persisted', e)
    }
  }

  function notify(changed) {
    listeners.forEach(function (fn) {
      try {
        fn({ settings: settings, changed: changed || [] })
      } catch (e) {
        console.error(e)
      }
    })
  }

  function resolveTheme() {
    if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme
    if (media && media.matches) return 'dark'
    return 'light'
  }

  /** Push settings into the document (theme attrs, density, motion, font scale, language). */
  function applyDocument() {
    var root = document.documentElement
    root.setAttribute('data-theme', resolveTheme())
    root.setAttribute('data-density', settings.density === 'compact' ? 'compact' : 'comfortable')
    var reduce = settings.motion === 'off' || (settings.motion === 'auto' && media && media.matches && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    root.setAttribute('data-motion', reduce ? 'off' : 'on')
    var scale = Number(settings.fontScale) || 1
    root.style.setProperty('--ds-font-scale', String(scale))
    if (DS.i18n && DS.i18n.setLang) DS.i18n.setLang(settings.language)
  }

  /** Called by app.js once at boot, after i18n exists. */
  function init() {
    if (settings) return settings
    settings = merge(DEFAULTS, readStored() || {})
    media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
    var mediaReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
    function onSchemeChange() {
      applyDocument()
      notify(['theme'])
    }
    if (media) {
      if (media.addEventListener) media.addEventListener('change', onSchemeChange)
      else if (media.addListener) media.addListener(onSchemeChange)
    }
    if (mediaReduce && mediaReduce.addEventListener) {
      mediaReduce.addEventListener('change', function () {
        applyDocument()
        notify(['motion'])
      })
    }
    applyDocument()
    return settings
  }

  var api = {
    DEFAULTS: DEFAULTS,
    init: init,
    get: function (path, fallback) {
      if (!settings) init()
      if (path == null) return settings
      var value = getPath(settings, path)
      return value === undefined ? fallback : value
    },
    set: function (path, value) {
      if (!settings) init()
      if (getPath(settings, path) === value) return value
      setPath(settings, path, value)
      persist()
      applyDocument()
      notify([String(path)])
      return value
    },
    patch: function (obj, options) {
      if (!settings) init()
      settings = merge(settings, obj)
      persist()
      applyDocument()
      var changed = []
      ;(function walk(prefix, node) {
        Object.keys(node || {}).forEach(function (k) {
          var key = prefix ? prefix + '.' + k : k
          if (isObject(node[k])) walk(key, node[k])
          else changed.push(key)
        })
      })('', obj || {})
      if (!(options && options.silent)) notify(changed)
      return settings
    },
    replace: function (obj) {
      if (!settings) init()
      settings = merge(DEFAULTS, obj || {})
      persist()
      applyDocument()
      notify(['*'])
      return settings
    },
    reset: function () {
      settings = clone(DEFAULTS)
      persist()
      applyDocument()
      notify(['*'])
      return settings
    },
    onChange: function (fn) {
      listeners.push(fn)
      return function () {
        var i = listeners.indexOf(fn)
        if (i >= 0) listeners.splice(i, 1)
      }
    },
    /** Cycle helper for the top bar theme button: auto -> light -> dark -> auto */
    cycleTheme: function () {
      if (!settings) init()
      var order = ['auto', 'light', 'dark']
      var next = order[(order.indexOf(settings.theme) + 1) % order.length]
      api.set('theme', next)
      return next
    },
    resolvedTheme: function () {
      if (!settings) init()
      return resolveTheme()
    }
  }

  DS.settings = api
})()
