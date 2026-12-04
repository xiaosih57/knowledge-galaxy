/* =========================================================
   全局异常捕获与日志中心
   - window.onerror / unhandledrejection / 资源加载失败统一收口
   - 所有初始化、渲染循环、事件回调都通过 guard 包装
   - 日志使用环形缓冲，防止错误风暴导致内存膨胀
   - 异常处理自身绝不允许再抛出异常
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;

  var installed = false;
  var log = [];
  var total = 0;
  var lastNotifyAt = 0;
  var reporting = false;

  function normalizeError(value) {
    if (value instanceof Error) {
      return { message: value.message || String(value), stack: value.stack || '' };
    }
    if (typeof value === 'string') {
      return { message: value, stack: '' };
    }
    try {
      return { message: JSON.stringify(value), stack: '' };
    } catch (err) {
      return { message: String(value), stack: '' };
    }
  }

  /**
   * 记录一次异常。
   * @param {string} scope 发生位置（模块名 / 阶段名）
   * @param {*} error 错误对象或描述
   * @param {{silent?: boolean, extra?: *}} [meta]
   */
  function report(scope, error, meta) {
    if (reporting) return; // 防止错误处理自身递归触发
    reporting = true;
    try {
      var info = normalizeError(error);
      var entry = {
        time: new Date().toISOString(),
        scope: String(scope || 'unknown'),
        message: info.message,
        stack: info.stack ? String(info.stack).slice(0, 1200) : ''
      };
      if (meta && meta.extra !== undefined) {
        try { entry.extra = String(meta.extra).slice(0, 300); } catch (err) { /* ignore */ }
      }

      log.push(entry);
      while (log.length > CONFIG.LIMITS.MAX_ERROR_LOG) log.shift();
      total += 1;

      // 控制台保留完整上下文，便于答辩现场排查
      try {
        console.error('[知识星图][' + entry.scope + ']', error);
      } catch (err) { /* ignore */ }

      // 只在必要时提示用户，并做 1.2s 限流，避免错误风暴刷屏卡顿
      var now = Date.now();
      if (!(meta && meta.silent) && now - lastNotifyAt > 1200 && KS.UI && typeof KS.UI.notifyError === 'function') {
        lastNotifyAt = now;
        KS.UI.notifyError(entry.scope);
      }
    } catch (err) {
      /* 异常中心自身异常：静默，绝不再抛出 */
    } finally {
      reporting = false;
    }
  }

  /**
   * 同步函数包装：捕获异常并返回兜底值。
   * @param {Function} fn
   * @param {string} scope
   * @param {*} [fallback]
   */
  function guard(fn, scope, fallback) {
    return function guarded() {
      try {
        return fn.apply(this, arguments);
      } catch (err) {
        report(scope || 'guard', err);
        return typeof fallback === 'function' ? fallback() : fallback;
      }
    };
  }

  /** 异步函数包装：捕获 Promise 异常 */
  function guardAsync(fn, scope) {
    return function guardedAsync() {
      var args = arguments;
      var ctx = this;
      try {
        return Promise.resolve(fn.apply(ctx, args)).catch(function (err) {
          report(scope || 'guard-async', err);
          return undefined;
        });
      } catch (err) {
        report(scope || 'guard-async', err);
        return Promise.resolve(undefined);
      }
    };
  }

  function install() {
    if (installed) return;
    installed = true;

    window.addEventListener('error', function (event) {
      try {
        // 资源加载失败（script / link / img 等）没有 error 对象，需要单独识别
        if (event && event.target && event.target !== window && event.target.tagName) {
          var tag = String(event.target.tagName).toLowerCase();
          if (tag === 'script' || tag === 'link' || tag === 'img') {
            var url = event.target.src || event.target.href || '未知资源';
            report('resource-load', new Error('资源加载失败：' + url), { silent: true });
            return;
          }
        }
        if (event && (event.error || event.message)) {
          report('window.error', event.error || new Error(event.message), {
            extra: event.filename ? event.filename + ':' + event.lineno : ''
          });
        }
      } catch (err) { /* ignore */ }
    }, true);

    window.addEventListener('unhandledrejection', function (event) {
      try {
        report('unhandledrejection', event.reason || new Error('未处理的 Promise 拒绝'));
      } catch (err) { /* ignore */ }
    });
  }

  function count() {
    return total;
  }

  function getLog() {
    return log.slice();
  }

  function clear() {
    log.length = 0;
    total = 0;
  }

  function snapshot() {
    return {
      count: total,
      entries: getLog()
    };
  }

  window.KS.Errors = {
    install: install,
    report: report,
    guard: guard,
    guardAsync: guardAsync,
    count: count,
    getLog: getLog,
    clear: clear,
    snapshot: snapshot
  };
})();
