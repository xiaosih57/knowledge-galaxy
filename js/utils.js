/* =========================================================
   通用工具函数
   - 防抖 / 节流：所有高频交互（resize、hover、状态刷新）统一使用
   - 深拷贝 / 深冻结：保证预置包只读，运行时数据与源数据隔离
   - 纯函数工具：clamp、escapeHtml 等
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;

  /**
   * 防抖：连续触发时只在停止 wait 毫秒后执行一次。
   * @param {Function} fn
   * @param {number} wait
   * @param {{leading?: boolean, trailing?: boolean}} [options]
   */
  function debounce(fn, wait, options) {
    var opts = options || {};
    var leading = opts.leading === true;
    var trailing = opts.trailing !== false;
    var timer = null;
    var lastArgs = null;
    var lastThis = null;
    var invokedLeading = false;

    function invoke() {
      timer = null;
      if (trailing && lastArgs) {
        var args = lastArgs;
        var ctx = lastThis;
        lastArgs = null;
        lastThis = null;
        fn.apply(ctx, args);
      }
      // 冷却期结束后恢复前沿触发能力。
      // 修复：trailing=false 时 invokedLeading 原本永远不会复位，
      // 导致所有前沿防抖按钮只响应第一次点击（阶段三回归中发现，必须修复）。
      invokedLeading = false;
    }

    function debounced() {
      var callNow = leading && !invokedLeading;
      lastArgs = arguments;
      lastThis = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(invoke, Math.max(0, wait || 0));
      if (callNow) {
        invokedLeading = true;
        fn.apply(this, arguments);
      }
    }

    debounced.cancel = function () {
      if (timer) clearTimeout(timer);
      timer = null;
      lastArgs = null;
      lastThis = null;
      invokedLeading = false;
    };

    debounced.flush = function () {
      if (timer) {
        clearTimeout(timer);
        invoke();
      }
    };

    return debounced;
  }

  /**
   * 节流：每 wait 毫秒最多执行一次，保证尾部调用不丢失。
   * @param {Function} fn
   * @param {number} wait
   */
  function throttle(fn, wait) {
    var last = 0;
    var timer = null;
    var lastArgs = null;
    var lastThis = null;

    function invoke() {
      last = Date.now();
      timer = null;
      if (lastArgs) {
        var args = lastArgs;
        var ctx = lastThis;
        lastArgs = null;
        lastThis = null;
        fn.apply(ctx, args);
      }
    }

    function throttled() {
      var now = Date.now();
      var remaining = (wait || 0) - (now - last);
      lastArgs = arguments;
      lastThis = this;
      if (remaining <= 0) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        invoke();
      } else if (!timer) {
        timer = setTimeout(invoke, remaining);
      }
    }

    throttled.cancel = function () {
      if (timer) clearTimeout(timer);
      timer = null;
      last = 0;
      lastArgs = null;
      lastThis = null;
    };

    return throttled;
  }

  /** 数值夹取，非数字时返回 fallback */
  function clamp(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return typeof fallback === 'number' ? fallback : min;
    return Math.min(max, Math.max(min, n));
  }

  function isFiniteNumber(value) {
    return typeof value === 'number' && isFinite(value);
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, Math.max(0, ms || 0));
    });
  }

  /**
   * 深拷贝：优先 structuredClone，回退 JSON。
   * 预置包必须是可序列化的纯数据，这里再做一层防御。
   */
  function cloneDeep(value) {
    try {
      if (typeof window.structuredClone === 'function') {
        return window.structuredClone(value);
      }
      return JSON.parse(JSON.stringify(value));
    } catch (err) {
      // 拷贝失败时返回 null，由调用方判定为数据异常，绝不把引用直接抛出去
      return null;
    }
  }

  /**
   * 递归冻结对象，用于冻结预置包源数据。
   * 使用 WeakSet 防止异常数据造成的循环引用。
   */
  function deepFreeze(target) {
    var seen = new WeakSet();

    function freeze(obj) {
      if (!obj || typeof obj !== 'object') return obj;
      if (seen.has(obj)) return obj;
      seen.add(obj);
      var keys = Object.keys(obj);
      for (var i = 0; i < keys.length; i++) {
        freeze(obj[keys[i]]);
      }
      return Object.freeze(obj);
    }

    return freeze(target);
  }

  /** HTML 转义：凡是必须拼接字符串的地方，动态内容一律先转义 */
  function escapeHtml(input) {
    return String(input == null ? '' : input)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** 截断文本，避免异常数据撑破界面 */
  function truncate(text, max) {
    var str = String(text == null ? '' : text);
    var limit = Math.max(0, Number(max) || 0);
    if (!limit || str.length <= limit) return str;
    return str.slice(0, limit) + '…';
  }

  function formatTime(ts) {
    try {
      var d = new Date(ts);
      var pad = function (n) { return n < 10 ? '0' + n : String(n); };
      return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    } catch (err) {
      return '--:--:--';
    }
  }

  window.KS.Utils = {
    debounce: debounce,
    throttle: throttle,
    clamp: clamp,
    isFiniteNumber: isFiniteNumber,
    sleep: sleep,
    cloneDeep: cloneDeep,
    deepFreeze: deepFreeze,
    escapeHtml: escapeHtml,
    truncate: truncate,
    formatTime: formatTime
  };
})();
