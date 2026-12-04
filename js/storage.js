/* =========================================================
   本地存储封装（带校验 / 降级 / 损坏恢复）
   - 只允许写白名单字段，类型不合法直接拒绝
   - JSON 损坏、超限、隐私模式不可用时自动降级为内存状态
   - 绝不因为存储异常阻塞主流程
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var U = KS.Utils;

  var DEFAULTS = Object.freeze({
    schemaVersion: CONFIG.STORAGE.VERSION,
    seenGuide: false,
    perfMode: false,
    updatedAt: 0,
    lastGroup: 'learn',  // 阶段九 IA：上次停留的左栏页签（knowledge / learn / build）
    quizStats: null,     // 第1阶段：闯关作答记录（按 qid 聚合），缺省空对象，向前兼容旧存档
    mergeUndo: null      // 合并撤销锚点：{ galaxyId, snapshotTime, time, label }，快照本体在星系档案的快照列表里
  });

  var initialized = false;
  var available = false;
  var memoryState = null;

  function report(scope, err, silent) {
    if (KS.Errors && typeof KS.Errors.report === 'function') {
      KS.Errors.report(scope, err, { silent: silent !== false });
    }
  }

  /**
   * 第1阶段：清洗 quizStats 字段（按 qid 聚合的作答记录）。
   * - 旧存档没有该字段 → 返回 {}（向前兼容，不报错、不清档）
   * - 旧存档没有该字段 → 返回 {}（向前兼容，不报错、不清档）
   * - 整体非法（数组 / 字符串等）→ 回落 {}，其余字段不受影响
   * - 单条目非法 → 只丢弃该条目，绝不让脏数据回流
   * 条目结构契约：{ a: 作答次数, c: 答对次数, t: 最后作答时间戳, lc: 最后一次是否正确 }
   */
  function sanitizeQuizStats(raw) {
    var out = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      var qid = keys[i];
      var entry = raw[qid];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      if (!U.isFiniteNumber(entry.a) || entry.a < 0) continue;
      if (!U.isFiniteNumber(entry.c) || entry.c < 0 || entry.c > entry.a) continue;
      out[qid] = {
        a: Math.floor(entry.a),
        c: Math.floor(entry.c),
        t: (U.isFiniteNumber(entry.t) && entry.t >= 0) ? entry.t : 0,
        lc: entry.lc === true
      };
    }
    return out;
  }

  /**
   * 清洗 mergeUndo 字段（合并撤销锚点，页面刷新后据此找回快照）。
   * - 缺失 / 非法 → null（向前兼容，不报错、不清档）
   * - 字段类型不符的条目整体丢弃，绝不让脏数据回流
   * 结构契约：{ galaxyId: 目标星系 id, snapshotTime: 快照时间戳, time: 合并完成时间戳, label: 快照标签 }
   */
  function sanitizeMergeUndo(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (typeof raw.galaxyId !== 'string' || !raw.galaxyId) return null;
    if (!U.isFiniteNumber(raw.snapshotTime) || raw.snapshotTime < 0) return null;
    if (!U.isFiniteNumber(raw.time) || raw.time < 0) return null;
    return {
      galaxyId: raw.galaxyId,
      snapshotTime: Math.floor(raw.snapshotTime),
      time: Math.floor(raw.time),
      added: (U.isFiniteNumber(raw.added) && raw.added >= 0) ? Math.floor(raw.added) : 0,
      label: typeof raw.label === 'string' ? raw.label.slice(0, 80) : ''
    };
  }

  /** 严格校验存储状态：任何字段类型不符都视为非法，不做猜测式修复 */
  function validateState(raw) {
    var errors = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, errors: ['状态必须是普通对象'] };
    }
    if (raw.schemaVersion !== CONFIG.STORAGE.VERSION) {
      errors.push('schemaVersion 不匹配，期望 ' + CONFIG.STORAGE.VERSION);
    }
    if (typeof raw.seenGuide !== 'boolean') errors.push('seenGuide 必须是布尔值');
    if (typeof raw.perfMode !== 'boolean') errors.push('perfMode 必须是布尔值');
    if (!U.isFiniteNumber(raw.updatedAt) || raw.updatedAt < 0) errors.push('updatedAt 必须是非负数字');

    if (errors.length > 0) {
      return { ok: false, errors: errors };
    }
    // 阶段九 IA：上次页签，缺失 / 非法时回落默认「学习」，不视为错误（向后兼容旧存档）
    var lastGroup = raw.lastGroup;
    if (lastGroup !== 'knowledge' && lastGroup !== 'learn' && lastGroup !== 'build') {
      lastGroup = DEFAULTS.lastGroup;
    }
    // 白名单裁剪：未知字段一律丢弃，避免脏数据回流
    return {
      ok: true,
      errors: [],
      value: {
        schemaVersion: CONFIG.STORAGE.VERSION,
        seenGuide: raw.seenGuide,
        perfMode: raw.perfMode,
        updatedAt: raw.updatedAt,
        lastGroup: lastGroup,
        quizStats: sanitizeQuizStats(raw.quizStats), // 第1阶段：缺失 / 非法时回落 {}，不清档不报错
        mergeUndo: sanitizeMergeUndo(raw.mergeUndo)  // 合并撤销锚点：缺失 / 非法时回落 null
      }
    };
  }

  function parseJSON(raw) {
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function defaultState() {
    return {
      schemaVersion: CONFIG.STORAGE.VERSION,
      seenGuide: DEFAULTS.seenGuide,
      perfMode: DEFAULTS.perfMode,
      updatedAt: Date.now(),
      lastGroup: DEFAULTS.lastGroup,
      quizStats: {},   // 第1阶段：作答记录缺省空对象
      mergeUndo: null  // 合并撤销锚点缺省空
    };
  }

  /** 把损坏内容另存备份，便于排查；失败也不影响主流程 */
  function backupCorrupt(raw) {
    try {
      localStorage.setItem(CONFIG.STORAGE.KEY + '.corrupt', String(raw).slice(0, 4096));
    } catch (err) {
      /* 忽略：备份失败不应阻塞启动 */
    }
  }

  /** 读取并校验；任何异常都回落到默认状态，并清理坏数据 */
  function readState() {
    if (!available) return defaultState();

    var raw = null;
    try {
      raw = localStorage.getItem(CONFIG.STORAGE.KEY);
    } catch (err) {
      available = false;
      report('storage-read', err);
      return defaultState();
    }

    if (!raw) return defaultState();

    if (raw.length > CONFIG.STORAGE.MAX_BYTES) {
      backupCorrupt(raw);
      try { localStorage.removeItem(CONFIG.STORAGE.KEY); } catch (err) { /* ignore */ }
      report('storage-read', new Error('存储体积超出上限，已重置'), true);
      return defaultState();
    }

    var parsed = parseJSON(raw);
    if (parsed === null) {
      backupCorrupt(raw);
      try { localStorage.removeItem(CONFIG.STORAGE.KEY); } catch (err) { /* ignore */ }
      report('storage-read', new Error('存储内容不是合法 JSON，已重置'), true);
      return defaultState();
    }

    var checked = validateState(parsed);
    if (!checked.ok) {
      backupCorrupt(raw);
      try { localStorage.removeItem(CONFIG.STORAGE.KEY); } catch (err) { /* ignore */ }
      report('storage-read', new Error('存储状态校验失败：' + checked.errors.join('；')), true);
      return defaultState();
    }

    return checked.value;
  }

  function init() {
    if (initialized) return status();
    initialized = true;

    // 探测 localStorage 是否真实可用（隐私模式 / 配额满都会抛异常）
    try {
      var probeKey = CONFIG.STORAGE.KEY + '.probe';
      localStorage.setItem(probeKey, '1');
      localStorage.removeItem(probeKey);
      available = true;
    } catch (err) {
      available = false;
      report('storage-probe', err);
    }

    memoryState = readState();
    return status();
  }

  function status() {
    return { initialized: initialized, persistent: available };
  }

  function getState() {
    if (!initialized) init();
    return U.cloneDeep(memoryState) || defaultState();
  }

  /**
   * 写入局部状态。
   * @returns {boolean} 是否成功持久化（内存降级时返回 false，但状态仍会更新）
   */
  function setState(patch) {
    if (!initialized) init();
    if (!patch || typeof patch !== 'object') return false;

    var next = {
      schemaVersion: CONFIG.STORAGE.VERSION,
      seenGuide: memoryState.seenGuide,
      perfMode: memoryState.perfMode,
      updatedAt: Date.now(),
      lastGroup: memoryState.lastGroup,
      quizStats: memoryState.quizStats || {},   // 第1阶段：默认沿用现有作答记录
      mergeUndo: memoryState.mergeUndo || null  // 合并撤销锚点默认沿用
    };
    if (typeof patch.seenGuide === 'boolean') next.seenGuide = patch.seenGuide;
    if (typeof patch.perfMode === 'boolean') next.perfMode = patch.perfMode;
    if (typeof patch.lastGroup === 'string') next.lastGroup = patch.lastGroup;
    // 第1阶段：作答记录只在显式传入时整体替换（单条写入由 Store.recordQuizAttempt 聚合后调用）
    if (patch.quizStats !== undefined) next.quizStats = sanitizeQuizStats(patch.quizStats);
    // 合并撤销锚点：只在显式传入时整体替换（null 表示清除）
    if (patch.mergeUndo !== undefined) next.mergeUndo = sanitizeMergeUndo(patch.mergeUndo);

    var checked = validateState(next);
    if (!checked.ok) {
      report('storage-write', new Error('拒绝写入非法状态：' + checked.errors.join('；')));
      return false;
    }

    memoryState = checked.value;

    if (!available) return false;

    try {
      var raw = JSON.stringify(checked.value);
      if (raw.length > CONFIG.STORAGE.MAX_BYTES) {
        throw new Error('状态体积超出上限');
      }
      localStorage.setItem(CONFIG.STORAGE.KEY, raw);
      return true;
    } catch (err) {
      available = false;
      report('storage-write', err);
      return false;
    }
  }

  function setSeenGuide(seen) {
    return setState({ seenGuide: seen === true });
  }

  function setPerfMode(enabled) {
    return setState({ perfMode: enabled === true });
  }

  /** 阶段九 IA：记录上次停留的左栏页签（存进现有偏好键，不新开 localStorage 键） */
  function setLastGroup(group) {
    return setState({ lastGroup: group });
  }

  /* ------------------------- 第1阶段：闯关作答记录 ------------------------- */

  /** 读取全部作答记录（深拷贝，外部改动不影响内存态），结构 { [qid]: {a,c,t,lc} } */
  function getQuizStats() {
    if (!initialized) init();
    var stats = memoryState && memoryState.quizStats ? memoryState.quizStats : {};
    return U.cloneDeep(stats) || {};
  }

  /** 整体替换作答记录（条目非法自动清洗）；返回是否成功持久化 */
  function setQuizStats(stats) {
    return setState({ quizStats: stats && typeof stats === 'object' ? stats : {} });
  }

  /* ------------------------- 合并撤销锚点 ------------------------- */

  /** 读取合并撤销锚点（深拷贝；无则 null） */
  function getMergeUndo() {
    if (!initialized) init();
    return U.cloneDeep(memoryState && memoryState.mergeUndo) || null;
  }

  /** 写入合并撤销锚点（非法自动清洗为 null）；返回是否成功持久化 */
  function setMergeUndo(info) {
    return setState({ mergeUndo: info && typeof info === 'object' ? info : null });
  }

  /** 清除合并撤销锚点 */
  function clearMergeUndo() {
    return setState({ mergeUndo: null });
  }

  window.KS.Storage = {
    init: init,
    getState: getState,
    setState: setState,
    setSeenGuide: setSeenGuide,
    setPerfMode: setPerfMode,
    setLastGroup: setLastGroup,
    getQuizStats: getQuizStats,
    setQuizStats: setQuizStats,
    getMergeUndo: getMergeUndo,
    setMergeUndo: setMergeUndo,
    clearMergeUndo: clearMergeUndo,
    validateState: validateState,
    parseJSON: parseJSON,
    status: status
  };
})();
