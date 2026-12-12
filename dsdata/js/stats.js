/*
 * DS Data — statistics dashboard.
 *
 * Hand-written SVG/div charts, no chart library, no network.  Attached as
 * DS.stats with the contract:
 *
 *   mount(containerEl)            one-time structure + listeners
 *   render({scope,data,session})  global|session, (re)compute and paint
 *   refresh()                     repaint after settings / i18n / data changes
 *   destroy()                     tear everything down
 *
 * Data comes from normalize.js sessions (tokens/tokenDelta/chars/thinkingChars/
 * toolCalls/files/createdAt/updatedAt/messages) and data.meta.
 */
;(function () {
  'use strict'

  var DS = (window.DS = window.DS || {})
  if (DS.stats) return

  var SVG_NS = 'http://www.w3.org/2000/svg'
  var DAY = 86400000
  var HOUR = 3600000
  var MINUTE = 60000

  /* ------------------------------------------------------------------ *
   * i18n
   * ------------------------------------------------------------------ */

  var MESSAGES = {
    zh: {
      'stats.title': '数据统计',
      'stats.title.session': '会话统计',
      'stats.subtitle.global': '所有会话的汇总概览',
      'stats.subtitle.session': '单个会话的数据概览',
      'stats.loading': '正在计算统计数据…',
      'stats.loadingHint': '数据量较大时可能需要几秒',
      'stats.back': '全局统计',
      'stats.action.csv': '导出 CSV',
      'stats.action.json': '导出 JSON',
      'stats.action.copy': '复制摘要',
      'stats.toast.copied': '统计摘要已复制',
      'stats.toast.copyFailed': '复制失败，请检查剪贴板权限',
      'stats.toast.dayFilter': '已筛选到 {date}',
      'stats.toast.exported': '已导出 {name}',
      'stats.toast.nothing': '当前没有可导出的数据',
      'stats.toast.openFailed': '无法打开会话：应用接口不可用',
      'stats.range.label': '时间范围',
      'stats.range.7': '近 7 天',
      'stats.range.30': '近 30 天',
      'stats.range.90': '近 90 天',
      'stats.range.all': '全部',
      'stats.range.custom': '自定义',
      'stats.range.from': '开始',
      'stats.range.to': '结束',
      'stats.range.span': '{start} – {end}',
      'stats.range.dataSpan': '数据范围：{start} – {end}',
      'stats.range.empty': '所选范围内没有数据',
      'stats.range.invalid': '日期无效，已切换为全部数据',
      'stats.granularity.label': '粒度',
      'stats.granularity.day': '日',
      'stats.granularity.week': '周',
      'stats.granularity.month': '月',
      'stats.metric.label': '指标',
      'stats.metric.tokens': 'Token',
      'stats.metric.messages': '消息',
      'stats.metric.chars': '字符',
      'stats.style.label': '图表样式',
      'stats.style.bar': '柱状',
      'stats.style.line': '折线',
      'stats.topN.label': '排行',
      'stats.percent.label': '占比基准',
      'stats.percent.messages': '按消息数',
      'stats.percent.tokens': '按 Token',
      'stats.toggle.heatmap': '热力图',
      'stats.toggle.tables': '明细表',
      'stats.autoGranularity': '数据跨度较大，已自动按「{g}」聚合',
      'stats.card.sessions': '会话数',
      'stats.card.messages': '消息数',
      'stats.card.tokens': 'Token',
      'stats.card.chars': '字符数',
      'stats.card.span': '时间跨度',
      'stats.card.activeDays': '活跃天数',
      'stats.card.avgTokens': '平均每会话',
      'stats.card.images': '图片',
      'stats.card.files': '附件',
      'stats.card.toolCalls': '工具调用',
      'stats.card.searches': '搜索',
      'stats.card.thinkingChars': '思考字符',
      'stats.card.thinkingTime': '思考耗时',
      'stats.card.branches': '分支消息',
      'stats.card.risks': '内容提示',
      'stats.card.duration': '会话时长',
      'stats.card.userMessages': '用户消息',
      'stats.card.assistantMessages': '助手消息',
      'stats.card.firstMessage': '首条消息',
      'stats.card.lastMessage': '最后消息',
      'stats.card.created': '创建时间',
      'stats.card.updated': '最后更新',
      'stats.card.sessionId': '会话 ID',
      'stats.card.sub.ofAll': '共 {n} 个会话',
      'stats.card.sub.perSessionMsgs': '平均 {v} 条/会话',
      'stats.card.sub.totalTokens': '总计 {v} Token',
      'stats.card.sub.perMessage': '平均 {v}/消息',
      'stats.card.sub.thinking': '思考 {v}',
      'stats.card.sub.activeRatio': '{p} 的天数有活动',
      'stats.card.sub.attachments': '共 {n} 个附件',
      'stats.card.sub.images': '{n} 张图片',
      'stats.card.sub.otherFiles': '其他文件 {n} 个',
      'stats.card.sub.branches': '共 {n} 条消息（含分支）',
      'stats.card.sub.tools': '搜索 {s} · 打开 {o}',
      'stats.card.sub.share': '占 {p}',
      'stats.card.sub.none': '无',
      'stats.card.sub.avgSecs': '平均 {v}s',
      'stats.card.sub.range': '{start} – {end}',
      'stats.section.overview': '概览',
      'stats.section.trend': '时间趋势',
      'stats.section.heatmap': '活跃热力图',
      'stats.section.top': '会话排行',
      'stats.section.hour': '按小时分布',
      'stats.section.weekday': '按星期分布',
      'stats.section.roles': '角色占比',
      'stats.section.thinking': '思考与正文',
      'stats.section.tools': '搜索与工具调用',
      'stats.section.attachments': '附件类型',
      'stats.section.sessions': '会话明细',
      'stats.section.curve': '消息长度与 Token 曲线',
      'stats.section.fragments': '片段类型',
      'stats.section.time': '时间信息',
      'stats.section.messages': '消息明细',
      'stats.label.sessions': '会话数',
      'stats.tip.messages': '{n} 条消息',
      'stats.tip.messages.one': '{n} 条消息',
      'stats.tip.messages.other': '{n} 条消息',
      'stats.tip.sessions': '{n} 个会话',
      'stats.tip.sessions.one': '{n} 个会话',
      'stats.tip.sessions.other': '{n} 个会话',
      'stats.tip.tokens': '{v} Token',
      'stats.tip.topN': '前 {n} 名',
      'stats.tip.chars': '{v} 字符',
      'stats.tip.files.one': '{n} 个文件',
      'stats.tip.files.other': '{n} 个文件',
      'stats.tip.thinking': '{v} 思考字符',
      'stats.tip.role': '{role}',
      'stats.heatmap.less': '少',
      'stats.heatmap.more': '多',
      'stats.heatmap.range': '{start} – {end}',
      'stats.heatmap.cell': '{date}：{text}',
      'stats.heatmap.clickHint': '点击某一天可按当天筛选',
      'stats.heatmap.aria': '活跃热力图，{start} 至 {end}',
      'stats.role.user': '用户',
      'stats.role.assistant': '助手',
      'stats.role.percent': '{p}',
      'stats.thinking.ratio': '思考占比',
      'stats.thinking.body': '正文',
      'stats.thinking.think': '思考',
      'stats.thinking.count.one': '{n} 条消息包含思考',
      'stats.thinking.count.other': '{n} 条消息包含思考',
      'stats.thinking.time': '总思考耗时',
      'stats.thinking.avg': '平均每条',
      'stats.thinking.none': '没有思考内容',
      'stats.tool.search': '搜索',
      'stats.tool.imageSearch': '图片搜索',
      'stats.tool.open': '打开链接',
      'stats.tool.find': '页内查找',
      'stats.tool.readLink': '阅读链接',
      'stats.tool.total': '工具调用总数',
      'stats.tool.queries': '查询词',
      'stats.tool.topQueries': '高频查询词',
      'stats.tool.none': '没有工具调用',
      'stats.tool.count.one': '{n} 次',
      'stats.tool.count.other': '{n} 次',
      'stats.attach.images': '图片',
      'stats.attach.others': '其他文件',
      'stats.attach.total': '附件总数',
      'stats.attach.bytes': '总大小',
      'stats.attach.byType': '按文件类型',
      'stats.attach.none': '没有附件',
      'stats.attach.count.one': '{n} 个',
      'stats.attach.count.other': '{n} 个',
      'stats.fragment.REQUEST': '用户输入',
      'stats.fragment.RESPONSE': '回复',
      'stats.fragment.TEMPLATE_RESPONSE': '模板回复',
      'stats.fragment.THINK': '思考',
      'stats.fragment.FILE': '附件',
      'stats.fragment.TOOL_SEARCH': '搜索',
      'stats.fragment.TOOL_OPEN': '打开链接',
      'stats.fragment.TOOL_FIND': '页内查找',
      'stats.fragment.TOOL_IMAGE_SEARCH': '图片搜索',
      'stats.fragment.READ_LINK': '阅读链接',
      'stats.fragment.CONTENT_RISK': '内容提示',
      'stats.fragment.other': '其他',
      'stats.fragment.empty': '没有片段数据',
      'stats.table.col.rank': '排名',
      'stats.table.col.title': '标题',
      'stats.table.col.date': '日期',
      'stats.table.col.messages': '消息',
      'stats.table.col.tokens': 'Token',
      'stats.table.col.chars': '字符',
      'stats.table.col.tools': '工具',
      'stats.table.col.files': '附件',
      'stats.table.col.thinking': '思考',
      'stats.table.col.branches': '分支',
      'stats.table.col.role': '角色',
      'stats.table.col.time': '时间',
      'stats.table.col.index': '#',
      'stats.table.empty': '没有符合条件的会话',
      'stats.table.emptyHint': '调整时间范围或导入更多数据试试',
      'stats.table.pagination': '第 {page} / {pages} 页',
      'stats.table.prev': '上一页',
      'stats.table.next': '下一页',
      'stats.table.showing': '{from}–{to}，共 {total} 个',
      'stats.table.sort': '按 {column} 排序',
      'stats.table.jump': '打开会话',
      'stats.table.titleFallback': '未命名会话',
      'stats.table.rows': '{n} 行',
      'stats.table.messageEmpty': '没有消息',
      'stats.time.created': '创建时间',
      'stats.time.updated': '最后更新',
      'stats.time.first': '首条消息',
      'stats.time.last': '最后消息',
      'stats.time.duration': '持续时间',
      'stats.time.activeDays': '活跃天数',
      'stats.time.months': '{n} 个月',
      'stats.time.days.one': '{n} 天',
      'stats.time.days.other': '{n} 天',
      'stats.time.hours.one': '{n} 小时',
      'stats.time.hours.other': '{n} 小时',
      'stats.time.minutes.one': '{n} 分钟',
      'stats.time.minutes.other': '{n} 分钟',
      'stats.time.seconds.one': '{n} 秒',
      'stats.time.seconds.other': '{n} 秒',
      'stats.time.none': '未知',
      'stats.empty.noData': '暂无数据',
      'stats.empty.noDataHint': '导入 DeepSeek 导出包后即可查看统计',
      'stats.empty.range': '该时间范围内没有消息',
      'stats.empty.rangeHint': '试试扩大时间范围或选择「全部」',
      'stats.empty.chart': '数据不足，无法绘制',
      'stats.empty.chartHint': '当前筛选条件下没有数据点',
      'stats.empty.session': '找不到会话',
      'stats.empty.sessionHint': '返回全局统计后选择一个会话',
      'stats.empty.oneSession': '目前只有 1 个会话',
      'stats.empty.oneSessionHint': '部分图表在单个会话下会比较空',
      'stats.empty.oneDay': '数据只覆盖 1 天',
      'stats.empty.oneDayHint': '趋势图按天聚合时只有一个数据点',
      'stats.chart.aria': '图表：{title}，{n} 个数据点',
      'stats.chart.legend': '图例',
      'stats.hour.label': '{h} 时',
      'stats.weekday.mon': '一',
      'stats.weekday.tue': '二',
      'stats.weekday.wed': '三',
      'stats.weekday.thu': '四',
      'stats.weekday.fri': '五',
      'stats.weekday.sat': '六',
      'stats.weekday.sun': '日',
      'stats.footer.source': '数据源：{source}',
      'stats.footer.counts': '{sessions} 个会话 · {messages} 条消息 · {attachments} 个附件',
      'stats.footer.range': '数据范围 {start} – {end}',
      'stats.footer.version': '格式版本 {v}',
      'stats.scope.global': '全局',
      'stats.scope.session': '单会话',
      'stats.branch.note': '当前统计基于会话的当前分支路径',
      'stats.branch.count.one': '{n} 条分支消息',
      'stats.branch.count.other': '{n} 条分支消息',
      'stats.copy.heading': 'DSData 统计摘要',
      'stats.copy.scope': '范围：{scope}',
      'stats.copy.range': '时间：{range}',
      'stats.copy.totals': '会话 {sessions} · 消息 {messages} · Token {tokens} · 字符 {chars} · 活跃 {days} 天',
      'stats.copy.top': '前 {n} 名：',
      'stats.copy.topRow': '{title} — {value}',
      'stats.note.noTools': '没有搜索或工具调用记录',
      'stats.metric.unit': '{value}'
    },
    en: {
      'stats.title': 'Statistics',
      'stats.title.session': 'Session statistics',
      'stats.subtitle.global': 'Aggregated overview of every session',
      'stats.subtitle.session': 'Metrics for one conversation',
      'stats.loading': 'Computing statistics…',
      'stats.loadingHint': 'Large exports can take a few seconds',
      'stats.back': 'All statistics',
      'stats.action.csv': 'Export CSV',
      'stats.action.json': 'Export JSON',
      'stats.action.copy': 'Copy summary',
      'stats.toast.copied': 'Summary copied',
      'stats.toast.copyFailed': 'Copy failed — check clipboard permission',
      'stats.toast.dayFilter': 'Filtered to {date}',
      'stats.toast.exported': 'Exported {name}',
      'stats.toast.nothing': 'Nothing to export yet',
      'stats.toast.openFailed': 'Cannot open session: app API unavailable',
      'stats.range.label': 'Date range',
      'stats.range.7': 'Last 7 days',
      'stats.range.30': 'Last 30 days',
      'stats.range.90': 'Last 90 days',
      'stats.range.all': 'All time',
      'stats.range.custom': 'Custom',
      'stats.range.from': 'From',
      'stats.range.to': 'To',
      'stats.range.span': '{start} – {end}',
      'stats.range.dataSpan': 'Data range: {start} – {end}',
      'stats.range.empty': 'No data in the selected range',
      'stats.range.invalid': 'Invalid dates — switched to all data',
      'stats.granularity.label': 'Granularity',
      'stats.granularity.day': 'Day',
      'stats.granularity.week': 'Week',
      'stats.granularity.month': 'Month',
      'stats.metric.label': 'Metric',
      'stats.metric.tokens': 'Tokens',
      'stats.metric.messages': 'Messages',
      'stats.metric.chars': 'Characters',
      'stats.style.label': 'Style',
      'stats.style.bar': 'Bars',
      'stats.style.line': 'Line',
      'stats.topN.label': 'Top',
      'stats.percent.label': 'Share by',
      'stats.percent.messages': 'Messages',
      'stats.percent.tokens': 'Tokens',
      'stats.toggle.heatmap': 'Heatmap',
      'stats.toggle.tables': 'Tables',
      'stats.autoGranularity': 'Wide date span — aggregated by {g}',
      'stats.card.sessions': 'Sessions',
      'stats.card.messages': 'Messages',
      'stats.card.tokens': 'Tokens',
      'stats.card.chars': 'Characters',
      'stats.card.span': 'Time span',
      'stats.card.activeDays': 'Active days',
      'stats.card.avgTokens': 'Tokens per session',
      'stats.card.images': 'Images',
      'stats.card.files': 'Attachments',
      'stats.card.toolCalls': 'Tool calls',
      'stats.card.searches': 'Searches',
      'stats.card.thinkingChars': 'Thinking chars',
      'stats.card.thinkingTime': 'Thinking time',
      'stats.card.branches': 'Branched messages',
      'stats.card.risks': 'Content notices',
      'stats.card.duration': 'Duration',
      'stats.card.userMessages': 'User messages',
      'stats.card.assistantMessages': 'Assistant messages',
      'stats.card.firstMessage': 'First message',
      'stats.card.lastMessage': 'Last message',
      'stats.card.created': 'Created',
      'stats.card.updated': 'Last updated',
      'stats.card.sessionId': 'Session ID',
      'stats.card.sub.ofAll': '{n} total',
      'stats.card.sub.perSessionMsgs': '{v} per session',
      'stats.card.sub.totalTokens': 'Total {v} tokens',
      'stats.card.sub.perMessage': '{v} per message',
      'stats.card.sub.thinking': '{v} thinking',
      'stats.card.sub.activeRatio': 'Active on {p} of days',
      'stats.card.sub.attachments': '{n} attachments',
      'stats.card.sub.images': '{n} images',
      'stats.card.sub.otherFiles': '{n} other files',
      'stats.card.sub.branches': '{n} messages incl. branches',
      'stats.card.sub.tools': '{s} searches · {o} opens',
      'stats.card.sub.share': '{p} of total',
      'stats.card.sub.none': 'None',
      'stats.card.sub.avgSecs': '{v}s on average',
      'stats.card.sub.range': '{start} – {end}',
      'stats.section.overview': 'Overview',
      'stats.section.trend': 'Activity over time',
      'stats.section.heatmap': 'Activity calendar',
      'stats.section.top': 'Top sessions',
      'stats.section.hour': 'Messages by hour',
      'stats.section.weekday': 'Messages by weekday',
      'stats.section.roles': 'Role split',
      'stats.section.thinking': 'Thinking vs response',
      'stats.section.tools': 'Search & tool calls',
      'stats.section.attachments': 'Attachments',
      'stats.section.sessions': 'Session table',
      'stats.section.curve': 'Message length & tokens',
      'stats.section.fragments': 'Fragment types',
      'stats.section.time': 'Timing',
      'stats.section.messages': 'Message table',
      'stats.label.sessions': 'Sessions',
      'stats.tip.messages': '{n} messages',
      'stats.tip.messages.one': '{n} message',
      'stats.tip.messages.other': '{n} messages',
      'stats.tip.sessions': '{n} sessions',
      'stats.tip.sessions.one': '{n} session',
      'stats.tip.sessions.other': '{n} sessions',
      'stats.tip.tokens': '{v} tokens',
      'stats.tip.topN': 'Top {n}',
      'stats.tip.chars': '{v} characters',
      'stats.tip.files.one': '{n} file',
      'stats.tip.files.other': '{n} files',
      'stats.tip.thinking': '{v} thinking chars',
      'stats.tip.role': '{role}',
      'stats.heatmap.less': 'Less',
      'stats.heatmap.more': 'More',
      'stats.heatmap.range': '{start} – {end}',
      'stats.heatmap.cell': '{date}: {text}',
      'stats.heatmap.clickHint': 'Click a day to filter to it',
      'stats.heatmap.aria': 'Activity calendar from {start} to {end}',
      'stats.role.user': 'User',
      'stats.role.assistant': 'Assistant',
      'stats.role.percent': '{p}',
      'stats.thinking.ratio': 'Thinking ratio',
      'stats.thinking.body': 'Response',
      'stats.thinking.think': 'Thinking',
      'stats.thinking.count.one': '{n} message with thinking',
      'stats.thinking.count.other': '{n} messages with thinking',
      'stats.thinking.time': 'Total thinking time',
      'stats.thinking.avg': 'Average per message',
      'stats.thinking.none': 'No thinking content',
      'stats.tool.search': 'Search',
      'stats.tool.imageSearch': 'Image search',
      'stats.tool.open': 'Open link',
      'stats.tool.find': 'Find in page',
      'stats.tool.readLink': 'Read link',
      'stats.tool.total': 'Total tool calls',
      'stats.tool.queries': 'Query terms',
      'stats.tool.topQueries': 'Top query terms',
      'stats.tool.none': 'No tool calls',
      'stats.tool.count.one': '{n} call',
      'stats.tool.count.other': '{n} calls',
      'stats.attach.images': 'Images',
      'stats.attach.others': 'Other files',
      'stats.attach.total': 'Attachments',
      'stats.attach.bytes': 'Total size',
      'stats.attach.byType': 'By file type',
      'stats.attach.none': 'No attachments',
      'stats.attach.count.one': '{n} file',
      'stats.attach.count.other': '{n} files',
      'stats.fragment.REQUEST': 'User prompt',
      'stats.fragment.RESPONSE': 'Response',
      'stats.fragment.TEMPLATE_RESPONSE': 'Template response',
      'stats.fragment.THINK': 'Thinking',
      'stats.fragment.FILE': 'File',
      'stats.fragment.TOOL_SEARCH': 'Search',
      'stats.fragment.TOOL_OPEN': 'Open link',
      'stats.fragment.TOOL_FIND': 'Find in page',
      'stats.fragment.TOOL_IMAGE_SEARCH': 'Image search',
      'stats.fragment.READ_LINK': 'Read link',
      'stats.fragment.CONTENT_RISK': 'Content notice',
      'stats.fragment.other': 'Other',
      'stats.fragment.empty': 'No fragment data',
      'stats.table.col.rank': 'Rank',
      'stats.table.col.title': 'Title',
      'stats.table.col.date': 'Date',
      'stats.table.col.messages': 'Messages',
      'stats.table.col.tokens': 'Tokens',
      'stats.table.col.chars': 'Characters',
      'stats.table.col.tools': 'Tools',
      'stats.table.col.files': 'Files',
      'stats.table.col.thinking': 'Thinking',
      'stats.table.col.branches': 'Branches',
      'stats.table.col.role': 'Role',
      'stats.table.col.time': 'Time',
      'stats.table.col.index': '#',
      'stats.table.empty': 'No sessions match',
      'stats.table.emptyHint': 'Try a different date range or import more data',
      'stats.table.pagination': 'Page {page} / {pages}',
      'stats.table.prev': 'Previous',
      'stats.table.next': 'Next',
      'stats.table.showing': '{from}–{to} of {total}',
      'stats.table.sort': 'Sort by {column}',
      'stats.table.jump': 'Open session',
      'stats.table.titleFallback': 'Untitled session',
      'stats.table.rows': '{n} rows',
      'stats.table.messageEmpty': 'No messages',
      'stats.time.created': 'Created',
      'stats.time.updated': 'Last updated',
      'stats.time.first': 'First message',
      'stats.time.last': 'Last message',
      'stats.time.duration': 'Duration',
      'stats.time.activeDays': 'Active days',
      'stats.time.months': '{n} months',
      'stats.time.days.one': '{n} day',
      'stats.time.days.other': '{n} days',
      'stats.time.hours.one': '{n} hour',
      'stats.time.hours.other': '{n} hours',
      'stats.time.minutes.one': '{n} minute',
      'stats.time.minutes.other': '{n} minutes',
      'stats.time.seconds.one': '{n} second',
      'stats.time.seconds.other': '{n} seconds',
      'stats.time.none': 'Unknown',
      'stats.empty.noData': 'No data yet',
      'stats.empty.noDataHint': 'Import a DeepSeek export to see statistics',
      'stats.empty.range': 'No messages in this range',
      'stats.empty.rangeHint': 'Try a wider range or choose All time',
      'stats.empty.chart': 'Not enough data to chart',
      'stats.empty.chartHint': 'No data points match the current filters',
      'stats.empty.session': 'Session not found',
      'stats.empty.sessionHint': 'Go back to all statistics and pick a session',
      'stats.empty.oneSession': 'Only one session so far',
      'stats.empty.oneSessionHint': 'Some charts look sparse with a single session',
      'stats.empty.oneDay': 'Data covers a single day',
      'stats.empty.oneDayHint': 'The daily trend has just one data point',
      'stats.chart.aria': 'Chart: {title}, {n} data points',
      'stats.chart.legend': 'Legend',
      'stats.hour.label': '{h}:00',
      'stats.weekday.mon': 'Mon',
      'stats.weekday.tue': 'Tue',
      'stats.weekday.wed': 'Wed',
      'stats.weekday.thu': 'Thu',
      'stats.weekday.fri': 'Fri',
      'stats.weekday.sat': 'Sat',
      'stats.weekday.sun': 'Sun',
      'stats.footer.source': 'Source: {source}',
      'stats.footer.counts': '{sessions} sessions · {messages} messages · {attachments} attachments',
      'stats.footer.range': 'Data range {start} – {end}',
      'stats.footer.version': 'Format version {v}',
      'stats.scope.global': 'All',
      'stats.scope.session': 'Session',
      'stats.branch.note': 'Statistics follow the active branch path of this session',
      'stats.branch.count.one': '{n} branched message',
      'stats.branch.count.other': '{n} branched messages',
      'stats.copy.heading': 'DSData statistics summary',
      'stats.copy.scope': 'Scope: {scope}',
      'stats.copy.range': 'Range: {range}',
      'stats.copy.totals': '{sessions} sessions · {messages} messages · {tokens} tokens · {chars} characters · {days} active days',
      'stats.copy.top': 'Top {n}:',
      'stats.copy.topRow': '{title} — {value}',
      'stats.note.noTools': 'No search or tool call records',
      'stats.metric.unit': '{value}'
    }
  }

  var i18nRegistered = false
  function registerI18n () {
    if (i18nRegistered) return
    if (!DS.i18n || typeof DS.i18n.define !== 'function') return
    try {
      DS.i18n.define(MESSAGES)
      i18nRegistered = true
    } catch (err) { /* i18n not ready yet; retried from mount() */ }
  }
  registerI18n()

  function t (key, vars) {
    var out
    try { out = DS.i18n && typeof DS.i18n.t === 'function' ? DS.i18n.t(key, vars) : key } catch (err) { out = key }
    if (out == null) out = key
    if (out === key && vars) {
      // i18n may be missing entirely: still interpolate so dev pages stay sane
      out = key
    }
    return String(out)
  }
  function tp (key, n, vars) {
    var suffix = n === 1 ? '.one' : '.other'
    var merged = assign({ n: n }, vars || {})
    var out = t(key + suffix, merged)
    if (out === key + suffix) out = t(key, merged)
    return out
  }
  function lang () {
    try { if (DS.i18n && typeof DS.i18n.lang === 'function') return DS.i18n.lang() === 'en' ? 'en' : 'zh' } catch (err) {}
    return 'zh'
  }
  function locale () { return lang() === 'en' ? 'en-US' : 'zh-CN' }

  /* ------------------------------------------------------------------ *
   * generic helpers
   * ------------------------------------------------------------------ */

  function assign (target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i]
      if (!src) continue
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k]
    }
    return target
  }
  function isFn (v) { return typeof v === 'function' }
  function num (v) { var n = Number(v); return isFinite(n) ? n : 0 }
  function clamp (v, min, max) { return v < min ? min : v > max ? max : v }
  function el (tag, attrs, children) {
    var node = document.createElement(tag)
    applyAttrs(node, attrs)
    append(node, children)
    return node
  }
  function svg (tag, attrs, children) {
    var node = document.createElementNS(SVG_NS, tag)
    applyAttrs(node, attrs)
    append(node, children)
    return node
  }
  function applyAttrs (node, attrs) {
    if (!attrs) return
    for (var key in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue
      var value = attrs[key]
      if (value == null || value === false) continue
      if (key === 'class') node.setAttribute('class', value)
      else if (key === 'text') node.textContent = String(value)
      else if (key === 'dataset') { for (var d in value) if (value[d] != null) node.dataset[d] = value[d] }
      else if (key.length > 2 && key.slice(0, 2) === 'on' && isFn(value)) {
        node.addEventListener(key.slice(2).toLowerCase(), value)
      } else if (key === 'style' && typeof value === 'object') {
        for (var p in value) node.style[p] = value[p]
      } else if (value === true) node.setAttribute(key, '')
      else node.setAttribute(key, String(value))
    }
  }
  function append (node, children) {
    if (children == null) return
    if (Array.isArray(children)) {
      for (var i = 0; i < children.length; i++) append(node, children[i])
      return
    }
    if (typeof children === 'string' || typeof children === 'number') {
      node.appendChild(document.createTextNode(String(children)))
      return
    }
    if (children.nodeType) node.appendChild(children)
  }
  function clear (node) { while (node && node.firstChild) node.removeChild(node.firstChild) }
  function esc (s) {
    if (s == null) return ''
    if (DS.util && isFn(DS.util.esc)) { try { return DS.util.esc(String(s)) } catch (err) {} }
    return String(s).replace(/[&<>"']/g, function (ch) {
      return ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : '&#39;'
    })
  }
  function fmtInt (n) {
    var v = Math.round(num(n))
    if (DS.util && isFn(DS.util.fmtNum)) { try { return DS.util.fmtNum(v) } catch (err) {} }
    return v.toLocaleString(locale())
  }
  function fmtCompact (n) {
    var v = num(n)
    if (DS.util && isFn(DS.util.fmtCompact)) { try { return DS.util.fmtCompact(v) } catch (err) {} }
    var abs = Math.abs(v)
    if (abs >= 1e9) return trimFixed(v / 1e9) + 'B'
    if (abs >= 1e6) return trimFixed(v / 1e6) + 'M'
    if (abs >= 1e3) return trimFixed(v / 1e3) + 'k'
    return fmtInt(v)
  }
  function trimFixed (v) {
    var fixed = v.toFixed(v < 10 ? 1 : 0)
    return fixed.replace(/\.0$/, '')
  }
  function fmtTokens (n) {
    if (DS.util && isFn(DS.util.fmtTokens)) { try { return DS.util.fmtTokens(n) } catch (err) {} }
    return fmtCompact(n)
  }
  function fmtBytes (n) {
    if (DS.util && isFn(DS.util.fmtBytes)) { try { return DS.util.fmtBytes(n) } catch (err) {} }
    var v = num(n)
    if (!v) return '0 B'
    var units = ['B', 'KB', 'MB', 'GB', 'TB']
    var i = Math.min(units.length - 1, Math.floor(Math.log(Math.abs(v)) / Math.log(1024)))
    var value = v / Math.pow(1024, i)
    return (i === 0 ? Math.round(value) : value.toFixed(value < 10 ? 1 : 0)) + ' ' + units[i]
  }
  function pct (ratio) {
    var r = clamp(num(ratio), 0, 1)
    if (r > 0 && r < 0.01) return '<1%'
    if (r > 0.99 && r < 1) return '>99%'
    var rounded = Math.round(r * 1000) / 10
    return (Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)) + '%'
  }
  function fmtNumberByMetric (metric, v) {
    return metric === 'tokens' ? fmtTokens(v) : metric === 'chars' ? fmtCompact(v) : fmtInt(v)
  }

  /* ---- dates (local time, Intl) ---- */

  function parseTime (v) {
    if (v == null) return 0
    if (typeof v === 'number') return isFinite(v) ? v : 0
    var ms = Date.parse(v)
    return isFinite(ms) ? ms : 0
  }
  function startOfDay (ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
  function endOfDay (ts) { var d = new Date(ts); d.setHours(23, 59, 59, 999); return d.getTime() }
  function addDays (ts, n) { var d = new Date(ts); d.setDate(d.getDate() + n); return d.getTime() }
  function startOfWeek (ts) {
    var d = new Date(startOfDay(ts))
    var day = (d.getDay() + 6) % 7 // Monday = 0
    d.setDate(d.getDate() - day)
    return d.getTime()
  }
  function startOfMonth (ts) { var d = new Date(ts); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime() }
  function addMonths (ts, n) { var d = new Date(ts); d.setMonth(d.getMonth() + n); return d.getTime() }
  function dayKey (ts) {
    var d = new Date(ts)
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
  }
  function pad2 (n) { return n < 10 ? '0' + n : String(n) }
  function weekdayIndex (ts) { return (new Date(ts).getDay() + 6) % 7 } // Monday = 0 .. Sunday = 6
  function dateFmt (options) {
    try { return new Intl.DateTimeFormat(locale(), options) } catch (err) { return null }
  }
  var fmtCache = {}
  function cachedFmt (name, options) {
    if (!fmtCache[name]) fmtCache[name] = dateFmt(options)
    return fmtCache[name]
  }
  function fmtDate (ts) { // e.g. 2026/8/23 or Aug 23, 2026
    var f = cachedFmt('date', { year: 'numeric', month: 'short', day: 'numeric' })
    try { return f ? f.format(new Date(ts)) : new Date(ts).toLocaleDateString(locale()) } catch (err) { return '' }
  }
  function fmtDateShort (ts) { // 8/23
    var d = new Date(ts)
    return (d.getMonth() + 1) + '/' + d.getDate()
  }
  function fmtMonthShort (ts) {
    var f = cachedFmt('month', { month: 'short' })
    try { return f ? f.format(new Date(ts)) : String(new Date(ts).getMonth() + 1) } catch (err) { return '' }
  }
  function fmtMonthLong (ts) {
    var f = cachedFmt('monthLong', { year: 'numeric', month: 'short' })
    try { return f ? f.format(new Date(ts)) : fmtDate(ts) } catch (err) { return '' }
  }
  function fmtDateTime (ts) {
    var f = cachedFmt('datetime', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    try { return f ? f.format(new Date(ts)) : fmtDate(ts) } catch (err) { return '' }
  }
  function fmtTime (ts) {
    var f = cachedFmt('time', { hour: '2-digit', minute: '2-digit' })
    try { return f ? f.format(new Date(ts)) : '' } catch (err) { return '' }
  }
  function fmtSpan (ms) {
    if (!isFinite(ms) || ms <= 0) return t('stats.time.none')
    if (ms >= 60 * DAY) return t('stats.time.months', { n: Math.round((ms / DAY / 30.44) * 10) / 10 })
    if (ms >= DAY) return tp('stats.time.days', Math.round(ms / DAY), { n: Math.round(ms / DAY) })
    if (ms >= HOUR) return tp('stats.time.hours', Math.round(ms / HOUR), { n: Math.round(ms / HOUR) })
    if (ms >= MINUTE) return tp('stats.time.minutes', Math.round(ms / MINUTE), { n: Math.round(ms / MINUTE) })
    return tp('stats.time.seconds', Math.max(1, Math.round(ms / 1000)), { n: Math.max(1, Math.round(ms / 1000)) })
  }
  function fmtDuration (seconds) {
    var s = num(seconds)
    if (!s) return '0s'
    if (s >= 3600) { var h = s / 3600; return (h >= 10 ? Math.round(h) : Math.round(h * 10) / 10) + 'h' }
    if (s >= 60) { var m = s / 60; return (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10) + 'm' }
    return Math.round(s) + 's'
  }
  function niceMax (v) {
    var value = num(v)
    if (value <= 1) return 1
    var pow = Math.pow(10, Math.floor(Math.log(value) / Math.LN10))
    var frac = value / pow
    var nice = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 5 ? 5 : 10
    return nice * pow
  }
  // Integer-friendly scale so Y ticks never read 66.667 / 33.333.
  function niceScale (rawMax, grid) {
    var max = num(rawMax) || 1
    var n = Math.max(1, Math.round(grid || 4))
    var step = niceMax(max / n)
    step = Math.max(1, Math.ceil(step))
    return { max: step * n, step: step, grid: n }
  }

  /* ---- settings ---- */

  var SETTING_MAP = {
    defaultRange: 'range',
    metric: 'metric',
    granularity: 'granularity',
    topN: 'topN',
    showHeatmap: 'showHeatmap',
    showTables: 'showTables',
    chartStyle: 'chartStyle',
    percentMode: 'percentMode'
  }
  var RANGES = ['7', '30', '90', 'all', 'custom']
  var METRICS = ['tokens', 'messages', 'chars']
  var GRANULARITIES = ['day', 'week', 'month']
  var STYLES = ['bar', 'line']
  var PERCENTS = ['messages', 'tokens']

  function getSettings () {
    try {
      if (DS.settings && isFn(DS.settings.get)) {
        var s = DS.settings.get()
        if (s && typeof s === 'object') return s
      }
    } catch (err) {}
    return null
  }
  function readSetting (settings, key) {
    if (!settings) return undefined
    if (Object.prototype.hasOwnProperty.call(settings, key)) return settings[key]
    var parts = key.split('.')
    var cursor = settings
    for (var i = 0; i < parts.length; i++) {
      if (!cursor || typeof cursor !== 'object' || !Object.prototype.hasOwnProperty.call(cursor, parts[i])) return undefined
      cursor = cursor[parts[i]]
    }
    return cursor
  }
  function normalizeSetting (field, raw) {
    var value
    if (field === 'range') {
      value = String(raw)
      return RANGES.indexOf(value) === -1 ? null : value
    }
    if (field === 'metric') { value = String(raw); return METRICS.indexOf(value) === -1 ? null : value }
    if (field === 'granularity') { value = String(raw); return GRANULARITIES.indexOf(value) === -1 ? null : value }
    if (field === 'chartStyle') { value = String(raw); return STYLES.indexOf(value) === -1 ? null : value }
    if (field === 'percentMode') { value = String(raw); return PERCENTS.indexOf(value) === -1 ? null : value }
    if (field === 'topN') { value = parseInt(raw, 10); return isFinite(value) ? clamp(value, 3, 50) : null }
    if (field === 'showHeatmap' || field === 'showTables') {
      if (raw === true || raw === 1 || raw === '1' || raw === 'true' || raw === 'on') return true
      if (raw === false || raw === 0 || raw === '0' || raw === 'false' || raw === 'off') return false
      return null
    }
    return null
  }
  function persistSetting (key, value) {
    try {
      var st = DS.settings
      if (!st) return
      if (isFn(st.set)) st.set(key, value)
      else if (isFn(st.update)) st.update(key, value)
      else if (isFn(st.save)) st.save(key, value)
    } catch (err) { /* settings may reject unknown keys — module state still applies */ }
  }

  /* ------------------------------------------------------------------ *
   * module state
   * ------------------------------------------------------------------ */

  var state = {
    scope: 'global',
    range: '30',
    customFrom: '',
    customTo: '',
    metric: 'tokens',
    granularity: 'day',
    topN: 10,
    chartStyle: 'bar',
    percentMode: 'messages',
    showHeatmap: true,
    showTables: true,
    sortKey: 'updatedAt',
    sortDir: -1,
    page: 1,
    pageSize: 15,
    msgSortKey: 'index',
    msgSortDir: 1,
    msgPage: 1,
    msgPageSize: 20,
    curveMetric: 'tokens'
  }

  var hostEl = null
  var rootEl = null
  var tooltipEl = null
  var dataRef = null
  var sessionRef = null
  var unsubs = []
  var mounted = false
  var paintToken = 0
  var pendingJob = null
  var resizeTimer = null
  var lastView = null
  var lastRenderOpts = null
  var toastTimer = null
  var dayCache = { ref: null, map: null, min: 0, max: 0, messages: 0 }
  var suppressAdopt = false

  /* ------------------------------------------------------------------ *
   * data resolution
   * ------------------------------------------------------------------ */

  function resolveData () {
    try {
      if (DS.state && DS.state.data) return DS.state.data
    } catch (err) {}
    try {
      if (DS.store && isFn(DS.store.getData)) return DS.store.getData()
    } catch (err) {}
    return null
  }

  function sessionsOf (data) {
    return data && Array.isArray(data.sessions) ? data.sessions : []
  }

  function findSession (id) {
    if (id == null) return null
    var list = sessionsOf(dataRef)
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i]
    return null
  }

  function countMessages (data) {
    var list = sessionsOf(data)
    var total = 0
    for (var i = 0; i < list.length; i++) total += (list[i].messages && list[i].messages.length) || 0
    return total
  }

  /* ------------------------------------------------------------------ *
   * public mount / render / refresh / destroy
   * ------------------------------------------------------------------ */

  function mount (container) {
    if (!container || !container.nodeType) return
    if (mounted && hostEl === container) { registerI18n(); return }
    if (mounted) destroy()
    hostEl = container
    mounted = true
    registerI18n()
    adoptSettings()
    clear(hostEl)
    rootEl = el('div', { class: 'stats', dataset: { scope: state.scope } })
    hostEl.appendChild(rootEl)
    tooltipEl = el('div', { class: 'stats-tooltip', role: 'status', 'aria-live': 'polite' })
    tooltipEl.hidden = true
    rootEl.appendChild(tooltipEl)

    bindGlobalEvents()
  }

  function bindGlobalEvents () {
    unbindGlobalEvents()
    if (DS.settings && isFn(DS.settings.onChange)) {
      var off = DS.settings.onChange(function () {
        if (suppressAdopt) return
        var changed = adoptSettings()
        if (changed) scheduleRepaint()
      })
      if (isFn(off)) unsubs.push(off)
    }
    if (DS.i18n && isFn(DS.i18n.onChange)) {
      var offLang = DS.i18n.onChange(function () {
        /* Intl formatters bake the locale in: rebuild them on language change. */
        fmtCache = {}
        scheduleRepaint()
      })
      if (isFn(offLang)) unsubs.push(offLang)
    }
    if (window.addEventListener) {
      var onResize = function () {
        if (resizeTimer) clearTimeout(resizeTimer)
        resizeTimer = setTimeout(function () {
          resizeTimer = null
          var active = document.activeElement
          if (active && rootEl && rootEl.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return
          drawCharts()
        }, 180)
      }
      window.addEventListener('resize', onResize)
      unsubs.push(function () { window.removeEventListener('resize', onResize) })
      var onTheme = function () { /* colours are pure CSS variables — only charts need no repaint */ }
      unsubs.push(onTheme)
    }
  }

  function unbindGlobalEvents () {
    for (var i = 0; i < unsubs.length; i++) {
      try { if (isFn(unsubs[i])) unsubs[i]() } catch (err) {}
    }
    unsubs = []
    if (resizeTimer) { clearTimeout(resizeTimer); resizeTimer = null }
  }

  function setScopeOpts (opts) {
    if (!opts || typeof opts !== 'object') return
    lastRenderOpts = assign({}, lastRenderOpts || {}, opts)
    var scope = opts.scope === 'session' ? 'session' : opts.scope === 'global' ? 'global' : state.scope
    if (scope !== state.scope) {
      state.scope = scope
      state.sortKey = 'updatedAt'
      state.sortDir = -1
      state.page = 1
      state.msgPage = 1
    }
    if (opts.data !== undefined) dataRef = opts.data
    if (opts.session !== undefined) sessionRef = opts.session
    if (opts.sessionId !== undefined) {
      sessionRef = findSessionById(opts.sessionId)
    }
  }
  function findSessionById (id) {
    var list = sessionsOf(dataRef)
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i]
    return null
  }

  function render (opts) {
    if (!mounted) return
    suppressAdopt = true
    try {
      setScopeOpts(opts)
      if (dataRef == null) dataRef = resolveData()
      else if (!opts || opts.data === undefined) dataRef = resolveData() || dataRef
      if (state.scope === 'session' && !sessionRef) {
        var id = null
        try { id = DS.state && DS.state.sessionId } catch (err) {}
        sessionRef = findSessionById(id)
      }
      if (state.scope === 'global') sessionRef = null
    } finally { suppressAdopt = false }
    scheduleRepaint()
  }

  function refresh () {
    if (!mounted) return
    if (!lastRenderOpts || lastRenderOpts.data === undefined) {
      var fresh = resolveData()
      if (fresh) dataRef = fresh
    }
    if (state.scope === 'session' && sessionRef && dataRef) {
      var byId = findSessionById(sessionRef.id)
      if (byId) sessionRef = byId
    }
    scheduleRepaint()
  }

  function scheduleRepaint () {
    if (!mounted) return
    if (pendingJob != null) {
      if (isFn(window.cancelIdleCallback)) { try { window.cancelIdleCallback(pendingJob) } catch (err) {} }
      if (pendingJob.__t) { clearTimeout(pendingJob.__t) }
      pendingJob = null
    }
    var total = countMessages(dataRef)
    if (total > 12000 && isFn(window.requestIdleCallback)) {
      showLoading()
      var token = ++paintToken
      pendingJob = window.requestIdleCallback(function () {
        pendingJob = null
        if (token === paintToken) paintSafely()
      }, { timeout: 400 })
      return
    }
    paintSafely()
  }

  function paintSafely () {
    try {
      paint()
    } catch (err) {
      if (window.console && console.error) console.error('[stats] render failed', err)
      if (rootEl) {
        clear(rootEl)
        rootEl.appendChild(el('div', { class: 'stats-fatal' }, [
          el('strong', { text: t('stats.empty.chart') }),
          el('p', { text: String(err && err.message ? err.message : err) })
        ]))
      }
    }
  }

  function showLoading () {
    if (!rootEl) return
    clear(rootEl)
    rootEl.appendChild(el('div', { class: 'stats-loading', role: 'status', 'aria-busy': 'true' }, [
      el('div', { class: 'stats-spinner' }),
      el('p', { class: 'stats-loading-title', text: t('stats.loading') }),
      el('p', { class: 'stats-loading-hint', text: t('stats.loadingHint') })
    ]))
    tooltipEl = el('div', { class: 'stats-tooltip', role: 'status', 'aria-live': 'polite' })
    tooltipEl.hidden = true
    rootEl.appendChild(tooltipEl)
  }

  function destroy () {
    unbindGlobalEvents()
    if (pendingJob != null) {
      if (isFn(window.cancelIdleCallback)) { try { window.cancelIdleCallback(pendingJob) } catch (err) {} }
      if (pendingJob.__t) clearTimeout(pendingJob.__t)
      pendingJob = null
    }
    paintToken++
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null }
    if (hostEl) clear(hostEl)
    hostEl = null
    rootEl = null
    tooltipEl = null
    mounted = false
    lastView = null
    dataRef = null
    sessionRef = null
    lastRenderOpts = null
  }

  /* ---- settings adoption / persistence ---- */

  function adoptSettings () {
    var settings = getSettings()
    if (!settings) return false
    var changed = false
    for (var settingKey in SETTING_MAP) {
      if (!Object.prototype.hasOwnProperty.call(SETTING_MAP, settingKey)) continue
      var field = SETTING_MAP[settingKey]
      var raw = readSetting(settings, 'stats.' + settingKey)
      if (raw == null || raw === '') continue
      var value = normalizeSetting(field, raw)
      if (value == null) continue
      if (String(state[field]) !== String(value)) { state[field] = value; changed = true }
    }
    // Custom range endpoints are an extension; ignore when the settings module
    // drops unknown keys.
    var from = readSetting(settings, 'stats.customFrom')
    var to = readSetting(settings, 'stats.customTo')
    if (typeof from === 'string' && from) state.customFrom = from
    if (typeof to === 'string' && to) state.customTo = to
    return changed
  }

  function setSetting (settingKey, value) {
    var field = SETTING_MAP[settingKey]
    if (!field) return
    state[field] = value
    suppressAdopt = true
    try { persistSetting('stats.' + settingKey, value) } finally {
      suppressAdopt = false
    }
  }

  /* ---- toast / app bridge ---- */

  function toast (text, type) {
    try {
      if (DS.app && isFn(DS.app.toast)) { DS.app.toast(text, type || 'info'); return }
    } catch (err) {}
    var layer = hostEl || rootEl
    if (!layer) return
    var existing = layer.querySelector('.stats-toast')
    if (existing) existing.parentNode.removeChild(existing)
    var node = el('div', { class: 'stats-toast' + (type ? ' is-' + type : ''), role: 'status', text: text })
    layer.appendChild(node)
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node)
      toastTimer = null
    }, 2600)
  }

  function openSession (id) {
    try {
      if (DS.app && isFn(DS.app.openSession)) { DS.app.openSession(id); return true }
    } catch (err) {
      if (window.console && console.warn) console.warn('[stats] openSession failed', err)
    }
    toast(t('stats.toast.openFailed'), 'warn')
    return false
  }

  function goGlobal () {
    try {
      if (DS.app && isFn(DS.app.openStats)) { DS.app.openStats('global'); return }
    } catch (err) {}
    render({ scope: 'global', data: dataRef })
  }

  function copyText (text, successKey) {
    var done = function (ok) {
      if (ok) toast(t(successKey || 'stats.toast.copied'), 'success')
      else toast(t('stats.toast.copyFailed'), 'error')
    }
    try {
      if (DS.app && isFn(DS.app.copyText)) {
        var result = DS.app.copyText(text)
        if (result && isFn(result.then)) {
          result.then(function () { done(true) }, function () { done(false) })
          return
        }
        done(true)
        return
      }
    } catch (err) {}
    try {
      if (DS.util && isFn(DS.util.copy)) { DS.util.copy(text); done(true); return }
    } catch (err) {}
    try {
      if (navigator.clipboard && isFn(navigator.clipboard.writeText)) {
        navigator.clipboard.writeText(text).then(function () { done(true) }, function () { done(false) })
        return
      }
    } catch (err) {}
    done(false)
  }

  function downloadFile (name, content, mime) {
    try {
      if (DS.util && isFn(DS.util.download)) { DS.util.download(name, content, mime); toast(t('stats.toast.exported', { name: name }), 'success'); return }
    } catch (err) {}
    try {
      var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' })
      var url = URL.createObjectURL(blob)
      var a = document.createElement('a')
      a.href = url
      a.download = name
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(function () { URL.revokeObjectURL(url) }, 4000)
      toast(t('stats.toast.exported', { name: name }), 'success')
    } catch (err) {
      toast(t('stats.toast.nothing'), 'error')
    }
  }

  function csvCell (value) {
    var s = value == null ? '' : String(value)
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"'
    return s
  }
  function toCsv (headers, rows) {
    var lines = [headers.map(csvCell).join(',')]
    for (var i = 0; i < rows.length; i++) lines.push(rows[i].map(csvCell).join(','))
    return '\ufeff' + lines.join('\r\n')
  }
  function stampName () {
    var d = new Date()
    return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes())
  }

  /* ------------------------------------------------------------------ *
   * aggregation (global)
   * ------------------------------------------------------------------ */

  function buildDayCache (data) {
    if (dayCache.ref === data && dayCache.map) return dayCache
    var map = Object.create(null)
    var min = 0
    var max = 0
    var total = 0
    var sessions = sessionsOf(data)
    for (var i = 0; i < sessions.length; i++) {
      var msgs = sessions[i].messages || []
      for (var m = 0; m < msgs.length; m++) {
        var ts = parseTime(msgs[m].createdAt)
        if (!ts) continue
        total++
        var key = dayKey(ts)
        var bucket = map[key]
        if (!bucket) { bucket = map[key] = { t: startOfDay(ts), messages: 0, tokens: 0, chars: 0 } }
        bucket.messages++
        bucket.tokens += num(msgs[m].tokenDelta)
        bucket.chars += num(msgs[m].chars) + num(msgs[m].thinkingChars)
        if (!min || ts < min) min = ts
        if (ts > max) max = ts
      }
    }
    dayCache = { ref: data, map: map, min: min, max: max, messages: total }
    return dayCache
  }

  function activityBounds (data) {
    var cache = buildDayCache(data)
    if (cache.min && cache.max) return { min: cache.min, max: cache.max }
    // no message timestamps: fall back to session metadata
    var min = 0
    var max = 0
    var sessions = sessionsOf(data)
    for (var i = 0; i < sessions.length; i++) {
      var a = parseTime(sessions[i].createdAt)
      var b = parseTime(sessions[i].updatedAt)
      if (a && (!min || a < min)) min = a
      if (b && b > max) max = b
    }
    return { min: min, max: max }
  }

  function resolveRange (data) {
    var bounds = activityBounds(data)
    if (!bounds.min || !bounds.max) return null
    var dataMin = bounds.min
    var dataMax = bounds.max
    var start = dataMin
    var end = endOfDay(dataMax)
    var mode = state.range
    if (mode === '7' || mode === '30' || mode === '90') {
      var n = Number(mode)
      end = endOfDay(dataMax)
      start = startOfDay(addDays(startOfDay(dataMax), -(n - 1)))
    } else if (mode === 'custom') {
      var from = parseDayInput(state.customFrom)
      var to = parseDayInput(state.customTo)
      if (from && to) {
        if (from > to) { var swap = from; from = to; to = swap }
        start = startOfDay(from)
        end = endOfDay(to)
      } else if (from) {
        start = startOfDay(from)
        end = endOfDay(dataMax)
      } else if (to) {
        start = startOfDay(dataMin)
        end = endOfDay(to)
      } else {
        start = startOfDay(dataMin)
        end = endOfDay(dataMax)
      }
    } else {
      start = startOfDay(dataMin)
      end = endOfDay(dataMax)
    }
    if (end < start) { var t = start; start = end; end = t }
    return {
      mode: mode,
      start: start,
      end: end,
      min: startOfDay(dataMin),
      max: endOfDay(dataMax),
      dataMin: dataMin,
      dataMax: dataMax
    }
  }

  function parseDayInput (value) {
    if (!value || typeof value !== 'string') return 0
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
    if (!m) return 0
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0)
    return isFinite(d.getTime()) ? d.getTime() : 0
  }
  function inputDay (ts) {
    var d = new Date(ts)
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
  }

  function aggregateGlobal (sessions, range) {
    var agg = {
      totals: {
        sessions: 0,
        messages: 0,
        tokens: 0,
        chars: 0,
        thinkingChars: 0,
        thinkingMessages: 0,
        thinkingSecs: 0,
        toolCalls: 0,
        searches: 0,
        imageSearches: 0,
        opens: 0,
        finds: 0,
        readLinks: 0,
        files: 0,
        images: 0,
        bytes: 0,
        risks: 0,
        branches: 0,
        userMessages: 0,
        assistantMessages: 0,
        userChars: 0,
        assistantChars: 0,
        queryCount: 0
      },
      hour: new Array(24),
      weekday: new Array(7),
      roles: {
        user: { messages: 0, tokens: 0, chars: 0 },
        assistant: { messages: 0, tokens: 0, chars: 0 }
      },
      tools: { search: 0, imageSearch: 0, open: 0, find: 0, readLink: 0, total: 0 },
      fragments: Object.create(null),
      queryCounts: new Map(),
      fileTypes: new Map(),
      rows: [],
      minTs: 0,
      maxTs: 0,
      activeDays: Object.create(null),
      dayMap: Object.create(null)
    }
    for (var i = 0; i < 24; i++) agg.hour[i] = 0
    for (var w = 0; w < 7; w++) agg.weekday[w] = 0

    for (var s = 0; s < sessions.length; s++) {
      var session = sessions[s]
      var msgs = session.messages || []
      var row = {
        session: session,
        messages: 0,
        tokens: 0,
        chars: 0,
        thinkingChars: 0,
        tools: 0,
        files: 0,
        images: 0,
        updatedAt: parseTime(session.updatedAt) || parseTime(session.createdAt),
        createdAt: parseTime(session.createdAt)
      }
      var included = 0
      for (var m = 0; m < msgs.length; m++) {
        var msg = msgs[m]
        var ts = parseTime(msg.createdAt)
        if (!ts || ts < range.start || ts > range.end) continue
        included++
        var tokens = num(msg.tokenDelta)
        var chars = num(msg.chars)
        var thinking = num(msg.thinkingChars)
        var isUser = msg.role === 'user'

        row.messages++
        row.tokens += tokens
        row.chars += chars + thinking
        row.thinkingChars += thinking
        row.tools += msg.toolCalls ? msg.toolCalls.length : 0
        row.files += msg.files ? msg.files.length : 0
        for (var fi = 0; fi < (msg.files ? msg.files.length : 0); fi++) if (msg.files[fi].isImage) row.images++

        agg.totals.messages++
        agg.totals.tokens += tokens
        agg.totals.chars += chars
        agg.totals.thinkingChars += thinking
        if (thinking) { agg.totals.thinkingMessages++; agg.totals.thinkingSecs += num(msg.thinkingSecs) }
        if (!agg.minTs || ts < agg.minTs) agg.minTs = ts
        if (ts > agg.maxTs) agg.maxTs = ts
        var byDay = dayKey(ts)
        agg.activeDays[byDay] = (agg.activeDays[byDay] || 0) + 1
        var dm = agg.dayMap[byDay]
        if (!dm) dm = agg.dayMap[byDay] = { t: startOfDay(ts), messages: 0, tokens: 0, chars: 0 }
        dm.messages++
        dm.tokens += tokens
        dm.chars += chars + thinking

        if (isUser) {
          agg.totals.userMessages++
          agg.totals.userChars += chars
          agg.roles.user.messages++
          agg.roles.user.tokens += tokens
          agg.roles.user.chars += chars
        } else {
          agg.totals.assistantMessages++
          agg.totals.assistantChars += chars
          agg.roles.assistant.messages++
          agg.roles.assistant.tokens += tokens
          agg.roles.assistant.chars += chars
        }

        agg.hour[new Date(ts).getHours()]++
        agg.weekday[weekdayIndex(ts)]++

        if (msg.fragTypes) {
          for (var f = 0; f < msg.fragTypes.length; f++) {
            var ft = msg.fragTypes[f]
            agg.fragments[ft] = (agg.fragments[ft] || 0) + 1
          }
        }
        if (msg.toolCalls) {
          for (var c = 0; c < msg.toolCalls.length; c++) {
            var call = msg.toolCalls[c]
            agg.tools.total++
            agg.totals.toolCalls++
            if (call.type === 'search') { agg.tools.search++; agg.totals.searches++ } else if (call.type === 'imageSearch') { agg.tools.imageSearch++; agg.totals.imageSearches++ } else if (call.type === 'open') { agg.tools.open++; agg.totals.opens++ } else if (call.type === 'find') { agg.tools.find++; agg.totals.finds++ } else if (call.type === 'readLink') { agg.tools.readLink++; agg.totals.readLinks++ }
            var queries = call.queries || []
            for (var q = 0; q < queries.length; q++) {
              var qText = String(queries[q] || '').trim()
              if (!qText) continue
              agg.totals.queryCount++
              agg.queryCounts.set(qText, (agg.queryCounts.get(qText) || 0) + 1)
            }
          }
        }
        if (msg.files) {
          for (var df = 0; df < msg.files.length; df++) {
            var file = msg.files[df]
            agg.totals.files++
            agg.totals.bytes += num(file.size)
            if (file.isImage) agg.totals.images++
            var ext = fileExt(file.fileName)
            var bucket = agg.fileTypes.get(ext)
            if (!bucket) bucket = agg.fileTypes.set(ext, { ext: ext, count: 0, bytes: 0, images: 0 }).get(ext)
            bucket.count++
            bucket.bytes += num(file.size)
            if (file.isImage) bucket.images++
          }
        }
        if (msg.risks) agg.totals.risks += msg.risks.length
      }
      agg.totals.branches += num(session.branchCount)
      if (included > 0) {
        agg.totals.sessions++
        row.messages = included
        agg.rows.push(row)
      } else if (!msgs.length) {
        var fallbackTs = parseTime(session.createdAt)
        if (fallbackTs >= range.start && fallbackTs <= range.end) {
          agg.totals.sessions++
          agg.rows.push(row)
        }
      }
    }
    return agg
  }

  function fileExt (name) {
    var n = String(name || '')
    var idx = n.lastIndexOf('.')
    if (idx <= 0 || idx === n.length - 1) return 'other'
    return n.slice(idx + 1).toLowerCase()
  }

  function buildBuckets (agg, range, granularity) {
    var buckets = []
    var days = Math.round((range.end - range.start) / DAY)
    var gran = granularity
    var auto = false
    if (gran === 'day' && days > 800) { gran = 'week'; auto = true }
    if (gran === 'week' && days > 3200) { gran = 'month'; auto = true }
    var cursor
    if (gran === 'day') {
      cursor = startOfDay(range.start)
      while (cursor <= range.end) {
        buckets.push(makeBucket(cursor, endOfDay(cursor), 'day'))
        cursor = addDays(cursor, 1)
      }
    } else if (gran === 'week') {
      cursor = startOfWeek(range.start)
      while (cursor <= range.end) {
        var weekEnd = endOfDay(addDays(cursor, 6))
        buckets.push(makeBucket(cursor, weekEnd, 'week'))
        cursor = addDays(cursor, 7)
      }
    } else {
      cursor = startOfMonth(range.start)
      while (cursor <= range.end) {
        var monthEnd = endOfDay(addMonths(cursor, 1) - 1)
        buckets.push(makeBucket(cursor, monthEnd, 'month'))
        cursor = addMonths(cursor, 1)
      }
    }
    // day key -> bucket index, O(days)
    var lookup = Object.create(null)
    for (var i = 0; i < buckets.length; i++) {
      var b = buckets[i]
      var d = startOfDay(b.startTs)
      while (d <= b.endTs) {
        lookup[dayKey(d)] = i
        d = addDays(d, 1)
      }
    }
    for (var key in agg.dayMap) {
      if (!Object.prototype.hasOwnProperty.call(agg.dayMap, key)) continue
      var idx = lookup[key]
      if (idx == null) continue
      var target = buckets[idx]
      var day = agg.dayMap[key]
      target.messages += day.messages
      target.tokens += day.tokens
      target.chars += day.chars
    }
    for (var s = 0; s < agg.rows.length; s++) {
      // unique sessions per bucket is expensive; count from session messages directly
      var msgs = agg.rows[s].session.messages || []
      for (var m = 0; m < msgs.length; m++) {
        var ts = parseTime(msgs[m].createdAt)
        if (!ts || ts < range.start || ts > range.end) continue
        var bi = lookup[dayKey(ts)]
        if (bi != null) buckets[bi].sessionSet.add(String(agg.rows[s].session.id))
      }
    }
    return { buckets: buckets, granularity: gran, auto: auto }
  }

  function makeBucket (startTs, endTs, gran) {
    var label
    if (gran === 'month') label = fmtMonthLong(startTs)
    else label = fmtDateShort(startTs)
    var title
    if (gran === 'day') title = fmtDate(startTs)
    else if (gran === 'week') title = t('stats.range.span', { start: fmtDate(startTs), end: fmtDate(endTs) })
    else title = fmtMonthLong(startTs)
    return {
      startTs: startTs,
      endTs: endTs,
      gran: gran,
      label: label,
      title: title,
      messages: 0,
      tokens: 0,
      chars: 0,
      sessionSet: new Set()
    }
  }

  function buildDayMapAll (data) {
    var cache = buildDayCache(data)
    return cache.map
  }

  function buildHeatmap (data, range) {
    var map = buildDayMapAll(data)
    var bounds = activityBounds(data)
    if (!bounds.min || !bounds.max) return null
    var start = startOfWeek(startOfDay(bounds.min))
    var end = endOfDay(addDays(startOfWeek(bounds.max), 6))
    var weeks = Math.round((end - start) / (7 * DAY)) + 1
    if (weeks > 53) {
      end = endOfDay(addDays(startOfWeek(bounds.max), 6))
      start = startOfWeek(addDays(startOfDay(end), -(53 * 7 - 1)))
      weeks = 53
    }
    var counts = []
    var max = 0
    for (var key in map) {
      var c = map[key].messages
      counts.push(c)
      if (c > max) max = c
    }
    counts.sort(function (a, b) { return a - b })
    function quantile (q) {
      if (!counts.length) return 0
      return counts[Math.min(counts.length - 1, Math.floor(q * (counts.length - 1)))]
    }
    var thresholds = [quantile(0.25), quantile(0.5), quantile(0.75)]
    var cells = []
    var months = []
    var lastMonth = ''
    var lastLabelIndex = -10
    for (var w = 0; w < weeks; w++) {
      var weekStart = addDays(start, w * 7)
      var monday = new Date(weekStart)
      var monthName = monday.getMonth() + '-' + monday.getFullYear()
      if (monthName !== lastMonth) {
        lastMonth = monthName
        /* Labels are ~22px wide while a week column is ~13px: keep at least
           4 columns between labels so short months cannot overlap. */
        if (w - lastLabelIndex >= 4) {
          lastLabelIndex = w
          months.push({ index: w, label: fmtMonthShort(weekStart) })
        }
      }
      for (var d = 0; d < 7; d++) {
        var ts = addDays(weekStart, d)
        var info = map[dayKey(ts)]
        var count = info ? info.messages : 0
        var level = 0
        if (count > 0) {
          level = count > thresholds[2] ? 4 : count > thresholds[1] ? 3 : count > thresholds[0] ? 2 : 1
        }
        var outside = ts < range.start || ts > range.end
        cells.push({
          ts: ts,
          key: dayKey(ts),
          count: count,
          tokens: info ? info.tokens : 0,
          chars: info ? info.chars : 0,
          level: level,
          outside: outside,
          placeholder: false
        })
      }
    }
    return {
      start: start,
      end: end,
      weeks: weeks,
      months: months,
      cells: cells,
      max: max
    }
  }


  /* ------------------------------------------------------------------ *
   * view models
   * ------------------------------------------------------------------ */

  function buildGlobalView () {
    var sessions = sessionsOf(dataRef)
    var view = {
      scope: 'global',
      sessions: sessions,
      generatedAt: Date.now(),
      empty: !dataRef || !sessions.length,
      oneSession: sessions.length === 1
    }
    if (view.empty) return view
    view.range = resolveRange(dataRef)
    if (!view.range) { view.empty = true; return view }
    view.agg = aggregateGlobal(sessions, view.range)
    view.bucketInfo = buildBuckets(view.agg, view.range, state.granularity)
    view.buckets = view.bucketInfo.buckets
    view.heatmap = state.showHeatmap ? buildHeatmap(dataRef, view.range) : null
    view.activeDays = Object.keys(view.agg.activeDays).length
    view.oneDay = view.activeDays === 1
    view.dataBounds = activityBounds(dataRef)
    view.daysInRange = Math.max(1, Math.round((startOfDay(view.range.end) - startOfDay(view.range.start)) / DAY) + 1)
    view.rangeEmpty = view.agg.totals.messages === 0
    view.rows = view.agg.rows
    view.topRows = view.rows.slice().sort(function (a, b) {
      return metricOfRow(b, state.metric) - metricOfRow(a, state.metric)
    }).slice(0, state.topN)
    view.sortedRows = sortRows(view.rows.slice())
    view.roleSplit = roleSplit(view.agg, state.percentMode)
    return view
  }

  function metricOfRow (row, metric) {
    if (metric === 'tokens') return row.tokens
    if (metric === 'chars') return row.chars
    return row.messages
  }

  function roleSplit (agg, basis) {
    var u = agg.roles.user
    var a = agg.roles.assistant
    var uv = basis === 'tokens' ? u.tokens : u.messages
    var av = basis === 'tokens' ? a.tokens : a.messages
    var total = uv + av
    return {
      basis: basis,
      total: total,
      user: { value: uv, pct: total ? uv / total : 0, messages: u.messages, tokens: u.tokens, chars: u.chars },
      assistant: { value: av, pct: total ? av / total : 0, messages: a.messages, tokens: a.tokens, chars: a.chars }
    }
  }

  function buildSessionView () {
    var view = { scope: 'session', generatedAt: Date.now() }
    if (!sessionRef) { view.missing = true; return view }
    var s = sessionRef
    view.session = s
    var msgs = s.messages || []
    view.messages = msgs
    var totals = {
      messages: msgs.length,
      tokens: 0,
      chars: 0,
      thinkingChars: 0,
      thinkingMessages: 0,
      thinkingSecs: 0,
      toolCalls: 0,
      files: 0,
      images: 0,
      bytes: 0,
      risks: 0,
      userMessages: 0,
      assistantMessages: 0,
      userChars: 0,
      assistantChars: 0
    }
    var roles = {
      user: { messages: 0, tokens: 0, chars: 0 },
      assistant: { messages: 0, tokens: 0, chars: 0 }
    }
    var tools = { search: 0, imageSearch: 0, open: 0, find: 0, readLink: 0, total: 0 }
    var fragments = Object.create(null)
    var queryCounts = new Map()
    var fileTypes = new Map()
    var files = []
    var points = []
    var activeDays = Object.create(null)
    var hour = new Array(24)
    for (var hi = 0; hi < 24; hi++) hour[hi] = 0
    var firstTs = 0
    var lastTs = 0

    for (var i = 0; i < msgs.length; i++) {
      var msg = msgs[i]
      var ts = parseTime(msg.createdAt)
      var tokens = num(msg.tokenDelta)
      var chars = num(msg.chars)
      var thinking = num(msg.thinkingChars)
      var toolCount = msg.toolCalls ? msg.toolCalls.length : 0
      var fileCount = msg.files ? msg.files.length : 0
      totals.tokens += tokens
      totals.chars += chars
      totals.thinkingChars += thinking
      if (thinking) { totals.thinkingMessages++; totals.thinkingSecs += num(msg.thinkingSecs) }
      totals.toolCalls += toolCount
      totals.files += fileCount
      if (msg.risks) totals.risks += msg.risks.length
      if (msg.role === 'user') { totals.userMessages++; totals.userChars += chars; roles.user.messages++; roles.user.tokens += tokens; roles.user.chars += chars } else { totals.assistantMessages++; totals.assistantChars += chars; roles.assistant.messages++; roles.assistant.tokens += tokens; roles.assistant.chars += chars }
      if (msg.fragTypes) for (var f = 0; f < msg.fragTypes.length; f++) fragments[msg.fragTypes[f]] = (fragments[msg.fragTypes[f]] || 0) + 1
      if (msg.toolCalls) {
        for (var c = 0; c < msg.toolCalls.length; c++) {
          var call = msg.toolCalls[c]
          tools.total++
          if (call.type === 'search') tools.search++
          else if (call.type === 'imageSearch') tools.imageSearch++
          else if (call.type === 'open') tools.open++
          else if (call.type === 'find') tools.find++
          else if (call.type === 'readLink') tools.readLink++
          var queries = call.queries || []
          for (var q = 0; q < queries.length; q++) {
            var qt = String(queries[q] || '').trim()
            if (!qt) continue
            queryCounts.set(qt, (queryCounts.get(qt) || 0) + 1)
          }
        }
      }
      if (msg.files) {
        for (var fi = 0; fi < msg.files.length; fi++) {
          var file = msg.files[fi]
          files.push(file)
          totals.bytes += num(file.size)
          if (file.isImage) totals.images++
          var ext = fileExt(file.fileName)
          var fb = fileTypes.get(ext)
          if (!fb) fb = fileTypes.set(ext, { ext: ext, count: 0, bytes: 0, images: 0 }).get(ext)
          fb.count++
          fb.bytes += num(file.size)
          if (file.isImage) fb.images++
        }
      }
      if (ts) {
        if (!firstTs || ts < firstTs) firstTs = ts
        if (ts > lastTs) lastTs = ts
        hour[new Date(ts).getHours()]++
        activeDays[dayKey(ts)] = true
      }
      points.push({
        index: i + 1,
        id: msg.id,
        role: msg.role,
        t: ts,
        tokens: tokens,
        chars: chars,
        thinking: thinking,
        tools: toolCount,
        files: fileCount,
        status: msg.status || '',
        fragTypes: msg.fragTypes || [],
        text: msg.text || ''
      })
    }
    if (!totals.tokens) totals.tokens = num(s.tokens)
    view.totals = totals
    view.roles = roleSplit({ roles: roles }, state.percentMode)
    view.roleSplit = view.roles
    view.tools = tools
    view.fragments = fragments
    view.queries = queryCounts
    view.fileTypes = fileTypes
    view.files = files
    view.points = points
    view.hour = hour
    view.activeDays = Object.keys(activeDays).length
    view.createdAt = parseTime(s.createdAt) || firstTs
    view.updatedAt = parseTime(s.updatedAt) || lastTs
    view.firstTs = firstTs
    view.lastTs = lastTs
    var spanStart = firstTs || view.createdAt
    var spanEnd = lastTs || view.updatedAt
    view.span = spanEnd > spanStart ? spanEnd - spanStart : 0
    view.duration = view.updatedAt > view.createdAt ? view.updatedAt - view.createdAt : view.span
    view.branchCount = num(s.branchCount)
    view.oneDay = view.activeDays <= 1
    view.hasThinking = totals.thinkingChars > 0
    view.hasTools = tools.total > 0
    view.hasFiles = totals.files > 0
    return view
  }

  /* ------------------------------------------------------------------ *
   * DOM building blocks
   * ------------------------------------------------------------------ */

  function icon (name, cls) {
    try {
      if (DS.util && isFn(DS.util.icon)) return DS.util.icon(name, cls)
    } catch (err) {}
    return el('span', { class: 'ds-icon-wrap' + (cls ? ' ' + cls : '') })
  }

  function iconSvg (name, cls) {
    var wrap = el('span', { class: 'stats-icon-wrap' + (cls ? ' ' + cls : '') })
    try {
      if (DS.util && isFn(DS.util.svgIcon)) {
        // static, library-owned icon markup — never user content
        wrap.innerHTML = DS.util.svgIcon(name, 'ds-icon')
        return wrap
      }
      if (DS.util && isFn(DS.util.icon)) {
        wrap.appendChild(DS.util.icon(name))
        return wrap
      }
    } catch (err) {}
    return wrap
  }

  function metricCard (label, value, sub, opts) {
    opts = opts || {}
    var card = el('div', { class: 'stats-card' + (opts.className ? ' ' + opts.className : '') })
    card.appendChild(el('span', { class: 'stats-card-label', text: label }))
    var valueNode = el('span', { class: 'stats-card-value', text: typeof value === 'string' || typeof value === 'number' ? String(value) : null })
    if (value && value.nodeType) valueNode.appendChild(value)
    card.appendChild(valueNode)
    if (sub) card.appendChild(el('span', { class: 'stats-card-sub', text: sub }))
    if (opts.title) card.setAttribute('title', opts.title)
    return card
  }

  function panel (title, subtitle, body, opts) {
    opts = opts || {}
    var p = el('section', { class: 'stats-panel' + (opts.className ? ' ' + opts.className : '') })
    var head = el('header', { class: 'stats-panel-head' })
    var textWrap = el('div', { class: 'stats-panel-titlewrap' })
    textWrap.appendChild(el('h3', { class: 'stats-panel-title', text: title }))
    if (subtitle) textWrap.appendChild(el('p', { class: 'stats-panel-sub', text: subtitle }))
    head.appendChild(textWrap)
    if (opts.actions) {
      var actions = el('div', { class: 'stats-panel-actions' })
      append(actions, opts.actions)
      head.appendChild(actions)
    }
    p.appendChild(head)
    p.appendChild(el('div', { class: 'stats-panel-body' }, body))
    return p
  }

  function emptyBlock (title, hint, opts) {
    opts = opts || {}
    var wrap = el('div', { class: 'stats-empty' + (opts.compact ? ' is-compact' : '') })
    wrap.appendChild(el('span', { class: 'stats-empty-icon' }, iconSvg(opts.icon || 'info')))
    wrap.appendChild(el('strong', { class: 'stats-empty-title', text: title }))
    if (hint) wrap.appendChild(el('p', { class: 'stats-empty-hint', text: hint }))
    return wrap
  }

  function noteRow (text) {
    return el('p', { class: 'stats-note' }, [iconSvg('info'), el('span', { text: text })])
  }

  function legendDot (className) {
    return el('span', { class: 'stats-dot ' + (className || '') })
  }

  function splitBar (parts, ariaLabel) {
    var total = 0
    for (var i = 0; i < parts.length; i++) total += Math.max(0, parts[i].value)
    var bar = el('div', { class: 'stats-split', role: 'img', 'aria-label': ariaLabel || '' })
    for (var p = 0; p < parts.length; p++) {
      var part = parts[p]
      var ratio = total ? Math.max(0, part.value) / total : 0
      var seg = el('span', { class: 'stats-split-seg' + (part.className ? ' ' + part.className : ''), style: { width: (ratio * 100).toFixed(2) + '%' } })
      seg.setAttribute('title', part.title || part.label + ' ' + pct(ratio))
      bar.appendChild(seg)
    }
    return bar
  }

  function legendRows (items) {
    var wrap = el('div', { class: 'stats-legend' })
    for (var i = 0; i < items.length; i++) {
      var item = items[i]
      var row = el('div', { class: 'stats-legend-row' })
      row.appendChild(legendDot(item.className))
      row.appendChild(el('span', { class: 'stats-legend-label', text: item.label }))
      row.appendChild(el('span', { class: 'stats-legend-value', text: item.value }))
      if (item.pct != null) row.appendChild(el('span', { class: 'stats-legend-pct', text: pct(item.pct) }))
      wrap.appendChild(row)
    }
    return wrap
  }

  function barList (items, opts) {
    opts = opts || {}
    var wrap = el('div', { class: 'stats-bars' })
    if (!items.length) return emptyBlock(t('stats.empty.chart'), opts.emptyHint || '', { compact: true, icon: opts.icon })
    var max = 1
    for (var i = 0; i < items.length; i++) if (items[i].value > max) max = items[i].value
    for (var j = 0; j < items.length; j++) {
      var item = items[j]
      var row = el('div', { class: 'stats-bar-row' })
      var head = el('div', { class: 'stats-bar-head' })
      head.appendChild(el('span', { class: 'stats-bar-label', text: item.label }))
      head.appendChild(el('span', { class: 'stats-bar-value', text: item.valueText != null ? item.valueText : fmtInt(item.value) }))
      row.appendChild(head)
      var track = el('div', { class: 'stats-bar-track' })
      track.appendChild(el('span', { class: 'stats-bar-fill', style: { width: (Math.max(0.01, item.value / max) * 100).toFixed(2) + '%' } }))
      row.appendChild(track)
      if (item.sub) row.appendChild(el('div', { class: 'stats-bar-sub', text: item.sub }))
      wrap.appendChild(row)
    }
    return wrap
  }

  function chipButton (label, pressed, onClick, ctrl) {
    return el('button', {
      type: 'button',
      class: 'ds-chip',
      'aria-pressed': pressed ? 'true' : 'false',
      dataset: { ctrl: ctrl },
      onclick: onClick,
      text: label
    })
  }

  function segmented (label, options, value, onPick, ctrlPrefix) {
    var group = el('div', { class: 'stats-control-group' })
    group.appendChild(el('span', { class: 'stats-control-label', text: label }))
    var seg = el('div', { class: 'ds-segmented', role: 'group', 'aria-label': label })
    for (var i = 0; i < options.length; i++) {
      (function (opt) {
        var pressed = String(opt.value) === String(value)
        seg.appendChild(el('button', {
          type: 'button',
          'aria-pressed': pressed ? 'true' : 'false',
          dataset: { ctrl: ctrlPrefix + '-' + opt.value },
          onclick: function () { onPick(opt.value) },
          text: opt.label
        }))
      })(options[i])
    }
    group.appendChild(seg)
    return group
  }

  function selectControl (label, options, value, onChange, ctrl) {
    var group = el('div', { class: 'stats-control-group' })
    group.appendChild(el('span', { class: 'stats-control-label', text: label }))
    var select = el('select', { class: 'ds-select stats-select', dataset: { ctrl: ctrl }, 'aria-label': label })
    for (var i = 0; i < options.length; i++) {
      var opt = options[i]
      var node = el('option', { value: String(opt.value), text: opt.label })
      if (String(opt.value) === String(value)) node.setAttribute('selected', '')
      select.appendChild(node)
    }
    select.addEventListener('change', function () { onChange(select.value) })
    group.appendChild(select)
    return group
  }

  /* ---- header ---- */

  function buildHeader (view) {
    var header = el('header', { class: 'stats-header' })
    var actions = el('div', { class: 'stats-header-actions' })
    var hasData = view.scope === 'session' ? !view.missing : !view.empty
    var csvBtn = el('button', {
      type: 'button', class: 'ds-btn ds-btn--sm', dataset: { ctrl: 'export-csv' },
      disabled: hasData ? null : true,
      onclick: function () { exportCurrent('csv') }
    }, [iconSvg('download'), el('span', { text: t('stats.action.csv') })])
    var jsonBtn = el('button', {
      type: 'button', class: 'ds-btn ds-btn--sm', dataset: { ctrl: 'export-json' },
      disabled: hasData ? null : true,
      onclick: function () { exportCurrent('json') }
    }, [iconSvg('download'), el('span', { text: t('stats.action.json') })])
    var copyBtn = el('button', {
      type: 'button', class: 'ds-btn ds-btn--sm', dataset: { ctrl: 'copy-summary' },
      disabled: hasData ? null : true,
      onclick: function () { copySummary() }
    }, [iconSvg('copy'), el('span', { text: t('stats.action.copy') })])
    append(actions, [copyBtn, csvBtn, jsonBtn])
    header.appendChild(actions)

    var titles = el('div', { class: 'stats-header-text' })
    if (view.scope === 'session') {
      var back = el('button', {
        type: 'button', class: 'ds-btn ds-btn--sm ds-btn--text stats-back', dataset: { ctrl: 'back-global' },
        onclick: function () { goGlobal() }
      }, [iconSvg('chevronLeft'), el('span', { text: t('stats.back') })])
      titles.appendChild(back)
    }
    titles.appendChild(el('h2', { class: 'stats-title', text: view.scope === 'session' ? t('stats.title.session') : t('stats.title') }))
    titles.appendChild(el('p', { class: 'stats-subtitle', text: buildSubtitle(view) }))
    header.insertBefore(titles, actions)
    return header
  }

  function buildSubtitle (view) {
    if (view.scope === 'session') {
      var s = view.session
      if (!s) return t('stats.subtitle.session')
      var title = (s.title || '').trim() || t('stats.table.titleFallback')
      return title
    }
    if (view.empty || !view.range) return t('stats.subtitle.global')
    var span = t('stats.range.span', { start: fmtDate(view.range.start), end: fmtDate(view.range.end) })
    var total = view.sessions.length
    return span + ' · ' + (state.range === 'all' ? t('common.all') : state.range === 'custom' ? t('common.custom') : t('stats.range.' + state.range)) + ' · ' + tp('stats.tip.sessions', total, { n: total })
  }

  /* ---- controls (global) ---- */

  function buildControls (view) {
    var wrap = el('div', { class: 'stats-controls', role: 'toolbar', 'aria-label': t('stats.range.label') })
    var row = el('div', { class: 'stats-control-row' })

    var rangeGroup = el('div', { class: 'stats-control-group stats-range-group' })
    rangeGroup.appendChild(el('span', { class: 'stats-control-label', text: t('stats.range.label') }))
    var pills = el('div', { class: 'stats-range-pills' })
    var ranges = [['7', t('stats.range.7')], ['30', t('stats.range.30')], ['90', t('stats.range.90')], ['all', t('stats.range.all')], ['custom', t('stats.range.custom')]]
    for (var i = 0; i < ranges.length; i++) {
      (function (item) {
        pills.appendChild(chipButton(item[1], state.range === item[0], function () {
          state.range = item[0]
          state.page = 1
          if (item[0] === 'custom') {
            if (!state.customFrom) state.customFrom = inputDay(view.range.start)
            if (!state.customTo) state.customTo = inputDay(view.range.dataMax || view.range.end)
          }
          setSetting('defaultRange', item[0])
          repaintNow()
        }, 'range-' + item[0]))
      })(ranges[i])
    }
    rangeGroup.appendChild(pills)
    row.appendChild(rangeGroup)

    if (state.range === 'custom') {
      var custom = el('div', { class: 'stats-control-group stats-custom-range' })
      custom.appendChild(el('span', { class: 'stats-control-label', text: t('stats.range.custom') }))
      var fromInput = el('input', { type: 'date', class: 'ds-input stats-date', dataset: { ctrl: 'custom-from' }, value: state.customFrom || inputDay(view.range.start), 'aria-label': t('stats.range.from') })
      var toInput = el('input', { type: 'date', class: 'ds-input stats-date', dataset: { ctrl: 'custom-to' }, value: state.customTo || inputDay(view.range.dataMax || view.range.end), 'aria-label': t('stats.range.to') })
      if (view.dataBounds && view.dataBounds.min) { fromInput.setAttribute('min', inputDay(view.dataBounds.min)); fromInput.setAttribute('max', inputDay(view.dataBounds.max)); toInput.setAttribute('min', inputDay(view.dataBounds.min)); toInput.setAttribute('max', inputDay(view.dataBounds.max)) }
      var apply = function () {
        state.customFrom = fromInput.value
        state.customTo = toInput.value
        state.page = 1
        repaintNow()
      }
      fromInput.addEventListener('change', apply)
      toInput.addEventListener('change', apply)
      append(custom, [fromInput, el('span', { class: 'stats-custom-dash', text: '–' }), toInput])
      row.appendChild(custom)
    }
    wrap.appendChild(row)

    var row2 = el('div', { class: 'stats-control-row' })
    row2.appendChild(segmented(t('stats.granularity.label'), [
      { value: 'day', label: t('stats.granularity.day') },
      { value: 'week', label: t('stats.granularity.week') },
      { value: 'month', label: t('stats.granularity.month') }
    ], state.granularity, function (value) {
      state.granularity = value
      setSetting('granularity', value)
      repaintNow()
    }, 'granularity'))

    row2.appendChild(segmented(t('stats.metric.label'), [
      { value: 'tokens', label: t('stats.metric.tokens') },
      { value: 'messages', label: t('stats.metric.messages') },
      { value: 'chars', label: t('stats.metric.chars') }
    ], state.metric, function (value) {
      state.metric = value
      setSetting('metric', value)
      repaintNow()
    }, 'metric'))

    row2.appendChild(segmented(t('stats.style.label'), [
      { value: 'bar', label: t('stats.style.bar') },
      { value: 'line', label: t('stats.style.line') }
    ], state.chartStyle, function (value) {
      state.chartStyle = value
      setSetting('chartStyle', value)
      repaintNow()
    }, 'style'))

    row2.appendChild(selectControl(t('stats.topN.label'), [
      { value: 5, label: 'Top 5' }, { value: 10, label: 'Top 10' }, { value: 15, label: 'Top 15' }, { value: 20, label: 'Top 20' }, { value: 30, label: 'Top 30' }
    ], state.topN, function (value) {
      state.topN = parseInt(value, 10) || 10
      setSetting('topN', state.topN)
      repaintNow()
    }, 'topN'))

    row2.appendChild(segmented(t('stats.percent.label'), [
      { value: 'messages', label: t('stats.percent.messages') },
      { value: 'tokens', label: t('stats.percent.tokens') }
    ], state.percentMode, function (value) {
      state.percentMode = value
      setSetting('percentMode', value)
      repaintNow()
    }, 'percent'))

    var toggles = el('div', { class: 'stats-control-group stats-toggles' })
    var toggleWrap = el('div', { class: 'stats-toggle-pills' })
    toggleWrap.appendChild(chipButton(t('stats.toggle.heatmap'), state.showHeatmap, function () {
      state.showHeatmap = !state.showHeatmap
      setSetting('showHeatmap', state.showHeatmap)
      repaintNow()
    }, 'toggle-heatmap'))
    toggleWrap.appendChild(chipButton(t('stats.toggle.tables'), state.showTables, function () {
      state.showTables = !state.showTables
      setSetting('showTables', state.showTables)
      repaintNow()
    }, 'toggle-tables'))
    toggles.appendChild(toggleWrap)
    row2.appendChild(toggles)
    wrap.appendChild(row2)
    return wrap
  }

  /* ---- overview cards ---- */

  function buildOverviewCards (view) {
    var a = view.agg.totals
    var days = view.activeDays
    var avgTokens = a.sessions ? a.tokens / a.sessions : 0
    var avgMsgs = a.sessions ? a.messages / a.sessions : 0
    var avgPerMsg = a.messages ? a.tokens / a.messages : 0
    var cards = [
      metricCard(t('stats.card.sessions'), fmtInt(a.sessions), t('stats.card.sub.ofAll', { n: view.sessions.length }), { title: t('stats.section.overview') }),
      metricCard(t('stats.card.messages'), fmtInt(a.messages), t('stats.card.sub.perSessionMsgs', { v: avgMsgs < 10 ? (Math.round(avgMsgs * 10) / 10) : fmtInt(avgMsgs) })),
      metricCard(t('stats.card.tokens'), fmtTokens(a.tokens), t('stats.card.sub.perMessage', { v: fmtTokens(avgPerMsg) })),
      metricCard(t('stats.card.chars'), fmtCompact(a.chars), t('stats.card.sub.thinking', { v: fmtCompact(a.thinkingChars) })),
      metricCard(t('stats.card.span'), fmtSpan(view.agg.maxTs - view.agg.minTs), fmtSpanDayRange(view.range)),
      metricCard(t('stats.card.activeDays'), fmtInt(days), t('stats.card.sub.activeRatio', { p: pct(view.rangeEmpty ? 0 : days / view.daysInRange) })),
      metricCard(t('stats.card.avgTokens'), fmtTokens(avgTokens), t('stats.card.sub.totalTokens', { v: fmtTokens(a.tokens) })),
      metricCard(t('stats.card.images'), fmtInt(a.images), t('stats.card.sub.attachments', { n: a.files }))
    ]
    return el('div', { class: 'stats-cards' }, cards)
  }

  function fmtSpanDayRange (range) {
    if (!range) return ''
    var days = Math.max(1, Math.round((startOfDay(range.end) - startOfDay(range.start)) / DAY) + 1)
    return t('stats.card.sub.range', { start: fmtDateShort(range.start), end: fmtDateShort(range.end) }) + ' · ' + tp('stats.time.days', days, { n: days })
  }

  /* ---- trend section ---- */

  function buildTrendPanel (view) {
    if (view.rangeEmpty) return panel(t('stats.section.trend'), '', emptyBlock(t('stats.empty.range'), t('stats.empty.rangeHint'), { compact: true, icon: 'chart' }))
    var actions = []
    if (view.bucketInfo.auto) actions.push(el('span', { class: 'stats-pill-note', text: t('stats.autoGranularity', { g: t('stats.granularity.' + view.bucketInfo.granularity) }) }))
    var body = el('div', { class: 'stats-chart-host', dataset: { chart: 'trend' }, role: 'img', 'aria-label': t('stats.chart.aria', { title: t('stats.section.trend'), n: view.buckets.length }) })
    return panel(t('stats.section.trend'), trendSubtitle(view), body, { actions: actions })
  }

  function trendSubtitle (view) {
    var metric = t('stats.metric.' + state.metric)
    var range = view.range ? t('stats.range.span', { start: fmtDate(view.range.start), end: fmtDate(view.range.end) }) : ''
    return metric + ' · ' + t('stats.granularity.' + state.granularity) + ' · ' + range
  }

  /* ---- heatmap ---- */

  function buildHeatmapPanel (view) {
    var hm = view.heatmap
    if (!hm) return null
    var wrap = el('div', { class: 'stats-heatmap' })
    var scroll = el('div', { class: 'stats-hm-scroll' })
    var inner = el('div', { class: 'stats-hm-inner' })
    var monthRow = el('div', { class: 'stats-hm-months', 'aria-hidden': 'true' })
    var monthMap = Object.create(null)
    for (var mi = 0; mi < hm.months.length; mi++) monthMap[hm.months[mi].index] = hm.months[mi].label
    for (var w = 0; w < hm.weeks; w++) {
      monthRow.appendChild(el('span', { class: 'stats-hm-month', text: monthMap[w] || '' }))
    }
    inner.appendChild(monthRow)

    var bodyWrap = el('div', { class: 'stats-hm-body' })
    var weekdayCol = el('div', { class: 'stats-hm-weekdays', 'aria-hidden': 'true' })
    var weekdayLabels = [t('stats.weekday.mon'), '', t('stats.weekday.wed'), '', t('stats.weekday.fri'), '', '']
    for (var wd = 0; wd < 7; wd++) weekdayCol.appendChild(el('span', { class: 'stats-hm-weekday', text: weekdayLabels[wd] }))
    bodyWrap.appendChild(weekdayCol)

    var grid = el('div', { class: 'stats-hm-grid', role: 'group', 'aria-label': t('stats.heatmap.aria', { start: fmtDate(hm.start), end: fmtDate(hm.end) }) })
    for (var ci = 0; ci < hm.cells.length; ci++) {
      (function (cell) {
        var node = el('span', {
          class: 'stats-hm-cell lv-' + cell.level + (cell.outside ? ' is-outside' : '') + (cell.count ? '' : ' is-zero'),
          dataset: { ctrl: 'hm-day-' + cell.key },
          role: 'img',
          'aria-label': heatCellText(cell)
        })
        node.setAttribute('title', heatCellText(cell))
        node.appendChild(el('span', { class: 'stats-hm-sr', text: cell.count ? String(cell.count) : '' }))
        bindTip(node, function () {
          return {
            title: fmtDate(cell.ts),
            rows: [
              { label: t('stats.metric.messages'), value: fmtInt(cell.count) },
              { label: t('stats.metric.tokens'), value: fmtTokens(cell.tokens) },
              { label: t('stats.metric.chars'), value: fmtCompact(cell.chars) }
            ]
          }
        })
        node.addEventListener('click', function () {
          if (cell.outside && !cell.count) return
          state.customFrom = inputDay(cell.ts)
          state.customTo = inputDay(cell.ts)
          state.range = 'custom'
          toast(t('stats.toast.dayFilter', { date: fmtDate(cell.ts) }), 'success')
          repaintNow()
        })
        grid.appendChild(node)
      })(hm.cells[ci])
    }
    bodyWrap.appendChild(grid)
    inner.appendChild(bodyWrap)
    scroll.appendChild(inner)
    wrap.appendChild(scroll)

    var foot = el('div', { class: 'stats-hm-foot' })
    foot.appendChild(el('span', { class: 'stats-hm-range', text: t('stats.range.span', { start: fmtDate(hm.start), end: fmtDate(hm.end) }) }))
    var legend = el('div', { class: 'stats-hm-legend' })
    legend.appendChild(el('span', { class: 'stats-hm-legend-label', text: t('stats.heatmap.less') }))
    for (var li = 0; li <= 4; li++) legend.appendChild(el('span', { class: 'stats-hm-cell stats-hm-legend-cell lv-' + li }))
    legend.appendChild(el('span', { class: 'stats-hm-legend-label', text: t('stats.heatmap.more') }))
    foot.appendChild(legend)
    // the click hint already lives in the panel subtitle, avoid printing it twice
    var footRow = el('div', { class: 'stats-hm-footrow' }, [foot])
    wrap.appendChild(footRow)
    return panel(t('stats.section.heatmap'), t('stats.heatmap.clickHint'), wrap, { className: 'stats-panel--heatmap' })
  }

  function heatCellText (cell) {
    var text = tp('stats.tip.messages', cell.count, { n: cell.count }) + ' · ' + fmtTokens(cell.tokens)
    return t('stats.heatmap.cell', { date: fmtDate(cell.ts), text: text })
  }

  /* ---- top sessions ---- */

  function buildTopPanel (view) {
    var list = el('div', { class: 'stats-rank' })
    if (!view.topRows.length) return panel(t('stats.section.top'), '', emptyBlock(t('stats.empty.range'), t('stats.empty.rangeHint'), { compact: true, icon: 'chart' }))
    var max = Math.max.apply(null, view.topRows.map(function (r) { return metricOfRow(r, state.metric) }).concat([1]))
    for (var i = 0; i < view.topRows.length; i++) {
      (function (row, index) {
        var title = (row.session.title || '').trim() || t('stats.table.titleFallback')
        var value = metricOfRow(row, state.metric)
        var btn = el('button', { type: 'button', class: 'stats-rank-row', title: t('stats.table.jump'), onclick: function () { openSession(row.session.id) } })
        btn.appendChild(el('span', { class: 'stats-rank-no', text: String(index + 1) }))
        var main = el('span', { class: 'stats-rank-main' })
        main.appendChild(el('span', { class: 'stats-rank-title', text: title }))
        main.appendChild(el('span', { class: 'stats-rank-meta', text: tp('stats.tip.messages', row.messages, { n: row.messages }) + ' · ' + fmtDate(row.updatedAt || row.createdAt) }))
        main.appendChild(el('span', { class: 'stats-rank-track' }, el('span', { class: 'stats-rank-fill', style: { width: (Math.max(0.02, value / max) * 100).toFixed(2) + '%' } })))
        btn.appendChild(main)
        btn.appendChild(el('span', { class: 'stats-rank-value', text: fmtNumberByMetric(state.metric, value) }))
        list.appendChild(btn)
      })(view.topRows[i], i)
    }
    return panel(t('stats.section.top'), t('stats.tip.topN', { n: state.topN }) + ' · ' + t('stats.metric.' + state.metric), list)
  }

  /* ---- hour / weekday ---- */

  function buildHourPanel (view) {
    if (view.rangeEmpty) return panel(t('stats.section.hour'), '', emptyBlock(t('stats.empty.chart'), t('stats.empty.chartHint'), { compact: true, icon: 'clock' }))
    var body = el('div', { class: 'stats-chart-host stats-chart-host--sm', dataset: { chart: 'hour' }, role: 'img', 'aria-label': t('stats.chart.aria', { title: t('stats.section.hour'), n: 24 }) })
    return panel(t('stats.section.hour'), tp('stats.tip.messages', view.agg.totals.messages, { n: view.agg.totals.messages }), body)
  }

  function buildWeekdayPanel (view) {
    if (view.rangeEmpty) return panel(t('stats.section.weekday'), '', emptyBlock(t('stats.empty.chart'), t('stats.empty.chartHint'), { compact: true, icon: 'calendar' }))
    var body = el('div', { class: 'stats-chart-host stats-chart-host--sm', dataset: { chart: 'weekday' }, role: 'img', 'aria-label': t('stats.chart.aria', { title: t('stats.section.weekday'), n: 7 }) })
    return panel(t('stats.section.weekday'), tp('stats.tip.messages', view.agg.totals.messages, { n: view.agg.totals.messages }), body)
  }

  /* ---- roles / thinking ---- */

  function buildRolesPanel (view) {
    var split = view.roleSplit
    var basisLabel = state.percentMode === 'tokens' ? t('stats.percent.tokens') : t('stats.percent.messages')
    if (!split.total) return panel(t('stats.section.roles'), t('stats.percent.label') + ': ' + basisLabel, emptyBlock(t('stats.empty.chart'), t('stats.empty.chartHint'), { compact: true, icon: 'user' }))
    var body = el('div', { class: 'stats-roles' })
    body.appendChild(el('div', { class: 'stats-big-value', text: pct(split.assistant.pct) }))
    body.appendChild(el('div', { class: 'stats-big-caption', text: pct(split.assistant.pct) + ' ' + t('stats.role.assistant') + ' · ' + basisLabel }))
    body.appendChild(splitBar([
      { value: split.user.value, className: 'is-user', label: t('stats.role.user'), title: t('stats.role.user') + ' ' + pct(split.user.pct) },
      { value: split.assistant.value, className: 'is-assistant', label: t('stats.role.assistant'), title: t('stats.role.assistant') + ' ' + pct(split.assistant.pct) }
    ], t('stats.section.roles') + ' ' + basisLabel))
    body.appendChild(legendRows([
      { className: 'is-user', label: t('stats.role.user'), value: tp('stats.tip.messages', split.user.messages, { n: split.user.messages }) + ' · ' + t('stats.tip.tokens', { v: fmtTokens(split.user.tokens) }), pct: split.user.pct },
      { className: 'is-assistant', label: t('stats.role.assistant'), value: tp('stats.tip.messages', split.assistant.messages, { n: split.assistant.messages }) + ' · ' + t('stats.tip.tokens', { v: fmtTokens(split.assistant.tokens) }), pct: split.assistant.pct }
    ]))
    return panel(t('stats.section.roles'), t('stats.percent.label') + ': ' + basisLabel, body)
  }

  function thinkingStats (view) {
    var totals = view.agg ? view.agg.totals : view.totals
    var body = totals.assistantChars
    var think = totals.thinkingChars
    var ratio = body + think ? think / (body + think) : 0
    return { ratio: ratio, body: body, think: think, count: totals.thinkingMessages, secs: totals.thinkingSecs }
  }

  function buildThinkingPanel (view) {
    var ts = thinkingStats(view)
    if (!ts.think) return panel(t('stats.section.thinking'), '', emptyBlock(t('stats.thinking.none'), '', { compact: true, icon: 'brain' }))
    var body = el('div', { class: 'stats-roles' })
    body.appendChild(el('div', { class: 'stats-big-value', text: pct(ts.ratio) }))
    body.appendChild(el('div', { class: 'stats-big-caption', text: t('stats.thinking.ratio') }))
    body.appendChild(splitBar([
      { value: ts.body, className: 'is-body', label: t('stats.thinking.body') },
      { value: ts.think, className: 'is-think', label: t('stats.thinking.think') }
    ], t('stats.thinking.ratio')))
    body.appendChild(legendRows([
      { className: 'is-body', label: t('stats.thinking.body'), value: fmtCompact(ts.body) + ' ' + t('stats.metric.chars'), pct: 1 - ts.ratio },
      { className: 'is-think', label: t('stats.thinking.think'), value: fmtCompact(ts.think) + ' ' + t('stats.metric.chars'), pct: ts.ratio }
    ]))
    body.appendChild(el('div', { class: 'stats-inline-stats' }, [
      miniStat(tp('stats.thinking.count', ts.count, { n: ts.count }), fmtDuration(ts.secs)),
      miniStat(t('stats.thinking.avg'), ts.count ? fmtDuration(ts.secs / ts.count) : '—')
    ]))
    return panel(t('stats.section.thinking'), '', body)
  }

  function miniStat (label, value) {
    return el('div', { class: 'stats-mini-stat' }, [
      el('span', { class: 'stats-mini-stat-label', text: label }),
      el('span', { class: 'stats-mini-stat-value', text: value })
    ])
  }

  /* ---- tools ---- */

  function buildToolsPanel (view) {
    var agg = view.agg
    var tools = agg ? agg.tools : view.tools
    var queries = agg ? agg.queryCounts : view.queries
    if (!tools || !tools.total) return panel(t('stats.section.tools'), '', emptyBlock(t('stats.tool.none'), t('stats.note.noTools'), { compact: true, icon: 'globe' }))
    var items = []
    var types = [
      ['search', 'stats.tool.search'],
      ['imageSearch', 'stats.tool.imageSearch'],
      ['open', 'stats.tool.open'],
      ['find', 'stats.tool.find'],
      ['readLink', 'stats.tool.readLink']
    ]
    for (var i = 0; i < types.length; i++) {
      var count = tools[types[i][0]] || 0
      if (!count) continue
      items.push({ label: t(types[i][1]), value: count, valueText: tp('stats.tool.count', count, { n: count }), sub: pct(tools.total ? count / tools.total : 0) + ' · ' + t('stats.tool.total') })
    }
    var body = el('div', { class: 'stats-tools' })
    body.appendChild(el('div', { class: 'stats-inline-stats' }, [
      miniStat(t('stats.tool.total'), tp('stats.tool.count', tools.total, { n: tools.total })),
      miniStat(t('stats.tool.queries'), fmtInt(agg ? agg.totals.queryCount : totalQueries(queries)))
    ]))
    body.appendChild(barList(items, { icon: 'globe' }))
    var topQueries = topEntries(queries, 8)
    if (topQueries.length) {
      body.appendChild(el('h4', { class: 'stats-sub-heading', text: t('stats.tool.topQueries') }))
      var chips = el('div', { class: 'stats-chips' })
      for (var q = 0; q < topQueries.length; q++) chips.appendChild(el('span', { class: 'ds-chip ds-chip--static stats-chip', text: topQueries[q].key + ' ×' + topQueries[q].value }))
      body.appendChild(chips)
    }
    return panel(t('stats.section.tools'), '', body)
  }

  function totalQueries (map) {
    var total = 0
    if (map && map.forEach) map.forEach(function (v) { total += v })
    return total
  }
  function topEntries (map, limit) {
    if (!map || !map.forEach) return []
    var list = []
    map.forEach(function (value, key) { list.push({ key: key, value: value }) })
    list.sort(function (a, b) { return b.value - a.value || String(a.key).localeCompare(String(b.key), locale()) })
    return list.slice(0, limit || 8)
  }

  /* ---- attachments ---- */

  function attachmentModel (view) {
    var totals = view.agg ? view.agg.totals : view.totals
    var fileTypes = view.agg ? view.agg.fileTypes : view.fileTypes
    return { totals: totals, fileTypes: fileTypes }
  }

  function buildAttachmentsPanel (view) {
    var model = attachmentModel(view)
    var totals = model.totals
    if (!totals.files) return panel(t('stats.section.attachments'), '', emptyBlock(t('stats.attach.none'), '', { compact: true, icon: 'file' }))
    var items = []
    var types = []
    model.fileTypes.forEach(function (bucket) { types.push(bucket) })
    types.sort(function (a, b) { return b.count - a.count || a.ext.localeCompare(b.ext) })
    for (var i = 0; i < types.length; i++) {
      items.push({
        label: (types[i].ext === 'other' ? t('stats.fragment.other') : types[i].ext.toUpperCase()),
        value: types[i].count,
        valueText: tp('stats.attach.count', types[i].count, { n: types[i].count }),
        sub: fmtBytes(types[i].bytes)
      })
    }
    var body = el('div', { class: 'stats-attachments' })
    body.appendChild(el('div', { class: 'stats-inline-stats' }, [
      miniStat(t('stats.attach.total'), tp('stats.attach.count', totals.files, { n: totals.files })),
      miniStat(t('stats.attach.images'), tp('stats.attach.count', totals.images, { n: totals.images })),
      miniStat(t('stats.attach.bytes'), fmtBytes(totals.bytes))
    ]))
    if (view.files && view.files.length) {
      var fileList = el('div', { class: 'stats-file-list' })
      for (var f = 0; f < Math.min(view.files.length, 30); f++) {
        var file = view.files[f]
        fileList.appendChild(el('span', { class: 'stats-file-item', title: file.fileName + ' · ' + fmtBytes(file.size) }, [
          iconSvg(file.isImage ? 'image' : 'file'),
          el('span', { class: 'stats-file-name', text: file.fileName || t('stats.fragment.FILE') }),
          el('span', { class: 'stats-file-size', text: fmtBytes(file.size) })
        ]))
      }
      body.appendChild(el('h4', { class: 'stats-sub-heading', text: t('stats.table.col.files') }))
      body.appendChild(fileList)
    }
    body.appendChild(el('h4', { class: 'stats-sub-heading', text: t('stats.attach.byType') }))
    body.appendChild(barList(items, { icon: 'file' }))
    return panel(t('stats.section.attachments'), '', body)
  }

  /* ---- fragments (session) ---- */

  function buildFragmentsPanel (view) {
    var counts = []
    for (var type in view.fragments) {
      if (!Object.prototype.hasOwnProperty.call(view.fragments, type)) continue
      counts.push({ type: type, value: view.fragments[type] })
    }
    if (!counts.length) return panel(t('stats.section.fragments'), '', emptyBlock(t('stats.fragment.empty'), '', { compact: true, icon: 'layers' }))
    var total = 0
    for (var i = 0; i < counts.length; i++) total += counts[i].value
    counts.sort(function (a, b) { return b.value - a.value })
    var items = counts.map(function (item) {
      return {
        label: fragmentLabel(item.type),
        value: item.value,
        valueText: fmtInt(item.value),
        sub: pct(total ? item.value / total : 0)
      }
    })
    return panel(t('stats.section.fragments'), t('stats.tip.messages', { n: view.messages.length }), barList(items, { icon: 'layers' }))
  }

  function fragmentLabel (type) {
    var key = 'stats.fragment.' + type
    var label = t(key)
    return label === key ? t('stats.fragment.other') : label
  }

  /* ---- session curve ---- */

  function buildCurvePanel (view) {
    if (!view.points.length) return panel(t('stats.section.curve'), '', emptyBlock(t('stats.table.messageEmpty'), '', { compact: true, icon: 'chart' }))
    var actions = []
    var group = el('div', { class: 'ds-segmented' })
    ;[['tokens', t('stats.metric.tokens')], ['chars', t('stats.metric.chars')]].forEach(function (item) {
      group.appendChild(el('button', {
        type: 'button',
        'aria-pressed': state.curveMetric === item[0] ? 'true' : 'false',
        dataset: { ctrl: 'curve-' + item[0] },
        text: item[1],
        onclick: function () { state.curveMetric = item[0]; repaintNow() }
      }))
    })
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', t('stats.section.curve'))
    actions.push(group)
    var body = el('div', { class: 'stats-chart-host', dataset: { chart: 'curve' }, role: 'img', 'aria-label': t('stats.chart.aria', { title: t('stats.section.curve'), n: view.points.length }) })
    return panel(t('stats.section.curve'), t('stats.metric.' + (state.curveMetric === 'chars' ? 'chars' : 'tokens')) + ' · ' + tp('stats.tip.messages', view.points.length, { n: view.points.length }), body, { actions: actions })
  }

  /* ---- session time ---- */

  function buildTimePanel (view) {
    var dl = el('dl', { class: 'stats-facts' })
    addFact(dl, t('stats.time.created'), formatTs(view.createdAt))
    addFact(dl, t('stats.time.updated'), formatTs(view.updatedAt))
    addFact(dl, t('stats.time.first'), formatTs(view.firstTs))
    addFact(dl, t('stats.time.last'), formatTs(view.lastTs))
    addFact(dl, t('stats.time.duration'), fmtSpan(view.duration))
    addFact(dl, t('stats.time.activeDays'), fmtInt(view.activeDays))
    addFact(dl, t('stats.card.sessionId'), String(view.session.id || '—'), 'mono')
    var body = el('div', { class: 'stats-time' }, dl)
    if (view.branchCount) body.appendChild(noteRow(t('stats.branch.note') + ' · ' + tp('stats.branch.count', view.branchCount, { n: view.branchCount })))
    return panel(t('stats.section.time'), '', body)
  }

  function formatTs (ts) {
    if (!ts) return '—'
    var day = fmtDate(ts)
    var time = fmtTime(ts)
    return day + ' ' + time
  }

  function addFact (dl, label, value, cls) {
    dl.appendChild(el('dt', { text: label }))
    dl.appendChild(el('dd', { class: cls || '', text: value == null ? '—' : String(value) }))
  }

  /* ---- session message table ---- */

  function buildMessageTable (view) {
    if (!view.points.length) return panel(t('stats.section.messages'), '', emptyBlock(t('stats.table.messageEmpty'), '', { compact: true, icon: 'chat' }))
    var sorted = view.points.slice()
    var key = state.msgSortKey
    var dir = state.msgSortDir
    sorted.sort(function (a, b) {
      var av = key === 'index' ? a.index : key === 'tokens' ? a.tokens : key === 'chars' ? a.chars : key === 'thinking' ? a.thinking : a.t
      var bv = key === 'index' ? b.index : key === 'tokens' ? b.tokens : key === 'chars' ? b.chars : key === 'thinking' ? b.thinking : b.t
      if (av === bv) return a.index - b.index
      return (av > bv ? 1 : -1) * dir
    })
    var pageSize = state.msgPageSize
    var pages = Math.max(1, Math.ceil(sorted.length / pageSize))
    state.msgPage = clamp(state.msgPage, 1, pages)
    var start = (state.msgPage - 1) * pageSize
    var pageRows = sorted.slice(start, start + pageSize)

    var columns = [
      { key: 'index', label: t('stats.table.col.index'), cls: 'is-num' },
      { key: 'role', label: t('stats.table.col.role'), sortable: false },
      { key: 't', label: t('stats.table.col.time') },
      { key: 'tokens', label: t('stats.table.col.tokens'), cls: 'is-num' },
      { key: 'chars', label: t('stats.table.col.chars'), cls: 'is-num' },
      { key: 'thinking', label: t('stats.table.col.thinking'), cls: 'is-num' },
      { key: 'tools', label: t('stats.table.col.tools'), sortable: false, cls: 'is-num' },
      { key: 'files', label: t('stats.table.col.files'), sortable: false, cls: 'is-num' }
    ]
    var table = buildTable(columns, pageRows.map(function (p) {
      return {
        cells: [
          String(p.index),
          p.role === 'user' ? t('stats.role.user') : t('stats.role.assistant'),
          p.t ? formatTs(p.t) : '—',
          fmtTokens(p.tokens),
          fmtCompact(p.chars),
          fmtCompact(p.thinking),
          p.tools ? String(p.tools) : '—',
          p.files ? String(p.files) : '—'
        ],
        title: p.text ? p.text.slice(0, 300) : ''
      }
    }), function (colKey) {
      if (state.msgSortKey === colKey) state.msgSortDir = -state.msgSortDir
      else { state.msgSortKey = colKey; state.msgSortDir = colKey === 'index' ? 1 : -1 }
      repaintNow()
    }, 'msg-sort-')

    var footer = paginationFooter(state.msgPage, pages, sorted.length, start, pageRows.length, function (page) {
      state.msgPage = page
      repaintNow()
    }, 'msg-page-')
    return panel(t('stats.section.messages'), tp('stats.tip.messages', view.points.length, { n: view.points.length }), [el('div', { class: 'stats-table-wrap' }, table), footer])
  }

  /* ---- generic table ---- */

  function buildTable (columns, rows, onSort, ctrlPrefix) {
    var table = el('table', { class: 'ds-table stats-table' })
    var thead = el('thead')
    var headRow = el('tr')
    for (var c = 0; c < columns.length; c++) {
      (function (col) {
        var th = el('th', { class: col.cls || '' })
        var sortKey = col.key
        var active = (ctrlPrefix === 'sort-' ? state.sortKey : state.msgSortKey) === sortKey
        var dir = ctrlPrefix === 'sort-' ? state.sortDir : state.msgSortDir
        if (col.sortable === false) {
          th.appendChild(el('span', { text: col.label }))
        } else {
          th.setAttribute('aria-sort', active ? (dir < 0 ? 'descending' : 'ascending') : 'none')
          var btn = el('button', {
            type: 'button',
            class: 'stats-sort-btn',
            dataset: { ctrl: ctrlPrefix + sortKey },
            title: t('stats.table.sort', { column: col.label }),
            onclick: function () { onSort(sortKey) }
          }, [el('span', { text: col.label })])
          if (active) btn.appendChild(el('span', { class: 'stats-sort-icon', 'aria-hidden': 'true', text: dir < 0 ? '↓' : '↑' }))
          th.appendChild(btn)
        }
        headRow.appendChild(th)
      })(columns[c])
    }
    thead.appendChild(headRow)
    table.appendChild(thead)
    var tbody = el('tbody')
    for (var r = 0; r < rows.length; r++) {
      (function (row) {
        var tr = el('tr', { class: 'stats-table-row' })
        if (row.sessionId) {
          tr.setAttribute('tabindex', '0')
          tr.setAttribute('title', t('stats.table.jump'))
          tr.addEventListener('click', function () { openSession(row.sessionId) })
          tr.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openSession(row.sessionId) }
          })
        }
        if (row.title) tr.setAttribute('data-title', row.title)
        for (var c2 = 0; c2 < row.cells.length; c2++) tr.appendChild(el('td', { class: columns[c2] ? columns[c2].cls || '' : '' }, row.cells[c2]))
        tbody.appendChild(tr)
      })(rows[r])
    }
    table.appendChild(tbody)
    return table
  }

  function paginationFooter (page, pages, total, from, count, onPage, ctrlPrefix) {
    var footer = el('div', { class: 'stats-pagination' })
    footer.appendChild(el('span', { class: 'stats-pagination-info', text: t('stats.table.showing', { from: total ? from + 1 : 0, to: from + count, total: total }) }))
    var spacer = el('span', { class: 'spacer' })
    footer.appendChild(spacer)
    var prev = el('button', {
      type: 'button', class: 'ds-btn ds-btn--sm ds-btn--text', dataset: { ctrl: ctrlPrefix + 'prev' }, disabled: page <= 1 ? true : null,
      onclick: function () { if (page > 1) onPage(page - 1) }
    }, [iconSvg('chevronLeft'), el('span', { text: t('stats.table.prev') })])
    var next = el('button', {
      type: 'button', class: 'ds-btn ds-btn--sm ds-btn--text', dataset: { ctrl: ctrlPrefix + 'next' }, disabled: page >= pages ? true : null,
      onclick: function () { if (page < pages) onPage(page + 1) }
    }, [el('span', { text: t('stats.table.next') }), iconSvg('chevronRight')])
    footer.appendChild(el('span', { class: 'stats-pagination-page', text: t('stats.table.pagination', { page: page, pages: pages }) }))
    footer.appendChild(prev)
    footer.appendChild(next)
    return footer
  }

  /* ---- session table (global) ---- */

  function sortRows (rows) {
    var key = state.sortKey
    var dir = state.sortDir
    rows.sort(function (a, b) {
      var av, bv
      if (key === 'title') {
        av = (a.session.title || '').toLowerCase()
        bv = (b.session.title || '').toLowerCase()
        return av.localeCompare(bv, locale()) * dir
      }
      if (key === 'createdAt') { av = a.createdAt; bv = b.createdAt } else if (key === 'messages') { av = a.messages; bv = b.messages } else if (key === 'tokens') { av = a.tokens; bv = b.tokens } else if (key === 'chars') { av = a.chars; bv = b.chars } else if (key === 'tools') { av = a.tools; bv = b.tools } else if (key === 'files') { av = a.files; bv = b.files } else { av = a.updatedAt; bv = b.updatedAt }
      if (av === bv) return String(a.session.id).localeCompare(String(b.session.id))
      return (av > bv ? 1 : -1) * dir
    })
    return rows
  }

  function buildSessionTablePanel (view) {
    var rows = view.sortedRows
    if (!rows.length) return panel(t('stats.section.sessions'), '', emptyBlock(t('stats.table.empty'), t('stats.table.emptyHint'), { compact: true, icon: 'database' }))
    var pageSize = state.pageSize
    var pages = Math.max(1, Math.ceil(rows.length / pageSize))
    state.page = clamp(state.page, 1, pages)
    var start = (state.page - 1) * pageSize
    var pageRows = rows.slice(start, start + pageSize)
    var columns = [
      { key: 'title', label: t('stats.table.col.title'), cls: 'is-title' },
      { key: 'updatedAt', label: t('stats.table.col.date'), cls: 'is-date' },
      { key: 'messages', label: t('stats.table.col.messages'), cls: 'is-num' },
      { key: 'tokens', label: t('stats.table.col.tokens'), cls: 'is-num' },
      { key: 'chars', label: t('stats.table.col.chars'), cls: 'is-num' },
      { key: 'tools', label: t('stats.table.col.tools'), cls: 'is-num' },
      { key: 'files', label: t('stats.table.col.files'), cls: 'is-num' }
    ]
    var table = buildTable(columns, pageRows.map(function (row) {
      var title = (row.session.title || '').trim() || t('stats.table.titleFallback')
      return {
        sessionId: row.session.id,
        cells: [
          el('span', { class: 'stats-row-title', text: title }),
          fmtDate(row.updatedAt || row.createdAt),
          fmtInt(row.messages),
          fmtTokens(row.tokens),
          fmtCompact(row.chars),
          row.tools ? fmtInt(row.tools) : '—',
          row.files ? fmtInt(row.files) : '—'
        ]
      }
    }), function (colKey) {
      if (state.sortKey === colKey) state.sortDir = -state.sortDir
      else { state.sortKey = colKey; state.sortDir = colKey === 'title' ? 1 : -1 }
      state.page = 1
      repaintNow()
    }, 'sort-')
    var footer = paginationFooter(state.page, pages, rows.length, start, pageRows.length, function (page) {
      state.page = page
      repaintNow()
    }, 'page-')
    return panel(t('stats.section.sessions'), t('stats.table.rows', { n: rows.length }) + ' · ' + t('stats.table.jump'), [el('div', { class: 'stats-table-wrap' }, table), footer])
  }

  /* ---- footer ---- */

  function buildFooter (view) {
    var footer = el('footer', { class: 'stats-footer' })
    if (view.scope === 'session' && view.session) {
      footer.appendChild(el('span', { text: t('stats.branch.note') }))
      if (view.branchCount) footer.appendChild(el('span', { text: tp('stats.branch.count', view.branchCount, { n: view.branchCount }) }))
      return footer
    }
    var meta = (dataRef && dataRef.meta) || {}
    var attachments = dataRef && dataRef.attachments ? Object.keys(dataRef.attachments).length : 0
    var parts = []
    if (meta.source) parts.push(t('stats.footer.source', { source: meta.source }))
    parts.push(t('stats.footer.counts', { sessions: view.sessions.length, messages: view.agg ? view.agg.totals.messages : 0, attachments: attachments }))
    if (view.dataBounds && view.dataBounds.min) parts.push(t('stats.footer.range', { start: fmtDate(view.dataBounds.min), end: fmtDate(view.dataBounds.max) }))
    if (meta.formatVersion != null) parts.push(t('stats.footer.version', { v: meta.formatVersion }))
    for (var i = 0; i < parts.length; i++) footer.appendChild(el('span', { text: parts[i] }))
    return footer
  }

  /* ---- body assemblies ---- */

  function buildGlobalBody (view) {
    var frag = document.createDocumentFragment()
    frag.appendChild(buildOverviewCards(view))
    if (view.rangeEmpty) frag.appendChild(noteRow(t('stats.empty.range') + ' — ' + t('stats.empty.rangeHint')))
    if (view.oneSession) frag.appendChild(noteRow(t('stats.empty.oneSession') + ' — ' + t('stats.empty.oneSessionHint')))
    else if (view.oneDay) frag.appendChild(noteRow(t('stats.empty.oneDay') + ' — ' + t('stats.empty.oneDayHint')))
    frag.appendChild(buildTrendPanel(view))
    if (state.showHeatmap) {
      var hm = buildHeatmapPanel(view)
      if (hm) frag.appendChild(hm)
    }
    var grid1 = el('div', { class: 'stats-grid' }, [buildTopPanel(view), buildHourPanel(view)])
    frag.appendChild(grid1)
    var grid2 = el('div', { class: 'stats-grid' }, [buildWeekdayPanel(view), buildRolesPanel(view)])
    frag.appendChild(grid2)
    var grid3 = el('div', { class: 'stats-grid' }, [buildThinkingPanel(view), buildToolsPanel(view)])
    frag.appendChild(grid3)
    frag.appendChild(buildAttachmentsPanel(view))
    if (state.showTables) frag.appendChild(buildSessionTablePanel(view))
    frag.appendChild(buildFooter(view))
    return frag
  }

  function buildSessionBody (view) {
    var frag = document.createDocumentFragment()
    var t2 = view.totals
    var ratio = t2.assistantChars + t2.thinkingChars ? t2.thinkingChars / (t2.assistantChars + t2.thinkingChars) : 0
    var cards = [
      metricCard(t('stats.card.messages'), fmtInt(t2.messages), t('stats.card.userMessages') + ' ' + fmtInt(t2.userMessages) + ' · ' + t('stats.card.assistantMessages') + ' ' + fmtInt(t2.assistantMessages)),
      metricCard(t('stats.card.tokens'), fmtTokens(t2.tokens), t('stats.card.sub.perMessage', { v: fmtTokens(t2.messages ? t2.tokens / t2.messages : 0) })),
      metricCard(t('stats.card.chars'), fmtCompact(t2.chars), t('stats.card.sub.thinking', { v: fmtCompact(t2.thinkingChars) })),
      metricCard(t('stats.thinking.ratio'), pct(ratio), tp('stats.thinking.count', t2.thinkingMessages, { n: t2.thinkingMessages })),
      metricCard(t('stats.card.toolCalls'), fmtInt(t2.toolCalls), t('stats.card.sub.tools', { s: view.tools.search || 0, o: view.tools.open || 0 })),
      metricCard(t('stats.card.files'), fmtInt(t2.files), t('stats.card.sub.images', { n: t2.images })),
      metricCard(t('stats.card.duration'), fmtSpan(view.duration), formatTs(view.createdAt)),
      metricCard(t('stats.card.activeDays'), fmtInt(view.activeDays), view.oneDay ? t('stats.empty.oneDayHint') : formatTs(view.updatedAt))
    ]
    frag.appendChild(el('div', { class: 'stats-cards' }, cards))
    frag.appendChild(buildCurvePanel(view))
    var grid1 = el('div', { class: 'stats-grid' }, [buildRolesPanel(view), buildThinkingPanel(view)])
    frag.appendChild(grid1)
    var grid2 = el('div', { class: 'stats-grid' }, [buildFragmentsPanel(view), buildToolsPanel(view)])
    frag.appendChild(grid2)
    var grid3 = el('div', { class: 'stats-grid' }, [buildAttachmentsPanel(view), buildTimePanel(view)])
    frag.appendChild(grid3)
    if (state.showTables) frag.appendChild(buildMessageTable(view))
    frag.appendChild(buildFooter(view))
    return frag
  }

  /* ------------------------------------------------------------------ *
   * paint
   * ------------------------------------------------------------------ */

  function emptyPage (title, hint, iconName) {
    var wrap = el('div', { class: 'stats-page-empty' })
    wrap.appendChild(emptyBlock(title, hint, { icon: iconName || 'database' }))
    return wrap
  }

  function captureFocusKey () {
    try {
      var active = document.activeElement
      if (!active || !rootEl || !rootEl.contains(active)) return ''
      if (active.dataset && active.dataset.ctrl) return active.dataset.ctrl
      if (active.id) return '#' + active.id
    } catch (err) {}
    return ''
  }

  function restoreFocus (key) {
    if (!key || !rootEl) return
    try {
      var target = key.charAt(0) === '#' ? rootEl.querySelector(key) : rootEl.querySelector('[data-ctrl="' + key.replace(/"/g, '\\"') + '"]')
      if (target && isFn(target.focus)) target.focus({ preventScroll: true })
    } catch (err) {}
  }

  function paint () {
    if (!mounted || !rootEl) return
    ++paintToken
    var focusKey = captureFocusKey()
    var scrollTop = rootEl.scrollTop || 0
    var view = state.scope === 'session' ? buildSessionView() : buildGlobalView()
    lastView = view
    clear(rootEl)
    rootEl.className = 'stats stats--' + state.scope
    rootEl.dataset.scope = state.scope
    rootEl.appendChild(buildHeader(view))
    if (state.scope === 'global') {
      if (view.empty) {
        rootEl.appendChild(emptyPage(t('stats.empty.noData'), t('stats.empty.noDataHint'), 'database'))
      } else {
        rootEl.appendChild(buildControls(view))
        rootEl.appendChild(buildGlobalBody(view))
      }
    } else if (view.missing) {
      rootEl.appendChild(emptyPage(t('stats.empty.session'), t('stats.empty.sessionHint'), 'chat'))
    } else {
      rootEl.appendChild(buildSessionBody(view))
    }
    tooltipEl = el('div', { class: 'stats-tooltip', role: 'status', 'aria-live': 'polite' })
    tooltipEl.hidden = true
    rootEl.appendChild(tooltipEl)
    rootEl.scrollTop = scrollTop
    restoreFocus(focusKey)
    drawCharts()
  }

  function repaintNow () {
    if (!mounted) return
    paint()
  }

  /* ------------------------------------------------------------------ *
   * tooltip
   * ------------------------------------------------------------------ */

  function showTooltip (ev, content) {
    if (!tooltipEl) return
    clear(tooltipEl)
    if (content && content.title) tooltipEl.appendChild(el('div', { class: 'stats-tooltip-title', text: content.title }))
    var rows = (content && content.rows) || []
    for (var i = 0; i < rows.length; i++) {
      tooltipEl.appendChild(el('div', { class: 'stats-tooltip-row' }, [
        el('span', { class: 'stats-tooltip-key', text: rows[i].label }),
        el('span', { class: 'stats-tooltip-val', text: rows[i].value })
      ]))
    }
    tooltipEl.hidden = false
    positionTooltip(ev)
  }

  function positionTooltip (ev) {
    if (!tooltipEl || !ev) return
    var x = ev.clientX
    var y = ev.clientY
    if ((x == null || y == null) && ev.currentTarget && ev.currentTarget.getBoundingClientRect) {
      var rect = ev.currentTarget.getBoundingClientRect()
      x = rect.left + rect.width / 2
      y = rect.top + rect.height / 2
    }
    x = x || 0
    y = y || 0
    tooltipEl.style.left = '0px'
    tooltipEl.style.top = '0px'
    var tw = tooltipEl.offsetWidth || 160
    var th = tooltipEl.offsetHeight || 60
    var vw = window.innerWidth || document.documentElement.clientWidth || 360
    var vh = window.innerHeight || document.documentElement.clientHeight || 640
    var left = x + 14
    if (left + tw > vw - 8) left = Math.max(8, x - tw - 14)
    var top = y + 16
    if (top + th > vh - 8) top = Math.max(8, y - th - 16)
    tooltipEl.style.left = Math.round(left) + 'px'
    tooltipEl.style.top = Math.round(top) + 'px'
  }

  function hideTooltip () {
    if (tooltipEl) tooltipEl.hidden = true
  }

  function bindTip (node, build) {
    if (!node) return
    node.addEventListener('pointerenter', function (ev) { showTooltip(ev, build()) })
    node.addEventListener('pointermove', function (ev) { positionTooltip(ev) })
    node.addEventListener('pointerleave', hideTooltip)
    node.addEventListener('pointerdown', function (ev) { showTooltip(ev, build()) })
  }

  /* ------------------------------------------------------------------ *
   * charts (inline SVG, no libraries)
   * ------------------------------------------------------------------ */

  function chartWidth (host) {
    var w = Math.round(host.clientWidth || 0)
    if (w <= 0 && host.getBoundingClientRect) w = Math.round(host.getBoundingClientRect().width || 0)
    return Math.max(260, w || 300)
  }

  function axisFormatter (metric) {
    return function (v) { return fmtNumberByMetric(metric, v) }
  }

  function renderBarChart (host, cfg) {
    clear(host)
    var W = chartWidth(host)
    var H = cfg.height || 220
    var padL = cfg.padL || 46
    var padR = cfg.padR || 12
    var padT = cfg.padT || 16
    var padB = cfg.padB || 26
    var innerW = Math.max(10, W - padL - padR)
    var innerH = Math.max(10, H - padT - padB)
    var values = cfg.values.map(num)
    var n = values.length
    var rawMax = Math.max.apply(null, values.concat([0]))
    var grid = cfg.grid == null ? 4 : cfg.grid
    var scale = niceScale(rawMax, grid)
    var maxV = scale.max
    var band = innerW / Math.max(1, n)
    var barW = Math.max(1, Math.min(cfg.maxBarW || 44, band * 0.62))
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'stats-svg', role: 'presentation' })

    for (var g = 0; g <= grid; g++) {
      var gy = padT + innerH - (innerH * g) / grid
      root.appendChild(svg('line', { x1: padL, y1: gy, x2: W - padR, y2: gy, class: 'stats-grid-line' }))
      root.appendChild(svg('text', { x: padL - 8, y: gy + 4, class: 'stats-axis-label stats-axis-y', 'text-anchor': 'end', text: axisFormatter(cfg.metric)(scale.step * g) }))
    }

    var bars = []
    var showLabels = cfg.showValueLabels !== false && band >= (cfg.minBandForLabels || 24)
    for (var i = 0; i < n; i++) {
      var v = values[i]
      var bh = innerH * (v / maxV)
      var x = padL + band * i + (band - barW) / 2
      var y = padT + innerH - bh
      var rect = svg('rect', {
        x: x,
        y: v > 0 ? y : padT + innerH - 0.75,
        width: barW,
        height: v > 0 ? Math.max(bh, 1) : 1.5,
        rx: Math.min(4, barW / 3),
        class: 'stats-bar'
      })
      root.appendChild(rect)
      bars.push(rect)
      if (showLabels && v > 0) root.appendChild(svg('text', { x: x + barW / 2, y: y - 5, class: 'stats-value-label', 'text-anchor': 'middle', text: fmtCompact(v) }))
    }

    var labelTargets = pickLabelIndexes(n, innerW, cfg.minLabelGap || 40)
    for (var li = 0; li < labelTargets.length; li++) {
      var idx = labelTargets[li]
      var cx = padL + band * idx + band / 2
      root.appendChild(svg('text', { x: Math.min(W - padR - 12, Math.max(padL + 12, cx)), y: H - 8, class: 'stats-axis-label stats-axis-x', 'text-anchor': 'middle', text: cfg.labels[idx] || '' }))
    }

    var overlay = svg('rect', { x: padL, y: padT, width: innerW, height: innerH, fill: 'transparent', class: 'stats-overlay' })
    var hoverIndex = -1
    function setHover (idx, ev) {
      if (idx === hoverIndex) { if (ev && idx >= 0) positionTooltip(ev); return }
      if (hoverIndex >= 0 && bars[hoverIndex]) bars[hoverIndex].classList.remove('is-hover')
      hoverIndex = idx
      if (idx >= 0 && bars[idx]) bars[idx].classList.add('is-hover')
      if (idx >= 0 && ev) showTooltip(ev, cfg.tooltip(idx))
      else hideTooltip()
    }
    function onMove (ev) {
      var rect = root.getBoundingClientRect()
      var scale = rect.width ? W / rect.width : 1
      var localX = (ev.clientX - rect.left) * scale
      var idx = Math.floor((localX - padL) / band)
      setHover(idx >= 0 && idx < n ? idx : -1, ev)
    }
    overlay.addEventListener('pointermove', onMove)
    overlay.addEventListener('pointerdown', onMove)
    overlay.addEventListener('pointerleave', function () { setHover(-1) })
    root.appendChild(overlay)
    host.appendChild(root)
    return { svg: root, setHover: setHover }
  }

  function renderLineChart (host, cfg) {
    clear(host)
    var W = chartWidth(host)
    var H = cfg.height || 240
    var padL = cfg.padL || 46
    var padR = cfg.padR || 14
    var padT = cfg.padT || 16
    var padB = cfg.padB || 26
    var innerW = Math.max(10, W - padL - padR)
    var innerH = Math.max(10, H - padT - padB)
    var values = cfg.values.map(num)
    var n = values.length
    var rawMax = Math.max.apply(null, values.concat([0]))
    var grid = cfg.grid == null ? 4 : cfg.grid
    var scale = niceScale(rawMax, grid)
    var maxV = scale.max
    var root = svg('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'stats-svg', role: 'presentation' })
    var baseY = padT + innerH
    var stepX = n > 1 ? innerW / (n - 1) : 0
    function px (i) { return n > 1 ? padL + stepX * i : padL + innerW / 2 }
    function py (v) { return baseY - innerH * (v / maxV) }

    for (var g = 0; g <= grid; g++) {
      var gy = padT + innerH - (innerH * g) / grid
      root.appendChild(svg('line', { x1: padL, y1: gy, x2: W - padR, y2: gy, class: 'stats-grid-line' }))
      root.appendChild(svg('text', { x: padL - 8, y: gy + 4, class: 'stats-axis-label stats-axis-y', 'text-anchor': 'end', text: axisFormatter(cfg.metric)(scale.step * g) }))
    }

    if (n > 1) {
      var linePath = 'M ' + px(0).toFixed(1) + ' ' + py(values[0]).toFixed(1)
      for (var i = 1; i < n; i++) linePath += ' L ' + px(i).toFixed(1) + ' ' + py(values[i]).toFixed(1)
      root.appendChild(svg('path', { d: linePath + ' L ' + px(n - 1).toFixed(1) + ' ' + baseY + ' L ' + px(0).toFixed(1) + ' ' + baseY + ' Z', class: 'stats-area' }))
      root.appendChild(svg('path', { d: linePath, class: 'stats-line', fill: 'none' }))
    }
    var showPoints = n <= (cfg.maxPoints || 40)
    if (showPoints) {
      for (var p = 0; p < n; p++) root.appendChild(svg('circle', { cx: px(p), cy: py(values[p]), r: 2.2, class: 'stats-point' }))
    }

    var labelTargets = pickLabelIndexes(n, innerW, cfg.minLabelGap || 48)
    for (var li = 0; li < labelTargets.length; li++) {
      var idx = labelTargets[li]
      root.appendChild(svg('text', { x: Math.min(W - padR - 10, Math.max(padL + 8, px(idx))), y: H - 8, class: 'stats-axis-label stats-axis-x', 'text-anchor': 'middle', text: cfg.labels[idx] || '' }))
    }

    var guide = svg('line', { x1: 0, y1: padT, x2: 0, y2: baseY, class: 'stats-guide' })
    guide.setAttribute('visibility', 'hidden')
    var marker = svg('circle', { cx: 0, cy: 0, r: 4.2, class: 'stats-hover-marker' })
    marker.setAttribute('visibility', 'hidden')
    root.appendChild(guide)
    root.appendChild(marker)

    var overlay = svg('rect', { x: padL, y: padT, width: innerW, height: innerH, fill: 'transparent', class: 'stats-overlay' })
    var hoverIndex = -1
    function setHover (idx, ev) {
      if (idx < 0) {
        hoverIndex = -1
        guide.setAttribute('visibility', 'hidden')
        marker.setAttribute('visibility', 'hidden')
        hideTooltip()
        return
      }
      hoverIndex = idx
      var cx = px(idx)
      var cy = py(values[idx])
      guide.setAttribute('x1', cx)
      guide.setAttribute('x2', cx)
      marker.setAttribute('cx', cx)
      marker.setAttribute('cy', cy)
      guide.setAttribute('visibility', 'visible')
      marker.setAttribute('visibility', 'visible')
      if (ev) showTooltip(ev, cfg.tooltip(idx))
    }
    function onMove (ev) {
      var rect = root.getBoundingClientRect()
      var scale = rect.width ? W / rect.width : 1
      var localX = (ev.clientX - rect.left) * scale
      var idx = n > 1 ? Math.round((localX - padL) / stepX) : 0
      idx = clamp(idx, 0, n - 1)
      if (localX < padL - 12 || localX > W - padR + 12) { setHover(-1); return }
      setHover(idx, ev)
    }
    overlay.addEventListener('pointermove', onMove)
    overlay.addEventListener('pointerdown', onMove)
    overlay.addEventListener('pointerleave', function () { setHover(-1) })
    root.appendChild(overlay)
    host.appendChild(root)
    return { svg: root, setHover: setHover }
  }

  function pickLabelIndexes (n, innerW, minGap) {
    if (!n) return []
    var maxLabels = Math.max(2, Math.floor(innerW / Math.max(36, minGap)))
    var step = Math.max(1, Math.ceil((n - 1) / Math.max(1, maxLabels - 1)))
    var picked = []
    function push (i) {
      if (picked.indexOf(i) >= 0) return
      var cx = (i / Math.max(1, n - 1)) * innerW
      for (var k = 0; k < picked.length; k++) {
        var other = (picked[k] / Math.max(1, n - 1)) * innerW
        if (Math.abs(other - cx) < minGap) return
      }
      picked.push(i)
    }
    push(0)
    for (var i = step; i < n - 1; i += step) push(i)
    push(n - 1)
    return picked.sort(function (a, b) { return a - b })
  }

  function bucketTip (bucket) {
    return {
      title: bucket.title,
      rows: [
        { label: t('stats.metric.tokens'), value: fmtTokens(bucket.tokens) },
        { label: t('stats.metric.messages'), value: fmtInt(bucket.messages) },
        { label: t('stats.metric.chars'), value: fmtCompact(bucket.chars) },
        { label: t('stats.label.sessions'), value: tp('stats.tip.sessions', bucket.sessionSet.size, { n: bucket.sessionSet.size }) }
      ]
    }
  }

  function metricBucketValue (bucket) {
    if (state.metric === 'messages') return bucket.messages
    if (state.metric === 'chars') return bucket.chars
    return bucket.tokens
  }

  function drawTrend (host, view) {
    var buckets = view.buckets
    if (!buckets.length) return
    var cfg = {
      values: buckets.map(metricBucketValue),
      labels: buckets.map(function (b) { return b.label }),
      metric: state.metric,
      height: 240,
      grid: 4,
      maxBarW: 46,
      tooltip: function (i) { return bucketTip(buckets[i]) }
    }
    if (state.chartStyle === 'line') renderLineChart(host, cfg)
    else renderBarChart(host, cfg)
  }

  function hourLabel (h) {
    return t('stats.hour.label', { h: h })
  }

  function drawHour (host, view) {
    var hour = view.agg.hour
    var labels = []
    for (var i = 0; i < 24; i++) labels.push(hourLabel(i))
    renderBarChart(host, {
      values: hour,
      labels: labels,
      metric: 'messages',
      height: 180,
      padL: 34,
      grid: 2,
      maxBarW: 22,
      minBandForLabels: 30,
      showValueLabels: false,
      tooltip: function (i) { return { title: hourLabel(i), rows: [{ label: t('stats.metric.messages'), value: fmtInt(hour[i]) }] } }
    })
  }

  function drawWeekday (host, view) {
    var weekdays = view.agg.weekday
    var labels = [t('stats.weekday.mon'), t('stats.weekday.tue'), t('stats.weekday.wed'), t('stats.weekday.thu'), t('stats.weekday.fri'), t('stats.weekday.sat'), t('stats.weekday.sun')]
    renderBarChart(host, {
      values: weekdays,
      labels: labels,
      metric: 'messages',
      height: 190,
      padL: 40,
      grid: 3,
      maxBarW: 40,
      showValueLabels: true,
      minBandForLabels: 20,
      tooltip: function (i) { return { title: labels[i], rows: [{ label: t('stats.metric.messages'), value: fmtInt(weekdays[i]) }] } }
    })
  }

  function drawCurve (host, view) {
    var points = view.points
    if (!points.length) return
    var useChars = state.curveMetric === 'chars'
    var values = points.map(function (p) { return useChars ? p.chars + p.thinking : p.tokens })
    var labels = points.map(function (p) { return '#' + p.index })
    renderLineChart(host, {
      values: values,
      labels: labels,
      metric: useChars ? 'chars' : 'tokens',
      height: 230,
      grid: 4,
      maxPoints: 60,
      tooltip: function (i) {
        var p = points[i]
        return {
          title: '#' + p.index + ' · ' + (p.role === 'user' ? t('stats.role.user') : t('stats.role.assistant')),
          rows: [
            { label: t('stats.metric.tokens'), value: fmtTokens(p.tokens) },
            { label: t('stats.metric.chars'), value: fmtCompact(p.chars) },
            { label: t('stats.table.col.thinking'), value: fmtCompact(p.thinking) },
            { label: t('stats.table.col.tools'), value: fmtInt(p.tools) },
            { label: t('stats.table.col.files'), value: fmtInt(p.files) }
          ]
        }
      }
    })
  }

  function drawCharts () {
    if (!mounted || !rootEl || !lastView) return
    if (state.scope === 'global') {
      if (lastView.empty || !lastView.agg) return
      var trendHost = rootEl.querySelector('[data-chart="trend"]')
      if (trendHost) drawTrend(trendHost, lastView)
      var hourHost = rootEl.querySelector('[data-chart="hour"]')
      if (hourHost) drawHour(hourHost, lastView)
      var weekdayHost = rootEl.querySelector('[data-chart="weekday"]')
      if (weekdayHost) drawWeekday(weekdayHost, lastView)
    } else {
      var curveHost = rootEl.querySelector('[data-chart="curve"]')
      if (curveHost && lastView.points) drawCurve(curveHost, lastView)
    }
  }

  /* ------------------------------------------------------------------ *
   * export / copy summary
   * ------------------------------------------------------------------ */

  function sessionTitle (session) {
    return (session.title || '').trim() || t('stats.table.titleFallback')
  }

  function exportCurrent (kind) {
    var view = lastView
    if (!view || view.missing) { toast(t('stats.toast.nothing'), 'warn'); return }
    if (state.scope === 'global') {
      if (view.empty || !view.rows || !view.rows.length) { toast(t('stats.toast.nothing'), 'warn'); return }
      if (kind === 'json') exportGlobalJson(view)
      else exportGlobalCsv(view)
    } else {
      if (!view.points || !view.points.length) { toast(t('stats.toast.nothing'), 'warn'); return }
      if (kind === 'json') exportSessionJson(view)
      else exportSessionCsv(view)
    }
  }

  function exportGlobalCsv (view) {
    var rows = sortRows(view.rows.slice())
    var headers = ['ID', t('stats.table.col.title'), t('stats.table.col.date'), t('stats.table.col.messages'), t('stats.table.col.tokens'), t('stats.table.col.chars'), t('stats.table.col.tools'), t('stats.table.col.files')]
    var body = rows.map(function (row) {
      return [
        row.session.id,
        sessionTitle(row.session),
        fmtDate(row.updatedAt || row.createdAt),
        row.messages,
        row.tokens,
        row.chars,
        row.tools,
        row.files
      ]
    })
    downloadFile('dsdata-stats-global-' + stampName() + '.csv', toCsv(headers, body), 'text/csv;charset=utf-8')
  }

  function exportGlobalJson (view) {
    var rows = sortRows(view.rows.slice())
    var payload = {
      generatedAt: new Date().toISOString(),
      scope: 'global',
      range: { start: new Date(view.range.start).toISOString(), end: new Date(view.range.end).toISOString(), mode: state.range },
      filters: { metric: state.metric, granularity: state.granularity, percentMode: state.percentMode, topN: state.topN, chartStyle: state.chartStyle },
      totals: assign({}, view.agg.totals, { activeDays: view.activeDays, sessionsInData: view.sessions.length }),
      trend: view.buckets.map(function (b) {
        return { label: b.label, title: b.title, start: b.startTs, end: b.endTs, messages: b.messages, tokens: b.tokens, chars: b.chars, sessions: b.sessionSet.size }
      }),
      hourly: view.agg.hour,
      weekday: view.agg.weekday,
      roles: view.agg.roles,
      tools: view.agg.tools,
      topQueries: topEntries(view.agg.queryCounts, 50),
      attachments: fileTypesArray(view.agg.fileTypes),
      sessions: rows.map(function (row) {
        return {
          id: row.session.id,
          title: sessionTitle(row.session),
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
          updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
          messages: row.messages,
          tokens: row.tokens,
          chars: row.chars,
          thinkingChars: row.thinkingChars,
          tools: row.tools,
          files: row.files
        }
      })
    }
    downloadFile('dsdata-stats-global-' + stampName() + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
  }

  function fileTypesArray (fileTypes) {
    var out = []
    if (fileTypes && fileTypes.forEach) fileTypes.forEach(function (bucket) { out.push({ ext: bucket.ext, count: bucket.count, bytes: bucket.bytes, images: bucket.images }) })
    out.sort(function (a, b) { return b.count - a.count })
    return out
  }

  function exportSessionCsv (view) {
    var headers = [t('stats.table.col.index'), t('stats.table.col.role'), t('stats.table.col.time'), t('stats.table.col.tokens'), t('stats.table.col.chars'), t('stats.table.col.thinking'), t('stats.table.col.tools'), t('stats.table.col.files')]
    var body = view.points.map(function (p) {
      return [p.index, p.role === 'user' ? t('stats.role.user') : t('stats.role.assistant'), p.t ? fmtDateTime(p.t) : '', p.tokens, p.chars, p.thinking, p.tools, p.files]
    })
    downloadFile('dsdata-stats-' + slugId(view.session.id) + '-' + stampName() + '.csv', toCsv(headers, body), 'text/csv;charset=utf-8')
  }

  function exportSessionJson (view) {
    var payload = {
      generatedAt: new Date().toISOString(),
      scope: 'session',
      session: {
        id: view.session.id,
        title: sessionTitle(view.session),
        createdAt: view.createdAt ? new Date(view.createdAt).toISOString() : null,
        updatedAt: view.updatedAt ? new Date(view.updatedAt).toISOString() : null,
        branchCount: view.branchCount
      },
      totals: view.totals,
      roles: view.roles,
      tools: view.tools,
      fragments: view.fragments,
      attachments: fileTypesArray(view.fileTypes),
      messages: view.points.map(function (p) {
        return { index: p.index, role: p.role, time: p.t ? new Date(p.t).toISOString() : null, tokens: p.tokens, chars: p.chars, thinking: p.thinking, tools: p.tools, files: p.files, status: p.status }
      })
    }
    downloadFile('dsdata-stats-' + slugId(view.session.id) + '-' + stampName() + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8')
  }

  function slugId (id) {
    return String(id == null ? 'session' : id).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'session'
  }

  function copySummary () {
    var view = lastView
    if (!view || view.missing) { toast(t('stats.toast.nothing'), 'warn'); return }
    var lines = []
    lines.push(t('stats.copy.heading'))
    if (state.scope === 'global') {
      if (view.empty || !view.range) { toast(t('stats.toast.nothing'), 'warn'); return }
      lines.push(t('stats.copy.scope', { scope: t('stats.scope.global') }))
      lines.push(t('stats.copy.range', { range: t('stats.range.span', { start: fmtDate(view.range.start), end: fmtDate(view.range.end) }) }))
      lines.push(t('stats.copy.totals', {
        sessions: fmtInt(view.agg.totals.sessions),
        messages: fmtInt(view.agg.totals.messages),
        tokens: fmtTokens(view.agg.totals.tokens),
        chars: fmtCompact(view.agg.totals.chars),
        days: fmtInt(view.activeDays)
      }))
      if (view.topRows && view.topRows.length) {
        lines.push(t('stats.copy.top', { n: view.topRows.length }))
        for (var i = 0; i < view.topRows.length; i++) {
          var row = view.topRows[i]
          lines.push(t('stats.copy.topRow', { title: sessionTitle(row.session), value: fmtNumberByMetric(state.metric, metricOfRow(row, state.metric)) }))
        }
      }
    } else {
      lines.push(t('stats.copy.scope', { scope: t('stats.scope.session') }))
      lines.push(sessionTitle(view.session))
      lines.push(t('stats.copy.totals', {
        sessions: 1,
        messages: fmtInt(view.totals.messages),
        tokens: fmtTokens(view.totals.tokens),
        chars: fmtCompact(view.totals.chars),
        days: fmtInt(view.activeDays)
      }))
      if (view.createdAt) lines.push(t('stats.copy.range', { range: t('stats.range.span', { start: fmtDate(view.createdAt), end: fmtDate(view.updatedAt || view.createdAt) }) }))
    }
    copyText(lines.join('\n'), 'stats.toast.copied')
  }

  /* ------------------------------------------------------------------ *
   * public API
   * ------------------------------------------------------------------ */

  DS.stats = {
    mount: mount,
    render: render,
    refresh: refresh,
    destroy: destroy,
    version: '1.0.0'
  }

})()
