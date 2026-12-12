/* dev/mock-store.js — DS.store-compatible mock over the fixed fixture set.
 *
 * Used by dev/test-chat.html and dev/test-stats.html so modules can be
 * developed without the real import pipeline. Serves:
 *   <server-root>/edoToyS/dsdata/dev/mock-store.js
 *   <server-root>/dsdata-build/fixtures/normalized-mini.json
 *   <server-root>/dsdata-build/fixtures/attachments/<name>
 *
 * start the server from /root/workspace:
 *   python3 -m http.server 8080
 */
;(function () {
  var DS = (window.DS = window.DS || {})
  var FIXTURE_URL = '/dsdata-build/fixtures/normalized-mini.json'
  var ATTACH_BASE = '/dsdata-build/fixtures/attachments/'

  var fixture = null
  function baseName(p) {
    return String(p || '').split('/').pop()
  }
  var byId = {}
  var urls = {}
  var listeners = []

  function emit(ev) {
    listeners.forEach(function (fn) {
      try {
        fn(ev)
      } catch (e) {
        console.error(e)
      }
    })
  }

  function makeData(f) {
    return {
      meta: { formatVersion: 3, fixture: true, source: f.meta && f.meta.source, picked: (f.meta && f.meta.picked) || [] },
      sessions: f.sessions,
      attachments: f.attachments || {}
    }
  }

  var api = {
    isMock: true,
    init: function () {
      if (fixture) return Promise.resolve(api.getData())
      return fetch(FIXTURE_URL, { cache: 'force-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('fixture not found: ' + FIXTURE_URL + ' (' + res.status + ')')
          return res.json()
        })
        .then(function (f) {
          fixture = f
          f.sessions.forEach(function (s) {
            byId[s.id] = s
          })
          return api.getData()
        })
    },
    importFile: function () {
      return Promise.reject(new Error('mock store: use DS.store.reset()/init() instead of importFile'))
    },
    onProgress: function (cb) {
      listeners.push(cb)
      return function () {
        var i = listeners.indexOf(cb)
        if (i >= 0) listeners.splice(i, 1)
      }
    },
    getData: function () {
      return fixture ? makeData(fixture) : null
    },
    getSession: function (id) {
      return byId[id] || null
    },
    buildPath: function (session, choices) {
      var base = {
        formatVersion: 1,
        id: session.id,
        title: session.title,
        pinned: !!session.pinned,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        currentMessageId: session.currentMessageId,
        nodes: session.nodes,
        children: session.children,
        roots: session.roots,
        branchCount: session.branchCount,
        totalMessageCount: session.totalMessageCount,
        messages: session.messages
      }
      var chosen = Object.assign({}, session._choices || {}, choices || {})
      return DS.normalize.buildSessionPath(base, chosen)
    },
    getAttachmentUrl: function (exportPath) {
      if (urls[exportPath]) return Promise.resolve(urls[exportPath])
      var info = fixture && fixture.attachments && fixture.attachments[exportPath]
      if (!info) return Promise.resolve(null)
      return fetch(ATTACH_BASE + encodeURIComponent(baseName(exportPath)))
        .then(function (res) {
          if (!res.ok) return null
          return res.blob()
        })
        .then(function (blob) {
          if (!blob) return null
          var url = URL.createObjectURL(blob)
          urls[exportPath] = url
          return url
        })
        .catch(function () {
          return null
        })
    },
    getAttachment: function (exportPath) {
      var info = fixture && fixture.attachments && fixture.attachments[exportPath]
      if (!info) return Promise.resolve(null)
      return fetch(ATTACH_BASE + encodeURIComponent(baseName(exportPath))).then(function (r) {
        return r.ok ? r.blob() : null
      })
    },
    hasAttachment: function (exportPath) {
      return !!(fixture && fixture.attachments && fixture.attachments[exportPath])
    },
    clearCache: function () {
      return Promise.resolve()
    },
    getCacheInfo: function () {
      return Promise.resolve({ sessions: fixture ? fixture.sessions.length : 0, attachments: fixture ? Object.keys(fixture.attachments || {}).length : 0, bytes: 0, savedAt: 0, mock: true })
    },
    /** test helper: pick a session by title substring (falls back to index) */
    pickSession: function (needle, index) {
      if (!fixture) return null
      var found = fixture.sessions.filter(function (s) {
        return (s.title || '').indexOf(needle) >= 0
      })[0]
      return found || fixture.sessions[index || 0]
    }
  }

  DS.store = api
  if (!DS.normalize) console.warn('[mock-store] load js/normalize.js before dev/mock-store.js')
})()
