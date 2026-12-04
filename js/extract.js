/* =========================================================
   智能萃取模块（阶段四新增 · 竞赛亮点）
   - 职责单一：只负责「整理后的笔记原文 → 候选知识点 + 初步依赖」，
     不负责渲染（渲染交给 ui.js），不直接落库（落库统一走 Store.mergeKnowledge）
   - 诚实边界：本模块只做「文本切分 + 书写顺序链 + 关键词重叠」的轻量启发式，
     绝不宣称百分百精准挖掘依赖关系；结果必须经人工校对后才可合并
   - formula 字段隔离（全局硬约束 10）：萃取链路完全忽略 formula，只读 content/name
   - 独立预览缓冲区：suggest 的结果只进入本模块内存缓冲区，与星系档案物理隔离，
     未经 mergeToActive 绝不会触碰任何存档数据
   - 预留拓展接口：文件解析、语义向量、更准的关键词归一化等均留作后续阶段
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var STATUS = CONFIG.STATUS;
  var U = KS.Utils;
  var E = KS.Errors;
  var Store = KS.Store;

  var STATUS_VALUES = [STATUS.NOT_MASTER, STATUS.CONSOLIDATE, STATUS.MASTER];

  /* 单次萃取推测依赖关系的总量封顶（防关键词重叠造成连线爆炸） */
  var MAX_GUESS_REL = 60;

  /* ------------------------- 内部状态 ------------------------- */

  // 独立预览缓冲区：只存在于内存，绝不持久化、绝不触碰星系档案
  var preview = null;
  var tempSeq = 0;

  function report(scope, err) {
    if (E && typeof E.report === 'function') E.report(scope, err, { silent: true });
  }

  /** 预览缓冲区内临时 ID（合并时才由 Store 生成真实 id，杜绝 id 串台） */
  function uidTemp() {
    tempSeq = (tempSeq + 1) % 0xffff;
    return 'cand-' + Date.now().toString(36) + '-' + tempSeq.toString(36);
  }

  /* ------------------------- 文本清洗 / 风险检测 ------------------------- */

  /**
   * 文本清洗：复用 Store.sanitizeText（剔除零宽字符 / 非法控制符 / 收敛空行 / 去首尾空白），
   * 再统一换行符，返回可分析的干净文本。
   */
  function cleanText(raw) {
    try {
      var text = Store.sanitizeText(raw, LIMITS.MAX_EXTRACT_TEXT);
      text = text.replace(/\r\n?/g, '\n');
      return text;
    } catch (err) {
      report('extract-clean', err);
      return '';
    }
  }

  /** 特殊符号占比风险检测（数据契约 ⑥）：直接复用 Store.analyzeTextRisk，返回结构化结果 */
  function analyzeRisk(text) {
    try { return Store.analyzeTextRisk(text); } catch (err) { return { ratio: 0, warning: false }; }
  }

  /* ------------------------- 萃取启发式（轻量，初稿骨架） ------------------------- */

  var CHAPTER_RE = /^(第\s*[0-9一二三四五六七八九十百]+\s*[章节单元篇]|模块\s*[0-9一二三四五六七八九十]+|专题\s*[0-9一二三四五六七八九十]+|chapter\s*\d+|unit\s*\d+)/i;
  var BULLET_RE = /^(\d+[.、)）]|[-*•▪◦])\s*/;
  var SENTENCE_END_RE = /[。！？；;.!?]$/;

  /**
   * 把整理后的笔记原文转换为候选知识点与初步依赖。
   * 核心启发式（均非权威，仅供初稿）：
   *   1) 章节标题行（第X章 / 模块X / 专题等）→ 识别为分组标签 groupTag，不生成候选；
   *   2) 编号列表项 / 短标题行（≤24 字且无句末标点）→ 作为候选名称；
   *   3) 其余长句 → 作为当前候选的描述内容（无候选时取首句作名称新建候选）；
   *   4) 依赖：候选书写顺序链（前项为后项前置）+ 名称/描述关键词重叠（共享≥2 个 2-gram 术语）。
   * @param {string} rawText 笔记原文
   * @returns {{ok:boolean, reason:string, candidates:Array, relations:Array, warnings:string[]}}
   */
  function suggest(rawText) {
    var result = { ok: false, reason: '', candidates: [], relations: [], warnings: [] };
    try {
      var text = cleanText(rawText);
      if (!text) { result.reason = 'empty'; return result; }
      if (text.length < LIMITS.MIN_EXTRACT_TEXT) { result.reason = 'too_short'; return result; }

      var risk = analyzeRisk(text);
      if (risk.warning) {
        result.warnings.push('原文中特殊符号占比约 ' + Math.round(risk.ratio * 100) +
          '%，超出阈值，疑似乱码或非文本内容，请人工核对后再合并。');
      }

      var lines = text.split('\n');
      var candidates = [];
      var groupTag = '';
      var current = null;

      function newCandidate(name) {
        if (candidates.length >= LIMITS.MAX_EXTRACT_CANDIDATES) return null;
        var c = {
          tempId: uidTemp(),
          name: Store.sanitizeText(name, 40),
          content: '',
          groupTag: groupTag,
          weight: 50,
          status: STATUS.NOT_MASTER,
          formula: '' // formula 预留但全程不参与挖掘（字段隔离）
        };
        candidates.push(c);
        return c;
      }

      function appendContent(c, line) {
        var sep = c.content ? '\n' : '';
        c.content = Store.sanitizeText(c.content + sep + line, LIMITS.MAX_CONTENT_LENGTH);
      }

      for (var i = 0; i < lines.length; i++) {
        var t = (lines[i] || '').replace(/^\s+|\s+$/g, '');
        if (!t) { current = null; continue; } // 空行结束当前候选的累积

        // 章节标题 → 分组标签，不生成候选
        if (t.length <= 20 && CHAPTER_RE.test(t)) {
          groupTag = Store.sanitizeText(t, LIMITS.MAX_GROUP_TAG);
          current = null;
          continue;
        }

        var isBullet = BULLET_RE.test(t);
        var isShortHeading = t.length <= 24 && !SENTENCE_END_RE.test(t) &&
          t.indexOf('，') < 0 && t.indexOf(',') < 0 && t.indexOf('、') < 0;

        if (isBullet || isShortHeading) {
          // 标题行 → 新候选
          var name = isBullet ? t.replace(BULLET_RE, '') : t;
          current = newCandidate(name);
        } else {
          // 内容行 → 追加到当前候选；没有当前候选则取首句新建
          if (!current) {
            var firstSentence = (t.split(/[。！？.!?]/)[0] || t).slice(0, 40);
            var c = newCandidate(firstSentence || t.slice(0, 40));
            if (c) appendContent(c, t);
            current = c || null;
          } else {
            appendContent(current, t);
          }
        }
      }

      // 清理无意义候选（名称与内容均为空），缺失名称时回退为内容首段
      var valid = [];
      for (var v = 0; v < candidates.length; v++) {
        var c = candidates[v];
        if (!c.name && !c.content) continue;
        if (!c.name) c.name = Store.sanitizeText(c.content.slice(0, 40), 40) || '未命名知识点';
        valid.push(c);
      }
      candidates = valid;
      if (candidates.length === 0) { result.reason = 'no_candidate'; return result; }

      // ---- 依赖推测（初稿骨架，非权威）----
      var relations = [];
      var relSet = Object.create(null);
      function addRel(from, to) {
        if (!from || !to || from === to) return;
        var key = from + '>' + to;
        if (relSet[key]) return;
        if (relations.length >= MAX_GUESS_REL) return;
        relSet[key] = true;
        relations.push({ from: from, to: to });
      }

      // 1) 书写顺序链：笔记顺序常隐含前置关系
      for (var a = 0; a < candidates.length - 1; a++) {
        addRel(candidates[a].tempId, candidates[a + 1].tempId);
      }

      // 2) 关键词重叠：名称/描述共享关键词（中文 2-gram + 英文单词）→ 附加依赖
      function termsOf(c) {
        var s = (c.name + ' ' + c.content).toLowerCase();
        var grams = Object.create(null);
        var words = s.match(/[a-z0-9_]+/g) || [];
        for (var w = 0; w < words.length; w++) if (words[w].length >= 3) grams[words[w]] = true;
        var zh = s.replace(/[^\u4e00-\u9fa5]/g, '');
        for (var g = 0; g + 1 < zh.length; g++) grams[zh.substr(g, 2)] = true;
        return grams;
      }
      var termMaps = candidates.map(termsOf);
      for (var p = 0; p < candidates.length && relations.length < MAX_GUESS_REL; p++) {
        for (var q = p + 1; q < candidates.length; q++) {
          var mp = termMaps[p];
          var mq = termMaps[q];
          var shared = 0;
          for (var k in mp) if (mq[k]) shared += 1;
          if (shared >= 2) {
            addRel(candidates[p].tempId, candidates[q].tempId);
            if (relations.length >= MAX_GUESS_REL) break;
          }
        }
      }

      result.ok = true;
      result.candidates = candidates;
      result.relations = relations;
      result.warnings.push('自动推测依赖仅基于书写顺序与关键词重叠，仅供初稿参考，必须人工校对。');
      return result;
    } catch (err) {
      report('extract-suggest', err);
      result.reason = 'error';
      return result;
    }
  }

  /* ------------------------- 独立预览缓冲区 ------------------------- */

  function hasPreview() {
    return !!preview && Array.isArray(preview.candidates) && preview.candidates.length > 0;
  }

  /** 深拷贝读取预览，外部修改不污染缓冲区 */
  function getPreview() {
    return preview ? U.cloneDeep(preview) : null;
  }

  function setPreview(data) {
    preview = (data && typeof data === 'object') ? data : null;
  }

  function clearPreview() {
    preview = null;
  }

  function findCandidate(tempId) {
    if (!preview) return null;
    for (var i = 0; i < preview.candidates.length; i++) {
      if (preview.candidates[i].tempId === tempId) return preview.candidates[i];
    }
    return null;
  }

  /** 某候选的出边目标 tempId 列表 */
  function outgoing(tempId) {
    var out = [];
    if (!preview) return out;
    var rels = preview.relations || [];
    for (var i = 0; i < rels.length; i++) if (rels[i].from === tempId) out.push(rels[i].to);
    return out;
  }

  /** 修改预览候选（白名单字段归一化，formula 仍隔离只作字符串） */
  function updateCandidate(tempId, patch) {
    var c = findCandidate(tempId);
    if (!c || !patch) return false;
    try {
      if (patch.name !== undefined) c.name = Store.sanitizeText(patch.name, 40);
      if (patch.content !== undefined) c.content = Store.sanitizeText(patch.content, LIMITS.MAX_CONTENT_LENGTH);
      if (patch.groupTag !== undefined) c.groupTag = Store.sanitizeText(patch.groupTag, LIMITS.MAX_GROUP_TAG);
      if (patch.formula !== undefined) c.formula = typeof patch.formula === 'string' ? Store.sanitizeText(patch.formula, LIMITS.MAX_FORMULA_LENGTH) : '';
      if (patch.weight !== undefined) c.weight = U.clamp(patch.weight, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, 50);
      if (patch.status !== undefined && STATUS_VALUES.indexOf(patch.status) >= 0) c.status = patch.status;
      return true;
    } catch (err) {
      report('extract-update', err);
      return false;
    }
  }

  /** 删除预览候选，并自动清理指向它 / 由它引出的全部依赖 */
  function removeCandidate(tempId) {
    if (!preview) return { ok: false, removedRefs: 0 };
    var idx = -1;
    for (var i = 0; i < preview.candidates.length; i++) {
      if (preview.candidates[i].tempId === tempId) { idx = i; break; }
    }
    if (idx < 0) return { ok: false, removedRefs: 0 };
    preview.candidates.splice(idx, 1);

    var removed = 0;
    var kept = [];
    var rels = preview.relations || [];
    for (var j = 0; j < rels.length; j++) {
      if (rels[j].from === tempId || rels[j].to === tempId) removed += 1;
      else kept.push(rels[j]);
    }
    preview.relations = kept;
    return { ok: true, removedRefs: removed };
  }

  /** 预览缓冲区内绑定 / 断开依赖（只限候选之间，闭环告警不阻断） */
  function setRelation(tempId, targetId, action) {
    if (!preview) return { ok: false, reason: '预览缓冲区为空' };
    if (!findCandidate(tempId)) return { ok: false, reason: '候选知识点不存在' };
    if (tempId === targetId) return { ok: false, reason: '不允许自环依赖' };
    if (!findCandidate(targetId)) return { ok: false, reason: '目标候选不存在' };

    var rels = preview.relations || [];
    var at = -1;
    for (var i = 0; i < rels.length; i++) {
      if (rels[i].from === tempId && rels[i].to === targetId) { at = i; break; }
    }

    if (action === 'bind') {
      if (at >= 0) return { ok: false, reason: '依赖已存在' };
      if (outgoing(tempId).length >= LIMITS.MAX_RELATIONS_PER_NODE) {
        return { ok: false, reason: '单候选依赖数已达上限 ' + LIMITS.MAX_RELATIONS_PER_NODE };
      }
      rels.push({ from: tempId, to: targetId });
    } else if (action === 'unbind') {
      if (at < 0) return { ok: false, reason: '依赖不存在' };
      rels.splice(at, 1);
    } else {
      return { ok: false, reason: '未知操作类型' };
    }
    preview.relations = rels;

    var cycles = detectPreviewCycles();
    return { ok: true, cycleCount: cycles.length };
  }

  /** 预览缓冲区的依赖环检测（复用 Store 的限深 25 三色 DFS） */
  function detectPreviewCycles() {
    if (!preview) return [];
    var list = preview.candidates.map(function (c) {
      return { id: c.tempId, relationIds: outgoing(c.tempId) };
    });
    return Store.detectRelationCycles(list);
  }

  /* ------------------------- 确认合并 ------------------------- */

  /**
   * 把预览缓冲区合并进当前激活星系（人工确认后的唯一落库动作）。
   * 真正写入交给 Store.mergeKnowledge（ID 去重 + 依赖归一化 + 50 上限整体校验 + 单次持久化）。
   */
  function mergeToActive() {
    var result = { ok: false, added: 0, removedRefs: 0, cycleCount: 0, warn: false, reason: '' };
    try {
      if (!hasPreview()) { result.reason = '预览缓冲区为空，请先生成候选初稿'; return result; }
      var galaxy = Store.getActiveGalaxy();
      if (!galaxy) { result.reason = '当前没有激活星系，无法合并'; return result; }

      var payload = preview.candidates.map(function (c) {
        return {
          tempId: c.tempId,
          name: c.name,
          content: c.content,
          groupTag: c.groupTag,
          weight: c.weight,
          status: c.status,
          formula: c.formula,
          relationIds: outgoing(c.tempId)
        };
      });

      var merged = Store.mergeKnowledge(galaxy.galaxyId, payload);
      result.added = merged.added;
      result.removedRefs = merged.removedRefs;
      result.cycleCount = merged.cycleCount;
      result.warn = merged.warn; // 阶段九：SOFT~HARD 容量告警透传
      result.reason = merged.reason;
      if (merged.ok) {
        clearPreview(); // 合并成功即清空缓冲区，避免重复合并
        result.ok = true;
      }
      return result;
    } catch (err) {
      report('extract-merge', err);
      result.reason = '合并过程发生异常';
      return result;
    }
  }

  /* ------------------------- 对外接口 ------------------------- */

  window.KS.Extract = {
    // 文本处理
    cleanText: cleanText,
    analyzeRisk: analyzeRisk,
    suggest: suggest,

    // 预览缓冲区
    hasPreview: hasPreview,
    getPreview: getPreview,
    setPreview: setPreview,
    clearPreview: clearPreview,
    updateCandidate: updateCandidate,
    removeCandidate: removeCandidate,
    setRelation: setRelation,
    detectPreviewCycles: detectPreviewCycles,

    // 合并
    mergeToActive: mergeToActive,

    // 调试入口
    debugInfo: function () {
      return { hasPreview: hasPreview(), preview: getPreview() };
    }
  };
})();
