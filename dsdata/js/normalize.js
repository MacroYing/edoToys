/*
 * DS Data — DeepSeek export normalizer.
 *
 * Pure, dependency-free utilities that turn the raw JSON files from a
 * DeepSeek data export into the model both the chat view and the stats view
 * consume.  The same file is usable in the browser (attached to
 * window.DS.normalize) and from Node (module.exports), which is how the test
 * fixtures are built.
 *
 * Model contract (see SPEC.md):
 *   normalizeSession(rawSession, meta) -> session summary
 *   buildAttachmentIndex(sessions)     -> { exportPath: {name,size,isImage} }
 *   resolveActivePath(rawSession)      -> [rawMessage] along current_message_id
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DS = root.DS || {};
    root.DS.normalize = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TOOL_KIND = {
    TOOL_SEARCH: 'search',
    TOOL_OPEN: 'open',
    TOOL_FIND: 'find',
    TOOL_IMAGE_SEARCH: 'imageSearch',
    READ_LINK: 'readLink'
  };

  function num(v, fallback) {
    var n = Number(v);
    return isFinite(n) ? n : (fallback || 0);
  }

  function str(v) {
    return typeof v === 'string' ? v : (v == null ? '' : String(v));
  }

  function toMs(iso) {
    if (!iso) return 0;
    var t = Date.parse(iso);
    return isFinite(t) ? t : 0;
  }

  function normalizeFile(f) {
    if (!f || typeof f !== 'object') return null;
    return {
      id: str(f.id),
      fileName: str(f.file_name || f.fileName || f.name || 'file'),
      size: num(f.file_size != null ? f.file_size : f.size, 0),
      isImage: !!(f.is_image != null ? f.is_image : f.isImage),
      width: f.width != null ? num(f.width) : null,
      height: f.height != null ? num(f.height) : null,
      tokens: f.token_usage != null ? num(f.token_usage) : 0,
      exportPath: str(f.export_path || f.exportPath || ''),
      insertedAt: f.inserted_at || f.insertedAt || null
    };
  }

  /** Normalize one raw message. `parentTokens` is the accumulated token total
   *  of the parent message (0 for a root), used to derive a per-message delta. */
  function normalizeMessage(raw, parentTokens) {
    raw = raw || {};
    var fragments = Array.isArray(raw.fragments) ? raw.fragments : [];
    var textParts = [];
    var thinkingParts = [];
    var thinkingSecs = 0;
    var files = [];
    var toolCalls = [];
    var risks = [];
    var fragTypes = [];
    var fileTokens = 0;

    for (var i = 0; i < fragments.length; i++) {
      var f = fragments[i] || {};
      var type = str(f.type);
      if (type) fragTypes.push(type);
      switch (type) {
        case 'REQUEST':
        case 'RESPONSE':
        case 'TEMPLATE_RESPONSE':
          textParts.push(str(f.content));
          break;
        case 'THINK':
          thinkingParts.push(str(f.content));
          thinkingSecs += num(f.elapsed_secs, 0);
          break;
        case 'FILE':
          if (Array.isArray(f.files)) {
            for (var j = 0; j < f.files.length; j++) {
              var nf = normalizeFile(f.files[j]);
              if (nf) {
                files.push(nf);
                fileTokens += nf.tokens || 0;
              }
            }
          }
          break;
        case 'CONTENT_RISK':
          risks.push({ content: str(f.content), style: str(f.style) });
          break;
        default:
          if (TOOL_KIND[type]) {
            toolCalls.push({
              type: TOOL_KIND[type],
              fragmentType: type,
              status: str(f.status || ''),
              queries: Array.isArray(f.queries) ? f.queries.map(str) : [],
              results: Array.isArray(f.results) ? f.results : [],
              url: str(f.url || f.source_page_url || ''),
              title: str(f.title || ''),
              snippet: str(f.snippet || ''),
              siteName: str(f.site_name || ''),
              siteIcon: str(f.site_icon || ''),
              publishedAt: f.published_at || null,
              pattern: str(f.pattern || '')
            });
          }
          break;
      }
    }

    var text = textParts.join('\n\n');
    var thinking = thinkingParts.join('\n\n');
    var tokens = num(raw.accumulated_token_usage, 0);
    var delta = Math.max(0, tokens - num(parentTokens, 0));

    return {
      id: raw.id,
      parentId: raw.parent_id == null ? null : raw.parent_id,
      role: str(raw.role).toLowerCase() === 'assistant' ? 'assistant' : 'user',
      status: str(raw.status || 'FINISHED'),
      thinkingEnabled: !!raw.thinking_enabled,
      searchEnabled: !!raw.search_enabled,
      tokens: tokens,
      tokenDelta: delta,
      fileTokens: fileTokens,
      createdAt: raw.inserted_at || null,
      fragments: fragments,
      fragTypes: fragTypes,
      text: text,
      thinking: thinking,
      thinkingSecs: Math.round(thinkingSecs * 10) / 10,
      files: files,
      toolCalls: toolCalls,
      risks: risks,
      chars: text.length,
      thinkingChars: thinking.length
    };
  }

  function childrenOf(rawMessages) {
    var children = Object.create(null);
    for (var i = 0; i < rawMessages.length; i++) {
      var m = rawMessages[i];
      var p = m.parent_id == null ? null : m.parent_id;
      var key = p == null ? '__root__' : String(p);
      if (!children[key]) children[key] = [];
      children[key].push(m.id);
    }
    for (var k in children) {
      children[k].sort(function (a, b) { return num(a) - num(b); });
    }
    return children;
  }

  /** Walk the tree from the current message up to the root and return the
   *  active conversation path as raw messages, root first. */
  function resolveActivePath(rawSession) {
    var list = Array.isArray(rawSession && rawSession.messages) ? rawSession.messages : [];
    var byId = new Map();
    for (var i = 0; i < list.length; i++) byId.set(String(list[i].id), list[i]);
    var children = childrenOf(list);
    var current = rawSession && rawSession.current_message_id;
    if (current == null || !byId.has(String(current))) {
      // Fall back to the most recently inserted leaf, then to the last message.
      var leaves = list.filter(function (m) {
        return !children[String(m.id)];
      });
      leaves.sort(function (a, b) { return toMs(b.inserted_at) - toMs(a.inserted_at); });
      current = leaves.length ? leaves[0].id : (list.length ? list[list.length - 1].id : null);
    }
    var path = [];
    var cursor = current;
    var guard = new Set();
    while (cursor != null && byId.has(String(cursor)) && !guard.has(String(cursor))) {
      guard.add(String(cursor));
      path.push(byId.get(String(cursor)));
      var raw = byId.get(String(cursor));
      cursor = raw.parent_id == null ? null : raw.parent_id;
    }
    path.reverse();
    return path;
  }

  function collectStats(messages) {
    var s = {
      messageCount: messages.length,
      userMessages: 0,
      assistantMessages: 0,
      userChars: 0,
      assistantChars: 0,
      responseChars: 0,
      thinkingChars: 0,
      thinkingCount: 0,
      toolCalls: 0,
      searches: 0,
      imageSearches: 0,
      opens: 0,
      finds: 0,
      readLinks: 0,
      fileCount: 0,
      imageCount: 0,
      fileBytes: 0,
      risks: 0,
      tokens: 0
    };
    for (var i = 0; i < messages.length; i++) {
      var m = messages[i];
      if (m.role === 'user') {
        s.userMessages++;
        s.userChars += m.chars;
      } else {
        s.assistantMessages++;
        s.assistantChars += m.chars;
        s.responseChars += m.chars;
        s.thinkingChars += m.thinkingChars;
        if (m.thinkingChars) s.thinkingCount++;
      }
      s.toolCalls += m.toolCalls.length;
      for (var t = 0; t < m.toolCalls.length; t++) {
        var c = m.toolCalls[t];
        if (c.type === 'search') s.searches++;
        else if (c.type === 'imageSearch') s.imageSearches++;
        else if (c.type === 'open') s.opens++;
        else if (c.type === 'find') s.finds++;
        else if (c.type === 'readLink') s.readLinks++;
      }
      s.fileCount += m.files.length;
      for (var f = 0; f < m.files.length; f++) {
        if (m.files[f].isImage) s.imageCount++;
        s.fileBytes += m.files[f].size || 0;
      }
      s.risks += m.risks.length;
      s.tokens = m.tokens || s.tokens;
    }
    return s;
  }

  /** Build the normalized session object consumed by chat.js / stats.js. */
  function normalizeSession(rawSession, options) {
    rawSession = rawSession || {};
    options = options || {};
    var rawMessages = Array.isArray(rawSession.messages) ? rawSession.messages.slice() : [];
    rawMessages.sort(function (a, b) { return num(a.id) - num(b.id); });

    var byId = new Map();
    for (var i = 0; i < rawMessages.length; i++) byId.set(String(rawMessages[i].id), rawMessages[i]);
    var children = childrenOf(rawMessages);
    var roots = children.__root__ || [];

    // Normalize every node once, breadth-first so a parent's token total is
    // always known before its children are visited.
    var nodes = Object.create(null);
    var queue = roots.slice();
    var visited = 0;
    while (queue.length) {
      var id = queue.shift();
      var raw = byId.get(String(id));
      if (!raw) continue;
      var parent = raw.parent_id == null ? null : byId.get(String(raw.parent_id));
      var parentNode = parent ? nodes[String(parent.id)] : null;
      nodes[String(id)] = normalizeMessage(raw, parentNode ? parentNode.tokens : 0);
      var kids = children[String(id)] || [];
      for (var k = 0; k < kids.length; k++) queue.push(kids[k]);
      visited++;
      if (visited > 100000) break; // defensive: never hang on a malformed file
    }

    var pathIds = resolveActivePath(rawSession).map(function (m) { return String(m.id); });
    var messages = [];
    for (var p = 0; p < pathIds.length; p++) {
      var pid = pathIds[p];
      var node = nodes[pid];
      if (!node) continue;
      var parentId = node.parentId == null ? null : String(node.parentId);
      var siblings = children[parentId == null ? '__root__' : parentId] || [node.id];
      messages.push(Object.assign({}, node, {
        branch: siblings.length > 1
          ? { parentId: parentId, index: siblings.indexOf(node.id), count: siblings.length }
          : null
      }));
    }

    var stats = collectStats(messages);
    var allCount = rawMessages.length;
    var createdAt = rawSession.inserted_at || (messages[0] && messages[0].createdAt) || null;
    var updatedAt = rawSession.updated_at || (messages[messages.length - 1] && messages[messages.length - 1].createdAt) || null;

    // Serialisable tree info so the chat view can offer branch paging without
    // another trip to the zip.
    var allMessages = Object.keys(nodes).map(function (key) {
      return nodes[key];
    });
    allMessages.sort(function (a, b) { return num(a.id) - num(b.id); });
    var childMap = Object.create(null);
    for (var key in children) {
      if (key === '__root__') continue;
      childMap[key] = children[key];
    }

    return {
      id: str(rawSession.id || ''),
      title: str(rawSession.title || '').trim(),
      pinned: !!rawSession.pinned,
      createdAt: createdAt,
      updatedAt: updatedAt,
      currentMessageId: rawSession.current_message_id != null ? rawSession.current_message_id : null,
      activeLeafId: messages.length ? messages[messages.length - 1].id : null,
      tokens: stats.tokens,
      messageCount: stats.messageCount,
      totalMessageCount: allCount,
      branchCount: Math.max(0, allCount - stats.messageCount),
      userMessages: stats.userMessages,
      assistantMessages: stats.assistantMessages,
      userChars: stats.userChars,
      assistantChars: stats.assistantChars,
      responseChars: stats.responseChars,
      thinkingChars: stats.thinkingChars,
      thinkingCount: stats.thinkingCount,
      toolCalls: stats.toolCalls,
      searches: stats.searches,
      imageSearches: stats.imageSearches,
      opens: stats.opens,
      finds: stats.finds,
      readLinks: stats.readLinks,
      fileCount: stats.fileCount,
      imageCount: stats.imageCount,
      fileBytes: stats.fileBytes,
      risks: stats.risks,
      hasThinking: stats.thinkingCount > 0,
      hasSearch: stats.searches + stats.imageSearches + stats.opens > 0,
      nodes: allMessages,
      children: childMap,
      roots: roots.map(String),
      messages: messages
    };
  }

  /** Walk the session tree following `choices` (Map/object parentId -> childId)
   *  and return the normalized message path, root first. Falls back to the
   *  session's active path for any fork not present in `choices`. */
  function buildPath(session, choices) {
    choices = choices || {};
    var byId = Object.create(null);
    for (var i = 0; i < session.nodes.length; i++) byId[String(session.nodes[i].id)] = session.nodes[i];
    var roots = session.roots.slice();
    var currentRoot = roots.length ? roots[roots.length - 1] : null;
    // Prefer the root of the active path.
    if (session.messages.length) {
      var first = String(session.messages[0].id);
      if (roots.indexOf(first) !== -1) currentRoot = first;
    }
    var path = [];
    var cursor = currentRoot;
    var guard = new Set();
    while (cursor != null && byId[String(cursor)] && !guard.has(String(cursor))) {
      guard.add(String(cursor));
      var node = byId[String(cursor)];
      path.push(node);
      var kids = session.children[String(cursor)] || [];
      if (!kids.length) break;
      var chosen = choices[String(cursor)];
      cursor = chosen != null && kids.indexOf(chosen) !== -1 ? chosen : kids[kids.length - 1];
    }
    return path;
  }

  /** Like buildPath() but returns a session-shaped copy with `messages` set to
   *  the chosen path (used by the viewer after switching a branch). */
  function buildSessionPath(session, choices) {
    var path = buildPath(session, choices);
    var messages = path.map(function (node) {
      var parentId = node.parentId == null ? null : String(node.parentId);
      var siblings = (session.children && session.children[parentId == null ? '__root__' : parentId]) || [node.id];
      return Object.assign({}, node, {
        branch: siblings.length > 1
          ? { parentId: parentId, index: siblings.indexOf(node.id), count: siblings.length }
          : null
      });
    });
    var stats = collectStats(messages);
    return Object.assign({}, session, stats, {
      messages: messages,
      activeLeafId: messages.length ? messages[messages.length - 1].id : null,
      activePathIds: messages.map(function (m) { return m.id; })
    });
  }

  /** Rebuild the active path of a session from its serialised tree only.
   *  Used when importing a DSData JSON backup (which drops the duplicated
   *  `messages` array to save space). */
  function rebuildSession(session) {
    var nodes = session.nodes || [];
    var byId = Object.create(null);
    for (var i = 0; i < nodes.length; i++) byId[String(nodes[i].id)] = nodes[i];
    var cursor = session.activeLeafId != null ? session.activeLeafId : session.currentMessageId
    if (cursor == null || !byId[String(cursor)]) {
      var best = null
      for (var n = 0; n < nodes.length; n++) {
        if (!best || num(nodes[n].id) > num(best.id)) best = nodes[n]
      }
      cursor = best ? best.id : null
    }
    var path = []
    var guard = Object.create(null)
    while (cursor != null && byId[String(cursor)] && !guard[String(cursor)]) {
      guard[String(cursor)] = true
      var node = byId[String(cursor)]
      path.push(node)
      cursor = node.parentId == null ? null : node.parentId
    }
    path.reverse()
    var messages = path.map(function (msg) {
      var parentId = msg.parentId == null ? null : String(msg.parentId)
      var siblings = (session.children && session.children[parentId == null ? '__root__' : parentId]) || [msg.id]
      return Object.assign({}, msg, {
        branch: siblings.length > 1
          ? { parentId: parentId, index: siblings.indexOf(msg.id), count: siblings.length }
          : null
      })
    })
    var stats = collectStats(messages)
    return Object.assign({}, session, stats, {
      messages: messages,
      activeLeafId: messages.length ? messages[messages.length - 1].id : null
    })
  }

  function buildAttachmentIndex(sessions) {
    var index = Object.create(null);
    for (var i = 0; i < sessions.length; i++) {
      var nodes = sessions[i].nodes || [];
      for (var n = 0; n < nodes.length; n++) {
        var files = nodes[n].files || [];
        for (var f = 0; f < files.length; f++) {
          var file = files[f];
          if (!file.exportPath) continue;
          if (!index[file.exportPath]) {
            index[file.exportPath] = {
              name: file.fileName,
              size: file.size,
              isImage: file.isImage
            };
          }
        }
      }
    }
    return index;
  }

  return {
    normalizeMessage: normalizeMessage,
    normalizeSession: normalizeSession,
    resolveActivePath: resolveActivePath,
    buildAttachmentIndex: buildAttachmentIndex,
    buildPath: buildPath,
    buildSessionPath: buildSessionPath,
    rebuildSession: rebuildSession,
    childrenOf: childrenOf,
    collectStats: collectStats
  };
});
