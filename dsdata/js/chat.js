/*!
 * chat.js — 对话查看器视图（纯静态，无构建依赖）
 *
 * 对外接口：DS.chat = { mount(el), open(session, opts), refresh(), destroy(), scrollToMessage(id) }
 * 依赖：DS.util / DS.i18n / DS.settings / DS.store（均为可选，缺失时降级）
 * 设计约束：黑白灰 mdui 3 风格，只消费 base.css 的 --ds-* 变量；全部文本先转义再进 DOM。
 */
(function () {
  'use strict';

  var DS = (window.DS = window.DS || {});

  /* ------------------------------------------------------------------ *
   * 常量与状态
   * ------------------------------------------------------------------ */

  var BATCH_SIZE = 80;          // 每次「加载更早」的条数
  var BATCH_THRESHOLD = 150;    // 超过该条数才分批渲染
  var SEARCH_DELAY = 160;       // 搜索防抖
  var FLASH_MS = 1600;
  var MAX_MARKS = 1200;           // 高亮上限；超出时计数显示 n+
  var EMPTY_CFG = {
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
  };

  var state = freshState();

  function freshState() {
    return {
      root: null,
      head: null,
      titleEl: null,
      metaEl: null,
      chipsEl: null,
      searchbar: null,
      searchInput: null,
      searchCount: null,
      searchPrev: null,
      searchNext: null,
      searchToggle: null,
      scroller: null,
      list: null,
      fabTop: null,
      fabBottom: null,
      lightbox: null,
      lightboxImg: null,
      lightboxCap: null,
      lightboxClose: null,
      menu: null,
      live: null,
      session: null,
      path: [],
      choices: {},
      expanded: {},
      cfg: EMPTY_CFG,
      limit: 0,
      searchOpen: false,
      query: '',
      hits: [],
      hitsTruncated: false,
      hitIndex: -1,
      searchTimer: 0,
      timer: 0,
      pendingRefresh: false,
      fabRaf: 0,
      observer: null,
      unsubscribe: null,
      urlCache: Object.create(null),
      bound: false,
      returnFocus: null
    };
  }

  /* ------------------------------------------------------------------ *
   * 通用小工具（对 DS.util 的防御式包装）
   * ------------------------------------------------------------------ */

  function t(key, vars) {
    try {
      if (DS.i18n && typeof DS.i18n.t === 'function') return DS.i18n.t(key, vars);
    } catch (e) { /* noop */ }
    return key;
  }

  function el(tag, attrs, children) {
    if (DS.util && typeof DS.util.el === 'function') return DS.util.el(tag, attrs, children);
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    });
    if (children != null) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c == null) return;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      });
    }
    return node;
  }

  function ico(name, cls) {
    if (DS.util && typeof DS.util.icon === 'function') return DS.util.icon(name, cls);
    var span = document.createElement('span');
    span.className = 'ds-icon-wrap ' + (cls || '');
    span.setAttribute('aria-hidden', 'true');
    return span;
  }

  function escapeHtml(s) {
    if (DS.util && typeof DS.util.esc === 'function') return DS.util.esc(s);
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function plainHtml(s) {
    if (DS.util && typeof DS.util.text === 'function') return DS.util.text(s);
    return escapeHtml(s).replace(/\n/g, '<br>');
  }

  function toDate(ts) {
    if (ts == null || ts === '') return null;
    if (DS.util && typeof DS.util.toDate === 'function') {
      try { return DS.util.toDate(ts); } catch (e) { /* fallthrough */ }
    }
    if (typeof ts === 'number') return new Date(ts < 1e12 ? ts * 1000 : ts);
    var d = new Date(ts);
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtDate(ts, style) {
    if (ts == null || ts === '') return '';
    if (DS.util && typeof DS.util.fmtDate === 'function') {
      try { return DS.util.fmtDate(ts, style || 'datetime'); } catch (e) { /* fallthrough */ }
    }
    var d = toDate(ts);
    return d ? d.toLocaleString() : String(ts);
  }

  function fmtDay(ts) {
    if (ts == null || ts === '') return '';
    if (DS.util && typeof DS.util.fmtDay === 'function') {
      try { return DS.util.fmtDay(ts); } catch (e) { /* fallthrough */ }
    }
    var d = toDate(ts);
    if (!d) return '';
    var p = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function fmtRel(ts) {
    if (DS.util && typeof DS.util.fmtRel === 'function') {
      try { return DS.util.fmtRel(ts); } catch (e) { /* fallthrough */ }
    }
    return fmtDate(ts, 'datetime');
  }

  function fmtNum(n) {
    if (DS.util && typeof DS.util.fmtNum === 'function') {
      try { return DS.util.fmtNum(n); } catch (e) { /* fallthrough */ }
    }
    var num = Number(n);
    return isFinite(num) ? num.toLocaleString() : String(n);
  }

  function fmtTokens(n) {
    if (DS.util && typeof DS.util.fmtTokens === 'function') {
      try { return DS.util.fmtTokens(n); } catch (e) { /* fallthrough */ }
    }
    var num = Number(n) || 0;
    if (num >= 1e9) return trimZero(num / 1e9) + 'B';
    if (num >= 1e6) return trimZero(num / 1e6) + 'M';
    if (num >= 1e3) return trimZero(num / 1e3) + 'k';
    return String(Math.round(num));
  }

  function trimZero(n) {
    return String(Math.round(n * 10) / 10).replace(/\.0$/, '');
  }

  function fmtBytes(n) {
    if (DS.util && typeof DS.util.fmtBytes === 'function') {
      try { return DS.util.fmtBytes(n); } catch (e) { /* fallthrough */ }
    }
    var num = Number(n) || 0;
    if (num < 1024) return num + ' B';
    if (num < 1024 * 1024) return trimZero(num / 1024) + ' KB';
    if (num < 1024 * 1024 * 1024) return trimZero(num / 1048576) + ' MB';
    return trimZero(num / 1073741824) + ' GB';
  }

  function fmtDuration(sec) {
    if (DS.util && typeof DS.util.fmtDuration === 'function') {
      try { return DS.util.fmtDuration(sec); } catch (e) { /* fallthrough */ }
    }
    var s = Math.max(0, Math.round(Number(sec) || 0));
    if (s >= 3600) return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
    if (s >= 60) return Math.floor(s / 60) + 'm ' + (s % 60) + 's';
    return s + 's';
  }

  function truncate(str, max) {
    var s = String(str == null ? '' : str).replace(/\s+/g, ' ').trim();
    if (s.length <= max) return s;
    return s.slice(0, Math.max(0, max - 1)).replace(/\s+$/, '') + '…';
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function safeUrl(url) {
    if (!url) return null;
    var s = String(url).trim();
    if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
    if (/^\/\/[^\s"'<>]+$/.test(s)) return 'https:' + s;
    return null;
  }

  function hostLabel(url) {
    try {
      var parsed = new URL(url);
      return parsed.hostname.replace(/^www\./i, '');
    } catch (e) {
      return String(url);
    }
  }

  function shortUrl(url, max) {
    var s = String(url || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return truncate(s, max || 90);
  }

  function motionOn() {
    if (document.documentElement.getAttribute('data-motion') === 'off') return false;
    try {
      return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return true;
    }
  }

  function scrollBehavior() {
    return motionOn() ? 'smooth' : 'auto';
  }

  function toast(text, type) {
    if (!text) return;
    try {
      if (DS.app && typeof DS.app.toast === 'function') { DS.app.toast(text, type || 'info'); return; }
    } catch (e) { /* noop */ }
    if (typeof window.console !== 'undefined') window.console.info('[chat]', text);
  }

  function announce(text) {
    if (state.live) state.live.textContent = text || '';
  }

  function afterPaint(fn) {
    if (DS.util && typeof DS.util.afterPaint === 'function') return DS.util.afterPaint(fn);
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () { window.setTimeout(fn, 0); });
    } else {
      window.setTimeout(fn, 16);
    }
  }

  /* ------------------------------------------------------------------ *
   * 设置读取
   * ------------------------------------------------------------------ */

  function cfg() {
    var out = {};
    Object.keys(EMPTY_CFG).forEach(function (k) { out[k] = EMPTY_CFG[k]; });
    var s = null;
    try {
      if (DS.settings && typeof DS.settings.get === 'function') s = DS.settings.get();
    } catch (e) {
      s = null;
    }
    var chat = s && typeof s === 'object' ? s.chat : null;
    if (chat && typeof chat === 'object') {
      Object.keys(out).forEach(function (k) {
        if (chat[k] !== undefined && chat[k] !== null) out[k] = chat[k];
      });
    }
    return normalizeCfg(out);
  }

  function normalizeCfg(c) {
    if (['bubble', 'document', 'compact'].indexOf(c.viewMode) < 0) c.viewMode = 'bubble';
    if (['wrap', 'scroll'].indexOf(c.codeWrap) < 0) c.codeWrap = 'wrap';
    if (['auto', 'expanded', 'collapsed', 'hidden'].indexOf(c.showThinking) < 0) c.showThinking = 'auto';
    if (['show', 'collapsed', 'hidden'].indexOf(c.showTools) < 0) c.showTools = 'collapsed';
    if (['show', 'collapsed', 'hidden'].indexOf(c.showSearchResults) < 0) c.showSearchResults = 'collapsed';
    if (['inline', 'collapsed', 'hidden'].indexOf(c.showFiles) < 0) c.showFiles = 'inline';
    if (['absolute', 'relative', 'hidden'].indexOf(c.timeFormat) < 0) c.timeFormat = 'relative';
    c.fontSize = clamp(Number(c.fontSize) || 15, 12, 24);
    c.lineHeight = clamp(Number(c.lineHeight) || 1.7, 1.3, 2.4);
    c.expandLongText = Math.max(0, Number(c.expandLongText) || 0);
    ['showAvatars', 'showTokens', 'showBranchPager', 'markdown', 'showMessageActions'].forEach(function (k) {
      c[k] = !!c[k];
    });
    return c;
  }

  function applyCfg(c) {
    if (!state.root) return;
    var root = state.root;
    root.setAttribute('data-view', c.viewMode);
    root.setAttribute('data-code-wrap', c.codeWrap);
    root.setAttribute('data-files', c.showFiles);
    root.style.setProperty('--chat-fs', 'calc(15px * var(--ds-font-scale, 1) + ' + (c.fontSize - 15) + 'px)');
    root.style.setProperty('--chat-lh', String(c.lineHeight));
  }

  /* ------------------------------------------------------------------ *
   * 活动路径计算（不依赖 normalize.buildPath 的边界行为）
   * ------------------------------------------------------------------ */

  function nodeMap(session) {
    var map = Object.create(null);
    var nodes = session.nodes || [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i] && nodes[i].id != null) map[String(nodes[i].id)] = nodes[i];
    }
    return map;
  }

  function computePath(session, choices) {
    var byId = nodeMap(session);
    var roots = (session.roots || []).slice();
    var msgs = session.messages || [];
    var firstId = msgs.length ? msgs[0].id : null;
    var cursor = null;

    if (choices.__root__ != null) {
      for (var r = 0; r < roots.length; r++) {
        if (String(roots[r]) === String(choices.__root__)) { cursor = roots[r]; break; }
      }
    }
    if (cursor == null && firstId != null) {
      for (var r2 = 0; r2 < roots.length; r2++) {
        if (String(roots[r2]) === String(firstId)) { cursor = roots[r2]; break; }
      }
    }
    if (cursor == null) cursor = roots.length ? roots[roots.length - 1] : null;

    var path = [];
    var seen = Object.create(null);
    var guard = 0;
    while (cursor != null && guard++ < 5000) {
      var key = String(cursor);
      if (seen[key]) break;
      seen[key] = 1;
      var node = byId[key];
      if (!node) break;

      var parentId = node.parentId == null ? null : String(node.parentId);
      var siblings;
      if (parentId == null) {
        siblings = roots;
      } else {
        siblings = (session.children && session.children[parentId]) || [node.id];
      }
      var idx = -1;
      for (var s = 0; s < siblings.length; s++) {
        if (String(siblings[s]) === key) { idx = s; break; }
      }
      var copy = {};
      Object.keys(node).forEach(function (k) { copy[k] = node[k]; });
      copy.branch = siblings.length > 1 && idx >= 0
        ? { parentId: parentId, index: idx, count: siblings.length }
        : null;
      path.push(copy);

      var kids = (session.children && session.children[key]) || [];
      if (!kids.length) break;
      var chosen = choices[key];
      var next = null;
      if (chosen != null) {
        for (var c = 0; c < kids.length; c++) {
          if (String(kids[c]) === String(chosen)) { next = kids[c]; break; }
        }
      }
      cursor = next != null ? next : kids[kids.length - 1];
    }
    return path;
  }

  function seedChoices(session) {
    var choices = {};
    var msgs = session.messages || [];
    if (!msgs.length) return choices;
    var roots = (session.roots || []).map(String);
    if (roots.indexOf(String(msgs[0].id)) >= 0) choices.__root__ = msgs[0].id;
    for (var i = 1; i < msgs.length; i++) {
      if (msgs[i - 1] && msgs[i]) choices[String(msgs[i - 1].id)] = msgs[i].id;
    }
    return choices;
  }

  function indexOfMid(path, mid) {
    for (var i = 0; i < path.length; i++) {
      if (String(path[i].id) === String(mid)) return i;
    }
    return -1;
  }

  /* ------------------------------------------------------------------ *
   * 构建 DOM 外壳
   * ------------------------------------------------------------------ */

  function mount(container) {
    if (!container) return;
    if (state.root) destroy();
    state = freshState();
    state.cfg = cfg();

    var root = el('div', { class: 'chat-app', 'aria-label': t('chat.label') });
    state.root = root;

    /* 头部 */
    var head = el('header', { class: 'chat-head' });
    var headInner = el('div', { class: 'chat-head-inner' });
    var row = el('div', { class: 'chat-head-row' });
    state.titleEl = el('h2', { class: 'chat-title' });
    state.searchToggle = el('button', {
      class: 'ds-iconbtn ds-iconbtn--sm chat-head-btn',
      type: 'button',
      title: t('chat.search.open'),
      'aria-label': t('chat.search.open'),
      'aria-expanded': 'false',
      'aria-controls': 'chat-searchbar'
    }, [ico('search')]);
    row.appendChild(state.titleEl);
    row.appendChild(el('div', { class: 'chat-head-actions' }, [state.searchToggle]));
    state.metaEl = el('div', { class: 'chat-meta' });
    state.chipsEl = el('div', { class: 'chat-chips' });
    headInner.appendChild(row);
    headInner.appendChild(state.metaEl);
    headInner.appendChild(state.chipsEl);
    head.appendChild(headInner);
    state.head = head;

    /* 会话内搜索 */
    var searchbar = el('div', {
      class: 'chat-searchbar',
      id: 'chat-searchbar',
      role: 'search',
      hidden: true
    });
    var searchInner = el('div', { class: 'chat-search-inner' });
    var field = el('div', { class: 'chat-search-field' });
    field.appendChild(ico('search', 'chat-search-ico'));
    state.searchInput = el('input', {
      class: 'chat-search-input',
      type: 'search',
      'aria-label': t('chat.search.open'),
      title: t('chat.search.hint'),
      placeholder: t('chat.search.placeholder'),
      autocomplete: 'off',
      spellcheck: 'false'
    });
    state.searchCount = el('span', { class: 'chat-search-count', 'aria-live': 'polite' });
    field.appendChild(state.searchInput);
    field.appendChild(state.searchCount);
    searchInner.appendChild(field);
    state.searchPrev = el('button', {
      class: 'ds-iconbtn ds-iconbtn--sm chat-search-btn',
      type: 'button',
      title: t('chat.search.prev'),
      'aria-label': t('chat.search.prev'),
      disabled: true
    }, [ico('chevronUp')]);
    state.searchNext = el('button', {
      class: 'ds-iconbtn ds-iconbtn--sm chat-search-btn',
      type: 'button',
      title: t('chat.search.next'),
      'aria-label': t('chat.search.next'),
      disabled: true
    }, [ico('chevronDown')]);
    var searchClose = el('button', {
      class: 'ds-iconbtn ds-iconbtn--sm chat-search-btn',
      type: 'button',
      title: t('chat.search.close'),
      'aria-label': t('chat.search.close')
    }, [ico('close')]);
    searchInner.appendChild(state.searchPrev);
    searchInner.appendChild(state.searchNext);
    searchInner.appendChild(searchClose);
    searchbar.appendChild(searchInner);
    state.searchbar = searchbar;

    /* 滚动区 */
    var scroller = el('div', {
      class: 'chat-scroll',
      role: 'region',
      tabindex: '0',
      'aria-label': t('chat.scroll.region')
    });
    var list = el('div', { class: 'chat-list', role: 'feed', 'aria-busy': 'false' });
    state.scroller = scroller;
    state.list = list;
    scroller.appendChild(list);

    /* 回到顶部/底部 */
    var fabs = el('div', { class: 'chat-fabs' });
    state.fabTop = el('button', {
      class: 'chat-fab', type: 'button',
      title: t('chat.scroll.top'), 'aria-label': t('chat.scroll.top')
    }, [ico('arrowUp')]);
    state.fabBottom = el('button', {
      class: 'chat-fab', type: 'button',
      title: t('chat.scroll.bottom'), 'aria-label': t('chat.scroll.bottom')
    }, [ico('arrowDown')]);
    fabs.appendChild(state.fabTop);
    fabs.appendChild(state.fabBottom);

    /* 图片大图 */
    var lightbox = el('div', {
      class: 'chat-lightbox',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': t('chat.image.view'),
      hidden: true
    });
    state.lightboxImg = el('img', { class: 'chat-lightbox-img', alt: '' });
    state.lightboxCap = el('figcaption', { class: 'chat-lightbox-cap' });
    var fig = el('figure', { class: 'chat-lightbox-fig' }, [state.lightboxImg, state.lightboxCap]);
    state.lightboxClose = el('button', {
      class: 'chat-lightbox-close', type: 'button',
      title: t('chat.image.close'), 'aria-label': t('chat.image.close')
    }, [ico('close')]);
    fig.appendChild(state.lightboxClose);
    lightbox.appendChild(fig);
    state.lightbox = lightbox;

    state.live = el('div', { class: 'visually-hidden', 'aria-live': 'polite' });

    root.appendChild(head);
    root.appendChild(searchbar);
    root.appendChild(scroller);
    root.appendChild(fabs);
    root.appendChild(lightbox);
    root.appendChild(state.live);

    container.appendChild(root);
    bind();
    initObserver();
    renderAll(state.cfg);
  }

  /* ------------------------------------------------------------------ *
   * 事件绑定
   * ------------------------------------------------------------------ */

  function bind() {
    var root = state.root;
    state.bound = true;

    state.searchToggle.addEventListener('click', function () {
      if (state.searchOpen) closeSearch(false);
      else openSearch(true);
    });

    var searchClose = state.searchbar.querySelector('.chat-search-btn:last-child');
    if (searchClose) {
      searchClose.addEventListener('click', function () { closeSearch(true); });
    }

    state.searchPrev.addEventListener('click', function () { gotoHit(-1); });
    state.searchNext.addEventListener('click', function () { gotoHit(1); });

    state.searchInput.addEventListener('input', function () {
      var q = state.searchInput.value.trim();
      if (q === state.query) {
        if (!q) { state.hits = []; state.hitIndex = -1; clearMarks(); updateSearchCount(); }
        return;
      }
      state.query = q;
      scheduleSearch();
    });

    state.searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (state.searchTimer) { clearTimeout(state.searchTimer); state.searchTimer = 0; }
        if (!state.query || state.query !== state.searchInput.value.trim()) {
          state.query = state.searchInput.value.trim();
          applySearch();
        }
        if (state.hits.length) gotoHit(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeSearch(true);
      }
    });

    state.scroller.addEventListener('scroll', function () {
      if (state.fabRaf) return;
      var raf = window.requestAnimationFrame || function (cb) { return window.setTimeout(cb, 16); };
      state.fabRaf = raf(function () {
        state.fabRaf = 0;
        updateFabs();
      });
      if (state.menu) closeCopyMenu();
    }, { passive: true });

    state.fabTop.addEventListener('click', function () {
      state.scroller.scrollTo ? state.scroller.scrollTo({ top: 0, behavior: scrollBehavior() }) : (state.scroller.scrollTop = 0);
    });
    state.fabBottom.addEventListener('click', function () { scrollToBottom(scrollBehavior()); });

    state.lightboxClose.addEventListener('click', function () { closeLightbox(); });
    state.lightbox.addEventListener('click', function (e) {
      if (e.target === state.lightbox || e.target === state.lightbox.querySelector('.chat-lightbox-fig')) closeLightbox();
    });

    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (state.lightbox && !state.lightbox.hidden) { e.preventDefault(); closeLightbox(); return; }
      if (state.menu) { e.preventDefault(); closeCopyMenu(); return; }
      if (state.searchOpen) { e.preventDefault(); closeSearch(true); }
    });

    document.addEventListener('keydown', onDocumentKeydown);

    if (DS.settings && typeof DS.settings.onChange === 'function') {
      try {
        state.unsubscribe = DS.settings.onChange(function (payload) {
          var changed = payload && payload.changed;
          var affects = !changed || changed.length === 0 || changed.some(function (p) {
            return p === 'chat' || String(p).indexOf('chat.') === 0 || p === 'language';
          });
          if (!affects) return;
          state.pendingRefresh = true;
          scheduleRefresh();
        });
      } catch (e) { /* noop */ }
    }
  }

  function onDocumentKeydown(e) {
    if (!isVisible()) return;
    if (e.key === 'Escape') {
      if (state.lightbox && !state.lightbox.hidden) { e.preventDefault(); closeLightbox(); return; }
      if (state.menu) { e.preventDefault(); closeCopyMenu(); return; }
      if (state.searchOpen) { e.preventDefault(); closeSearch(true); return; }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'f' || e.key === 'F')) {
      if (!state.session) return;
      e.preventDefault();
      if (state.searchOpen) {
        state.searchInput.focus();
        state.searchInput.select();
      } else {
        openSearch(true);
      }
    }
  }

  function isVisible() {
    var root = state.root;
    if (!root || !root.isConnected) return false;
    var rect = root.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function scheduleRefresh() {
    if (state.timer) return;
    state.timer = window.setTimeout(function () {
      state.timer = 0;
      if (!state.pendingRefresh) return;
      state.pendingRefresh = false;
      refresh();
    }, 140);
  }

  function initObserver() {
    if (!window.IntersectionObserver || !state.scroller) return;
    try {
      state.observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var target = entry.target;
          state.observer.unobserve(target);
          if (typeof target._chatLoad === 'function') target._chatLoad();
        });
      }, { root: state.scroller, rootMargin: '320px 0px' });
    } catch (e) {
      state.observer = null;
    }
  }

  /* ------------------------------------------------------------------ *
   * 生命周期
   * ------------------------------------------------------------------ */

  function open(session, opts) {
    if (!state.root) return;
    opts = opts || {};

    closeCopyMenu();
    if (state.lightbox && !state.lightbox.hidden) closeLightbox();

    state.expanded = {};
    state.limit = 0;
    state.searchOpen = false;
    state.searchbar.hidden = true;
    state.searchToggle.setAttribute('aria-expanded', 'false');
    state.root.classList.remove('is-searching');
    state.query = '';
    state.searchInput.value = '';
    state.hits = [];
    state.hitIndex = -1;
    clearMarks();
    updateSearchCount();

    if (!session) {
      state.session = null;
      state.path = [];
      state.choices = {};
      renderAll(cfg());
      return;
    }

    state.session = session;
    state.choices = seedChoices(session);
    renderAll(cfg());

    var target = opts.messageId || opts.id || null;
    if (!target) {
      var match = /^#m-(.+)$/.exec(window.location.hash || '');
      if (match) {
        try { target = decodeURIComponent(match[1]); } catch (e) { target = match[1]; }
      }
    }

    if (target) {
      if (scrollToMessage(String(target)) !== false) return;
    }
    if (opts.scroll === 'top') {
      state.scroller.scrollTop = 0;
    } else if (opts.scroll !== false) {
      scrollToBottom('auto');
    }
  }

  function refresh() {
    if (!state.root) return;
    if (!state.session) {
      renderAll(cfg());
      return;
    }
    var anchor = captureAnchor();
    renderAll(cfg());
    restoreAnchor(anchor);
    updateFabs();
    // 搜索高亮在重绘后会丢失：保持查询并重新应用，命中计数继续有效
    if (state.searchOpen && state.query) scheduleSearch();
  }

  function destroy() {
    if (!state.root) return;
    state.bound = false;
    if (state.unsubscribe) {
      try { state.unsubscribe(); } catch (e) { /* noop */ }
    }
    if (state.timer) { window.clearTimeout(state.timer); state.timer = 0; }
    if (state.searchTimer) { window.clearTimeout(state.searchTimer); state.searchTimer = 0; }
    if (state.observer) { try { state.observer.disconnect(); } catch (e) { /* noop */ } }
    // 释放懒加载附件创建过的 ObjectURL，避免反复切换会话时泄漏
    Object.keys(state.urlCache).forEach(function (path) {
      var p = state.urlCache[path];
      if (p && typeof p.then === 'function') {
        p.then(function (url) {
          if (url && /^blob:/.test(url)) { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } }
        }).catch(function () { /* noop */ });
      }
    });
    document.removeEventListener('keydown', onDocumentKeydown);
    closeCopyMenu();
    if (state.root.parentNode) state.root.parentNode.removeChild(state.root);
    state = freshState();
  }

  /* ------------------------------------------------------------------ *
   * 整体渲染
   * ------------------------------------------------------------------ */

  function renderAll(c) {
    if (!state.root) return;
    state.cfg = c;
    applyCfg(c);

    if (!state.session) {
      state.path = [];
      state.head.hidden = true;
      state.searchbar.hidden = true;
      state.list.innerHTML = '';
      state.list.appendChild(emptyNode('none'));
      updateFabs();
      return;
    }

    state.head.hidden = false;
    state.path = computePath(state.session, state.choices);

    var n = state.path.length;
    if (!state.limit) state.limit = n > BATCH_THRESHOLD ? BATCH_SIZE : n;
    if (n <= BATCH_THRESHOLD) state.limit = n;
    state.limit = clamp(state.limit, 0, n);

    renderHeader(c);
    renderList(c);
    syncInteractive();
  }

  function syncInteractive() {
    if (state.searchOpen && state.query) applySearch();
    else updateSearchCount();
    updateFabs();
  }

  function renderHeader(c) {
    var s = state.session;
    var title = s.title == null ? '' : String(s.title).trim();
    state.titleEl.textContent = title || t('chat.untitled');
    state.titleEl.title = title || t('chat.untitled');
    state.titleEl.classList.toggle('is-untitled', !title);

    state.metaEl.innerHTML = '';
    var meta = [];
    var when = s.updatedAt || s.createdAt;
    if (when) meta.push(fmtDate(when, 'date'));
    var msgText = t('chat.meta.messages', { n: fmtNum(state.path.length) });
    var total = Number(s.totalMessageCount || s.messageCount || 0);
    if (total > state.path.length) msgText = t('chat.meta.messagesTotal', { n: fmtNum(state.path.length), total: fmtNum(total) });
    meta.push(msgText);

    var tokens = totalTokens(state.path);
    if (tokens > 0) meta.push(t('chat.meta.tokens', { n: fmtTokens(tokens) }));

    meta.forEach(function (part) {
      state.metaEl.appendChild(el('span', { class: 'chat-meta-item', text: String(part) }));
    });
    state.metaEl.hidden = meta.length === 0;

    state.chipsEl.innerHTML = '';
    var chips = headerChips(state.path);
    if (chips.length) {
      chips.forEach(function (chip) {
        state.chipsEl.appendChild(el('span', {
          class: 'chat-chip' + (chip.warn ? ' chat-chip-warn' : ''),
          title: chip.title || chip.text
        }, [ico(chip.icon), el('span', { text: chip.text })]));
      });
      state.chipsEl.hidden = false;
    } else {
      state.chipsEl.hidden = true;
    }
  }

  function totalTokens(path) {
    var sum = 0;
    var last = 0;
    for (var i = 0; i < path.length; i++) {
      var m = path[i];
      if (m && Number(m.tokenDelta) > 0) sum += Number(m.tokenDelta);
      if (m && Number(m.tokens) > 0) last = Number(m.tokens);
    }
    return Math.max(sum, last);
  }

  function headerChips(path) {
    var s = state.session;
    var chips = [];
    var filtered = 0;
    var incomplete = 0;
    for (var i = 0; i < path.length; i++) {
      if (path[i].status === 'CONTENT_FILTER') filtered++;
      if (path[i].status === 'INCOMPLETE') incomplete++;
    }
    var thinking = Number(s.thinkingCount || 0);
    if (!thinking) {
      for (var h = 0; h < path.length; h++) if (path[h].thinking) thinking++;
    }
    if (thinking > 0) chips.push({ icon: 'brain', text: t('chat.chip.thinking', { n: fmtNum(thinking) }) });
    var searches = Number(s.searches || 0) + Number(s.imageSearches || 0);
    if (searches > 0) chips.push({ icon: 'search', text: t('chat.chip.search', { n: fmtNum(searches) }) });
    var files = Number(s.fileCount || 0);
    if (files > 0) chips.push({ icon: 'file', text: t('chat.chip.files', { n: fmtNum(files) }) });
    var branches = Number(s.branchCount || 0);
    if (branches > 0) chips.push({ icon: 'branch', text: t('chat.chip.branches', { n: fmtNum(branches) }), title: t('chat.chip.branchesTitle') });
    if (filtered > 0) chips.push({ icon: 'filter', text: t('chat.chip.filtered', { n: fmtNum(filtered) }), warn: true });
    if (incomplete > 0) chips.push({ icon: 'alert', text: t('chat.chip.incomplete', { n: fmtNum(incomplete) }), warn: true });
    return chips;
  }

  function renderList(c) {
    if (!state.list) return;
    var path = state.path;
    var frag = document.createDocumentFragment();

    if (!path.length) {
      frag.appendChild(emptyNode('empty'));
      state.list.innerHTML = '';
      state.list.appendChild(frag);
      return;
    }

    var start = Math.max(0, path.length - state.limit);
    if (start > 0) {
      var earlier = el('button', { class: 'chat-load-earlier', type: 'button' }, [
        ico('chevronUp'),
        el('span', { text: t('chat.loadEarlier') }),
        el('span', { class: 'chat-load-earlier-n', text: t('chat.loadEarlier.remaining', { n: fmtNum(start) }) })
      ]);
      earlier.addEventListener('click', loadEarlier);
      frag.appendChild(earlier);
    }

    var day = null;
    for (var i = start; i < path.length; i++) {
      var m = path[i];
      var key = m.createdAt ? fmtDay(m.createdAt) : '';
      if (key && key !== day) {
        day = key;
        frag.appendChild(el('div', { class: 'chat-day', role: 'separator' }, [
          el('span', { class: 'chat-day-line', 'aria-hidden': 'true' }),
          el('span', { class: 'chat-day-label', text: key }),
          el('span', { class: 'chat-day-line', 'aria-hidden': 'true' })
        ]));
      }
      frag.appendChild(renderMessage(m, c));
    }

    state.list.innerHTML = '';
    state.list.appendChild(frag);
  }

  function loadEarlier() {
    if (!state.session) return;
    var anchor = captureAnchor();
    state.limit = clamp(state.limit + BATCH_SIZE, 0, state.path.length);
    renderList(state.cfg);
    restoreAnchor(anchor);
    syncInteractive();
    announce(t('chat.loadEarlier.done', { n: fmtNum(state.limit) }));
  }

  function emptyNode(kind) {
    var title, hint;
    if (kind === 'none') {
      title = t('chat.empty.title');
      hint = t('chat.empty.hint');
    } else {
      title = t('chat.empty.session');
      hint = t('chat.empty.sessionHint');
    }
    return el('div', { class: 'chat-empty' }, [
      ico('chat', 'chat-empty-ico'),
      el('p', { class: 'chat-empty-title', text: title }),
      el('p', { class: 'chat-empty-hint', text: hint })
    ]);
  }

  /* ------------------------------------------------------------------ *
   * 单条消息
   * ------------------------------------------------------------------ */

  function renderMessage(m, c) {
    var isUser = m.role === 'user';
    var mid = String(m.id);
    var article = el('article', {
      class: 'chat-msg ' + (isUser ? 'chat-msg-user' : 'chat-msg-assistant'),
      id: 'm-' + mid,
      'data-mid': mid,
      tabindex: '-1',
      'aria-label': (isUser ? t('chat.role.user') : t('chat.role.assistant'))
    });

    var row = el('div', { class: 'chat-msg-row' });
    var main = el('div', { class: 'chat-msg-main' });

    if (c.showAvatars && !isUser) row.appendChild(avatar(false));

    var head = el('div', { class: 'chat-msg-head' });
    head.appendChild(el('span', { class: 'chat-role', text: isUser ? t('chat.role.user') : t('chat.role.assistant') }));

    if (m.createdAt && c.timeFormat !== 'hidden') {
      var dt = toDate(m.createdAt);
      head.appendChild(el('time', {
        class: 'chat-time',
        datetime: dt ? dt.toISOString() : '',
        title: fmtDate(m.createdAt, 'datetime'),
        text: c.timeFormat === 'absolute' ? fmtDate(m.createdAt, 'time') : fmtRel(m.createdAt)
      }));
    }

    if (c.showTokens && Number(m.tokens) > 0) {
      var delta = Number(m.tokenDelta) > 0 ? Number(m.tokenDelta) : 0;
      var tokenTitle = delta
        ? t('chat.tokens.titleDelta', { n: fmtNum(m.tokens), delta: fmtNum(delta) })
        : t('chat.tokens.title', { n: fmtNum(m.tokens) });
      head.appendChild(el('span', { class: 'chat-tokens', title: tokenTitle }, [
        ico('chart', 'chat-tokens-ico'),
        el('span', { text: delta ? '+' + fmtTokens(delta) : fmtTokens(m.tokens) })
      ]));
    }

    if (m.status === 'CONTENT_FILTER') {
      head.appendChild(badge('filter', t('chat.filter.badge')));
    } else if (m.status === 'INCOMPLETE') {
      head.appendChild(badge('alert', t('chat.incomplete.badge')));
    }

    if (c.showBranchPager && m.branch && m.branch.count > 1) {
      head.appendChild(branchPager(m, mid));
    }

    if (c.showMessageActions) head.appendChild(messageActions(m, mid));

    main.appendChild(head);

    var zone = el('div', { class: 'chat-zone' });
    var visualCount = 0;

    if (!isUser) {
      if (m.thinking && c.showThinking !== 'hidden') {
        zone.appendChild(thinkingBlock(m, mid, c));
        visualCount++;
      }
      if (m.toolCalls && m.toolCalls.length && c.showTools !== 'hidden') {
        zone.appendChild(toolsBlock(m, mid, c));
        visualCount++;
      }
    }

    if (isUser && m.files && m.files.length && c.showFiles !== 'hidden') {
      zone.appendChild(filesBlock(m, mid, c));
      visualCount++;
    }

    if (m.status === 'CONTENT_FILTER') {
      zone.appendChild(notice('filter', t('chat.filter.notice')));
      visualCount++;
    }

    if (m.text) {
      var textNode = textBlock(m, mid, isUser, c);
      if (textNode) { zone.appendChild(textNode); visualCount++; }
    }

    if (!isUser && m.files && m.files.length && c.showFiles !== 'hidden') {
      zone.appendChild(filesBlock(m, mid, c));
      visualCount++;
    }

    if (m.status === 'INCOMPLETE') {
      zone.appendChild(notice('incomplete', t('chat.incomplete.notice')));
      visualCount++;
    }

    if (m.risks && m.risks.length) {
      var riskNode = risksBlock(m);
      if (riskNode) { zone.appendChild(riskNode); visualCount++; }
    }

    if (!visualCount) {
      zone.appendChild(el('p', { class: 'chat-msg-empty', text: t('chat.msg.empty') }));
    }

    main.appendChild(zone);
    row.appendChild(main);
    article.appendChild(row);

    return article;
  }

  function avatar(isUser) {
    return el('span', {
      class: 'chat-avatar ' + (isUser ? 'chat-avatar-user' : 'chat-avatar-assistant'),
      'aria-hidden': 'true'
    }, [ico(isUser ? 'user' : 'bot')]);
  }

  function badge(icon, text) {
    return el('span', { class: 'chat-badge', title: text }, [
      ico(icon, 'chat-badge-ico'),
      el('span', { text: text })
    ]);
  }

  function branchPager(m, mid) {
    var index = m.branch.index;
    var count = m.branch.count;
    var prev = el('button', {
      class: 'chat-branch-btn', type: 'button',
      title: t('chat.branch.prev'), 'aria-label': t('chat.branch.prev')
    }, [ico('chevronLeft')]);
    var next = el('button', {
      class: 'chat-branch-btn', type: 'button',
      title: t('chat.branch.next'), 'aria-label': t('chat.branch.next')
    }, [ico('chevronRight')]);
    if (index <= 0) prev.disabled = true;
    if (index >= count - 1) next.disabled = true;
    prev.addEventListener('click', function () { navigateBranch(m, -1, mid); });
    next.addEventListener('click', function () { navigateBranch(m, 1, mid); });
    return el('span', { class: 'chat-branch', 'data-mid': mid }, [
      prev,
      el('span', { class: 'chat-branch-label', text: (index + 1) + ' / ' + count }),
      next
    ]);
  }

  function navigateBranch(m, dir, mid) {
    if (!state.session) return;
    var path = state.path;
    var idx = indexOfMid(path, mid);
    if (idx < 0) return;
    var node = path[idx];
    var parentId = node.parentId == null ? null : String(node.parentId);
    var kids = parentId == null
      ? (state.session.roots || [])
      : ((state.session.children && state.session.children[parentId]) || []);
    if (kids.length < 2) return;
    var cur = String(node.id);
    var curPos = -1;
    for (var i = 0; i < kids.length; i++) {
      if (String(kids[i]) === cur) { curPos = i; break; }
    }
    if (curPos < 0) return;
    var nextPos = curPos + dir;
    if (nextPos < 0 || nextPos >= kids.length) return;
    var key = parentId == null ? '__root__' : parentId;
    state.choices[key] = kids[nextPos];
    state.expanded = {};
    state.limit = 0;
    renderAll(cfg());
    afterPaint(function () {
      scrollToMessage(String(kids[nextPos]));
    });
    announce(t('chat.branch.changed', { index: nextPos + 1, count: kids.length }));
  }

  function messageActions(m, mid) {
    var wrap = el('div', { class: 'chat-actions', role: 'group', 'aria-label': t('chat.msg.copy') });
    var btn = el('button', {
      class: 'chat-act', type: 'button',
      title: t('chat.msg.copy'), 'aria-label': t('chat.msg.copy'),
      'aria-haspopup': 'menu', 'aria-expanded': 'false'
    }, [ico('copy')]);
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (state.menu && state.menu._src === btn) { closeCopyMenu(); return; }
      openCopyMenu(btn, m);
    });
    wrap.appendChild(btn);
    return wrap;
  }

  /* ------------------------------------------------------------------ *
   * 正文 / THINK / 工具 / 附件 / 状态
   * ------------------------------------------------------------------ */

  function safeHtml(text, c) {
    if (!text) return '';
    if (!c.markdown) return plainHtml(text);
    if (DS.util && typeof DS.util.md === 'function') {
      try {
        var out = DS.util.md(text);
        if (out && typeof out === 'object') return String(out.html || '');
        if (typeof out === 'string') return out;
      } catch (e) { /* fallthrough */ }
    }
    return plainHtml(text);
  }

  function enhanceMd(scope) {
    var images = scope.querySelectorAll('img');
    for (var i = 0; i < images.length; i++) {
      var img = images[i];
      var src = img.getAttribute('src') || '';
      if (/^(data:|blob:)/i.test(src)) continue;
      var alt = img.getAttribute('alt') || '';
      var valid = safeUrl(src);
      var blocked;
      if (valid) {
        blocked = el('a', {
          class: 'chat-img-blocked', href: valid,
          target: '_blank', rel: 'noopener noreferrer nofollow', title: src
        }, [ico('image'), el('span', { text: alt || hostLabel(valid) })]);
      } else {
        blocked = el('span', { class: 'chat-img-blocked', title: src }, [
          ico('image'), el('span', { text: alt || t('chat.md.imageBlocked') })
        ]);
      }
      if (img.parentNode) img.parentNode.replaceChild(blocked, img);
    }
    var links = scope.querySelectorAll('a[href]');
    for (var j = 0; j < links.length; j++) {
      var url = safeUrl(links[j].getAttribute('href'));
      if (!url) {
        links[j].removeAttribute('href');
        continue;
      }
      links[j].setAttribute('href', url);
      links[j].setAttribute('target', '_blank');
      links[j].setAttribute('rel', 'noopener noreferrer nofollow');
    }
  }

  function textBlock(m, mid, isUser, c) {
    var text = String(m.text || '');
    if (!text) return null;
    var threshold = Number(c.expandLongText) || 0;
    var clipped = threshold > 0 && text.length > threshold;
    var expandedKey = 'long:' + mid;
    var expanded = !!state.expanded[expandedKey];

    var content = el('div', {
      class: 'chat-content' + (clipped && !expanded ? ' is-clipped' : '')
    });
    var body = el('div', { class: 'chat-body chat-md', html: safeHtml(text, c) });
    enhanceMd(body);
    content.appendChild(body);
    var fade = null;
    if (clipped) {
      fade = el('div', { class: 'chat-clip-fade', 'aria-hidden': 'true' });
      fade.hidden = expanded;
      content.appendChild(fade);
    }

    var block = el('div', { class: 'chat-content-block' }, [content]);

    if (clipped) {
      var btn = el('button', {
        class: 'chat-expand',
        type: 'button',
        'aria-expanded': expanded ? 'true' : 'false'
      }, [ico(expanded ? 'chevronUp' : 'chevronDown'), el('span', { text: expanded ? t('chat.collapse') : t('chat.expand') })]);
      btn.addEventListener('click', function () {
        var nextExpanded = content.classList.contains('is-clipped');
        state.expanded[expandedKey] = nextExpanded;
        content.classList.toggle('is-clipped', !nextExpanded);
        if (fade) fade.hidden = nextExpanded;
        btn.setAttribute('aria-expanded', nextExpanded ? 'true' : 'false');
        btn.innerHTML = '';
        btn.appendChild(ico(nextExpanded ? 'chevronUp' : 'chevronDown'));
        btn.appendChild(el('span', { text: nextExpanded ? t('chat.collapse') : t('chat.expand') }));
      });
      block.appendChild(btn);
    }

    if (isUser) block.classList.add('chat-content-block-user');
    return block;
  }

  function thinkingBlock(m, mid, c) {
    var key = 'think:' + mid;
    var open;
    if (state.expanded[key] !== undefined) open = !!state.expanded[key];
    else if (c.showThinking === 'expanded') open = true;
    else if (c.showThinking === 'collapsed') open = false;
    else open = Number(m.thinkingSecs) >= 30; // auto：低于 30s 的短思考默认折叠

    var headChildren = [];
    var duration = el('span', { class: 'chat-collapse-sub' });
    if (Number(m.thinkingSecs) > 0) duration.textContent = t('chat.thinking.duration', { time: fmtDuration(m.thinkingSecs) });
    headChildren.push(el('span', { class: 'chat-collapse-title', text: t('chat.thinking') }));
    if (duration.textContent) headChildren.push(duration);

    var body = el('div', { class: 'chat-md chat-thinking-md', html: safeHtml(m.thinking, c) });
    enhanceMd(body);

    return makeCollapse({
      key: key,
      open: open,
      className: 'chat-thinking',
      headChildren: headChildren,
      body: body,
      bodyClass: 'chat-collapse-body chat-thinking-body'
    });
  }

  function toolIcon(type) {
    if (type === 'search') return 'search';
    if (type === 'open') return 'link';
    if (type === 'find') return 'search';
    if (type === 'imageSearch') return 'image';
    if (type === 'readLink') return 'file';
    return 'spark';
  }

  function toolLabel(type) {
    var key = 'chat.tool.' + type;
    var out = t(key);
    return out === key ? t('chat.tool.generic') : out;
  }

  function statusLabel(status) {
    if (!status) return '';
    var key = 'chat.status.' + status;
    var out = t(key);
    return out === key ? String(status) : out;
  }

  function toolPreview(tool) {
    var text = '';
    if (tool.queries && tool.queries.length) text = tool.queries.join(' · ');
    else if (tool.type === 'open') text = tool.title || shortUrl(tool.url, 60);
    else if (tool.type === 'find') text = tool.pattern || '';
    else if (tool.type === 'readLink' && tool.results && tool.results.length) {
      text = tool.results[0].title || shortUrl(tool.results[0].url, 60);
    }
    return truncate(text, 90);
  }

  function toolsBlock(m, mid, c) {
    var wrap = el('div', { class: 'chat-tools' });
    for (var i = 0; i < m.toolCalls.length; i++) {
      wrap.appendChild(renderTool(mid, m.toolCalls[i], i, c));
    }
    return wrap;
  }

  function renderTool(mid, tool, index, c) {
    if (!tool) return el('div');
    var open = c.showTools === 'show';
    var headChildren = [];
    headChildren.push(el('span', { class: 'chat-tool-ico', 'aria-hidden': 'true' }, [ico(toolIcon(tool.type))]));

    var textCol = el('div', { class: 'chat-tool-main' }, [
      el('span', { class: 'chat-tool-label', text: toolLabel(tool.type) })
    ]);
    var preview = toolPreview(tool);
    if (preview) textCol.appendChild(el('span', { class: 'chat-tool-preview', text: preview, title: preview }));
    headChildren.push(textCol);

    if (tool.status && tool.status !== 'FINISHED') {
      headChildren.push(el('span', { class: 'chat-tool-status', text: statusLabel(tool.status) }));
    }

    var body = el('div', { class: 'chat-tool-body-inner' });

    if (tool.queries && tool.queries.length) {
      var queries = el('div', { class: 'chat-tool-queries' }, [
        el('span', { class: 'chat-tool-sub', text: t('chat.tool.queries') })
      ]);
      for (var q = 0; q < tool.queries.length; q++) {
        queries.appendChild(el('span', { class: 'chat-query', text: tool.queries[q] }));
      }
      body.appendChild(queries);
    }

    if (tool.type === 'find' && tool.pattern) {
      body.appendChild(el('div', { class: 'chat-tool-find' }, [
        el('span', { class: 'chat-tool-sub', text: t('chat.tool.findPattern') }),
        el('span', { class: 'chat-query', text: tool.pattern })
      ]));
    }

    if (tool.type === 'open') {
      var card = sourceCard(tool);
      if (card) body.appendChild(card);
    }

    var results = Array.isArray(tool.results) ? tool.results.filter(function (r) {
      return r && (r.url || r.source_page_url || r.title);
    }) : [];

    if (results.length && c.showSearchResults !== 'hidden') {
      var list = el('ul', { class: 'chat-results' });
      for (var r = 0; r < results.length; r++) list.appendChild(resultItem(results[r]));
      var section = el('div', { class: 'chat-results-section' });
      if (c.showSearchResults === 'show') {
        section.appendChild(el('div', { class: 'chat-tool-sub', text: t('chat.tool.results', { n: fmtNum(results.length) }) }));
        section.appendChild(list);
      } else {
        section.appendChild(makeCollapse({
          key: 'results:' + mid + ':' + index,
          open: false,
          className: 'chat-results-collapse',
          headChildren: [
            el('span', { class: 'chat-tool-sub', text: t('chat.tool.resultsLabel') }),
            el('span', { class: 'chat-count-pill', text: String(results.length) })
          ],
          body: list,
          bodyClass: 'chat-results-body'
        }));
      }
      body.appendChild(section);
    }

    if (!body.firstChild) {
      body.appendChild(el('p', { class: 'chat-tool-empty', text: t('chat.tool.empty') }));
    }

    return makeCollapse({
      key: 'tool:' + mid + ':' + index,
      open: open,
      className: 'chat-tool',
      headClass: 'chat-collapse-head chat-tool-head',
      headChildren: headChildren,
      body: body,
      bodyClass: 'chat-collapse-body chat-tool-body'
    });
  }

  function sourceCard(tool) {
    var url = safeUrl(tool.url);
    var title = tool.title || (url ? hostLabel(url) : '');
    if (!title && !url && !tool.snippet) return null;
    var box = el('div', { class: 'chat-source' });
    var titleNode;
    if (url) {
      titleNode = el('a', {
        class: 'chat-source-title', href: url,
        target: '_blank', rel: 'noopener noreferrer nofollow',
        title: title
      }, [el('span', { text: title }), ico('external', 'chat-ext-ico')]);
    } else {
      titleNode = el('span', { class: 'chat-source-title', text: title });
    }
    box.appendChild(titleNode);
    if (url) box.appendChild(el('div', { class: 'chat-source-url', text: shortUrl(url, 120), title: url }));
    if (tool.snippet) box.appendChild(el('p', { class: 'chat-source-snippet', text: truncate(tool.snippet, 320) }));
    var meta = [];
    if (tool.siteName) meta.push(tool.siteName);
    if (tool.publishedAt) meta.push(fmtDate(tool.publishedAt, 'date'));
    if (meta.length) box.appendChild(el('div', { class: 'chat-result-meta', text: meta.join(' · ') }));
    return box;
  }

  function resultItem(r) {
    var url = safeUrl(r.url || r.source_page_url);
    var title = r.title || (url ? hostLabel(url) : t('chat.tool.resultFallback'));
    var li = el('li', { class: 'chat-result' });
    if (url) {
      li.appendChild(el('a', {
        class: 'chat-result-title', href: url,
        target: '_blank', rel: 'noopener noreferrer nofollow',
        title: title
      }, [el('span', { text: truncate(title, 220) }), ico('external', 'chat-ext-ico')]));
      li.appendChild(el('div', { class: 'chat-result-url', text: shortUrl(url, 100), title: url }));
    } else {
      li.appendChild(el('span', { class: 'chat-result-title', text: truncate(title, 220) }));
    }
    if (r.snippet) li.appendChild(el('p', { class: 'chat-result-snippet', text: truncate(r.snippet, 420) }));
    var meta = [];
    if (r.site_name) meta.push(r.site_name);
    if (r.published_at) meta.push(fmtDate(r.published_at, 'date'));
    if (meta.length) li.appendChild(el('div', { class: 'chat-result-meta', text: meta.join(' · ') }));
    return li;
  }

  function filesBlock(m, mid, c) {
    var files = m.files || [];
    if (!files.length) return null;
    var grid = el('div', { class: 'chat-files-grid' });
    for (var i = 0; i < files.length; i++) grid.appendChild(fileItem(files[i]));
    var wrap = el('div', { class: 'chat-files' });

    if (c.showFiles === 'collapsed') {
      wrap.appendChild(makeCollapse({
        key: 'files:' + mid,
        open: false,
        className: 'chat-files-collapse',
        headChildren: [
          el('span', { class: 'chat-tool-label', text: t('chat.files.title', { n: fmtNum(files.length) }) })
        ],
        body: grid,
        bodyClass: 'chat-collapse-body chat-files-body'
      }));
    } else {
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function fileItem(file) {
    if (!file) return el('span');
    var name = file.fileName || t('chat.files.file');
    if (file.isImage) {
      var btn = el('button', {
        class: 'chat-file chat-file-image', type: 'button',
        title: name, 'aria-label': t('chat.files.viewImage', { name: name })
      });
      var img = el('img', { class: 'chat-file-thumb', alt: name, loading: 'lazy', decoding: 'async' });
      btn.appendChild(img);
      btn.appendChild(el('span', { class: 'chat-file-cap', text: name }));
      bindThumb(btn, img, file);
      return btn;
    }
    var card = el('button', {
      class: 'chat-file chat-file-doc', type: 'button',
      title: name, 'aria-label': t('chat.files.download', { name: name })
    }, [
      ico('file', 'chat-file-ico'),
      el('span', { class: 'chat-file-info' }, [
        el('span', { class: 'chat-file-name', text: name }),
        el('span', { class: 'chat-file-size', text: Number(file.size) > 0 ? fmtBytes(file.size) : '' })
      ]),
      ico('download', 'chat-file-dl')
    ]);
    card.addEventListener('click', function () { downloadFile(file, name); });
    return card;
  }

  function getAttachmentUrl(path) {
    if (!path || !DS.store || typeof DS.store.getAttachmentUrl !== 'function') return Promise.resolve(null);
    if (!state.urlCache[path]) {
      state.urlCache[path] = Promise.resolve()
        .then(function () { return DS.store.getAttachmentUrl(path); })
        .catch(function () { return null; });
    }
    return state.urlCache[path];
  }

  function markMissing(btn) {
    if (!btn || !btn.isConnected || btn.classList.contains('is-missing')) return;
    btn.classList.add('is-missing');
    var note = el('span', { class: 'chat-file-missing', text: t('chat.files.missing') });
    var cap = btn.querySelector('.chat-file-cap');
    if (cap) cap.parentNode.replaceChild(note, cap);
    else btn.appendChild(note);
  }

  function bindThumb(btn, img, file) {
    var path = file.exportPath;
    var loaded = false;
    function load() {
      if (loaded) return;
      loaded = true;
      if (!path) { markMissing(btn); return; }
      getAttachmentUrl(path).then(function (url) {
        if (!btn.isConnected || !url) { if (!url) markMissing(btn); return; }
        img.addEventListener('load', function () {
          btn.classList.add('is-loaded');
          if (distanceToBottom() < 80) scrollToBottom('auto');
        }, { once: true });
        img.src = url;
      }).catch(function () { markMissing(btn); });
    }
    btn._chatLoad = load;
    if (state.observer) state.observer.observe(btn);
    else load();

    btn.addEventListener('click', function () {
      if (!path) { toast(t('chat.files.missing'), 'warn'); return; }
      getAttachmentUrl(path).then(function (url) {
        if (url) openLightbox(url, file.fileName || '');
        else { markMissing(btn); toast(t('chat.files.missing'), 'warn'); }
      }).catch(function () { markMissing(btn); });
    });
  }

  function downloadFile(file, name) {
    var path = file && file.exportPath;
    if (!path) { toast(t('chat.files.missing'), 'warn'); return; }
    getAttachmentUrl(path).then(function (url) {
      if (!url) { toast(t('chat.files.missing'), 'warn'); return; }
      var a = document.createElement('a');
      a.href = url;
      a.download = name || 'file';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }).catch(function () { toast(t('chat.files.missing'), 'warn'); });
  }

  function notice(kind, text) {
    return el('div', { class: 'chat-notice chat-notice-' + kind }, [ico(kind === 'filter' ? 'filter' : 'alert'), el('span', { text: text })]);
  }

  function risksBlock(m) {
    var items = (m.risks || []).filter(function (r) { return r && r.content && String(r.content).trim(); });
    if (!items.length) return null;
    var wrap = el('div', { class: 'chat-risks' });
    items.forEach(function (r) {
      wrap.appendChild(el('p', { class: 'chat-risk' }, [ico('info'), el('span', { text: String(r.content).trim() })]));
    });
    return wrap;
  }

  function makeCollapse(opts) {
    var key = opts.key;
    var open = state.expanded[key] !== undefined ? !!state.expanded[key] : !!opts.open;
    var wrap = el('div', { class: 'chat-collapse ' + (opts.className || '') });
    var head = el('button', {
      class: opts.headClass || 'chat-collapse-head',
      type: 'button',
      'aria-expanded': open ? 'true' : 'false'
    });
    head.appendChild(el('span', { class: 'chat-collapse-caret', 'aria-hidden': 'true' }, [ico('chevronRight')]));
    (opts.headChildren || []).forEach(function (child) { if (child) head.appendChild(child); });
    var body = el('div', { class: opts.bodyClass || 'chat-collapse-body', hidden: !open }, [opts.body]);
    head.addEventListener('click', function () {
      var next = head.getAttribute('aria-expanded') !== 'true';
      head.setAttribute('aria-expanded', next ? 'true' : 'false');
      body.hidden = !next;
      state.expanded[key] = next;
    });
    wrap.appendChild(head);
    wrap.appendChild(body);
    return wrap;
  }

  /* ------------------------------------------------------------------ *
   * 复制消息
   * ------------------------------------------------------------------ */

  function openCopyMenu(btn, m) {
    closeCopyMenu();
    var menu = el('div', { class: 'chat-copy-menu', role: 'menu', 'aria-label': t('chat.msg.copy') });
    menu._src = btn;

    var items = [];
    if (m.text) {
      items.push({ icon: 'copy', label: t('chat.copy.markdown'), fn: function () { copyText(String(m.text), m); } });
      items.push({ icon: 'file', label: t('chat.copy.plain'), fn: function () { copyText(stripMarkdown(m.text), m); } });
    }
    if (m.thinking) {
      items.push({ icon: 'brain', label: t('chat.copy.thinking'), fn: function () { copyText(String(m.thinking), m); } });
    }
    items.push({ icon: 'info', label: t('chat.copy.meta'), fn: function () { copyText(messageSummary(m), m); } });

    items.forEach(function (item) {
      var itemBtn = el('button', { type: 'button', role: 'menuitem' }, [
        ico(item.icon),
        el('span', { text: item.label })
      ]);
      itemBtn.addEventListener('click', function () {
        closeCopyMenu();
        item.fn();
      });
      menu.appendChild(itemBtn);
    });

    state.root.appendChild(menu);
    btn.setAttribute('aria-expanded', 'true');
    positionMenu(menu, btn);
    state.menu = menu;
    state.returnFocus = btn;

    afterPaint(function () {
      var first = menu.querySelector('button');
      if (first) first.focus();
    });

    state._outside = function (e) {
      if (!state.menu) return;
      if (state.menu.contains(e.target)) return;
      if (e.target === btn) return;
      closeCopyMenu();
    };
    document.addEventListener('pointerdown', state._outside, true);
  }

  function positionMenu(menu, btn) {
    var rect = btn.getBoundingClientRect();
    menu.style.visibility = 'hidden';
    menu.style.top = '0px';
    menu.style.left = '0px';
    var mr = menu.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var left = Math.min(rect.left, vw - mr.width - 10);
    var top = rect.bottom + 6;
    if (top + mr.height > vh - 8) top = rect.top - mr.height - 6;
    menu.style.left = Math.max(8, left) + 'px';
    menu.style.top = Math.max(8, top) + 'px';
    menu.style.visibility = '';
  }

  function closeCopyMenu() {
    if (!state.menu) return;
    var menu = state.menu;
    var src = menu._src;
    state.menu = null;
    if (menu.parentNode) menu.parentNode.removeChild(menu);
    if (src && src.isConnected) {
      src.setAttribute('aria-expanded', 'false');
      if (state.returnFocus === src) {
        try { src.focus({ preventScroll: true }); } catch (e) { src.focus(); }
      }
    }
    state.returnFocus = null;
    if (state._outside) {
      document.removeEventListener('pointerdown', state._outside, true);
      state._outside = null;
    }
  }

  function stripMarkdown(md) {
    return String(md || '')
      .replace(/```[^\n]*\n([\s\S]*?)```/g, function (_, code) { return code.replace(/\n$/, ''); })
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/^>\s?/gm, '')
      .replace(/(\*\*|__)(.*?)\1/g, '$2')
      .replace(/~~(.*?)~~/g, '$1')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function messageSummary(m) {
    var parts = [m.role === 'user' ? t('chat.role.user') : t('chat.role.assistant')];
    if (m.createdAt) parts.push(fmtDate(m.createdAt, 'datetime'));
    if (Number(m.tokens) > 0) parts.push(t('chat.meta.tokens', { n: fmtNum(m.tokens) }));
    if (m.status && m.status !== 'FINISHED') parts.push(statusLabel(m.status));
    return parts.join(' · ');
  }

  function copyText(text, m) {
    if (!text) { toast(t('chat.copy.nothing'), 'info'); return; }
    var done = function (ok) {
      if (ok !== false) {
        toast(t('chat.copied'), 'success');
        announce(t('chat.copied'));
        return;
      }
      toast(t('chat.copy.failed'), 'error');
    };
    try {
      if (DS.app && typeof DS.app.copyText === 'function') {
        var p = DS.app.copyText(text);
        if (p && typeof p.then === 'function') p.then(function () { done(true); }).catch(function () { done(false); });
        else done(true);
        return;
      }
      if (DS.util && typeof DS.util.copy === 'function') {
        var q = DS.util.copy(text);
        if (q && typeof q.then === 'function') q.then(function () { done(true); }).catch(function () { done(false); });
        else done(true);
        return;
      }
    } catch (e) { /* fallthrough */ }
    fallbackCopy(text) ? done(true) : done(false);
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  /* ------------------------------------------------------------------ *
   * 图片大图
   * ------------------------------------------------------------------ */

  function openLightbox(url, caption) {
    if (!state.lightbox || !url) return;
    state.lightboxImg.src = url;
    state.lightboxImg.alt = caption || '';
    state.lightboxCap.textContent = caption || '';
    state.lightbox.hidden = false;
    state.returnFocus = state.returnFocus || document.activeElement;
    try { state.lightboxClose.focus(); } catch (e) { /* noop */ }
  }

  function closeLightbox() {
    if (!state.lightbox) return;
    state.lightbox.hidden = true;
    state.lightboxImg.removeAttribute('src');
    state.lightboxCap.textContent = '';
    var back = state.returnFocus;
    state.returnFocus = null;
    if (back && back.isConnected) {
      try { back.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  /* ------------------------------------------------------------------ *
   * 搜索
   * ------------------------------------------------------------------ */

  function openSearch(focus) {
    if (!state.session) return;
    if (state.searchOpen) {
      if (focus) { state.searchInput.focus(); state.searchInput.select(); }
      return;
    }
    state.searchOpen = true;
    state.searchbar.hidden = false;
    state.searchToggle.setAttribute('aria-expanded', 'true');
    state.root.classList.add('is-searching');
    if (focus) {
      state.searchInput.focus();
      state.searchInput.select();
    }
  }

  function closeSearch(focusToggle) {
    if (!state.searchOpen) return;
    state.searchOpen = false;
    state.searchbar.hidden = true;
    state.searchToggle.setAttribute('aria-expanded', 'false');
    state.root.classList.remove('is-searching');
    state.query = '';
    state.searchInput.value = '';
    state.hits = [];
    state.hitIndex = -1;
    clearMarks();
    updateSearchCount();
    if (focusToggle) {
      try { state.searchToggle.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    }
  }

  function scheduleSearch() {
    if (state.searchTimer) window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(function () {
      state.searchTimer = 0;
      applySearch();
    }, SEARCH_DELAY);
  }

  function clearMarks() {
    state.hits = [];
    state.hitIndex = -1;
    if (!state.list) return;
    var marks = state.list.querySelectorAll('mark.chat-hit');
    for (var i = 0; i < marks.length; i++) {
      var mark = marks[i];
      var parent = mark.parentNode;
      if (!parent) continue;
      while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
      parent.removeChild(mark);
      if (parent.normalize) parent.normalize();
    }
  }

  function searchableNode(node) {
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return false;
    var tag = parent.nodeName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') return false;
    if (!node.nodeValue || !/\S/.test(node.nodeValue)) return false;
    if (typeof parent.closest === 'function') {
      if (parent.closest('.chat-actions, .chat-branch, .chat-time, .chat-tokens, .chat-badge, .chat-searchbar, .chat-copy-menu, [hidden], [aria-hidden="true"]')) return false;
    }
    return true;
  }

  function applySearch() {
    if (!state.list) return;
    clearMarks();
    state.hitsTruncated = false;
    var query = state.query;
    if (!query) { updateSearchCount(); return; }

    var walker = document.createTreeWalker(state.list, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    var node;
    while ((node = walker.nextNode())) {
      if (searchableNode(node)) nodes.push(node);
    }

    var re;
    try {
      re = new RegExp(escapeRegExp(query), 'gi');
    } catch (e) {
      updateSearchCount();
      return;
    }

    for (var n = 0; n < nodes.length && state.hits.length < MAX_MARKS; n++) {
      var textNode = nodes[n];
      var text = textNode.nodeValue;
      var frag = document.createDocumentFragment();
      var last = 0;
      var found = false;
      var match;
      re.lastIndex = 0;
      while ((match = re.exec(text)) !== null) {
        if (match[0].length === 0) { re.lastIndex++; continue; }
        found = true;
        frag.appendChild(document.createTextNode(text.slice(last, match.index)));
        var mark = document.createElement('mark');
        mark.className = 'chat-hit';
        mark.textContent = match[0];
        state.hits.push(mark);
        frag.appendChild(mark);
        last = match.index + match[0].length;
        if (state.hits.length >= MAX_MARKS) { state.hitsTruncated = true; break; }
      }
      if (!found) continue;
      frag.appendChild(document.createTextNode(text.slice(last)));
      textNode.parentNode.replaceChild(frag, textNode);
    }

    if (state.hits.length) {
      state.hitIndex = 0;
      state.hits[0].classList.add('is-current');
    }
    updateSearchCount();
  }

  function gotoHit(dir) {
    if (!state.hits.length) {
      if (state.query && !state.searchTimer) applySearch();
      if (!state.hits.length) return;
    }
    var idx = state.hitIndex + dir;
    if (idx < 0) idx = state.hits.length - 1;
    if (idx >= state.hits.length) idx = 0;
    for (var i = 0; i < state.hits.length; i++) state.hits[i].classList.remove('is-current');
    state.hitIndex = idx;
    var mark = state.hits[idx];
    mark.classList.add('is-current');
    try {
      mark.scrollIntoView({ block: 'center', inline: 'nearest', behavior: scrollBehavior() });
    } catch (e) {
      mark.scrollIntoView();
    }
    updateSearchCount();
  }

  function updateSearchCount() {
    if (!state.searchCount) return;
    if (!state.searchOpen) {
      state.searchCount.textContent = '';
      if (state.searchPrev) state.searchPrev.disabled = true;
      if (state.searchNext) state.searchNext.disabled = true;
      return;
    }
    var total = state.hits.length;
    var query = state.query;
    if (!query) {
      state.searchCount.textContent = '';
      state.searchPrev.disabled = true;
      state.searchNext.disabled = true;
      return;
    }
    state.searchPrev.disabled = total === 0;
    state.searchNext.disabled = total === 0;
    if (!total) {
      state.searchCount.textContent = t('chat.search.none');
      state.searchCount.classList.add('is-empty');
      return;
    }
    state.searchCount.classList.remove('is-empty');
    state.searchCount.textContent = t('chat.search.count', {
      current: state.hitIndex + 1,
      total: state.hitsTruncated ? String(total) + '+' : total
    });
  }

  /* ------------------------------------------------------------------ *
   * 滚动位置 / 找回
   * ------------------------------------------------------------------ */

  function distanceToBottom() {
    var sc = state.scroller;
    if (!sc) return 0;
    return sc.scrollHeight - sc.clientHeight - sc.scrollTop;
  }

  function scrollToBottom(behavior) {
    var sc = state.scroller;
    if (!sc) return;
    if (sc.scrollTo) sc.scrollTo({ top: sc.scrollHeight, behavior: behavior || 'auto' });
    else sc.scrollTop = sc.scrollHeight;
  }

  function captureAnchor() {
    var sc = state.scroller;
    var list = state.list;
    if (!sc || !list) return null;
    if (distanceToBottom() < 48) return { bottom: true };
    var sr = sc.getBoundingClientRect();
    var nodes = list.querySelectorAll('.chat-msg');
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect();
      if (r.bottom > sr.top + 1) {
        return { id: nodes[i].getAttribute('data-mid'), top: r.top - sr.top };
      }
    }
    return { bottom: true };
  }

  function restoreAnchor(anchor) {
    if (!anchor || !state.scroller) return;
    var sc = state.scroller;
    if (anchor.bottom) { sc.scrollTop = sc.scrollHeight; return; }
    var elTarget = findMessageEl(anchor.id);
    if (!elTarget) { sc.scrollTop = sc.scrollHeight; return; }
    var sr = sc.getBoundingClientRect();
    var delta = (elTarget.getBoundingClientRect().top - sr.top) - anchor.top;
    sc.scrollTop += delta;
  }

  function findMessageEl(mid) {
    if (!state.list || mid == null) return null;
    var nodes = state.list.querySelectorAll('.chat-msg');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-mid') === String(mid)) return nodes[i];
    }
    return null;
  }

  function scrollToMessage(id) {
    if (!state.session || id == null) return false;
    var idx = indexOfMid(state.path, id);
    if (idx < 0) return false;
    var start = Math.max(0, state.path.length - state.limit);
    if (idx < start) {
      state.limit = clamp(state.path.length - idx + 8, BATCH_SIZE, state.path.length);
      renderList(state.cfg);
      syncInteractive();
    }
    afterPaint(function () {
      var target = findMessageEl(id);
      if (!target) return;
      try {
        target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: scrollBehavior() });
      } catch (e) {
        target.scrollIntoView();
      }
      flash(target);
      try { target.focus({ preventScroll: true }); } catch (e) { /* noop */ }
    });
    return true;
  }

  function flash(target) {
    target.classList.remove('is-target');
    void target.offsetWidth;
    target.classList.add('is-target');
    window.setTimeout(function () {
      if (target.isConnected) target.classList.remove('is-target');
    }, FLASH_MS);
  }

  function updateFabs() {
    if (!state.fabTop || !state.fabBottom) return;
    var sc = state.scroller;
    var hasSession = !!(state.session && state.path.length);
    var scrollable = !!sc && sc.scrollHeight > sc.clientHeight + 120;
    var dist = distanceToBottom();
    state.fabTop.classList.toggle('is-visible', hasSession && scrollable && sc.scrollTop > 400);
    state.fabBottom.classList.toggle('is-visible', hasSession && scrollable && dist > 200);
  }

  /* ------------------------------------------------------------------ *
   * 多语言文案
   * ------------------------------------------------------------------ */

  if (DS.i18n && typeof DS.i18n.define === 'function') {
    DS.i18n.define({
      zh: {
        'chat.label': '对话内容',
        'chat.untitled': '未命名对话',
        'chat.role.user': '用户',
        'chat.role.assistant': '助手',
        'chat.meta.messages': '共 {n} 条消息',
        'chat.meta.messagesTotal': '本路径 {n} 条 / 全部 {total} 条',
        'chat.meta.tokens': '{n} token',
        'chat.chip.thinking': '思考 {n}',
        'chat.chip.search': '搜索 {n}',
        'chat.chip.files': '附件 {n}',
        'chat.chip.branches': '分支 {n}',
        'chat.chip.branchesTitle': '该会话包含多条候选回复路径',
        'chat.chip.filtered': '内容过滤 {n}',
        'chat.chip.incomplete': '未完成 {n}',
        'chat.search.open': '搜索对话',
        'chat.search.placeholder': '搜索消息内容…',
        'chat.search.hint': 'Enter 跳到下一个，Shift+Enter 上一个，Esc 关闭',
        'chat.search.none': '无匹配',
        'chat.search.count': '{current}/{total}',
        'chat.search.prev': '上一个匹配',
        'chat.search.next': '下一个匹配',
        'chat.search.close': '关闭搜索',
        'chat.loadEarlier': '加载更早的消息',
        'chat.loadEarlier.remaining': '还剩 {n} 条',
        'chat.loadEarlier.done': '已显示最近 {n} 条消息',
        'chat.thinking': '思考过程',
        'chat.thinking.duration': '用时 {time}',
        'chat.tool.search': '联网搜索',
        'chat.tool.open': '打开网页',
        'chat.tool.find': '页面内查找',
        'chat.tool.imageSearch': '图片搜索',
        'chat.tool.readLink': '读取链接',
        'chat.tool.generic': '工具调用',
        'chat.tool.results': '结果 {n} 条',
        'chat.tool.resultsLabel': '结果',
        'chat.tool.queries': '搜索词',
        'chat.tool.findPattern': '查找',
        'chat.tool.empty': '没有可展示的结果',
        'chat.tool.resultFallback': '未命名结果',
        'chat.status.FINISHED': '已完成',
        'chat.status.INCOMPLETE': '未完成',
        'chat.status.CONTENT_FILTER': '内容过滤',
        'chat.status.NO_RESULT': '无结果',
        'chat.filter.badge': '内容过滤',
        'chat.filter.notice': '该回复因内容策略被过滤，仅保留提示文本。',
        'chat.incomplete.badge': '未完成',
        'chat.incomplete.notice': '该回复生成中断，内容可能不完整。',
        'chat.files.title': '附件 {n}',
        'chat.files.file': '文件',
        'chat.files.missing': '附件未缓存（重新导入查看）',
        'chat.files.viewImage': '查看大图：{name}',
        'chat.files.download': '下载附件：{name}',
        'chat.msg.empty': '（空消息）',
        'chat.msg.copy': '复制消息',
        'chat.copy.markdown': '复制 Markdown',
        'chat.copy.plain': '复制纯文本',
        'chat.copy.thinking': '复制思考过程',
        'chat.copy.meta': '复制消息信息',
        'chat.copy.nothing': '没有可复制的内容',
        'chat.copy.failed': '复制失败',
        'chat.copied': '已复制',
        'chat.expand': '展开全文',
        'chat.collapse': '收起',
        'chat.branch.prev': '上一个分支',
        'chat.branch.next': '下一个分支',
        'chat.branch.changed': '已切换到分支 {index}/{count}',
        'chat.scroll.top': '回到顶部',
        'chat.scroll.bottom': '回到底部',
        'chat.scroll.region': '对话内容',
        'chat.image.view': '查看大图',
        'chat.image.close': '关闭大图',
        'chat.empty.title': '选择一个会话',
        'chat.empty.hint': '从列表中打开一场对话，即可在这里查看完整消息。',
        'chat.empty.session': '这场对话还没有消息',
        'chat.empty.sessionHint': '导入的数据里没有可显示的活动消息。',
        'chat.md.imageBlocked': '图片（外部链接已禁用）',
        'chat.tokens.title': '该消息累计 {n} token',
        'chat.tokens.titleDelta': '累计 {n} token，本条新增 {delta}'
      },
      en: {
        'chat.label': 'Conversation',
        'chat.untitled': 'Untitled conversation',
        'chat.role.user': 'You',
        'chat.role.assistant': 'Assistant',
        'chat.meta.messages': '{n} messages',
        'chat.meta.messagesTotal': '{n} of {total} messages',
        'chat.meta.tokens': '{n} tokens',
        'chat.chip.thinking': 'Thinking {n}',
        'chat.chip.search': 'Search {n}',
        'chat.chip.files': 'Files {n}',
        'chat.chip.branches': 'Branches {n}',
        'chat.chip.branchesTitle': 'This conversation has multiple reply paths',
        'chat.chip.filtered': 'Filtered {n}',
        'chat.chip.incomplete': 'Incomplete {n}',
        'chat.search.open': 'Search conversation',
        'chat.search.placeholder': 'Search messages…',
        'chat.search.hint': 'Enter next, Shift+Enter previous, Esc closes',
        'chat.search.none': 'No matches',
        'chat.search.count': '{current}/{total}',
        'chat.search.prev': 'Previous match',
        'chat.search.next': 'Next match',
        'chat.search.close': 'Close search',
        'chat.loadEarlier': 'Load earlier messages',
        'chat.loadEarlier.remaining': '{n} remaining',
        'chat.loadEarlier.done': 'Showing latest {n} messages',
        'chat.thinking': 'Thinking',
        'chat.thinking.duration': '{time}',
        'chat.tool.search': 'Web search',
        'chat.tool.open': 'Open page',
        'chat.tool.find': 'Find in page',
        'chat.tool.imageSearch': 'Image search',
        'chat.tool.readLink': 'Read link',
        'chat.tool.generic': 'Tool call',
        'chat.tool.results': '{n} results',
        'chat.tool.resultsLabel': 'Results',
        'chat.tool.queries': 'Queries',
        'chat.tool.findPattern': 'Pattern',
        'chat.tool.empty': 'No results to show',
        'chat.tool.resultFallback': 'Untitled result',
        'chat.status.FINISHED': 'Finished',
        'chat.status.INCOMPLETE': 'Incomplete',
        'chat.status.CONTENT_FILTER': 'Filtered',
        'chat.status.NO_RESULT': 'No results',
        'chat.filter.badge': 'Filtered',
        'chat.filter.notice': 'This reply was filtered by content policy; only the notice is preserved.',
        'chat.incomplete.badge': 'Incomplete',
        'chat.incomplete.notice': 'This reply was interrupted; the content may be incomplete.',
        'chat.files.title': 'Files {n}',
        'chat.files.file': 'File',
        'chat.files.missing': 'Attachment not cached (re-import to view)',
        'chat.files.viewImage': 'View image: {name}',
        'chat.files.download': 'Download attachment: {name}',
        'chat.msg.empty': '(empty message)',
        'chat.msg.copy': 'Message actions',
        'chat.copy.markdown': 'Copy Markdown',
        'chat.copy.plain': 'Copy plain text',
        'chat.copy.thinking': 'Copy thinking',
        'chat.copy.meta': 'Copy message info',
        'chat.copy.nothing': 'Nothing to copy',
        'chat.copy.failed': 'Copy failed',
        'chat.copied': 'Copied',
        'chat.expand': 'Show more',
        'chat.collapse': 'Show less',
        'chat.branch.prev': 'Previous branch',
        'chat.branch.next': 'Next branch',
        'chat.branch.changed': 'Switched to branch {index}/{count}',
        'chat.scroll.top': 'Back to top',
        'chat.scroll.bottom': 'Back to bottom',
        'chat.scroll.region': 'Conversation content',
        'chat.image.view': 'Image preview',
        'chat.image.close': 'Close preview',
        'chat.empty.title': 'Select a conversation',
        'chat.empty.hint': 'Open a conversation from the list to view its messages here.',
        'chat.empty.session': 'No messages yet',
        'chat.empty.sessionHint': 'The imported data has no active messages to show.',
        'chat.md.imageBlocked': 'Image (external link disabled)',
        'chat.tokens.title': '{n} tokens in this message',
        'chat.tokens.titleDelta': '{n} tokens total, {delta} in this message'
      }
    });
  }

  /* ------------------------------------------------------------------ *
   * 导出
   * ------------------------------------------------------------------ */

  DS.chat = {
    mount: mount,
    open: open,
    refresh: refresh,
    destroy: destroy,
    scrollToMessage: scrollToMessage
  };
})();
