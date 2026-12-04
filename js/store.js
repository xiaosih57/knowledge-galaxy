/* =========================================================
   星系档案存储层（阶段二新增，对应纲领中的 js/store.js）
   - 存储根键 knowledge_galaxy_storage，与阶段一偏好存储（ks.knowledge-star.v1）完全隔离
   - 读取 / 写入全部做归一化与结构校验；残缺非法档案标记为「损坏档案」隔离，绝不连锁崩盘
   - 快照备份保留最近 3 份，破坏性操作前自动留档
   - 业务铁律落地：
       ① 星系完全独立，依赖只允许存在于同星系内部（relationIds 校验以本星系 id 集为界）
       ② 删除知识点时自动遍历同星系全部条目清理悬空引用
       ④ 删除星系的二次确认由 UI 层实现，本层只提供删除动作并在删除前自动快照
       ⑤ 导入合并时执行 ID 去重与依赖归一化校验
   - 所有核心逻辑 try-catch 收口，存储不可用时自动降级为内存模式
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var GS = CONFIG.GALAXY_STORAGE;
  var STATUS = CONFIG.STATUS;
  var U = KS.Utils;

  /* ------------------------- 内部状态 ------------------------- */

  // 内存中的主档案（持久化失败时仍保证本会话可用）
  var memory = null;
  // 损坏档案隔离区：只存在于内存，绝不写回存档，避免污染正常档案
  var corruptList = [];
  var initialized = false;
  var available = false;      // localStorage 是否真实可用
  var activeKey = GS.KEY;     // 调试入口：允许冒烟测试临时切换根键，避免污染真实存档
  var uidCounter = 0;

  /* ------------------------- 基础工具 ------------------------- */

  function report(scope, err, silent) {
    if (KS.Errors && typeof KS.Errors.report === 'function') {
      KS.Errors.report(scope, err, { silent: silent !== false });
    }
  }

  /**
   * 守卫式提示：Store 层不依赖 UI 初始化顺序（init 阶段 toast 容器可能还没挂载），
   * 延迟到当前调用栈结束后再发；toast 自身抛错绝不影响数据主流程。
   */
  function notify(type, message) {
    if (!(KS.UI && typeof KS.UI.toast === 'function')) return;
    setTimeout(function () {
      try {
        if (KS.UI && typeof KS.UI.toast === 'function') KS.UI.toast(type, message);
      } catch (err) { /* 提示失败不影响数据主流程 */ }
    }, 0);
  }

  /**
   * 阶段九：星系容量三段式校验（操作后的总数）。
   * - > HARD → 拒绝并提示「建议拆分为多个科目星系」
   * - SOFT ~ HARD → 允许并返回 warn（由 UI 弹黄色 toast）
   * - ≤ SOFT → 静默通过
   * @param {number} finalCount 操作后的知识点总数
   * @returns {{ok:boolean, warn:boolean, reason:string}}
   */
  function capacityCheck(finalCount) {
    var n = Math.max(0, Number(finalCount) || 0);
    if (n > LIMITS.MAX_KNOWLEDGE_HARD) {
      return {
        ok: false,
        warn: false,
        reason: '知识点数量将达 ' + n + '，超出硬上限 ' + LIMITS.MAX_KNOWLEDGE_HARD + '，建议拆分为多个科目星系'
      };
    }
    if (n > LIMITS.MAX_KNOWLEDGE_SOFT) {
      return {
        ok: true,
        warn: true,
        reason: '知识点数量 ' + n + ' 已超过软上限 ' + LIMITS.MAX_KNOWLEDGE_SOFT + '（未达硬上限 ' +
          LIMITS.MAX_KNOWLEDGE_HARD + '），建议拆分为多个科目星系'
      };
    }
    return { ok: true, warn: false, reason: '' };
  }

  /** 生成星系内 / 星系间全局唯一 ID：时间戳 + 计数器 + 随机段，复制星系时全部重新生成 */
  function uid(prefix) {
    uidCounter = (uidCounter + 1) % 0xffff;
    return prefix + '-' + Date.now().toString(36) + '-' + uidCounter.toString(36) +
      '-' + Math.random().toString(36).slice(2, 8);
  }

  function safeString(value, maxLength) {
    if (typeof value !== 'string') return '';
    var str = value;
    if (maxLength && str.length > maxLength) str = str.slice(0, maxLength);
    return str;
  }

  /**
   * 文本预处理（数据契约 ⑥）：
   * 剔除零宽字符、非法控制符；收敛大量连续空行；截断超长输入。
   * 只处理普通文本字段，formula 字段在萃取链路中会被完全跳过（字段隔离）。
   */
  function sanitizeText(value, maxLength) {
    try {
      var str = typeof value === 'string' ? value : String(value == null ? '' : value);
      str = str
        .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')            // 零宽字符
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') // 非法控制符（保留 \n \t）
        .replace(/[ \t]+\n/g, '\n')                              // 行尾空白
        .replace(/\n{3,}/g, '\n\n')                              // 大量连续空行收敛为 1 个空行
        .trim();
      var limit = Math.max(0, Number(maxLength) || 0);
      if (limit > 0 && str.length > limit) str = str.slice(0, limit);
      return str;
    } catch (err) {
      report('store-sanitize', err, true);
      return '';
    }
  }

  /**
   * 文本风险检测：特殊符号占比过高时返回 warning（用于预览区标红提醒）。
   * 特殊符号 = 除中英文、数字、空白与常用标点以外的字符。
   */
  function analyzeTextRisk(text) {
    try {
      var str = typeof text === 'string' ? text : '';
      var meaningful = str.replace(/\s/g, '');
      if (meaningful.length < 12) return { ratio: 0, warning: false };
      var cleaned = meaningful.replace(/[\u4e00-\u9fa5a-zA-Z0-9，。、；：？！“”‘’（）《》,.:;?!()\-_+/=%<>\[\]{}'"\\|*&#@$^~`]/g, '');
      var ratio = cleaned.length / meaningful.length;
      return {
        ratio: Math.round(ratio * 100) / 100,
        warning: ratio > LIMITS.TEXT_SYMBOL_WARN_RATIO
      };
    } catch (err) {
      report('store-analyze', err, true);
      return { ratio: 0, warning: false };
    }
  }

  /* ------------------------- 关系归一化与环检测 ------------------------- */

  /**
   * 依赖关系归一化（业务铁律 ⑤ / 数据契约）：
   * - relationIds 必须是本星系内的合法 id（禁止跨星系、禁止自环、去重、数量封顶）
   * - 悬空引用直接剔除，返回剔除数量供 UI 提示
   */
  function normalizeRelations(knowledgeList) {
    var removed = 0;
    if (!Array.isArray(knowledgeList)) return { list: knowledgeList || [], removed: 0 };

    var knownIds = Object.create(null);
    for (var i = 0; i < knowledgeList.length; i++) {
      if (knowledgeList[i] && knowledgeList[i].id) knownIds[knowledgeList[i].id] = true;
    }

    for (var j = 0; j < knowledgeList.length; j++) {
      var node = knowledgeList[j];
      if (!node) continue;
      var raw = Array.isArray(node.relationIds) ? node.relationIds : [];
      var cleaned = [];
      var seen = Object.create(null);
      for (var k = 0; k < raw.length && cleaned.length < LIMITS.MAX_RELATIONS_PER_NODE; k++) {
        var rid = typeof raw[k] === 'string' ? raw[k] : '';
        if (!rid || rid === node.id || seen[rid] || !knownIds[rid]) {
          removed += 1;
          continue;
        }
        seen[rid] = true;
        cleaned.push(rid);
      }
      node.relationIds = cleaned;
    }
    return { list: knowledgeList, removed: removed };
  }

  /**
   * 依赖环检测（迭代 DFS 三色标记，与渲染层 loader.detectCycles 算法一致但独立实现，
   * 存储层不依赖渲染层，保证模块边界清晰）。
   * 全局硬约束 6：任何依赖遍历最大深度 25（TRAVERSE_MAX_DEPTH），发现闭环告警并终止。
   * @returns {Array<Array<string>>} 最多 5 条闭环节点序列
   */
  function detectRelationCycles(knowledgeList) {
    var cycles = [];
    try {
      if (!Array.isArray(knowledgeList) || knowledgeList.length === 0) return cycles;

      var adjacency = Object.create(null);
      var color = Object.create(null);
      for (var i = 0; i < knowledgeList.length; i++) {
        var id = knowledgeList[i] && knowledgeList[i].id;
        if (!id) continue;
        adjacency[id] = [];
        color[id] = 0;
      }
      for (var j = 0; j < knowledgeList.length; j++) {
        var node = knowledgeList[j];
        if (!node || !adjacency[node.id]) continue;
        var rels = Array.isArray(node.relationIds) ? node.relationIds : [];
        for (var k = 0; k < rels.length; k++) {
          if (adjacency[rels[k]]) adjacency[node.id].push(rels[k]);
        }
      }

      for (var start in adjacency) {
        if (color[start] !== 0) continue;
        var stack = [{ id: start, index: 0, depth: 1 }];
        color[start] = 1;

        while (stack.length > 0 && cycles.length < 5) {
          var frame = stack[stack.length - 1];
          if (frame.depth > LIMITS.TRAVERSE_MAX_DEPTH) {
            // 深度兜底：超过 25 层强制终止该分支，防超深链路拖死遍历
            color[frame.id] = 2;
            stack.pop();
            continue;
          }
          var neighbors = adjacency[frame.id] || [];
          if (frame.index < neighbors.length) {
            var next = neighbors[frame.index];
            frame.index += 1;
            if (color[next] === 1) {
              var chain = [];
              for (var s = 0; s < stack.length; s++) chain.push(stack[s].id);
              var at = chain.indexOf(next);
              cycles.push(chain.slice(at >= 0 ? at : 0));
            } else if (color[next] === 0) {
              color[next] = 1;
              stack.push({ id: next, index: 0, depth: frame.depth + 1 });
            }
          } else {
            color[frame.id] = 2;
            stack.pop();
          }
        }
        if (cycles.length >= 5) break;
      }
    } catch (err) {
      report('store-cycle-detect', err, true);
    }
    return cycles;
  }

  /* ------------------------- 归一化校验层 ------------------------- */

  var STATUS_VALUES = [STATUS.NOT_MASTER, STATUS.CONSOLIDATE, STATUS.MASTER];

  /* 阶段2：期末复习卡片字段白名单（全部可选，缺失 / 非法时回落空数组，绝不因此判整条知识点非法） */
  var DIFFICULTY_LABELS = ['基础', '进阶', '综合'];

  /** 字符串数组清洗：仅接受字符串项，逐项 sanitize + 截断 + 去空，超限丢弃 */
  function normalizeStringList(raw, maxItems, maxLength) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    for (var i = 0; i < raw.length && list.length < maxItems; i++) {
      if (typeof raw[i] !== 'string') continue; // 非法项（对象 / 数字等）直接丢弃
      var text = sanitizeText(raw[i], maxLength);
      if (text) list.push(text);
    }
    return list;
  }

  /** 公式数组清洗：每项 { latex, note }，latex 为必填，note 可空 */
  function normalizeFormulaList(raw) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    for (var i = 0; i < raw.length && list.length < LIMITS.MAX_FORMULAS_PER_NODE; i++) {
      var item = raw[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      var latex = typeof item.latex === 'string' ? sanitizeText(item.latex, LIMITS.MAX_FORMULA_LENGTH) : '';
      if (!latex) continue; // 无公式主体的条目丢弃
      var note = typeof item.note === 'string' ? sanitizeText(item.note, 80) : '';
      list.push({ latex: latex, note: note });
    }
    return list;
  }

  /** 典型例题清洗：每项 { question, answer, steps[] }，分步过程最多 8 条 */
  function normalizeExampleList(raw) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    for (var i = 0; i < raw.length && list.length < LIMITS.MAX_EXAMPLES_PER_NODE; i++) {
      var item = raw[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      var question = typeof item.question === 'string' ? sanitizeText(item.question, 200) : '';
      var answer = typeof item.answer === 'string' ? sanitizeText(item.answer, 200) : '';
      var steps = normalizeStringList(item.steps, 8, 120);
      if (!question && !answer && steps.length === 0) continue; // 全空条目丢弃
      list.push({ question: question, answer: answer, steps: steps });
    }
    return list;
  }

  /** 难度文字标签：只接受「基础 / 进阶 / 综合」，其余回落空字符串（可选字段） */
  function normalizeDifficultyLabel(raw) {
    if (typeof raw !== 'string') return '';
    var label = sanitizeText(raw, 8);
    return DIFFICULTY_LABELS.indexOf(label) >= 0 ? label : '';
  }

  /** 归一化单个知识点：非法字段回落默认值 / 剔除，绝不抛异常 */
  function normalizeKnowledge(raw, knownIds) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

    var id = typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.id) ? raw.id : '';
    if (!id || knownIds[id]) return null; // id 缺失、非法或重复 → 判定该条目不可信

    var name = sanitizeText(raw.name, 40);
    if (!name) return null; // 名称是知识点最小可用字段

    // 第4阶段补强：源头 id（复制 / 导入链路回指原始包节点 id，多次复制可追到源头）。
    // 仅接受合法 id 字符串；缺失 / 非法回落空串，不影响其余字段
    var sourceId = typeof raw.sourceId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(raw.sourceId)
      ? raw.sourceId
      : '';

    var weight = U.clamp(raw.weight, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, 50);
    var status = STATUS_VALUES.indexOf(raw.status) >= 0 ? raw.status : STATUS.NOT_MASTER;
    var groupTag = sanitizeText(raw.groupTag, LIMITS.MAX_GROUP_TAG).slice(0, LIMITS.MAX_GROUP_TAG);

    // formula 字段隔离：只允许纯字符串，长度封顶，绝不参与依赖挖掘
    var formula = typeof raw.formula === 'string' ? sanitizeText(raw.formula, LIMITS.MAX_FORMULA_LENGTH) : '';

    // 原始 relationIds 先粗截保留，交给 normalizeRelations 统一清洗
    // （悬空 / 自环 / 重复引用在此处计数并剔除，供导入告警使用）
    var rawRelations = Array.isArray(raw.relationIds)
      ? raw.relationIds.slice(0, LIMITS.MAX_RELATIONS_PER_NODE * 2)
      : [];

    // 关键要点：仅接受数组，逐条清洗并截断 40 字，最多 MAX_KEY_POINTS 条；非法/缺失回落空数组
    var keyPoints = [];
    if (Array.isArray(raw.keyPoints)) {
      for (var p = 0; p < raw.keyPoints.length && keyPoints.length < LIMITS.MAX_KEY_POINTS; p++) {
        var point = sanitizeText(raw.keyPoints[p], 40);
        if (point) keyPoints.push(point);
      }
    }

    // 阶段2：期末复习卡片字段（全部可选，逐项白名单清洗，超限截断，非法项丢弃）
    var formulas = normalizeFormulaList(raw.formulas);
    var derivation = normalizeStringList(raw.derivation, 6, 160);
    var examples = normalizeExampleList(raw.examples);
    var pitfalls = normalizeStringList(raw.pitfalls, LIMITS.MAX_PITFALLS_PER_NODE, 120);
    var examTips = normalizeStringList(raw.examTips, 5, 120);
    var difficultyLabel = normalizeDifficultyLabel(raw.difficultyLabel);

    return {
      id: id,
      name: name,
      sourceId: sourceId, // 第4阶段：题库归属链路（节点 id → sourceId → 归一化 tag → 静默跳过）
      content: sanitizeText(raw.content, LIMITS.MAX_CONTENT_LENGTH),
      keyPoints: keyPoints,
      formula: formula,
      formulas: formulas,           // 阶段2：多公式数组 { latex, note }
      derivation: derivation,       // 阶段2：推导要点
      examples: examples,           // 阶段2：典型例题 { question, answer, steps[] }
      pitfalls: pitfalls,           // 阶段2：易错点
      examTips: examTips,           // 阶段2：考点提示
      difficultyLabel: difficultyLabel, // 阶段2：难度文字标签（基础 / 进阶 / 综合）
      weight: weight,
      relationIds: rawRelations,
      status: status,
      groupTag: groupTag
    };
  }

  /**
   * 归一化整个星系。
   * @returns {{ok: boolean, errors: string[], value: object|null, cycles: Array, droppedNodes: number}}
   */
  function normalizeGalaxy(raw) {
    var errors = [];
    var warnings = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, errors: ['星系必须是普通对象'], value: null, cycles: [], droppedNodes: 0, warnings: [] };
    }

    var galaxyId = typeof raw.galaxyId === 'string' && raw.galaxyId
      ? sanitizeText(raw.galaxyId, 64)
      : '';
    if (!galaxyId) errors.push('缺少合法的 galaxyId');

    var galaxyName = sanitizeText(raw.galaxyName, LIMITS.MAX_GALAXY_NAME);
    if (!galaxyName) {
      galaxyName = '未命名星系';
      errors.push('星系名称缺失，已回落为「未命名星系」');
    }

    var rawList = Array.isArray(raw.knowledgeList) ? raw.knowledgeList : [];
    if (!Array.isArray(raw.knowledgeList)) errors.push('knowledgeList 不是数组，已按空列表处理');

    // 阶段九：三段式容量校验（超 HARD 拒绝 / SOFT~HARD 允许并 warn / ≤SOFT 静默）
    var capCheck = capacityCheck(rawList.length);
    if (!capCheck.ok) {
      errors.push(capCheck.reason);
    } else if (capCheck.warn) {
      warnings.push(capCheck.reason);
    }

    var knownIds = Object.create(null);
    var knowledgeList = [];
    var droppedNodes = 0;
    var cap = Math.min(rawList.length, LIMITS.MAX_KNOWLEDGE_HARD);
    for (var i = 0; i < cap; i++) {
      var node = normalizeKnowledge(rawList[i], knownIds);
      if (!node) {
        droppedNodes += 1;
        continue;
      }
      knownIds[node.id] = true;
      knowledgeList.push(node);
    }
    if (droppedNodes > 0) errors.push('有 ' + droppedNodes + ' 个知识点字段非法，已被归一化剔除');

    var relResult = normalizeRelations(knowledgeList);
    var cycles = detectRelationCycles(knowledgeList);
    var now = Date.now();
    var createTime = U.isFiniteNumber(raw.createTime) && raw.createTime >= 0 ? raw.createTime : now;
    var updateTime = U.isFiniteNumber(raw.updateTime) && raw.updateTime >= 0 ? raw.updateTime : now;

    // 题库绑定：星系级持久化字段（白名单，缺失 / 非法回落空串，不影响其余字段）。
    // 归属解析只认这条显式绑定或加载摘要 id，绝不再用名称启发式猜测。
    var rawMeta = raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta) ? raw.meta : {};
    var quizPackId = typeof rawMeta.quizPackId === 'string' ? sanitizeText(rawMeta.quizPackId, 64) : '';

    return {
      ok: errors.length === 0,
      errors: errors,
      warnings: warnings, // 阶段九：SOFT~HARD 之间的容量告警（不阻断载入）
      cycles: cycles,
      droppedNodes: droppedNodes,
      removedRels: relResult.removed, // 归一化剔除的悬空 / 非法依赖数量（供导入提示）
      value: {
        galaxyId: galaxyId || uid('gx'),
        galaxyName: galaxyName,
        knowledgeList: knowledgeList,
        createTime: createTime,
        updateTime: updateTime,
        meta: {
          quizPackId: quizPackId // 用户显式绑定的题库 id；空串表示未绑定
        }
      }
    };
  }

  /* ------------------------- 损坏档案隔离 ------------------------- */

  /** 把无法归一化的星系原文放入隔离区（只进内存，绝不回写存档） */
  function isolateCorrupt(raw, reason) {
    try {
      var snippet = '';
      try { snippet = JSON.stringify(raw); } catch (err) { snippet = String(raw); }
      corruptList.push({
        corruptId: uid('corrupt'),
        reason: String(reason || '结构校验失败'),
        snippet: snippet.slice(0, 300),
        detectedAt: Date.now()
      });
      if (corruptList.length > 10) corruptList.shift(); // 隔离区也封顶，防异常风暴
    } catch (err) {
      report('store-isolate', err, true);
    }
  }

  /* ------------------------- 读取 / 持久化 ------------------------- */

  function defaultArchive() {
    return {
      version: GS.VERSION,
      galaxyList: [],
      meta: {
        lastActiveGalaxyId: null,
        backupList: [],
        version: GS.VERSION
      }
    };
  }

  function parseJSON(raw) {
    try { return JSON.parse(raw); } catch (err) { return null; }
  }

  /**
   * 从 localStorage 读取档案并逐星系归一化：
   * - 整体 JSON 损坏 / 超限 → 整体隔离，回落空档案
   * - 单个星系损坏 → 该星系进入隔离区，其余星系照常加载（绝不让一颗坏星系炸掉整个存档）
   */
  function loadRoot() {
    if (!available) return defaultArchive();

    var raw = null;
    try {
      raw = localStorage.getItem(activeKey);
    } catch (err) {
      available = false;
      report('store-read', err);
      return defaultArchive();
    }
    if (!raw) return defaultArchive();

    if (raw.length > GS.MAX_BYTES) {
      isolateCorrupt(raw.slice(0, 2000), '档案总体积超出上限 ' + GS.MAX_BYTES + ' 字节');
      try { localStorage.removeItem(activeKey); } catch (err) { /* ignore */ }
      report('store-read', new Error('星系档案体积超出上限，已整体隔离并重置'), true);
      return defaultArchive();
    }

    var parsed = parseJSON(raw);
    if (parsed === null) {
      isolateCorrupt(raw.slice(0, 2000), '存档内容不是合法 JSON');
      try { localStorage.removeItem(activeKey); } catch (err) { /* ignore */ }
      report('store-read', new Error('星系档案 JSON 损坏，已隔离并重置'), true);
      return defaultArchive();
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      isolateCorrupt(parsed, '档案根节点不是普通对象');
      return defaultArchive();
    }

    // 版本兼容：只接受当前及更早版本；更高版本交给人工处理（避免误降级写坏数据）
    if (U.isFiniteNumber(parsed.version) && parsed.version > GS.VERSION) {
      isolateCorrupt(parsed, '档案版本 v' + parsed.version + ' 高于当前支持 v' + GS.VERSION + '，已隔离保护');
      return defaultArchive();
    }

    var archive = defaultArchive();

    // 逐星系归一化：损坏星系进隔离区，合法星系照常加载
    var rawList = Array.isArray(parsed.galaxyList) ? parsed.galaxyList : [];
    for (var i = 0; i < rawList.length && archive.galaxyList.length < LIMITS.MAX_GALAXIES; i++) {
      var checked = normalizeGalaxy(rawList[i]);
      if (!checked.value) {
        isolateCorrupt(rawList[i], checked.errors.join('；') || '结构校验失败');
        continue;
      }
      if (checked.errors.length > 0 || checked.cycles.length > 0) {
        // 有瑕疵但可修复的星系：保留归一化结果，同时留一条损坏记录说明修复内容
        var note = checked.errors.join('；') || '';
        if (checked.cycles.length > 0) {
          note += (note ? '；' : '') + '检测到 ' + checked.cycles.length + ' 处依赖闭环（已保留数据，路径遍历会强制限深）';
        }
        isolateCorrupt({ galaxyName: checked.value.galaxyName, _note: note }, '已自动修复：' + note);
      }
      archive.galaxyList.push(checked.value);
    }

    // meta 归一化
    var meta = parsed.meta && typeof parsed.meta === 'object' && !Array.isArray(parsed.meta) ? parsed.meta : {};
    var lastActive = typeof meta.lastActiveGalaxyId === 'string' ? meta.lastActiveGalaxyId : null;
    archive.meta.lastActiveGalaxyId = lastActive;

    var backups = Array.isArray(meta.backupList) ? meta.backupList : [];
    for (var b = 0; b < backups.length && archive.meta.backupList.length < GS.BACKUP_COUNT; b++) {
      var snap = backups[b];
      if (!snap || typeof snap !== 'object' || typeof snap.data !== 'string') continue;
      if (snap.data.length > GS.SNAPSHOT_MAX_BYTES) continue;
      archive.meta.backupList.push({
        time: U.isFiniteNumber(snap.time) ? snap.time : Date.now(),
        label: safeString(snap.label, 60),
        size: snap.data.length,
        data: snap.data
      });
    }

    return archive;
  }

  /** 当前内存档案 → 可持久化对象（白名单字段，杜绝脏数据回流） */
  function buildPersistObject() {
    return {
      version: GS.VERSION,
      galaxyList: memory.galaxyList,
      meta: {
        lastActiveGalaxyId: memory.meta.lastActiveGalaxyId,
        backupList: memory.meta.backupList,
        version: GS.VERSION
      }
    };
  }

  /**
   * 持久化：全量校验 → 序列化 → 体积检查 → 写入。
   * 写失败（配额满 / 隐私模式）只降级为内存会话，绝不抛异常阻断主流程。
   * 任务4：体积超过 MAX_BYTES*0.8 时先自动丢弃最旧快照再写一次；仍超限才返回 false 并提示清理。
   * @param {{noQuotaToast?: boolean}} [options] 迁移等内部流程可关闭红色提示，避免与自身 warn 重复
   * @returns {{ok: boolean, reason: string, degraded: boolean}}
   */
  function persist(options) {
    var opts = options || {};
    var result = { ok: false, reason: '', degraded: false };
    try {
      // 写前全量校验：任何一颗星系归一化不过关都拒绝落盘（宁可少存，不存脏数据）
      for (var i = 0; i < memory.galaxyList.length; i++) {
        var checked = normalizeGalaxy(memory.galaxyList[i]);
        if (!checked.ok) {
          result.reason = '拒绝写入：星系「' + memory.galaxyList[i].galaxyName + '」校验失败（' + checked.errors[0] + '）';
          report('store-write', new Error(result.reason), true);
          return result;
        }
      }

      var payload = buildPersistObject();
      var raw = JSON.stringify(payload);
      // 任务4：80% 配额门槛——循环丢弃最旧快照直到低于门槛或快照耗尽（不动 MAX_BYTES 本身）
      var droppedSnapshots = 0;
      var droppedBytes = 0;
      while (raw.length > GS.MAX_BYTES * 0.8 && memory.meta.backupList.length > 0) {
        var dropped = memory.meta.backupList.pop();
        droppedSnapshots += 1;
        droppedBytes += dropped.size || 0;
        payload = buildPersistObject();
        raw = JSON.stringify(payload);
      }
      if (droppedSnapshots > 0) {
        notify('info', '为写入腾出空间，已丢弃最旧快照 ' + droppedSnapshots + ' 份（释放 ' +
          (droppedBytes / 1024).toFixed(1) + ' KB）');
      }
      if (raw.length > GS.MAX_BYTES) {
        result.reason = droppedSnapshots > 0
          ? '已丢弃 ' + droppedSnapshots + ' 份快照仍超出上限，体积主要由星系本体构成'
          : '档案体积超出上限（' + raw.length + ' / ' + GS.MAX_BYTES + ' 字节），请删除部分星系或减少快照';
        report('store-write', new Error(result.reason), true);
        // 任务4：可感知的红色提示，数字全部从实际体积与上限派生
        if (opts.noQuotaToast !== true) {
          notify('error', '档案体积 ' + Math.ceil(raw.length / 1024) + ' KB / ' +
            Math.round(GS.MAX_BYTES / 1024) + ' KB，请先导出并清理旧快照');
        }
        return result;
      }

      if (!available) {
        result.ok = true; // 内存降级模式：会话内可用
        result.degraded = true;
        result.reason = '内存降级';
        return result;
      }

      try {
        localStorage.setItem(activeKey, raw);
        result.ok = true;
      } catch (err) {
        available = false;
        report('store-write', err);
        result.reason = '写入 localStorage 失败，已降级为内存会话';
      }
      return result;
    } catch (err) {
      report('store-write', err);
      result.reason = '持久化过程发生未知异常';
      return result;
    }
  }

  /* ------------------------- 初始化 ------------------------- */

  function init() {
    if (initialized) return status();
    initialized = true;

    // 探测 localStorage 真实可用性（隐私模式 / 配额满都会抛异常）
    try {
      var probeKey = activeKey + '.probe';
      localStorage.setItem(probeKey, '1');
      localStorage.removeItem(probeKey);
      available = true;
    } catch (err) {
      available = false;
      report('store-probe', err, true);
    }

    memory = loadRoot();

    // 任务1：初始化后执行一次性 legacy 整档快照迁移（页面运行期间不重复触发）
    migrateLegacySnapshots();

    // lastActiveGalaxyId 兼容修复：指向不存在的星系时回落到第一颗
    if (memory.meta.lastActiveGalaxyId) {
      var found = findGalaxy(memory.meta.lastActiveGalaxyId);
      if (!found && memory.galaxyList.length > 0) {
        memory.meta.lastActiveGalaxyId = memory.galaxyList[0].galaxyId;
      }
    }
    if (!memory.meta.lastActiveGalaxyId && memory.galaxyList.length > 0) {
      memory.meta.lastActiveGalaxyId = memory.galaxyList[0].galaxyId;
    }

    return status();
  }

  function status() {
    var bytes = 0;
    try { bytes = (JSON.stringify(buildPersistObject()) || '').length; } catch (err) { bytes = 0; }
    return {
      initialized: initialized,
      persistent: available,
      galaxyCount: memory ? memory.galaxyList.length : 0,
      corruptCount: corruptList.length,
      backupCount: memory ? memory.meta.backupList.length : 0,
      bytes: bytes,
      maxBytes: GS.MAX_BYTES
    };
  }

  /* ------------------------- 查询 ------------------------- */

  function findGalaxy(galaxyId) {
    if (!memory || typeof galaxyId !== 'string') return null;
    for (var i = 0; i < memory.galaxyList.length; i++) {
      if (memory.galaxyList[i].galaxyId === galaxyId) return memory.galaxyList[i];
    }
    return null;
  }

  /** 星系列表摘要（每次返回全新拷贝，外部拿不到内部引用） */
  function listGalaxies() {
    if (!memory) return [];
    var result = [];
    for (var i = 0; i < memory.galaxyList.length; i++) {
      var g = memory.galaxyList[i];
      result.push({
        galaxyId: g.galaxyId,
        galaxyName: g.galaxyName,
        nodeCount: g.knowledgeList.length,
        createTime: g.createTime,
        updateTime: g.updateTime
      });
    }
    return result;
  }

  /** 深拷贝读取星系（外部修改不会污染存档） */
  function getGalaxy(galaxyId) {
    var g = findGalaxy(galaxyId);
    return g ? U.cloneDeep(g) : null;
  }

  function getActiveGalaxyId() {
    return memory && memory.meta.lastActiveGalaxyId ? memory.meta.lastActiveGalaxyId : null;
  }

  function getActiveGalaxy() {
    return getGalaxy(getActiveGalaxyId());
  }

  /**
   * 进度统计（业务铁律 ③）：基数永远是星系全部知识点，
   * 与视觉筛选 / 分组隐藏完全无关，保证百分比永远反映真实掌握进度。
   */
  function computeStats(galaxy) {
    var empty = { total: 0, master: 0, consolidate: 0, notMaster: 0, percent: 0 };
    if (!galaxy || !Array.isArray(galaxy.knowledgeList)) return empty;

    var total = galaxy.knowledgeList.length;
    if (total === 0) return empty;

    var master = 0, consolidate = 0;
    for (var i = 0; i < total; i++) {
      var st = galaxy.knowledgeList[i] && galaxy.knowledgeList[i].status;
      if (st === STATUS.MASTER) master += 1;
      else if (st === STATUS.CONSOLIDATE) consolidate += 1;
    }
    return {
      total: total,
      master: master,
      consolidate: consolidate,
      notMaster: total - master - consolidate,
      percent: Math.round((master / total) * 100)
    };
  }

  function getStats(galaxyId) {
    return computeStats(getGalaxy(galaxyId || getActiveGalaxyId()));
  }

  /** 收集星系内全部非空分组标签（用于分组标签筛选条） */
  function getGroupTags(galaxy) {
    var tags = [];
    if (!galaxy || !Array.isArray(galaxy.knowledgeList)) return tags;
    var seen = Object.create(null);
    for (var i = 0; i < galaxy.knowledgeList.length; i++) {
      var tag = galaxy.knowledgeList[i] && galaxy.knowledgeList[i].groupTag;
      if (tag && !seen[tag]) {
        seen[tag] = true;
        tags.push(tag);
      }
    }
    return tags;
  }

  function getCorruptList() {
    return corruptList.slice();
  }

  function deleteCorrupt(corruptId) {
    for (var i = 0; i < corruptList.length; i++) {
      if (corruptList[i].corruptId === corruptId) {
        corruptList.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  function clearCorrupt() {
    corruptList.length = 0;
  }

  /* ------------------------- 快照备份 ------------------------- */

  /**
   * 快照单个星系（任务1 快照瘦身，最多保留最近 GS.BACKUP_COUNT = 3 份）。
   * - 只序列化目标星系（默认当前激活星系），不再产生整档快照
   * - 顶层 snapshotFormat:2 标记新格式，供 legacy 整档快照迁移幂等识别
   * - 体积封顶 SNAPSHOT_MAX_BYTES，超出则拒绝本次快照
   * @param {string} label
   * @param {string} [galaxyId] 指定目标星系（恢复快照前的备份用）
   * @returns {{ok:boolean, reason:string, time:number}}
   */
  function takeSnapshot(label, galaxyId) {
    var result = { ok: false, reason: '', time: 0 };
    try {
      if (!memory) return result;
      var targetId = typeof galaxyId === 'string' && galaxyId ? galaxyId : getActiveGalaxyId();
      var target = targetId ? findGalaxy(targetId) : null;
      if (!target) {
        result.reason = '当前没有可快照的星系';
        return result;
      }
      var payload = {
        snapshotFormat: 2, // 新格式：单星系快照
        galaxyList: [target],
        meta: { lastActiveGalaxyId: target.galaxyId, backupList: [], version: GS.VERSION }
      };
      var data = JSON.stringify(payload);
      if (data.length > GS.SNAPSHOT_MAX_BYTES) {
        result.reason = '档案体积超出单份快照上限，已跳过本次快照';
        return result;
      }

      // 时间戳去重：同一毫秒内连续快照时顺延，保证撤销锚点按时间能唯一定位
      var stamp = Date.now();
      for (var t = 0; t < memory.meta.backupList.length; t++) {
        if (memory.meta.backupList[t].time >= stamp) stamp = memory.meta.backupList[t].time + 1;
      }
      var snapRecord = {
        time: stamp,
        label: safeString(label, 60) || '手动快照',
        size: data.length,
        data: data
      };
      memory.meta.backupList.unshift(snapRecord);
      while (memory.meta.backupList.length > GS.BACKUP_COUNT) memory.meta.backupList.pop();

      var saved = persist();
      // 任务4 配额清理可能把刚插入的这份也挤掉：如实返回失败，避免调用方拿错快照当锚点
      var kept = memory.meta.backupList.indexOf(snapRecord) >= 0;
      result.ok = saved.ok && kept;
      result.time = snapRecord.time;
      result.reason = !saved.ok ? saved.reason
        : (!kept ? '快照未能保留（档案体积超限，已自动清理）' : '');
      return result;
    } catch (err) {
      report('store-snapshot', err);
      result.reason = '快照过程发生异常';
      return result;
    }
  }

  function getBackupList() {
    if (!memory) return [];
    return memory.meta.backupList.map(function (snap) {
      return { time: snap.time, label: snap.label, size: snap.size };
    });
  }

  /**
   * 恢复指定快照（index 从 0 开始，默认最新一份）。
   * 任务1 语义变更：只替换快照内的目标星系，其它星系与作答统计完全不动。
   * - 目标星系：快照 meta.lastActiveGalaxyId 命中项 → 唯一星系 → 首颗（兼容旧整档快照）
   * - 恢复前自动快照「被恢复的那颗星系」，保证误恢复可撤销
   */
  function restoreSnapshot(index) {
    var result = { ok: false, reason: '' };
    try {
      if (!memory || memory.meta.backupList.length === 0) {
        result.reason = '当前没有可用快照';
        return result;
      }
      var at = U.clamp(index, 0, memory.meta.backupList.length - 1, 0);
      var snap = memory.meta.backupList[at];
      var parsed = parseJSON(snap.data);
      if (!parsed || !Array.isArray(parsed.galaxyList) || parsed.galaxyList.length === 0) {
        result.reason = '快照内容校验失败，已拒绝恢复';
        return result;
      }

      // 目标星系选择：旧整档快照按自身 lastActiveGalaxyId 定位，新单星系快照直接取唯一项
      var snapActive = parsed.meta && typeof parsed.meta === 'object' &&
        typeof parsed.meta.lastActiveGalaxyId === 'string' ? parsed.meta.lastActiveGalaxyId : '';
      var rawTarget = null;
      for (var i = 0; i < parsed.galaxyList.length; i++) {
        if (parsed.galaxyList[i] && parsed.galaxyList[i].galaxyId === snapActive) {
          rawTarget = parsed.galaxyList[i];
          break;
        }
      }
      if (!rawTarget) rawTarget = parsed.galaxyList[0];

      var checked = normalizeGalaxy(rawTarget);
      if (!checked.value) {
        result.reason = '快照星系校验失败：' + checked.errors.join('；');
        return result;
      }

      // 恢复前只备份被恢复的这颗星系（不是当时激活星系）
      takeSnapshot('恢复前自动备份', checked.value.galaxyId);

      // 只替换目标星系：存在则原地替换，不存在则追加恢复；其它星系与偏好统计不动
      var idx = -1;
      for (var j = 0; j < memory.galaxyList.length; j++) {
        if (memory.galaxyList[j].galaxyId === checked.value.galaxyId) { idx = j; break; }
      }
      if (idx >= 0) memory.galaxyList[idx] = checked.value;
      else memory.galaxyList.push(checked.value);

      // 激活指针只在为空 / 悬空时回落到恢复星系，绝不强行改写用户当前所在星系
      if (!findGalaxy(memory.meta.lastActiveGalaxyId)) {
        memory.meta.lastActiveGalaxyId = checked.value.galaxyId;
      }

      var saved = persist();
      result.ok = saved.ok;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-restore', err);
      result.reason = '恢复快照过程发生异常';
      return result;
    }
  }

  /**
   * 任务1：legacy 整档快照 → 单星系快照的一次性迁移（仅 init 后触发，页面运行期间不重复）。
   * - legacy 判定：快照 data 解析后顶层有 galaxyList 数组，且无 snapshotFormat:2
   * - 目标星系 = 快照自身 meta.lastActiveGalaxyId；已不存在 → 按任务5直接丢弃
   * - 裁剪后校验节点数一致，不一致 → 跳过不写并 toast('warn')
   * - 写回失败 → 内存 backupList 回滚到迁移前、legacy 原样保留、available 不被改写
   * - 成功快照打 snapshotFormat:2，下次加载幂等
   */
  function migrateLegacySnapshots() {
    try {
      if (!memory || memory.meta.backupList.length === 0) return;
      var prevList = U.cloneDeep(memory.meta.backupList);
      var prevAvailable = available;
      var beforeBytes = 0;
      for (var b0 = 0; b0 < prevList.length; b0++) beforeBytes += prevList[b0].size || 0;

      var nextList = [];
      var migrated = 0;
      var dropped = 0;
      var droppedBytes = 0;

      for (var i = 0; i < prevList.length; i++) {
        var snap = prevList[i];
        var parsed = parseJSON(snap.data);
        var isLegacy = parsed && typeof parsed === 'object' &&
          Array.isArray(parsed.galaxyList) && parsed.snapshotFormat !== 2;
        if (!isLegacy) { nextList.push(snap); continue; }

        var meta = parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {};
        var targetId = typeof meta.lastActiveGalaxyId === 'string' ? meta.lastActiveGalaxyId : '';
        var target = null;
        for (var g = 0; g < parsed.galaxyList.length; g++) {
          var cand = parsed.galaxyList[g];
          if (cand && cand.galaxyId === targetId) { target = cand; break; }
        }
        // 严格按快照自身的 lastActiveGalaxyId 定位；该 id 存在但快照里没有对应星系 → 视为失效
        if (!target && !targetId && parsed.galaxyList.length === 1) target = parsed.galaxyList[0];

        // 目标星系已不存在：按任务5规则直接丢弃该快照
        if (!target || !findGalaxy(target.galaxyId)) {
          dropped += 1;
          droppedBytes += snap.size || 0;
          continue;
        }

        var originalCount = Array.isArray(target.knowledgeList) ? target.knowledgeList.length : 0;
        var trimmedData = JSON.stringify({
          snapshotFormat: 2,
          galaxyList: [target],
          meta: { lastActiveGalaxyId: target.galaxyId, backupList: [], version: GS.VERSION }
        });
        var trimmedParsed = parseJSON(trimmedData);
        var trimmedNode = trimmedParsed && trimmedParsed.galaxyList && trimmedParsed.galaxyList[0];
        var trimmedCount = trimmedNode && Array.isArray(trimmedNode.knowledgeList)
          ? trimmedNode.knowledgeList.length : -1;
        if (trimmedCount !== originalCount || trimmedData.length > GS.SNAPSHOT_MAX_BYTES) {
          notify('warn', '旧快照「' + snap.label + '」迁移校验未通过，已保留原样');
          nextList.push(snap);
          continue;
        }

        migrated += 1;
        nextList.push({ time: snap.time, label: snap.label, size: trimmedData.length, data: trimmedData });
      }

      if (migrated === 0 && dropped === 0) return;

      memory.meta.backupList = nextList;
      // 写前计算体积（失败原因里如实给出）
      var rawLength = 0;
      try { rawLength = JSON.stringify(buildPersistObject()).length; } catch (err) { rawLength = 0; }
      var saved = persist({ noQuotaToast: true });
      if (!saved.ok) {
        memory.meta.backupList = prevList;
        available = prevAvailable; // 迁移失败绝不改写成「存储不可用」
        notify('warn', '旧快照迁移失败（' + (saved.reason || ('体积 ' + rawLength + ' 字节')) + '），已保留原快照');
        return;
      }

      var afterBytes = 0;
      for (var j = 0; j < nextList.length; j++) afterBytes += nextList[j].size || 0;
      if (migrated > 0) {
        notify('info', '已迁移 ' + migrated + ' 份旧快照，' +
          Math.round(beforeBytes / 1024) + ' KB → ' + Math.round(afterBytes / 1024) + ' KB');
      }
      if (dropped > 0) {
        notify('info', '已清理 ' + dropped + ' 份失效快照，释放 ' +
          (droppedBytes / 1024).toFixed(1) + ' KB');
      }
    } catch (err) {
      report('store-snapshot-migrate', err, true);
    }
  }

  /* ------------------------- 星系 CRUD ------------------------- */

  /** 星系名称去重修饰（复制 / 重复导入时自动追加序号，名称非唯一键，仅作展示友好） */
  function dedupeName(baseName) {
    var names = Object.create(null);
    for (var i = 0; i < memory.galaxyList.length; i++) names[memory.galaxyList[i].galaxyName] = true;
    if (!names[baseName]) return baseName;
    for (var n = 2; n < 100; n++) {
      if (!names[baseName + ' (' + n + ')']) return baseName + ' (' + n + ')';
    }
    return baseName + ' (' + Date.now().toString(36) + ')';
  }

  function touch(galaxy) {
    galaxy.updateTime = Date.now();
  }

  function createGalaxy(name) {
    var result = { ok: false, galaxyId: null, reason: '', degraded: false };
    try {
      if (!memory) init();
      if (memory.galaxyList.length >= LIMITS.MAX_GALAXIES) {
        result.reason = '星系数量已达上限 ' + LIMITS.MAX_GALAXIES + '，请先清理不需要的档案';
        return result;
      }
      var cleanName = sanitizeText(name, LIMITS.MAX_GALAXY_NAME);
      if (!cleanName) {
        result.reason = '星系名称不能为空';
        return result;
      }

      var now = Date.now();
      var galaxy = {
        galaxyId: uid('gx'),
        galaxyName: dedupeName(cleanName),
        knowledgeList: [],
        createTime: now,
        updateTime: now
      };
      var prevActiveId = memory.meta.lastActiveGalaxyId;
      var prevLength = memory.galaxyList.length;
      memory.galaxyList.push(galaxy);
      memory.meta.lastActiveGalaxyId = galaxy.galaxyId;

      var saved = persist();
      if (!saved.ok) {
        memory.galaxyList.splice(prevLength);                 // 撤掉刚 push 的这颗
        memory.meta.lastActiveGalaxyId = prevActiveId;        // 还原激活指针
        result.ok = false;
        result.galaxyId = null;                               // 关键：失败必须置空
        result.degraded = false;
        result.reason = saved.reason;
        return result;
      }
      result.ok = true;
      result.degraded = saved.degraded === true;
      result.galaxyId = galaxy.galaxyId;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-create', err);
      result.reason = '创建星系过程发生异常';
      return result;
    }
  }

  function setActive(galaxyId) {
    try {
      if (!findGalaxy(galaxyId)) return false;
      memory.meta.lastActiveGalaxyId = galaxyId;
      persist();
      return true;
    } catch (err) {
      report('store-set-active', err);
      return false;
    }
  }

  /**
   * 为星系显式绑定题库（写回星系 meta.quizPackId 并立即持久化）。
   * - 只接受已注册题库 id 或空串（解绑），拒绝写入无法解析的脏引用
   * - 落盘失败时回滚 meta，绝不出现「内存已绑、存档未绑」的假成功
   * @returns {{ok:boolean, reason:string, quizPackId:string, degraded:boolean}}
   */
  function setGalaxyQuizPackId(galaxyId, quizPackId) {
    var result = { ok: false, reason: '', quizPackId: '', degraded: false };
    try {
      if (!memory) init();
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) {
        result.reason = '星系不存在或已被删除';
        return result;
      }
      var next = typeof quizPackId === 'string' ? sanitizeText(quizPackId, 64) : '';
      if (next && !(KS.Quiz && typeof KS.Quiz.get === 'function' && KS.Quiz.get(next))) {
        result.reason = '题库不存在：' + next;
        return result;
      }

      var prevMeta = galaxy.meta && typeof galaxy.meta === 'object' ? U.cloneDeep(galaxy.meta) : null;
      galaxy.meta = galaxy.meta && typeof galaxy.meta === 'object' ? galaxy.meta : {};
      galaxy.meta.quizPackId = next;
      touch(galaxy);

      var saved = persist();
      if (!saved.ok) {
        if (prevMeta === null) delete galaxy.meta;
        else galaxy.meta = prevMeta;
        result.reason = saved.reason;
        return result;
      }
      result.ok = true;
      result.quizPackId = next;
      result.degraded = saved.degraded === true;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-quiz-bind', err);
      result.reason = '题库绑定过程发生异常';
      return result;
    }
  }

  /**
   * 重命名星系（只改展示名，knowledgeList / relationIds / meta 一律不动）。
   * - 名称清洗后为空 → 拒绝；长度上限 LIMITS.MAX_GALAXY_NAME
   * - 与其他星系重名时自动追加 ' (2)' 类序号，不做静默覆盖
   * - 落盘失败回滚旧名并返回 ok:false，绝不出现「内存已改、存档未改」的假成功
   * @returns {{ok:boolean, reason:string, galaxyName:string, degraded:boolean}}
   */
  function setGalaxyName(galaxyId, name) {
    var result = { ok: false, reason: '', galaxyName: '', degraded: false };
    try {
      if (!memory) init();
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) {
        result.reason = '星系不存在或已被删除';
        return result;
      }
      var next = sanitizeText(typeof name === 'string' ? name.trim() : '', LIMITS.MAX_GALAXY_NAME);
      if (!next) {
        result.reason = '星系名称不能为空';
        return result;
      }
      var prevName = galaxy.galaxyName;
      if (next === prevName) {
        result.ok = true;
        result.galaxyName = prevName;
        return result;
      }

      var names = Object.create(null);
      for (var i = 0; i < memory.galaxyList.length; i++) {
        var other = memory.galaxyList[i];
        if (other && other.galaxyId !== galaxy.galaxyId) names[other.galaxyName] = true;
      }
      if (names[next]) {
        var base = next;
        for (var n = 2; n < 100; n++) {
          var suffix = ' (' + n + ')';
          var candidate = base.length + suffix.length > LIMITS.MAX_GALAXY_NAME
            ? base.slice(0, LIMITS.MAX_GALAXY_NAME - suffix.length) + suffix
            : base + suffix;
          if (!names[candidate]) { next = candidate; break; }
        }
      }

      galaxy.galaxyName = next;
      touch(galaxy);

      var saved = persist();
      if (!saved.ok) {
        galaxy.galaxyName = prevName;
        result.reason = saved.reason;
        return result;
      }
      result.ok = true;
      result.galaxyName = next;
      result.degraded = saved.degraded === true;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-rename', err);
      result.reason = '星系重命名过程发生异常';
      return result;
    }
  }

  /**
   * 删除星系（UI 层负责双重确认；本层删除前自动快照兜底）。
   * 任务5：删除成功后清理「删除前自动备份 · X」且 X 已不存在的僵尸快照，
   * 唯独显式保留本次删除刚生成的那一份（删除撤销点只保留最近一次）。
   * 假成功防护：落盘失败时把星系 / 激活指针 / 清理前快照列表全部还原，返回 ok:false。
   * 返回 {ok, reason, removedName, cleanedSnapshots, releasedBytes, degraded}
   */
  function deleteGalaxy(galaxyId) {
    var result = {
      ok: false, reason: '', removedName: '',
      cleanedSnapshots: 0, releasedBytes: 0, degraded: false, snapshotOk: false
    };
    try {
      if (!memory) return result;
      var index = -1;
      for (var i = 0; i < memory.galaxyList.length; i++) {
        if (memory.galaxyList[i].galaxyId === galaxyId) { index = i; break; }
      }
      if (index < 0) {
        result.reason = '星系不存在或已被删除';
        return result;
      }

      var removedName = memory.galaxyList[index].galaxyName;
      var removedGalaxy = memory.galaxyList[index];
      var prevActiveId = memory.meta.lastActiveGalaxyId;
      var deleteLabel = '删除前自动备份 · ' + removedName;

      // 破坏性操作前自动快照（撤销保险，不占用手动快照提示）
      // 必须显式传入被删星系 id：重复星系批量删除等场景下激活星系可能不是被删对象
      var snap = takeSnapshot(deleteLabel, galaxyId);
      result.snapshotOk = snap.ok === true;

      // 快照失败绝不静默丢撤销点：跳过清理（一份都不清），明确告知本次删除不可撤销
      if (!snap.ok) {
        notify('warn', '删除前快照生成失败（' + (snap.reason || '未知原因') +
          '），本次删除不可撤销，请先导出该星系');
      }

      // 记录本次删除刚生成的快照引用：清理时必须显式跳过（它是找回误删星系的唯一凭据）
      var latestDeleteSnap = null;
      if (snap.ok) {
        for (var s0 = 0; s0 < memory.meta.backupList.length; s0++) {
          if (memory.meta.backupList[s0].label === deleteLabel) {
            latestDeleteSnap = memory.meta.backupList[s0];
            break;
          }
        }
      }

      // 落盘失败回滚用：清理前的快照列表（含本次删除前自动快照）
      var prevBackupList = U.cloneDeep(memory.meta.backupList);

      result.removedName = removedName;
      memory.galaxyList.splice(index, 1);

      // 激活指针回落：指向被删星系时切到剩余第一颗，否则清空
      if (memory.meta.lastActiveGalaxyId === galaxyId) {
        memory.meta.lastActiveGalaxyId = memory.galaxyList.length > 0 ? memory.galaxyList[0].galaxyId : null;
      }

      // 任务5：「删除前自动备份」在列表中最多 1 条，且必须是最近一次删除的那份。
      // 遍历 backupList，凡命中该标签且不是本次删除刚生成的那一份 → 丢弃（历史僵尸 / 上一次撤销点）。
      // 即使同名星系后来被恢复，旧撤销点也一并清理——这是设计，不是 bug。
      // 快照生成失败时整段跳过：没有撤销凭据就绝不动既有快照。
      var labelPrefix = '删除前自动备份 · ';
      var keptBackups = [];
      var cleanedSnapshots = 0;
      var releasedBytes = 0;
      if (snap.ok) {
        for (var b2 = 0; b2 < memory.meta.backupList.length; b2++) {
          var bk = memory.meta.backupList[b2];
          var isDeleteBackup = typeof bk.label === 'string' && bk.label.indexOf(labelPrefix) === 0;
          if (!isDeleteBackup) { keptBackups.push(bk); continue; }
          // 本次删除刚生成的那一份：显式跳过，绝不清理
          if (bk === latestDeleteSnap) { keptBackups.push(bk); continue; }
          cleanedSnapshots += 1;
          releasedBytes += bk.size || 0;
        }
        if (cleanedSnapshots > 0) {
          memory.meta.backupList = keptBackups;
        }
      }

      var saved = persist();

      // 假成功防护：落盘失败则完整回滚（星系插回原 index、激活指针与快照列表还原）
      if (!saved.ok) {
        memory.galaxyList.splice(index, 0, removedGalaxy);
        memory.meta.lastActiveGalaxyId = prevActiveId;
        memory.meta.backupList = prevBackupList;
        result.ok = false;
        result.removedName = '';
        result.cleanedSnapshots = 0;
        result.releasedBytes = 0;
        result.reason = saved.reason;
        return result;
      }

      result.ok = true;
      result.degraded = saved.degraded === true;
      result.reason = saved.reason;
      result.cleanedSnapshots = cleanedSnapshots;
      result.releasedBytes = releasedBytes;
      if (cleanedSnapshots > 0) {
        notify('info', '已清理 ' + cleanedSnapshots + ' 份失效快照，释放 ' +
          (releasedBytes / 1024).toFixed(1) + ' KB');
      }
      return result;
    } catch (err) {
      report('store-delete-galaxy', err);
      result.reason = '删除星系过程发生异常';
      return result;
    }
  }

  /**
   * 复制星系：生成完整独立副本。
   * 硬性要求：galaxyId 与全部知识点 id 全套重新生成，
   * relationIds 依据 旧id → 新id 映射表自动修正，杜绝副本引用源星系节点（防串台）。
   */
  function copyGalaxy(sourceId) {
    var result = { ok: false, galaxyId: null, reason: '' };
    try {
      if (!memory) return result;
      var source = getGalaxy(sourceId); // 深拷贝读取，副本与源数据物理隔离
      if (!source) {
        result.reason = '源星系不存在';
        return result;
      }
      if (memory.galaxyList.length >= LIMITS.MAX_GALAXIES) {
        result.reason = '星系数量已达上限 ' + LIMITS.MAX_GALAXIES + '，请先清理不需要的档案';
        return result;
      }

      // 先做依赖归一化（剔除悬空 / 自环 / 重复），再生成映射表
      var relResult = normalizeRelations(source.knowledgeList);
      var idMap = Object.create(null);
      for (var i = 0; i < source.knowledgeList.length; i++) {
        idMap[source.knowledgeList[i].id] = uid('kn');
      }

      var now = Date.now();
      var clone = {
        galaxyId: uid('gx'),
        galaxyName: dedupeName(source.galaxyName + ' 副本'),
        knowledgeList: [],
        createTime: now,
        updateTime: now
      };

      for (var j = 0; j < source.knowledgeList.length; j++) {
        var node = source.knowledgeList[j];
        var rawRels = Array.isArray(node.relationIds) ? node.relationIds : [];
        var remapped = [];
        for (var k = 0; k < rawRels.length && remapped.length < LIMITS.MAX_RELATIONS_PER_NODE; k++) {
          var mapped = idMap[rawRels[k]];
          if (mapped && mapped !== idMap[node.id] && remapped.indexOf(mapped) < 0) {
            remapped.push(mapped);
          }
        }
        clone.knowledgeList.push({
          id: idMap[node.id],
          name: node.name,
          // 第4阶段：源头 id 追溯源星系已有的 sourceId（多次复制可追到原始包节点），源节点无 sourceId 时以源节点自身 id 为源头
          sourceId: node.sourceId || node.id,
          content: node.content,
          formula: node.formula,       // formula 原样复制，仍不参与依赖挖掘
          weight: node.weight,
          relationIds: remapped,
          status: node.status,
          groupTag: node.groupTag
        });
      }

      memory.galaxyList.push(clone);
      var saved = persist();
      result.ok = true;
      result.galaxyId = clone.galaxyId;
      result.reason = relResult.removed > 0
        ? '副本生成时剔除了 ' + relResult.removed + ' 条悬空依赖'
        : saved.reason;
      return result;
    } catch (err) {
      report('store-copy', err);
      result.reason = '复制星系过程发生异常';
      return result;
    }
  }

  /* ------------------------- 知识点 CRUD（存储层契约动作，UI 编辑面板在后续阶段接入） ------------------------- */

  /**
   * 新增知识点（硬约束 4：软上限 80 告警 / 硬上限 150 阻止新增）。
   * @returns {{ok, reason, id}}
   */
  function addKnowledge(galaxyId, data) {
    var result = { ok: false, id: null, reason: '', warn: false };
    try {
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) {
        result.reason = '星系不存在';
        return result;
      }
      // 阶段九：三段式容量校验，比较对象为「操作后的总数」（当前 + 1），不是增量
      var cap = capacityCheck(galaxy.knowledgeList.length + 1);
      if (!cap.ok) {
        result.reason = cap.reason;
        return result;
      }
      result.warn = cap.warn;
      if (!data || typeof data !== 'object') {
        result.reason = '知识点数据非法';
        return result;
      }

      // 归一化：借用 normalizeKnowledge 的白名单清洗，再补挂新 id
      var staged = normalizeKnowledge(
        { id: uid('kn'), name: data.name, content: data.content, formula: data.formula,
          weight: data.weight, status: data.status, groupTag: data.groupTag, relationIds: [] },
        Object.create(null)
      );
      if (!staged) {
        result.reason = '知识点名称缺失或非法，未写入';
        return result;
      }

      galaxy.knowledgeList.push(staged);
      normalizeRelations(galaxy.knowledgeList); // 全量重刷一遍引用合法性
      touch(galaxy);
      var saved = persist();
      result.ok = true;
      result.id = staged.id;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-add-node', err);
      result.reason = '新增知识点过程发生异常';
      return result;
    }
  }

  /**
   * 删除知识点（业务铁律 ②）：自动遍历同星系全部条目，清理指向它的悬空引用。
   */
  function removeKnowledge(galaxyId, nodeId) {
    var result = { ok: false, removedRefs: 0, reason: '' };
    try {
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) {
        result.reason = '星系不存在';
        return result;
      }
      var index = -1;
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        if (galaxy.knowledgeList[i].id === nodeId) { index = i; break; }
      }
      if (index < 0) {
        result.reason = '知识点不存在';
        return result;
      }

      galaxy.knowledgeList.splice(index, 1);

      // 铁律 ②：遍历剩余全部条目清理悬空引用
      var removedRefs = 0;
      for (var j = 0; j < galaxy.knowledgeList.length; j++) {
        var rels = galaxy.knowledgeList[j].relationIds;
        if (!Array.isArray(rels)) continue;
        var filtered = rels.filter(function (rid) { return rid !== nodeId; });
        removedRefs += rels.length - filtered.length;
        galaxy.knowledgeList[j].relationIds = filtered;
      }

      touch(galaxy);
      var saved = persist();
      result.ok = true;
      result.removedRefs = removedRefs;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-remove-node', err);
      result.reason = '删除知识点过程发生异常';
      return result;
    }
  }

  /** 更新知识点白名单字段（不触碰 id / relationIds，关系维护走独立接口） */
  function updateKnowledge(galaxyId, nodeId, patch) {
    var result = { ok: false, reason: '' };
    try {
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) { result.reason = '星系不存在'; return result; }
      var node = null;
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        if (galaxy.knowledgeList[i].id === nodeId) { node = galaxy.knowledgeList[i]; break; }
      }
      if (!node) { result.reason = '知识点不存在'; return result; }
      if (!patch || typeof patch !== 'object') { result.reason = '更新内容非法'; return result; }

      if (patch.name !== undefined) {
        var name = sanitizeText(patch.name, 40);
        if (!name) { result.reason = '名称不能为空，已保留原值'; return result; }
        node.name = name;
      }
      if (patch.content !== undefined) node.content = sanitizeText(patch.content, LIMITS.MAX_CONTENT_LENGTH);
      if (patch.formula !== undefined) {
        node.formula = typeof patch.formula === 'string'
          ? sanitizeText(patch.formula, LIMITS.MAX_FORMULA_LENGTH) : '';
      }
      if (patch.weight !== undefined) node.weight = U.clamp(patch.weight, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, node.weight);
      if (patch.status !== undefined && STATUS_VALUES.indexOf(patch.status) >= 0) node.status = patch.status;
      if (patch.groupTag !== undefined) node.groupTag = sanitizeText(patch.groupTag, LIMITS.MAX_GROUP_TAG);
      if (patch.sourceId !== undefined) {
        var sid = typeof patch.sourceId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(patch.sourceId)
          ? patch.sourceId : '';
        if (sid) node.sourceId = sid;   // 非法值一律忽略，不清空原值
      }

      touch(galaxy);
      var saved = persist();
      result.ok = true;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-update-node', err);
      result.reason = '更新知识点过程发生异常';
      return result;
    }
  }

  /**
   * 手动绑定 / 断开依赖（后续编辑面板调用）。
   * @param {'bind'|'unbind'} action
   */
  function setRelation(galaxyId, nodeId, targetId, action) {
    var result = { ok: false, reason: '' };
    try {
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) { result.reason = '星系不存在'; return result; }
      var node = null;
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        if (galaxy.knowledgeList[i].id === nodeId) { node = galaxy.knowledgeList[i]; break; }
      }
      if (!node) { result.reason = '知识点不存在'; return result; }
      if (targetId === nodeId) { result.reason = '不允许自环依赖'; return result; }

      var targetExists = false;
      for (var j = 0; j < galaxy.knowledgeList.length; j++) {
        if (galaxy.knowledgeList[j].id === targetId) { targetExists = true; break; }
      }
      if (!targetExists) { result.reason = '目标知识点不存在（依赖禁止跨星系）'; return result; }

      node.relationIds = Array.isArray(node.relationIds) ? node.relationIds : [];
      var at = node.relationIds.indexOf(targetId);

      if (action === 'bind') {
        if (at >= 0) { result.reason = '依赖已存在'; return result; }
        if (node.relationIds.length >= LIMITS.MAX_RELATIONS_PER_NODE) {
          result.reason = '单节点依赖数已达上限 ' + LIMITS.MAX_RELATIONS_PER_NODE;
          return result;
        }
        node.relationIds.push(targetId);
      } else if (action === 'unbind') {
        if (at < 0) { result.reason = '依赖不存在'; return result; }
        node.relationIds.splice(at, 1);
      } else {
        result.reason = '未知操作类型';
        return result;
      }

      // 绑定后做环检测告警（闭环不阻止绑定，但必须显式感知——路径遍历会强制限深 25）
      var cycles = detectRelationCycles(galaxy.knowledgeList);
      touch(galaxy);
      var saved = persist();
      result.ok = true;
      result.cycleCount = cycles.length;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-set-relation', err);
      result.reason = '依赖维护过程发生异常';
      return result;
    }
  }

  /**
   * 阶段四：批量合并萃取预览候选到星系（萃取结果人工确认后落库的唯一入口）。
   * - 候选使用预览缓冲区内的 tempId 表达依赖，合并时才生成真实 id（全套重生成，杜绝 id 串台）
   * - 业务铁律 ⑤ / 数据契约：合并时执行 ID 去重 + 依赖归一化校验（tempId → 新 id 映射、
   *   自环 / 悬空 / 重复引用剔除、单节点依赖封顶）
   * - 硬约束 4：合并后总数超过 HARD（150）直接整体拒绝（绝不静默截断造成半套数据落库）
   * - 整批只持久化一次，避免逐条写入造成的部分成功脏数据
   * @param {string} galaxyId 目标星系 id
   * @param {Array<{tempId:string, name:string, content:string, groupTag:string, weight:number, status:string, formula:string, relationIds:string[]}>} candidates
   * @returns {{ok:boolean, added:number, removedRefs:number, cycleCount:number, reason:string}}
   */
  function mergeKnowledge(galaxyId, candidates) {
    var result = { ok: false, added: 0, removedRefs: 0, cycleCount: 0, reason: '', warn: false };
    try {
      var galaxy = findGalaxy(galaxyId);
      if (!galaxy) {
        result.reason = '星系不存在';
        return result;
      }
      if (!Array.isArray(candidates) || candidates.length === 0) {
        result.reason = '没有可合并的候选知识点';
        return result;
      }
      // 阶段九：三段式容量校验，比较对象为「操作后的总数」（当前 + 待合并），不是增量
      var cap = capacityCheck(galaxy.knowledgeList.length + candidates.length);
      if (!cap.ok) {
        result.reason = cap.reason;
        return result;
      }
      result.warn = cap.warn;

      // 第一步：tempId → 新 id 映射，并白名单归一化候选（名称缺失的候选整体跳过）
      var idMap = Object.create(null);
      var staged = [];
      for (var i = 0; i < candidates.length; i++) {
        var c = candidates[i];
        if (!c || typeof c !== 'object') continue;
        var name = sanitizeText(c.name, 40);
        if (!name) continue; // 名称是知识点最小可用字段，缺失即跳过（预览区已拦截，这里兜底）

        var newId = uid('kn');
        var tempId = typeof c.tempId === 'string' && c.tempId ? c.tempId : newId;
        if (idMap[tempId]) continue; // 极端情况：重复 tempId 去重，避免映射错乱
        idMap[tempId] = newId;

        staged.push({
          node: {
            id: newId,
            name: name,
            content: sanitizeText(c.content, LIMITS.MAX_CONTENT_LENGTH),
            formula: typeof c.formula === 'string' ? sanitizeText(c.formula, LIMITS.MAX_FORMULA_LENGTH) : '',
            weight: U.clamp(c.weight, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, 50),
            status: STATUS_VALUES.indexOf(c.status) >= 0 ? c.status : STATUS.NOT_MASTER,
            groupTag: sanitizeText(c.groupTag, LIMITS.MAX_GROUP_TAG),
            relationIds: []
          },
          rawRels: Array.isArray(c.relationIds) ? c.relationIds : []
        });
      }
      if (staged.length === 0) {
        result.reason = '候选知识点名称全部为空，未合并';
        return result;
      }

      // 第二步：依赖归一化（tempId 引用 → 新 id；自环 / 悬空 / 重复 / 超量全部剔除并计数）
      var removedRefs = 0;
      for (var j = 0; j < staged.length; j++) {
        var rawRels = staged[j].rawRels;
        var seen = Object.create(null);
        for (var k = 0; k < rawRels.length && staged[j].node.relationIds.length < LIMITS.MAX_RELATIONS_PER_NODE; k++) {
          var mapped = idMap[rawRels[k]];
          if (!mapped || mapped === staged[j].node.id || seen[mapped]) {
            removedRefs += 1;
            continue;
          }
          seen[mapped] = true;
          staged[j].node.relationIds.push(mapped);
        }
      }

      // 第三步：落库（整批一次性写入）
      for (var m = 0; m < staged.length; m++) galaxy.knowledgeList.push(staged[m].node);
      normalizeRelations(galaxy.knowledgeList); // 全量重刷引用合法性（含存量节点的悬空引用）
      var cycles = detectRelationCycles(galaxy.knowledgeList);
      touch(galaxy);

      var saved = persist();
      result.ok = true;
      result.added = staged.length;
      result.removedRefs = removedRefs;
      result.cycleCount = cycles.length;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-merge', err);
      result.reason = '合并过程发生异常';
      return result;
    }
  }

  /* ------------------------- 导入 / 导出 ------------------------- */

  /**
   * 导出星系为 JSON 字符串（单星系包，含版本与导出时间，供答辩演示数据搬运）。
   */
  function exportGalaxy(galaxyId) {
    try {
      var galaxy = getGalaxy(galaxyId);
      if (!galaxy) return null;
      var exportedAt = new Date().toISOString();
      var payload = {
        type: 'knowledge-galaxy-pack',
        version: GS.VERSION,
        exportedAt: exportedAt,
        // 体验收尾：顶层 meta 记录应用版本 / 导出时间 / 存储结构版本，老包无此字段仍可导入
        meta: {
          appVersion: CONFIG.VERSION,
          exportedAt: exportedAt,
          storageVersion: GS.VERSION
        },
        galaxy: galaxy
      };
      return JSON.stringify(payload, null, 2);
    } catch (err) {
      report('store-export', err);
      return null;
    }
  }

  /**
   * 导入星系 JSON 包：严格结构校验 + ID 去重 + 依赖归一化。
   * - 接受两种形态：完整导出包 {type, galaxy} 或裸星系对象
   * - galaxyId 与现存星系冲突时重新生成（知识点 id 为星系内作用域，无跨星系冲突）
   * - 校验失败的包进入损坏隔离区，绝不写进正常档案
   * @returns {{ok, galaxyId|null, warnings: string[], reason: string}}
   */
  function importGalaxy(jsonText) {
    var result = { ok: false, galaxyId: null, warnings: [], reason: '' };
    try {
      if (!memory) init();
      if (memory.galaxyList.length >= LIMITS.MAX_GALAXIES) {
        result.reason = '星系数量已达上限 ' + LIMITS.MAX_GALAXIES + '，无法导入';
        return result;
      }

      var parsed = parseJSON(typeof jsonText === 'string' ? jsonText : '');
      if (parsed === null) {
        result.reason = '导入内容不是合法 JSON';
        isolateCorrupt(String(jsonText || '').slice(0, 300), '导入包不是合法 JSON');
        return result;
      }

      // 体验收尾：meta 为新增可选项。版本不一致只提示，不阻断导入（老包无 meta 时静默兼容）
      var packMeta = parsed && typeof parsed === 'object' && parsed.meta && typeof parsed.meta === 'object'
        ? parsed.meta
        : null;
      if (packMeta && typeof packMeta.appVersion === 'string' && packMeta.appVersion &&
          packMeta.appVersion !== CONFIG.VERSION) {
        result.warnings.push('导出包版本 ' + packMeta.appVersion + ' 与当前版本 ' + CONFIG.VERSION +
          ' 不一致，已按兼容模式导入，请留意字段差异');
      }

      var raw = parsed && typeof parsed === 'object' && !Array.isArray(parsed.galaxy) ? parsed.galaxy : parsed;
      if (!raw || typeof raw !== 'object') {
        result.reason = '导入包缺少星系数据';
        isolateCorrupt(parsed, '导入包缺少 galaxy 字段');
        return result;
      }

      var checked = normalizeGalaxy(raw);
      if (!checked.value) {
        // 结构完全不可信：整体隔离
        result.reason = '导入包结构校验失败：' + (checked.errors[0] || '未知错误');
        isolateCorrupt(raw, result.reason);
        return result;
      }

      var galaxy = checked.value;
      for (var e = 0; e < checked.errors.length; e++) result.warnings.push(checked.errors[e]);
      // 阶段九：SOFT~HARD 容量告警并入导入告警（黄色 toast 透传）
      for (var w2 = 0; w2 < checked.warnings.length; w2++) result.warnings.push(checked.warnings[w2]);

      // ID 去重（契约 ⑤）：galaxyId 冲突时重新生成，知识点 id 重新生成并映射修正依赖
      if (findGalaxy(galaxy.galaxyId)) {
        galaxy.galaxyId = uid('gx');
        result.warnings.push('galaxyId 与现有星系冲突，已重新生成');
      }
      var relResult = normalizeRelations(galaxy.knowledgeList);
      if (relResult.removed > 0) {
        result.warnings.push('依赖归一化剔除了 ' + relResult.removed + ' 条悬空 / 非法引用');
      } else if (checked.removedRels > 0) {
        result.warnings.push('依赖归一化剔除了 ' + checked.removedRels + ' 条悬空 / 非法引用');
      }
      if (checked.droppedNodes > 0) {
        result.warnings.push('有 ' + checked.droppedNodes + ' 个非法知识点条目被剔除');
      }
      if (checked.cycles.length > 0) {
        result.warnings.push('检测到 ' + checked.cycles.length + ' 处依赖闭环（数据已保留，路径遍历将强制限深 25）');
      }

      // 修正导入包内的创建 / 更新时间，并落到档案末尾
      var prevLength = memory.galaxyList.length;
      var prevActiveId = memory.meta.lastActiveGalaxyId;
      galaxy.updateTime = Date.now();
      memory.galaxyList.push(galaxy);
      memory.meta.lastActiveGalaxyId = galaxy.galaxyId;

      var saved = persist();
      // 落盘失败：回滚本次导入（splice 掉新增星系并还原激活指针），绝不假成功
      if (!saved.ok) {
        memory.galaxyList.splice(prevLength);
        memory.meta.lastActiveGalaxyId = prevActiveId;
        result.ok = false;
        result.galaxyId = null;
        result.reason = saved.reason;
        return result;
      }
      result.ok = true;
      result.galaxyId = galaxy.galaxyId;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-import', err);
      result.reason = '导入过程发生异常';
      return result;
    }
  }

  /* ------------------------- 场景适配器 ------------------------- */

  /**
   * 星系档案 → 渲染层 pack 结构适配器（loader 只消费 pack 形状的数据）。
   * 映射规则：
   *   category ← groupTag（无分组时回落「未分组」，渲染层用 fallback 色）
   *   difficulty ← weight（10~100 线性折算 1~5 档）
   *   summary ← content（截断到渲染层文本上限）
   *   links ← relationIds（同星系内部依赖，天然无跨星系链路）
   */
  function toScenePack(galaxy) {
    try {
      if (!galaxy || !Array.isArray(galaxy.knowledgeList)) return null;

      var nodes = [];
      var links = [];

      /* 渲染层同名区分（只生成展示名，绝不回写 knowledgeList，存档里的 name 保持原样）：
         1) 同名但 groupTag 不同 → 名称后追加「 · groupTag」
         2) 同名且 groupTag 相同 → 按 keyPoints 条数，多者「 · 详解」、少者「 · 基础」；
            条数相等时按 id 升序，靠前者用「详解」
         3) 同名分组里既有跨组重名、又有组内重名时叠加：先补组名，再补详解/基础
         4) 生成后总长超过 40 字 → 截断后缀，保证通过 loader 的节点名长度校验
         题库归属仍按节点 id / sourceId 命中，与展示名无关 */
      var DISPLAY_NAME_MAX = 40;
      var nameGroups = Object.create(null);
      var nameOrder = [];
      for (var d = 0; d < galaxy.knowledgeList.length; d++) {
        var originName = sanitizeText(galaxy.knowledgeList[d] && galaxy.knowledgeList[d].name, DISPLAY_NAME_MAX);
        if (!originName) continue;
        if (!nameGroups[originName]) {
          nameGroups[originName] = [];
          nameOrder.push(originName);
        }
        nameGroups[originName].push(galaxy.knowledgeList[d]);
      }
      var displayNames = Object.create(null);
      var displayTagOf = function (item) {
        var tag = sanitizeText(item && item.groupTag, LIMITS.MAX_GROUP_TAG);
        return tag || '未分组';
      };
      var displayKeyPointsCount = function (item) {
        return item && Array.isArray(item.keyPoints) ? item.keyPoints.length : 0;
      };
      var assignByKeyPoints = function (subGroup, base) {
        // 条数多者在前；条数相等按 id 升序。仅组内首位用「详解」，其余用「基础」
        var sorted = subGroup.slice();
        sorted.sort(function (a, b) {
          var diff = displayKeyPointsCount(b) - displayKeyPointsCount(a);
          if (diff !== 0) return diff;
          var aId = String(a && a.id != null ? a.id : '');
          var bId = String(b && b.id != null ? b.id : '');
          return aId < bId ? -1 : (aId > bId ? 1 : 0);
        });
        for (var s = 0; s < sorted.length; s++) {
          if (!sorted[s] || sorted[s].id == null) continue;
          displayNames[sorted[s].id] = base + (s === 0 ? ' · 详解' : ' · 基础');
        }
      };
      for (var ng = 0; ng < nameOrder.length; ng++) {
        var groupName = nameOrder[ng];
        var members = nameGroups[groupName];
        if (!members || members.length < 2) continue; // 名称唯一 → 保持原名

        // 按分组标签二次归类（保留首次出现顺序，保证结果确定可复现）
        var tagGroups = Object.create(null);
        var tagOrder = [];
        for (var m0 = 0; m0 < members.length; m0++) {
          var memberTag = displayTagOf(members[m0]);
          if (!tagGroups[memberTag]) {
            tagGroups[memberTag] = [];
            tagOrder.push(memberTag);
          }
          tagGroups[memberTag].push(members[m0]);
        }
        var multiTag = tagOrder.length > 1;

        for (var tg = 0; tg < tagOrder.length; tg++) {
          var tagMembers = tagGroups[tagOrder[tg]];
          var baseName = multiTag ? groupName + ' · ' + tagOrder[tg] : groupName;
          if (tagMembers.length > 1) {
            assignByKeyPoints(tagMembers, baseName); // 同组内仍重名 → 详解 / 基础
          } else if (multiTag) {
            displayNames[tagMembers[0].id] = baseName; // 跨组同名 → 组名即可区分
          }
        }
      }

      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        var k = galaxy.knowledgeList[i];
        var sceneName = displayNames[k.id] || k.name;
        if (displayNames[k.id] && sceneName.length > DISPLAY_NAME_MAX) {
          sceneName = sceneName.slice(0, DISPLAY_NAME_MAX); // 超长只截断后缀，不回写数据
        }
        nodes.push({
          id: k.id,
          name: sceneName,
          category: k.groupTag || '未分组',
          difficulty: U.clamp(Math.round(k.weight / 20), 1, 5, 3),
          summary: sanitizeText(k.content, LIMITS.MAX_TEXT_LENGTH) || '（暂无描述）',
          // 关键要点随场景包下发，详情弹窗据此渲染「关键要点」区块
          keyPoints: Array.isArray(k.keyPoints) ? k.keyPoints.slice(0, LIMITS.MAX_KEY_POINTS) : [],
          formula: k.formula || undefined,
          // 阶段2：期末复习卡片字段随场景包下发（详情弹窗分区渲染的唯一数据来源）
          formulas: Array.isArray(k.formulas) ? k.formulas.slice(0, LIMITS.MAX_FORMULAS_PER_NODE) : [],
          derivation: Array.isArray(k.derivation) ? k.derivation.slice(0, 6) : [],
          examples: Array.isArray(k.examples) ? k.examples.slice(0, LIMITS.MAX_EXAMPLES_PER_NODE) : [],
          pitfalls: Array.isArray(k.pitfalls) ? k.pitfalls.slice(0, LIMITS.MAX_PITFALLS_PER_NODE) : [],
          examTips: Array.isArray(k.examTips) ? k.examTips.slice(0, 5) : [],
          difficultyLabel: k.difficultyLabel || undefined,
          status: k.status,
          groupTag: k.groupTag
        });
        var rels = Array.isArray(k.relationIds) ? k.relationIds : [];
        for (var j = 0; j < rels.length; j++) {
          links.push({ source: k.id, target: rels[j] });
        }
      }

      return {
        id: 'galaxy-' + galaxy.galaxyId,
        name: galaxy.galaxyName,
        version: String(GS.VERSION),
        source: 'galaxy-archive',
        description: '来自星系档案「' + galaxy.galaxyName + '」',
        nodes: nodes,
        links: links
      };
    } catch (err) {
      report('store-to-scene', err);
      return null;
    }
  }

  /* ------------------------- 答辩兜底：预置包固化 ------------------------- */

  /**
   * 把冻结预置包固化为星系档案（一键加载 / 回归测试 / 答辩兜底）。
   * 预置包节点结构与星系知识点结构做字段映射，依赖链路转为 relationIds。
   * @returns {{ok, galaxyId|null, reason}}
   */
  function importFromPack(packId) {
    var result = { ok: false, galaxyId: null, reason: '', warn: false };
    try {
      var pack = KS.Packs && typeof KS.Packs.get === 'function' ? KS.Packs.get(packId) : null;
      if (!pack || !Array.isArray(pack.nodes)) {
        result.reason = '未找到预置包：' + packId;
        return result;
      }
      // 阶段九：三段式容量校验（预置包节点数即新星系的「操作后总数」）
      var cap = capacityCheck(pack.nodes.length);
      if (!cap.ok) {
        result.reason = cap.reason;
        return result;
      }
      result.warn = cap.warn;
      if (memory.galaxyList.length >= LIMITS.MAX_GALAXIES) {
        result.reason = '星系数量已达上限 ' + LIMITS.MAX_GALAXIES;
        return result;
      }

      var now = Date.now();
      var galaxy = {
        galaxyId: uid('gx'),
        galaxyName: dedupeName(pack.name),
        knowledgeList: [],
        createTime: now,
        updateTime: now
      };

      // 预置包自动继承配套题库：命中 CONFIG.QUIZ.BY_PACK 映射则写回 meta.quizPackId，否则保持无 meta
      if (CONFIG.QUIZ && CONFIG.QUIZ.BY_PACK && CONFIG.QUIZ.BY_PACK[packId]) {
        galaxy.meta = { quizPackId: CONFIG.QUIZ.BY_PACK[packId] };
      }

      var validIds = Object.create(null);
      for (var i = 0; i < pack.nodes.length; i++) {
        var node = pack.nodes[i];
        if (!node || typeof node.id !== 'string' || !node.id) continue;
        validIds[node.id] = true;
      }

      for (var j = 0; j < pack.nodes.length; j++) {
        var src = pack.nodes[j];
        if (!src || !validIds[src.id]) continue;

        // 关键要点透传：逐条清洗、截断 40 字、最多 MAX_KEY_POINTS 条
        var srcKeyPoints = [];
        if (Array.isArray(src.keyPoints)) {
          for (var kp = 0; kp < src.keyPoints.length && srcKeyPoints.length < LIMITS.MAX_KEY_POINTS; kp++) {
            var srcPoint = sanitizeText(src.keyPoints[kp], 40);
            if (srcPoint) srcKeyPoints.push(srcPoint);
          }
        }

        galaxy.knowledgeList.push({
          id: uid('kn'), // 预置包 id 风格与星系不同，直接全套重新生成，杜绝跨体系 id 混用
          name: sanitizeText(src.name, 40) || '未命名知识点',
          sourceId: src.id, // 第4阶段：回指原始包节点 id，复制 / 题库归属按此追源头
          content: sanitizeText(src.summary, LIMITS.MAX_CONTENT_LENGTH),
          keyPoints: srcKeyPoints,
          formula: typeof src.formula === 'string' ? sanitizeText(src.formula, LIMITS.MAX_FORMULA_LENGTH) : '',
          // 阶段2：预置包同名字段完整透传（与 keyPoints 同口径的白名单清洗）
          formulas: normalizeFormulaList(src.formulas),
          derivation: normalizeStringList(src.derivation, 6, 160),
          examples: normalizeExampleList(src.examples),
          pitfalls: normalizeStringList(src.pitfalls, LIMITS.MAX_PITFALLS_PER_NODE, 120),
          examTips: normalizeStringList(src.examTips, 5, 120),
          difficultyLabel: normalizeDifficultyLabel(src.difficultyLabel),
          weight: U.clamp(Math.round((src.difficulty || 3) * 20), LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, 50),
          relationIds: [],
          // 演示包固化=干净起点，不透传包内掌握状态
          status: STATUS.NOT_MASTER,
          groupTag: sanitizeText(src.category, LIMITS.MAX_GROUP_TAG)
        });
      }

      // 依赖链路：预置包原 id → 新知识点 id 的稳妥映射（按有效节点顺序对位）
      var rebuilt = Object.create(null);
      var cursor = 0;
      for (var m = 0; m < pack.nodes.length; m++) {
        var pnode = pack.nodes[m];
        if (!pnode || !validIds[pnode.id]) continue;
        if (cursor < galaxy.knowledgeList.length) {
          rebuilt[pnode.id] = galaxy.knowledgeList[cursor].id;
          cursor += 1;
        }
      }

      if (Array.isArray(pack.links)) {
        for (var w = 0; w < pack.links.length; w++) {
          var link = pack.links[w];
          if (!link) continue;
          var sid = rebuilt[link.source];
          var tid = rebuilt[link.target];
          if (!sid || !tid || sid === tid) continue; // 悬空 / 自环直接跳过
          var host = null;
          for (var x = 0; x < galaxy.knowledgeList.length; x++) {
            if (galaxy.knowledgeList[x].id === sid) { host = galaxy.knowledgeList[x]; break; }
          }
          if (host && host.relationIds.length < LIMITS.MAX_RELATIONS_PER_NODE &&
              host.relationIds.indexOf(tid) < 0) {
            host.relationIds.push(tid);
          }
        }
      }

      normalizeRelations(galaxy.knowledgeList);
      var prevLength = memory.galaxyList.length;
      var prevActiveId = memory.meta.lastActiveGalaxyId;
      memory.galaxyList.push(galaxy);
      memory.meta.lastActiveGalaxyId = galaxy.galaxyId;

      var saved = persist();
      // 落盘失败：回滚本次固化（splice 掉新增星系并还原激活指针），绝不假成功
      if (!saved.ok) {
        memory.galaxyList.splice(prevLength);
        memory.meta.lastActiveGalaxyId = prevActiveId;
        result.ok = false;
        result.galaxyId = null;
        result.reason = saved.reason;
        return result;
      }
      result.ok = true;
      result.galaxyId = galaxy.galaxyId;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-import-pack', err);
      result.reason = '预置包固化过程发生异常';
      return result;
    }
  }

  /**
   * 阶段九：把预置包合并进当前激活星系（按 id + 名称归一化双重去重、只补不覆盖）。
   * - 沿用预置包节点 id 作为星系内 id，id 已存在则跳过（skipped_by_id），不覆盖存量节点
   * - 名称归一化后同名的节点视为「疑似重复」，默认跳过（skipped_by_name），杜绝同名错并
   * - 确有新增时执行前自动快照并登记撤销锚点（有效期 CONFIG.MERGE.UNDO_WINDOW_MS，可撤销）
   * - 依赖边只保留两端都存在于合并后星系的
   * - 超 HARD 才拒绝；SOFT~HARD 允许并返回 warn
   * @param {string} packId
   * @returns {{ok:boolean, added:number, skipped:number, skipped_by_id:number,
   *            skipped_by_name:number, invalid:number, warn:boolean, reason:string}}
   */
  function mergeFromPack(packId) {
    var result = {
      ok: false, added: 0, skipped: 0,
      skipped_by_id: 0, skipped_by_name: 0, invalid: 0,
      warn: false, reason: '', undoFailed: false, undoReason: '', degraded: false
    };
    try {
      // 必须取内存中的「活引用」（findGalaxy），不能用 getActiveGalaxy（返回深拷贝，写入会丢失）
      var activeId = getActiveGalaxyId();
      var galaxy = activeId ? findGalaxy(activeId) : null;
      if (!galaxy) {
        result.reason = '当前没有激活星系，无法合并';
        return result;
      }
      var pack = KS.Packs && typeof KS.Packs.get === 'function' ? KS.Packs.get(packId) : null;
      if (!pack || !Array.isArray(pack.nodes)) {
        result.reason = '未找到预置包：' + packId;
        return result;
      }

      // 现有 id 集合 + 名称归一化集合（id 与归一化名双重去重，只补不覆盖）
      var existing = Object.create(null);
      var existingNames = Object.create(null);
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        existing[galaxy.knowledgeList[i].id] = true;
        var nk0 = normalizeNameKey(galaxy.knowledgeList[i].name);
        if (nk0) existingNames[nk0] = true;
      }

      var toAdd = [];
      var packSeen = Object.create(null);
      for (var j = 0; j < pack.nodes.length; j++) {
        var src = pack.nodes[j];
        if (!src || typeof src.id !== 'string' || !src.id) { result.invalid += 1; continue; }
        if (existing[src.id] || packSeen[src.id]) { result.skipped_by_id += 1; continue; }
        var nkey = normalizeNameKey(src.name);
        if (nkey && existingNames[nkey]) { result.skipped_by_name += 1; continue; }
        packSeen[src.id] = true;
        if (nkey) existingNames[nkey] = true;
        toAdd.push(src);
      }
      result.skipped = result.skipped_by_id + result.skipped_by_name + result.invalid;

      // 阶段九：三段式容量校验，比较对象为「操作后的总数」
      var cap = capacityCheck(galaxy.knowledgeList.length + toAdd.length);
      if (!cap.ok) {
        result.reason = cap.reason;
        return result;
      }
      result.warn = cap.warn;

      // 任务2：合并事务化的回滚快照（落库失败时把内存完整还原到合并前）
      var prevState = {
        knowledgeList: U.cloneDeep(galaxy.knowledgeList),
        updateTime: galaxy.updateTime,
        backupList: U.cloneDeep(memory.meta.backupList),
        lastActiveGalaxyId: memory.meta.lastActiveGalaxyId
      };

      // 合并执行前自动快照（撤销保险）：仅在确有新增时留档，空合并不污染快照名额
      var undoAnchor = null;
      if (toAdd.length > 0) {
        var snap = takeSnapshot('合并前自动备份 · ' + galaxy.galaxyName);
        if (snap.ok && memory.meta.backupList.length > 0) {
          undoAnchor = {
            galaxyId: galaxy.galaxyId,
            snapshotTime: memory.meta.backupList[0].time,
            time: Date.now(),
            label: '合并前自动备份 · ' + galaxy.galaxyName,
            added: toAdd.length
          };
        }
        // 快照失败（超体积 / 存储降级）时 undoAnchor 保持 null：合并照常执行，只是不提供撤销
      }

      // 落库：字段映射与 importFromPack 同口径，id 沿用预置包 id（实现「按 id 去重」）
      for (var m = 0; m < toAdd.length; m++) {
        var s = toAdd[m];
        var srcKeyPoints = [];
        if (Array.isArray(s.keyPoints)) {
          for (var kp = 0; kp < s.keyPoints.length && srcKeyPoints.length < LIMITS.MAX_KEY_POINTS; kp++) {
            var sp = sanitizeText(s.keyPoints[kp], 40);
            if (sp) srcKeyPoints.push(sp);
          }
        }
        galaxy.knowledgeList.push({
          id: s.id,
          name: sanitizeText(s.name, 40) || '未命名知识点',
          sourceId: s.id, // 第4阶段：合并节点沿用预置包 id，同时写入源头链路（复制后仍可归属）
          content: sanitizeText(s.summary, LIMITS.MAX_CONTENT_LENGTH),
          keyPoints: srcKeyPoints,
          formula: typeof s.formula === 'string' ? sanitizeText(s.formula, LIMITS.MAX_FORMULA_LENGTH) : '',
          formulas: normalizeFormulaList(s.formulas),
          derivation: normalizeStringList(s.derivation, 6, 160),
          examples: normalizeExampleList(s.examples),
          pitfalls: normalizeStringList(s.pitfalls, LIMITS.MAX_PITFALLS_PER_NODE, 120),
          examTips: normalizeStringList(s.examTips, 5, 120),
          difficultyLabel: normalizeDifficultyLabel(s.difficultyLabel),
          weight: U.clamp(Math.round((s.difficulty || 3) * 20), LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, 50),
          relationIds: [],
          // 合并演示包=干净起点，不透传包内掌握状态
          status: STATUS.NOT_MASTER,
          groupTag: sanitizeText(s.category, LIMITS.MAX_GROUP_TAG)
        });
        existing[s.id] = true;
      }

      // 依赖边只留两端都存在的（悬空 / 自环直接跳过）
      if (Array.isArray(pack.links)) {
        for (var w = 0; w < pack.links.length; w++) {
          var link = pack.links[w];
          if (!link) continue;
          var sid = link.source;
          var tid = link.target;
          if (!existing[sid] || !existing[tid] || sid === tid) continue;
          var host = null;
          for (var x = 0; x < galaxy.knowledgeList.length; x++) {
            if (galaxy.knowledgeList[x].id === sid) { host = galaxy.knowledgeList[x]; break; }
          }
          if (host && host.relationIds.length < LIMITS.MAX_RELATIONS_PER_NODE &&
              host.relationIds.indexOf(tid) < 0) {
            host.relationIds.push(tid);
          }
        }
      }

      normalizeRelations(galaxy.knowledgeList);
      touch(galaxy);
      var saved = persist();

      // 任务2：落盘失败绝不假成功——内存整体回滚到合并前并如实返回
      if (!saved.ok) {
        galaxy.knowledgeList = prevState.knowledgeList;
        galaxy.updateTime = prevState.updateTime;
        memory.meta.backupList = prevState.backupList;
        memory.meta.lastActiveGalaxyId = prevState.lastActiveGalaxyId;
        result.ok = false;
        result.added = 0;
        result.reason = '本次合并未写入本地档案（体积超限），已回滚';
        return result;
      }

      result.ok = true;
      result.added = toAdd.length;
      result.degraded = saved.degraded === true;
      // 合并成功才登记撤销锚点（快照本体在档案快照列表里，锚点存进偏好，刷新后仍可撤销）
      if (undoAnchor && KS.Storage && typeof KS.Storage.setMergeUndo === 'function') {
        var anchorOk = false;
        try { anchorOk = KS.Storage.setMergeUndo(undoAnchor) === true; } catch (err) { anchorOk = false; }
        // 任务3：锚点写失败必须可感知——不抛错、不回滚合并，但明确告知撤销不可用
        if (!anchorOk) {
          result.undoFailed = true;
          result.undoReason = '撤销锚点写入失败（存储不可用或配额不足）';
        }
      }
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-merge-pack', err);
      result.reason = '合并预置包过程发生异常';
      return result;
    }
  }

  /* ------------------------- 预置包合并防护（名称去重 / 学科重叠 / 撤销） -------------------------
     - 名称归一化：去首尾与内部空白、全半角统一、大小写统一、剥「（副本）」「(1)」「副本」类后缀
     - 归一化后同名的节点视为「疑似重复」，默认跳过并计数（skipped_by_name），绝不静默错并
     - 分类重叠率 = 源包分类与星系分组标签的 交集 / 并集，低于阈值仅告警不拦截（预览层负责展示）
     - 合并执行前自动快照，撤销锚点写入偏好；撤销只回滚目标星系，绝不动其他星系与题库统计
     ========================================================= */

  /** 名称归一化键（仅用于「疑似重复」判定：合并去重 / 重复星系检查），不改动任何展示名 */
  function normalizeNameKey(value) {
    var s = String(value == null ? '' : value).trim().toLowerCase();
    s = s.replace(/\s+/g, '');
    s = s.replace(/（/g, '(').replace(/）/g, ')').replace(/：/g, ':').replace(/，/g, ',');
    var prev;
    do {
      prev = s;
      s = s.replace(/\(副本\)$/, '')
           .replace(/\(\d+\)$/, '')
           .replace(/[-－]副本$/, '')
           .replace(/副本$/, '');
    } while (s !== prev);
    return s;
  }

  /**
   * 合并前只读预览：统计将新增 / 按 id 重复 / 按名称疑似重复 / 跨包依赖 / 分类重叠率 / 容量警告。
   * 绝不写入任何数据，UI 确认面板据此渲染，用户点「确认合并」后才真正执行 mergeFromPack。
   * @param {string} packId
   * @returns {{ok:boolean, reason:string, packName:string, activeGalaxyName:string,
   *            added:number, skipped_by_id:number, skipped_by_name:number, invalid:number,
   *            nameClashSamples:Array<string>, crossPackLinks:number,
   *            categoryOverlap:number, capacityWarn:boolean, warn:boolean, finalCount:number}}
   */
  function previewMergeFromPack(packId) {
    var result = {
      ok: false, reason: '',
      packName: '', activeGalaxyName: '',
      added: 0, skipped_by_id: 0, skipped_by_name: 0, invalid: 0,
      nameClashSamples: [],
      crossPackLinks: 0,
      categoryOverlap: 1,
      capacityWarn: false,
      warn: false,
      finalCount: 0
    };
    try {
      // 必须取内存中的「活引用」（findGalaxy），深拷贝无法反映当前星系实况
      var activeId = getActiveGalaxyId();
      var galaxy = activeId ? findGalaxy(activeId) : null;
      if (!galaxy) {
        result.reason = '当前没有激活星系，无法合并';
        return result;
      }
      var pack = KS.Packs && typeof KS.Packs.get === 'function' ? KS.Packs.get(packId) : null;
      if (!pack || !Array.isArray(pack.nodes)) {
        result.reason = '未找到预置包：' + packId;
        return result;
      }
      result.packName = typeof pack.name === 'string' ? pack.name : packId;
      result.activeGalaxyName = galaxy.galaxyName;

      // 现有节点 id 集合 + 名称归一化集合（星系内同名 / 包内同名都算疑似重复）
      var existing = Object.create(null);
      var existingNames = Object.create(null);
      for (var i = 0; i < galaxy.knowledgeList.length; i++) {
        existing[galaxy.knowledgeList[i].id] = true;
        var nk0 = normalizeNameKey(galaxy.knowledgeList[i].name);
        if (nk0) existingNames[nk0] = true;
      }

      var addIds = Object.create(null);
      var packSeen = Object.create(null);
      var packCategories = Object.create(null);
      for (var j = 0; j < pack.nodes.length; j++) {
        var src = pack.nodes[j];
        if (!src || typeof src.id !== 'string' || !src.id) { result.invalid += 1; continue; }
        // 学科重叠率用「源包全量分类」统计：被 id / 名称跳过的节点也代表源包的学科属性
        var catAll = typeof src.category === 'string' ? src.category : '';
        if (catAll) packCategories[catAll] = true;
        if (existing[src.id] || packSeen[src.id]) { result.skipped_by_id += 1; continue; }
        var nkey = normalizeNameKey(src.name);
        if (nkey && existingNames[nkey]) {
          result.skipped_by_name += 1;
          if (result.nameClashSamples.length < 5 && result.nameClashSamples.indexOf(src.name) < 0) {
            result.nameClashSamples.push(src.name);
          }
          continue;
        }
        packSeen[src.id] = true;
        if (nkey) existingNames[nkey] = true; // 包内互相同名也只收第一个
        addIds[src.id] = true;
        result.added += 1;
      }

      // 分类重叠率 = 交集 / 并集（双方都没有分类时视为 1，不告警）
      var galaxyCategories = Object.create(null);
      for (var g = 0; g < galaxy.knowledgeList.length; g++) {
        var gt = galaxy.knowledgeList[g].groupTag;
        if (typeof gt === 'string' && gt) galaxyCategories[gt] = true;
      }
      var inter = 0;
      var union = 0;
      for (var a in galaxyCategories) union += 1;
      for (var b in packCategories) {
        if (galaxyCategories[b]) inter += 1;
        else union += 1;
      }
      result.categoryOverlap = union === 0 ? 1 : inter / union;

      // 跨包依赖 D：两端合并后都存在、且当前星系尚未存在该边的依赖条数（与执行逻辑同口径）
      function mergedHas(id) { return existing[id] === true || addIds[id] === true; }
      var relSeen = Object.create(null);
      for (var r = 0; r < galaxy.knowledgeList.length; r++) {
        var rels = galaxy.knowledgeList[r].relationIds || [];
        for (var q = 0; q < rels.length; q++) relSeen[galaxy.knowledgeList[r].id + '>' + rels[q]] = true;
      }
      if (Array.isArray(pack.links)) {
        for (var w = 0; w < pack.links.length; w++) {
          var link = pack.links[w];
          if (!link) continue;
          var sid = link.source;
          var tid = link.target;
          if (!sid || !tid || sid === tid) continue;
          if (!mergedHas(sid) || !mergedHas(tid)) continue;
          if (relSeen[sid + '>' + tid]) continue;
          result.crossPackLinks += 1;
        }
      }

      // 容量三段式：与执行路径同口径（比较对象为「操作后的总数」）
      result.finalCount = galaxy.knowledgeList.length + result.added;
      var cap = capacityCheck(result.finalCount);
      result.capacityWarn = cap.warn;
      result.warn = cap.warn || result.categoryOverlap < CONFIG.MERGE.SUBJECT_OVERLAP_WARN;
      result.ok = true;
      return result;
    } catch (err) {
      report('store-merge-preview', err);
      result.reason = '合并预览过程发生异常';
      return result;
    }
  }

  /** 在快照列表里按时间戳精确定位撤销锚点对应的快照（找不到返回 null，可能已被更新的快照挤出） */
  function findUndoSnapshot(info) {
    if (!memory || !info) return null;
    var list = memory.meta.backupList || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].time === info.snapshotTime) return list[i];
    }
    return null;
  }

  /** 读取当前撤销锚点状态（只读，供 UI 渲染撤销条：是否可用 / 是否过期 / 剩余毫秒） */
  function getMergeUndoInfo() {
    var out = {
      has: false, available: false, expired: false,
      galaxyId: '', galaxyName: '', added: 0, remainingMs: 0
    };
    try {
      var info = KS.Storage && typeof KS.Storage.getMergeUndo === 'function' ? KS.Storage.getMergeUndo() : null;
      if (!info) return out;
      out.has = true;
      out.galaxyId = info.galaxyId;
      out.added = U.isFiniteNumber(info.added) ? info.added : 0;
      var win = CONFIG.MERGE.UNDO_WINDOW_MS;
      var elapsed = Date.now() - info.time;
      if (elapsed > win) {
        out.expired = true;
        return out;
      }
      out.remainingMs = Math.max(0, win - elapsed);
      var galaxy = findGalaxy(info.galaxyId);
      if (!galaxy) return out; // 目标星系已被删除，无从回滚
      out.galaxyName = galaxy.galaxyName;
      if (!findUndoSnapshot(info)) return out; // 快照已被挤出保留名额
      out.available = true;
      return out;
    } catch (err) {
      report('store-merge-undo-info', err);
      return out;
    }
  }

  /**
   * 撤销最近一次合并：从合并前快照里只回滚目标星系（原地替换），
   * 其他星系与题库作答统计一概不动。成功后清除撤销锚点。
   */
  function undoMerge() {
    var result = { ok: false, reason: '', galaxyId: '', galaxyName: '' };
    try {
      if (!memory) {
        result.reason = '档案尚未加载';
        return result;
      }
      var info = KS.Storage && typeof KS.Storage.getMergeUndo === 'function' ? KS.Storage.getMergeUndo() : null;
      if (!info) {
        result.reason = '没有可撤销的合并记录';
        return result;
      }
      if (Date.now() - info.time > CONFIG.MERGE.UNDO_WINDOW_MS) {
        result.reason = '撤销有效期已过';
        try { KS.Storage.clearMergeUndo(); } catch (err) { /* ignore */ }
        return result;
      }
      var snap = findUndoSnapshot(info);
      if (!snap) {
        result.reason = '找不到合并前快照（可能已被更新的快照挤出保留名额）';
        try { KS.Storage.clearMergeUndo(); } catch (err) { /* ignore */ }
        return result;
      }
      var parsed = parseJSON(snap.data);
      if (!parsed || !Array.isArray(parsed.galaxyList)) {
        result.reason = '快照内容校验失败，无法撤销';
        return result;
      }
      var target = null;
      for (var i = 0; i < parsed.galaxyList.length; i++) {
        if (parsed.galaxyList[i] && parsed.galaxyList[i].galaxyId === info.galaxyId) {
          target = parsed.galaxyList[i];
          break;
        }
      }
      if (!target) {
        result.reason = '快照中不存在目标星系，无法撤销';
        return result;
      }
      var checked = normalizeGalaxy(target);
      if (!checked.value) {
        result.reason = '快照星系校验失败：' + checked.errors.join('；');
        return result;
      }

      // 只回滚目标星系：内存里原地替换；若合并后该星系被删除，则按快照恢复它
      var idx = -1;
      for (var j = 0; j < memory.galaxyList.length; j++) {
        if (memory.galaxyList[j].galaxyId === info.galaxyId) { idx = j; break; }
      }
      // 落盘失败回滚用：记录调用前原对象与它是否存在
      var prevWasExisting = idx >= 0;
      var prevGalaxy = prevWasExisting ? U.cloneDeep(memory.galaxyList[idx]) : null;
      if (prevWasExisting) memory.galaxyList[idx] = checked.value;
      else memory.galaxyList.push(checked.value);

      var saved = persist();
      // 落盘失败：还原原星系对象，不清撤销锚点（保留撤销点让用户重试）
      if (!saved.ok) {
        if (prevWasExisting) memory.galaxyList[idx] = prevGalaxy;
        else memory.galaxyList.pop();
        result.ok = false;
        result.reason = saved.reason;
        return result;
      }
      try { KS.Storage.clearMergeUndo(); } catch (err) { /* ignore */ }
      result.ok = true;
      result.galaxyId = checked.value.galaxyId;
      result.galaxyName = checked.value.galaxyName;
      result.reason = saved.reason;
      return result;
    } catch (err) {
      report('store-undo-merge', err);
      result.reason = '撤销合并过程发生异常';
      return result;
    }
  }

  /* ------------------------- 第1阶段：自测闯关（抽题引擎 / 作答记录 / 掌握建议） -------------------------
     - 抽题：节点维度轮转 + 分层加权（从未作答 > 上次答错 > 只对一次 > 连对），seed 可复现
     - 作答记录：写入现有偏好键 quizStats 字段（Storage 层），上限保护丢弃最旧
     - 掌握建议：只按作答记录计算建议值，绝不自动修改 not_master / consolidate / master
     - 全部阈值取自 CONFIG.QUIZ，题量 / 节点 / 答案一律从数据派生，不写死
     ========================================================= */

  var QUIZ_ROUND_SEED_COUNTER = 0; // 会话内单调递增，保证连续两轮默认 seed 必不相同

  /** 确定性 LCG 随机源（与 ui.js 的 quizMakeRng 同族；独立实现保持模块自包含，禁止 Math.random 影响可复现性） */
  function quizRng(seed) {
    var state = (seed >>> 0) || 1;
    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  /** 默认 seed：时间戳 ⊕ 会话内计数器，连续调用必不同；显式传入 seed 时完全可复现 */
  function defaultQuizSeed() {
    QUIZ_ROUND_SEED_COUNTER = (QUIZ_ROUND_SEED_COUNTER + 1) % 0x7fffffff;
    return (Date.now() ^ (QUIZ_ROUND_SEED_COUNTER * 2654435761)) >>> 0;
  }

  /** 收集全部题库题目（跨题库聚合；data-packs 深冻结，这里只读） */
  function collectAllQuizQuestions() {
    var out = [];
    try {
      var list = KS.Quiz && typeof KS.Quiz.list === 'function' ? KS.Quiz.list() : [];
      for (var i = 0; i < list.length; i++) {
        var lib = KS.Quiz.get(list[i].id);
        if (!lib || !Array.isArray(lib.questions)) continue;
        for (var j = 0; j < lib.questions.length; j++) {
          var q = lib.questions[j];
          if (q && q.id) out.push(q);
        }
      }
    } catch (err) {
      report('store-quiz-collect', err);
    }
    return out;
  }

  /** 单题分层：tier 越小越优先（0 从未作答 / 1 上次答错 / 2 只对一次 / 3 已连对） */
  function quizQuestionTier(stat) {
    var QZ = CONFIG.QUIZ;
    if (!stat || !U.isFiniteNumber(stat.a) || stat.a <= 0) return { tier: 0, weight: QZ.WEIGHT_NEVER_ANSWERED };
    if (stat.lc === false) return { tier: 1, weight: QZ.WEIGHT_LAST_WRONG };
    if (U.isFiniteNumber(stat.c) && stat.c >= QZ.STREAK_MIN_CORRECT) {
      return { tier: 3, weight: QZ.WEIGHT_STREAK_CORRECT };
    }
    // 上次答对且历史答对次数不足连对阈值（含答对次数 = 1）
    return { tier: 2, weight: QZ.WEIGHT_FIRST_CORRECT };
  }

  /** 节点 key：优先 nodeId，缺失时回退 tag（复制星系 / 兜底场景仍能分组） */
  function quizNodeKey(q) {
    return q.nodeId || q.tag || q.id;
  }

  /** 按权重抽样一个元素（rng 驱动，可复现）；weights 与 items 等长且均 > 0 */
  function weightedPick(items, weights, rng) {
    var total = 0;
    for (var i = 0; i < weights.length; i++) total += weights[i];
    var r = rng() * total;
    for (var j = 0; j < items.length; j++) {
      r -= weights[j];
      if (r <= 0) return items[j];
    }
    return items[items.length - 1];
  }

  /** Fisher–Yates：仅打乱展示顺序，不改变集合内容（rng 驱动） */
  function quizShuffleRefs(arr, rng) {
    for (var j = arr.length - 1; j > 0; j--) {
      var k = Math.floor(rng() * (j + 1));
      var tmp = arr[j]; arr[j] = arr[k]; arr[k] = tmp;
    }
    return arr;
  }

  /**
   * 分层抽题引擎：先节点维度轮转（保证一轮不集中在某一类），节点内按题目权重抽取。
   * - 单节点单轮最多 PER_NODE_MAX 题；同一轮内题目不重复
   * - 未在本轮抽过的节点优先（保证覆盖节点数 = min(题量, 可用节点数) ≥ COVERAGE_RATIO 要求）
   * - 可用题目不足一轮题量时全部出题并标注 insufficient（不报错）
   * @param {Array} pool 候选题目（题库题目对象，含 id / nodeId / tag）
   * @param {{seed?:number, roundSize?:number, stats?:Object}} [options] seed 传入即可复现；stats 缺省读已存作答记录
   * @returns {{picked:Array, insufficient:boolean, nodeCount:number, roundSize:number}}
   */
  function selectQuizRound(pool, options) {
    var result = { picked: [], insufficient: false, nodeCount: 0, roundSize: 0 };
    try {
      if (!Array.isArray(pool) || pool.length === 0) return result;
      var QZ = CONFIG.QUIZ;
      var opts = options || {};
      var stats = (opts.stats && typeof opts.stats === 'object') ? opts.stats : getQuizStats();
      var roundSize = QZ.ROUND_SIZE;
      if (U.isFiniteNumber(opts.roundSize) && opts.roundSize >= 1) roundSize = Math.floor(opts.roundSize);
      var rng = quizRng(U.isFiniteNumber(opts.seed) ? opts.seed : defaultQuizSeed());

      // 可用题目不足一轮题量：全部按实际数量出题（顺序仍确定性打乱），由界面标注「题库不足」
      if (pool.length <= roundSize) {
        result.picked = quizShuffleRefs(pool.slice(), rng);
        result.insufficient = pool.length < roundSize;
        result.roundSize = pool.length;
        result.nodeCount = quizCountNodes(result.picked);
        return result;
      }

      /* ----- 节点维度分组：节点 tier = 其最弱题目的 tier（短板优先） ----- */
      var nodeMap = Object.create(null);
      var nodeOrder = [];
      for (var i = 0; i < pool.length; i++) {
        var q = pool[i];
        if (!q || !q.id) continue;
        var key = quizNodeKey(q);
        if (!nodeMap[key]) {
          nodeMap[key] = { key: key, questions: [], tier: 4, weight: 0 };
          nodeOrder.push(key);
        }
        var info = quizQuestionTier(stats[q.id]);
        var node = nodeMap[key];
        node.questions.push({ q: q, tier: info.tier, weight: info.weight, taken: false });
        if (info.tier < node.tier) node.tier = info.tier;      // 节点分层取最弱题
        if (info.weight > node.weight) node.weight = info.weight; // 节点权重取最高题
      }

      var target = roundSize;
      var perNodeCount = Object.create(null);
      var guard = 0;

      while (result.picked.length < target && guard++ < target * 4) {
        // 候选节点：本轮抽取数未达 PER_NODE_MAX 且还有未抽的题
        var eligible = [];
        for (var n = 0; n < nodeOrder.length; n++) {
          var node2 = nodeMap[nodeOrder[n]];
          var taken = perNodeCount[node2.key] || 0;
          if (taken >= QZ.PER_NODE_MAX) continue;
          var hasUntaken = false;
          for (var t = 0; t < node2.questions.length; t++) {
            if (!node2.questions[t].taken) { hasUntaken = true; break; }
          }
          if (hasUntaken) eligible.push(node2);
        }
        if (eligible.length === 0) break;

        // 优先本轮还没抽过的节点（覆盖度保障），再取最弱分层
        var fresh = [];
        for (var f = 0; f < eligible.length; f++) {
          if (!(perNodeCount[eligible[f].key] > 0)) fresh.push(eligible[f]);
        }
        var base = fresh.length > 0 ? fresh : eligible;
        var minTier = 4;
        for (var b = 0; b < base.length; b++) {
          if (base[b].tier < minTier) minTier = base[b].tier;
        }
        var tierPool = [];
        for (var p = 0; p < base.length; p++) {
          if (base[p].tier === minTier) tierPool.push(base[p]);
        }
        var pickedNode = weightedPick(tierPool, tierPool.map(function (nd) { return nd.weight || 1; }), rng);

        // 节点内取题：同样最弱分层优先，再按题目权重抽样
        var untaken = [];
        for (var u = 0; u < pickedNode.questions.length; u++) {
          if (!pickedNode.questions[u].taken) untaken.push(pickedNode.questions[u]);
        }
        var qMinTier = 4;
        for (var qm = 0; qm < untaken.length; qm++) {
          if (untaken[qm].tier < qMinTier) qMinTier = untaken[qm].tier;
        }
        var qPool = [];
        for (var qp = 0; qp < untaken.length; qp++) {
          if (untaken[qp].tier === qMinTier) qPool.push(untaken[qp]);
        }
        var pickedItem = weightedPick(qPool, qPool.map(function (it) { return it.weight || 1; }), rng);

        pickedItem.taken = true;
        perNodeCount[pickedNode.key] = (perNodeCount[pickedNode.key] || 0) + 1;
        result.picked.push(pickedItem.q);
      }

      result.picked = quizShuffleRefs(result.picked, rng);
      result.roundSize = result.picked.length;
      result.nodeCount = quizCountNodes(result.picked);
      return result;
    } catch (err) {
      report('store-select-quiz-round', err);
      result.picked = [];
      return result;
    }
  }

  /** 统计一组题目覆盖的节点数（key 派生规则与抽题引擎一致） */
  function quizCountNodes(questions) {
    var set = Object.create(null);
    for (var i = 0; i < questions.length; i++) {
      if (questions[i]) set[quizNodeKey(questions[i])] = true;
    }
    return Object.keys(set).length;
  }

  /**
   * 记录一次作答（聚合进现有偏好键 quizStats 字段，不新开 localStorage 键）。
   * 条目超过 STATS_MAX_ENTRIES 时按「最后作答时间」丢弃最旧条目（上限保护）。
   * @param {string} qid 题目 id
   * @param {boolean} isCorrect 是否答对
   * @param {number} [ts] 作答时间戳，缺省取当前时间
   */
  function recordQuizAttempt(qid, isCorrect, ts) {
    var result = { ok: false, persistent: false, reason: '' };
    try {
      if (typeof qid !== 'string' || !qid) {
        result.reason = 'qid 非法';
        return result;
      }
      var stats = getQuizStats();
      var prev = stats[qid];
      var time = (U.isFiniteNumber(ts) && ts >= 0) ? ts : Date.now();
      stats[qid] = {
        a: (prev && U.isFiniteNumber(prev.a) ? prev.a : 0) + 1,
        c: (prev && U.isFiniteNumber(prev.c) ? prev.c : 0) + (isCorrect === true ? 1 : 0),
        t: time,
        lc: isCorrect === true
      };

      // 上限保护：条目数超出 STATS_MAX_ENTRIES 时丢弃最后作答时间最旧的条目
      var cap = CONFIG.QUIZ.STATS_MAX_ENTRIES;
      while (Object.keys(stats).length > cap) {
        var oldestKey = '';
        var oldestT = Infinity;
        for (var key in stats) {
          if (!Object.prototype.hasOwnProperty.call(stats, key)) continue;
          var t = stats[key] && U.isFiniteNumber(stats[key].t) ? stats[key].t : 0;
          if (t < oldestT) { oldestT = t; oldestKey = key; }
        }
        if (!oldestKey) break;
        delete stats[oldestKey];
      }

      result.persistent = KS.Storage.setQuizStats(stats);
      result.ok = true;
      result.reason = result.persistent ? '' : '存储不可用，作答记录暂存于内存';
      return result;
    } catch (err) {
      report('store-quiz-record', err);
      result.reason = '记录作答过程发生异常';
      return result;
    }
  }

  /** 读取全部作答记录（深拷贝），结构 { [qid]: {a:作答次数, c:答对次数, t:最后作答时间, lc:最后一次是否正确} } */
  function getQuizStats() {
    return KS.Storage.getQuizStats();
  }

  /**
   * 收集所有已注册题库的 qid → 题库 id 归属表（从数据派生，不写死前缀）。
   * 用于识别「跨题库」旧记录：同一条 qid 只归属首个命中的题库，避免题库间 id 冲突误删。
   */
  function collectQuizQidOwners() {
    var owners = Object.create(null);
    try {
      var list = KS.Quiz && typeof KS.Quiz.list === 'function' ? KS.Quiz.list() : [];
      for (var i = 0; i < list.length; i++) {
        var lib = KS.Quiz.get(list[i].id);
        if (!lib || !Array.isArray(lib.questions)) continue;
        for (var q = 0; q < lib.questions.length; q++) {
          var item = lib.questions[q];
          if (!item || typeof item.id !== 'string' || !item.id) continue;
          if (!owners[item.id]) owners[item.id] = lib.id;
        }
      }
    } catch (err) {
      report('store-quiz-owners', err);
    }
    return owners;
  }

  /**
   * 统计 quizStats 中不属于 keepLibraryId 的跨题库记录（只读，不写入）。
   * 归属未知（不属于任何已注册题库）的 qid 不计入跨题库，避免误删无法归因的旧数据。
   * @returns {{total:number, cross:number, keepLibraryId:string}}
   */
  function countCrossLibraryQuizStats(keepLibraryId) {
    var keep = typeof keepLibraryId === 'string' ? keepLibraryId : '';
    var stats = getQuizStats();
    var keys = Object.keys(stats);
    var result = { total: keys.length, cross: 0, keepLibraryId: keep };
    if (!keep || !(KS.Quiz && typeof KS.Quiz.get === 'function' && KS.Quiz.get(keep))) return result;
    var owners = collectQuizQidOwners();
    for (var i = 0; i < keys.length; i++) {
      var owner = owners[keys[i]];
      if (owner && owner !== keep) result.cross += 1;
    }
    return result;
  }

  /**
   * 一次性清理跨题库作答记录（只删除明确归属其他题库的 qid）。
   * - keepLibraryId 缺失 / 非法时不删除任何记录，宁可不清也不静默误删
   * - 返回清理前后条数，供 UI 明确 toast「清理 N 条跨题库记录」
   * @returns {{before:number, after:number, removed:number, removedIds:string[], keepLibraryId:string, persistent:boolean}}
   */
  function cleanupCrossLibraryQuizStats(keepLibraryId) {
    var keep = typeof keepLibraryId === 'string' ? keepLibraryId : '';
    var result = { before: 0, after: 0, removed: 0, removedIds: [], keepLibraryId: keep, persistent: false };
    try {
      var stats = getQuizStats();
      result.before = Object.keys(stats).length;
      if (!keep || !(KS.Quiz && typeof KS.Quiz.get === 'function' && KS.Quiz.get(keep))) {
        result.after = result.before;
        return result;
      }
      var owners = collectQuizQidOwners();
      var keys = Object.keys(stats);
      for (var i = 0; i < keys.length; i++) {
        var owner = owners[keys[i]];
        if (owner && owner !== keep) {
          delete stats[keys[i]];
          result.removedIds.push(keys[i]);
        }
      }
      result.removed = result.removedIds.length;
      result.after = Object.keys(stats).length;
      if (result.removed > 0) {
        result.persistent = KS.Storage.setQuizStats(stats) === true;
      }
      return result;
    } catch (err) {
      report('store-quiz-cleanup', err);
      return result;
    }
  }

  /**
   * tag 归一化：去全部空白、全角括号/冒号转半角、剥离「（副本）」类后缀（可连续多次）。
   * 用于题库归属的第三层兜底匹配，保证「极限定义（副本）」与「极限定义」可对上。
   */
  function normalizeQuizTagKey(value) {
    var s = String(value == null ? '' : value).replace(/\s+/g, '');
    s = s.replace(/（/g, '(').replace(/）/g, ')').replace(/：/g, ':');
    var prev;
    do {
      prev = s;
      s = s.replace(/\(副本\)$/, '');
    } while (s !== prev);
    return s;
  }

  /**
   * 四层题库归属引擎（宁可不给建议也不许配错，一层都不退化为「随便配一个」）：
   *   第1层  节点 id 命中（题库 nodeId === 星系节点 id，导入合并节点直接命中）
   *   第2层  sourceId 命中（复制 / 导入链路回指原始包节点 id，多次复制可追到源头）
   *   第3层  tag 归一化匹配（去空白 / 全半角 / 去「（副本）」后缀）——
   *          仅当该归一化名在星系内唯一时启用；出现同名歧义则整层禁用（错配防护）
   *   第4层  都不中 → 静默跳过（不产生任何归属）
   * @param {Array} questions 候选题目（题库题目对象）
   * @param {string} nodeId 星系节点 id
   * @returns {Array} 归属到该节点的题目列表
   */
  function matchQuizQuestionsForNode(questions, nodeId) {
    var out = [];
    try {
      var galaxy = getActiveGalaxy();
      var list = galaxy && Array.isArray(galaxy.knowledgeList) ? galaxy.knowledgeList : [];
      var target = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].id === nodeId) { target = list[i]; break; }
      }
      if (!target) return out; // 节点不在当前激活星系 → 无从归属，静默跳过

      // 第三层歧义保护：归一化名在星系内出现多于一次时禁用（两个同名节点都不许配）
      var normName = normalizeQuizTagKey(target.name);
      var normCount = 0;
      for (var n = 0; n < list.length; n++) {
        if (list[n] && normalizeQuizTagKey(list[n].name) === normName) normCount += 1;
      }
      var allowTagLayer = normName !== '' && normCount === 1;

      for (var q = 0; q < questions.length; q++) {
        var item = questions[q];
        if (!item) continue;
        var hit =
          item.nodeId === target.id ||                                    // 第1层
          (!!target.sourceId && item.nodeId === target.sourceId) ||       // 第2层
          (allowTagLayer && normalizeQuizTagKey(item.tag) === normName);  // 第3层
        if (hit) out.push(item);
      }
    } catch (err) {
      report('store-quiz-match', err);
    }
    return out;
  }

  /**
   * 节点作答汇总：按四层归属引擎（id → sourceId → 归一化 tag → 静默跳过）反查该节点下全部题目。
   * @returns {{nodeId:string, nodeName:string, questionCount:number, answered:number,
   *            correct:number, attemptedQuestions:number, lastTs:number, lastCorrect:boolean|null}}
   */
  function getNodeQuizSummary(nodeId) {
    var summary = {
      nodeId: nodeId || '',
      nodeName: '',
      questionCount: 0,
      answered: 0,      // 作答次数合计
      correct: 0,       // 答对次数合计
      attemptedQuestions: 0,
      lastTs: 0,
      lastCorrect: null
    };
    try {
      // 节点名仅作展示；归属判定统一走 matchQuizQuestionsForNode
      var galaxy = getActiveGalaxy();
      if (galaxy && Array.isArray(galaxy.knowledgeList)) {
        for (var i = 0; i < galaxy.knowledgeList.length; i++) {
          if (galaxy.knowledgeList[i] && galaxy.knowledgeList[i].id === summary.nodeId) {
            summary.nodeName = galaxy.knowledgeList[i].name || '';
            break;
          }
        }
      }

      var stats = getQuizStats();
      var matched = matchQuizQuestionsForNode(collectAllQuizQuestions(), summary.nodeId);
      for (var j = 0; j < matched.length; j++) {
        summary.questionCount += 1;
        var st = stats[matched[j].id];
        if (st && U.isFiniteNumber(st.a) && st.a > 0) {
          summary.answered += st.a;
          summary.correct += U.isFiniteNumber(st.c) ? st.c : 0;
          summary.attemptedQuestions += 1;
          if (!U.isFiniteNumber(st.t) || st.t >= summary.lastTs) {
            summary.lastTs = U.isFiniteNumber(st.t) ? st.t : 0;
            summary.lastCorrect = st.lc === true;
          }
        }
      }
    } catch (err) {
      report('store-quiz-summary', err);
    }
    return summary;
  }

  /**
   * 掌握度建议（只给建议，绝不自动改状态）：
   * - 答对合计 ≥ MASTER_MIN_CORRECT 且最近一次作答正确 → master
   * - 答对合计 ≥ CONSOLIDATE_MIN_CORRECT → consolidate
   * - 有过作答且全部错误 → not_master
   * - 完全没作答 → null（不产生建议）
   */
  function suggestQuizStatus(nodeId) {
    try {
      var s = getNodeQuizSummary(nodeId);
      if (s.answered <= 0) return null;
      if (s.correct >= CONFIG.QUIZ.MASTER_MIN_CORRECT && s.lastCorrect === true) {
        return STATUS.MASTER;
      }
      if (s.correct >= CONFIG.QUIZ.CONSOLIDATE_MIN_CORRECT) return STATUS.CONSOLIDATE;
      return STATUS.NOT_MASTER;
    } catch (err) {
      report('store-quiz-suggest', err);
      return null;
    }
  }

  /* ------------------------- 调试入口 ------------------------- */

  /** 调试 / 冒烟测试专用：临时切换存储根键，避免污染真实档案；已初始化时从新键重新加载 */
  function useTestKey(key) {
    var prev = { key: activeKey, memory: memory, available: available };
    activeKey = typeof key === 'string' && key ? key : GS.KEY;
    memory = initialized ? loadRoot() : defaultArchive();
    return prev;
  }

  /** 调试专用：恢复 useTestKey 返回的现场 */
  function restoreKey(prev) {
    if (!prev) return;
    activeKey = prev.key;
    memory = prev.memory;
    available = prev.available;
  }

  function debugInfo() {
    return {
      status: status(),
      activeGalaxyId: getActiveGalaxyId(),
      corruptList: getCorruptList(),
      backupList: getBackupList()
    };
  }

  /* ------------------------- 对外接口 ------------------------- */

  window.KS.Store = {
    init: init,
    status: status,

    // 查询
    listGalaxies: listGalaxies,
    getGalaxy: getGalaxy,
    getActiveGalaxyId: getActiveGalaxyId,
    getActiveGalaxy: getActiveGalaxy,
    getStats: getStats,
    computeStats: computeStats,
    getGroupTags: getGroupTags,
    getCorruptList: getCorruptList,
    deleteCorrupt: deleteCorrupt,
    clearCorrupt: clearCorrupt,

    // 星系 CRUD
    createGalaxy: createGalaxy,
    setActive: setActive,
    deleteGalaxy: deleteGalaxy,
    copyGalaxy: copyGalaxy,
    setGalaxyQuizPackId: setGalaxyQuizPackId, // 显式绑定题库（写回星系 meta.quizPackId 并持久化）
    setGalaxyName: setGalaxyName, // 重命名星系（只改展示名，落盘失败回滚）

    // 知识点 CRUD（存储层契约动作）
    addKnowledge: addKnowledge,
    removeKnowledge: removeKnowledge,
    updateKnowledge: updateKnowledge,
    setRelation: setRelation,
    mergeKnowledge: mergeKnowledge,

    // 导入导出 / 快照
    exportGalaxy: exportGalaxy,
    importGalaxy: importGalaxy,
    importFromPack: importFromPack,
    mergeFromPack: mergeFromPack,               // 预置包合并进当前星系（id + 名称归一化双重去重，执行前自动快照可撤销）
    previewMergeFromPack: previewMergeFromPack, // 合并前只读预览（确认面板数据源，绝不写入）
    getMergeUndoInfo: getMergeUndoInfo,         // 撤销锚点状态（UI 撤销条渲染用）
    undoMerge: undoMerge,                       // 撤销最近一次合并（只回滚目标星系）
    takeSnapshot: takeSnapshot,
    getBackupList: getBackupList,
    restoreSnapshot: restoreSnapshot,

    // 文本工具 / 关系工具
    sanitizeText: sanitizeText,
    analyzeTextRisk: analyzeTextRisk,
    normalizeRelations: normalizeRelations,
    detectRelationCycles: detectRelationCycles,
    normalizeNameKey: normalizeNameKey, // 名称归一化键（合并去重 / 重复星系检查共用）

    // 场景适配
    toScenePack: toScenePack,

    // 第1阶段：自测闯关（抽题引擎 / 作答记录 / 掌握建议——只建议，绝不自动改状态）
    selectQuizRound: selectQuizRound,
    recordQuizAttempt: recordQuizAttempt,
    getQuizStats: getQuizStats,
    countCrossLibraryQuizStats: countCrossLibraryQuizStats,   // 跨题库记录只读统计（UI 明示条数）
    cleanupCrossLibraryQuizStats: cleanupCrossLibraryQuizStats, // 一次性清理跨题库记录（返回前后条数）
    getNodeQuizSummary: getNodeQuizSummary,
    suggestQuizStatus: suggestQuizStatus,
    matchQuizQuestionsForNode: matchQuizQuestionsForNode, // 四层题库归属（补强：复制星系不错配）
    normalizeQuizTagKey: normalizeQuizTagKey,             // tag 归一化（自检断言用）

    // 调试入口
    useTestKey: useTestKey,
    restoreKey: restoreKey,
    debugInfo: debugInfo
  };
})();
