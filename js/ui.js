/* =========================================================
   界面层：状态提示 / 新手引导 / 节点详情 / 弹窗单例 / 气泡提示
   - 弹窗全局单例，任何时刻最多一个，杜绝堆叠卡死
   - 关闭统一走 closeModal，解绑键盘事件并恢复焦点
   - 所有动态文本使用 textContent 写入，避免 HTML 注入
   - 公式字段隔离：只把字符串交给 KaTeX，绝不拼进 HTML
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var GS = CONFIG.GALAXY_STORAGE; // 阶段二：星系档案存储配置
  var U = KS.Utils;
  var E = KS.Errors;

  var refs = {
    modalRoot: null,
    toastStack: null,
    tooltip: null,
    packId: null,
    packCount: null,
    stageMeta: null,
    statFps: null,
    statNodes: null,
    statMode: null,
    statErrors: null,
    statusFlag: null,
    statusText: null,
    debugPanel: null,
    debugVersion: null,
    debugRenderer: null,
    debugDistance: null,
    debugStorage: null,
    testOutput: null,
    sceneFallback: null,
    sceneFallbackMsg: null,
    fatalOverlay: null,
    fatalTitle: null,
    fatalMessage: null,
    fatalDetail: null,

    /* 阶段二：星系档案馆 / 进度看板 */
    galaxySelect: null,
    galaxyStorageHint: null,
    galaxyCorruptBadge: null,
    galaxyKvName: null,
    galaxyKvCount: null,
    galaxyKvQuiz: null, // 阶段2：档案卡「题库绑定状态」行（与测验入口同源）
    demoPackName: null,
    demoPackCount: null,
    demoPackSource: null,
    progressGalaxyName: null,
    ringFill: null,
    ringPercent: null,
    statTotal: null,
    statMaster: null,
    statConsolidate: null,
    statNotMaster: null,
    groupChips: null,

    /* 阶段三：常驻手动编辑面板 */
    editCountHint: null,
    inputNodeName: null,
    inputNodeTag: null,
    inputNodeWeight: null,
    inputNodeStatus: null,
    inputNodeContent: null,
    contentCounter: null,
    btnNodeAdd: null,

    /* 阶段四：智能萃取 · 独立预览缓冲区 */
    inputExtractText: null,
    extractCounter: null,
    extractRisk: null,
    btnExtractGenerate: null,
    extractStateChip: null,
    extractPreview: null,

    /* 阶段五：主题彩蛋 / 备份提示 */
    brandMark: null,
    backupHint: null,

    /* 阶段六：自测闯关（彩蛋占位模块） */
    btnQuiz: null,

    /* 阶段五：复习体验补强（搜索 / 复习顺序 / 章节掌握度） */
    searchInput: null,
    searchCount: null,
    btnReviewOrder: null,
    chapterProgress: null,
    progressSuggest: null, // 第1阶段：掌握建议清单（状态与作答建议不一致的节点）

    /* 阶段九 IA：分组页签 / 空态 / 更多折叠 / 抽屉 */
    progressEmpty: null,
    btnLoadDemoEmpty: null,
    searchEmpty: null,
    searchClear: null,
    moreToggle: null,
    panelToggle: null,
    panelLeft: null,

    /* 学习闭环：章节筛选条 / 动作按钮 */
    chapterFilterBar: null,
    chapterFilterText: null,
    btnChapterClear: null,
    btnChapterPractice: null
  };

  // 弹窗全局单例 + 气泡提示状态（阶段一已有）
  var modalState = { shell: null, esc: null, trap: null, onClose: null, lastFocus: null };
  var tooltipTarget = null;
  // 阶段三：路径高亮浮层控制条（停止 / 重置视角），单例，停止或重载时移除
  var pathControlEl = null;

  /* 阶段二：档案馆运行状态（会话级，切换星系即重置，绝不持久化） */
  var archive = {
    busy: false,                      // 操作互斥锁：防狂点造成数据错乱
    hiddenTags: Object.create(null),  // 视觉隐藏的分组标签集合（不影响统计）
    backupReminderTimer: null,
    lastPromptAt: 0
  };

  /* 阶段五：知识点搜索的会话级状态（仅视觉筛选，绝不持久化、不触碰统计基数） */
  var searchState = { query: '' };

  /* 学习闭环：章节筛选状态（会话级，仅视觉，不触碰统计基数） */
  var chapterFilter = null;

  function $(id) {
    return document.getElementById(id);
  }

  /* ------------------------- 初始化 ------------------------- */

  function init() {
    refs.modalRoot = $('modal-root');
    refs.toastStack = $('toast-stack');
    refs.tooltip = $('tooltip');
    refs.packId = $('pack-id');
    refs.packCount = $('pack-count');
    refs.stageMeta = $('stage-meta');
    refs.statFps = $('stat-fps');
    refs.statNodes = $('stat-nodes');
    refs.statMode = $('stat-mode');
    refs.statErrors = $('stat-errors');
    refs.statusFlag = $('status-flag');
    refs.statusText = $('status-text');
    refs.debugPanel = $('debug-panel');
    refs.debugVersion = $('debug-version');
    refs.debugRenderer = $('debug-renderer');
    refs.debugDistance = $('debug-distance');
    refs.debugStorage = $('debug-storage');
    refs.testOutput = $('test-output');
    refs.sceneFallback = $('scene-fallback');
    refs.sceneFallbackMsg = $('scene-fallback-msg');
    refs.fatalOverlay = $('fatal-overlay');
    refs.fatalTitle = $('fatal-title');
    refs.fatalMessage = $('fatal-message');
    refs.fatalDetail = $('fatal-detail');

    // 阶段二：档案馆 / 进度看板元素缓存（元素缺失时各刷新函数自行降级）
    refs.galaxySelect = $('galaxy-select');
    refs.galaxyStorageHint = $('galaxy-storage-hint');
    refs.galaxyCorruptBadge = $('galaxy-corrupt-badge');
    refs.galaxyKvName = $('galaxy-kv-name');
    refs.galaxyKvCount = $('galaxy-kv-count');
    refs.galaxyKvQuiz = $('galaxy-kv-quiz');
    refs.demoPackName = $('demo-pack-name');
    refs.demoPackCount = $('demo-pack-count');
    refs.demoPackSource = $('demo-pack-source');
    refs.progressGalaxyName = $('progress-galaxy-name');
    refs.ringFill = $('ring-fill');
    refs.ringPercent = $('ring-percent');
    refs.statTotal = $('stat-total');
    refs.statMaster = $('stat-master');
    refs.statConsolidate = $('stat-consolidate');
    refs.statNotMaster = $('stat-notmaster');
    refs.groupChips = $('group-chips');

    // 阶段三：常驻编辑面板元素缓存（缺失时各函数自行降级）
    refs.editCountHint = $('edit-count-hint');
    refs.inputNodeName = $('input-node-name');
    refs.inputNodeTag = $('input-node-tag');
    refs.inputNodeWeight = $('input-node-weight');
    refs.inputNodeStatus = $('input-node-status');
    refs.inputNodeContent = $('input-node-content');
    refs.contentCounter = $('content-counter');
    refs.btnNodeAdd = $('btn-node-add');

    // 阶段四：智能萃取元素缓存（缺失时各函数自行降级）
    refs.inputExtractText = $('input-extract-text');
    refs.extractCounter = $('extract-counter');
    refs.extractRisk = $('extract-risk');
    refs.btnExtractGenerate = $('btn-extract-generate');
    refs.extractStateChip = $('extract-state-chip');
    refs.extractPreview = $('extract-preview');

    // 阶段五：主题彩蛋（品牌图标）与备份提示元素缓存
    refs.brandMark = document.querySelector('.brand-mark');
    refs.backupHint = $('galaxy-backup-hint');

    // 阶段六：自测闯关入口元素缓存（缺失时 openQuiz 自行降级）
    refs.btnQuiz = $('btn-quiz');
    // 阶段1：题库显式绑定 / 跨题库记录清理入口（元素缺失时整块逻辑静默降级）
    refs.quizBindSelect = $('quiz-bind-select');
    refs.btnQuizBind = $('btn-quiz-bind');
    refs.quizBindHint = $('quiz-bind-hint');
    refs.btnQuizCleanStats = $('btn-quiz-clean-stats');
    refs.quizStatsHint = $('quiz-stats-hint');

    // 阶段五：复习体验补强元素缓存（缺失时各函数自行降级）
    refs.searchInput = $('input-search');
    refs.searchCount = $('search-count');
    refs.btnReviewOrder = $('btn-review-order');
    refs.chapterProgress = $('chapter-progress');
    refs.progressSuggest = $('progress-suggest'); // 第1阶段：掌握建议清单容器

    // 阶段九 IA：分组页签 / 空态 / 更多折叠 / 抽屉元素缓存（缺失时各函数自行降级）
    refs.progressEmpty = $('progress-empty');
    refs.btnLoadDemoEmpty = $('btn-load-demo-empty');
    refs.searchEmpty = $('search-empty');
    refs.searchClear = $('btn-search-clear');
    refs.moreToggle = $('btn-more-toggle');
    refs.panelToggle = $('btn-panel-toggle');
    refs.panelLeft = $('panel-left');

    // 学习闭环：章节筛选条 / 动作按钮
    refs.chapterFilterBar = $('chapter-filter-bar');
    refs.chapterFilterText = $('chapter-filter-text');
    refs.btnChapterClear = $('btn-chapter-clear');
    refs.btnChapterPractice = $('btn-chapter-practice');

    var versionHolder = $('panel-version');
    if (versionHolder) versionHolder.textContent = CONFIG.VERSION;
    if (refs.debugVersion) refs.debugVersion.textContent = CONFIG.VERSION;
    // 左上角品牌徽章版本（阶段九收口：确保显示 0.9.0-stage9-visual，随 CONFIG 生效）
    var brandStage = $('brand-stage');
    if (brandStage) brandStage.textContent = CONFIG.VERSION;

    // 阶段2：演示包区块全部文案 / 数值 / 包名从预置包数据派生，禁止写死科目名
    renderDemoPackMeta();

    bindStaticEvents();
    initQuizBinding(); // 阶段1：测验入口旁的题库绑定 / 跨题库记录清理
    initEditPanel(); // 阶段三：绑定常驻编辑面板事件
    initExtractPanel(); // 阶段四：绑定智能萃取面板事件
    initSearchPanel(); // 阶段五：绑定知识点搜索（视觉筛选）
    initReviewOrderPanel(); // 阶段五：绑定「生成复习顺序」
    initArchive();
    initPanelTabs(); // 阶段九 IA：左栏分组页签切换 / 更多折叠 / 抽屉 / 空态入口
    initChapterFilterBar(); // 学习闭环：章节筛选条按钮
    updateStorageInfo();
  }

  /**
   * 阶段2：演示知识包元信息渲染。
   * 包名 / 节点数 / 依赖数 / 按钮文案全部从预置包数据派生，禁止在 HTML 里写死科目名。
   */
  function renderDemoPackMeta() {
    var pack = null;
    try {
      pack = KS.Packs && typeof KS.Packs.get === 'function' ? KS.Packs.get(CONFIG.DEMO.PACK_ID) : null;
    } catch (err) { pack = null; }
    if (!pack) return;

    var nodeCount = Array.isArray(pack.nodes) ? pack.nodes.length : 0;
    var linkCount = Array.isArray(pack.links) ? pack.links.length : 0;
    var packName = pack.name || '演示包';

    if (refs.demoPackName) refs.demoPackName.textContent = packName;
    if (refs.demoPackCount) refs.demoPackCount.textContent = nodeCount + ' 个知识点、' + linkCount + ' 条依赖';
    if (refs.demoPackSource) refs.demoPackSource.textContent = '内置演示 · ' + packName + ' · 只读';

    // 按钮文案带出真实包名（数据派生），不写字面科目名
    var loadBtn = $('btn-load-demo');
    if (loadBtn) {
      loadBtn.textContent = '载入演示星系（' + packName + '）';
      loadBtn.setAttribute('data-tip',
        '把内置演示包「' + packName + '」载入为独立星系档案（全套 ID 重新生成），用于演示与答辩展示。');
    }
    var mergeBtn = $('btn-merge-demo');
    if (mergeBtn) {
      mergeBtn.setAttribute('data-tip',
        '把内置演示包「' + packName + '」合并进当前星系（只补不覆盖；按 id 与名称归一化双重去重，合并前弹确认预览，合并后有效期内可撤销）。');
    }
    if (refs.btnLoadDemoEmpty) {
      refs.btnLoadDemoEmpty.setAttribute('data-tip',
        '载入内置演示星系「' + packName + '」，开始演示与答辩。');
    }
  }

  /**
   * 阶段2：当前星系状态快照（唯一取数源）。
   * 档案卡「当前星系」行与画布右上 stage-meta 必须共用本函数，避免两处口径不一致。
   */
  function getGalaxyStatusSnapshot() {
    var galaxy = null;
    try { galaxy = KS.Store.getActiveGalaxy(); } catch (err) { galaxy = null; }
    if (!galaxy) {
      return { hasGalaxy: false, name: '—', stageText: '星系档案 · 暂无激活星系' };
    }
    return {
      hasGalaxy: true,
      name: galaxy.galaxyName,
      stageText: '星系档案 · ' + galaxy.galaxyName
    };
  }

  /** 阶段2：把 stage-meta 同步为当前星系语义（与档案卡同源） */
  function applyStageMetaFromActive() {
    if (!refs.stageMeta) return;
    refs.stageMeta.textContent = getGalaxyStatusSnapshot().stageText;
  }

  function updateStorageInfo() {
    if (!refs.debugStorage) return;
    try {
      var status = KS.Storage.status();
      refs.debugStorage.textContent = status.persistent ? 'localStorage' : '内存降级';
    } catch (err) {
      refs.debugStorage.textContent = '不可用';
    }
  }

  /* =========================================================
     阶段五 · 主题彩蛋：点击品牌图标循环切换 UI 配色
     - 仅切换界面外壳（CSS 变量 data-theme），不影响三维数据着色
     - 会话级状态（不持久化），避免触碰 storage 白名单契约
     ========================================================= */
  var THEMES = Array.isArray(CONFIG.THEMES) && CONFIG.THEMES.length > 0
    ? CONFIG.THEMES
    : [{ id: 'indigo', label: '靛蓝' }];
  var themeIndex = 0;

  function applyTheme(id) {
    try {
      document.body.setAttribute('data-theme', id || CONFIG.DEFAULT_THEME || 'indigo');
    } catch (err) {
      E.report('theme-apply', err);
    }
  }

  function cycleTheme() {
    themeIndex = (themeIndex + 1) % THEMES.length;
    var t = THEMES[themeIndex];
    applyTheme(t.id);
    toast('info', '已切换主题配色：' + t.label + '（再次点击品牌图标切换）', { duration: 2600 });
  }

  function bindStaticEvents() {
    // 阶段五：主题彩蛋 —— 点击品牌图标循环切换
    if (refs.brandMark) {
      refs.brandMark.addEventListener('click', function () {
        try { cycleTheme(); } catch (err) { E.report('theme-cycle', err); }
      });
    }

    // 阶段六：自测闯关入口（纯本地作答，不落库）
    if (refs.btnQuiz) {
      refs.btnQuiz.addEventListener('click', function () {
        try { openQuiz(); } catch (err) { E.report('quiz-open', err); }
      });
    }

    // 气泡提示：事件委托，动态元素也能生效
    document.addEventListener('mouseover', function (event) {
      var el = event.target && event.target.closest ? event.target.closest('[data-tip]') : null;
      if (el) showTooltip(el);
    });
    document.addEventListener('mouseout', function (event) {
      var el = event.target && event.target.closest ? event.target.closest('[data-tip]') : null;
      if (el && el === tooltipTarget && !el.contains(event.relatedTarget)) hideTooltip();
    });
    document.addEventListener('focusin', function (event) {
      var el = event.target && event.target.closest ? event.target.closest('[data-tip]') : null;
      if (el) showTooltip(el);
    });
    document.addEventListener('focusout', function () {
      hideTooltip();
    });
    document.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('blur', hideTooltip);

    var reloadBtn = $('btn-fatal-reload');
    if (reloadBtn) {
      reloadBtn.addEventListener('click', function () {
        try { window.location.reload(); } catch (err) { /* ignore */ }
      });
    }
  }

  /* ------------------------- 右下角提示 ------------------------- */

  function removeToast(el) {
    if (!el) return;
    try {
      if (el._timer) clearTimeout(el._timer);
      el.remove();
    } catch (err) { /* ignore */ }
  }

  /**
   * 右下角提示（最多同时 4 条，超出时淘汰最早一条）。
   * @param {'info'|'success'|'warn'|'error'} type
   * @param {string} message
   * @param {{duration?: number, sticky?: boolean}} [options]
   */
  function toast(type, message, options) {
    if (!refs.toastStack) return;

    var kind = type || 'info';
    var text = String(message == null ? '' : message);
    var now = Date.now();
    var key = kind + '|' + text;

    // 2.5 秒内相同内容去重，避免错误风暴刷屏
    var children = refs.toastStack.children;
    for (var i = 0; i < children.length; i++) {
      if (children[i].dataset.key === key && now - Number(children[i].dataset.ts) < 2500) return;
    }

    var el = document.createElement('div');
    el.className = 'toast toast--' + kind;
    el.dataset.key = key;
    el.dataset.ts = String(now);

    var body = document.createElement('div');
    body.className = 'toast-body';
    body.textContent = text;

    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast-close';
    close.setAttribute('aria-label', '关闭提示');
    close.textContent = '×';
    close.addEventListener('click', function () { removeToast(el); });

    el.appendChild(body);
    el.appendChild(close);

    while (refs.toastStack.children.length >= LIMITS.MAX_TOASTS) {
      removeToast(refs.toastStack.firstElementChild);
    }
    refs.toastStack.appendChild(el);

    var duration = options && options.sticky ? 0
      : (options && options.duration) || (kind === 'error' ? 7000 : 4200);
    if (duration > 0) {
      el._timer = setTimeout(function () { removeToast(el); }, duration);
    }
  }

  function notifyError(scope) {
    toast('error', '运行异常已记录（' + scope + '），可打开调试面板查看详情。');
  }

  /* ------------------------- 状态栏 ------------------------- */

  function setStatus(patch) {
    if (!patch) return;
    if (patch.fps !== undefined && refs.statFps) refs.statFps.textContent = String(patch.fps);
    if (patch.nodes !== undefined && refs.statNodes) refs.statNodes.textContent = String(patch.nodes);
    if (patch.mode !== undefined && refs.statMode) refs.statMode.textContent = String(patch.mode);
    if (patch.errors !== undefined && refs.statErrors) refs.statErrors.textContent = String(patch.errors);
    if (patch.healthy !== undefined && refs.statusFlag) {
      refs.statusFlag.classList.toggle('is-bad', patch.healthy !== true);
      if (refs.statusText) refs.statusText.textContent = patch.healthy === true ? '运行正常' : '降级运行';
    }
  }

  function updateDebugInfo(stats) {
    if (!stats) return;
    if (refs.debugRenderer) {
      refs.debugRenderer.textContent = stats.calls + ' calls / ' + stats.triangles + ' tris';
    }
    if (refs.debugDistance) {
      refs.debugDistance.textContent = (Number(stats.distance) || 0).toFixed(1);
    }
  }

  function updatePackInfo(summary) {
    if (refs.packId) refs.packId.textContent = summary ? summary.id : '未加载';
    if (refs.packCount) {
      refs.packCount.textContent = summary ? (summary.nodeCount + ' / ' + summary.linkCount) : '—';
    }
    if (refs.statNodes) refs.statNodes.textContent = summary ? String(summary.nodeCount) : '0';
    if (refs.stageMeta) {
      // 星系档案上场景：与档案卡「当前星系」行统一走 getGalaxyStatusSnapshot（同一取数源）
      var isGalaxyScene = !!summary && typeof summary.id === 'string' && summary.id.indexOf('galaxy-') === 0;
      if (isGalaxyScene) {
        refs.stageMeta.textContent = getGalaxyStatusSnapshot().stageText;
      } else {
        refs.stageMeta.textContent = summary ? ('预置数据 · ' + summary.name) : '预置数据 · 无需上传文档';
      }
    }
  }

  function setPerfModeLabel(on) {
    var btn = $('btn-perf');
    if (!btn) return;
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.textContent = on ? '性能模式 · 开' : '性能模式';
  }

  /* ------------------------- 气泡提示 ------------------------- */

  function showTooltip(el) {
    if (!refs.tooltip || !el) return;
    var text = el.getAttribute('data-tip');
    if (!text) return;

    hideTooltip();
    tooltipTarget = el;
    refs.tooltip.textContent = text;
    refs.tooltip.hidden = false;
    refs.tooltip.style.left = '0px';
    refs.tooltip.style.top = '0px';

    var rect = el.getBoundingClientRect();
    var tipRect = refs.tooltip.getBoundingClientRect();
    var left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(10, Math.min(left, window.innerWidth - tipRect.width - 10));
    var top = rect.bottom + 10;
    if (top + tipRect.height > window.innerHeight - 10) {
      top = Math.max(10, rect.top - tipRect.height - 10);
    }
    refs.tooltip.style.left = left + 'px';
    refs.tooltip.style.top = top + 'px';
  }

  function hideTooltip() {
    tooltipTarget = null;
    if (refs.tooltip) refs.tooltip.hidden = true;
  }

  /* ------------------------- 弹窗单例 ------------------------- */

  /** 收集弹窗内可聚焦元素（过滤禁用、隐藏与 tabindex=-1） */
  function getFocusableElements(container) {
    var list = [];
    if (!container || typeof container.querySelectorAll !== 'function') return list;
    var nodes = container.querySelectorAll('a[href], button, input, textarea, select, [tabindex]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.disabled === true) continue;
      if (el.getAttribute('tabindex') === '-1') continue;
      if (el.type === 'hidden') continue;
      if (el.getClientRects().length === 0) continue; // 不可见元素不参与焦点圈禁
      list.push(el);
    }
    return list;
  }

  function openModal(options) {
    if (!refs.modalRoot) return;
    var opts = options || {};

    // 单例：若已有弹窗，先彻底销毁再创建，绝不叠加
    if (modalState.shell) closeModal(true);

    hideTooltip();

    var shell = document.createElement('div');
    shell.className = 'modal-backdrop';
    shell.dataset.modalShell = 'true';
    shell.innerHTML =
      '<div class="modal-card' + (opts.wide ? ' modal-card--wide' : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="modal-head">' +
          '<h2 class="modal-title" id="modal-title"></h2>' +
          '<button type="button" class="icon-btn" data-modal-close aria-label="关闭弹窗">×</button>' +
        '</div>' +
        '<div class="modal-body"></div>' +
        '<div class="modal-foot"></div>' +
      '</div>';

    var titleEl = shell.querySelector('.modal-title');
    if (titleEl) titleEl.textContent = opts.title || '';

    var body = shell.querySelector('.modal-body');
    if (body) {
      if (opts.bodyNode instanceof Node) body.appendChild(opts.bodyNode);
      else body.innerHTML = opts.bodyHtml || '';
    }

    var footer = shell.querySelector('.modal-foot');
    if (footer && opts.footerHtml) footer.innerHTML = opts.footerHtml;

    shell.addEventListener('click', function (event) {
      // 点击遮罩空白处关闭
      if (event.target === shell) {
        closeModal();
        return;
      }
      // 统一处理带 data-modal-close 的按钮
      var target = event.target && event.target.closest ? event.target.closest('[data-modal-close]') : null;
      if (target && shell.contains(target)) closeModal();
    });

    refs.modalRoot.appendChild(shell);
    document.body.classList.add('modal-open');

    modalState.shell = shell;
    modalState.onClose = typeof opts.onClose === 'function' ? opts.onClose : null;
    modalState.lastFocus = document.activeElement;

    modalState.esc = function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
      }
    };
    document.addEventListener('keydown', modalState.esc);

    // Tab 焦点圈禁：焦点将要离开弹窗时，回到第一个（Shift+Tab 则回到最后一个）可聚焦元素
    modalState.trap = function (event) {
      if (event.key !== 'Tab') return;
      var shellEl = modalState.shell;
      if (!shellEl) return;
      var focusables = getFocusableElements(shellEl);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      var active = document.activeElement;
      var inside = shellEl.contains(active);

      if (!inside) {
        event.preventDefault();
        try { (event.shiftKey ? last : first).focus(); } catch (err) { /* ignore */ }
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        try { last.focus(); } catch (err) { /* ignore */ }
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        try { first.focus(); } catch (err) { /* ignore */ }
      }
    };
    shell.addEventListener('keydown', modalState.trap);

    if (typeof opts.onMount === 'function') {
      try {
        opts.onMount({ shell: shell, body: body, footer: footer });
      } catch (err) {
        E.report('modal-mount', err);
      }
    }

    if (footer && !footer.innerHTML.trim() && footer.childNodes.length === 0) {
      footer.style.display = 'none';
    }

    var focusTarget = shell.querySelector('[autofocus]') || shell.querySelector('[data-modal-close]');
    if (focusTarget && typeof focusTarget.focus === 'function') {
      try { focusTarget.focus(); } catch (err) { /* ignore */ }
    }
  }

  function closeModal(silent) {
    var st = modalState;
    if (!st.shell) return;

    // 先取出回调快照：st 与 modalState 是同一引用，下方清空 modalState.onClose
    // 会同时清掉 st.onClose，若不先保存会导致 onClose 永远不触发（阶段三修复）
    var pendingClose = st.onClose;
    var pendingFocus = st.lastFocus;

    try {
      if (st.esc) document.removeEventListener('keydown', st.esc);
    } catch (err) { /* ignore */ }
    try {
      if (st.trap && st.shell) st.shell.removeEventListener('keydown', st.trap);
    } catch (err) { /* ignore */ }

    try { st.shell.remove(); } catch (err) { /* ignore */ }

    modalState.shell = null;
    modalState.esc = null;
    modalState.trap = null;
    modalState.onClose = null;
    modalState.lastFocus = null;
    document.body.classList.remove('modal-open');

    if (!silent && typeof pendingClose === 'function') {
      try { pendingClose(); } catch (err) { E.report('modal-close', err); }
    }

    if (pendingFocus && typeof pendingFocus.focus === 'function') {
      try { pendingFocus.focus(); } catch (err) { /* ignore */ }
    }
  }

  function isModalOpen() {
    return !!modalState.shell;
  }

  /* ------------------------- 新手引导 ------------------------- */

  function markGuideSeen() {
    try { KS.Storage.setSeenGuide(true); } catch (err) { E.report('guide-seen', err); }
  }

  function openGuide() {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="guide-lead">这是面向课程复习的三维知识星图原型。先熟悉六个核心操作，再开始探索内置示例包与手动编辑。</p>' +
      '<ol class="guide-steps">' +
        '<li><span class="guide-step-index">01</span><span><b>旋转视角</b>：按住鼠标左键拖动；触屏可单指拖动。旋转带阻尼，松手后不会持续漂移。</span></li>' +
        '<li><span class="guide-step-index">02</span><span><b>缩放视距</b>：滚轮或双指捏合。相机被限制在安全视距内，避免穿模或丢失目标。</span></li>' +
        '<li><span class="guide-step-index">03</span><span><b>查看 / 编辑节点</b>：单击星球弹出详情，再点「编辑此知识点」可改内容、掌握状态、依赖与公式。</span></li>' +
        '<li><span class="guide-step-index">04</span><span><b>手动增删</b>：左侧「手动编辑」面板可新增知识点（软上限 80 / 硬上限 150）；「智能萃取」仅生成初稿，确认后才合并落库。</span></li>' +
        '<li><span class="guide-step-index">05</span><span><b>备份与切换</b>：在「星系档案馆」切换、复制、导入导出与快照备份；删除星系需二次强确认。</span></li>' +
        '<li><span class="guide-step-index">06</span><span><b>展示优化</b>：顶栏「性能模式」一键弱化特效；左侧「自动旋转」便于答辩全景展示；点击品牌图标可切换配色主题。</span></li>' +
      '</ol>' +
      '<div class="guide-note">系统边界：自动萃取仅用于快速搭建初稿骨架，人工校正是必不可少的一环。本原型不提供完美文档识别或复杂数学语义自动解析；文件高级解析、大规模网络与移动端适配均为预留方向。星系档案仅保存在本机浏览器 LocalStorage，不上传任何数据。</div>';

    openModal({
      title: '新手引导 · 四步上手',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>稍后再看</button>' +
        '<button type="button" class="btn btn-primary" id="guide-start">开始探索</button>',
      onMount: function (context) {
        var start = context.shell.querySelector('#guide-start');
        if (start) {
          start.addEventListener('click', function () {
            markGuideSeen();
            closeModal();
            toast('info', '提示：可随时点击顶栏「新手引导」重新查看。', { duration: 3200 });
          });
        }
      },
      onClose: function () {
        markGuideSeen();
      }
    });
  }

  /* ------------------------- 节点详情 ------------------------- */

  function makeChip(text, variant) {
    var chip = document.createElement('span');
    chip.className = 'chip ' + (variant || 'chip-muted');
    chip.textContent = String(text == null ? '' : text);
    return chip;
  }

  /**
   * 阶段2：详情分区统一用原生 details/summary 折叠。
   * @param {string} title 分区标题
   * @param {number|null} count 条数（null 表示不显示条数，用于「概述」）
   * @param {boolean} open 是否默认展开
   * @returns {{details: HTMLElement, body: HTMLElement}}
   */
  function createDetailSection(title, count, open) {
    var details = document.createElement('details');
    details.className = 'detail-section';
    if (open) details.open = true;

    var summary = document.createElement('summary');
    summary.className = 'detail-section-title';
    summary.textContent = (typeof count === 'number') ? title + ' · ' + count : title;
    details.appendChild(summary);

    var body = document.createElement('div');
    body.className = 'detail-section-body';
    details.appendChild(body);

    return { details: details, body: body };
  }

  /** 字符串数组兜底清洗（存储层已白名单清洗，这里只做界面侧防御） */
  function collectTextList(raw, maxItems) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    for (var i = 0; i < raw.length && list.length < maxItems; i++) {
      if (typeof raw[i] !== 'string') continue;
      var text = raw[i].trim();
      if (text) list.push(text);
    }
    return list;
  }

  /** 典型例题兜底清洗：{ question, answer, steps[] } */
  function collectExamples(raw, maxItems) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    for (var i = 0; i < raw.length && list.length < maxItems; i++) {
      var item = raw[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      var question = typeof item.question === 'string' ? item.question.trim() : '';
      var answer = typeof item.answer === 'string' ? item.answer.trim() : '';
      var steps = collectTextList(item.steps, 8);
      if (!question && !answer && steps.length === 0) continue;
      list.push({ question: question, answer: answer, steps: steps });
    }
    return list;
  }

  /** 公式集合：优先 formulas 数组；老包仅有单个 formula 字符串时按一条兼容渲染 */
  function collectFormulas(node) {
    var list = [];
    if (Array.isArray(node.formulas)) {
      for (var i = 0; i < node.formulas.length && list.length < LIMITS.MAX_FORMULAS_PER_NODE; i++) {
        var item = node.formulas[i];
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        var latex = typeof item.latex === 'string'
          ? item.latex.trim().slice(0, LIMITS.MAX_FORMULA_LENGTH) : '';
        if (!latex) continue;
        var note = typeof item.note === 'string' ? item.note.trim() : '';
        list.push({ latex: latex, note: note });
      }
    }
    if (list.length === 0 && typeof node.formula === 'string' && node.formula.trim()) {
      list.push({ latex: node.formula.trim().slice(0, LIMITS.MAX_FORMULA_LENGTH), note: '' });
    }
    return list;
  }

  /** 单条公式渲染：KaTeX 失败自动降级纯文本；note 作为一句话用途说明 */
  function renderDetailFormula(host, latex, note) {
    var formulaBox = document.createElement('div');
    formulaBox.className = 'formula-box';

    // formula 字段隔离：只作为纯字符串传入 KaTeX，禁止任何 HTML 拼接
    var rendered = false;
    if (window.katex && typeof window.katex.render === 'function') {
      try {
        window.katex.render(latex, formulaBox, {
          throwOnError: false,
          displayMode: true,
          strict: 'ignore'
        });
        rendered = true;
      } catch (err) {
        E.report('katex-render', err);
      }
    }
    if (!rendered) formulaBox.textContent = latex;
    host.appendChild(formulaBox);

    if (note) {
      var noteEl = document.createElement('p');
      noteEl.className = 'formula-note';
      noteEl.textContent = note;
      host.appendChild(noteEl);
    }
  }

  /** 有序列表构造（所有文本 textContent 写入） */
  function makeNumberedList(texts) {
    var list = document.createElement('ol');
    list.className = 'detail-list';
    for (var i = 0; i < texts.length; i++) {
      var li = document.createElement('li');
      li.textContent = String(texts[i]);
      list.appendChild(li);
    }
    return list;
  }

  /** 单道典型例题：题干 + 答案 + 分步过程 */
  function makeExampleBlock(ex) {
    var block = document.createElement('div');
    block.className = 'detail-example';
    block.style.marginBottom = '12px';

    if (ex.question) {
      var q = document.createElement('p');
      q.className = 'detail-text';
      q.textContent = '题干：' + ex.question;
      block.appendChild(q);
    }
    if (ex.answer) {
      var a = document.createElement('p');
      a.className = 'detail-text';
      a.textContent = '答案：' + ex.answer;
      block.appendChild(a);
    }
    if (ex.steps.length > 0) {
      var label = document.createElement('p');
      label.className = 'detail-text';
      label.textContent = '分步过程：';
      block.appendChild(label);
      block.appendChild(makeNumberedList(ex.steps));
    }
    return block;
  }

  /* 阶段三：掌握状态 → 界面标签文案 / 配色（与三维光晕、进度图例保持一致） */
  var STATUS_LABEL = { not_master: '未掌握', consolidate: '待巩固', master: '已掌握' };
  var STATUS_CHIP = { not_master: 'chip-muted', consolidate: 'chip-warn', master: 'chip-ok' };
  /* 体验收尾：状态形状编码（● / ◐ / ○），与配色并存，投影偏色或色弱场景仍可分辨 */
  var STATUS_SYMBOL = { not_master: '○', consolidate: '◐', master: '●' };

  function makeStatusChip(status) {
    var key = STATUS_LABEL[status] ? status : 'not_master';
    return makeChip(STATUS_SYMBOL[key] + ' ' + STATUS_LABEL[key], STATUS_CHIP[key] || 'chip-muted');
  }

  function openDetail(node, meta) {
    if (!node || typeof node !== 'object') return;
    var info = meta || {};

    var wrap = document.createElement('div');
    wrap.className = 'detail';

    var tags = document.createElement('div');
    tags.className = 'detail-tags';
    tags.appendChild(makeChip(node.category || '未分类', 'chip-accent'));
    // 阶段七 B2：难度 chip 同时展示权重；weight 缺失时按难度折算，与星球尺寸口径一致
    var difficulty = U.clamp(node.difficulty, 1, 5, 1);
    var rawWeight = (typeof node.weight === 'number' && isFinite(node.weight))
      ? node.weight
      : (node.difficulty || 3) * 20;
    var weight = Math.round(U.clamp(rawWeight, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, LIMITS.MIN_WEIGHT));
    tags.appendChild(makeChip('难度 ' + difficulty + '/5 · 权重 ' + weight));
    // 阶段2：可选难度文字标签（基础 / 进阶 / 综合），缺失时不渲染
    var difficultyLabel = typeof node.difficultyLabel === 'string'
      ? node.difficultyLabel.trim().slice(0, 8) : '';
    if (difficultyLabel) tags.appendChild(makeChip('难度标签 ' + difficultyLabel, 'chip-muted'));
    // 阶段三：掌握状态标签（三种状态明显区分配色；保留引用供「采纳建议」后原位替换）
    var statusChipEl = makeStatusChip(node.status);
    tags.appendChild(statusChipEl);
    var related = Array.isArray(info.related) ? info.related.slice(0, 8) : [];
    tags.appendChild(makeChip('关联 ' + related.length + ' 个节点'));
    wrap.appendChild(tags);

    /* ---------- 0) 掌握度建议（第1阶段：只建议不自动改；点击「采纳建议」才写入状态） ----------
       撤销方案（二选一之「单步回退」）：本弹窗内记录采纳前状态，提供一次「撤销本次采纳」，
       不走快照机制——快照是整档案级备份，单状态翻转用它太重且会污染备份清单。 */
    var detailSuggestion = null;
    try {
      detailSuggestion = typeof KS.Store.suggestQuizStatus === 'function'
        ? KS.Store.suggestQuizStatus(node.id) : null;
    } catch (err) { detailSuggestion = null; }

    var galaxyNode = null;
    try {
      var gActive = KS.Store.getActiveGalaxy();
      if (gActive && Array.isArray(gActive.knowledgeList)) {
        for (var gn = 0; gn < gActive.knowledgeList.length; gn++) {
          if (gActive.knowledgeList[gn].id === node.id) { galaxyNode = gActive.knowledgeList[gn]; break; }
        }
      }
    } catch (err2) { galaxyNode = null; }

    if (detailSuggestion && detailSuggestion !== node.status && galaxyNode) {
      var suggestRow = document.createElement('div');
      suggestRow.className = 'boundary-note boundary-note--flat';
      var suggestText = document.createElement('span');
      suggestText.id = 'detail-suggest-text';
      suggestText.textContent = '作答记录建议：' + STATUS_LABEL[detailSuggestion] + ' ⓘ' +
        '（仅供参考，不会自动修改你手动维护的复习节奏）';
      var adoptBtn = document.createElement('button');
      adoptBtn.type = 'button';
      adoptBtn.id = 'btn-adopt-suggest';
      adoptBtn.className = 'btn btn-outline btn-sm';
      adoptBtn.textContent = '采纳建议';

      suggestRow.appendChild(suggestText);
      suggestRow.appendChild(adoptBtn);
      wrap.appendChild(suggestRow);

      var applied = false;       // 单步回退：只允许「采纳 → 撤销」一次，撤销后按钮恢复原状
      var prevStatus = null;     // 采纳前状态锚点（galaxyNode.status 在采纳后会被改写，不能回读）
      adoptBtn.addEventListener('click', function () {
        if (applied) {
          // 撤销本次采纳：写回采纳前状态
          var undoRes = KS.Store.updateKnowledge(KS.Store.getActiveGalaxyId(), node.id, { status: prevStatus });
          if (!undoRes.ok) {
            toast('error', '撤销采纳失败：' + undoRes.reason);
            return;
          }
          node.status = prevStatus;
          galaxyNode.status = prevStatus;
          applied = false;
          prevStatus = null;
          var undoneChip = makeStatusChip(node.status);
          statusChipEl.parentNode.replaceChild(undoneChip, statusChipEl);
          statusChipEl = undoneChip;
          suggestText.textContent = '作答记录建议：' + STATUS_LABEL[detailSuggestion] + ' ⓘ' +
            '（仅供参考，不会自动修改你手动维护的复习节奏）';
          adoptBtn.textContent = '采纳建议';
          try { refreshArchiveUI(); } catch (errU) { E.report('adopt-undo-refresh', errU); }
          toast('info', '已撤销采纳，「' + (node.name || node.id) + '」状态已还原。');
          return;
        }

        var adoptRes = KS.Store.updateKnowledge(KS.Store.getActiveGalaxyId(), node.id, { status: detailSuggestion });
        if (!adoptRes.ok) {
          toast('error', '采纳建议失败：' + adoptRes.reason);
          return;
        }
        prevStatus = galaxyNode.status;      // 采纳前状态锚点（供单步撤销）
        node.status = detailSuggestion;      // 同步场景副本 / 传入节点，详情展示即时一致
        galaxyNode.status = detailSuggestion;
        applied = true;
        var newChip = makeStatusChip(node.status);
        statusChipEl.parentNode.replaceChild(newChip, statusChipEl);
        statusChipEl = newChip;
        suggestText.textContent = '已采纳：' + STATUS_LABEL[detailSuggestion] + '（可点击右侧按钮撤销本次修改）';
        adoptBtn.textContent = '撤销本次采纳';
        try { refreshArchiveUI(); } catch (errA) { E.report('adopt-refresh', errA); }
        toast('success', '已将「' + (node.name || node.id) + '」标记为「' + STATUS_LABEL[detailSuggestion] + '」。');
      });
    }

    /* ---------- 1) 概述（默认展开）：概述正文 + 关键要点 ---------- */
    var overview = createDetailSection('概述', null, true);
    var summary = document.createElement('p');
    summary.className = 'detail-text';
    summary.textContent = String(node.summary || '（暂无概述）');
    overview.body.appendChild(summary);

    var keyPoints = collectTextList(node.keyPoints, LIMITS.MAX_KEY_POINTS);
    if (keyPoints.length > 0) {
      var kpLabel = document.createElement('p');
      kpLabel.className = 'detail-text';
      kpLabel.textContent = '关键要点';
      overview.body.appendChild(kpLabel);
      overview.body.appendChild(makeNumberedList(keyPoints));
    }
    wrap.appendChild(overview.details);

    /* ---------- 2) 核心公式（默认展开；逐条 KaTeX 渲染，失败降级纯文本） ---------- */
    var formulas = collectFormulas(node);
    if (formulas.length > 0) {
      var formulaSection = createDetailSection('核心公式', formulas.length, true);
      for (var fi = 0; fi < formulas.length; fi++) {
        renderDetailFormula(formulaSection.body, formulas[fi].latex, formulas[fi].note);
      }
      // 阶段七 B1：补充公式能力边界说明（公式不参与关联计算）
      var formulaNote = document.createElement('p');
      formulaNote.className = 'formula-note';
      formulaNote.textContent = '公式仅作展示，不参与关联计算';
      formulaSection.body.appendChild(formulaNote);
      wrap.appendChild(formulaSection.details);
    }

    /* ---------- 3) 推导要点（默认折叠） ---------- */
    var derivation = collectTextList(node.derivation, 6);
    if (derivation.length > 0) {
      var derivationSection = createDetailSection('推导要点', derivation.length, false);
      derivationSection.body.appendChild(makeNumberedList(derivation));
      wrap.appendChild(derivationSection.details);
    }

    /* ---------- 4) 典型例题（默认折叠；题干 + 答案 + 分步过程） ---------- */
    var examples = collectExamples(node.examples, LIMITS.MAX_EXAMPLES_PER_NODE);
    if (examples.length > 0) {
      var exampleSection = createDetailSection('典型例题', examples.length, false);
      for (var ei = 0; ei < examples.length; ei++) {
        exampleSection.body.appendChild(makeExampleBlock(examples[ei]));
      }
      wrap.appendChild(exampleSection.details);
    }

    /* ---------- 5) 易错点（默认折叠） ---------- */
    var pitfalls = collectTextList(node.pitfalls, LIMITS.MAX_PITFALLS_PER_NODE);
    if (pitfalls.length > 0) {
      var pitfallSection = createDetailSection('易错点', pitfalls.length, false);
      pitfallSection.body.appendChild(makeNumberedList(pitfalls));
      wrap.appendChild(pitfallSection.details);
    }

    /* ---------- 6) 考点提示（默认折叠） ---------- */
    var examTips = collectTextList(node.examTips, 5);
    if (examTips.length > 0) {
      var tipSection = createDetailSection('考点提示', examTips.length, false);
      tipSection.body.appendChild(makeNumberedList(examTips));
      wrap.appendChild(tipSection.details);
    }

    /* ---------- 7) 关联节点（保持可点击，跳转逻辑不变） ---------- */
    if (related.length > 0) {
      var relatedSection = createDetailSection('关联节点', related.length, true);
      var relatedWrap = document.createElement('div');
      relatedWrap.className = 'detail-related';

      // 阶段七 B3：关联节点改为可点击按钮，点击后关闭当前详情并打开目标节点详情
      var openRelatedByName = function (name) {
        var entries = [];
        try { entries = KS.Loader.getEntries(); } catch (err) { entries = []; }
        var target = null;
        for (var k = 0; k < entries.length; k++) {
          if (entries[k] && entries[k].data && entries[k].data.name === name) {
            target = entries[k].data;
            break;
          }
        }
        if (!target) {
          toast('warn', '关联节点「' + name + '」不存在或已被删除。');
          return;
        }
        var targetRelated = [];
        try { targetRelated = KS.Loader.getRelated(target.id); } catch (err) { targetRelated = []; }
        // 先静默关闭当前弹窗，再打开目标详情，保证任意时刻只有一个详情弹窗
        closeModal(true);
        openDetail(target, { related: targetRelated, packName: info.packName });
      };

      for (var j = 0; j < related.length; j++) {
        (function (name) {
          var chipBtn = document.createElement('button');
          chipBtn.type = 'button';
          chipBtn.className = 'chip chip-muted chip-link';
          chipBtn.textContent = String(name);
          chipBtn.addEventListener('click', function () { openRelatedByName(name); });
          relatedWrap.appendChild(chipBtn);
        })(related[j]);
      }
      relatedSection.body.appendChild(relatedWrap);
      wrap.appendChild(relatedSection.details);
    }

    var note = document.createElement('div');
    note.className = 'boundary-note';
    note.textContent = '数据来源：' + (info.packName || '星系档案') +
      '。点击「编辑此知识点」可修改内容、状态、依赖与公式；自动萃取仅生成初稿骨架，必须经过人工校正。';
    wrap.appendChild(note);

    /* 学习闭环：底部动作区（练这一节 / 返回闯关），独立一行，不与「关联节点」争位 */
    var actionArea = document.createElement('div');
    actionArea.className = 'detail-actions';

    var practiceCount = 0;
    try {
      var resolvedForCount = quizResolveQuestions();
      if (resolvedForCount) {
        practiceCount = quizQuestionsForNode(resolvedForCount.questions, node.id, node.name).length;
      }
    } catch (err) { practiceCount = 0; }

    if (practiceCount > 0) {
      var practiceBtn = document.createElement('button');
      practiceBtn.type = 'button';
      practiceBtn.className = 'btn btn-primary btn-block';
      practiceBtn.textContent = '练这一节（' + practiceCount + ' 题）';
      practiceBtn.addEventListener('click', function () {
        try {
          openQuiz({ filter: { type: 'node', nodeId: node.id, nodeName: node.name } });
        } catch (err) {
          E.report('detail-practice-open', err);
          toast('error', '打开本节闯关异常，已记录。');
        }
      });
      actionArea.appendChild(practiceBtn);
    } else {
      var emptyBtn = document.createElement('button');
      emptyBtn.type = 'button';
      emptyBtn.className = 'btn btn-outline btn-block';
      emptyBtn.disabled = true;
      emptyBtn.textContent = '暂无本节题目';
      actionArea.appendChild(emptyBtn);
    }

    // 从闯关跳入时才显示「返回闯关」，普通浏览不出现
    if (info.fromQuiz === true) {
      var backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'btn btn-outline btn-block';
      backBtn.textContent = '返回闯关';
      backBtn.addEventListener('click', function () {
        try {
          openQuiz({ restore: true });
        } catch (err) {
          E.report('detail-quiz-back', err);
          toast('error', '返回闯关异常，已记录。');
        }
      });
      actionArea.appendChild(backBtn);
    }

    wrap.appendChild(actionArea);

    openModal({
      title: String(node.name || '知识节点'),
      bodyNode: wrap,
      // 阶段七 B4：三个按钮保持原顺序，「回溯前置依赖」下方补充辅助说明
      footerHtml:
        '<div class="detail-foot-path">' +
          '<button type="button" class="btn btn-outline" id="btn-detail-path">回溯前置依赖</button>' +
          '<span class="detail-foot-hint">点亮该知识点的依赖链路</span>' +
        '</div>' +
        '<button type="button" class="btn btn-outline" data-modal-close>关闭</button>' +
        '<button type="button" class="btn btn-primary" id="btn-detail-edit">编辑此知识点</button>',
      onMount: function (context) {
        // 阶段三：详情 → 编辑弹窗（单例弹窗自动替换，不会叠加卡死）
        var editBtn = context.shell.querySelector('#btn-detail-edit');
        if (editBtn) {
          editBtn.addEventListener('click', function () {
            try { openEditModal(node.id); } catch (err) {
              E.report('detail-edit-open', err);
              toast('error', '打开编辑面板异常，已记录。');
            }
          });
        }
        // 阶段三 · 第 4 项：回溯前置依赖 → 路径查找 + 高亮跃迁动画
        var pathBtn = context.shell.querySelector('#btn-detail-path');
        if (pathBtn) {
          pathBtn.addEventListener('click', function () {
            try { runPathHighlight(node.id); } catch (err) {
              E.report('detail-path-open', err);
              toast('error', '路径回溯发生异常，已记录。');
            }
          });
        }
      }
    });
  }

  /* =========================================================
     阶段三 · 第 4 项：路径查找 + 高亮跃迁动画（UI 编排）
     - 详情弹窗「回溯前置依赖」→ 路径查找 → 环检测 → 高亮动画
     - 浮层控制条提供「停止高亮」与「重置视角」，防动画卡死
     ========================================================= */

  function showPathControl() {
    hidePathControl();
    var host = document.getElementById('stage');
    if (!host) return;

    var bar = document.createElement('div');
    bar.id = 'path-control';
    bar.style.cssText =
      'position:absolute; right:16px; bottom:16px; z-index:5; display:flex; gap:8px; align-items:center;' +
      'padding:8px 10px; border-radius:12px; background:rgba(7,11,21,0.82); border:1px solid rgba(129,140,248,0.3);' +
      'backdrop-filter:blur(8px);';

    var stop = document.createElement('button');
    stop.type = 'button';
    stop.className = 'btn btn-danger btn-sm';
    stop.textContent = '停止高亮';
    stop.addEventListener('click', function () {
      try { KS.Loader.stopPathHighlight(); } catch (err) { E.report('path-stop', err); }
      hidePathControl();
      toast('info', '已停止高亮并恢复原始画面。');
    });

    var reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'btn btn-outline btn-sm';
    reset.textContent = '重置视角';
    reset.addEventListener('click', function () {
      try { KS.Scene.resetView(); } catch (err) { E.report('path-reset', err); }
    });

    bar.appendChild(stop);
    bar.appendChild(reset);
    host.appendChild(bar);
    pathControlEl = bar;
  }

  function hidePathControl() {
    if (pathControlEl && pathControlEl.parentNode) {
      try { pathControlEl.parentNode.removeChild(pathControlEl); } catch (err) { /* ignore */ }
    }
    pathControlEl = null;
  }

  /**
   * 路径查找 + 高亮编排入口。
   * 无前置依赖 → 提示「暂无依赖关系」；有环 → 告警并标记；正常 → 依次点亮。
   */
  function runPathHighlight(nodeId) {
    try {
      var found = KS.Loader.findPrerequisitePaths(nodeId);
      if (!found || found.ok === false) {
        toast('error', '路径回溯失败，已记录异常。');
        return;
      }
      if (!found.hasPrereq) {
        // 兜底：没有前置依赖时反向点亮下游链路
        var down = KS.Loader.findDependentPaths(nodeId);
        if (down && down.ok !== false && down.hasDependent) {
          closeModal(); // 关闭详情弹窗，露出画布观看高亮动画
          var downSeq = KS.Loader.buildDependentSequence(nodeId);
          if (downSeq && downSeq.length > 1) {
            var downStarted = KS.Loader.startPathHighlight(downSeq, { mode: 'sequence' });
            if (!downStarted) {
              toast('warn', '高亮动画启动失败，可能没有可见节点。');
              return;
            }
            showPathControl();
            toast('info', '该知识点没有前置依赖，已点亮它的下游 ' + (downSeq.length - 1) + ' 个知识点');
            return;
          }
        }
        toast('warn', '该知识点暂无依赖关系，请手动补充关联。');
        return;
      }
      if (found.cycleHit) {
        // 环检测命中：标记环上节点为告警态，弹窗提示手动修正
        try {
          KS.Loader.startPathHighlight(found.cycleIds, { mode: 'warning' });
        } catch (err) { E.report('path-warn', err); }
        showPathControl();
        openModal({
          title: '发现循环依赖',
          bodyHtml:
            '<p class="modal-lead">该知识点的前置依赖链路中存在<strong>循环依赖</strong>，遍历已终止。</p>' +
            '<p class="modal-lead">已把相关知识点标记为红色告警态，请手动修正依赖方向后重试。</p>',
          footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>我知道了</button>'
        });
        return;
      }

      var seq = KS.Loader.buildPathSequence(nodeId);
      if (!seq || seq.length === 0) {
        toast('warn', '未能生成点亮序列，请检查依赖关系。');
        return;
      }
      closeModal(); // 关闭详情弹窗，露出画布观看高亮动画
      var started = KS.Loader.startPathHighlight(seq, { mode: 'sequence' });
      if (!started) {
        toast('warn', '高亮动画启动失败，可能没有可见节点。');
        return;
      }
      showPathControl();
      if (found.truncated) {
        // truncated 既可能来自深度上限，也可能来自结果条数封顶，统一按演示上限提示，避免误报深度
        toast('info', '已回溯 ' + found.paths.length + ' 条前置链路（演示上限），正在沿路径依次点亮。');
      } else {
        toast('info', '已回溯 ' + found.paths.length + ' 条前置依赖链路，正在沿路径依次点亮。');
      }
    } catch (err) {
      E.report('path-highlight', err);
      toast('error', '路径高亮发生异常，已记录。');
    }
  }

  /* =========================================================
     阶段二：星系档案馆（新建 / 切换 / 复制 / 删除 / 导入导出 / 快照 / 损坏隔离）
     - 全部操作走 Store 存储层，UI 不直接触碰 localStorage
     - 高频入口统一防抖 + busy 互斥锁，防狂点造成数据错乱
     - 切换星系：完整回收三维资源（loader.loadData 内部 clearGraph）、
       清空会话状态（隐藏标签 / 弹窗 / 悬停），再加载新数据
     ========================================================= */

  function getGalaxyEl(id) {
    return document.getElementById(id);
  }

  /** 档案馆操作互斥包装：busy 期间拒绝重入，防狂点。
   *  释放规则：fn 同步完成且未打开弹窗 → 立即释放；打开了弹窗 → 锁保持到弹窗关闭（onClose 调 done）。
   *  特例：弹窗被 silent 替换 / 关闭的场景（删除第二步、导入成功）必须显式释放，见各处 onClose。 */
  function lockWrap(scope, fn) {
    return function () {
      if (archive.busy) {
        toast('warn', '上一个档案操作还在处理，请稍候。');
        return;
      }
      archive.busy = true;
      try {
        fn(function () { archive.busy = false; });
      } catch (err) {
        E.report('archive-' + scope, err);
        toast('error', '档案操作失败，已记录异常，请打开调试面板查看。');
      } finally {
        if (!isModalOpen()) archive.busy = false; // 同步路径兜底释放，杜绝锁死
      }
    };
  }

  function initArchive() {
    var newBtn = $('btn-galaxy-new');
    var copyBtn = $('btn-galaxy-copy');
    var renameBtn = $('btn-galaxy-rename');
    var delBtn = $('btn-galaxy-delete');
    var importBtn = $('btn-galaxy-import');
    var exportBtn = $('btn-galaxy-export');
    var backupBtn = $('btn-galaxy-backup');
    var corruptBtn = $('btn-galaxy-corrupt');
    var seedBtn = $('btn-load-pack'); // 阶段一「加载预置包」按钮升级为「固化为星系档案」

    // 全部入口 250ms 防抖 + 互斥锁，杜绝狂点
    if (newBtn) newBtn.addEventListener('click', U.debounce(lockWrap('new', openCreateGalaxyModal), 250, { leading: true, trailing: false }));
    if (copyBtn) copyBtn.addEventListener('click', U.debounce(lockWrap('copy', openCopyGalaxyModal), 250, { leading: true, trailing: false }));
    if (renameBtn) renameBtn.addEventListener('click', U.debounce(lockWrap('rename', openRenameGalaxyModal), 250, { leading: true, trailing: false }));
    if (delBtn) delBtn.addEventListener('click', U.debounce(lockWrap('delete', openDeleteGalaxyModalStep1), 250, { leading: true, trailing: false }));
    if (importBtn) importBtn.addEventListener('click', U.debounce(lockWrap('import', openImportModal), 250, { leading: true, trailing: false }));
    if (exportBtn) exportBtn.addEventListener('click', U.debounce(lockWrap('export', exportActiveGalaxy), 250, { leading: true, trailing: false }));
    if (backupBtn) backupBtn.addEventListener('click', U.debounce(lockWrap('backup', openBackupManager), 250, { leading: true, trailing: false }));
    if (corruptBtn) corruptBtn.addEventListener('click', U.debounce(lockWrap('corrupt', openCorruptManager), 250, { leading: true, trailing: false }));
    if (seedBtn) {
      seedBtn.addEventListener('click', U.debounce(lockWrap('seed', function (done) {
        var result = KS.Store.importFromPack(CONFIG.PACK_ID);
        if (result.ok) {
          toast('success', '预置包已固化为星系档案「' + (KS.Store.getGalaxy(result.galaxyId) || {}).galaxyName + '」');
          if (result.warn) toast('warn', result.reason || '已超过软上限，建议拆分为多个科目星系。');
          refreshArchiveUI();
          loadGalaxyToScene(result.galaxyId);
        } else {
          toast('error', result.reason || '预置包固化失败');
        }
        if (typeof done === 'function') done();
      }), 250, { leading: true, trailing: false }));
    }

    // 「合并到当前星系」：先弹确认预览面板（新增 / 跳过 / 依赖 / 重叠率），用户点「确认合并」才执行
    var mergeDemoBtn = $('btn-merge-demo');
    if (mergeDemoBtn) {
      mergeDemoBtn.addEventListener('click', U.debounce(lockWrap('merge-pack', function (done) {
        var packId = (CONFIG.DEMO && CONFIG.DEMO.PACK_ID) || CONFIG.PACK_ID;
        var activeId = KS.Store.getActiveGalaxyId();
        if (!activeId) {
          toast('warn', '当前没有激活星系，请先在档案馆新建或导入星系。');
          if (typeof done === 'function') done();
          return;
        }
        var pv = KS.Store.previewMergeFromPack(packId);
        if (!pv.ok) {
          toast('error', pv.reason || '合并预览失败');
          if (typeof done === 'function') done();
          return;
        }
        openMergeConfirmModal(packId, pv, done);
      }), 250, { leading: true, trailing: false }));
    }

    // 「检查重复」：全部星系名称归一化分组，同名 ≥2 标出并支持批量删除（每组保留一个）
    var dupBtn = $('btn-galaxy-dupcheck');
    if (dupBtn) {
      dupBtn.addEventListener('click', U.debounce(lockWrap('dupcheck', openDupCheckModal), 250, { leading: true, trailing: false }));
    }

    // 下拉切换星系：同步动作，try/finally 释放互斥锁（不经过 lockWrap，避免弹窗状态干扰）
    if (refs.galaxySelect) {
      refs.galaxySelect.addEventListener('change', function () {
        if (archive.busy) {
          toast('warn', '正在处理上一个操作，请稍候再切换星系。');
          refreshArchiveSelect(); // 回显当前激活项
          return;
        }
        var target = refs.galaxySelect.value;
        if (!target) return;
        archive.busy = true;
        try {
          switchGalaxy(target);
        } catch (err) {
          E.report('archive-switch', err);
          toast('error', '切换星系发生异常，已记录。');
        } finally {
          archive.busy = false;
        }
      });
    }

    refreshArchiveUI();
    initMergeUndoBar(); // 页面加载：撤销窗口内仍有锚点则恢复顶部撤销条（刷新后撤销仍可用）
    startBackupReminder();
  }

  /* ------------------------- 合并确认面板 / 撤销提示条 / 重复星系检查 ------------------------- */

  /**
   * 合并确认面板：列出将新增 N、按 id 跳过 M、按名称跳过 K、跨包依赖 D、分类重叠率。
   * 学科重叠率低于 CONFIG.MERGE.SUBJECT_OVERLAP_WARN 时给黄字提示（仅警告，不拦截）。
   * 用户点「确认合并」才执行 mergeFromPack；关闭 / 取消不产生任何写入。
   */
  function openMergeConfirmModal(packId, pv, done) {
    var overlapPct = Math.round(pv.categoryOverlap * 100);
    var thresholdPct = Math.round(CONFIG.MERGE.SUBJECT_OVERLAP_WARN * 100);
    var body = document.createElement('div');

    var head = document.createElement('p');
    head.className = 'panel-desc';
    head.textContent = '源包「' + pv.packName + '」 → 当前星系「' + pv.activeGalaxyName + '」，合并前请确认：';
    body.appendChild(head);

    var list = document.createElement('ul');
    list.className = 'guide-steps';
    var items = [
      '将新增 ' + pv.added + ' 个节点',
      '跳过 ' + pv.skipped_by_id + ' 个（按 id 重复）',
      '跳过 ' + pv.skipped_by_name + ' 个（按名称疑似重复）' +
        (pv.nameClashSamples.length > 0 ? '，例如：' + pv.nameClashSamples.join('、') : ''),
      '跨包依赖 ' + pv.crossPackLinks + ' 条（仅保留两端都存在的）',
      '分类重叠率 ' + overlapPct + '%'
    ];
    for (var i = 0; i < items.length; i++) {
      var li = document.createElement('li');
      li.textContent = items[i];
      list.appendChild(li);
    }
    body.appendChild(list);

    if (pv.categoryOverlap < CONFIG.MERGE.SUBJECT_OVERLAP_WARN) {
      var warnSubject = document.createElement('p');
      warnSubject.className = 'panel-desc';
      warnSubject.style.color = '#f59e0b';
      warnSubject.textContent = '源包与当前星系的分类重叠仅 ' + overlapPct +
        '%（低于 ' + thresholdPct + '%），可能不是同一科目，确认继续？';
      body.appendChild(warnSubject);
    }
    if (pv.capacityWarn) {
      var warnCap = document.createElement('p');
      warnCap.className = 'panel-desc';
      warnCap.style.color = '#f59e0b';
      warnCap.textContent = '合并后知识点将达 ' + pv.finalCount + ' 个，已超过软上限，建议拆分为多个科目星系。';
      body.appendChild(warnCap);
    }

    var note = document.createElement('p');
    note.className = 'panel-desc small';
    note.textContent = '合并执行前会自动生成快照备份；合并完成后顶部会出现撤销提示条，有效期内可一键回滚到合并前状态。';
    body.appendChild(note);

    openModal({
      title: '确认合并预览',
      bodyNode: body,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" id="btn-merge-confirm" class="btn btn-primary">确认合并</button>',
      onClose: function () { if (typeof done === 'function') done(); } // 关闭即释放档案馆互斥锁
    });

    var confirmBtn = document.getElementById('btn-merge-confirm');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function () {
        closeModal(); // 非 silent 关闭触发 onClose → 释放互斥锁
        var activeId = KS.Store.getActiveGalaxyId();
        var r = KS.Store.mergeFromPack(packId);
        if (r.ok) {
          toast('success', '已合并 ' + r.added + ' 个知识点（按 id 跳过 ' + r.skipped_by_id +
            '，按名称跳过 ' + r.skipped_by_name + '）。' + (r.degraded ? '（内存会话，本次未落盘）' : ''));
          // 任务3：快照已落盘但撤销锚点写入失败时，必须让用户感知（不允许静默失去撤销）
          if (r.undoFailed) {
            toast('warn', '合并已完成，但撤销未生效：' + (r.undoReason || '撤销锚点写入失败') +
              '，请到备份里手动恢复');
          }
          if (r.warn) toast('warn', r.reason || '合并后已超过软上限，建议拆分为多个科目星系。');
          refreshArchiveUI();
          if (activeId) loadGalaxyToScene(activeId, { silent: true });
          // 顶部撤销提示条：仅在确有新增且撤销锚点可用时出现
          var undoInfo = KS.Store.getMergeUndoInfo();
          if (r.added > 0 && undoInfo.available) showMergeUndoBar(undoInfo);
        } else {
          toast('error', r.reason || '合并到当前星系失败');
        }
      });
    }
  }

  /* ------------------------- 合并撤销提示条 ------------------------- */

  var mergeUndoTimer = null;

  function expireMergeUndoButton() {
    var text = document.getElementById('merge-undo-text');
    if (text) text.textContent = '合并撤销有效期已过'; // 正文与按钮同步，避免残留误导
    var btn = document.getElementById('btn-merge-undo');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '已过期';
    }
  }

  function hideMergeUndoBar() {
    if (mergeUndoTimer) { clearTimeout(mergeUndoTimer); mergeUndoTimer = null; }
    var bar = document.getElementById('merge-undo-bar');
    if (bar) bar.hidden = true;
  }

  /** 显示顶部撤销条：文案含合并节点数与剩余有效期；到期自动把按钮置为失效「已过期」 */
  function showMergeUndoBar(info) {
    var bar = document.getElementById('merge-undo-bar');
    if (!bar) return;
    if (mergeUndoTimer) { clearTimeout(mergeUndoTimer); mergeUndoTimer = null; }

    var added = info && U.isFiniteNumber(info.added) ? info.added : 0;
    var remainingMs = info && U.isFiniteNumber(info.remainingMs) ? info.remainingMs : CONFIG.MERGE.UNDO_WINDOW_MS;
    var remainText = remainingMs >= 60000
      ? Math.ceil(remainingMs / 60000) + ' 分钟内可撤销'
      : Math.ceil(remainingMs / 1000) + ' 秒内可撤销';

    var text = document.getElementById('merge-undo-text');
    if (text) text.textContent = '已合并 ' + added + ' 个节点 · ' + remainText;
    var btn = document.getElementById('btn-merge-undo');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '撤销';
    }
    bar.hidden = false;

    if (remainingMs > 0) {
      mergeUndoTimer = setTimeout(expireMergeUndoButton, remainingMs);
    } else {
      expireMergeUndoButton();
    }
  }

  /** 初始化撤销条：绑定按钮；页面加载时若撤销窗口内仍有锚点则恢复显示（刷新后撤销仍可用） */
  function initMergeUndoBar() {
    var bar = document.getElementById('merge-undo-bar');
    if (!bar) return;

    var closeBtn = document.getElementById('btn-merge-undo-close');
    if (closeBtn) closeBtn.addEventListener('click', hideMergeUndoBar);

    var undoBtn = document.getElementById('btn-merge-undo');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        if (undoBtn.disabled) return;
        var r = KS.Store.undoMerge();
        if (r.ok) {
          hideMergeUndoBar();
          toast('success', '已撤销合并，星系「' + r.galaxyName + '」回滚到合并前状态。');
          refreshArchiveUI();
          if (KS.Store.getActiveGalaxyId() === r.galaxyId) {
            loadGalaxyToScene(r.galaxyId, { silent: true }); // 被撤销的星系正在场上，刷新三维
          }
        } else {
          toast('error', r.reason || '撤销失败');
          var info = KS.Store.getMergeUndoInfo();
          if (!info.available) {
            if (info.expired) expireMergeUndoButton();
            else hideMergeUndoBar();
          }
        }
      });
    }

    var info = KS.Store.getMergeUndoInfo();
    if (info.available) {
      showMergeUndoBar(info);
    } else if (info.has && info.expired) {
      try { KS.Storage.clearMergeUndo(); } catch (err) { /* ignore */ } // 已过期的残留锚点静默清理
    }
  }

  /* ------------------------- 重复星系检查 ------------------------- */

  /**
   * 重复星系检查：全部星系名称归一化（复用合并去重的名称键）后分组，
   * 同名 ≥2 的组列出单选「保留哪一颗」，其余批量删除——
   * 每颗都走 KS.Store.deleteGalaxy（内部删除前自动快照，绝不绕过）。
   */
  function openDupCheckModal(done) {
    var list = KS.Store.listGalaxies();
    if (!Array.isArray(list) || list.length === 0) {
      toast('info', '当前没有任何星系档案，无需检查重复。');
      if (typeof done === 'function') done();
      return;
    }

    var groups = Object.create(null);
    var order = [];
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      var key = KS.Store.normalizeNameKey(g.galaxyName) || String(g.galaxyName || i);
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push(g);
    }
    var dupKeys = [];
    for (var k = 0; k < order.length; k++) {
      if (groups[order[k]].length >= 2) dupKeys.push(order[k]);
    }
    if (dupKeys.length === 0) {
      toast('success', '检查完成：所有星系名称归一化后互不相同，没有重复。');
      if (typeof done === 'function') done();
      return;
    }

    var activeId = KS.Store.getActiveGalaxyId();
    var body = document.createElement('div');

    var head = document.createElement('p');
    head.className = 'panel-desc';
    head.textContent = '共发现 ' + dupKeys.length +
      ' 组同名星系（名称归一化后相同）。每组选择保留哪一颗，未保留的将被删除；删除前会自动生成快照；撤销点只保留最近一次删除（连续批量删除时，更早的会被清掉，重要星系请先导出）。';
    body.appendChild(head);

    for (var d = 0; d < dupKeys.length; d++) {
      var members = groups[dupKeys[d]];
      var keepIdx = 0;
      for (var m = 0; m < members.length; m++) {
        if (members[m].galaxyId === activeId) { keepIdx = m; break; }
      }
      var fs = document.createElement('fieldset');
      fs.style.border = '1px solid rgba(148,163,184,0.35)';
      fs.style.margin = '10px 0';
      fs.style.borderRadius = '8px';
      var legend = document.createElement('legend');
      legend.textContent = '第 ' + (d + 1) + ' 组（' + members.length + ' 颗同名）';
      fs.appendChild(legend);
      for (var n = 0; n < members.length; n++) {
        var label = document.createElement('label');
        label.style.display = 'block';
        label.style.margin = '4px 0';
        var radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'dup-keep-' + d;
        radio.value = members[n].galaxyId;
        if (n === keepIdx) radio.checked = true;
        label.appendChild(radio);
        label.appendChild(document.createTextNode(
          ' ' + members[n].galaxyName + '（' + members[n].nodeCount + ' 知识点）'
        ));
        fs.appendChild(label);
      }
      body.appendChild(fs);
    }

    openModal({
      title: '重复星系检查',
      bodyNode: body,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" id="btn-dup-delete" class="btn btn-danger">删除未保留的星系</button>',
      onClose: function () { if (typeof done === 'function') done(); } // 关闭即释放档案馆互斥锁
    });

    var delBtn = document.getElementById('btn-dup-delete');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        // 行内二次确认：第一次点击只切换文案，再次点击才执行
        if (delBtn.dataset.armed !== '1') {
          delBtn.dataset.armed = '1';
          delBtn.textContent = '再次点击确认删除';
          return;
        }
        var toDelete = [];
        for (var d2 = 0; d2 < dupKeys.length; d2++) {
          var sel = body.querySelector('input[name="dup-keep-' + d2 + '"]:checked');
          var members2 = groups[dupKeys[d2]];
          for (var x = 0; x < members2.length; x++) {
            if (!sel || members2[x].galaxyId !== sel.value) toDelete.push(members2[x]);
          }
        }
        var activeWasDeleted = false;
        var removed = 0;
        var failed = 0;
        for (var y = 0; y < toDelete.length; y++) {
          if (toDelete[y].galaxyId === activeId) activeWasDeleted = true;
          var dr = KS.Store.deleteGalaxy(toDelete[y].galaxyId); // 内部走删除前自动备份
          if (dr.ok) removed += 1;
          else failed += 1;
        }
        closeModal(); // 非 silent 关闭触发 onClose → 释放互斥锁
        refreshArchiveUI();
        if (activeWasDeleted) loadActiveGalaxy(); // 激活星系被删，回落加载新的激活星系
        if (removed > 0) {
          toast('success', '已删除 ' + removed + ' 颗重复星系（每组保留一颗），删除前的快照已生成，其中最近一次可恢复，更早的已清理。');
        }
        if (failed > 0) toast('error', failed + ' 颗星系删除失败，请打开调试面板查看。');
      });
    }
  }

  /* ------------------------- 列表 / 看板刷新 ------------------------- */

  /** 全量刷新档案馆：下拉框、进度看板、分组标签、损坏徽标、存储提示、编辑面板 */
  function refreshArchiveUI() {
    try {
      refreshArchiveSelect();
      refreshProgress();
      refreshProgressEmptyState(); // 阶段九 IA：空星系进度看板空态
      renderChapterProgress(); // 阶段五：章节掌握度（口径与总环一致）
      renderProgressSuggestions(); // 第1阶段：掌握建议清单（与手动状态不一致的节点）
      renderGroupChips();
      refreshSearchMeta(); // 阶段五：同步搜索命中计数（必要时重新收敛可见性）
      refreshEditPanel(); // 阶段三：同步编辑面板计数与禁用态
      refreshEntryStates(); // 阶段九 IA：无星系时置灰复习顺序等入口
      updateQuizBindUI(); // 阶段1：同步题库绑定状态与跨题库记录条数
      updateCorruptBadge();
      updateArchiveStorageHint();
      updateBackupHint(); // 阶段五：同步「最近快照」提示
    } catch (err) {
      E.report('archive-refresh', err);
    }
  }

  function refreshArchiveSelect() {
    if (!refs.galaxySelect) return;
    var select = refs.galaxySelect;
    var activeId = KS.Store.getActiveGalaxyId();
    var list = KS.Store.listGalaxies();

    select.innerHTML = '';
    if (list.length === 0) {
      var opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '（暂无星系，请新建或导入）';
      select.appendChild(opt);
      select.disabled = true;
      return;
    }

    select.disabled = false;
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      var option = document.createElement('option');
      option.value = g.galaxyId;
      option.textContent = g.galaxyName + '（' + g.nodeCount + ' 知识点）';
      select.appendChild(option);
    }
    select.value = activeId || list[0].galaxyId;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }

  /**
   * 进度环形看板（业务铁律 ③）：基数 = 星系全部知识点，
   * 与视觉筛选 / 分组隐藏完全无关，百分比永远反映真实进度。
   */
  function refreshProgress() {
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      var stats = KS.Store.computeStats(galaxy);

      if (refs.progressGalaxyName) {
        refs.progressGalaxyName.textContent = galaxy ? galaxy.galaxyName : '—';
      }
      if (refs.ringPercent) refs.ringPercent.textContent = stats.percent + '%';
      if (refs.ringFill) {
        // 圆周长 = 2πr，r=42 → 263.89；通过 dashoffset 控制填充比例
        var CIRC = 263.89;
        refs.ringFill.style.strokeDashoffset = String(CIRC * (1 - stats.percent / 100));
      }
      if (refs.statTotal) refs.statTotal.textContent = String(stats.total);
      if (refs.statMaster) refs.statMaster.textContent = String(stats.master);
      if (refs.statConsolidate) refs.statConsolidate.textContent = String(stats.consolidate);
      if (refs.statNotMaster) refs.statNotMaster.textContent = String(stats.notMaster);

      if (refs.galaxyKvName) refs.galaxyKvName.textContent = getGalaxyStatusSnapshot().name;
      if (refs.galaxyKvCount) {
        var links = 0;
        if (galaxy) {
          for (var i = 0; i < galaxy.knowledgeList.length; i++) {
            links += Array.isArray(galaxy.knowledgeList[i].relationIds) ? galaxy.knowledgeList[i].relationIds.length : 0;
          }
        }
        refs.galaxyKvCount.textContent = galaxy ? (stats.total + ' / ' + links) : '—';
      }
    } catch (err) {
      E.report('archive-progress', err);
    }
  }

  /** 分组标签条：视觉隐藏开关（统计值不变），「全部」一键恢复 */
  function renderGroupChips() {
    if (!refs.groupChips) return;
    var container = refs.groupChips;
    container.innerHTML = '';

    var galaxy = KS.Store.getActiveGalaxy();
    var tags = KS.Store.getGroupTags(galaxy);
    if (!galaxy || tags.length === 0) {
      var empty = document.createElement('span');
      empty.className = 'group-chip-empty';
      empty.textContent = '当前星系暂无分组标签';
      container.appendChild(empty);
      return;
    }

    var hiddenCount = 0;
    for (var key in archive.hiddenTags) hiddenCount += 1;

    // 「全部显示」chip
    var allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = 'group-chip' + (hiddenCount === 0 ? ' is-active' : '');
    allChip.textContent = '全部显示';
    allChip.setAttribute('data-tip', '恢复显示全部分组星球（仅视觉，不影响统计）');
    allChip.addEventListener('click', U.debounce(function () {
      archive.hiddenTags = Object.create(null);
      try { KS.Loader.setAllNodesVisibility(true); } catch (err) { E.report('group-show-all', err); }
      renderGroupChips();
      // 搜索激活时重新收敛视觉可见性，避免分组操作把未命中节点放出来
      if (searchState.query) applySearch(searchState.query);
      toast('info', '已恢复显示全部分组。');
    }, 200, { leading: true, trailing: false }));
    container.appendChild(allChip);

    // 各分组 chip
    for (var i = 0; i < tags.length; i++) {
      (function (tag) {
        var hidden = archive.hiddenTags[tag] === true;
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'group-chip' + (hidden ? ' is-hidden' : ' is-active');
        chip.textContent = (hidden ? '🚫 ' : '') + tag + (hidden ? '（已隐藏）' : '');
        chip.setAttribute('data-tip', hidden ? '点击恢复显示该分组星球' : '点击视觉隐藏该分组星球（统计百分比不变）');
        chip.addEventListener('click', U.debounce(function () {
          toggleGroupVisibility(tag);
        }, 200, { leading: true, trailing: false }));
        container.appendChild(chip);
      })(tags[i]);
    }
  }

  function toggleGroupVisibility(tag) {
    try {
      if (!tag) return;
      var galaxy = KS.Store.getActiveGalaxy();
      if (!galaxy) return;

      var willHide = archive.hiddenTags[tag] !== true;
      if (willHide) archive.hiddenTags[tag] = true;
      else delete archive.hiddenTags[tag];

      var changed = 0;
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        var node = galaxy.knowledgeList[i];
        if (node.groupTag !== tag) continue;
        try {
          KS.Loader.setNodeVisibility(node.id, !willHide);
          changed += 1;
        } catch (err) {
          E.report('group-toggle', err);
        }
      }

      renderGroupChips();
      // 搜索激活时重新收敛视觉可见性，避免分组操作把未命中节点放出来
      if (searchState.query) applySearch(searchState.query);
      toast('info', willHide
        ? '已视觉隐藏分组「' + tag + '」共 ' + changed + ' 个星球（进度统计不受影响）。'
        : '已恢复显示分组「' + tag + '」。');
    } catch (err) {
      E.report('group-toggle', err);
      toast('error', '分组显隐切换失败，已记录异常。');
    }
  }

  /* =========================================================
     阶段五 · 复习体验补强
     1) 知识点搜索：复用 Loader.setNodeVisibility 做纯视觉筛选
     2) 按依赖顺序复习：复用 Loader 现有环检测 / 前置回溯（保留深度上限）
     3) 章节掌握度：按分组标签聚合，口径与总进度环完全一致
     全部状态均为会话级：不写存档、不新增存储键、不改统计基数。
     ========================================================= */

  /* ------------------------- 1. 知识点搜索 ------------------------- */

  function updateSearchCount(hits, total) {
    if (!refs.searchCount) return;
    refs.searchCount.textContent = '命中 ' + hits + ' / ' + total;
  }

  /** 名称 / 分组标签匹配（大小写不敏感） */
  function matchesSearch(node, query) {
    if (!node) return false;
    var name = typeof node.name === 'string' ? node.name.toLowerCase() : '';
    var tag = typeof node.groupTag === 'string' ? node.groupTag.toLowerCase() : '';
    return name.indexOf(query) >= 0 || tag.indexOf(query) >= 0;
  }

  /**
   * 应用搜索筛选（只改视觉可见性）。
   * - 有查询：命中节点显示、未命中节点隐藏（复用 KS.Loader.setNodeVisibility）
   * - 无查询：按分组隐藏状态恢复（无隐藏即全部显示）
   * 掌握进度统计来自 Store.computeStats，与这里的可见性切换完全无关。
   */
  function applySearch(rawQuery) {
    try {
      var query = String(rawQuery == null ? '' : rawQuery).trim().toLowerCase();
      searchState.query = query;

      var galaxy = KS.Store.getActiveGalaxy();
      var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
      var hits = 0;

      for (var i = 0; i < list.length; i++) {
        var node = list[i];
        var visible;
        if (query) {
          visible = matchesSearch(node, query);
          if (visible) hits += 1;
        } else {
          visible = archive.hiddenTags[node.groupTag] !== true;
        }
        try { KS.Loader.setNodeVisibility(node.id, visible); }
        catch (err) { E.report('search-visibility', err); }
      }

      updateSearchCount(query ? hits : list.length, list.length);
      refreshSearchEmptyState(query, hits); // 阶段九 IA：搜索无结果空态
    } catch (err) {
      E.report('search-apply', err);
    }
  }

  function resetSearchState() {
    searchState.query = '';
    if (refs.searchInput) refs.searchInput.value = '';
    refreshSearchEmptyState('', 0); // 阶段九 IA：清空搜索时收起空态
  }

  function initSearchPanel() {
    if (!refs.searchInput) return;
    // 250ms 防抖，沿用项目 Utils.debounce（尾沿触发：停止输入后统一筛选）
    refs.searchInput.addEventListener('input',
      U.debounce(function () { applySearch(refs.searchInput.value); }, 250));
    refreshSearchMeta();
  }

  /** 刷新命中计数；搜索激活时按当前档案重算并重新收敛可见性 */
  function refreshSearchMeta() {
    var galaxy = KS.Store.getActiveGalaxy();
    var total = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList.length : 0;
    if (!searchState.query) {
      updateSearchCount(total, total);
      return;
    }
    applySearch(searchState.query);
  }

  /* ------------------------- 3. 章节掌握度 ------------------------- */

  /**
   * 按分组标签（章节）聚合掌握度。
   * 口径与总进度环一致：基数 = 该章节全部知识点，与搜索 / 分组视觉隐藏无关。
   * 无任何知识点时整块隐藏；章节较多时列表内部滚动。
   */
  function renderChapterProgress() {
    var host = refs.chapterProgress;
    if (!host) return;
    host.innerHTML = '';

    var galaxy = KS.Store.getActiveGalaxy();
    var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
    if (list.length === 0) {
      host.classList.add('hidden');
      return;
    }
    host.classList.remove('hidden');

    var order = [];
    var map = Object.create(null);
    for (var i = 0; i < list.length; i++) {
      var node = list[i] || {};
      var tag = typeof node.groupTag === 'string' && node.groupTag.trim()
        ? node.groupTag.trim()
        : '未分组';
      if (!map[tag]) {
        map[tag] = { total: 0, master: 0 };
        order.push(tag);
      }
      map[tag].total += 1;
      if (node.status === 'master') map[tag].master += 1;
    }

    var title = document.createElement('h3');
    title.className = 'chapter-progress-title';
    title.textContent = '章节掌握度';
    host.appendChild(title);

    var listBox = document.createElement('div');
    listBox.className = 'chapter-list';

    for (var k = 0; k < order.length; k++) {
      var name = order[k];
      var item = map[name];
      var percent = item.total > 0 ? Math.round((item.master / item.total) * 100) : 0;

      var row = document.createElement('div');
      row.className = 'chapter-row';

      var head = document.createElement('div');
      head.className = 'chapter-row-head';

      var nameEl = document.createElement('span');
      nameEl.className = 'chapter-name';
      nameEl.textContent = name;

      var countEl = document.createElement('span');
      countEl.className = 'chapter-count';
      countEl.textContent = item.master + ' / ' + item.total;

      head.appendChild(nameEl);
      head.appendChild(countEl);

      var bar = document.createElement('div');
      bar.className = 'chapter-bar';
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', name + ' 已掌握 ' + item.master + ' / ' + item.total);

      var fill = document.createElement('span');
      fill.className = 'chapter-bar-fill';
      fill.style.width = percent + '%';
      bar.appendChild(fill);

      row.appendChild(head);
      row.appendChild(bar);

      // 学习闭环：点击章节行 → 场景只高亮该章节节点（IIFE 捕获当前章节名，避免 var 闭包串台）
      row.addEventListener('click', (function (chapterName) {
        return function () { applyChapterFilter(chapterName); };
      })(name));

      listBox.appendChild(row);
    }
    host.appendChild(listBox);
  }

  /* ------------------------- 第1阶段：掌握建议清单 ------------------------- */

  /**
   * 掌握进度面板的建议清单（只建议，绝不自动改状态）：
   * - 列出「作答记录建议」与「手动标记状态」不一致的节点，旁标浅色小字「建议：XX ⓘ」
   * - 点击行打开该节点详情（详情面板内有「采纳建议」按钮，点击才真正写入状态）
   * - 最多展示 SUGGEST_LIST_MAX 条，超出折叠为提示文字
   */
  function renderProgressSuggestions() {
    var host = refs.progressSuggest;
    if (!host) return;
    host.innerHTML = '';

    var galaxy = KS.Store.getActiveGalaxy();
    var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
    if (list.length === 0) {
      host.classList.add('hidden');
      return;
    }

    var rows = [];
    for (var i = 0; i < list.length; i++) {
      var node = list[i];
      if (!node || !node.id) continue;
      var suggestion = null;
      try { suggestion = KS.Store.suggestQuizStatus(node.id); } catch (err) { suggestion = null; }
      if (suggestion && suggestion !== node.status) rows.push({ node: node, suggestion: suggestion });
    }

    if (rows.length === 0) {
      host.classList.add('hidden');
      return;
    }
    host.classList.remove('hidden');

    var title = document.createElement('h3');
    title.className = 'chapter-progress-title';
    title.textContent = '掌握建议';
    host.appendChild(title);

    var listBox = document.createElement('div');
    listBox.className = 'chapter-list';

    var max = CONFIG.QUIZ.SUGGEST_LIST_MAX;
    for (var k = 0; k < rows.length && k < max; k++) {
      (function (item) {
        var node = item.node;
        var suggestion = item.suggestion;
        var statusKey = STATUS_LABEL[node.status] ? node.status : 'not_master';

        var row = document.createElement('div');
        row.className = 'chapter-row';
        row.setAttribute('data-tip', '点击查看该知识点详情，可手动采纳或忽略建议');

        var head = document.createElement('div');
        head.className = 'chapter-row-head';

        var nameEl = document.createElement('span');
        nameEl.className = 'chapter-name';
        nameEl.textContent = node.name || node.id;

        // 浅色小字标：当前状态 → 建议：XX ⓘ（提示可点开详情手动采纳）
        var suggestEl = document.createElement('span');
        suggestEl.className = 'chapter-count';
        suggestEl.textContent = STATUS_SYMBOL[statusKey] + ' ' + STATUS_LABEL[statusKey] +
          ' → 建议：' + STATUS_LABEL[suggestion] + ' ⓘ';

        head.appendChild(nameEl);
        head.appendChild(suggestEl);
        row.appendChild(head);

        row.addEventListener('click', function () {
          try {
            var found = quizFindKnowledge(node.id, node.name);
            if (found.node) {
              // 详情展示以星系档案的状态为准（场景副本可能滞后于刚采纳的状态）
              found.node.status = node.status;
              closeModal(true);
              openDetail(found.node, { related: found.related, packName: '星系档案' });
            } else {
              toast('warn', '未找到该知识点，可能已从当前星系中移除。');
            }
          } catch (err) {
            E.report('suggest-open-detail', err);
          }
        });

        listBox.appendChild(row);
      })(rows[k]);
    }
    host.appendChild(listBox);

    if (rows.length > max) {
      var more = document.createElement('p');
      more.className = 'panel-desc small';
      more.textContent = '还有 ' + (rows.length - max) + ' 个节点有建议；继续作答会自动更新本清单。';
      host.appendChild(more);
    }
  }

  /* ------------------------- 学习闭环：章节筛选 ------------------------- */

  /** 渲染章节筛选条：仅在筛选激活时显示「已筛选：X 章节（n 个）· 清除 + 练这一章」 */
  function renderChapterFilterBar() {
    if (!refs.chapterFilterBar) return;
    if (!chapterFilter) {
      refs.chapterFilterBar.classList.add('hidden');
      return;
    }
    refs.chapterFilterBar.classList.remove('hidden');
    if (refs.chapterFilterText) {
      refs.chapterFilterText.textContent = '已筛选：' + chapterFilter.name + '（' + chapterFilter.count + ' 个）';
    }
  }

  /** 应用章节筛选：仅显示该章节节点，复用现有视觉隐藏能力，不改变统计基数 */
  function applyChapterFilter(name) {
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
      var count = 0;
      for (var i = 0; i < list.length; i++) {
        var node = list[i];
        var tag = typeof node.groupTag === 'string' && node.groupTag.trim()
          ? node.groupTag.trim() : '未分组';
        var visible = tag === name;
        if (visible) count += 1;
        try { KS.Loader.setNodeVisibility(node.id, visible); } catch (err) { E.report('chapter-filter', err); }
      }
      chapterFilter = { name: name, count: count };
      renderChapterFilterBar();
    } catch (err) {
      E.report('chapter-filter-apply', err);
    }
  }

  /** 清除章节筛选：恢复全量（有搜索则按搜索收敛，否则按分组隐藏状态恢复） */
  function clearChapterFilter() {
    chapterFilter = null;
    renderChapterFilterBar();
    try { applySearch(searchState.query); } catch (err) { E.report('chapter-filter-clear', err); }
  }

  function initChapterFilterBar() {
    if (refs.btnChapterClear) {
      refs.btnChapterClear.addEventListener('click', function () { clearChapterFilter(); });
    }
    if (refs.btnChapterPractice) {
      refs.btnChapterPractice.addEventListener('click', function () {
        if (!chapterFilter) return;
        try {
          openQuiz({ filter: { type: 'chapter', chapter: chapterFilter.name } });
        } catch (err) {
          E.report('chapter-practice-open', err);
          toast('error', '打开本章闯关异常，已记录。');
        }
      });
    }
    renderChapterFilterBar();
  }

  /* ------------------------- 2. 按依赖顺序复习 ------------------------- */

  /** 权重降序（同权重保持原顺序），仅用于成环 / 拓扑校验失败时的退化排序 */
  function sortByWeightDesc(list) {
    var ranked = [];
    for (var i = 0; i < list.length; i++) {
      var weight = typeof list[i].weight === 'number' && isFinite(list[i].weight)
        ? list[i].weight
        : 50;
      ranked.push({ node: list[i], weight: weight, index: i });
    }
    ranked.sort(function (a, b) {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.index - b.index;
    });
    return ranked.map(function (it) { return it.node; });
  }

  /**
   * 生成复习顺序（拓扑序）。
   * 复用 Loader 的现有遍历能力，不另写一套图算法：
   * - KS.Loader.detectCycles：三色标记环检测（最多返回 5 个环）；
   * - KS.Loader.findPrerequisitePaths：回溯前置依赖链路，自带 TRAVERSE_MAX_DEPTH=25 深度上限。
   * 做法：以「最长前置链长度」为层级，层级升序即前置知识优先的拓扑序；
   * 同层按权重降序。若成环或拓扑校验未通过，退化为权重降序，绝不死循环。
   */
  function buildReviewOrder(galaxy) {
    var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList.slice() : [];
    var result = { ok: false, cycle: false, degraded: false, cycleCount: 0, order: [] };

    // 组装依赖链路（source = 依赖方，target = 前置），仅作为现有遍历函数的入参
    var links = [];
    var known = Object.create(null);
    for (var i = 0; i < list.length; i++) known[list[i].id] = true;
    for (var n = 0; n < list.length; n++) {
      var rels = Array.isArray(list[n].relationIds) ? list[n].relationIds : [];
      for (var r = 0; r < rels.length; r++) {
        if (known[rels[r]]) links.push({ source: list[n].id, target: rels[r] });
      }
    }

    // 复用 Loader 的环检测：成环时直接退化为权重排序
    var cycles = KS.Loader.detectCycles(list, links);
    if (Array.isArray(cycles) && cycles.length > 0) {
      result.cycle = true;
      result.cycleCount = cycles.length;
      result.order = sortByWeightDesc(list);
      result.ok = true;
      return result;
    }

    // 场景尚未同步为「本星系」时（三维降级 / 尚未渲染），前置回溯会读到过期场景包，
    // 此时不能信任拓扑层级，退化为权重排序，保证列表仍基于当前星系的真实数据。
    var summary = null;
    try { summary = KS.Loader.getSummary(); } catch (err) { summary = null; }
    if (!summary || summary.id !== 'galaxy-' + galaxy.galaxyId) {
      result.degraded = true;
      result.order = sortByWeightDesc(list);
      result.ok = true;
      return result;
    }

    // 复用现有前置回溯：路径长度 = 该节点到最底层前置的链长（含自身）
    var ranked = [];
    for (var d = 0; d < list.length; d++) {
      var depth = 1;
      try {
        var paths = KS.Loader.findPrerequisitePaths(list[d].id);
        if (paths && paths.ok && Array.isArray(paths.paths)) {
          for (var p = 0; p < paths.paths.length; p++) {
            if (paths.paths[p].length > depth) depth = paths.paths[p].length;
          }
        }
      } catch (err) {
        E.report('review-order-depth', err);
      }
      var weight = typeof list[d].weight === 'number' && isFinite(list[d].weight)
        ? list[d].weight
        : 50;
      ranked.push({ node: list[d], depth: depth, weight: weight, index: d });
    }

    ranked.sort(function (a, b) {
      if (a.depth !== b.depth) return a.depth - b.depth;      // 前置链短的先复习
      if (b.weight !== a.weight) return b.weight - a.weight;  // 同层按权重降序
      return a.index - b.index;
    });

    var ordered = ranked.map(function (it) { return it.node; });

    // 拓扑校验（防止极端链路被结果数上限截断导致层级低估）：任一依赖方排到前置之前即退化
    var pos = Object.create(null);
    for (var o = 0; o < ordered.length; o++) pos[ordered[o].id] = o;
    var valid = true;
    for (var l = 0; l < links.length; l++) {
      var s = links[l].source;
      var t = links[l].target;
      if (pos[s] !== undefined && pos[t] !== undefined && pos[s] <= pos[t]) {
        valid = false;
        break;
      }
    }

    if (!valid) {
      result.degraded = true;
      result.order = sortByWeightDesc(list);
    } else {
      result.order = ordered;
    }
    result.ok = true;
    return result;
  }

  /** 学习闭环：复习顺序点击条目 → 相机聚焦该星球并打开详情（复用现有聚焦与详情能力） */
  function reviewOrderJump(node) {
    try {
      var found = quizFindKnowledge(node.id, node.name);
      var target = found && found.node ? found.node : node;

      // 聚焦：找到场景中对应星球的世界坐标，交给相机聚焦
      var entries = [];
      try { entries = KS.Loader.getEntries(); } catch (err) { entries = []; }
      for (var i = 0; i < entries.length; i++) {
        if (entries[i] && entries[i].data && entries[i].data.id === node.id && entries[i].mesh) {
          var v = new THREE.Vector3();
          entries[i].mesh.getWorldPosition(v);
          try { KS.Scene.focusOn(v.x, v.y, v.z); } catch (err) { E.report('review-focus', err); }
          break;
        }
      }

      closeModal(true);
      openDetail(target, { related: (found && found.related) || [], packName: '当前场景知识点' });
    } catch (err) {
      E.report('review-order-jump', err);
      toast('error', '聚焦知识点失败，已记录异常。');
    }
  }

  function openReviewOrder() {
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
      if (list.length === 0) {
        toast('warn', '当前星系暂无知识点');
        return;
      }

      var built = buildReviewOrder(galaxy);
      var wrap = document.createElement('div');

      var lead = document.createElement('p');
      lead.className = 'modal-lead';
      if (built.cycle) {
        lead.textContent = '检测到依赖成环，无法得到严格拓扑序，已退化为「按权重从高到低」排序。' +
          '建议回到编辑面板修正依赖后重试；本结果仅用于复习参考，不写入任何存档。';
      } else if (built.degraded) {
        lead.textContent = '依赖链路超出可安全排序的范围，已退化为「按权重从高到低」排序。' +
          '本结果仅用于复习参考，不写入任何存档。';
      } else {
        lead.textContent = '按依赖关系排序：前置知识在前；同层按权重从高到低。' +
          '本结果仅用于复习参考，不写入任何存档。';
      }
      wrap.appendChild(lead);

      if (built.cycle || built.degraded) {
        var warn = document.createElement('div');
        warn.className = 'review-order-warn';
        warn.textContent = built.cycle
          ? '⚠ 检测到 ' + built.cycleCount + ' 处依赖环，拓扑序不可用（已退化排序）。'
          : '⚠ 拓扑校验未通过，已退化为权重排序。';
        wrap.appendChild(warn);
      }

      // 学习闭环：列表顶部说明「按依赖排序，共 N 项」
      var countLine = document.createElement('p');
      countLine.className = 'review-order-count';
      countLine.textContent = '按依赖排序，共 ' + built.order.length + ' 项';
      wrap.appendChild(countLine);

      // 显示名对齐：与星系标签保持一致（同名节点在场景中带「· 分组 / · 详解」后缀），
      // 避免复习顺序里出现两个同名条目；场景包与当前星系不一致时退回原始名。
      var displayNameMap = Object.create(null);
      try {
        var sceneSummary = KS.Loader.getSummary();
        if (sceneSummary && sceneSummary.id === 'galaxy-' + galaxy.galaxyId) {
          var sceneEntries = KS.Loader.getEntries();
          for (var se = 0; se < sceneEntries.length; se++) {
            var sceneData = sceneEntries[se] && sceneEntries[se].data;
            if (sceneData && sceneData.id != null) displayNameMap[sceneData.id] = sceneData.name;
          }
        }
      } catch (err) {
        E.report('review-order-display-name', err);
      }

      var listEl = document.createElement('ol');
      listEl.className = 'review-order-list';
      for (var i = 0; i < built.order.length; i++) {
        (function (node) {
          var row = document.createElement('li');
          row.className = 'review-order-row';

          var idx = document.createElement('span');
          idx.className = 'review-order-index';
          idx.textContent = String(i + 1);

          var name = document.createElement('span');
          name.className = 'review-order-name';
          name.textContent = displayNameMap[node.id] || node.name || '（未命名知识点）';

          var status = makeStatusChip(node.status);

          var hint = document.createElement('span');
          hint.className = 'review-order-hint';
          hint.textContent = '点击查看';

          row.appendChild(idx);
          row.appendChild(name);
          row.appendChild(status);
          row.appendChild(hint);

          // 学习闭环：点击后聚焦该星球并打开详情（复用现有聚焦与详情能力）
          row.addEventListener('click', function () {
            reviewOrderJump(node);
          });

          listEl.appendChild(row);
        })(built.order[i]);
      }
      wrap.appendChild(listEl);

      openModal({
        title: '复习顺序 · ' + (galaxy.galaxyName || '当前星系'),
        bodyNode: wrap,
        footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>知道了</button>'
      });
    } catch (err) {
      E.report('review-order', err);
      toast('error', '生成复习顺序失败，已记录异常。');
    }
  }

  function initReviewOrderPanel() {
    if (!refs.btnReviewOrder) return;
    refs.btnReviewOrder.addEventListener('click',
      U.debounce(openReviewOrder, 250, { leading: true, trailing: false }));
  }

  function updateCorruptBadge() {
    if (!refs.galaxyCorruptBadge) return;
    var count = KS.Store.getCorruptList().length;
    refs.galaxyCorruptBadge.textContent = String(count);
    refs.galaxyCorruptBadge.classList.toggle('chip-warn', count > 0);
    refs.galaxyCorruptBadge.classList.toggle('chip-muted', count === 0);
  }

  function updateArchiveStorageHint() {
    if (!refs.galaxyStorageHint) return;
    try {
      var st = KS.Store.status();
      refs.galaxyStorageHint.textContent = st.persistent
        ? '本地持久化'
        : '内存降级';
      refs.galaxyStorageHint.setAttribute('data-tip', st.persistent
        ? '档案已保存到浏览器 LocalStorage（仅本机，不上传）。'
        : 'localStorage 不可用，档案仅保存在本次会话内存中，刷新页面将丢失，请及时导出备份。');
    } catch (err) {
      refs.galaxyStorageHint.textContent = '未知';
    }
  }

  /** 阶段五：档案馆「最近快照」提示，完善备份交互体验（缺失 / 无快照时给出引导） */
  function updateBackupHint() {
    if (!refs.backupHint) return;
    try {
      var list = KS.Store.getBackupList();
      if (!list || list.length === 0) {
        refs.backupHint.textContent = '尚未生成快照，建议每 10 分钟手动备份一次。';
      } else {
        refs.backupHint.textContent = '最近快照：' + U.formatTime(list[0].time) + '（共 ' + list.length + ' 份，仅存本机）。';
      }
    } catch (err) {
      refs.backupHint.textContent = '';
    }
  }

  /* ------------------------- 星系加载 / 切换 ------------------------- */

  /**
   * 把指定星系渲染上场景（唯一数据通道：Store → toScenePack → loader.loadData）。
   * 切换时完整回收旧资源（loadData 内部 clearGraph），并清空全部会话临时状态。
   */
  function loadGalaxyToScene(galaxyId, options) {
    var opts = options || {};
    try {
      var galaxy = KS.Store.getGalaxy(galaxyId);
      if (!galaxy) {
        toast('error', '目标星系不存在，无法加载。');
        return false;
      }

      // 会话临时状态清空：隐藏标签、搜索筛选、残留弹窗、悬停高亮、路径高亮浮层
      archive.hiddenTags = Object.create(null);
      resetSearchState(); // 阶段五：切换 / 重载星系时清空搜索框，避免筛选条件串台
      try { closeModal(true); } catch (err) { /* ignore */ }
      try { KS.Loader.setHover(null); } catch (err) { /* ignore */ }
      hidePathControl(); // 阶段三：切星系/重载时移除残留的高亮控制条

      var pack = KS.Store.toScenePack(galaxy);
      if (!pack) {
        toast('error', '星系数据适配失败，请查看调试面板。');
        return false;
      }

      // 阶段三：keepCamera=true 时保留当前视角（编辑后的局部刷新），切换星系仍默认重置视角
      var ok = KS.Loader.loadData(pack, { keepCamera: opts.keepCamera === true });
      if (!ok) return false;

      // loader 内部会把 stage-meta 写成「预置数据 · 名」，这里统一覆盖为档案馆语义（与档案卡同源）
      applyStageMetaFromActive();
      // 阶段三：加载成功后全量刷新（首次启动自动固化预置包时 boot 路径不会经过 switchGalaxy，
      // 不刷新会导致编辑面板计数 / 看板停留在「无激活星系」的过期状态）
      refreshArchiveUI();
      if (opts.silent !== true) {
        toast('success', '已切换到星系「' + galaxy.galaxyName + '」：' + galaxy.knowledgeList.length + ' 个知识点。');
      }
      return true;
    } catch (err) {
      E.report('galaxy-load-scene', err);
      toast('error', '星系上场景失败：三维底座可能未就绪，档案数据本身不受影响。');
      return false;
    }
  }

  function loadActiveGalaxy(options) {
    var activeId = KS.Store.getActiveGalaxyId();
    if (!activeId) {
      applyStageMetaFromActive(); // 无激活星系时同步空态语义，避免右上角残留旧星系文案
      refreshArchiveUI();
      return false;
    }
    return loadGalaxyToScene(activeId, options);
  }

  /** 切换星系：更新激活指针 → 上场景 → 全量刷新看板 */
  function switchGalaxy(galaxyId) {
    if (!KS.Store.setActive(galaxyId)) {
      toast('error', '星系切换失败：目标不存在。');
      refreshArchiveSelect();
      return;
    }
    var loaded = loadGalaxyToScene(galaxyId);
    refreshArchiveUI();
    if (!loaded) {
      toast('warn', '三维渲染未就绪，档案已切换，稍后可重新加载。');
    }
  }

  /* ------------------------- 新建 / 复制 ------------------------- */

  function openCreateGalaxyModal(done) {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">创建一个空白星系档案。创建后可在左侧「手动编辑」面板新增知识点，' +
      '或通过「导入 JSON 包」快速填充内容。</p>' +
      '<label class="field-label" for="input-galaxy-name">星系名称（30 字以内）</label>' +
      '<input id="input-galaxy-name" class="text-input" type="text" maxlength="30" ' +
        'placeholder="例如：我的复习星系" />' +
      '<div class="boundary-note" style="margin-top:12px;">单星系知识点软上限 80（超限警告）/ 硬上限 150（超限拒绝）；星系之间完全独立，依赖不允许跨星系。</div>';

    openModal({
      title: '新建星系',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-primary" id="btn-do-create">创建</button>',
      onMount: function (context) {
        var input = context.shell.querySelector('#input-galaxy-name');
        var confirm = context.shell.querySelector('#btn-do-create');
        if (input) input.focus();
        var submit = function () {
          var name = input ? input.value : '';
          if (!confirm) return;
          confirm.disabled = true; // 一次性锁：防双击重复创建
          try {
            var result = KS.Store.createGalaxy(name);
            if (!result.ok) {
              toast('error', result.reason || '创建失败');
              confirm.disabled = false;
              return;
            }
            closeModal();
            toast('success', '星系「' + name.trim() + '」已创建并设为当前星系。' +
              (result.degraded ? '（内存会话，本次未落盘）' : ''));
            refreshArchiveUI();
            loadGalaxyToScene(result.galaxyId);
          } catch (err) {
            E.report('galaxy-create', err);
            toast('error', '创建星系发生异常，已记录。');
            confirm.disabled = false;
          }
        };
        if (confirm) confirm.addEventListener('click', submit);
        if (input) {
          input.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') { event.preventDefault(); submit(); }
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  function openRenameGalaxyModal(done) {
    var galaxy = KS.Store.getActiveGalaxy();
    if (!galaxy) {
      toast('warn', '当前没有激活星系，请先在档案馆新建或导入星系。');
      if (typeof done === 'function') done();
      return;
    }

    var prevName = galaxy.galaxyName;
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">重命名星系「<b>' + U.escapeHtml(prevName) + '</b>」。</p>' +
      '<label class="field-label" for="input-rename-galaxy">新名称（30 字以内）</label>' +
      '<input id="input-rename-galaxy" class="text-input" type="text" maxlength="30" />' +
      '<div class="boundary-note" style="margin-top:12px;">只改展示名称：' +
        galaxy.knowledgeList.length + ' 个知识点、依赖关系、题库绑定全部保持不变。</div>';

    openModal({
      title: '重命名星系',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-primary" id="btn-do-rename">保存</button>',
      onMount: function (context) {
        var input = context.shell.querySelector('#input-rename-galaxy');
        var confirm = context.shell.querySelector('#btn-do-rename');
        if (input) { input.value = prevName; input.focus(); input.select(); }
        var submit = function () {
          if (!input || !confirm) return;
          var next = input.value;
          if (next.trim() === prevName) { closeModal(); return; }
          confirm.disabled = true;
          try {
            var result = KS.Store.setGalaxyName(galaxy.galaxyId, next);
            if (!result.ok) {
              toast('error', result.reason || '重命名失败');
              confirm.disabled = false;
              return;
            }
            closeModal();
            refreshArchiveUI();
            applyStageMetaFromActive();
            var suffix = result.degraded ? '（内存会话，本次未落盘）' : '';
            if (result.galaxyName !== next.trim()) {
              toast('info', '与其他星系重名，已重命名为「' + result.galaxyName + '」' + suffix);
            } else {
              toast('success', '星系已重命名为「' + result.galaxyName + '」' + suffix);
            }
          } catch (err) {
            E.report('galaxy-rename', err);
            toast('error', '重命名发生异常，已记录。');
            confirm.disabled = false;
          }
        };
        if (confirm) confirm.addEventListener('click', submit);
        if (input) {
          input.addEventListener('keydown', function (event) {
            if (event.key === 'Enter') { event.preventDefault(); submit(); }
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  function openCopyGalaxyModal(done) {
    var galaxy = KS.Store.getActiveGalaxy();
    if (!galaxy) {
      toast('warn', '当前没有可复制的星系，请先新建或导入。');
      if (typeof done === 'function') done();
      return;
    }

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">将完整复制星系「<b>' + U.escapeHtml(galaxy.galaxyName) + '</b>」（' +
        galaxy.knowledgeList.length + ' 个知识点）。</p>' +
      '<ul class="copy-rules">' +
        '<li>副本获得全新 galaxyId，全部知识点 ID 一并重新生成；</li>' +
        '<li>依赖关系 relationIds 按新旧 ID 映射自动修正，绝不引用源星系节点；</li>' +
        '<li>副本与源星系物理隔离，互不影响。</li>' +
      '</ul>';

    openModal({
      title: '复制星系',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-primary" id="btn-do-copy">确认复制</button>',
      onMount: function (context) {
        var confirm = context.shell.querySelector('#btn-do-copy');
        if (confirm) {
          confirm.addEventListener('click', function () {
            confirm.disabled = true; // 一次性锁
            try {
              var result = KS.Store.copyGalaxy(galaxy.galaxyId);
              if (result.ok) {
                closeModal();
                toast('success', '副本已创建' + (result.reason ? '（' + result.reason + '）' : '') + '，并设为当前星系。');
                refreshArchiveUI();
                loadGalaxyToScene(result.galaxyId);
              } else {
                toast('error', result.reason || '复制失败');
                confirm.disabled = false;
              }
            } catch (err) {
              E.report('galaxy-copy', err);
              toast('error', '复制星系发生异常，已记录。');
              confirm.disabled = false;
            }
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  /* ------------------------- 删除（双重强确认） ------------------------- */

  /** 第一步确认：展示删除影响面 */
  function openDeleteGalaxyModalStep1(done) {
    var galaxy = KS.Store.getActiveGalaxy();
    if (!galaxy) {
      toast('warn', '当前没有可删除的星系。');
      if (typeof done === 'function') done();
      return;
    }

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">即将删除星系「<b>' + U.escapeHtml(galaxy.galaxyName) + '</b>」。</p>' +
      '<ul class="copy-rules danger">' +
        '<li>包含知识点：' + galaxy.knowledgeList.length + ' 个，及其全部依赖关系；</li>' +
        '<li>删除前会自动生成一份快照，可恢复到删除前状态；撤销点只保留最近一次；</li>' +
        '<li>此操作需要两次确认，防止误触。</li>' +
      '</ul>';

    openModal({
      title: '删除星系 · 第 1 步 / 共 2 步',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-danger" id="btn-del-step2">继续删除</button>',
      onMount: function (context) {
        var next = context.shell.querySelector('#btn-del-step2');
        if (next) {
          next.addEventListener('click', function () {
            openDeleteGalaxyModalStep2(galaxy); // 单例弹窗自动替换上一层
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  /** 第二步确认：必须完整输入星系名称才允许执行（最强防护） */
  function openDeleteGalaxyModalStep2(galaxy) {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">最终确认：请输入星系名称 <b>' + U.escapeHtml(galaxy.galaxyName) +
        '</b> 以启用删除按钮。</p>' +
      '<input id="input-del-confirm" class="text-input" type="text" ' +
        'maxlength="' + LIMITS.MAX_GALAXY_NAME + '" placeholder="输入星系名称" />';

    openModal({
      title: '删除星系 · 第 2 步 / 共 2 步',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-danger" id="btn-del-final" disabled>永久删除</button>',
      onMount: function (context) {
        var input = context.shell.querySelector('#input-del-confirm');
        var finalBtn = context.shell.querySelector('#btn-del-final');
        if (input) {
          input.addEventListener('input', function () {
            if (finalBtn) finalBtn.disabled = input.value.trim() !== galaxy.galaxyName;
          });
          input.focus();
        }
        if (finalBtn) {
          finalBtn.addEventListener('click', function () {
            finalBtn.disabled = true; // 一次性锁
            try {
              var result = KS.Store.deleteGalaxy(galaxy.galaxyId);
              closeModal();
              if (result.ok) {
                toast('success', '星系「' + result.removedName + '」已删除' +
                  (result.snapshotOk
                    ? '（删除前已自动快照，可在备份里恢复该星系）'
                    : '（删除前快照生成失败，本次不可撤销，请从已导出的备份恢复）') +
                  (result.degraded ? '（内存会话，本次未落盘）' : ''));
                refreshArchiveUI();
                var nextId = KS.Store.getActiveGalaxyId();
                if (nextId) loadGalaxyToScene(nextId, { silent: true });
                else {
                  try { KS.Loader.clear(); } catch (err) { /* ignore */ }
                  applyStageMetaFromActive();
                }
              } else {
                toast('error', result.reason || '删除失败');
              }
            } catch (err) {
              E.report('galaxy-delete', err);
              toast('error', '删除星系发生异常，已记录。');
            }
          });
        }
      },
      onClose: function () { archive.busy = false; } // silent 替换第一层弹窗后仍需在关闭时释放锁
    });
  }

  /* ------------------------- 导入 / 导出 ------------------------- */

  function openImportModal(done) {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">导入 JSON 星系包（由「导出」功能生成，或符合数据契约的星系对象）。</p>' +
      '<ul class="copy-rules">' +
        '<li>导入前执行严格结构校验；损坏包进入「损坏档案隔离区」，不会污染现有存档；</li>' +
        '<li>galaxyId 冲突时自动重新生成；悬空依赖自动剔除并提示；</li>' +
        '<li>单星系知识点软上限 80（超限警告）、硬上限 150（超限拒绝）。</li>' +
      '</ul>' +
      '<input type="file" id="input-import-file" class="file-input" accept=".json,application/json" />';

    openModal({
      title: '导入星系包',
      bodyNode: wrap,
      footerHtml: '<button type="button" class="btn btn-outline" data-modal-close>关闭</button>',
      onMount: function (context) {
        var fileInput = context.shell.querySelector('#input-import-file');
        if (fileInput) {
          fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;
            handleImportFile(file);
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  function handleImportFile(file) {
    try {
      if (!file) return;
      if (file.size > GS.MAX_BYTES) {
        toast('error', '文件体积超出上限（' + GS.MAX_BYTES / 1024 + 'KB），已拒绝导入。');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var text = String(reader.result || '');
          var result = KS.Store.importGalaxy(text);
          if (result.ok) {
            for (var i = 0; i < result.warnings.length; i++) {
              toast('warn', '导入提示：' + result.warnings[i]);
            }
            toast('success', '星系包导入成功，已设为当前星系。');
            refreshArchiveUI();
            loadGalaxyToScene(result.galaxyId);
            closeModal(); // 导入完成后关闭弹窗（非 silent，触发 onClose 释放锁）
          } else {
            toast('error', result.reason || '导入失败：包结构非法，已隔离。');
            updateCorruptBadge();
          }
        } catch (err) {
          E.report('import-file', err);
          toast('error', '导入文件解析异常，已记录。');
        } finally {
          archive.busy = false; // FileReader 是异步回调，无论成败都释放互斥锁
        }
      };
      reader.onerror = function () {
        toast('error', '文件读取失败，请重试。');
      };
      reader.readAsText(file, 'utf-8');
    } catch (err) {
      E.report('import-file', err);
      toast('error', '导入过程发生异常，已记录。');
    }
  }

  /** 导出当前激活星系为 JSON 文件下载 */
  function exportActiveGalaxy(done) {
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      if (!galaxy) {
        toast('warn', '当前没有可导出的星系。');
        if (typeof done === 'function') done();
        return;
      }
      var json = KS.Store.exportGalaxy(galaxy.galaxyId);
      if (!json) {
        toast('error', '导出失败：星系数据无法序列化。');
        if (typeof done === 'function') done();
        return;
      }
      var safeName = galaxy.galaxyName.replace(/[\\/:*?"<>|\s]+/g, '-');
      var stamp = new Date();
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      var filename = '知识星图-' + safeName + '-' +
        stamp.getFullYear() + pad(stamp.getMonth() + 1) + pad(stamp.getDate()) +
        '-' + pad(stamp.getHours()) + pad(stamp.getMinutes()) + '.json';

      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        try { URL.revokeObjectURL(url); } catch (err) { /* ignore */ }
      }, 1500);
      toast('success', '已导出「' + galaxy.galaxyName + '」共 ' + (galaxy.knowledgeList ? galaxy.knowledgeList.length : 0) + ' 个知识点，请妥善保存 JSON 文件。');
    } catch (err) {
      E.report('galaxy-export', err);
      toast('error', '导出过程发生异常，已记录。');
    }
    if (typeof done === 'function') done();
  }

  /* ------------------------- 快照备份 ------------------------- */

  function openBackupManager(done) {
    var wrap = document.createElement('div');
    var list = KS.Store.getBackupList();

    var listBox = document.createElement('div');
    listBox.className = 'backup-list';
    if (list.length === 0) {
      var empty = document.createElement('p');
      empty.className = 'backup-empty';
      empty.textContent = '暂无快照。删除星系、恢复快照等破坏性操作前系统会自动留档；也可点击下方按钮手动快照。';
      listBox.appendChild(empty);
    } else {
      for (var i = 0; i < list.length; i++) {
        var snap = list[i];
        var row = document.createElement('div');
        row.className = 'backup-row';
        var label = document.createElement('span');
        label.className = 'backup-label';
        label.textContent = '#' + (i + 1) + ' ' + snap.label;
        var meta = document.createElement('span');
        meta.className = 'backup-meta';
        meta.textContent = U.formatTime(snap.time) + ' · ' + (snap.size / 1024).toFixed(1) + 'KB';
        row.appendChild(label);
        row.appendChild(meta);
        listBox.appendChild(row);
      }
    }
    wrap.appendChild(listBox);

    var note = document.createElement('div');
    note.className = 'boundary-note';
    note.textContent = '快照保留最近 ' + GS.BACKUP_COUNT + ' 份，仅存于本机浏览器。页面每 10 分钟提醒一次手动备份；恢复快照前会再次自动快照当前档案，可撤销。';
    wrap.appendChild(note);

    openModal({
      title: '快照备份',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-outline" id="btn-snap-restore" ' +
          (list.length === 0 ? 'disabled' : '') + '>恢复最新快照</button>' +
        '<button type="button" class="btn btn-primary" id="btn-snap-now">立即快照</button>',
      onMount: function (context) {
        var nowBtn = context.shell.querySelector('#btn-snap-now');
        var restoreBtn = context.shell.querySelector('#btn-snap-restore');
        if (nowBtn) {
          nowBtn.addEventListener('click', function () {
            nowBtn.disabled = true;
            try {
              var result = KS.Store.takeSnapshot('手动快照');
              if (result.ok) {
                toast('success', '快照已保存。');
                closeModal();
                openBackupManager(function () {}); // 重新渲染快照列表
              } else {
                toast('error', result.reason || '快照失败');
                nowBtn.disabled = false;
              }
            } catch (err) {
              E.report('snapshot-now', err);
              nowBtn.disabled = false;
            }
          });
        }
        if (restoreBtn) {
          restoreBtn.addEventListener('click', function () {
            openRestoreConfirm(); // 二次确认后再恢复
          });
        }
      },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  /** 恢复快照的二次确认（任务1：只影响快照内的目标星系） */
  function openRestoreConfirm() {
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<p class="modal-lead">恢复快照<b>只影响该星系，其它星系与作答统计不变</b>。</p>' +
      '<ul class="copy-rules">' +
        '<li>恢复前系统会自动快照被恢复的星系（可再次恢复回来）；</li>' +
        '<li>快照中的损坏条目会进入隔离区，不会炸掉存档。</li>' +
      '</ul>';
    openModal({
      title: '恢复快照 · 二次确认',
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-danger" id="btn-restore-final">确认恢复</button>',
      onMount: function (context) {
        var finalBtn = context.shell.querySelector('#btn-restore-final');
        if (finalBtn) {
          finalBtn.addEventListener('click', function () {
            finalBtn.disabled = true;
            try {
              var result = KS.Store.restoreSnapshot(0);
              closeModal();
              if (result.ok) {
                toast('success', '快照已恢复。');
                refreshArchiveUI();
                var activeId = KS.Store.getActiveGalaxyId();
                if (activeId) loadGalaxyToScene(activeId, { silent: true });
              } else {
                toast('error', result.reason || '恢复失败');
              }
            } catch (err) {
              E.report('snapshot-restore', err);
              toast('error', '恢复快照发生异常，已记录。');
            }
          });
        }
      },
      onClose: function () { archive.busy = false; } // 关闭时释放档案馆互斥锁
    });
  }

  /** 定期备份提醒：每 60s 检查一次，距上次快照超过 10 分钟且星系非空时提示 */
  function startBackupReminder() {
    if (archive.backupReminderTimer) return;
    archive.backupReminderTimer = setInterval(function () {
      try {
        var st = KS.Store.status();
        if (st.galaxyCount === 0) return;
        var list = KS.Store.getBackupList();
        var lastBackupAt = list.length > 0 ? list[0].time : 0;
        var now = Date.now();
        if (now - lastBackupAt < GS.BACKUP_REMIND_MS) return;
        if (now - archive.lastPromptAt < GS.BACKUP_REMIND_MS) return;
        archive.lastPromptAt = now;
        toast('info', '已运行较久，建议打开「备份」生成一份星系快照（保留最近 ' + GS.BACKUP_COUNT + ' 份）。');
      } catch (err) { /* 提醒失败静默，不打扰主流程 */ }
    }, 60 * 1000);
  }

  /* ------------------------- 损坏档案管理 ------------------------- */

  function openCorruptManager(done) {
    var wrap = document.createElement('div');
    var list = KS.Store.getCorruptList();

    var intro = document.createElement('p');
    intro.className = 'modal-lead';
    intro.textContent = '以下档案因结构残缺 / 非法被隔离展示，不参与正常读写，也不会影响其余星系。确认无用后可删除。';
    wrap.appendChild(intro);

    var listBox = document.createElement('div');
    listBox.className = 'corrupt-list';
    if (list.length === 0) {
      var empty = document.createElement('p');
      empty.className = 'backup-empty';
      empty.textContent = '当前没有损坏档案。';
      listBox.appendChild(empty);
    } else {
      for (var i = 0; i < list.length; i++) {
        (function (item) {
          var row = document.createElement('div');
          row.className = 'corrupt-row';
          var reason = document.createElement('div');
          reason.className = 'corrupt-reason';
          reason.textContent = item.reason;
          var snippet = document.createElement('pre');
          snippet.className = 'corrupt-snippet';
          snippet.textContent = item.snippet;
          var actions = document.createElement('div');
          actions.className = 'corrupt-actions';
          var time = document.createElement('span');
          time.className = 'corrupt-time';
          time.textContent = U.formatTime(item.detectedAt);
          var del = document.createElement('button');
          del.type = 'button';
          del.className = 'btn btn-danger btn-sm';
          del.textContent = '删除';
          del.addEventListener('click', function () {
            try {
              KS.Store.deleteCorrupt(item.corruptId);
              row.remove();
              updateCorruptBadge();
              toast('info', '损坏档案已清理。');
              if (KS.Store.getCorruptList().length === 0) {
                listBox.innerHTML = '';
                var none = document.createElement('p');
                none.className = 'backup-empty';
                none.textContent = '当前没有损坏档案。';
                listBox.appendChild(none);
              }
            } catch (err) {
              E.report('corrupt-delete', err);
            }
          });
          actions.appendChild(time);
          actions.appendChild(del);
          row.appendChild(reason);
          row.appendChild(snippet);
          row.appendChild(actions);
          listBox.appendChild(row);
        })(list[i]);
      }
    }
    wrap.appendChild(listBox);

    var note = document.createElement('div');
    note.className = 'boundary-note';
    note.textContent = '隔离区只存在于本次会话内存中，不会写入存档；发现损坏通常意味着导入包非法或旧版本数据残缺，建议重新导出 / 导入修复。';
    wrap.appendChild(note);

    openModal({
      title: '损坏档案管理',
      bodyNode: wrap,
      footerHtml: '<button type="button" class="btn btn-outline" data-modal-close>关闭</button>',
      onMount: function (context) { /* 行内按钮已绑定 */ },
      onClose: function () { if (typeof done === 'function') done(); }
    });
  }

  /* =========================================================
     阶段三：手动编辑（常驻新增表单 + 选中星球编辑弹窗）
     - 全部写入走 Store 存储层（addKnowledge / updateKnowledge / setRelation / removeKnowledge），
       UI 不直接触碰存档内部结构
     - 所有提交入口防抖 / 一次性锁，防狂点造成数据错乱
     - 依赖绑定 / 断开即时生效（Store 层自动做悬空清理与闭环告警）；
       弹窗关闭时若有过修改，统一走 onClose → loadGalaxyToScene(keepCamera)
       全量重载上场景（唯一数据通道），保证画面与档案强一致
     ========================================================= */

  /* ------------------------- 常驻面板：新增知识点 ------------------------- */

  /** 刷新编辑面板：数量提示 / 上限禁用态（无激活星系时整体禁用输入） */
  function refreshEditPanel() {
    if (!refs.btnNodeAdd) return;
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      var count = galaxy ? galaxy.knowledgeList.length : 0;
      var full = galaxy && count >= LIMITS.MAX_KNOWLEDGE;

      if (refs.editCountHint) {
        refs.editCountHint.textContent = galaxy
          ? count + ' / ' + LIMITS.MAX_KNOWLEDGE
          : '无激活星系';
        refs.editCountHint.classList.toggle('chip-warn', !!full);
        refs.editCountHint.classList.toggle('chip-accent', !full);
      }

      // 达到硬上限（MAX_KNOWLEDGE）或无激活星系时禁用整块表单（阻止新增并提示，而非静默失败）
      var disabled = !galaxy || full;
      refs.btnNodeAdd.disabled = disabled;
      if (refs.inputNodeName) refs.inputNodeName.disabled = disabled;
      if (refs.inputNodeTag) refs.inputNodeTag.disabled = disabled;
      if (refs.inputNodeWeight) refs.inputNodeWeight.disabled = disabled;
      if (refs.inputNodeStatus) refs.inputNodeStatus.disabled = disabled;
      if (refs.inputNodeContent) refs.inputNodeContent.disabled = disabled;
    } catch (err) {
      E.report('edit-panel-refresh', err);
    }
  }

  function initEditPanel() {
    if (!refs.btnNodeAdd) return;
    // 防狂点：250ms 防抖（前沿触发）
    refs.btnNodeAdd.addEventListener('click',
      U.debounce(submitAddKnowledge, 250, { leading: true, trailing: false }));
    // 描述输入实时计数（maxlength 已在 HTML 层拦截超长输入）
    if (refs.inputNodeContent && refs.contentCounter) {
      refs.inputNodeContent.addEventListener('input', function () {
        refs.contentCounter.textContent = String(refs.inputNodeContent.value.length);
      });
    }
    refreshEditPanel();
  }

  function submitAddKnowledge() {
    try {
      var galaxy = KS.Store.getActiveGalaxy();
      if (!galaxy) {
        toast('warn', '当前没有激活星系，请先在档案馆新建或导入。');
        refreshEditPanel();
        return;
      }
      if (galaxy.knowledgeList.length >= LIMITS.MAX_KNOWLEDGE) {
        toast('warn', '本星系知识点已达硬上限 ' + LIMITS.MAX_KNOWLEDGE + '，无法继续新增。');
        refreshEditPanel();
        return;
      }

      var name = refs.inputNodeName ? refs.inputNodeName.value : '';
      var tag = refs.inputNodeTag ? refs.inputNodeTag.value : '';
      var weight = refs.inputNodeWeight ? Number(refs.inputNodeWeight.value) : 50;
      var status = refs.inputNodeStatus ? refs.inputNodeStatus.value : 'not_master';
      var content = refs.inputNodeContent ? refs.inputNodeContent.value : '';

      if (!name.trim()) {
        toast('warn', '知识点名称不能为空。');
        return;
      }

      // 文本风险检测（数据契约 ⑥）：特殊符号占比过高在提示区标红告警，不阻断（用户可能有意输入符号）
      var risk = KS.Store.analyzeTextRisk(content);
      if (risk.warning) {
        toast('warn', '描述中特殊符号占比约 ' + Math.round(risk.ratio * 100) +
          '%，超出阈值。若非有意输入符号，建议检查内容后再萃取。');
      }

      var result = KS.Store.addKnowledge(galaxy.galaxyId, {
        name: name,
        content: content,
        formula: '',            // 新增入口不填公式；公式在编辑弹窗中维护（字段隔离）
        weight: weight,
        status: status,
        groupTag: tag
      });
      if (!result.ok) {
        toast('error', result.reason || '新增知识点失败');
        return;
      }
      // 阶段九：SOFT~HARD 之间允许写入，但给出黄色告警
      if (result.warn) toast('warn', result.reason || '本星系知识点已超过软上限，建议拆分为多个科目星系。');

      toast('success', '知识点「' + U.truncate(name.trim(), 20) + '」已写入星系。');
      // 清空名称与描述便于连续录入；分组 / 状态 / 权重保留上次选择
      if (refs.inputNodeName) refs.inputNodeName.value = '';
      if (refs.inputNodeContent) refs.inputNodeContent.value = '';
      if (refs.contentCounter) refs.contentCounter.textContent = '0';

      refreshArchiveUI(); // 含进度看板 / 分组标签 / 编辑面板计数
      loadGalaxyToScene(galaxy.galaxyId, { silent: true, keepCamera: true }); // 局部刷新不重置视角
    } catch (err) {
      E.report('edit-add', err);
      toast('error', '新增知识点发生异常，已记录。');
    }
  }

  /* ------------------------- 编辑弹窗：选中星球 ------------------------- */

  /**
   * 依赖关系编辑器渲染：现有依赖行 + 可绑定目标下拉。
   * 每次操作后从 Store 重读最新档案再渲染，杜绝本地深拷贝过期引用。
   */
  function renderRelationEditor(listEl, selectEl, galaxyId, node, onChanged) {
    if (!listEl || !selectEl) return;
    listEl.innerHTML = '';
    selectEl.innerHTML = '';

    var fresh = KS.Store.getActiveGalaxy();
    if (!fresh) return;
    var current = null;
    for (var i = 0; i < fresh.knowledgeList.length; i++) {
      if (fresh.knowledgeList[i].id === node.id) { current = fresh.knowledgeList[i]; break; }
    }
    if (!current) return; // 知识点已被删除（弹窗随删除流程关闭）

    var nameById = Object.create(null);
    for (var j = 0; j < fresh.knowledgeList.length; j++) {
      nameById[fresh.knowledgeList[j].id] = fresh.knowledgeList[j].name;
    }

    var rels = Array.isArray(current.relationIds) ? current.relationIds : [];

    // 现有依赖行（断开按钮即时生效）
    if (rels.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'relation-empty';
      empty.textContent = '暂无依赖。可在下方选择目标节点建立依赖（当前知识点 → 目标知识点）。';
      listEl.appendChild(empty);
    } else {
      for (var r = 0; r < rels.length; r++) {
        (function (targetId) {
          var row = document.createElement('div');
          row.className = 'relation-row';
          var name = document.createElement('span');
          name.className = 'relation-name';
          name.textContent = '→ ' + (nameById[targetId] || targetId);
          var unbind = document.createElement('button');
          unbind.type = 'button';
          unbind.className = 'btn btn-outline btn-sm';
          unbind.textContent = '断开';
          unbind.addEventListener('click', U.debounce(function () {
            try {
              var result = KS.Store.setRelation(galaxyId, current.id, targetId, 'unbind');
              if (result.ok) {
                if (typeof onChanged === 'function') onChanged();
                toast('success', '已断开依赖：' + (nameById[targetId] || targetId));
                renderRelationEditor(listEl, selectEl, galaxyId, node, onChanged);
              } else {
                toast('warn', result.reason || '断开失败');
              }
            } catch (err) {
              E.report('edit-unbind', err);
              toast('error', '断开依赖发生异常，已记录。');
            }
          }, 200, { leading: true, trailing: false }));
          row.appendChild(name);
          row.appendChild(unbind);
          listEl.appendChild(row);
        })(rels[r]);
      }
    }

    // 可绑定目标下拉：排除自身与已绑定项（前置拦截自环 / 重复，Store 层仍有兜底校验）
    var optionCount = 0;
    for (var k = 0; k < fresh.knowledgeList.length; k++) {
      var candidate = fresh.knowledgeList[k];
      if (candidate.id === current.id || rels.indexOf(candidate.id) >= 0) continue;
      var opt = document.createElement('option');
      opt.value = candidate.id;
      opt.textContent = candidate.name;
      selectEl.appendChild(opt);
      optionCount += 1;
    }
    selectEl.disabled = optionCount === 0;
  }

  /**
   * 编辑弹窗：修改内容 / 掌握状态 / 绑定断开依赖 / 公式编辑 / 删除。
   * 关闭时若有修改，统一重载星系上场景（keepCamera 保留视角）。
   */
  function openEditModal(nodeId) {
    var galaxy = KS.Store.getActiveGalaxy();
    if (!galaxy) {
      toast('warn', '当前没有激活星系，无法编辑。');
      return;
    }
    var node = null;
    for (var i = 0; i < galaxy.knowledgeList.length; i++) {
      if (galaxy.knowledgeList[i].id === nodeId) { node = galaxy.knowledgeList[i]; break; }
    }
    if (!node) {
      toast('warn', '该知识点不存在或已被删除。');
      return;
    }

    var dirty = { changed: false };   // 会话内是否有改动（关闭时决定是否重载场景）
    var editStatus = node.status;     // 掌握状态本地选择，保存时写回

    var wrap = document.createElement('div');
    // 骨架静态拼装；所有动态值（名称 / 描述 / 依赖名等）一律用 textContent / value 写入，杜绝 HTML 注入
    wrap.innerHTML =
      '<div class="edit-section">' +
        '<div class="edit-section-title">基础信息</div>' +
        '<label class="field-label" for="edit-name">知识点名称（40 字以内）</label>' +
        '<input id="edit-name" class="text-input" type="text" maxlength="40" />' +
        '<div class="edit-row" style="margin-top:10px;">' +
          '<div class="edit-col">' +
            '<label class="field-label" for="edit-tag">分组标签（16 字以内）</label>' +
            '<input id="edit-tag" class="text-input" type="text" maxlength="16" />' +
          '</div>' +
          '<div class="edit-col edit-col--narrow">' +
            '<label class="field-label" for="edit-weight">权重 10~100</label>' +
            '<input id="edit-weight" class="text-input" type="number" min="10" max="100" />' +
          '</div>' +
        '</div>' +
        '<label class="field-label" style="margin-top:10px;" for="edit-content">' +
          '知识描述（' + LIMITS.MAX_CONTENT_LENGTH + ' 字以内 · 后续智能萃取的唯一分析输入）</label>' +
        '<textarea id="edit-content" class="text-area" rows="4" maxlength="' + LIMITS.MAX_CONTENT_LENGTH + '"></textarea>' +
        '<div class="char-counter"><span id="edit-content-counter">0</span> / ' + LIMITS.MAX_CONTENT_LENGTH + '</div>' +
        '<label class="field-label" style="margin-top:8px;">掌握状态</label>' +
        '<div class="status-pills" id="edit-status-pills">' +
          '<button type="button" class="status-pill st-not_master" data-status="not_master">未掌握</button>' +
          '<button type="button" class="status-pill st-consolidate" data-status="consolidate">待巩固</button>' +
          '<button type="button" class="status-pill st-master" data-status="master">已掌握</button>' +
        '</div>' +
      '</div>' +
      '<div class="edit-section">' +
        '<div class="edit-section-title">依赖关系（即时生效 · 仅限同星系内部）</div>' +
        '<div class="relation-list" id="edit-rel-list"></div>' +
        '<div class="relation-edit-row">' +
          '<select id="edit-rel-target" class="galaxy-select" aria-label="选择依赖目标"></select>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-edit-rel-bind">绑定依赖</button>' +
        '</div>' +
        '<div class="boundary-note boundary-note--flat" style="margin-top:10px;">' +
          '依赖只允许建立在同星系知识点之间；形成闭环会收到告警（数据保留，后续路径遍历将强制限深 25）；' +
          '删除本知识点会自动清理其他节点指向它的悬空引用。' +
        '</div>' +
      '</div>' +
      '<div class="edit-section">' +
        '<div class="edit-section-title">核心公式（隔离字段 · 不参与关联挖掘）</div>' +
        '<input id="edit-formula" class="text-input latex-input" type="text" ' +
          'maxlength="' + LIMITS.MAX_FORMULA_LENGTH + '" placeholder="输入 LaTeX，例如：\\frac{a}{b}" />' +
        '<div id="edit-template-bar"></div>' +
        '<div class="latex-preview latex-preview--empty" id="edit-formula-preview"></div>' +
        '<div class="latex-error hidden" id="edit-formula-error"></div>' +
        '<p class="panel-desc small">公式仅供展示与人工校对；后续智能萃取会完全跳过 formula 字段，只分析描述文本。</p>' +
      '</div>';

    openModal({
      title: '编辑知识点 · ' + node.name,
      wide: true,
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-danger" id="btn-edit-delete">删除</button>' +
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-primary" id="btn-edit-save">保存修改</button>',
      onMount: function (context) {
        var shell = context.shell;

        /* ----- 基础信息 ----- */
        var nameInput = shell.querySelector('#edit-name');
        var tagInput = shell.querySelector('#edit-tag');
        var weightInput = shell.querySelector('#edit-weight');
        var contentInput = shell.querySelector('#edit-content');
        var contentCounter = shell.querySelector('#edit-content-counter');
        if (nameInput) nameInput.value = node.name;
        if (tagInput) tagInput.value = node.groupTag || '';
        if (weightInput) weightInput.value = String(node.weight);
        if (contentInput) {
          contentInput.value = node.content || '';
          if (contentCounter) contentCounter.textContent = String(contentInput.value.length);
          contentInput.addEventListener('input', function () {
            if (contentCounter) contentCounter.textContent = String(contentInput.value.length);
          });
        }

        // 掌握状态三色药丸（not_master / consolidate / master 明显区分）
        var pills = shell.querySelectorAll('#edit-status-pills .status-pill');
        function paintStatus() {
          for (var p = 0; p < pills.length; p++) {
            pills[p].classList.toggle('is-active', pills[p].getAttribute('data-status') === editStatus);
          }
        }
        for (var p = 0; p < pills.length; p++) {
          (function (pill) {
            pill.addEventListener('click', function () {
              editStatus = pill.getAttribute('data-status') || 'not_master';
              paintStatus();
            });
          })(pills[p]);
        }
        paintStatus();

        /* ----- 公式实时预览（独立 LaTeX 模块，异常捕获在模块内部） ----- */
        var formulaInput = shell.querySelector('#edit-formula');
        var preview = shell.querySelector('#edit-formula-preview');
        var formulaError = shell.querySelector('#edit-formula-error');
        function renderPreview() {
          if (!preview) return;
          var res = KS.Latex.renderFormula(preview, formulaInput ? formulaInput.value : '');
          if (formulaError) {
            if (res.error) {
              formulaError.textContent = res.error;
              formulaError.classList.remove('hidden');
            } else {
              formulaError.classList.add('hidden');
            }
          }
        }
        if (formulaInput) {
          formulaInput.value = node.formula || ''; // 预填已有公式（formula 字段隔离，仅作字符串回显）
          formulaInput.addEventListener('input', U.debounce(renderPreview, 300)); // 实时预览防抖
          // 常用高数模板一键填充
          var bar = KS.Latex.buildTemplateBar(function (tplName, latex) {
            formulaInput.value = latex;
            renderPreview();
            toast('info', '已填充模板：' + tplName + '，可自由改写。');
          });
          var barHost = shell.querySelector('#edit-template-bar');
          if (bar && barHost) barHost.appendChild(bar);
          renderPreview(); // 进入弹窗时先渲染已有公式
        }

        /* ----- 依赖关系（绑定 / 断开即时生效） ----- */
        var relList = shell.querySelector('#edit-rel-list');
        var relTarget = shell.querySelector('#edit-rel-target');
        var relBind = shell.querySelector('#btn-edit-rel-bind');
        function markDirty() { dirty.changed = true; }
        renderRelationEditor(relList, relTarget, galaxy.galaxyId, node, markDirty);

        if (relBind) {
          relBind.addEventListener('click', U.debounce(function () {
            if (!relTarget || !relTarget.value) {
              toast('warn', '当前没有可绑定的目标节点。');
              return;
            }
            var targetName = relTarget.selectedIndex >= 0
              ? relTarget.options[relTarget.selectedIndex].textContent : relTarget.value;
            try {
              var result = KS.Store.setRelation(galaxy.galaxyId, node.id, relTarget.value, 'bind');
              if (result.ok) {
                markDirty();
                toast('success', '已绑定依赖：' + node.name + ' → ' + targetName);
                if (result.cycleCount > 0) {
                  toast('warn', '检测到 ' + result.cycleCount +
                    ' 处依赖闭环（数据已保留，路径遍历将强制限深 25）。建议核对依赖方向。');
                }
                renderRelationEditor(relList, relTarget, galaxy.galaxyId, node, markDirty);
              } else {
                toast('error', result.reason || '绑定失败');
              }
            } catch (err) {
              E.report('edit-bind', err);
              toast('error', '绑定依赖发生异常，已记录。');
            }
          }, 200, { leading: true, trailing: false }));
        }

        /* ----- 删除（行内二次确认，防误触） ----- */
        var delBtn = shell.querySelector('#btn-edit-delete');
        if (delBtn) {
          delBtn.addEventListener('click', U.debounce(function () {
            if (delBtn.dataset.arm !== '1') {
              delBtn.dataset.arm = '1';
              delBtn.textContent = '确认删除？';
              toast('warn', '再次点击「确认删除」执行；系统会自动清理指向本知识点的悬空依赖。');
              return;
            }
            delBtn.disabled = true; // 一次性锁
            try {
              var result = KS.Store.removeKnowledge(galaxy.galaxyId, node.id);
              if (result.ok) {
                dirty.changed = true;
                if (result.removedRefs > 0) {
                  toast('info', '已自动清理 ' + result.removedRefs + ' 条悬空依赖引用。');
                }
                toast('success', '知识点「' + node.name + '」已删除。');
                closeModal(); // 触发 onClose 统一刷新场景
              } else {
                toast('error', result.reason || '删除失败');
                delBtn.disabled = false;
              }
            } catch (err) {
              E.report('edit-delete', err);
              toast('error', '删除知识点发生异常，已记录。');
              delBtn.disabled = false;
            }
          }, 250, { leading: true, trailing: false }));
        }

        /* ----- 保存 ----- */
        var saveBtn = shell.querySelector('#btn-edit-save');
        if (saveBtn) {
          saveBtn.addEventListener('click', function () {
            saveBtn.disabled = true; // 一次性锁：防双击重复提交
            try {
              var result = KS.Store.updateKnowledge(galaxy.galaxyId, node.id, {
                name: nameInput ? nameInput.value : '',
                content: contentInput ? contentInput.value : '',
                formula: formulaInput ? formulaInput.value : '',
                weight: weightInput ? Number(weightInput.value) : node.weight,
                status: editStatus,
                groupTag: tagInput ? tagInput.value : ''
              });
              if (result.ok) {
                dirty.changed = true;
                toast('success', '修改已保存。');
                closeModal(); // 触发 onClose 统一刷新场景与看板
              } else {
                toast('error', result.reason || '保存失败');
                saveBtn.disabled = false;
              }
            } catch (err) {
              E.report('edit-save', err);
              toast('error', '保存修改发生异常，已记录。');
              saveBtn.disabled = false;
            }
          });
        }
      },
      onClose: function () {
        // 编辑弹窗关闭统一收口：有过修改才重载（走唯一数据通道，保留当前视角）
        if (dirty.changed) {
          refreshArchiveUI();
          var activeId = KS.Store.getActiveGalaxyId();
          if (activeId) loadGalaxyToScene(activeId, { silent: true, keepCamera: true });
        }
      }
    });
  }

  /* =========================================================
     阶段四：智能萃取 · 独立预览缓冲区（UI 编排）
     - 纯逻辑在 KS.Extract（extract.js），本层只负责 DOM 渲染与事件编排
     - 生成 → 预览缓冲区（绝不落库）；合并 → KS.Extract.mergeToActive → Store.mergeKnowledge
     - 所有提交入口防抖 + 最小间隔拦截，防狂点造成数据错乱
     ========================================================= */

  function initExtractPanel() {
    if (!refs.btnExtractGenerate) return;
    var lastGenerateAt = 0;

    // 输入实时计数（maxlength 已在 HTML 层硬拦截超长输入）
    if (refs.inputExtractText && refs.extractCounter) {
      refs.inputExtractText.addEventListener('input', function () {
        refs.extractCounter.textContent = String(refs.inputExtractText.value.length);
      });
    }

    // 生成：300ms 防抖（前沿触发）+ 1500ms 最小间隔拦截（防短时间重复提交）
    refs.btnExtractGenerate.addEventListener('click', U.debounce(function () {
      var now = Date.now();
      if (now - lastGenerateAt < LIMITS.EXTRACT_GENERATE_MIN_INTERVAL) {
        toast('warn', '生成请求过于频繁，请稍候再试。');
        return;
      }
      lastGenerateAt = now;
      handleExtractGenerate();
    }, 300, { leading: true, trailing: false }));

    renderExtractPreview();
  }

  function handleExtractGenerate() {
    try {
      var raw = refs.inputExtractText ? refs.inputExtractText.value : '';
      var clean = KS.Extract.cleanText(raw);
      if (!clean) {
        toast('warn', '请输入要萃取的笔记原文（文本为空）。');
        return;
      }
      if (clean.length < LIMITS.MIN_EXTRACT_TEXT) {
        toast('warn', '原文过短（少于 ' + LIMITS.MIN_EXTRACT_TEXT + ' 字），无法生成有效初稿。');
        return;
      }

      // 风险检测：特殊符号占比过高在预览面板标红提醒（不阻断）
      var risk = KS.Extract.analyzeRisk(clean);
      if (refs.extractRisk) {
        if (risk.warning) {
          refs.extractRisk.textContent = '⚠ 特殊符号占比约 ' + Math.round(risk.ratio * 100) +
            '%，疑似乱码或非文本内容，请人工核对后再合并。';
          refs.extractRisk.classList.remove('hidden');
        } else {
          refs.extractRisk.classList.add('hidden');
        }
      }

      var r = KS.Extract.suggest(raw);
      if (!r.ok) {
        if (r.reason === 'too_short') toast('warn', '原文过短，无法生成有效初稿。');
        else if (r.reason === 'no_candidate') toast('warn', '未能从原文识别出候选知识点，请按「标题 / 要点」分行整理后重试。');
        else toast('error', '萃取过程发生异常，已记录，请查看调试面板。');
        return;
      }

      // 写入独立预览缓冲区（绝不触碰星系档案）
      KS.Extract.setPreview({ candidates: r.candidates, relations: r.relations, createdAt: Date.now() });
      for (var i = 0; i < r.warnings.length; i++) toast('warn', r.warnings[i]);
      toast('success', '已生成 ' + r.candidates.length + ' 个候选知识点、' + r.relations.length +
        ' 条初步依赖，进入预览缓冲区。');
      renderExtractPreview();
    } catch (err) {
      E.report('extract-generate', err);
      toast('error', '生成候选初稿发生异常，已记录。');
    }
  }

  function renderExtractPreview() {
    if (!refs.extractPreview || !refs.extractStateChip) return;
    var pv = KS.Extract.getPreview();
    var has = pv && Array.isArray(pv.candidates) && pv.candidates.length > 0;

    if (!has) {
      refs.extractStateChip.textContent = '待输入';
      refs.extractStateChip.className = 'chip chip-muted';
      refs.extractPreview.classList.add('hidden');
      refs.extractPreview.innerHTML = '';
      return;
    }

    refs.extractStateChip.textContent = '预览 ' + pv.candidates.length + ' 项';
    refs.extractStateChip.className = 'chip chip-accent';

    var host = refs.extractPreview;
    host.innerHTML = '';
    host.classList.remove('hidden');

    var relCount = Array.isArray(pv.relations) ? pv.relations.length : 0;

    // 头部：统计 + 操作按钮
    var head = document.createElement('div');
    head.className = 'extract-head';
    var info = document.createElement('div');
    info.className = 'extract-head-info';
    info.textContent = '候选 ' + pv.candidates.length + ' · 依赖 ' + relCount;
    var actions = document.createElement('div');
    actions.className = 'extract-head-actions';

    var mergeBtn = document.createElement('button');
    mergeBtn.type = 'button';
    mergeBtn.className = 'btn btn-primary btn-sm';
    mergeBtn.textContent = '确认合并';
    mergeBtn.setAttribute('data-tip', '把预览候选写入当前星系档案（执行 ID 去重与依赖归一化校验）');
    mergeBtn.addEventListener('click', U.debounce(handleExtractMerge, 300, { leading: true, trailing: false }));

    var clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-outline btn-sm';
    clearBtn.textContent = '清空预览';
    clearBtn.addEventListener('click', U.debounce(function () {
      KS.Extract.clearPreview();
      renderExtractPreview();
      toast('info', '预览缓冲区已清空，星系档案未受影响。');
    }, 200, { leading: true, trailing: false }));

    actions.appendChild(mergeBtn);
    actions.appendChild(clearBtn);
    head.appendChild(info);
    head.appendChild(actions);
    host.appendChild(head);

    // 候选卡片列表
    var list = document.createElement('div');
    list.className = 'extract-list';
    for (var i = 0; i < pv.candidates.length; i++) {
      list.appendChild(buildExtractCard(pv.candidates[i], pv));
    }
    host.appendChild(list);

    var note = document.createElement('div');
    note.className = 'boundary-note boundary-note--flat';
    note.textContent = '以上仅为初稿骨架：自动挖掘存在偏差，必须人工校对（可点击「编辑」修正名称、描述、依赖与公式），确认无误后再合并。';
    host.appendChild(note);
  }

  function buildExtractCard(c, pv) {
    var card = document.createElement('div');
    card.className = 'extract-card';

    var top = document.createElement('div');
    top.className = 'extract-card-top';
    var name = document.createElement('span');
    name.className = 'extract-card-name';
    name.textContent = c.name || '（未命名）';
    var tag = document.createElement('span');
    tag.className = 'extract-card-tag';
    tag.textContent = c.groupTag || '未分组';
    top.appendChild(name);
    top.appendChild(tag);

    var snippet = document.createElement('div');
    snippet.className = 'extract-card-snippet';
    snippet.textContent = U.truncate(c.content || '（无描述）', 90);

    var foot = document.createElement('div');
    foot.className = 'extract-card-foot';
    var relInfo = document.createElement('span');
    relInfo.className = 'extract-card-rel';
    var outs = (pv.relations || []).filter(function (r) { return r.from === c.tempId; });
    relInfo.textContent = '依赖 ' + outs.length + ' 项';

    var editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn-outline btn-sm';
    editBtn.textContent = '编辑';
    editBtn.addEventListener('click', function () { openExtractEditModal(c.tempId); });

    var delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger btn-sm';
    delBtn.textContent = '删除';
    delBtn.addEventListener('click', U.debounce(function () {
      var r = KS.Extract.removeCandidate(c.tempId);
      if (r.ok) {
        toast('info', '已删除候选「' + (c.name || '') + '」' +
          (r.removedRefs > 0 ? '，并清理 ' + r.removedRefs + ' 条相关依赖。' : '。'));
        renderExtractPreview();
      }
    }, 200, { leading: true, trailing: false }));

    foot.appendChild(relInfo);
    foot.appendChild(editBtn);
    foot.appendChild(delBtn);

    card.appendChild(top);
    card.appendChild(snippet);
    card.appendChild(foot);
    return card;
  }

  function handleExtractMerge() {
    try {
      var r = KS.Extract.mergeToActive();
      if (!r.ok) {
        toast('error', r.reason || '合并失败');
        return;
      }
      if (r.removedRefs > 0) toast('warn', '合并时剔除了 ' + r.removedRefs + ' 条悬空 / 非法依赖。');
      if (r.cycleCount > 0) toast('warn', '检测到 ' + r.cycleCount + ' 处依赖闭环（数据已保留，路径遍历将强制限深 25）。');
      if (r.warn) toast('warn', r.reason || '合并后知识点已超过软上限，建议拆分为多个科目星系。');
      toast('success', '已合并 ' + r.added + ' 个知识点到当前星系，预览缓冲区已清空。');
      refreshArchiveUI();
      var activeId = KS.Store.getActiveGalaxyId();
      if (activeId) loadGalaxyToScene(activeId, { silent: true }); // 新增节点，重置视角以呈现全貌
      renderExtractPreview();
    } catch (err) {
      E.report('extract-merge', err);
      toast('error', '合并发生异常，已记录。');
    }
  }

  /** 预览候选的依赖关系编辑器（操作独立预览缓冲区，非星系档案） */
  function renderExtractRelationEditor(listEl, selectEl, tempId, nameById) {
    if (!listEl || !selectEl) return;
    listEl.innerHTML = '';
    selectEl.innerHTML = '';

    var pv = KS.Extract.getPreview();
    if (!pv) return;
    var c = null;
    for (var i = 0; i < pv.candidates.length; i++) {
      if (pv.candidates[i].tempId === tempId) { c = pv.candidates[i]; break; }
    }
    if (!c) return;

    var rels = (pv.relations || []).filter(function (r) { return r.from === tempId; });
    if (rels.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'relation-empty';
      empty.textContent = '暂无依赖，可在下方选择候选建立依赖。';
      listEl.appendChild(empty);
    } else {
      for (var j = 0; j < rels.length; j++) {
        (function (targetId) {
          var row = document.createElement('div');
          row.className = 'relation-row';
          var nm = document.createElement('span');
          nm.className = 'relation-name';
          nm.textContent = '→ ' + (nameById[targetId] || targetId);
          var ub = document.createElement('button');
          ub.type = 'button';
          ub.className = 'btn btn-outline btn-sm';
          ub.textContent = '断开';
          ub.addEventListener('click', U.debounce(function () {
            var r = KS.Extract.setRelation(tempId, targetId, 'unbind');
            if (r.ok) renderExtractRelationEditor(listEl, selectEl, tempId, nameById);
            else toast('warn', r.reason || '断开失败');
          }, 200, { leading: true, trailing: false }));
          row.appendChild(nm);
          row.appendChild(ub);
          listEl.appendChild(row);
        })(rels[j].to);
      }
    }

    var outSet = Object.create(null);
    for (var k = 0; k < rels.length; k++) outSet[rels[k].to] = true;
    var optionCount = 0;
    for (var m = 0; m < pv.candidates.length; m++) {
      var cand = pv.candidates[m];
      if (cand.tempId === tempId || outSet[cand.tempId]) continue;
      var opt = document.createElement('option');
      opt.value = cand.tempId;
      opt.textContent = cand.name || '（未命名）';
      selectEl.appendChild(opt);
      optionCount += 1;
    }
    selectEl.disabled = optionCount === 0;
  }

  /** 编辑预览候选：名称 / 描述 / 分组 / 公式（预留）+ 依赖修正，全部只写预览缓冲区 */
  function openExtractEditModal(tempId) {
    var pv = KS.Extract.getPreview();
    if (!pv) return;
    var c = null;
    for (var i = 0; i < pv.candidates.length; i++) {
      if (pv.candidates[i].tempId === tempId) { c = pv.candidates[i]; break; }
    }
    if (!c) return;

    var nameById = Object.create(null);
    for (var j = 0; j < pv.candidates.length; j++) nameById[pv.candidates[j].tempId] = pv.candidates[j].name;

    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<label class="field-label" for="x-name">知识点名称（40 字以内）</label>' +
      '<input id="x-name" class="text-input" type="text" maxlength="40" />' +
      '<label class="field-label" style="margin-top:8px;" for="x-tag">分组标签（16 字以内）</label>' +
      '<input id="x-tag" class="text-input" type="text" maxlength="16" />' +
      '<label class="field-label" style="margin-top:8px;" for="x-content">知识描述（' + LIMITS.MAX_CONTENT_LENGTH + ' 字以内）</label>' +
      '<textarea id="x-content" class="text-area" rows="3" maxlength="' + LIMITS.MAX_CONTENT_LENGTH + '"></textarea>' +
      '<label class="field-label" style="margin-top:8px;" for="x-formula">公式（预留 · 隔离字段，不参与关联挖掘）</label>' +
      '<input id="x-formula" class="text-input latex-input" type="text" maxlength="' + LIMITS.MAX_FORMULA_LENGTH + '" placeholder="输入 LaTeX（可留空）" />' +
      '<div class="relation-list" id="x-rel-list" style="margin-top:10px;"></div>' +
      '<div class="relation-edit-row">' +
        '<select id="x-rel-target" class="galaxy-select" aria-label="选择依赖目标"></select>' +
        '<button type="button" class="btn btn-outline btn-sm" id="x-rel-bind">绑定依赖</button>' +
      '</div>' +
      '<div class="boundary-note boundary-note--flat">修正的是预览缓冲区中的候选，合并前不会写入星系档案。</div>';

    openModal({
      title: '编辑候选 · ' + (c.name || '未命名'),
      wide: true,
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>取消</button>' +
        '<button type="button" class="btn btn-primary" id="x-save">保存</button>',
      onMount: function (context) {
        var shell = context.shell;
        var nameInput = shell.querySelector('#x-name');
        var tagInput = shell.querySelector('#x-tag');
        var contentInput = shell.querySelector('#x-content');
        var formulaInput = shell.querySelector('#x-formula');
        if (nameInput) nameInput.value = c.name;
        if (tagInput) tagInput.value = c.groupTag || '';
        if (contentInput) contentInput.value = c.content || '';
        if (formulaInput) formulaInput.value = c.formula || '';

        var relList = shell.querySelector('#x-rel-list');
        var relTarget = shell.querySelector('#x-rel-target');
        var relBind = shell.querySelector('#x-rel-bind');
        renderExtractRelationEditor(relList, relTarget, c.tempId, nameById);

        if (relBind) {
          relBind.addEventListener('click', U.debounce(function () {
            if (!relTarget || !relTarget.value) {
              toast('warn', '当前没有可绑定的候选。');
              return;
            }
            var targetName = nameById[relTarget.value] || relTarget.value;
            var r = KS.Extract.setRelation(c.tempId, relTarget.value, 'bind');
            if (r.ok) {
              toast('success', '已绑定依赖：' + c.name + ' → ' + targetName);
              if (r.cycleCount > 0) toast('warn', '检测到 ' + r.cycleCount + ' 处依赖闭环，建议核对方向。');
              renderExtractRelationEditor(relList, relTarget, c.tempId, nameById);
            } else {
              toast('error', r.reason || '绑定失败');
            }
          }, 200, { leading: true, trailing: false }));
        }

        var saveBtn = shell.querySelector('#x-save');
        if (saveBtn) {
          saveBtn.addEventListener('click', function () {
            saveBtn.disabled = true;
            var name = nameInput ? nameInput.value : '';
            if (!name.trim()) {
              toast('warn', '名称不能为空。');
              saveBtn.disabled = false;
              return;
            }
            var ok = KS.Extract.updateCandidate(c.tempId, {
              name: name,
              content: contentInput ? contentInput.value : '',
              groupTag: tagInput ? tagInput.value : '',
              formula: formulaInput ? formulaInput.value : ''
            });
            if (ok) {
              toast('success', '候选已更新（仍在预览缓冲区）。');
              closeModal();
              renderExtractPreview();
            } else {
              toast('error', '更新失败，已记录。');
              saveBtn.disabled = false;
            }
          });
        }
      }
    });
  }

  /* ------------------------- 降级 / 调试 ------------------------- */

  function setSceneFallback(visible, message) {
    if (!refs.sceneFallback) return;
    refs.sceneFallback.classList.toggle('hidden', visible !== true);
    if (message && refs.sceneFallbackMsg) refs.sceneFallbackMsg.textContent = String(message);
  }

  function showFatal(title, message, detail) {
    if (!refs.fatalOverlay) return;
    if (refs.fatalTitle) refs.fatalTitle.textContent = title || '系统初始化失败';
    if (refs.fatalMessage) refs.fatalMessage.textContent = message || '页面未能正常启动。';
    if (refs.fatalDetail) refs.fatalDetail.textContent = detail || '';
    refs.fatalOverlay.classList.remove('hidden');
  }

  function toggleDebugPanel(force) {
    if (!refs.debugPanel) return;
    var show = typeof force === 'boolean'
      ? force
      : refs.debugPanel.classList.contains('hidden');
    refs.debugPanel.classList.toggle('hidden', !show);
    var btn = $('btn-debug');
    if (btn) btn.setAttribute('aria-pressed', show ? 'true' : 'false');
    if (show) updateStorageInfo();
  }

  /* =========================================================
     阶段五 · 原始数据结构查看 + 发布模式
     - 原始数据视图：把内存中的结构做只读快照后展示，便于答辩现场排查 / 回归核验
     - 发布模式：?publish=1 隐藏调试入口，答辩时界面更干净
     ========================================================= */

  function openRawDataView() {
    try {
      var snapshot = {
        version: CONFIG.VERSION,
        build: CONFIG.BUILD,
        generatedAt: new Date().toISOString(),
        storage: KS.Storage.status(),
        store: KS.Store.debugInfo(),
        activeGalaxy: KS.Store.getActiveGalaxy(),
        galaxyList: KS.Store.listGalaxies()
      };
      var text = '';
      try { text = JSON.stringify(snapshot, null, 2); }
      catch (err) { text = '[无法序列化] ' + String(err); }

      var wrap = document.createElement('div');
      var pre = document.createElement('pre');
      pre.className = 'raw-data-pre';
      pre.textContent = String(text).slice(0, 60000); // 截断，防异常数据撑爆弹窗
      wrap.appendChild(pre);

      var note = document.createElement('div');
      note.className = 'boundary-note';
      note.textContent = '以下为当前浏览器内存中的原始结构（只读快照）。用于答辩现场排查与结构核验；发布 / 答辩时追加 ?publish=1 可隐藏调试入口。';
      wrap.appendChild(note);

      openModal({
        title: '原始数据结构',
        wide: true,
        bodyNode: wrap,
        footerHtml:
          '<button type="button" class="btn btn-outline" data-modal-close>关闭</button>' +
          '<button type="button" class="btn btn-primary" id="btn-raw-copy">复制 JSON</button>',
        onMount: function (context) {
          var copyBtn = context.shell.querySelector('#btn-raw-copy');
          if (copyBtn) {
            copyBtn.addEventListener('click', function () {
              fallbackCopy();
            });
          }
          function fallbackCopy() {
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function () {
                  toast('success', '已复制原始数据结构到剪贴板。');
                }, function () { legacyCopy(); });
              } else {
                legacyCopy();
              }
            } catch (err) {
              E.report('raw-copy', err);
              legacyCopy();
            }
          }
          function legacyCopy() {
            try {
              var ta = document.createElement('textarea');
              ta.value = text;
              document.body.appendChild(ta);
              ta.select();
              document.execCommand('copy');
              document.body.removeChild(ta);
              toast('success', '已复制原始数据结构到剪贴板。');
            } catch (err2) {
              toast('error', '复制失败，请手动选择弹窗内文本复制。');
            }
          }
        }
      });
    } catch (err) {
      E.report('raw-data-view', err);
      toast('error', '生成原始数据结构视图失败，已记录。');
    }
  }

  /** 阶段五：发布 / 演示模式 —— 隐藏调试入口（同时关闭已打开的调试面板） */
  function setPublishMode(on) {
    document.body.classList.toggle('publish-mode', on === true);
    if (on === true) {
      try { toggleDebugPanel(false); } catch (err) { /* ignore */ }
    }
  }

  /** 调试入口默认隐藏，仅 ?debug=1 时显示（切 body.debug-enabled 类，CSS 控制显隐） */
  function setDebugEntry(on) {
    document.body.classList.toggle('debug-enabled', on === true);
  }

  /* =========================================================
     阶段六 · 自测闯关（彩蛋占位模块）
     - 仅读取冻结预置题库，纯本地作答即时判分
     - 作答结果不落库、不参与掌握进度统计；自动出题为预留方向
     - 所有动态文本一律 textContent 写入，避免 HTML 注入
     ========================================================= */
  var quizState = {
    quiz: null,
    questions: [],
    total: 0,
    current: 0,
    correct: 0,
    streak: 0,
    answeredCount: 0,
    answers: [],
    shuffle: [],
    categoryOf: {},
    categoryStats: {},
    tagStats: {},
    reportRendered: false,
    fallbackNotice: ''
  };

  /* ---------- 题库选择与确定性洗牌（模块级纯函数，禁止 Math.random） ---------- */

  function quizHashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
      h = h >>> 0;
    }
    return h >>> 0;
  }

  function quizMakeRng(seed) {
    var state = (seed >>> 0) || 1;
    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  /** Fisher–Yates 洗牌：同一题目 id 永远得到同一顺序 */
  function quizShuffleIndices(count, seed) {
    var order = [];
    for (var i = 0; i < count; i++) order.push(i);
    var rng = quizMakeRng(seed);
    for (var j = order.length - 1; j > 0; j--) {
      var k = Math.floor(rng() * (j + 1));
      var tmp = order[j];
      order[j] = order[k];
      order[k] = tmp;
    }
    return order;
  }

  function quizGetLibrary(id) {
    try {
      return KS.Quiz && typeof KS.Quiz.get === 'function' ? KS.Quiz.get(id) : null;
    } catch (err) {
      E.report('quiz-get', err);
      return null;
    }
  }

  /** 当前生效题库 id：显式解析结果优先，未绑定 / 绑定失效时才回落到配置的示例题库 */
  function quizEffectiveLibraryId() {
    var resolved = null;
    try { resolved = quizResolveLibraryId(); } catch (err) { resolved = null; }
    return resolved || ((CONFIG.QUIZ && (CONFIG.QUIZ.FALLBACK_ID || CONFIG.QUIZ.PACK_ID)) || '');
  }

  /** 初始化测验入口旁的题库绑定下拉与清理按钮 */
  function initQuizBinding() {
    var select = refs.quizBindSelect;
    if (select) {
      select.innerHTML = '';
      var noneOpt = document.createElement('option');
      noneOpt.value = '';
      noneOpt.textContent = '（不绑定）';
      select.appendChild(noneOpt);

      var libs = KS.Quiz && typeof KS.Quiz.list === 'function' ? KS.Quiz.list() : [];
      for (var i = 0; i < libs.length; i++) {
        var opt = document.createElement('option');
        opt.value = libs[i].id;
        opt.textContent = libs[i].name + '（' + libs[i].questionCount + ' 题）';
        select.appendChild(opt);
      }

      if (refs.btnQuizBind) {
        refs.btnQuizBind.addEventListener('click', function () {
          try { bindQuizToActiveGalaxy(); } catch (err) {
            E.report('quiz-bind-click', err);
            toast('error', '题库绑定异常，已记录。');
          }
        });
      }
    }

    if (refs.btnQuizCleanStats) {
      refs.btnQuizCleanStats.addEventListener('click', function () {
        try { cleanCrossLibraryQuizStats(); } catch (err) {
          E.report('quiz-clean-stats-click', err);
          toast('error', '作答记录清理异常，已记录。');
        }
      });
    }

    updateQuizBindUI();
  }

  /** 刷新绑定状态与「作答记录 N 条 / 跨题库 K 条」提示（只读，不写库） */
  function updateQuizBindUI() {
    var galaxy = null;
    try { galaxy = KS.Store.getActiveGalaxy(); } catch (err) { galaxy = null; }
    var boundId = galaxy && galaxy.meta && typeof galaxy.meta.quizPackId === 'string'
      ? galaxy.meta.quizPackId
      : '';

    if (refs.quizBindSelect) {
      refs.quizBindSelect.disabled = !galaxy;
      // 绑定 id 已失效（下拉里没有对应 option）时补一个临时选项并选中，避免显示成「未绑定」
      if (galaxy && boundId) {
        var hasBoundOption = false;
        for (var oi = 0; oi < refs.quizBindSelect.options.length; oi++) {
          if (refs.quizBindSelect.options[oi].value === boundId) { hasBoundOption = true; break; }
        }
        if (!hasBoundOption) {
          var staleOpt = document.createElement('option');
          staleOpt.value = boundId;
          staleOpt.textContent = '已失效 · ' + boundId;
          refs.quizBindSelect.appendChild(staleOpt);
        }
      }
      refs.quizBindSelect.value = galaxy ? boundId : '';
    }
    if (refs.btnQuizBind) refs.btnQuizBind.disabled = !galaxy;

    var hint = '';
    if (!galaxy) {
      hint = '当前没有激活星系：请先在档案馆新建或导入星系，再绑定题库。';
    } else if (boundId) {
      var lib = quizGetLibrary(boundId);
      hint = lib
        ? '已绑定题库：' + lib.name + '（' + lib.questions.length + ' 题）'
        : '绑定的题库「' + boundId + '」不存在，闯关将回退示例题库。';
    } else {
      hint = '未绑定题库：闯关将使用示例题库，并在开始时明确提示。';
    }
    if (refs.quizBindHint) refs.quizBindHint.textContent = hint;

    // 阶段2：档案卡补「题库绑定状态」行，口径与测验入口完全一致（同一 boundId / quizGetLibrary）
    if (refs.galaxyKvQuiz) {
      if (!galaxy) {
        refs.galaxyKvQuiz.textContent = '—';
      } else if (boundId) {
        var kvLib = quizGetLibrary(boundId);
        refs.galaxyKvQuiz.textContent = kvLib ? '已绑定 · ' + kvLib.name : '绑定失效';
      } else {
        refs.galaxyKvQuiz.textContent = '未绑定（示例题库）';
      }
    }

    if (refs.quizStatsHint) {
      var keepId = quizEffectiveLibraryId();
      var keepLib = quizGetLibrary(keepId);
      var stat = null;
      try { stat = KS.Store.countCrossLibraryQuizStats(keepId); } catch (err) { stat = null; }
      if (!stat) {
        refs.quizStatsHint.textContent = '';
      } else {
        refs.quizStatsHint.textContent = '本地作答记录 ' + stat.total + ' 条，其中跨题库 ' + stat.cross + ' 条' +
          (keepLib ? '（对照题库：' + keepLib.name + '）' : '');
      }
    }
  }

  /** 把下拉选择显式写回当前星系（空值 = 解绑），并立即持久化 */
  function bindQuizToActiveGalaxy() {
    var galaxy = null;
    try { galaxy = KS.Store.getActiveGalaxy(); } catch (err) { galaxy = null; }
    if (!galaxy) {
      toast('warn', '当前没有激活星系，请先新建或导入星系。');
      return;
    }
    var selected = refs.quizBindSelect ? refs.quizBindSelect.value : '';
    var result = KS.Store.setGalaxyQuizPackId(galaxy.galaxyId, selected);
    if (!result.ok) {
      toast('error', '题库绑定失败：' + (result.reason || '未知原因'));
      return;
    }
    var lib = result.quizPackId ? quizGetLibrary(result.quizPackId) : null;
    toast('success', lib
      ? '已将当前星系绑定到题库「' + lib.name + '」'
      : '已解除当前星系的题库绑定');
    refreshArchiveUI();
  }

  /** 一次性清理不属于当前生效题库的跨题库作答记录（清理条数用 toast 明示） */
  function cleanCrossLibraryQuizStats() {
    var keepId = quizEffectiveLibraryId();
    var result = KS.Store.cleanupCrossLibraryQuizStats(keepId);
    toast(result.removed > 0 ? 'success' : 'info',
      '清理 ' + result.removed + ' 条跨题库记录（' + result.before + ' → ' + result.after + '）');
    refreshArchiveUI();
  }

  /**
   * 解析当前星系应使用的题库 id（只保留两条显式路径，绝不猜测）：
   * 1) 当前场景直接加载预置包时，Loader 摘要 id 命中 CONFIG.QUIZ.BY_PACK；
   * 2) 星系档案显式绑定的 meta.quizPackId（用户在测验入口旁选择后写回并持久化）。
   * 两条都取不到 → 返回 null，由调用方回落示例题库并明确告知用户，禁止静默冒充配套题库。
   */
  function quizResolveLibraryId() {
    var map = (CONFIG.QUIZ && CONFIG.QUIZ.BY_PACK) || {};

    try {
      var summary = KS.Loader && typeof KS.Loader.getSummary === 'function' ? KS.Loader.getSummary() : null;
      if (summary && summary.id && map[summary.id]) return map[summary.id];
    } catch (err) { /* ignore */ }

    try {
      var galaxy = KS.Store && typeof KS.Store.getActiveGalaxy === 'function' ? KS.Store.getActiveGalaxy() : null;
      var boundId = galaxy && galaxy.meta && typeof galaxy.meta.quizPackId === 'string'
        ? galaxy.meta.quizPackId
        : '';
      // 绑定 id 必须能解析到真实题库，否则视为未绑定（不把脏引用冒充成配套）
      if (boundId && quizGetLibrary(boundId)) return boundId;
    } catch (err2) { /* ignore */ }

    return null;
  }

  /** 按 nodeId / 考点名在当前场景与星系档案中定位知识点 */
  function quizFindKnowledge(nodeId, tagName) {
    var node = null;
    var related = [];

    try {
      var entries = KS.Loader && typeof KS.Loader.getEntries === 'function' ? KS.Loader.getEntries() : [];
      for (var i = 0; i < entries.length; i++) {
        if (entries[i] && entries[i].data && entries[i].data.id === nodeId) {
          node = entries[i].data;
          break;
        }
      }
      if (node && typeof KS.Loader.getRelated === 'function') {
        related = KS.Loader.getRelated(node.id);
      }
    } catch (err) {
      node = null;
    }

    if (!node) {
      // 星系复制 / 导入后 id 会重新生成，退回按考点名匹配（tag 与知识点名称一致）
      try {
        var galaxy = KS.Store.getActiveGalaxy();
        var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
        for (var j = 0; j < list.length; j++) {
          if (list[j] && (list[j].id === nodeId || (tagName && list[j].name === tagName))) {
            node = list[j];
            break;
          }
        }
        if (node) {
          var nameMap = {};
          for (var m = 0; m < list.length; m++) nameMap[list[m].id] = list[m].name;
          var relIds = Array.isArray(node.relationIds) ? node.relationIds : [];
          for (var r = 0; r < relIds.length; r++) {
            if (nameMap[relIds[r]]) related.push(nameMap[relIds[r]]);
          }
        }
      } catch (err2) {
        node = null;
      }
    }

    return { node: node, related: related };
  }

  function quizJumpToKnowledge(nodeId, tagName) {
    var found = quizFindKnowledge(nodeId, tagName);
    if (!found.node) {
      toast('warn', '未找到「' + (tagName || nodeId || '该') + '」对应的知识点，可能已从当前星系中移除。');
      return;
    }
    // 静默关闭闯关弹窗后再打开详情，保证任意时刻只有一个弹窗
    closeModal(true);
    openDetail(found.node, { related: found.related, packName: '当前场景知识点', fromQuiz: true });
  }

  function quizOptionLetter(index) {
    return 'ABCDEFGH'.charAt(index) || String(index + 1);
  }

  /** 只读轮次快照（冒烟回归核验用）：返回当前轮题目引用、题量、覆盖节点数与题库不足标注；无会话返回 null */
  function getQuizRoundSnapshot() {
    if (!quizState || !quizState.quiz) return null;
    return {
      questions: quizState.questions.slice(),
      total: quizState.total,
      nodeCount: quizState.nodeCount,
      insufficient: quizState.insufficient
    };
  }

  /** 打开自测闯关弹窗（单例，重复打开会先销毁旧弹窗） */
  /** 解析当前星系配套题库，返回 {quiz, questions, usedFallback}；无可选题库返回 null */
  function quizResolveQuestions() {
    var fallbackId = (CONFIG.QUIZ && (CONFIG.QUIZ.FALLBACK_ID || CONFIG.QUIZ.PACK_ID)) || '';
    var resolvedId = null;
    try {
      resolvedId = quizResolveLibraryId();
    } catch (err) {
      E.report('quiz-resolve', err);
      resolvedId = null;
    }

    var quiz = quizGetLibrary(resolvedId || fallbackId);
    var usedFallback = !resolvedId;
    if (!quiz && resolvedId && resolvedId !== fallbackId) {
      quiz = quizGetLibrary(fallbackId);
      usedFallback = true;
    }

    if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) return null;

    var questions = [];
    for (var qi = 0; qi < quiz.questions.length; qi++) {
      var candidate = quiz.questions[qi];
      if (candidate && Array.isArray(candidate.options) && candidate.options.length > 0) {
        questions.push(candidate);
      }
    }
    if (questions.length === 0) return null;
    return { quiz: quiz, questions: questions, usedFallback: usedFallback, resolvedId: resolvedId };
  }

  /**
   * 只读归属快照（冒烟回归核验用）：
   * resolvedId 为 null 表示两条显式路径都没取到（此时 usedFallback 必为 true）。
   */
  function getQuizResolveSnapshot() {
    var resolved = quizResolveQuestions();
    if (!resolved) return null;
    var ids = [];
    for (var i = 0; i < resolved.questions.length; i++) {
      if (resolved.questions[i] && resolved.questions[i].id) ids.push(resolved.questions[i].id);
    }
    return {
      resolvedId: resolved.resolvedId,
      quizId: resolved.quiz.id,
      usedFallback: resolved.usedFallback,
      questionCount: resolved.questions.length,
      questionIds: ids
    };
  }

  /** 按知识点（nodeId 或考点名）过滤题目 */
  function quizQuestionsForNode(questions, nodeId, nodeName) {
    // 第4阶段补强：统一走 Store 四层归属（节点 id → sourceId → 归一化 tag → 静默跳过），
    // 同名节点歧义时整层禁用，杜绝「随便配一个」式错配
    try {
      var matched = KS.Store.matchQuizQuestionsForNode(questions, nodeId);
      if (matched.length > 0) return matched;
      // Store 层无法归属（如冻结预置包场景无激活星系）时退回原双层精确匹配，保证「练这一节」仍可用
    } catch (err) {
      E.report('quiz-match-node', err);
    }
    return questions.filter(function (q) {
      return q.nodeId === nodeId || q.tag === nodeName;
    });
  }

  /** 按章节（分组标签）过滤题目：题目 nodeId / tag 命中该章节内知识点即算 */
  function quizQuestionsForChapter(questions, chapter, galaxy) {
    var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
    var nameSet = Object.create(null);
    var idSet = Object.create(null);
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if ((n.groupTag || '未分组') !== chapter) continue;
      if (n.name) nameSet[n.name] = true;
      idSet[n.id] = true;
    }
    return questions.filter(function (q) {
      return nameSet[q.tag] || idSet[q.nodeId];
    });
  }

  /** 初始化一次闯关会话（仅内存，绝不持久化）。
   *  本轮覆盖节点数 / 题库不足标注一律从数据派生，不写死题量。 */
  function quizInitSession(quiz, questions, fallbackNotice) {
    // 章节名优先取题目自带 category，其次从配套预置包的节点分类回填
    var categoryMap = {};
    try {
      var pack = KS.Packs && typeof KS.Packs.get === 'function' ? KS.Packs.get(quiz.packId) : null;
      if (pack && Array.isArray(pack.nodes)) {
        for (var pn = 0; pn < pack.nodes.length; pn++) {
          if (pack.nodes[pn] && pack.nodes[pn].id) categoryMap[pack.nodes[pn].id] = pack.nodes[pn].category;
        }
      }
    } catch (err) { /* ignore */ }

    // 第1阶段：本轮覆盖节点数（key 派生规则与抽题引擎一致）
    var nodeSet = Object.create(null);
    for (var nc = 0; nc < questions.length; nc++) {
      var nq = questions[nc];
      if (!nq) continue;
      nodeSet[nq.nodeId || nq.tag || nq.id] = true;
    }

    quizState = {
      quiz: quiz,
      questions: questions,
      fallbackNotice: fallbackNotice || '',
      total: questions.length,
      nodeCount: Object.keys(nodeSet).length,                        // 本轮覆盖节点数
      insufficient: questions.length < CONFIG.QUIZ.ROUND_SIZE,       // 可用题目不足一轮题量
      current: 0,
      correct: 0,
      streak: 0,
      answeredCount: 0,
      answers: [],
      shuffle: [],
      categoryOf: {},
      categoryStats: {},
      tagStats: {},
      reportRendered: false
    };

    for (var si = 0; si < questions.length; si++) {
      var sq = questions[si];
      var order = quizShuffleIndices(sq.options.length, quizHashSeed(String(sq.id || ('q' + si))));
      var mappedAnswer = order.indexOf(sq.answer);
      if (mappedAnswer < 0) mappedAnswer = 0;
      quizState.shuffle[si] = { order: order, mappedAnswer: mappedAnswer };
      quizState.categoryOf[sq.id] = sq.category || categoryMap[sq.nodeId] || '未分类';
    }
  }

  /** 打开自测闯关弹窗（单例，重复打开会先销毁旧弹窗）。
   *  options.filter: { type:'node', nodeId, nodeName } 或 { type:'chapter', chapter } 只出对应范围题目；
   *  options.restore:true 复用上次会话（返回闯关），保持原题号与已答状态。 */
  function openQuiz(options) {
    var opts = options || {};

    if (opts.restore === true && quizState && quizState.quiz) {
      quizRenderStage();
      return;
    }

    var resolved = quizResolveQuestions();
    if (!resolved) {
      toast('warn', '预置自测题暂不可用，请刷新页面后重试。');
      return;
    }
    if (resolved.resolvedId === null) {
      // 空态：该星系从未绑定题库，不冒充任何示例题库
      // 空态：清空可能残留的上一轮闯关会话，避免跨星系串题
      quizState.quiz = null;
      quizState.questions = [];
      quizState.total = 0;
      quizState.current = 0;
      quizState.correct = 0;
      quizState.streak = 0;
      quizState.answeredCount = 0;
      quizState.answers = [];
      quizState.shuffle = [];
      quizState.categoryOf = {};
      quizState.categoryStats = {};
      quizState.tagStats = {};
      quizState.reportRendered = false;
      quizState.fallbackNotice = '';
      openModal({
        title: '该星系暂无配套题库',
        bodyHtml: '<p class="modal-lead">当前星系的题库为预置内容，尚未绑定。可到「星系档案馆 → 绑定题库」选择已有题库，或切换到内置「高等数学 · 一元微积分」星系，体验 72 道配套自测。</p>',
        footerHtml: '<button type="button" class="btn btn-primary" data-modal-close>我知道了</button>'
      });
      return;
    } else if (resolved.usedFallback) {
      // 绑定 / 摘要指向的题库不存在或为空：同样明示回落
      toast('warn', (CONFIG.QUIZ && CONFIG.QUIZ.FALLBACK_TOAST) || '当前星系暂无配套题库，已回落到示例题库');
    }
    var noticeText = resolved.resolvedId === null
      ? '本星系未绑定题库，本轮使用示例题库「' + resolved.quiz.name + '」'
      : (resolved.usedFallback ? '本星系绑定的题库不可用，本轮回落到示例题库「' + resolved.quiz.name + '」' : '');

    var questions = resolved.questions;
    if (opts.filter) {
      var galaxy = KS.Store.getActiveGalaxy();
      if (opts.filter.type === 'node') {
        questions = quizQuestionsForNode(questions, opts.filter.nodeId, opts.filter.nodeName);
      } else if (opts.filter.type === 'chapter') {
        questions = quizQuestionsForChapter(questions, opts.filter.chapter, galaxy);
      }
      if (questions.length === 0) {
        toast('warn', '该范围暂无配套自测题。');
        return;
      }
    }

    // 第1阶段：分层抽题引擎——默认一轮只抽 CONFIG.QUIZ.ROUND_SIZE 题，节点维度轮转保证覆盖；
    // 候选不足一轮题量时引擎自动按实际数量出题（insufficient 标注），不报错
    try {
      var round = KS.Store.selectQuizRound(questions, {});
      if (round && Array.isArray(round.picked) && round.picked.length > 0) {
        questions = round.picked;
      }
    } catch (err) {
      E.report('quiz-select-round', err); // 抽题异常时退回全量出题，不阻塞闯关
    }

    quizInitSession(resolved.quiz, questions, noticeText);
    quizRenderStage();
  }

  function quizRenderStage() {
    /* -------- 关卡式界面骨架 -------- */
    var wrap = document.createElement('div');
    wrap.className = 'quiz-stage';

    var lead = document.createElement('p');
    lead.className = 'quiz-lead';
    lead.textContent = '本轮 ' + quizState.total + ' 题' + (quizState.insufficient ? '（题库不足）' : '') +
      ' · 覆盖 ' + quizState.nodeCount + ' 个节点，逐关作答；每题作答后展开完整详解。' +
      '作答次数会累计到本地作答记录，用于抽题权重与掌握建议；掌握状态仍由你手动维护。';
    wrap.appendChild(lead);

    // 回落提示：弹窗内可见地告诉用户本轮使用的是示例题库（toast 会消失，这里常驻）
    if (quizState.fallbackNotice) {
      var noticeEl = document.createElement('p');
      noticeEl.className = 'quiz-lead quiz-lead--warn';
      noticeEl.textContent = quizState.fallbackNotice;
      wrap.appendChild(noticeEl);
    }

    var hud = document.createElement('div');
    hud.className = 'quiz-hud';
    var progressEl = document.createElement('span');
    progressEl.className = 'quiz-hud-item quiz-hud-progress';
    var scoreEl = document.createElement('span');
    scoreEl.className = 'quiz-hud-item quiz-hud-score';
    scoreEl.id = 'quiz-score';
    var streakEl = document.createElement('span');
    streakEl.className = 'quiz-hud-item quiz-hud-streak';
    hud.appendChild(progressEl);
    hud.appendChild(scoreEl);
    hud.appendChild(streakEl);
    wrap.appendChild(hud);

    var cardEl = document.createElement('div');
    cardEl.className = 'quiz-item quiz-question-card';
    wrap.appendChild(cardEl);

    var feedbackEl = document.createElement('div');
    feedbackEl.className = 'quiz-feedback-host';
    wrap.appendChild(feedbackEl);

    var nav = document.createElement('div');
    nav.className = 'quiz-nav';
    var prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn-ghost quiz-prev';
    prevBtn.textContent = '上一关';
    var nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn btn-primary quiz-next';
    nextBtn.textContent = '下一关';
    nav.appendChild(prevBtn);
    nav.appendChild(nextBtn);
    wrap.appendChild(nav);

    var reportHost = document.createElement('div');
    reportHost.className = 'quiz-report-host';
    wrap.appendChild(reportHost);

    var optionsEl = null;

    function updateHud() {
      progressEl.textContent = '第 ' + (quizState.current + 1) + ' / ' + quizState.total + ' 关';
      scoreEl.textContent = quizState.correct + ' / ' + quizState.total;
      streakEl.textContent = '连击 ' + quizState.streak;
    }

    /** 构建一个「标题 + 正文」的详解区块 */
    function makeFeedbackBlock(title, text) {
      var block = document.createElement('div');
      block.className = 'quiz-feedback-block';
      var head = document.createElement('p');
      head.className = 'quiz-feedback-title';
      head.textContent = title;
      var body = document.createElement('p');
      body.className = 'quiz-feedback-text';
      body.textContent = text;
      block.appendChild(head);
      block.appendChild(body);
      return block;
    }

    /** 逐项解析列表：按界面洗牌后的顺序展示，并回填原始选项下标 */
    function makeExplainList(q, sh) {
      var listEl = document.createElement('ul');
      listEl.className = 'quiz-explain-list';
      for (var di = 0; di < sh.order.length; di++) {
        var oi = sh.order[di];
        var item = document.createElement('li');
        item.className = 'quiz-explain-item';
        var explainText = '';
        if (Array.isArray(q.explain) && typeof q.explain[oi] === 'string') {
          explainText = q.explain[oi];
        } else {
          explainText = oi === q.answer
            ? '这是正确选项，理由见上方正确思路。'
            : '该选项与题干条件不符，理由见上方正确思路。';
        }
        item.textContent = quizOptionLetter(di) + '. ' + q.options[oi] + '：' + explainText;
        listEl.appendChild(item);
      }
      return listEl;
    }

    /** 渲染已作答状态（含四块详解，对错都完整展示） */
    function paintAnswer(ans) {
      var idx = quizState.current;
      var q = quizState.questions[idx];
      var sh = quizState.shuffle[idx];
      if (!q || !sh) return;

      var buttons = optionsEl ? optionsEl.querySelectorAll('.quiz-option') : [];
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].disabled = true;
        if (i === sh.mappedAnswer) buttons[i].classList.add('is-correct');
        else if (i === ans.displayIndex && !ans.correct) buttons[i].classList.add('is-wrong');
      }

      feedbackEl.textContent = '';

      var verdict = document.createElement('div');
      verdict.className = 'quiz-feedback-verdict ' + (ans.correct ? 'is-pass' : 'is-fail');
      verdict.textContent = ans.correct
        ? '回答正确'
        : '回答错误，正确答案是 ' + quizOptionLetter(sh.mappedAnswer) + '：' + q.options[q.answer];

      var whyBlock = makeFeedbackBlock('为什么对', q.why || '（暂无）');
      whyBlock.classList.add('quiz-why');

      var explainBlock = document.createElement('div');
      explainBlock.className = 'quiz-feedback-block quiz-explain';
      var explainTitle = document.createElement('p');
      explainTitle.className = 'quiz-feedback-title';
      explainTitle.textContent = '逐项解析';
      explainBlock.appendChild(explainTitle);
      explainBlock.appendChild(makeExplainList(q, sh));

      var trapBlock = makeFeedbackBlock('常见误区', q.trap || '（暂无）');
      trapBlock.classList.add('quiz-trap');

      var relatedBlock = document.createElement('div');
      relatedBlock.className = 'quiz-related';
      var relatedLabel = document.createElement('span');
      relatedLabel.className = 'quiz-related-label';
      relatedLabel.textContent = '关联知识点：';
      var relatedChip = document.createElement('button');
      relatedChip.type = 'button';
      relatedChip.className = 'quiz-related-chip';
      relatedChip.textContent = q.tag || q.nodeId || '查看知识点';
      relatedChip.addEventListener('click', function () {
        quizJumpToKnowledge(q.nodeId, q.tag);
      });
      relatedBlock.appendChild(relatedLabel);
      relatedBlock.appendChild(relatedChip);

      feedbackEl.appendChild(verdict);
      feedbackEl.appendChild(whyBlock);
      feedbackEl.appendChild(explainBlock);
      feedbackEl.appendChild(trapBlock);
      feedbackEl.appendChild(relatedBlock);
    }

    function renderQuestion() {
      var idx = quizState.current;
      var q = quizState.questions[idx];
      var sh = quizState.shuffle[idx];
      if (!q || !sh) return;

      cardEl.textContent = '';

      var head = document.createElement('div');
      head.className = 'quiz-item-head';
      var indexEl = document.createElement('span');
      indexEl.className = 'quiz-item-index';
      indexEl.textContent = '第 ' + (idx + 1) + ' 关';
      var levelEl = document.createElement('span');
      levelEl.className = 'quiz-level';
      levelEl.textContent = '难度 ' + (typeof q.level === 'number' ? q.level : 1) + ' / 3';
      var textEl = document.createElement('div');
      textEl.className = 'quiz-item-text';
      textEl.textContent = q.text || '';
      head.appendChild(indexEl);
      head.appendChild(levelEl);
      head.appendChild(textEl);

      optionsEl = document.createElement('div');
      optionsEl.className = 'quiz-options';

      for (var di = 0; di < sh.order.length; di++) {
        (function (displayIndex) {
          var originalIndex = sh.order[displayIndex];
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quiz-option';
          btn.textContent = q.options[originalIndex];
          btn.dataset.originalIndex = String(originalIndex);
          btn.dataset.displayIndex = String(displayIndex);
          btn.addEventListener('click', function () {
            handleAnswer(displayIndex);
          });
          optionsEl.appendChild(btn);
        })(di);
      }

      cardEl.appendChild(head);
      cardEl.appendChild(optionsEl);

      feedbackEl.textContent = '';
      var ans = quizState.answers[idx];
      if (ans) paintAnswer(ans);

      prevBtn.disabled = idx === 0;
      nextBtn.disabled = !ans;
      nextBtn.textContent = idx === quizState.total - 1 ? '提交答卷' : '下一关';
      updateHud();
    }

    function collectWrongItems() {
      var wrong = [];
      for (var i = 0; i < quizState.total; i++) {
        var ans = quizState.answers[i];
        if (ans && ans.correct === false) wrong.push({ index: i, ans: ans });
      }
      return wrong;
    }

    function rateOf(stat) {
      return stat && stat.total > 0 ? stat.correct / stat.total : 0;
    }

    function sortedWeakStats(stats) {
      var list = [];
      var keys = Object.keys(stats || {});
      for (var i = 0; i < keys.length; i++) {
        var st = stats[keys[i]];
        if (st && st.correct < st.total) {
          list.push({ name: keys[i], stat: st, rate: rateOf(st) });
        }
      }
      list.sort(function (a, b) {
        if (a.rate !== b.rate) return a.rate - b.rate;
        return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
      });
      return list;
    }

    /** 通用条形统计行（章节 / 考点共用） */
    function makeStatRow(labelText, stat, weak, onJump) {
      var rate = rateOf(stat);
      var row = document.createElement('div');
      row.className = 'quiz-tag-row';

      var head = document.createElement('div');
      head.className = 'quiz-tag-head';
      var nameEl = document.createElement('span');
      nameEl.className = 'quiz-tag-name';
      nameEl.textContent = labelText + ' · ' + stat.correct + '/' + stat.total;
      head.appendChild(nameEl);

      var pctEl = document.createElement('span');
      pctEl.className = 'quiz-tag-pct';
      pctEl.textContent = (rate * 100).toFixed(1) + '%';
      head.appendChild(pctEl);

      if (weak) {
        var weakEl = document.createElement('span');
        weakEl.className = 'quiz-tag-weak';
        weakEl.textContent = '薄弱';
        head.appendChild(weakEl);
      }
      if (typeof onJump === 'function') {
        var goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'btn btn-ghost btn-sm quiz-tag-jump';
        goBtn.textContent = '去看看';
        goBtn.addEventListener('click', onJump);
        head.appendChild(goBtn);
      }
      row.appendChild(head);

      var bar = document.createElement('div');
      bar.className = 'quiz-tag-bar';
      var fill = document.createElement('span');
      fill.className = 'quiz-tag-fill' + (weak ? ' is-weak' : '');
      fill.style.width = (rate * 100).toFixed(1) + '%';
      bar.appendChild(fill);
      row.appendChild(bar);
      return row;
    }

    function makeReportSection(title) {
      var section = document.createElement('section');
      section.className = 'quiz-report-section';
      var heading = document.createElement('h3');
      heading.className = 'quiz-report-title';
      heading.textContent = title;
      section.appendChild(heading);
      return section;
    }

    function buildSuggestions(wrongCount) {
      var out = [];
      var weakTags = sortedWeakStats(quizState.tagStats);
      var weakCats = sortedWeakStats(quizState.categoryStats);

      if (weakTags.length > 0) {
        var t = weakTags[0];
        var found = quizFindKnowledge(t.stat.nodeId, t.name);
        var relatedName = found.related && found.related.length > 0 ? found.related[0] : '';
        if (relatedName) {
          out.push('先补与该考点直接关联的「' + relatedName + '」，再回到「' + t.name + '」完成 2 道同类基础题。');
        } else {
          out.push('先复习「' + t.name + '」的定义与关键结论，再完成 2 道该考点的基础题。');
        }
      }

      if (weakCats.length >= 2) {
        out.push('本次「' + weakCats[0].name + '」与「' + weakCats[1].name +
          '」均有失分，建议按章节顺序先补第一处，再回头做另一处的错题。');
      } else if (weakCats.length === 1) {
        out.push('「' + weakCats[0].name + '」是本次失分最集中的章节，建议先重做该章错题，并整理一页核心公式。');
      }

      if (wrongCount > 0) {
        out.push('本次共 ' + wrongCount + ' 道错题，建议对照每题「逐项解析」说明错误选项的问题，再重做一遍本关。');
      } else {
        out.push('本次全部答对，可从本套题中挑 2 个高难度考点，尝试独立写出完整推理步骤。');
      }

      if (out.length < 2) {
        var allTags = Object.keys(quizState.tagStats || {});
        var focus = allTags.length > 0 ? allTags[0] : '本套题';
        out.push('建议口述「' + focus + '」的核心结论，并复述一道例题的完整解题步骤以巩固记忆。');
      }
      return out.slice(0, 4);
    }

    function renderReport() {
      var total = quizState.total;
      var correct = quizState.correct;
      var ratio = total > 0 ? correct / total : 0;
      var accuracy = (ratio * 100).toFixed(1);
      var stars = ratio < 0.6 ? 1 : (ratio < 0.8 ? 2 : 3);
      var pass = ratio >= 0.8;
      var starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);

      reportHost.textContent = '';
      var report = document.createElement('div');
      report.className = 'quiz-report';

      /* 1) 成绩总览 */
      var overview = makeReportSection('成绩总览');
      var scoreLine = document.createElement('p');
      scoreLine.className = 'quiz-report-score';
      scoreLine.textContent = '得分 ' + correct + ' / ' + total +
        ' · 正确率 ' + accuracy + '% · 星级 ' + starText;
      overview.appendChild(scoreLine);

      var rating = document.createElement('p');
      rating.className = 'quiz-report-rating ' + (pass ? 'is-pass' : 'is-fail');
      rating.textContent = pass ? '通关' : '未通关，可重打本关';
      overview.appendChild(rating);

      // 第1阶段：本轮小结（只报数，不自动改掌握状态；建议需在详情面板手动采纳）
      var involvedNodes = Object.keys(quizState.tagStats).length;
      var suggestMismatch = 0;
      var tagKeysForSummary = Object.keys(quizState.tagStats);
      for (var sm = 0; sm < tagKeysForSummary.length; sm++) {
        var smStat = quizState.tagStats[tagKeysForSummary[sm]];
        var smSuggestion = null;
        var smNode = null;
        try {
          smSuggestion = typeof KS.Store.suggestQuizStatus === 'function'
            ? KS.Store.suggestQuizStatus(smStat.nodeId) : null;
          smNode = quizFindKnowledge(smStat.nodeId, tagKeysForSummary[sm]).node;
        } catch (err) { smSuggestion = null; }
        if (smSuggestion && smNode && smNode.status !== smSuggestion) suggestMismatch += 1;
      }
      var roundSummary = document.createElement('p');
      roundSummary.className = 'quiz-report-score';
      roundSummary.textContent = '本轮小结：答对 ' + correct + ' / ' + total +
        ' · 涉及 ' + involvedNodes + ' 个节点 · 建议调整掌握状态 ' + suggestMismatch +
        ' 个（仅建议，需在知识点详情面板手动采纳）';
      overview.appendChild(roundSummary);

      var weakTags = sortedWeakStats(quizState.tagStats);
      var weakCats = sortedWeakStats(quizState.categoryStats);
      var commentText;
      if (ratio >= 0.9) {
        commentText = '评语：本套题正确率超过 90%，概念与计算都较扎实。下一步可挑战综合题与跨章节应用，尝试独立写出完整推理。';
      } else if (ratio >= 0.6) {
        var weakNames = weakTags.slice(0, 2).map(function (item) { return item.name; });
        commentText = '评语：整体掌握较好，但「' + (weakNames.join('」「') || '个别考点') +
          '」仍有失分，建议先回看这些考点的定义与例题，再重做错题。';
      } else {
        var baseName = weakCats.length > 0 ? weakCats[0].name : (weakTags.length > 0 ? weakTags[0].name : '基础章节');
        commentText = '评语：本次正确率不足 60%，「' + baseName +
          '」是主要基础缺口。建议从定义与基本公式补起，先做 2 道基础题，再回来看错题解析。';
      }
      var verdict = document.createElement('div');
      verdict.className = 'quiz-report-verdict';
      var verdictStrong = document.createElement('strong');
      verdictStrong.textContent = pass ? '通关判定：通过' : '通关判定：未通过';
      var verdictBody = document.createElement('span');
      verdictBody.textContent = commentText;
      verdict.appendChild(verdictStrong);
      verdict.appendChild(verdictBody);
      overview.appendChild(verdict);
      report.appendChild(overview);

      /* 2) 章节掌握度 */
      var chapterSection = makeReportSection('章节掌握度');
      var chapterKeys = Object.keys(quizState.categoryStats);
      if (chapterKeys.length === 0) {
        var chapterEmpty = document.createElement('p');
        chapterEmpty.className = 'quiz-report-empty';
        chapterEmpty.textContent = '暂无章节数据。';
        chapterSection.appendChild(chapterEmpty);
      } else {
        var chapterList = document.createElement('div');
        chapterList.className = 'quiz-tag-list';
        for (var c = 0; c < chapterKeys.length; c++) {
          chapterList.appendChild(makeStatRow(chapterKeys[c], quizState.categoryStats[chapterKeys[c]], false, null));
        }
        chapterSection.appendChild(chapterList);
      }
      report.appendChild(chapterSection);

      /* 3) 考点掌握度（按 tag 聚合，正确率 < 70% 标薄弱并可跳转） */
      var tagSection = makeReportSection('考点掌握度');
      var tagItems = [];
      var tagKeys = Object.keys(quizState.tagStats);
      for (var tk = 0; tk < tagKeys.length; tk++) {
        tagItems.push({ name: tagKeys[tk], stat: quizState.tagStats[tagKeys[tk]] });
      }
      tagItems.sort(function (a, b) {
        if (rateOf(a.stat) !== rateOf(b.stat)) return rateOf(a.stat) - rateOf(b.stat);
        return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
      });
      var tagList = document.createElement('div');
      tagList.className = 'quiz-tag-list';
      for (var ti = 0; ti < tagItems.length; ti++) {
        (function (item) {
          var weak = rateOf(item.stat) < 0.7;
          var jump = function () {
            quizJumpToKnowledge(item.stat.nodeId, item.name);
          };
          tagList.appendChild(makeStatRow(item.name, item.stat, weak, jump));
        })(tagItems[ti]);
      }
      tagSection.appendChild(tagList);
      report.appendChild(tagSection);

      /* 4) 错题清单（只列答错的题，可展开完整逐项解析） */
      var wrongSection = makeReportSection('错题清单');
      var wrong = collectWrongItems();
      if (wrong.length === 0) {
        var noWrong = document.createElement('p');
        noWrong.className = 'quiz-report-empty';
        noWrong.textContent = '本次没有错题，全部答对。';
        wrongSection.appendChild(noWrong);
      } else {
        var wrongList = document.createElement('div');
        wrongList.className = 'quiz-wrong-list';
        for (var w = 0; w < wrong.length; w++) {
          var wrongItem = wrong[w];
          var wIndex = wrongItem.index;
          var ans = wrongItem.ans;
          var q = quizState.questions[wIndex];
          var sh = quizState.shuffle[wIndex];

          var details = document.createElement('details');
          details.className = 'quiz-wrong-item';
          var summary = document.createElement('summary');
          var summaryText = q.text || '';
          if (summaryText.length > 28) summaryText = summaryText.slice(0, 28) + '…';
          summary.textContent = '第 ' + (wIndex + 1) + ' 关 · ' + summaryText +
            ' · 你选 ' + quizOptionLetter(ans.displayIndex) +
            '，正确答案 ' + quizOptionLetter(sh.mappedAnswer);
          details.appendChild(summary);

          var body = document.createElement('div');
          body.className = 'quiz-wrong-body';

          var yourChoice = document.createElement('p');
          yourChoice.className = 'quiz-wrong-choice';
          yourChoice.textContent = '你的选择：' + quizOptionLetter(ans.displayIndex) + '：' + q.options[ans.originalIndex];
          body.appendChild(yourChoice);

          var correctChoice = document.createElement('p');
          correctChoice.className = 'quiz-wrong-correct';
          correctChoice.textContent = '正确答案：' + quizOptionLetter(sh.mappedAnswer) + '：' + q.options[q.answer];
          body.appendChild(correctChoice);

          var reason = document.createElement('p');
          reason.className = 'quiz-wrong-reason';
          reason.textContent = '一句话原因：' + (q.trap || '对照正确思路复盘该题的关键条件。');
          body.appendChild(reason);

          var fullExplain = document.createElement('p');
          fullExplain.className = 'quiz-feedback-title';
          fullExplain.textContent = '完整逐项解析';
          body.appendChild(fullExplain);
          body.appendChild(makeExplainList(q, sh));

          // 学习闭环：错题展开后可跳回对应知识点详情
          var goKnowledgeBtn = document.createElement('button');
          goKnowledgeBtn.type = 'button';
          goKnowledgeBtn.className = 'btn btn-outline btn-sm quiz-wrong-goto';
          goKnowledgeBtn.textContent = '去看这个知识点';
          goKnowledgeBtn.addEventListener('click', function () {
            quizJumpToKnowledge(q.nodeId, q.tag);
          });
          body.appendChild(goKnowledgeBtn);

          details.appendChild(body);
          wrongList.appendChild(details);
        }
        wrongSection.appendChild(wrongList);
      }
      report.appendChild(wrongSection);

      /* 5) 复习建议：根据本次错题分布生成，禁止通用套话 */
      var suggestionSection = makeReportSection('复习建议');
      var suggestions = buildSuggestions(wrong.length);
      var suggestionList = document.createElement('ul');
      suggestionList.className = 'quiz-suggest-list';
      for (var s = 0; s < suggestions.length; s++) {
        var suggestion = document.createElement('li');
        suggestion.textContent = suggestions[s];
        suggestionList.appendChild(suggestion);
      }
      suggestionSection.appendChild(suggestionList);
      report.appendChild(suggestionSection);

      /* 6) 底部声明（第1阶段：作答次数会累计到本地作答记录，报告本身与掌握状态仍不落库） */
      var footerNote = document.createElement('p');
      footerNote.className = 'quiz-report-footer';
      footerNote.textContent = '本题报告结果仅本次有效，不写入存档；作答次数会累计到本地作答记录，' +
        '掌握状态仍由你手动维护，报告不参与掌握进度统计。';
      report.appendChild(footerNote);

      reportHost.appendChild(report);

      // 第1阶段：报告生成即刷新掌握进度面板的建议清单（只刷新面板，不弹窗打断）
      try { renderProgressSuggestions(); } catch (err) { E.report('quiz-report-suggest', err); }
    }

    function finishQuiz() {
      if (quizState.reportRendered) return;
      if (quizState.answeredCount !== quizState.total) return;
      quizState.reportRendered = true;
      renderReport();
      try {
        if (typeof reportHost.scrollIntoView === 'function') {
          reportHost.scrollIntoView({ block: 'nearest' });
        }
      } catch (err) { /* ignore */ }
    }

    function handleAnswer(displayIndex) {
      var idx = quizState.current;
      // 同一题已作答：忽略重复点击，不二次计分、不追加解析
      if (quizState.answers[idx]) return;

      var q = quizState.questions[idx];
      var sh = quizState.shuffle[idx];
      if (!q || !sh) return;

      var correctDisplay = sh.mappedAnswer;
      var ans = {
        displayIndex: displayIndex,
        originalIndex: sh.order[displayIndex],
        mappedAnswer: correctDisplay,
        correct: displayIndex === correctDisplay
      };
      quizState.answers[idx] = ans;
      quizState.answeredCount += 1;

      if (ans.correct) {
        quizState.correct += 1;
        quizState.streak += 1;
      } else {
        quizState.streak = 0;
      }

      var catName = quizState.categoryOf[q.id] || '未分类';
      var catStat = quizState.categoryStats[catName] || (quizState.categoryStats[catName] = { correct: 0, total: 0 });
      catStat.total += 1;
      if (ans.correct) catStat.correct += 1;

      var tagName = String(q.tag || '未归类');
      var tagStat = quizState.tagStats[tagName] ||
        (quizState.tagStats[tagName] = { correct: 0, total: 0, nodeId: q.nodeId || '' });
      tagStat.total += 1;
      if (ans.correct) tagStat.correct += 1;

      // 第1阶段：作答记录持久化（按 qid 聚合，供抽题权重与掌握建议使用）；失败不阻塞答题
      try {
        if (q.id && typeof KS.Store.recordQuizAttempt === 'function') {
          KS.Store.recordQuizAttempt(q.id, ans.correct, Date.now());
        }
      } catch (err) {
        E.report('quiz-record-attempt', err);
      }

      paintAnswer(ans);
      updateHud();
      nextBtn.disabled = false;
      nextBtn.textContent = idx === quizState.total - 1 ? '提交答卷' : '下一关';

      // 全部答完自动进入答题报告（分析内容只在此刻出现）
      if (quizState.answeredCount === quizState.total) finishQuiz();
    }

    function goNext() {
      if (quizState.current < quizState.total - 1) {
        quizState.current += 1;
        renderQuestion();
        return;
      }
      // 最后一关：全部答完才能提交答卷
      if (quizState.answeredCount === quizState.total) {
        finishQuiz();
        try {
          if (typeof reportHost.scrollIntoView === 'function') {
            reportHost.scrollIntoView({ block: 'nearest' });
          }
        } catch (err) { /* ignore */ }
      }
    }

    function goPrev() {
      if (quizState.current <= 0) return;
      quizState.current -= 1;
      renderQuestion();
    }

    prevBtn.addEventListener('click', goPrev);
    nextBtn.addEventListener('click', goNext);

    renderQuestion();

    // 返回闯关 / 恢复会话：若已答完全部题目，直接呈现答题报告，保持既有作答状态
    if (quizState.answeredCount === quizState.total) {
      renderReport();
      quizState.reportRendered = true;
      try {
        if (typeof reportHost.scrollIntoView === 'function') {
          reportHost.scrollIntoView({ block: 'nearest' });
        }
      } catch (err) { /* ignore */ }
    }

    openModal({
      title: '自测闯关 · ' + quizState.quiz.name,
      bodyNode: wrap,
      footerHtml:
        '<button type="button" class="btn btn-ghost" data-modal-close>关闭</button>' +
        '<button type="button" class="btn btn-primary" id="quiz-retry">重新作答</button>',
      onMount: function (context) {
        var retry = context.shell.querySelector('#quiz-retry');
        if (retry) {
          retry.addEventListener('click', function () {
            closeModal();
            openQuiz();
          });
        }
      }
    });
  }

  /* =========================================================
     阶段九 IA · 信息架构重构：左栏分组页签
     - 纯布局层：只切 display，不销毁 DOM（进度环 / 搜索框状态保留）
     - 上次停留页签写入偏好存储 lastGroup（不新开 localStorage 键）
     - 切换时复用现有刷新函数触发尺寸敏感组件重绘（非重写）
     ========================================================= */
  var PANEL_GROUPS = ['knowledge', 'learn', 'build'];
  var DEFAULT_GROUP = 'learn';
  var currentGroup = DEFAULT_GROUP;
  var reviewOrderDefaultTip = null;

  function initPanelTabs() {
    var tabs = document.querySelectorAll('.panel-tab');
    var groups = document.querySelectorAll('.panel-group');
    if (tabs.length === 0 && groups.length === 0) return;

    // 记住「生成复习顺序」按钮原始提示，供禁用态恢复
    if (refs.btnReviewOrder && reviewOrderDefaultTip === null) {
      reviewOrderDefaultTip = refs.btnReviewOrder.getAttribute('data-tip');
    }

    // 恢复上次停留页签
    var saved = null;
    try { saved = KS.Storage.getState().lastGroup; } catch (err) { saved = null; }
    if (PANEL_GROUPS.indexOf(saved) < 0) saved = DEFAULT_GROUP;
    currentGroup = saved;

    applyGroupVisibility(currentGroup);

    for (var i = 0; i < tabs.length; i++) {
      (function (tab) {
        tab.addEventListener('click', function () {
          switchGroup(tab.getAttribute('data-group'));
        });
      })(tabs[i]);
    }

    // 「更多」折叠区（默认收起）
    if (refs.moreToggle) {
      refs.moreToggle.addEventListener('click', function () {
        var panels = $('more-panels');
        var open = refs.moreToggle.getAttribute('aria-expanded') === 'true';
        open = !open;
        refs.moreToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (panels) panels.classList.toggle('hidden', !open);
      });
    }

    // 窄屏抽屉按钮
    if (refs.panelToggle && refs.panelLeft) {
      refs.panelToggle.addEventListener('click', function () {
        var open = refs.panelLeft.classList.toggle('is-open');
        refs.panelToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }

    initEmptyStates();
  }

  function switchGroup(group) {
    if (PANEL_GROUPS.indexOf(group) < 0) return;
    currentGroup = group;
    applyGroupVisibility(group);
    try { KS.Storage.setLastGroup(group); } catch (err) { E.report('ia-save-tab', err); }

    // 尺寸敏感组件重绘钩子（复用现有函数）
    try { refreshProgress(); } catch (err) { /* ignore */ }
    try { renderChapterProgress(); } catch (err) { /* ignore */ }

    // 抽屉模式：切换页签后自动收起，把画布还给用户
    if (refs.panelLeft) refs.panelLeft.classList.remove('is-open');
    if (refs.panelToggle) refs.panelToggle.setAttribute('aria-expanded', 'false');
  }

  function applyGroupVisibility(group) {
    var tabs = document.querySelectorAll('.panel-tab');
    for (var i = 0; i < tabs.length; i++) {
      var active = tabs[i].getAttribute('data-group') === group;
      tabs[i].classList.toggle('is-active', active);
      tabs[i].setAttribute('aria-selected', active ? 'true' : 'false');
    }
    var groups = document.querySelectorAll('.panel-group');
    for (var j = 0; j < groups.length; j++) {
      var g = groups[j];
      if (g.getAttribute('data-group') === group) g.removeAttribute('hidden');
      else g.setAttribute('hidden', '');
    }
  }

  function initEmptyStates() {
    // 空星系：进度看板「载入演示星系」次要入口（与演示包按钮同一落库链路）
    if (refs.btnLoadDemoEmpty) {
      refs.btnLoadDemoEmpty.addEventListener('click', U.debounce(function () {
        loadDemoGalaxyFromEmpty();
      }, 250, { leading: true, trailing: false }));
    }
    // 搜索无结果：清除按钮
    if (refs.searchClear) {
      refs.searchClear.addEventListener('click', function () {
        resetSearchState();
        applySearch('');
      });
    }
  }

  function loadDemoGalaxyFromEmpty() {
    var packId = (CONFIG.DEMO && CONFIG.DEMO.PACK_ID) || CONFIG.PACK_ID;
    try {
      var result = KS.Store.importFromPack(packId);
      if (result.ok) {
        var galaxy = KS.Store.getGalaxy(result.galaxyId) || {};
        toast('success', '已载入演示星系「' + (galaxy.galaxyName || '演示星系') + '」');
        refreshArchiveUI();
        loadGalaxyToScene(result.galaxyId, { silent: true });
      } else {
        toast('error', result.reason || '演示星系载入失败');
      }
    } catch (err) {
      E.report('demo-load-empty', err);
      toast('error', '演示星系载入异常，请查看调试面板。');
    }
  }

  /** 空星系时进度看板切换空态（隐藏环/图例/章节/分组，仅显示「载入演示星系」） */
  function refreshProgressEmptyState() {
    var panel = $('progress-panel');
    if (!panel) return;
    var galaxy = KS.Store.getActiveGalaxy();
    var isEmpty = !galaxy || !Array.isArray(galaxy.knowledgeList) || galaxy.knowledgeList.length === 0;
    panel.classList.toggle('is-empty', isEmpty);
  }

  /** 搜索无结果时显示「未匹配到知识点 + 清除按钮」空态 */
  function refreshSearchEmptyState(query, hits) {
    if (!refs.searchEmpty) return;
    var show = !!query && hits === 0;
    refs.searchEmpty.classList.toggle('hidden', !show);
  }

  /** 无激活星系时置灰「生成复习顺序」入口并说明原因，避免点了才报错 */
  function refreshEntryStates() {
    if (!refs.btnReviewOrder) return;
    var galaxy = KS.Store.getActiveGalaxy();
    var hasData = !!galaxy && Array.isArray(galaxy.knowledgeList) && galaxy.knowledgeList.length > 0;
    var disabled = !hasData;
    refs.btnReviewOrder.disabled = disabled;
    if (disabled) {
      if (reviewOrderDefaultTip === null) reviewOrderDefaultTip = refs.btnReviewOrder.getAttribute('data-tip');
      refs.btnReviewOrder.setAttribute('data-tip', '请先载入星系');
    } else if (reviewOrderDefaultTip) {
      refs.btnReviewOrder.setAttribute('data-tip', reviewOrderDefaultTip);
    }
  }

  window.KS.UI = {
    init: init,
    toast: toast,
    notifyError: notifyError,
    setStatus: setStatus,
    updateDebugInfo: updateDebugInfo,
    updatePackInfo: updatePackInfo,
    setPerfModeLabel: setPerfModeLabel,
    openGuide: openGuide,
    openDetail: openDetail,
    openModal: openModal,
    closeModal: closeModal,
    isModalOpen: isModalOpen,
    toggleDebugPanel: toggleDebugPanel,
    setSceneFallback: setSceneFallback,
    showFatal: showFatal,
    openRawDataView: openRawDataView,
    setPublishMode: setPublishMode,
    setDebugEntry: setDebugEntry,
    openQuiz: openQuiz,
    getQuizRoundSnapshot: getQuizRoundSnapshot, // 第1阶段：只读轮次快照（冒烟回归从数据核验用）
    getQuizResolveSnapshot: getQuizResolveSnapshot, // 阶段1：只读归属快照（resolvedId / usedFallback / 题目 id）

    // 阶段二：星系档案馆
    initArchive: initArchive,
    refreshArchiveUI: refreshArchiveUI,
    loadActiveGalaxy: loadActiveGalaxy,
    loadGalaxyToScene: loadGalaxyToScene,
    openCorruptManager: openCorruptManager,
    openBackupManager: openBackupManager
  };
})();
