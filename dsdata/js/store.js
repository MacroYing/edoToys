/* store.js — import DeepSeek exports, normalize, cache in IndexedDB, serve
 * sessions and lazily extracted attachment object URLs.
 *
 *   await DS.store.init()                     // restore cache (if any)
 *   await DS.store.importFile(file)           // .zip export or .json backup
 *   DS.store.onProgress(fn)                   // import progress
 *   DS.store.onDataChange(fn)                 // data imported/cleared/restored
 *   DS.store.getData() / getSession(id)
 *   await DS.store.getAttachmentUrl(exportPath)
 *   DS.store.buildPath(session, choices)      // switch branch
 *   DS.store.exportBackup() -> string
 *   DS.store.clearCache()
 */
;(function () {
  'use strict'
  var DS = (window.DS = window.DS || {})
  var DB_NAME = 'dsdata'
  var DB_VERSION = 1
  var KV = 'kv'
  var SESSIONS = 'sessions'
  var ATTACHMENTS = 'attachments'
  var META_KEY = 'dataset'
  var DATA_VERSION = 1

  var state = {
    data: null,
    zip: null,
    zipPrefix: '',
    urls: Object.create(null),
    db: null,
    cacheAvailable: true,
    progressListeners: [],
    dataListeners: [],
    importToken: 0
  }

  /* ------------------------------------------------------------- IndexedDB */

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'))
      var req
      try {
        req = window.indexedDB.open(DB_NAME, DB_VERSION)
      } catch (e) {
        return reject(e)
      }
      req.onupgradeneeded = function () {
        var db = req.result
        if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV)
        if (!db.objectStoreNames.contains(SESSIONS)) db.createObjectStore(SESSIONS, { keyPath: 'id' })
        if (!db.objectStoreNames.contains(ATTACHMENTS)) db.createObjectStore(ATTACHMENTS, { keyPath: 'path' })
      }
      req.onsuccess = function () {
        resolve(req.result)
      }
      req.onerror = function () {
        reject(req.error || new Error('IndexedDB open failed'))
      }
    })
  }

  function idbGet(store, key) {
    return new Promise(function (resolve, reject) {
      if (!state.db) return resolve(null)
      var tx = state.db.transaction(store, 'readonly')
      var req = tx.objectStore(store).get(key)
      req.onsuccess = function () {
        resolve(req.result == null ? null : req.result)
      }
      req.onerror = function () {
        reject(req.error)
      }
    })
  }

  function idbGetAll(store) {
    return new Promise(function (resolve, reject) {
      if (!state.db) return resolve([])
      var tx = state.db.transaction(store, 'readonly')
      var req = tx.objectStore(store).getAll()
      req.onsuccess = function () {
        resolve(req.result || [])
      }
      req.onerror = function () {
        reject(req.error)
      }
    })
  }

  function idbPut(store, value) {
    return new Promise(function (resolve, reject) {
      if (!state.db) return resolve(false)
      var tx = state.db.transaction(store, 'readwrite')
      tx.objectStore(store).put(value)
      tx.oncomplete = function () {
        resolve(true)
      }
      tx.onerror = function () {
        reject(tx.error)
      }
      tx.onabort = function () {
        reject(tx.error || new Error('transaction aborted'))
      }
    })
  }

  function idbPutMany(store, values) {
    return new Promise(function (resolve, reject) {
      if (!state.db) return resolve(false)
      var tx = state.db.transaction(store, 'readwrite')
      var os = tx.objectStore(store)
      for (var i = 0; i < values.length; i++) os.put(values[i])
      tx.oncomplete = function () {
        resolve(true)
      }
      tx.onerror = function () {
        reject(tx.error)
      }
      tx.onabort = function () {
        reject(tx.error || new Error('transaction aborted'))
      }
    })
  }

  function idbClear(store) {
    return new Promise(function (resolve, reject) {
      if (!state.db) return resolve(false)
      var tx = state.db.transaction(store, 'readwrite')
      tx.objectStore(store).clear()
      tx.oncomplete = function () {
        resolve(true)
      }
      tx.onerror = function () {
        reject(tx.error)
      }
    })
  }

  async function idbClearAll() {
    await Promise.all([idbClear(SESSIONS), idbClear(ATTACHMENTS), idbClear(KV)])
  }

  /* -------------------------------------------------------------- events */

  function emitProgress(info) {
    state.progressListeners.forEach(function (fn) {
      try {
        fn(info)
      } catch (e) {
        console.error(e)
      }
    })
  }
  function emitData(type) {
    state.dataListeners.forEach(function (fn) {
      try {
        fn({ type: type, data: state.data })
      } catch (e) {
        console.error(e)
      }
    })
  }

  function abortError() {
    var err = new Error('import cancelled')
    err.code = 'CANCELLED'
    return err
  }

  /* ---------------------------------------------------------------- read */

  function readFileBuffer(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader()
      var lastEmit = 0
      reader.onprogress = function (ev) {
        var now = Date.now()
        if (now - lastEmit > 120) {
          lastEmit = now
          emitProgress({
            phase: 'reading',
            done: ev.loaded,
            total: ev.total || file.size,
            percent: ev.total ? Math.min(99, Math.round((ev.loaded / ev.total) * 100)) : null
          })
        }
      }
      reader.onload = function () {
        resolve(reader.result)
      }
      reader.onerror = function () {
        reject(reader.error || new Error('read failed'))
      }
      reader.readAsArrayBuffer(file)
    })
  }

  function readFileText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader()
      reader.onload = function () {
        resolve(reader.result)
      }
      reader.onerror = function () {
        reject(reader.error || new Error('read failed'))
      }
      reader.readAsText(file)
    })
  }

  /* --------------------------------------------------------------- parse */

  function detectPrefix(names) {
    var manifest = null
    for (var i = 0; i < names.length; i++) {
      if (/(^|\/)manifest\.json$/.test(names[i])) {
        if (!manifest || names[i].length < manifest.length) manifest = names[i]
      }
    }
    if (manifest) return manifest.slice(0, manifest.length - 'manifest.json'.length)
    for (var j = 0; j < names.length; j++) {
      var idx = names[j].indexOf('chat_sessions/')
      if (idx > 0) return names[j].slice(0, idx)
    }
    return ''
  }

  function isAttachmentName(name) {
    return /chat_sessions\/[^/]+_files\//.test(name)
  }

  function attachmentInfo(path, zipEntry) {
    var parts = path.split('/')
    var sessionId = parts.length > 1 ? parts[1].replace(/_files$/, '') : ''
    var fileName = parts[parts.length - 1]
    var size = (zipEntry && zipEntry._data && zipEntry._data.uncompressedSize) || (zipEntry && zipEntry._data && zipEntry._data.compressedSize) || 0
    return {
      path: path,
      name: fileName,
      sessionId: sessionId,
      isImage: /\.(png|jpe?g|gif|webp|bmp|svg|avif)$/i.test(fileName),
      size: size
    }
  }

  async function parseZipBuffer(buffer, fileName, token) {
    if (typeof JSZip === 'undefined') throw new Error('JSZip is not loaded')
    emitProgress({ phase: 'unzipping', done: 0, total: 1 })
    var zip = await JSZip.loadAsync(buffer, { checkCRC32: false })
    if (token !== state.importToken) throw abortError()
    var names = Object.keys(zip.files)
    var prefix = detectPrefix(names)
    var sessionEntries = []
    var attachmentEntries = []
    for (var i = 0; i < names.length; i++) {
      var name = names[i]
      if (zip.files[name].dir) continue
      var rel = prefix ? (name.indexOf(prefix) === 0 ? name.slice(prefix.length) : null) : name
      if (rel == null) continue
      if (/^chat_sessions\/[^/]+\.json$/.test(rel)) sessionEntries.push({ rel: rel, name: name })
      else if (isAttachmentName(rel)) attachmentEntries.push({ rel: rel, name: name, info: attachmentInfo(rel, zip.files[name]) })
    }
    if (!sessionEntries.length) {
      var err = new Error('no chat sessions found')
      err.code = 'NOT_EXPORT'
      throw err
    }

    var meta = { exportVersion: null, user: null }
    try {
      var manifestEntry = zip.file(prefix + 'manifest.json')
      if (manifestEntry) {
        var manifest = JSON.parse(await manifestEntry.async('string'))
        meta.exportVersion = manifest.export_format_version != null ? manifest.export_format_version : (manifest.version != null ? manifest.version : null)
      }
    } catch (e) {
      /* optional */
    }
    try {
      var userEntry = zip.file(prefix + 'user.json')
      if (userEntry) {
        var user = JSON.parse(await userEntry.async('string'))
        meta.user = {
          email: user.email || '',
          mobile: user.mobile && user.mobile.mobile_number ? (user.mobile.area_code || '') + ' ' + user.mobile.mobile_number : ''
        }
      }
    } catch (e2) {
      /* optional */
    }

    var sessions = []
    var seen = Object.create(null)
    var total = sessionEntries.length
    for (var s = 0; s < sessionEntries.length; s++) {
      if (token !== state.importToken) throw abortError()
      var entry = sessionEntries[s]
      try {
        var raw = JSON.parse(await zip.file(entry.name).async('string'))
        var id = String(raw.id || entry.rel.replace(/^chat_sessions\//, '').replace(/\.json$/, ''))
        if (!seen[id]) {
          seen[id] = true
          raw.id = id
          sessions.push(DS.normalize.normalizeSession(raw))
        }
      } catch (e3) {
        console.warn('skipping unreadable session', entry.rel, e3)
      }
      if (s % 8 === 7 || s === total - 1) {
        emitProgress({ phase: 'parsing', done: s + 1, total: total, percent: Math.round(((s + 1) / total) * 100) })
        await new Promise(function (r) {
          setTimeout(r, 0)
        })
      }
    }

    var attachments = Object.create(null)
    var attachmentBytes = 0
    for (var a = 0; a < attachmentEntries.length; a++) {
      var info = attachmentEntries[a].info
      if (!attachments[info.path]) {
        attachments[info.path] = { name: info.name, size: info.size, isImage: info.isImage, sessionId: info.sessionId }
        attachmentBytes += info.size || 0
      }
    }

    return {
      meta: {
        version: DATA_VERSION,
        importedAt: Date.now(),
        sourceName: fileName || '',
        sourceSize: buffer.byteLength || 0,
        exportVersion: meta.exportVersion,
        user: meta.user,
        sessionCount: sessions.length,
        attachmentCount: Object.keys(attachments).length,
        attachmentBytes: attachmentBytes,
        savedAt: 0
      },
      sessions: sessions,
      attachments: attachments,
      zip: zip,
      zipPrefix: prefix,
      attachmentEntries: attachmentEntries
    }
  }

  function parseJsonBackup(text, fileName) {
    var parsed = JSON.parse(text)
    var list = []
    var attachments = Object.create(null)
    var meta = { version: DATA_VERSION, importedAt: Date.now(), sourceName: fileName || '', exportVersion: null, user: null }
    if (Array.isArray(parsed)) list = parsed
    else if (parsed && Array.isArray(parsed.sessions)) {
      list = parsed.sessions
      if (parsed.meta) Object.assign(meta, parsed.meta)
      if (parsed.attachments) attachments = parsed.attachments
      meta.importedAt = Date.now()
      meta.sourceName = fileName || meta.sourceName || 'backup.json'
    } else if (parsed && Array.isArray(parsed.messages)) {
      list = [parsed]
    } else {
      var err = new Error('unrecognised JSON')
      err.code = 'NOT_EXPORT'
      throw err
    }
    var sessions = []
    var seen = Object.create(null)
    for (var i = 0; i < list.length; i++) {
      var item = list[i]
      if (!item) continue
      var session
      if (Array.isArray(item.nodes) && item.nodes.length) {
        session = item.messages && item.messages.length ? item : DS.normalize.rebuildSession(item)
      } else {
        session = DS.normalize.normalizeSession(item)
      }
      if (!session.id || seen[String(session.id)]) continue
      seen[String(session.id)] = true
      sessions.push(session)
      var files = DS.normalize.buildAttachmentIndex([session])
      Object.keys(files).forEach(function (path) {
        if (!attachments[path]) {
          attachments[path] = {
            name: files[path].name,
            size: files[path].size || 0,
            isImage: !!files[path].isImage,
            sessionId: session.id
          }
        }
      })
    }
    if (!sessions.length) {
      var err2 = new Error('no sessions in JSON')
      err2.code = 'NOT_EXPORT'
      throw err2
    }
    meta.sessionCount = sessions.length
    meta.attachmentCount = Object.keys(attachments).length
    meta.attachmentBytes = Object.keys(attachments).reduce(function (n, p) {
      return n + (Number(attachments[p].size) || 0)
    }, 0)
    return { meta: meta, sessions: sessions, attachments: attachments, zip: null, zipPrefix: '', attachmentEntries: [] }
  }

  /* --------------------------------------------------------------- cache */

  async function saveCache(parsed, token) {
    var settings = DS.settings ? DS.settings.get() : null
    var autoSave = !settings || settings.data.autoSaveCache !== false
    if (!state.db || !autoSave) return
    emitProgress({ phase: 'saving', done: 0, total: 1 })
    await idbClear(SESSIONS)
    var bare = parsed.sessions.map(function (s) {
      // `messages` duplicates data already contained in `nodes`; drop it in
      // the cache and rebuild it on load to keep IndexedDB lean.
      var copy = Object.assign({}, s)
      delete copy.messages
      return copy
    })
    await idbPutMany(SESSIONS, bare)
    var meta = Object.assign({}, parsed.meta, { savedAt: Date.now(), attachments: parsed.attachments, cachedAttachments: 0 })
    await idbPutInKV(META_KEY, meta)
    emitProgress({ phase: 'saving', done: 1, total: 1, percent: 100 })

    if (settings && settings.data.cacheAttachments === false) return
    if (!parsed.zip || !parsed.attachmentEntries.length) return
    var limit = (settings && Number(settings.data.cacheLimitMB)) || 512
    limit = limit * 1024 * 1024
    var written = 0
    var count = parsed.attachmentEntries.length
    for (var i = 0; i < count; i++) {
      if (token !== state.importToken) throw abortError()
      var entry = parsed.attachmentEntries[i]
      if (written > limit) {
        console.warn('attachment cache limit reached, skipping the rest')
        break
      }
      var zipFile = parsed.zip.file(entry.name)
      if (!zipFile) continue
      try {
        var blob = await zipFile.async('blob')
        var type = guessMime(entry.info.name)
        if (type && blob.type !== type) blob = blob.slice(0, blob.size, type)
        await idbPut(ATTACHMENTS, { path: entry.rel, blob: blob, name: entry.info.name, type: blob.type })
        written += blob.size
        meta.cachedAttachments = i + 1
        meta.attachments[entry.rel] = Object.assign({}, meta.attachments[entry.rel], { cached: true })
      } catch (e) {
        console.warn('attachment could not be cached', entry.rel, e)
      }
      if (i % 4 === 3 || i === count - 1) {
        emitProgress({ phase: 'attachments', done: i + 1, total: count, percent: Math.round(((i + 1) / count) * 100) })
        await new Promise(function (r) {
          setTimeout(r, 0)
        })
      }
    }
    await idbPutInKV(META_KEY, meta)
  }

  function idbPutInKV(key, value) {
    return new Promise(function (resolve) {
      if (!state.db) return resolve(false)
      var tx = state.db.transaction(KV, 'readwrite')
      tx.objectStore(KV).put(value, key)
      tx.oncomplete = function () {
        resolve(true)
      }
      tx.onerror = function () {
        resolve(false)
      }
      tx.onabort = function () {
        resolve(false)
      }
    })
  }

  function guessMime(name) {
    var ext = String(name).toLowerCase().replace(/^.*\./, '')
    var map = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      bmp: 'image/bmp',
      avif: 'image/avif',
      pdf: 'application/pdf',
      json: 'application/json',
      txt: 'text/plain'
    }
    return map[ext] || ''
  }

  function setData(data, type) {
    state.data = data
    emitData(type || 'set')
  }

  /* ----------------------------------------------------------------- api */

  var api = {
    init: async function () {
      try {
        state.db = await openDB()
      } catch (e) {
        state.cacheAvailable = false
        state.db = null
        console.warn('IndexedDB unavailable, cache disabled', e)
        return null
      }
      try {
        var meta = await idbGet(KV, META_KEY)
        if (!meta) return null
        var sessions = await idbGetAll(SESSIONS)
        if (!sessions.length) {
          await idbClearAll()
          return null
        }
        var restored = sessions.map(function (s) {
          return s.messages && s.messages.length ? s : DS.normalize.rebuildSession(s)
        })
        var data = {
          meta: meta,
          sessions: restored,
          attachments: meta.attachments || Object.create(null)
        }
        setData(data, 'restored')
        return data
      } catch (e) {
        console.warn('cache restore failed', e)
        return null
      }
    },

    importFile: async function (file) {
      var token = ++state.importToken
      if (!file) throw new Error('no file')
      var name = file.name || ''
      var isJson = /\.json$/i.test(name)
      var isZip = /\.zip$/i.test(name)
      if (!isJson && !isZip) {
        var err = new Error('unsupported file')
        err.code = 'UNSUPPORTED'
        throw err
      }
      var parsed
      if (isJson) {
        emitProgress({ phase: 'reading', done: 0, total: file.size, percent: 0 })
        var text = await readFileText(file)
        emitProgress({ phase: 'parsing', done: 1, total: 1, percent: 100 })
        parsed = parseJsonBackup(text, name)
      } else {
        var buffer = await readFileBuffer(file)
        emitProgress({ phase: 'unzipping', done: 0, total: 1 })
        parsed = await parseZipBuffer(buffer, name, token)
      }
      if (token !== state.importToken) throw abortError()
      parsed.meta.sessionCount = parsed.sessions.length
      parsed.sessions.sort(function (a, b) {
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
      })
      state.zip = parsed.zip
      state.zipPrefix = parsed.zipPrefix
      state.urls = Object.create(null)
      setData({
        meta: parsed.meta,
        sessions: parsed.sessions,
        attachments: parsed.attachments
      }, 'imported')

      // Cache in the background: the UI is already usable when done fires.
      if (state.db) {
        try {
          await saveCache(parsed, token)
        } catch (e) {
          if (e && e.code === 'CANCELLED') throw e
          console.warn('cache save failed', e)
        }
      }
      if (token !== state.importToken) throw abortError()
      if (parsed.zip && DS.settings && DS.settings.get('data.cacheAttachments') !== false) {
        // attachments cached: release the archive so its memory can go away
        state.zip = null
        parsed.zip = null
      }
      emitProgress({ phase: 'done', done: 1, total: 1, percent: 100 })
      return state.data
    },

    cancelImport: function () {
      state.importToken++
    },

    isImporting: function () {
      return false
    },

    onProgress: function (fn) {
      state.progressListeners.push(fn)
      return function () {
        var i = state.progressListeners.indexOf(fn)
        if (i >= 0) state.progressListeners.splice(i, 1)
      }
    },

    onDataChange: function (fn) {
      state.dataListeners.push(fn)
      return function () {
        var i = state.dataListeners.indexOf(fn)
        if (i >= 0) state.dataListeners.splice(i, 1)
      }
    },

    getData: function () {
      return state.data
    },

    getSession: function (id) {
      if (!state.data) return null
      var list = state.data.sessions
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(id)) return list[i]
      }
      return null
    },

    buildPath: function (session, choices) {
      return DS.normalize.buildSessionPath(session, choices || {})
    },

    getAttachment: async function (exportPath) {
      if (!exportPath) return null
      try {
        var cached = await idbGet(ATTACHMENTS, exportPath)
        if (cached && cached.blob) return cached.blob
      } catch (e) {
        /* ignore */
      }
      if (state.zip) {
        var entry = state.zip.file(state.zipPrefix + exportPath)
        if (entry) {
          try {
            var blob = await entry.async('blob')
            var type = guessMime(exportPath)
            if (type && blob.type !== type) blob = blob.slice(0, blob.size, type)
            if (state.db) idbPut(ATTACHMENTS, { path: exportPath, blob: blob, name: exportPath.split('/').pop(), type: blob.type }).catch(function () {})
            return blob
          } catch (e2) {
            return null
          }
        }
      }
      return null
    },

    getAttachmentUrl: async function (exportPath) {
      if (!exportPath) return null
      if (state.urls[exportPath]) return state.urls[exportPath]
      var blob = await api.getAttachment(exportPath)
      if (!blob) return null
      var url = URL.createObjectURL(blob)
      state.urls[exportPath] = url
      return url
    },

    hasAttachment: function (exportPath) {
      return !!(state.data && state.data.attachments && state.data.attachments[exportPath])
    },

    getCacheInfo: async function () {
      var meta = null
      try {
        meta = await idbGet(KV, META_KEY)
      } catch (e) {
        meta = null
      }
      var bytes = 0
      if (meta && meta.attachments) {
        Object.keys(meta.attachments).forEach(function (p) {
          bytes += Number(meta.attachments[p].size) || 0
        })
      }
      var usage = null
      try {
        if (navigator.storage && navigator.storage.estimate) usage = await navigator.storage.estimate()
      } catch (e2) {
        /* ignore */
      }
      return {
        available: state.cacheAvailable,
        sessions: meta ? meta.sessionCount || 0 : 0,
        attachments: meta ? meta.attachmentCount || 0 : 0,
        cachedAttachments: meta ? meta.cachedAttachments || 0 : 0,
        bytes: bytes,
        usage: usage && usage.usage ? usage.usage : 0,
        quota: usage && usage.quota ? usage.quota : 0,
        savedAt: meta ? meta.savedAt || 0 : 0,
        meta: meta
      }
    },

    clearCache: async function () {
      state.importToken++
      Object.keys(state.urls).forEach(function (key) {
        try {
          URL.revokeObjectURL(state.urls[key])
        } catch (e) {
          /* ignore */
        }
      })
      state.urls = Object.create(null)
      state.zip = null
      try {
        await idbClearAll()
      } catch (e) {
        console.warn('clear cache failed', e)
      }
      setData(null, 'cleared')
    },

    /** JSON backup: tree nodes without the duplicated active path. */
    exportBackup: function () {
      if (!state.data) return ''
      var sessions = state.data.sessions.map(function (s) {
        var copy = Object.assign({}, s)
        delete copy.messages
        return copy
      })
      return JSON.stringify({
        format: 'dsdata-backup',
        version: DATA_VERSION,
        exportedAt: new Date().toISOString(),
        meta: {
          source: state.data.meta && state.data.meta.sourceName,
          importedAt: state.data.meta && state.data.meta.importedAt,
          exportVersion: state.data.meta && state.data.meta.exportVersion
        },
        sessions: sessions,
        attachments: state.data.attachments || {}
      })
    },

    getDataListeners: function () {
      return state.dataListeners.slice()
    }
  }

  DS.store = api
})()
