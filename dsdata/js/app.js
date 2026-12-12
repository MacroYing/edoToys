/* app.js — shell, routing, library sidebar, import flow, settings UI, toasts.
 *
 *   DS.app.toast(text, type)         type: info|success|warn|error
 *   DS.app.copyText(text)
 *   DS.app.openSession(id)
 *   DS.app.openStats(scope, sessionId)
 *   DS.app.openSettings(tab)
 *   DS.app.importFile(file)
 *   DS.app.refreshLayout()
 *   DS.state = { data, sessionId, view }
 */
;(function () {
  'use strict'
  var DS = (window.DS = window.DS || {})
  var u = DS.util
  var el = u.el
  var APP_VERSION = '1.0.0'

  var state = {
    data: null,
    sessionId: null,
    view: 'chat',
    query: '',
    sort: 'recent',
    chatMounted: false,
    statsMounted: false,
    statsScope: 'global',
    statsSessionId: null,
    settingsTab: 'appearance',
    routeBusy: false
  }
  DS.state = state

  var els = {}
  var unsubs = []
  var importing = false

  function T(key, vars) {
    return DS.i18n.t(key, vars)
  }

  function icon(name, cls) {
    return u.icon(name, cls)
  }

  /* ------------------------------------------------------------- helpers */

  function isMobile() {
    return window.matchMedia && window.matchMedia('(max-width: 720px)').matches
  }

  function setText(node, text) {
    if (node) node.textContent = text
  }

  function setAttr(node, name, value) {
    if (node) node.setAttribute(name, value)
  }

  function fmtDate(ts) {
    var d = u.toDate(ts)
    if (!d) return '—'
    return u.fmtDate(d, 'dateShort')
  }

  function fmtRel(ts) {
    return u.fmtRel(ts)
  }

  function escapeHtml(s) {
    return u.esc(s)
  }

  function sessionTitle(session) {
    if (!session) return T('common.untitled')
    return session.title && String(session.title).trim() ? session.title : T('app.untitled')
  }

  function statusLabel(status) {
    if (status === 'CONTENT_FILTER') return T('app.status.filtered')
    if (status === 'INCOMPLETE') return T('app.status.incomplete')
    return T('app.status.finished')
  }

  function currentSession() {
    if (!state.sessionId) return null
    return DS.store.getSession(state.sessionId)
  }

  /* --------------------------------------------------------------- toast */

  function toast(text, type) {
    if (!text) return
    var kind = type || 'info'
    var icons = { success: 'check', warn: 'alert', error: 'alert', info: 'info' }
    var node = el('div', { class: 'ds-toast ds-toast--' + kind, role: 'status', 'aria-live': 'polite' })
    node.appendChild(icon(icons[kind] || 'info'))
    node.appendChild(el('span', { text: String(text) }))
    els.toasts.appendChild(node)
    var timer = setTimeout(remove, kind === 'error' ? 5200 : 3200)
    function remove() {
      clearTimeout(timer)
      if (!node.parentNode) return
      node.classList.add('is-leaving')
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node)
      }, 180)
    }
    node.addEventListener('click', remove)
    return remove
  }

  function copyText(text) {
    return u.copy(text).then(function () {
      toast(T('common.copied'), 'success')
    })
  }

  /* -------------------------------------------------------------- dialog */

  function openDialog(dialog) {
    if (!dialog) return
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal()
    } else {
      dialog.setAttribute('open', '')
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return
    if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close()
    } else {
      dialog.removeAttribute('open')
    }
  }

  function confirmAction(opts) {
    opts = opts || {}
    return new Promise(function (resolve) {
      var dialog = el('dialog', { class: 'ds-dialog' })
      var answer = false
      var head = el('div', { class: 'ds-dialog__head' }, [el('div', { class: 'ds-dialog__title', text: opts.title || T('common.confirm') })])
      var body = el('div', { class: 'ds-dialog__body' }, [el('p', { class: 'muted', text: opts.message || '', style: { 'line-height': '1.6', margin: '0' } })])
      var foot = el('div', { class: 'ds-dialog__foot' })
      var cancel = el('button', { class: 'ds-btn ds-btn--text', type: 'button', text: opts.cancelLabel || T('common.cancel'), onclick: function () { answer = false; closeDialog(dialog) } })
      var ok = el('button', { class: 'ds-btn ds-btn--filled', type: 'button', text: opts.okLabel || T('common.confirm'), onclick: function () { answer = true; closeDialog(dialog) } })
      foot.appendChild(cancel)
      foot.appendChild(ok)
      dialog.appendChild(head)
      dialog.appendChild(body)
      dialog.appendChild(foot)
      dialog.addEventListener('close', function () {
        if (dialog.parentNode) dialog.parentNode.removeChild(dialog)
        resolve(answer)
      })
      document.body.appendChild(dialog)
      openDialog(dialog)
      setTimeout(function () { cancel.focus() }, 30)
    })
  }

  /* --------------------------------------------------------- chrome text */

  function applyChromeTexts() {
    document.title = T('app.name') + ' — ' + T('app.subtitle')
    setText(els.brandName, T('app.name'))
    setText(els.brandSub, T('app.subtitle'))
    setAttr(els.tabChat, 'aria-label', T('app.chat'))
    setText(els.tabChatLabel, T('app.chat'))
    setAttr(els.tabStats, 'aria-label', T('app.stats'))
    setText(els.tabStatsLabel, T('app.stats'))
    setAttr(els.btnSidebar, 'aria-label', T('app.openMenu'))
    setAttr(els.btnTheme, 'aria-label', T('app.theme') + ': ' + T('settings.opt.' + (DS.settings.get('theme') || 'auto')))
    setAttr(els.btnImport, 'aria-label', T('app.import'))
    setAttr(els.btnImport, 'title', T('app.import'))
    setAttr(els.btnSettings, 'aria-label', T('app.settings'))
    setAttr(els.btnSettings, 'title', T('app.settings'))
    if (els.sessionStatsFab) {
      setAttr(els.sessionStatsFab, 'aria-label', T('app.sessionStats'))
      setAttr(els.sessionStatsFab, 'title', T('app.sessionStats'))
    }
    setAttr(els.searchInput, 'placeholder', T('app.searchSessions'))
    setAttr(els.searchInput, 'aria-label', T('app.searchSessions'))
    setAttr(els.searchClear, 'aria-label', T('common.clear'))
    setAttr(els.sortSelect, 'aria-label', T('common.sort'))
    setAttr(els.scrim, 'aria-label', T('app.closeMenu'))
    setText(document.getElementById('settings-title'), T('settings.title'))
    var settingsSub = document.querySelector('#settings-dialog .ds-dialog__sub')
    if (settingsSub) settingsSub.textContent = T('settings.subtitle')
    setText(els.settingsDone, T('settings.done'))
    setAttr(els.settingsClose, 'aria-label', T('common.close'))
    renderSortOptions()
    applyWelcomeTexts()
    updateThemeButton()
    setText(els.sessionCount, T('app.sessionCount', { n: state.data ? state.data.sessions.length : 0 }))
    renderSidebar()
    renderStatsEmpty()
    syncViewVisibility()
  }

  function renderSortOptions() {
    if (!els.sortSelect) return
    var options = [
      ['recent', T('app.sortRecent')],
      ['old', T('app.sortOld')],
      ['title', T('app.sortTitle')],
      ['tokens', T('app.sortTokens')]
    ]
    var value = els.sortSelect.value || state.sort
    u.clear(els.sortSelect)
    options.forEach(function (pair) {
      els.sortSelect.appendChild(el('option', { value: pair[0], text: pair[1] }))
    })
    els.sortSelect.value = value
  }

  function applyWelcomeTexts() {
    if (!els.welcome) return
    var map = {
      eyebrow: T('app.localOnly'),
      title: T('app.welcomeTitle'),
      lede: T('app.welcomeSub'),
      dropTitle: T('app.dropTitle'),
      dropDesc: T('app.dropDesc'),
      startImport: T('app.startImport'),
      demo: T('app.demo'),
      sample: T('app.sample'),
      note: T('app.fileTooLargeNote')
    }
    Object.keys(map).forEach(function (key) {
      var node = els.welcome.querySelector('[data-t="welcome.' + key + '"]')
      if (node) node.textContent = map[key]
    })
    var feats = [
      ['feature1', 'feature1Desc', 'spark'],
      ['feature2', 'feature2Desc', 'chart'],
      ['feature3', 'feature3Desc', 'database'],
      ['feature4', 'feature4Desc', 'settings']
    ]
    var grid = els.welcome.querySelector('[data-t="welcome.features"]')
    if (grid) {
      u.clear(grid)
      feats.forEach(function (f) {
        var card = el('div', { class: 'feature' })
        var ic = el('div', { class: 'feature__icon' })
        ic.appendChild(icon(f[2]))
        card.appendChild(ic)
        card.appendChild(el('div', { class: 'feature__title', text: T('app.' + f[0]) }))
        card.appendChild(el('div', { class: 'feature__text', text: T('app.' + f[1]) }))
        grid.appendChild(card)
      })
    }
    var foot = els.welcome.querySelector('[data-t="welcome.foot"]')
    if (foot) {
      u.clear(foot)
      ;[['database', T('app.privacy')], ['eye', T('app.privacyText')]].forEach(function () {
        /* privacy line rendered below instead */
      })
      var a = el('span')
      a.appendChild(icon('database'))
      a.appendChild(el('span', { text: T('app.privacyText') }))
      foot.appendChild(a)
    }
  }

  function updateThemeButton() {
    if (!els.btnTheme) return
    var theme = DS.settings.get('theme')
    var name = theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor'
    u.clear(els.btnTheme)
    els.btnTheme.appendChild(icon(name))
    els.btnTheme.setAttribute('aria-label', T('app.theme') + ': ' + T('settings.opt.' + theme))
    els.btnTheme.title = T('app.theme') + ': ' + T('settings.opt.' + theme)
  }

  /* -------------------------------------------------------------- views */

  function syncViewVisibility() {
    var hasData = !!(state.data && state.data.sessions && state.data.sessions.length)
    var chatView = state.view === 'chat'
    els.viewChat.hidden = !chatView
    els.viewStats.hidden = chatView
    els.tabChat.setAttribute('aria-selected', String(chatView))
    els.tabStats.setAttribute('aria-selected', String(!chatView))
    els.tabChat.tabIndex = chatView ? 0 : -1
    els.tabStats.tabIndex = chatView ? -1 : 0
    if (els.welcome) els.welcome.hidden = hasData
    if (els.chatRoot) els.chatRoot.hidden = !hasData || !chatView
    if (els.sidebar) {
      if (!isMobile()) {
        els.sidebar.classList.remove('is-open')
        els.sidebar.classList.toggle('is-collapsed', !chatView)
        els.scrim.hidden = true
      } else {
        els.sidebar.classList.remove('is-collapsed')
      }
    }
    if (els.sessionStatsFab) {
      els.sessionStatsFab.hidden = !chatView || !hasData || !state.sessionId
    }
    if (!chatView) closeSidebar()
    if (chatView && hasData) mountChat()
    if (!chatView) {
      renderStatsEmpty()
      if (hasData) renderStats()
    }
  }

  function switchView(view, opts) {
    if (view !== 'chat' && view !== 'stats') view = 'chat'
    state.view = view
    syncViewVisibility()
    if (!opts || !opts.silentHash) setHash(view === 'stats' ? '#/stats' : '#/chat')
    if (view === 'chat' && state.sessionId) {
      var s = currentSession()
      if (s) openSession(s.id, { silentHash: true })
    }
  }

  function setHash(hash) {
    if (location.hash === hash) return
    try {
      history.replaceState(null, '', hash)
    } catch (e) {
      location.hash = hash
    }
  }

  function parseHash() {
    var raw = (location.hash || '').replace(/^#/, '')
    if (!raw) return null
    var parts = raw.split('/').filter(Boolean)
    if (parts[0] === 'stats') return { view: 'stats', sessionId: parts[1] ? decodeURIComponent(parts[1]) : null }
    if (parts[0] === 'chat') return { view: 'chat', sessionId: parts[1] ? decodeURIComponent(parts[1]) : null }
    if (parts[0] === 'settings') return { view: 'settings', tab: parts[1] }
    return null
  }

  /* ----------------------------------------------------------- sidebar */

  function sortedSessions() {
    if (!state.data) return []
    var list = state.data.sessions.slice()
    var sort = state.sort
    list.sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1
      if (sort === 'old') return String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''))
      if (sort === 'title') return String(sessionTitle(a)).localeCompare(String(sessionTitle(b)), DS.i18n.locale())
      if (sort === 'tokens') return (b.tokens || 0) - (a.tokens || 0)
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))
    })
    return list
  }

  function filteredSessions() {
    var all = sortedSessions()
    var q = state.query.trim().toLowerCase()
    if (!q) return all
    return all.filter(function (s) {
      return String(s.title || '').toLowerCase().indexOf(q) >= 0
    })
  }

  function renderSidebar() {
    if (!els.sessionList) return
    u.clear(els.sessionList)
    if (!state.data || !state.data.sessions.length) {
      setText(els.sessionCount, '')
      els.sessionList.appendChild(el('div', { class: 'settings-note', text: T('app.noData') }))
      return
    }
    var list = filteredSessions()
    setText(els.sessionCount, T('app.sessionCount', { n: list.length }))
    if (!list.length) {
      els.sessionList.appendChild(el('div', { class: 'settings-note', text: T('app.noSessions') }))
      return
    }
    var frag = document.createDocumentFragment()
    var pinnedShown = false
    list.forEach(function (session) {
      if (session.pinned && !pinnedShown) {
        pinnedShown = true
        var pinnedCount = list.filter(function (s) { return s.pinned }).length
        if (pinnedCount) frag.appendChild(el('div', { class: 'sidebar-section', text: T('app.pinned') }))
      }
      var item = el('button', {
        class: 'lib-item' + (String(session.id) === String(state.sessionId) ? ' is-active' : ''),
        type: 'button',
        title: sessionTitle(session),
        onclick: function () {
          openSession(session.id)
        }
      })
      var titleRow = el('div', { class: 'lib-item__title' })
      if (session.pinned) titleRow.appendChild(icon('pin'))
      titleRow.appendChild(el('span', { class: 'truncate', text: sessionTitle(session) }))
      item.appendChild(titleRow)
      var sub = el('div', { class: 'lib-item__sub' })
      sub.appendChild(el('span', { text: fmtDate(session.updatedAt || session.createdAt) }))
      sub.appendChild(el('span', { class: 'lib-item__dot' }))
      sub.appendChild(el('span', { text: u.fmtNum(session.messageCount || 0) + ' ' + T('common.message') }))
      if (session.tokens) {
        sub.appendChild(el('span', { class: 'lib-item__dot' }))
        sub.appendChild(el('span', { text: u.fmtTokens(session.tokens) }))
      }
      if (session.branchCount) {
        sub.appendChild(el('span', { class: 'lib-item__dot' }))
        sub.appendChild(icon('branch'))
        sub.appendChild(el('span', { text: String(session.branchCount) }))
      }
      item.appendChild(sub)
      frag.appendChild(item)
    })
    els.sessionList.appendChild(frag)
  }

  function openSidebar() {
    if (!isMobile()) return
    els.sidebar.classList.add('is-open')
    els.scrim.hidden = false
    requestAnimationFrame(function () {
      els.scrim.classList.add('is-open')
    })
    setAttr(els.btnSidebar, 'aria-expanded', 'true')
  }

  function closeSidebar() {
    if (!els.sidebar.classList.contains('is-open')) return
    els.sidebar.classList.remove('is-open')
    els.scrim.classList.remove('is-open')
    setAttr(els.btnSidebar, 'aria-expanded', 'false')
    setTimeout(function () {
      if (!els.sidebar.classList.contains('is-open')) els.scrim.hidden = true
    }, 230)
  }

  /* --------------------------------------------------------- chat/stats */

  function mountChat() {
    if (state.chatMounted) return
    if (!DS.chat || typeof DS.chat.mount !== 'function') return
    DS.chat.mount(els.chatRoot)
    state.chatMounted = true
  }

  function openSession(id, opts) {
    opts = opts || {}
    var session = DS.store.getSession(id)
    if (!session) return
    state.sessionId = session.id
    state.view = 'chat'
    mountChat()
    syncViewVisibility()
    renderSidebar()
    if (DS.chat && DS.chat.open) {
      try {
        DS.chat.open(session)
      } catch (e) {
        console.error(e)
        toast(T('common.error'), 'error')
      }
    }
    closeSidebar()
    if (!opts.silentHash) setHash('#/chat/' + encodeURIComponent(session.id))
  }

  function renderStatsEmpty() {
    if (!els.statsEmpty) return
    var hasData = !!(state.data && state.data.sessions && state.data.sessions.length)
    u.clear(els.statsEmpty)
    var ic = el('div', { class: 'ds-empty__icon' })
    ic.appendChild(icon('chart'))
    els.statsEmpty.appendChild(ic)
    els.statsEmpty.appendChild(el('div', { class: 'ds-empty__title', text: T('app.noData') }))
    els.statsEmpty.appendChild(el('div', { class: 'ds-empty__text', text: T('app.welcomeSub') }))
    els.statsEmpty.hidden = state.view !== 'stats' || hasData
  }

  function renderStats() {
    if (!state.data) return
    if (!DS.stats || typeof DS.stats.mount !== 'function') return
    if (!state.statsMounted) {
      DS.stats.mount(els.statsRoot)
      state.statsMounted = true
    }
    var scope = state.statsScope === 'session' && state.statsSessionId ? 'session' : 'global'
    var session = scope === 'session' ? DS.store.getSession(state.statsSessionId) : null
    if (scope === 'session' && !session) scope = 'global'
    if (scope === 'global') state.statsScope = 'global'
    try {
      DS.stats.render({ scope: scope, session: session, data: state.data })
    } catch (e) {
      console.error(e)
      toast(T('common.error'), 'error')
    }
  }

  function openStats(scope, sessionId) {
    var wanted = scope === 'session' ? 'session' : 'global'
    state.statsScope = wanted
    state.statsSessionId = wanted === 'session' ? sessionId || state.sessionId || null : null
    if (wanted === 'session' && !state.statsSessionId) state.statsScope = 'global'
    state.view = 'stats'
    syncViewVisibility()
    if (state.data) renderStats()
    else renderStatsEmpty()
    setHash(state.statsScope === 'session' ? '#/stats/' + encodeURIComponent(state.statsSessionId) : '#/stats')
  }

  /* -------------------------------------------------------------- import */

  function importErrorMessage(err) {
    var code = err && err.code
    if (code === 'NOT_EXPORT') return T('app.notExportZip')
    if (code === 'UNSUPPORTED') return T('app.unsupported')
    if (code === 'CANCELLED') return ''
    if (err && err.name === 'QuotaExceededError') return T('app.tooLarge')
    if (err && /quota/i.test(String(err.message))) return T('app.tooLarge')
    return T('app.importFailed') + (err && err.message ? ' · ' + err.message : '')
  }

  function showImportOverlay() {
    if (!els.overlay) return
    els.overlay.hidden = false
    els.overlayProgress.classList.add('progress-track--indeterminate')
    els.overlayFill.style.width = '0%'
    setText(els.overlayPhase, T('app.importing'))
    setText(els.overlayCounter, '')
    els.overlayCancel.hidden = false
  }

  function hideImportOverlay() {
    if (els.overlay) els.overlay.hidden = true
  }

  function setImportProgress(info) {
    if (!els.overlay || !info) return
    var phase = info.phase
    var label = ''
    var counter = ''
    var indeterminate = true
    var percent = null
    if (phase === 'reading') {
      label = T('app.readingZip')
      if (info.total) {
        percent = Math.round((info.done / info.total) * 100)
        counter = Math.min(100, percent) + '%'
      }
    } else if (phase === 'unzipping') {
      label = T('app.readingZip')
    } else if (phase === 'parsing') {
      label = T('app.parsingZip', { done: info.done || 0, total: info.total || 0 })
      if (info.percent != null) percent = info.percent
      indeterminate = false
    } else if (phase === 'attachments') {
      label = T('app.attachmentsZip', { done: info.done || 0, total: info.total || 0 })
      if (info.percent != null) percent = info.percent
      indeterminate = false
    } else if (phase === 'saving') {
      label = T('app.saving')
      if (info.total) percent = Math.round(((info.done || 0) / info.total) * 100)
    } else if (phase === 'done') {
      label = T('app.importDoneLong')
      percent = 100
      indeterminate = false
    }
    if (info.percent != null && phase !== 'reading') percent = info.percent
    setText(els.overlayPhase, label)
    setText(els.overlayCounter, counter || (percent != null ? Math.min(100, Math.round(percent)) + '%' : ''))
    els.overlayProgress.classList.toggle('progress-track--indeterminate', indeterminate)
    if (percent != null) els.overlayFill.style.width = Math.min(100, percent) + '%'
    if (phase === 'done') els.overlayCancel.hidden = true
  }

  function afterImport(data, kind) {
    state.data = data
    renderSidebar()
    syncViewVisibility()
    if (kind === 'restored') {
      toast(T('app.restored', { n: data ? data.sessions.length : 0 }), 'info')
      refreshCacheStatus()
      return
    }
    var first = data && data.sessions && data.sessions.length ? data.sessions[0] : null
    if (first && !currentSession()) {
      openSession(first.id, { silentHash: false })
    } else if (state.view === 'stats') {
      renderStats()
    }
    toast(T('app.importDone', { n: data ? data.sessions.length : 0 }), 'success')
    refreshCacheStatus()
  }

  function importFlow(file) {
    if (!file || importing) return Promise.resolve()
    importing = true
    showImportOverlay()
    return DS.store
      .importFile(file)
      .then(function (data) {
        hideImportOverlay()
        importing = false
        clearDemoToast()
        return data
      })
      .catch(function (err) {
        hideImportOverlay()
        importing = false
        clearDemoToast()
        if (err && err.code === 'CANCELLED') {
          toast(T('common.cancel'), 'info')
          return null
        }
        console.error(err)
        toast(importErrorMessage(err), 'error')
        return null
      })
  }

  function importFile(file) {
    return importFlow(file)
  }

  function demoUrl() {
    return 'demo/sample-export.zip'
  }

  function clearDemoToast() {
    if (state.demoToast) {
      try { state.demoToast() } catch (e) { /* ignore */ }
      state.demoToast = null
    }
  }

  function loadDemo() {
    state.demoToast = toast(T('app.demoLoading'), 'info')
    fetch(demoUrl(), { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.blob()
      })
      .then(function (blob) {
        var file = new File([blob], 'sample-export.zip', { type: 'application/zip' })
        return importFlow(file)
      })
      .catch(function (err) {
        console.error(err)
        toast(T('app.demoFailed'), 'error')
      })
  }

  /* ------------------------------------------------------ settings dialog */

  function segControl(path, options) {
    var value = DS.settings.get(path)
    var wrap = el('div', { class: 'ds-segmented', role: 'group' })
    options.forEach(function (opt) {
      var b = el('button', {
        type: 'button',
        text: opt.label,
        'aria-pressed': String(value === opt.value),
        onclick: function () {
          Array.prototype.forEach.call(wrap.children, function (c) {
            c.setAttribute('aria-pressed', 'false')
          })
          b.setAttribute('aria-pressed', 'true')
          DS.settings.set(path, opt.value)
        }
      })
      wrap.appendChild(b)
    })
    return wrap
  }

  function selectControl(path, options) {
    var value = DS.settings.get(path)
    var sel = el('select', { class: 'ds-select' })
    options.forEach(function (opt) {
      sel.appendChild(el('option', { value: opt.value, text: opt.label }))
    })
    sel.value = value
    sel.addEventListener('change', function () {
      DS.settings.set(path, sel.value)
    })
    return sel
  }

  function switchControl(path) {
    var input = el('input', { type: 'checkbox', role: 'switch', checked: !!DS.settings.get(path) })
    input.checked = !!DS.settings.get(path)
    input.addEventListener('change', function () {
      DS.settings.set(path, input.checked)
    })
    var label = el('label', { class: 'ds-switch' }, [input, el('span', { class: 'ds-switch__track' })])
    return label
  }

  function sliderControl(path, opts) {
    var value = Number(DS.settings.get(path)) || opts.min
    var input = el('input', { type: 'range', min: String(opts.min), max: String(opts.max), step: String(opts.step), value: String(value), 'aria-label': opts.label || path })
    var out = el('span', { class: 'ds-slider__value', text: opts.format ? opts.format(value) : String(value) })
    input.addEventListener('input', function () {
      out.textContent = opts.format ? opts.format(Number(input.value)) : input.value
    })
    input.addEventListener('change', function () {
      DS.settings.set(path, Number(input.value))
    })
    return el('div', { class: 'ds-slider' }, [input, out])
  }

  function settingRow(labelKey, descKey, control, vars, opts) {
    opts = opts || {}
    var text = el('div', { class: 'setting-row__text' })
    text.appendChild(el('div', { class: 'setting-row__label', text: T(labelKey) }))
    if (descKey) text.appendChild(el('div', { class: 'setting-row__desc', text: T(descKey, vars) }))
    var row = el('div', { class: 'setting-row' + (opts.block ? ' setting-row--block' : '') }, [text])
    var ctrl = el('div', { class: 'setting-row__control' }, [control])
    row.appendChild(ctrl)
    return row
  }

  function settingsSection(titleKey, rows) {
    var section = el('div', { class: 'settings-section' })
    if (titleKey) section.appendChild(el('div', { class: 'settings-section__title', text: T(titleKey) }))
    rows.forEach(function (row) {
      if (row) section.appendChild(row)
    })
    return section
  }

  function buildSettingsBody(tab) {
    var body = el('div')
    if (tab === 'appearance') {
      body.appendChild(
        settingsSection('settings.group.appearance', [
          settingRow('settings.theme', 'settings.themeDesc', segControl('theme', [
            { value: 'auto', label: T('settings.opt.auto') },
            { value: 'light', label: T('settings.opt.light') },
            { value: 'dark', label: T('settings.opt.dark') }
          ])),
          settingRow('settings.language', 'settings.languageDesc', segControl('language', [
            { value: 'auto', label: T('settings.opt.auto') },
            { value: 'zh', label: T('settings.opt.zh') },
            { value: 'en', label: T('settings.opt.en') }
          ])),
          settingRow('settings.density', 'settings.densityDesc', segControl('density', [
            { value: 'comfortable', label: T('settings.opt.comfortable') },
            { value: 'compact', label: T('settings.opt.compact') }
          ])),
          settingRow('settings.fontScale', 'settings.fontScaleDesc', sliderControl('fontScale', {
            min: 0.85,
            max: 1.3,
            step: 0.05,
            format: function (v) {
              return Math.round(v * 100) + '%'
            }
          }), { n: Math.round((Number(DS.settings.get('fontScale')) || 1) * 100) }),
          settingRow('settings.motion', 'settings.motionDesc', segControl('motion', [
            { value: 'auto', label: T('common.auto') },
            { value: 'off', label: T('common.off') }
          ]))
        ])
      )
      body.appendChild(
        settingsSection(null, [
          el('div', { class: 'setting-actions' }, [
            el('button', {
              class: 'ds-btn ds-btn--text',
              type: 'button',
              onclick: resetAllSettings
            }, [icon('refresh'), el('span', { text: T('settings.resetAll') })])
          ])
        ])
      )
    } else if (tab === 'chat') {
      var c = DS.settings.get('chat')
      body.appendChild(
        settingsSection('settings.group.chat', [
          settingRow('settings.chat.viewMode', 'settings.chat.viewModeDesc', segControl('chat.viewMode', [
            { value: 'bubble', label: T('settings.opt.bubble') },
            { value: 'document', label: T('settings.opt.document') },
            { value: 'compact', label: T('settings.opt.compact') }
          ])),
          settingRow('settings.chat.fontSize', 'settings.chat.fontSizeDesc', sliderControl('chat.fontSize', {
            min: 13,
            max: 20,
            step: 1,
            format: function (v) {
              return v + 'px'
            }
          }), { n: c.fontSize }),
          settingRow('settings.chat.lineHeight', 'settings.chat.lineHeightDesc', sliderControl('chat.lineHeight', {
            min: 1.4,
            max: 2,
            step: 0.05,
            format: function (v) {
              return v.toFixed(2)
            }
          }), { n: Number(c.lineHeight).toFixed(1) }),
          settingRow('settings.chat.timeFormat', 'settings.chat.timeFormatDesc', segControl('chat.timeFormat', [
            { value: 'absolute', label: T('settings.opt.absolute') },
            { value: 'relative', label: T('settings.opt.relative') },
            { value: 'hidden', label: T('settings.opt.hidden') }
          ])),
          settingRow('settings.chat.showThinking', 'settings.chat.showThinkingDesc', segControl('chat.showThinking', [
            { value: 'auto', label: T('settings.opt.auto') },
            { value: 'expanded', label: T('settings.opt.expanded') },
            { value: 'collapsed', label: T('settings.opt.collapsed') },
            { value: 'hidden', label: T('settings.opt.hidden') }
          ])),
          settingRow('settings.chat.showTools', 'settings.chat.showToolsDesc', segControl('chat.showTools', [
            { value: 'show', label: T('settings.opt.show') },
            { value: 'collapsed', label: T('settings.opt.collapsed') },
            { value: 'hidden', label: T('settings.opt.hidden') }
          ])),
          settingRow('settings.chat.showSearchResults', 'settings.chat.showSearchResultsDesc', segControl('chat.showSearchResults', [
            { value: 'show', label: T('settings.opt.show') },
            { value: 'collapsed', label: T('settings.opt.collapsed') },
            { value: 'hidden', label: T('settings.opt.hidden') }
          ])),
          settingRow('settings.chat.showFiles', 'settings.chat.showFilesDesc', segControl('chat.showFiles', [
            { value: 'inline', label: T('settings.opt.inline') },
            { value: 'collapsed', label: T('settings.opt.collapsed') },
            { value: 'hidden', label: T('settings.opt.hidden') }
          ])),
          settingRow('settings.chat.codeWrap', 'settings.chat.codeWrapDesc', segControl('chat.codeWrap', [
            { value: 'wrap', label: T('settings.opt.wrap') },
            { value: 'scroll', label: T('settings.opt.scroll') }
          ])),
          settingRow('settings.chat.expandLongText', 'settings.chat.expandLongTextDesc', sliderControl('chat.expandLongText', {
            min: 0,
            max: 12000,
            step: 500,
            format: function (v) {
              return v === 0 ? T('common.off') : String(v)
            }
          }), { n: c.expandLongText }),
          settingRow('settings.chat.showAvatars', 'settings.chat.showAvatarsDesc', switchControl('chat.showAvatars')),
          settingRow('settings.chat.showTokens', 'settings.chat.showTokensDesc', switchControl('chat.showTokens')),
          settingRow('settings.chat.showBranchPager', 'settings.chat.showBranchPagerDesc', switchControl('chat.showBranchPager')),
          settingRow('settings.chat.markdown', 'settings.chat.markdownDesc', switchControl('chat.markdown')),
          settingRow('settings.chat.showMessageActions', 'settings.chat.showMessageActionsDesc', switchControl('chat.showMessageActions'))
        ])
      )
    } else if (tab === 'stats') {
      body.appendChild(
        settingsSection('settings.group.stats', [
          settingRow('settings.stats.defaultRange', 'settings.stats.defaultRangeDesc', segControl('stats.defaultRange', [
            { value: '7', label: T('settings.opt.range7') },
            { value: '30', label: T('settings.opt.range30') },
            { value: '90', label: T('settings.opt.range90') },
            { value: 'all', label: T('settings.opt.rangeAll') }
          ])),
          settingRow('settings.stats.metric', 'settings.stats.metricDesc', segControl('stats.metric', [
            { value: 'tokens', label: T('settings.opt.tokens') },
            { value: 'messages', label: T('settings.opt.messages') },
            { value: 'chars', label: T('settings.opt.chars') }
          ])),
          settingRow('settings.stats.granularity', 'settings.stats.granularityDesc', segControl('stats.granularity', [
            { value: 'day', label: T('settings.opt.day') },
            { value: 'week', label: T('settings.opt.week') },
            { value: 'month', label: T('settings.opt.month') }
          ])),
          settingRow('settings.stats.topN', 'settings.stats.topNDesc', sliderControl('stats.topN', {
            min: 5,
            max: 30,
            step: 5,
            format: function (v) {
              return String(v)
            }
          }, { n: DS.settings.get('stats.topN') })),
          settingRow('settings.stats.chartStyle', 'settings.stats.chartStyleDesc', segControl('stats.chartStyle', [
            { value: 'bar', label: T('settings.opt.bar') },
            { value: 'line', label: T('settings.opt.line') }
          ])),
          settingRow('settings.stats.percentMode', 'settings.stats.percentModeDesc', segControl('stats.percentMode', [
            { value: 'tokens', label: T('settings.opt.tokens') },
            { value: 'messages', label: T('settings.opt.messages') }
          ])),
          settingRow('settings.stats.showHeatmap', 'settings.stats.showHeatmapDesc', switchControl('stats.showHeatmap')),
          settingRow('settings.stats.showTables', 'settings.stats.showTablesDesc', switchControl('stats.showTables'))
        ])
      )
    } else if (tab === 'data') {
      body.appendChild(
        settingsSection('settings.group.data', [
          settingRow('settings.data.autoSaveCache', 'settings.data.autoSaveCacheDesc', switchControl('data.autoSaveCache')),
          settingRow('settings.data.cacheAttachments', 'settings.data.cacheAttachmentsDesc', switchControl('data.cacheAttachments')),
          settingRow('settings.data.cacheLimitMB', 'settings.data.cacheLimitMBDesc', sliderControl('data.cacheLimitMB', {
            min: 64,
            max: 2048,
            step: 64,
            format: function (v) {
              return v + ' MB'
            }
          }), { n: DS.settings.get('data.cacheLimitMB') }),
          settingRow('settings.data.cacheStatus', null, el('div', { class: 'muted', id: 'cache-status', text: T('common.loading') }))
        ])
      )
      body.appendChild(el('div', { class: 'settings-note', text: T('app.cacheAttachmentsNote') }))
      body.appendChild(
        settingsSection(null, [
          el('div', { class: 'setting-actions' }, [
            el('button', {
              class: 'ds-btn ds-btn--tonal ds-btn--sm',
              type: 'button',
              onclick: function () {
                closeDialog(els.settingsDialog)
                openFilePicker()
              }
            }, [icon('upload'), el('span', { text: T('settings.data.reimport') })]),
            el('button', {
              class: 'ds-btn ds-btn--tonal ds-btn--sm',
              type: 'button',
              onclick: function () {
                exportBackup()
              }
            }, [icon('download'), el('span', { text: T('settings.data.exportData') })]),
            el('button', {
              class: 'ds-btn ds-btn--tonal ds-btn--sm',
              type: 'button',
              onclick: function () {
                loadDemo()
                closeDialog(els.settingsDialog)
              }
            }, [icon('spark'), el('span', { text: T('settings.data.demo') })]),
            el('button', {
              class: 'ds-btn ds-btn--tonal ds-btn--sm',
              type: 'button',
              onclick: function () {
                exportSettings()
              }
            }, [icon('download'), el('span', { text: T('settings.data.exportSettings') })]),
            el('button', {
              class: 'ds-btn ds-btn--tonal ds-btn--sm',
              type: 'button',
              onclick: function () {
                importSettings()
              }
            }, [icon('upload'), el('span', { text: T('settings.data.importSettings') })]),
            el('button', {
              class: 'ds-btn ds-btn--sm ds-btn--danger',
              type: 'button',
              onclick: function () {
                clearCacheFlow()
              }
            }, [icon('trash'), el('span', { text: T('settings.data.clearCache') })])
          ])
        ])
      )
      body.appendChild(el('div', { class: 'settings-note', text: T('settings.data.storageNote') }))
    } else if (tab === 'about') {
      var about = el('div', { class: 'stack', style: { gap: '16px' } })
      var head = el('div', { class: 'stack', style: { gap: '6px' } })
      var title = el('div', { class: 'row', style: { gap: '10px' } })
      var logo = el('div', { class: 'app-bar__logo' })
      logo.appendChild(icon('layers'))
      title.appendChild(logo)
      title.appendChild(el('div', { class: 'welcome__title', style: { 'font-size': '1.3rem' }, text: T('settings.about.title') }))
      head.appendChild(title)
      head.appendChild(el('div', { class: 'dim', text: T('settings.about.version', { v: APP_VERSION }) }))
      head.appendChild(el('div', { class: 'muted', style: { 'line-height': '1.65' }, text: T('settings.about.desc') }))
      about.appendChild(head)
      about.appendChild(el('hr', { class: 'divider' }))
      var links = el('div', { class: 'setting-actions' })
      links.appendChild(
        el('a', {
          class: 'ds-btn ds-btn--tonal ds-btn--sm',
          href: 'https://github.com/MacroYing/edoToyS',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [icon('external'), el('span', { text: T('app.github') })])
      )
      links.appendChild(
        el('a', {
          class: 'ds-btn ds-btn--tonal ds-btn--sm',
          href: 'https://deepseek.com',
          target: '_blank',
          rel: 'noopener noreferrer'
        }, [icon('external'), el('span', { text: 'DeepSeek' })])
      )
      about.appendChild(links)
      about.appendChild(el('div', { class: 'settings-note', text: T('settings.about.storage') }))
      about.appendChild(
        el('div', { class: 'settings-section' }, [
          el('div', { class: 'settings-section__title', text: T('app.privacy') }),
          el('div', { class: 'settings-note', text: T('app.privacyText') }),
          el('div', { class: 'settings-note mono', text: T('settings.about.license') })
        ])
      )
      var meta = state.data && state.data.meta
      if (meta) {
        var kvRows = [
          [T('app.dataSource'), meta.sourceName || '—'],
          [T('app.importedAt'), meta.importedAt ? u.fmtDate(meta.importedAt, 'datetime') : '—'],
          [T('common.sessions'), String(meta.sessionCount || (state.data.sessions || []).length)],
          [T('common.files'), String(meta.attachmentCount || 0)],
          [T('common.size'), meta.attachmentBytes ? u.fmtBytes(meta.attachmentBytes) : '—']
        ]
        var table = el('table', { class: 'ds-table' })
        kvRows.forEach(function (pair) {
          var tr = el('tr')
          tr.appendChild(el('th', { text: pair[0] }))
          tr.appendChild(el('td', { text: pair[1] }))
          table.appendChild(tr)
        })
        about.appendChild(table)
      }
      body.appendChild(about)
    }
    return body
  }

  function renderSettings() {
    if (!els.settingsBody) return
    var scrollTop = els.settingsBody.scrollTop
    u.clear(els.settingsBody)
    els.settingsBody.appendChild(buildSettingsBody(state.settingsTab))
    els.settingsBody.scrollTop = scrollTop
    Array.prototype.forEach.call(els.settingsTabs.children, function (btn) {
      btn.setAttribute('aria-selected', String(btn.dataset.tab === state.settingsTab))
    })
    refreshCacheStatus()
  }

  function refreshCacheStatus() {
    var node = document.getElementById('cache-status')
    if (!node) return
    DS.store.getCacheInfo().then(function (info) {
      if (!document.body.contains(node)) return
      if (!info.available) {
        node.textContent = T('common.notAvailable')
        return
      }
      node.textContent = T('app.cacheInfo', {
        sessions: info.sessions,
        attachments: info.cachedAttachments || info.attachments,
        size: u.fmtBytes(info.bytes)
      })
    })
  }

  function openSettings(tab) {
    if (tab) state.settingsTab = tab
    renderSettings()
    openDialog(els.settingsDialog)
    var active = els.settingsTabs.querySelector('[data-tab="' + state.settingsTab + '"]')
    if (active) active.focus()
  }

  function resetAllSettings() {
    confirmAction({
      title: T('settings.resetAll'),
      message: T('settings.resetConfirm'),
      okLabel: T('common.reset')
    }).then(function (ok) {
      if (!ok) return
      DS.settings.reset()
      renderSettings()
      applyChromeTexts()
      toast(T('app.settingsReset'), 'success')
    })
  }

  function exportSettings() {
    var payload = { format: 'dsdata-settings', version: 1, settings: DS.settings.get() }
    u.download('dsdata-settings.json', JSON.stringify(payload, null, 2), 'application/json')
    toast(T('app.settingsExported'), 'success')
  }

  function importSettings() {
    var input = el('input', { type: 'file', accept: '.json,application/json' })
    input.addEventListener('change', function () {
      var file = input.files && input.files[0]
      if (!file) return
      var reader = new FileReader()
      reader.onload = function () {
        try {
          var parsed = JSON.parse(reader.result)
          var payload = parsed && parsed.settings ? parsed.settings : parsed
          if (!payload || typeof payload !== 'object') throw new Error('invalid')
          DS.settings.replace(payload)
          renderSettings()
          applyChromeTexts()
          toast(T('app.settingsImported'), 'success')
        } catch (e) {
          toast(T('app.invalidSettings'), 'error')
        }
      }
      reader.readAsText(file)
    })
    input.click()
  }

  function exportBackup() {
    try {
      var json = DS.store.exportBackup()
      if (!json) {
        toast(T('app.noData'), 'warn')
        return
      }
      var stamp = new Date().toISOString().slice(0, 10)
      u.download('dsdata-backup-' + stamp + '.json', json, 'application/json')
      toast(T('app.exportDataDone'), 'success')
    } catch (e) {
      console.error(e)
      toast(T('common.error'), 'error')
    }
  }

  function clearCacheFlow() {
    confirmAction({
      title: T('app.clearCache'),
      message: T('app.clearCacheConfirm'),
      okLabel: T('app.clearCache')
    }).then(function (ok) {
      if (!ok) return
      DS.store.clearCache().then(function () {
        state.data = null
        state.sessionId = null
        state.chatMounted = false
        state.statsMounted = false
        if (DS.chat && DS.chat.destroy) DS.chat.destroy()
        if (DS.stats && DS.stats.destroy) DS.stats.destroy()
        u.clear(els.chatRoot)
        u.clear(els.statsRoot)
        els.settingsTab = state.settingsTab
        syncViewVisibility()
        renderSettings()
        applyChromeTexts()
        toast(T('app.cacheCleared'), 'success')
        closeDialog(els.settingsDialog)
      })
    })
  }

  /* ------------------------------------------------------------- theme */

  function cycleTheme() {
    var next = DS.settings.cycleTheme()
    updateThemeButton()
    toast(T('app.theme') + ': ' + T('settings.opt.' + next), 'info')
  }

  /* ---------------------------------------------------------- file pick */

  function openFilePicker() {
    if (els.fileInput) {
      els.fileInput.value = ''
      els.fileInput.click()
    }
  }

  /* ------------------------------------------------------------- layout */

  function refreshLayout() {
    applyChromeTexts()
    if (state.view === 'stats' && state.data) renderStats()
    if (DS.settings) updateThemeButton()
  }

  /* --------------------------------------------------------------- boot */

  function bindEvents() {
    // Track how the user interacts so focus rings only appear for keyboard use.
    document.addEventListener(
      'pointerdown',
      function () {
        document.documentElement.setAttribute('data-input', 'pointer')
      },
      true
    )
    document.addEventListener(
      'keydown',
      function (ev) {
        if (ev.key === 'Tab' || ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowDown' || ev.key === 'Escape') {
          document.documentElement.setAttribute('data-input', 'keyboard')
        }
      },
      true
    )
    els.tabChat.addEventListener('click', function () {
      switchView('chat')
    })
    els.tabStats.addEventListener('click', function () {
      openStats('global')
    })
    els.btnSidebar.addEventListener('click', function () {
      if (els.sidebar.classList.contains('is-open')) closeSidebar()
      else openSidebar()
    })
    els.scrim.addEventListener('click', closeSidebar)
    els.btnTheme.addEventListener('click', cycleTheme)
    els.btnImport.addEventListener('click', openFilePicker)
    els.btnSettings.addEventListener('click', function () {
      openSettings()
    })
    els.fileInput.addEventListener('change', function () {
      var file = els.fileInput.files && els.fileInput.files[0]
      if (file) importFlow(file)
      els.fileInput.value = ''
    })
    els.searchInput.addEventListener(
      'input',
      u.debounce(function () {
        state.query = els.searchInput.value || ''
        renderSidebar()
      }, 120)
    )
    els.searchClear.addEventListener('click', function () {
      els.searchInput.value = ''
      state.query = ''
      els.searchInput.focus()
      renderSidebar()
    })
    els.sortSelect.addEventListener('change', function () {
      state.sort = els.sortSelect.value
      renderSidebar()
    })
    els.overlayCancel.addEventListener('click', function () {
      DS.store.cancelImport()
    })

    // welcome buttons
    els.welcome.querySelector('[data-act="pick"]').addEventListener('click', openFilePicker)
    els.welcome.querySelector('[data-act="demo"]').addEventListener('click', loadDemo)

    // drag & drop anywhere
    var dragDepth = 0
    window.addEventListener('dragenter', function (ev) {
      if (!ev.dataTransfer || Array.prototype.indexOf.call(ev.dataTransfer.types || [], 'Files') < 0) return
      ev.preventDefault()
      dragDepth++
      if (els.welcome && !els.welcome.hidden) els.welcome.querySelector('.dropzone').classList.add('is-over')
      if (els.dropHint && (!els.welcome || els.welcome.hidden)) els.dropHint.hidden = false
    })
    window.addEventListener('dragover', function (ev) {
      if (ev.dataTransfer) ev.preventDefault()
    })
    window.addEventListener('dragleave', function () {
      dragDepth = Math.max(0, dragDepth - 1)
      if (dragDepth === 0) {
        if (els.welcome) els.welcome.querySelector('.dropzone').classList.remove('is-over')
        if (els.dropHint) els.dropHint.hidden = true
      }
    })
    window.addEventListener('drop', function (ev) {
      ev.preventDefault()
      dragDepth = 0
      if (els.welcome) els.welcome.querySelector('.dropzone').classList.remove('is-over')
      if (els.dropHint) els.dropHint.hidden = true
      var files = ev.dataTransfer && ev.dataTransfer.files
      if (!files || !files.length) return
      var file = files[0]
      if (!/\.(zip|json)$/i.test(file.name)) {
        toast(T('app.unsupported'), 'warn')
        return
      }
      importFlow(file)
    })

    // settings tabs
    els.settingsTabs.addEventListener('click', function (ev) {
      var btn = ev.target.closest('button[data-tab]')
      if (!btn) return
      state.settingsTab = btn.dataset.tab
      renderSettings()
    })
    els.settingsDialog.addEventListener('cancel', function (ev) {
      ev.preventDefault()
      closeDialog(els.settingsDialog)
      setHash(state.view === 'stats' ? '#/stats' : '#/chat')
    })
    els.settingsDialog.addEventListener('close', function () {
      setHash(state.view === 'stats' ? '#/stats' : '#/chat')
    })
    els.settingsDone.addEventListener('click', function () {
      closeDialog(els.settingsDialog)
    })
    if (els.settingsClose) {
      els.settingsClose.addEventListener('click', function (ev) {
        ev.preventDefault()
        closeDialog(els.settingsDialog)
      })
    }
    // tap/click on the dimmed area around the sheet closes it
    els.settingsDialog.addEventListener('click', function (ev) {
      if (ev.target === els.settingsDialog) closeDialog(els.settingsDialog)
    })

    // i18n / settings reactivity
    unsubs.push(
      DS.i18n.onChange(function () {
        applyChromeTexts()
        if (els.settingsDialog.open) renderSettings()
      })
    )
    unsubs.push(
      DS.settings.onChange(function (payload) {
        updateThemeButton()
        if (els.settingsDialog.open && (payload.changed || []).indexOf('*') >= 0) renderSettings()
      })
    )
    unsubs.push(
      DS.store.onDataChange(function (ev) {
        if (ev.type === 'restored' || ev.type === 'imported') {
          afterImport(ev.data, ev.type)
        } else if (ev.type === 'cleared') {
          state.data = null
          state.sessionId = null
          syncViewVisibility()
          renderSidebar()
        }
      })
    )
    unsubs.push(
      DS.store.onProgress(function (info) {
        setImportProgress(info)
      })
    )

    // hash routing
    window.addEventListener('hashchange', function () {
      if (state.routeBusy) return
      route(true)
    })

    // responsive behaviour
    var mq = window.matchMedia('(max-width: 720px)')
    var onChange = function () {
      if (!mq.matches) {
        els.sidebar.classList.remove('is-open')
        els.scrim.hidden = true
        els.scrim.classList.remove('is-open')
        if (state.view === 'chat') els.sidebar.classList.remove('is-collapsed')
      } else if (state.view === 'stats') {
        els.sidebar.classList.remove('is-open')
      }
      setAttr(els.btnSidebar, 'aria-expanded', 'false')
      syncViewVisibility()
    }
    if (mq.addEventListener) mq.addEventListener('change', onChange)
    else if (mq.addListener) mq.addListener(onChange)

    // keyboard shortcuts
    document.addEventListener('keydown', function (ev) {
      var mod = ev.metaKey || ev.ctrlKey
      if (mod && (ev.key === ',' || ev.key === '，')) {
        ev.preventDefault()
        openSettings()
      } else if (mod && (ev.key === 'o' || ev.key === 'O')) {
        ev.preventDefault()
        openFilePicker()
      } else if (mod && ev.key === '1') {
        ev.preventDefault()
        switchView('chat')
      } else if (mod && ev.key === '2') {
        ev.preventDefault()
        openStats('global')
      } else if (mod && (ev.key === 'k' || ev.key === 'K')) {
        ev.preventDefault()
        if (els.searchInput.offsetParent) {
          els.searchInput.focus()
          els.searchInput.select()
        }
      } else if (ev.key === 'Escape') {
        if (els.settingsDialog.open) {
          closeDialog(els.settingsDialog)
        } else if (els.sidebar.classList.contains('is-open')) {
          closeSidebar()
        }
      }
    })

    window.addEventListener('beforeunload', function (ev) {
      if (importing) {
        ev.preventDefault()
        ev.returnValue = ''
      }
    })
  }

  function route(quiet) {
    var parsed = parseHash()
    if (!parsed) {
      if (state.view === 'stats') switchView('stats', { silentHash: true })
      else if (state.view === 'chat') setHash('#/chat')
      return
    }
    if (parsed.view === 'settings') {
      openSettings(parsed.tab || 'appearance')
      return
    }
    if (parsed.view === 'stats') {
      if (!quiet) state.routeBusy = true
      openStats(parsed.sessionId ? 'session' : 'global', parsed.sessionId)
      state.routeBusy = false
      return
    }
    state.routeBusy = true
    if (parsed.sessionId && DS.store.getSession(parsed.sessionId)) {
      openSession(parsed.sessionId, { silentHash: true })
    } else if (state.data && state.data.sessions.length) {
      var first = state.data.sessions[0]
      openSession(parsed.sessionId && String(parsed.sessionId) ? parsed.sessionId : first.id, { silentHash: true })
    } else {
      state.view = 'chat'
      syncViewVisibility()
    }
    state.routeBusy = false
  }

  function createSessionStatsFab() {
    if (!els.viewChat) return
    var fab = el('button', {
      class: 'ds-iconbtn ds-fab-chat-stats',
      id: 'btn-session-stats',
      type: 'button',
      title: T('app.sessionStats'),
      'aria-label': T('app.sessionStats'),
      hidden: true
    })
    fab.appendChild(icon('chart'))
    fab.addEventListener('click', function () {
      if (state.sessionId) openStats('session', state.sessionId)
    })
    els.viewChat.appendChild(fab)
    els.sessionStatsFab = fab
  }

  function cacheEls() {
    els.app = document.getElementById('app')
    els.sidebar = document.getElementById('sidebar')
    els.scrim = document.getElementById('scrim')
    els.sessionList = document.getElementById('session-list')
    els.sessionCount = document.getElementById('session-count')
    els.searchInput = document.getElementById('search-input')
    els.searchClear = document.getElementById('search-clear')
    els.sortSelect = document.getElementById('sort-select')
    els.viewChat = document.getElementById('view-chat')
    els.viewStats = document.getElementById('view-stats')
    els.chatRoot = document.getElementById('chat-root')
    els.statsRoot = document.getElementById('stats-root')
    els.statsEmpty = document.getElementById('stats-empty')
    els.welcome = document.getElementById('welcome')
    els.toasts = document.getElementById('toasts')
    els.overlay = document.getElementById('import-overlay')
    els.overlayPhase = document.getElementById('import-phase')
    els.overlayCounter = document.getElementById('import-counter')
    els.overlayProgress = document.getElementById('import-progress')
    els.overlayFill = document.getElementById('import-fill')
    els.overlayCancel = document.getElementById('import-cancel')
    els.fileInput = document.getElementById('file-input')
    els.dropHint = document.getElementById('drop-hint')
    els.tabChat = document.getElementById('tab-chat')
    els.tabStats = document.getElementById('tab-stats')
    els.tabChatLabel = document.getElementById('tab-chat-label')
    els.tabStatsLabel = document.getElementById('tab-stats-label')
    els.btnSidebar = document.getElementById('btn-sidebar')
    els.btnTheme = document.getElementById('btn-theme')
    els.btnImport = document.getElementById('btn-import')
    els.btnSettings = document.getElementById('btn-settings')
    els.brandName = document.getElementById('brand-name')
    els.brandSub = document.getElementById('brand-sub')
    els.settingsDialog = document.getElementById('settings-dialog')
    els.settingsBody = document.getElementById('settings-body')
    els.settingsTabs = document.getElementById('settings-tabs')
    els.settingsDone = document.getElementById('settings-done')
    els.settingsClose = document.getElementById('settings-close')
  }

  function buildSettingsDialog() {
    // structure exists in index.html; tabs are static
    var tabs = [
      ['appearance', 'settings.tabs.appearance'],
      ['chat', 'settings.tabs.chat'],
      ['stats', 'settings.tabs.stats'],
      ['data', 'settings.tabs.data'],
      ['about', 'settings.tabs.about']
    ]
    u.clear(els.settingsTabs)
    tabs.forEach(function (pair) {
      els.settingsTabs.appendChild(el('button', { type: 'button', role: 'tab', 'data-tab': pair[0], 'aria-selected': 'false', text: T(pair[1]) }))
    })
  }

  function boot() {
    cacheEls()
    createSessionStatsFab()
    DS.settings.init()
    buildSettingsDialog()
    bindEvents()
    applyChromeTexts()
    syncViewVisibility()

    if (!DS.store || !DS.store.init) {
      route(true)
      return
    }
    DS.store
      .init()
      .then(function (data) {
        if (data) {
          if (!state.data) {
            state.data = data
            afterImport(data)
          }
        } else {
          setText(els.sessionCount, T('app.noData'))
        }
        route(true)
      })
      .catch(function (e) {
        console.warn('store init failed', e)
        route(true)
      })
      .then(function () {
        document.documentElement.classList.add('is-ready')
      })
  }

  DS.app = {
    toast: toast,
    copyText: copyText,
    openSession: openSession,
    openStats: openStats,
    openSettings: openSettings,
    importFile: importFile,
    refreshLayout: refreshLayout,
    version: APP_VERSION,
    confirm: confirmAction
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }
})()
