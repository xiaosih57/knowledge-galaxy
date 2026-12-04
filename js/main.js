/* =========================================================
   应用入口
   启动顺序：异常中心 → 存储 → 界面 → 三维底座 → 图谱/拾取 → 自检
   任一环节失败都只降级对应模块，不允许整页白屏
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var E = KS.Errors;
  var U = KS.Utils;

  var booted = false;
  var sceneReady = false;
  var perfMode = false;
  var autoRotate = false;
  var loadingTimer = null;

  /* ------------------------- 首屏加载层 ------------------------- */

  /** 移除加载层并清除 15 秒慢加载提示定时器 */
  function dismissLoadingLayer() {
    if (loadingTimer) {
      clearTimeout(loadingTimer);
      loadingTimer = null;
    }
    var layer = document.getElementById('loading-layer');
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
  }

  /** 15 秒仍未完成初始化：只改文案，不卡死、不阻断后续初始化 */
  function startLoadingWatchdog() {
    loadingTimer = setTimeout(function () {
      loadingTimer = null;
      var text = document.getElementById('loading-text');
      if (text) text.textContent = '加载较慢，请检查网络';
    }, 15000);
  }

  /* ------------------------- 启动 ------------------------- */

  function boot() {
    if (booted) return;
    booted = true;

    startLoadingWatchdog();
    E.install();

    // 阶段二启动顺序：偏好存储 → 星系档案存储 → 界面（含档案馆）→ 三维底座 → 图谱/拾取
    // 存储先行：即使后续模块失败，档案馆仍能展示档案列表与降级提示
    try { KS.Storage.init(); } catch (err) { E.report('storage-init', err); }
    try { KS.Store.init(); } catch (err) { E.report('store-init', err); }
    try { KS.UI.init(); } catch (err) { E.report('ui-init', err); }

    if (typeof window.THREE === 'undefined') {
      KS.UI.showFatal(
        '三维引擎未就绪',
        'Three.js 未能从本地 vendor 资源加载。请确认 vendor/three.min.js 存在后刷新页面。',
        '依赖：./vendor/three.min.js'
      );
      dismissLoadingLayer();
      return;
    }

    if (typeof THREE.OrbitControls === 'undefined') {
      KS.UI.showFatal(
        '轨道控制器未就绪',
        'OrbitControls 未能从本地 vendor 资源加载，旋转与缩放交互不可用。请确认 vendor/OrbitControls.js 存在后刷新页面。',
        '依赖：./vendor/OrbitControls.js'
      );
      dismissLoadingLayer();
      return;
    }

    try {
      sceneReady = KS.Scene.init(document.getElementById('scene-container')) === true;
    } catch (err) {
      sceneReady = false;
      E.report('scene-init', err);
    }

    if (!sceneReady) {
      KS.UI.setSceneFallback(true, '三维画布初始化失败（可能是 WebGL 不可用）。界面其余部分仍可使用，请刷新页面重试。');
      KS.UI.setStatus({ healthy: false, mode: '降级运行', fps: 0, errors: E.count() });
    } else {
      try {
        KS.Loader.init(KS.Scene, KS.UI);
        KS.Picking.init(KS.Scene, KS.Loader, KS.UI);
      } catch (err) {
        E.report('graph-init', err);
        KS.UI.setSceneFallback(true, '知识图谱模块初始化失败，请查看调试面板中的错误日志。');
        KS.UI.setStatus({ healthy: false, mode: '降级运行' });
      }

      // 渲染统计 → 右下角状态区 / 自检面板
      KS.Scene.setStatsListener(function (stats) {
        try {
          KS.UI.setStatus({
            fps: stats.fps,
            mode: perfMode ? '性能模式' : '高画质',
            errors: E.count(),
            healthy: true
          });
          KS.UI.updateDebugInfo(stats);
        } catch (err) {
          E.report('stats-ui', err);
        }
      });
      KS.Scene.start();
    }

    // 场景初始化完成（或已展示降级提示）后移除首屏加载层
    dismissLoadingLayer();

    bindActions();
    applyStoredPreferences();

    if (sceneReady) {
      // 阶段五 B-3：首次访问且档案为空时，默认固化演示包（包名从数据派生）
      // 原离散数学包（CONFIG.PACK_ID）保留给回归测试，不参与默认载入
      var seededId = null;
      try {
        if (KS.Store.status().galaxyCount === 0) {
          var seedResult = KS.Store.importFromPack(CONFIG.DEMO.PACK_ID);
          if (seedResult.ok) {
            seededId = seedResult.galaxyId;
            var seedGalaxy = KS.Store.getGalaxy(seedResult.galaxyId) || {};
            KS.UI.toast('info', '已载入演示星系「' + (seedGalaxy.galaxyName || '演示包') + '」，可在左侧档案馆切换、复制或删除。');
          } else {
            KS.UI.toast('warn', seedResult.reason || '演示包自动载入失败，可点击左侧「载入演示星系」重试。');
          }
        }
      } catch (err) {
        E.report('pack-seed', err);
      }

      // 把当前激活星系渲染上场景（唯一数据通道：Store → toScenePack → loader.loadData）
      var loaded = false;
      try { loaded = KS.UI.loadActiveGalaxy({ silent: seededId !== null }); } catch (err) { E.report('galaxy-auto-load', err); }
      if (!loaded) KS.UI.toast('warn', '激活星系上场景失败，可从档案馆下拉重新切换一次。');
      try { KS.Scene.resetView(); } catch (err) { /* ignore */ }
    }

    exposeDebugApi();
    handleUrlFlags();

    // 首次访问自动唤起引导；自动测试模式下跳过，避免干扰
    var autoTest = getQueryFlag('autotest');
    if (!autoTest) {
      var state = KS.Storage.getState();
      if (state.seenGuide !== true) {
        setTimeout(function () {
          try { KS.UI.openGuide(); } catch (err) { E.report('guide-open', err); }
        }, 450);
      }
    }

    KS.UI.setStatus({
      fps: 0,
      mode: perfMode ? '性能模式' : '高画质',
      errors: E.count(),
      healthy: sceneReady
    });
  }

  /* ------------------------- 交互绑定 ------------------------- */

  function resetView() {
    if (!sceneReady) {
      KS.UI.toast('warn', '三维底座未就绪，无法重置视角。');
      return;
    }
    try {
      KS.Scene.resetView();
      KS.UI.toast('success', '视角已重置', { duration: 1600 });
    } catch (err) {
      E.report('reset-view', err);
      KS.UI.toast('error', '重置视角失败，请刷新页面重试。');
    }
  }

  /** 冒烟测试会临时把预置包上场景做回归；结束后把激活星系重新上场景，保证画面与档案一致 */
  function syncSceneToArchive() {
    try {
      if (sceneReady && KS.Store.status().galaxyCount > 0) {
        KS.UI.loadActiveGalaxy({ silent: true });
      }
    } catch (err) {
      E.report('scene-sync', err);
    }
  }

  /** 阶段五：答辩演示自动旋转开关（OrbitControls.autoRotate） */
  function toggleAutoRotate() {
    if (!sceneReady) {
      KS.UI.toast('warn', '三维底座未就绪，无法自动旋转。');
      return;
    }
    autoRotate = !autoRotate;
    try {
      KS.Scene.setAutoRotate(autoRotate);
      var btn = document.getElementById('btn-auto-rotate');
      if (btn) {
        btn.setAttribute('aria-pressed', autoRotate ? 'true' : 'false');
        btn.textContent = autoRotate ? '停止自动旋转' : '自动旋转（演示）';
      }
      KS.UI.toast('info', autoRotate
        ? '已开启自动旋转，便于答辩全景展示；再次点击按钮即可停止。'
        : '已停止自动旋转。');
    } catch (err) {
      E.report('auto-rotate', err);
      KS.UI.toast('error', '自动旋转切换失败。');
    }
  }

  function togglePerformanceMode() {
    perfMode = !perfMode;
    try {
      if (sceneReady) KS.Scene.setPerformanceMode(perfMode);
      KS.Storage.setPerfMode(perfMode);
      KS.UI.setPerfModeLabel(perfMode);
      KS.UI.setStatus({ mode: perfMode ? '性能模式' : '高画质' });
      KS.UI.toast('info', perfMode
        ? '已开启性能模式：降低背景粒子密度与渲染分辨率。'
        : '已恢复高画质渲染。');
    } catch (err) {
      E.report('perf-toggle', err);
      KS.UI.toast('error', '性能模式切换失败。');
    }
  }

  function bindActions() {
    // 阶段五 B-3：左侧「载入演示星系」由此处绑定，目标包统一取 CONFIG.DEMO.PACK_ID
    var demoBtn = document.getElementById('btn-load-demo');
    if (demoBtn) {
      demoBtn.addEventListener('click', U.debounce(function () {
        var packId = (CONFIG.DEMO && CONFIG.DEMO.PACK_ID) || CONFIG.PACK_ID;
        try {
          var result = KS.Store.importFromPack(packId);
          if (result.ok) {
            var galaxy = KS.Store.getGalaxy(result.galaxyId) || {};
            KS.UI.toast('success', '已载入演示星系「' + (galaxy.galaxyName || '演示包') + '」');
            KS.UI.refreshArchiveUI();
            KS.UI.loadGalaxyToScene(result.galaxyId, { silent: true });
          } else {
            KS.UI.toast('error', result.reason || '演示星系载入失败');
          }
        } catch (err) {
          E.report('demo-load', err);
          KS.UI.toast('error', '演示星系载入异常，请查看调试面板。');
        }
      }, 250, { leading: true, trailing: false }));
    }

    var resetBtn = document.getElementById('btn-reset-view');
    if (resetBtn) resetBtn.addEventListener('click', resetView);

    var autoRotateBtn = document.getElementById('btn-auto-rotate');
    if (autoRotateBtn) autoRotateBtn.addEventListener('click', toggleAutoRotate);

    var guideBtn = document.getElementById('btn-guide');
    if (guideBtn) {
      guideBtn.addEventListener('click', function () {
        try { KS.UI.openGuide(); } catch (err) { E.report('guide-open', err); }
      });
    }

    var perfBtn = document.getElementById('btn-perf');
    if (perfBtn) perfBtn.addEventListener('click', togglePerformanceMode);

    var debugBtn = document.getElementById('btn-debug');
    if (debugBtn) debugBtn.addEventListener('click', function () { KS.UI.toggleDebugPanel(); });

    var debugClose = document.getElementById('btn-debug-close');
    if (debugClose) debugClose.addEventListener('click', function () { KS.UI.toggleDebugPanel(false); });

    var runTests = document.getElementById('btn-run-tests');
    if (runTests) {
      runTests.addEventListener('click', function () {
        try {
          Promise.resolve(KS.SmokeTests.run()).then(function () {
            syncSceneToArchive();
          });
        } catch (err) {
          E.report('smoke-run', err);
          syncSceneToArchive();
        }
      });
    }

    var clearErrors = document.getElementById('btn-clear-errors');
    if (clearErrors) {
      clearErrors.addEventListener('click', function () {
        try {
          E.clear();
          KS.UI.setStatus({ errors: 0 });
          KS.UI.toast('info', '错误日志已清空');
        } catch (err) {
          E.report('clear-errors', err);
        }
      });
    }

    var snapshotBtn = document.getElementById('btn-snapshot');
    if (snapshotBtn) {
      snapshotBtn.addEventListener('click', function () {
        try {
          var data = KS.SmokeTests.snapshot();
          console.log('[知识星图][调试快照]', data);
          KS.UI.toast('info', '调试快照已输出到浏览器控制台');
        } catch (err) {
          E.report('snapshot', err);
        }
      });
    }

    // 阶段五：原始数据结构查看（调试辅助，发布模式可隐藏入口）
    var rawDataBtn = document.getElementById('btn-raw-data');
    if (rawDataBtn) {
      rawDataBtn.addEventListener('click', function () {
        try { KS.UI.openRawDataView(); } catch (err) { E.report('raw-data-open', err); }
      });
    }

    document.addEventListener('keydown', function (event) {
      if (KS.UI.isModalOpen()) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        resetView();
      }
    });
  }

  function isTypingTarget(target) {
    if (!target || !target.tagName) return false;
    var tag = String(target.tagName).toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable === true;
  }

  /* ------------------------- 偏好 / URL ------------------------- */

  function applyStoredPreferences() {
    try {
      var state = KS.Storage.getState();
      perfMode = state.perfMode === true;
      if (sceneReady) KS.Scene.setPerformanceMode(perfMode);
      KS.UI.setPerfModeLabel(perfMode);
      KS.UI.setStatus({ mode: perfMode ? '性能模式' : '高画质' });
    } catch (err) {
      E.report('preferences', err);
    }
  }

  function getQueryFlag(name) {
    try {
      var params = new URLSearchParams(window.location.search);
      return params.get(name) === '1';
    } catch (err) {
      return false;
    }
  }

  function handleUrlFlags() {
    if (getQueryFlag('debug')) {
      try { KS.UI.setDebugEntry(true); } catch (err) { E.report('debug-flag', err); }
      try { KS.UI.toggleDebugPanel(true); } catch (err) { E.report('debug-flag', err); }
    }
    // 阶段五：发布 / 答辩模式 —— 追加 ?publish=1 隐藏调试入口（顶栏按钮 + 左栏调试区块）
    if (getQueryFlag('publish')) {
      try { KS.UI.setPublishMode(true); } catch (err) { E.report('publish-flag', err); }
    }
    if (getQueryFlag('autotest')) {
      setTimeout(function () {
        try {
          Promise.resolve(KS.SmokeTests.run()).then(function () {
            syncSceneToArchive();
          });
        } catch (err) {
          E.report('autotest', err);
        }
      }, 900);
    }
  }

  function exposeDebugApi() {
    window.KS.APP = {
      version: CONFIG.VERSION,
      scene: KS.Scene,
      loader: KS.Loader,
      picking: KS.Picking,
      ui: KS.UI,
      errors: E,
      storage: KS.Storage,
      store: KS.Store
    };
    window.KS.runSmokeTests = function () { return KS.SmokeTests.run(); };
  }

  /* ------------------------- 兜底启动 ------------------------- */

  function emergencyFatal(message, detail) {
    // 兜底：即使启动异常，也不能让首屏加载层一直盖住致命错误提示
    dismissLoadingLayer();
    try {
      var title = document.getElementById('fatal-title');
      var msg = document.getElementById('fatal-message');
      var box = document.getElementById('fatal-detail');
      var overlay = document.getElementById('fatal-overlay');
      if (title) title.textContent = '系统初始化失败';
      if (msg) msg.textContent = message || '页面启动过程中发生未捕获异常。';
      if (box) box.textContent = detail || '';
      if (overlay) overlay.classList.remove('hidden');
    } catch (err) { /* ignore */ }
  }

  function safeBoot() {
    try {
      boot();
    } catch (err) {
      E.report('boot', err);
      emergencyFatal(
        '页面启动过程中发生未捕获异常，已安全降级。请刷新页面重试，或查看控制台错误。',
        err && err.stack ? err.stack : String(err)
      );
    }
  }

  document.addEventListener('DOMContentLoaded', safeBoot);

  // 兜底：若 DOMContentLoaded 因外部脚本异常未触发，load 事件再尝试一次
  window.addEventListener('load', function () {
    if (!booted) safeBoot();
  });
})();
