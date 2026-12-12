/* util.js — small shared helpers for DSData.
 * Exposes window.DS.util. No dependencies besides the vendor libs already
 * loaded (marked / DOMPurify / highlight.js / KaTeX), guarded defensively.
 */
;(function () {
  'use strict'
  var DS = (window.DS = window.DS || {})
  var u = {}

  /* ---------------------------------------------------------------- DOM */

  u.$ = function (sel, root) {
    return (root || document).querySelector(sel)
  }
  u.$$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel))
  }

  u.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
  }

  /**
   * el('div', {class:'x', text:'hi', html:'<b>hi</b>', title:'t',
   *            dataset:{id:1}, style:{color:'red'}, aria-label:'x',
   *            onclick: fn}, [children | 'text'])
   * Attributes starting with "on" become event listeners; null/undefined/
   * false are skipped (boolean true renders as empty attribute).
   */
  u.el = function (tag, attrs, children) {
    var node = document.createElement(tag)
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var val = attrs[key]
        if (val == null || val === false) return
        if (key === 'class' || key === 'className') {
          node.className = val
        } else if (key === 'text') {
          node.textContent = val
        } else if (key === 'html') {
          node.innerHTML = val
        } else if (key === 'dataset') {
          Object.keys(val).forEach(function (k) {
            node.dataset[k] = val[k]
          })
        } else if (key === 'style' && typeof val === 'object') {
          Object.keys(val).forEach(function (k) {
            node.style.setProperty(k, val[k])
          })
        } else if (key.length > 2 && key.slice(0, 2) === 'on' && typeof val === 'function') {
          node.addEventListener(key.slice(2), val)
        } else if (val === true) {
          node.setAttribute(key, '')
        } else {
          node.setAttribute(key, val)
        }
      })
    }
    if (children != null) {
      ;(Array.isArray(children) ? children : [children]).forEach(function (child) {
        if (child == null || child === false) return
        node.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child)
      })
    }
    return node
  }

  u.frag = function (children) {
    var f = document.createDocumentFragment()
    ;(children || []).forEach(function (c) {
      if (c == null) return
      f.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)
    })
    return f
  }

  u.clear = function (node) {
    while (node && node.firstChild) node.removeChild(node.firstChild)
    return node
  }

  u.svg = function (paths, cls) {
    return (
      '<svg class="' + (cls || 'ds-icon') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      paths +
      '</svg>'
    )
  }

  var ICONS = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.4-4.4"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevronLeft: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
    chevronRight: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
    chevronDown: '<path d="M5.5 9.5L12 16l6.5-6.5"/>',
    chevronUp: '<path d="M5.5 14.5L12 8l6.5 6.5"/>',
    arrowUp: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    arrowDown: '<path d="M12 5v14M5.5 12.5L12 19l6.5-6.5"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 4h8A1.5 1.5 0 0 1 14.5 5.5V6"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
    upload: '<path d="M12 20V9M7.5 13.5L12 9l4.5 4.5"/><path d="M5 4.5h14"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7"/><path d="M10 10.5v6M14 10.5v6"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1.03z"/>',
    chat: '<path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.4-.66L4 20.5l1.16-4.6A8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 8.5 8.5z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-4.5-4.5L6 20.5"/>',
    file: '<path d="M14 3.5H7A2 2 0 0 0 5 5.5v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-10z"/><path d="M14 3.5v5h5"/>',
    link: '<path d="M10.5 13.5a4 4 0 0 0 5.66 0l2.5-2.5a4 4 0 1 0-5.66-5.66l-1 1"/><path d="M13.5 10.5a4 4 0 0 0-5.66 0l-2.5 2.5a4 4 0 1 0 5.66 5.66l1-1"/>',
    external: '<path d="M14 4.5h5.5V10M19.5 4.5L11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>',
    spark: '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/>',
    branch: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M18 10.5c0 3-3 3.5-6 3.5s-6 .5-6 3.5"/>',
    pin: '<path d="M9 4.5h6l-.8 4.3 3.3 3.2H6.5l3.3-3.2z"/><path d="M12 12v7.5"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.1"/>',
    alert: '<path d="M12 4L2.8 20h18.4z"/><path d="M12 9.5v4.5M12 17.3v.1"/>',
    database: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3V6"/><path d="M4.5 12v6c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
    monitor: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8 20.5h8M12 16.5v4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-13.8-5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 13.8 5L20 16"/><path d="M20 20v-4h-4"/>',
    filter: '<path d="M4 5.5h16l-6.2 7.3V19l-3.6-1.8v-4.4z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    expand: '<path d="M9 4.5H4.5V9M15 4.5h4.5V9M9 19.5H4.5V15M15 19.5h4.5V15"/>',
    collapse: '<path d="M4.5 9H9V4.5M19.5 9H15V4.5M4.5 15H9v4.5M19.5 15H15v4.5"/>',
    home: '<path d="M4 11l8-6.5 8 6.5"/><path d="M6 9.8V20h12V9.8"/>',
    brain: '<path d="M12 5.5a3 3 0 0 0-5.8 1.1A3.2 3.2 0 0 0 4 10a3.4 3.4 0 0 0 1 2.4A3 3 0 0 0 6.6 18H8a2 2 0 0 0 4 0V5.5z"/><path d="M12 5.5a3 3 0 0 1 5.8 1.1A3.2 3.2 0 0 1 20 10a3.4 3.4 0 0 1-1 2.4A3 3 0 0 1 17.4 18H16a2 2 0 0 1-4 0V5.5z"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.8 5.6 3.8 8.5S14.5 18 12 20.5c-2.5-2.5-3.8-5.6-3.8-8.5S9.5 6 12 3.5z"/>',
    layers: '<path d="M12 3.5L2.5 8.2 12 13l9.5-4.8z"/><path d="M2.5 12.5L12 17.3l9.5-4.8M2.5 16.8L12 21.6l9.5-4.8"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    bot: '<rect x="4" y="7" width="16" height="12.5" rx="3"/><path d="M12 3.5V7M8.5 12.5v.1M15.5 12.5v.1M9 16.5h6"/>'
  }

  u.svgIcon = function (name, cls) {
    var paths = ICONS[name]
    if (!paths) return ''
    return u.svg(paths, cls)
  }
  u.icon = function (name, cls) {
    var wrap = document.createElement('span')
    wrap.className = 'ds-icon-wrap ' + (cls || '')
    wrap.innerHTML = u.svgIcon(name, 'ds-icon')
    return wrap.firstChild || wrap
  }

  /* --------------------------------------------------------------- time */

  var LOCALES = { zh: 'zh-CN', en: 'en-US' }
  function locale() {
    var lang = (DS.i18n && DS.i18n.lang && DS.i18n.lang()) || 'zh'
    return LOCALES[lang] || 'zh-CN'
  }
  function toDate(ts) {
    if (ts == null || ts === '') return null
    if (ts instanceof Date) return isNaN(ts.getTime()) ? null : ts
    if (typeof ts === 'number') {
      var d = new Date(ts < 1e12 ? ts * 1000 : ts)
      return isNaN(d.getTime()) ? null : d
    }
    var str = String(ts)
    var d2 = new Date(str)
    if (isNaN(d2.getTime())) return null
    return d2
  }
  u.toDate = toDate

  var FMT = {}
  function dtf(style, localeOverride) {
    var key = style + '|' + (localeOverride || locale())
    if (FMT[key]) return FMT[key]
    var opts
    switch (style) {
      case 'date':
        opts = { year: 'numeric', month: 'short', day: 'numeric' }
        break
      case 'dateShort':
        opts = { year: 'numeric', month: 'numeric', day: 'numeric' }
        break
      case 'time':
        opts = { hour: '2-digit', minute: '2-digit' }
        break
      case 'datetime':
        opts = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
        break
      case 'month':
        opts = { year: 'numeric', month: 'short' }
        break
      case 'weekday':
        opts = { weekday: 'short' }
        break
      case 'hour':
        opts = { hour: '2-digit', minute: '2-digit' }
        break
      default:
        opts = { year: 'numeric', month: 'short', day: 'numeric' }
    }
    try {
      FMT[key] = new Intl.DateTimeFormat(localeOverride || locale(), opts)
    } catch (e) {
      FMT[key] = new Intl.DateTimeFormat('en-US', opts)
    }
    return FMT[key]
  }

  u.fmtDate = function (ts, style) {
    var d = toDate(ts)
    if (!d) return ''
    try {
      return dtf(style || 'date').format(d)
    } catch (e) {
      return d.toISOString().slice(0, 10)
    }
  }
  u.fmtDay = function (ts) {
    var d = toDate(ts)
    if (!d) return ''
    var y = d.getFullYear()
    var m = d.getMonth() + 1
    var day = d.getDate()
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day)
  }
  u.fmtRel = function (ts) {
    var d = toDate(ts)
    if (!d) return ''
    var diff = Math.round((d.getTime() - Date.now()) / 1000)
    var units = [
      ['year', 31536000],
      ['month', 2592000],
      ['week', 604800],
      ['day', 86400],
      ['hour', 3600],
      ['minute', 60]
    ]
    var chosen = ['now', 0]
    for (var i = 0; i < units.length; i++) {
      if (Math.abs(diff) >= units[i][1]) {
        chosen = [units[i][0], Math.round(diff / units[i][1])]
        break
      }
    }
    var t = DS.i18n && DS.i18n.t
    if (chosen[0] === 'now') return t ? t('common.relNow') : 'just now'
    var n = Math.abs(chosen[1])
    var key = 'common.rel' + chosen[0].charAt(0).toUpperCase() + chosen[0].slice(1)
    if (t) {
      var txt = t(key, { n: n })
      if (txt && txt !== key) return txt
    }
    try {
      return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(
        chosen[1] > 0 ? n : -n,
        chosen[0]
      )
    } catch (e) {
      return chosen[0] + ' ' + n
    }
  }

  /* -------------------------------------------------------------- format */

  var NFCache = {}
  function nf() {
    var key = locale()
    if (!NFCache[key]) NFCache[key] = new Intl.NumberFormat(key)
    return NFCache[key]
  }
  u.fmtNum = function (n) {
    if (n == null || isNaN(n)) return '0'
    return nf().format(n)
  }
  u.fmtTokens = function (n) {
    n = Number(n) || 0
    if (Math.abs(n) < 1000) return String(Math.round(n))
    if (Math.abs(n) < 1e6) return trimZero((n / 1000).toFixed(1)) + 'k'
    if (Math.abs(n) < 1e9) return trimZero((n / 1e6).toFixed(1)) + 'M'
    return trimZero((n / 1e9).toFixed(1)) + 'B'
  }
  function trimZero(s) {
    return String(s).replace(/\.0$/, '')
  }
  u.fmtCompact = function (n) {
    n = Number(n) || 0
    return u.fmtTokens(n)
  }
  u.fmtBytes = function (bytes) {
    bytes = Number(bytes) || 0
    var units = ['B', 'KB', 'MB', 'GB', 'TB']
    var i = 0
    while (bytes >= 1024 && i < units.length - 1) {
      bytes /= 1024
      i++
    }
    return (i === 0 ? Math.round(bytes) : trimZero(bytes.toFixed(bytes >= 100 ? 0 : 1))) + ' ' + units[i]
  }
  u.fmtDuration = function (sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0))
    var t = DS.i18n && DS.i18n.t
    var h = Math.floor(sec / 3600)
    var m = Math.floor((sec % 3600) / 60)
    var s = sec % 60
    if (h > 0) return t ? t('common.durHour', { h: h, m: m }) : h + 'h ' + m + 'm'
    if (m > 0) return t ? t('common.durMin', { m: m, s: s }) : m + 'm ' + s + 's'
    return t ? t('common.durSec', { s: s }) : s + 's'
  }
  u.pct = function (part, total, digits) {
    total = Number(total) || 0
    if (!total) return 0
    var v = (Number(part || 0) / total) * 100
    var d = digits == null ? 1 : digits
    return Number(v.toFixed(d))
  }
  u.clamp = function (v, min, max) {
    return Math.min(max, Math.max(min, v))
  }

  /* ------------------------------------------------------------- timing */

  u.debounce = function (fn, ms) {
    var timer = null
    var wrapped = function () {
      var args = arguments
      var ctx = this
      clearTimeout(timer)
      timer = setTimeout(function () {
        timer = null
        fn.apply(ctx, args)
      }, ms == null ? 150 : ms)
    }
    wrapped.cancel = function () {
      clearTimeout(timer)
      timer = null
    }
    return wrapped
  }
  u.throttle = function (fn, ms) {
    var last = 0
    var timer = null
    var pending = null
    return function () {
      var args = arguments
      var ctx = this
      var now = Date.now()
      pending = [args, ctx]
      if (now - last >= (ms == null ? 100 : ms)) {
        last = now
        fn.apply(ctx, args)
      } else if (!timer) {
        timer = setTimeout(function () {
          timer = null
          last = Date.now()
          if (pending) fn.apply(pending[1], pending[0])
          pending = null
        }, Math.max(10, (ms || 100) - (now - last)))
      }
    }
  }
  u.raf = function (fn) {
    var queued = false
    return function () {
      if (queued) return
      queued = true
      requestAnimationFrame(function () {
        queued = false
        fn()
      })
    }
  }
  u.nextTick = function () {
    return new Promise(function (resolve) {
      setTimeout(resolve, 0)
    })
  }

  /* ---------------------------------------------------------- markdown */

  var MATH_TOKEN = '\uE000MATH'
  var mathBlocks = []

  function stashMath(text) {
    mathBlocks = []
    function push(html) {
      mathBlocks.push(html)
      return MATH_TOKEN + (mathBlocks.length - 1) + '\uE001'
    }
    var patterns = [
      { re: /\$\$([\s\S]+?)\$\$/g, display: true },
      { re: /\\\[([\s\S]+?)\\\]/g, display: true }
    ]
    patterns.forEach(function (p) {
      text = text.replace(p.re, function (m, body) {
        return push(renderMath(body, p.display))
      })
    })
    // inline: \( ... \) and conservative $...$
    text = text.replace(/\\\(([\s\S]+?)\\\)/g, function (m, body) {
      return push(renderMath(body, false))
    })
    text = text.replace(/(^|[^\\$\w])\$([^\s$][^$\n]{0,300}?)\$(?=[^$\w]|$)/g, function (m, pre, body) {
      if (!/[\\^_{}]|\\[a-zA-Z]+/.test(body)) return m
      return pre + push(renderMath(body, false))
    })
    return text
  }

  function renderMath(body, display) {
    try {
      if (window.katex && window.katex.renderToString) {
        return window.katex.renderToString(body, {
          displayMode: !!display,
          throwOnError: false,
          strict: 'ignore',
          trust: false,
          output: 'html'
        })
      }
    } catch (e) {
      /* fall through */
    }
    return '<code>' + u.esc(body) + '</code>'
  }

  function highlightCodeBlocks(html) {
    if (!window.hljs) return html
    return html.replace(/<pre><code([^>]*)>([\s\S]*?)<\/code><\/pre>/g, function (m, attrs, code) {
      var langMatch = /language-([\w+#.-]+)/.exec(attrs)
      var lang = langMatch ? langMatch[1].toLowerCase() : ''
      var raw
      try {
        raw = decodeEntities(code)
      } catch (e) {
        return m
      }
      var out
      try {
        if (lang && window.hljs.getLanguage(lang)) {
          out = window.hljs.highlight(raw, { language: lang, ignoreIllegals: true }).value
        } else {
          out = window.hljs.highlightAuto(raw).value
        }
      } catch (e2) {
        return m
      }
      return (
        '<pre class="ds-code"><code class="hljs' +
        (lang ? ' language-' + lang : '') +
        '">' +
        out +
        '</code></pre>'
      )
    })
  }

  function decodeEntities(s) {
    return s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/g, "'")
      .replace(/&amp;/g, '&')
  }

  function linkHook() {
    if (!window.DOMPurify || DOMPurify.__dsHooked) return
    DOMPurify.__dsHooked = true
    DOMPurify.addHook('afterSanitizeAttributes', function (node) {
      if (node.tagName === 'A') {
        var href = node.getAttribute('href') || ''
        if (/^(https?:|mailto:)/i.test(href) && href.indexOf(location.origin) !== 0) {
          node.setAttribute('target', '_blank')
          node.setAttribute('rel', 'noopener noreferrer nofollow')
        }
        if (/^javascript:/i.test(href)) node.removeAttribute('href')
      }
      if (node.tagName === 'IMG') {
        node.setAttribute('loading', 'lazy')
        node.setAttribute('decoding', 'async')
      }
    })
    DOMPurify.addHook('uponSanitizeElement', function (node, data) {
      if (data.tagName === 'input' && node.getAttribute('type') === 'checkbox') {
        node.setAttribute('disabled', 'disabled')
      }
    })
  }
  linkHook()

  /** Markdown text -> sanitized HTML string. Falls back to escaped text. */
  u.md = function (text) {
    var raw = text == null ? '' : String(text)
    if (!raw) return ''
    try {
      var withMath = stashMath(raw)
      var html
      if (window.marked && typeof window.marked.parse === 'function') {
        html = window.marked.parse(withMath, {
          gfm: true,
          breaks: true,
          headerIds: false,
          mangle: false
        })
      } else {
        html = '<p>' + u.esc(withMath).replace(/\n/g, '<br>') + '</p>'
      }
      html = highlightCodeBlocks(html)
      if (window.DOMPurify) {
        html = window.DOMPurify.sanitize(html, {
          ADD_ATTR: ['target', 'rel', 'checked', 'disabled', 'colspan', 'rowspan'],
          FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
          FORBID_ATTR: ['onerror', 'onload', 'onclick', 'style']
        })
      }
      if (mathBlocks.length) {
        html = html.replace(new RegExp(MATH_TOKEN + '(\\d+)\\uE001', 'g'), function (m, i) {
          return mathBlocks[Number(i)] || ''
        })
      }
      return html
    } catch (e) {
      console.warn('markdown render failed', e)
      return '<p>' + u.esc(raw).replace(/\n/g, '<br>') + '</p>'
    }
  }

  u.text = function (s) {
    return u.esc(s).replace(/\n/g, '<br>')
  }

  /* --------------------------------------------------------- clipboard */

  u.copy = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text)
      })
    }
    return Promise.resolve(legacyCopy(text))
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      document.execCommand('copy')
    } catch (e) {
      /* ignore */
    }
    document.body.removeChild(ta)
  }

  u.download = function (name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' })
    var url = URL.createObjectURL(blob)
    var a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(function () {
      URL.revokeObjectURL(url)
    }, 3000)
  }

  /* ----------------------------------------------------------- storage */

  u.storage = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(key)
        return raw == null ? fallback : JSON.parse(raw)
      } catch (e) {
        return fallback
      }
    },
    set: function (key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value))
        return true
      } catch (e) {
        return false
      }
    },
    remove: function (key) {
      try {
        localStorage.removeItem(key)
      } catch (e) {
        /* ignore */
      }
    }
  }

  u.uid = function () {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
  }

  u.escapeRegExp = function (s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  /** Trigger a callback after the browser paints (or immediately as fallback). */
  u.afterPaint = function (fn) {
    if (window.requestAnimationFrame) requestAnimationFrame(function () {
      setTimeout(fn, 0)
    })
    else setTimeout(fn, 0)
  }

  u.media = function (query) {
    return window.matchMedia && window.matchMedia(query)
  }

  DS.util = u
})()
