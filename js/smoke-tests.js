/* =========================================================
   冒烟回归测试（阶段一验收）
   覆盖：工具函数、存储校验、预置包隔离、场景与相机、
         加载/重载资源回收、拾取命中与防误触、弹窗单例、
         视角重置、异常捕获、清空后无残留
   结果同时写入自检面板与 window.KS.__lastTestReport，便于外部核验
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var U = KS.Utils;
  var E = KS.Errors;

  var tests = [];
  var running = false;
  var lastReport = null;

  function test(name, fn) {
    tests.push({ name: name, fn: fn });
  }

  function assert(condition, message) {
    if (!condition) throw new Error(message || '断言失败');
  }

  function withTimeout(promise, ms, label) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error('超时（' + ms + 'ms）：' + label));
      }, ms);

      Promise.resolve(promise).then(function (value) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      }, function (err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  /* ------------------------- 用例定义 ------------------------- */

  test('工具函数：防抖与节流可用', async function () {
    var debouncedCount = 0;
    var debounced = U.debounce(function () { debouncedCount += 1; }, 40);
    debounced();
    debounced();
    debounced();
    await U.sleep(110);
    assert(debouncedCount === 1, '防抖未合并调用，实际次数 ' + debouncedCount);

    var throttledCount = 0;
    var throttled = U.throttle(function () { throttledCount += 1; }, 50);
    throttled();
    throttled();
    throttled();
    await U.sleep(110);
    assert(throttledCount >= 1 && throttledCount <= 2, '节流调用次数异常：' + throttledCount);
  });

  test('存储校验：非法类型与损坏 JSON 被拦截', function () {
    var bad = KS.Storage.validateState({
      schemaVersion: 1,
      seenGuide: 'yes',
      perfMode: false,
      updatedAt: 1
    });
    assert(bad.ok === false, '非法类型未被拦截');
    assert(Array.isArray(bad.errors) && bad.errors.length > 0, '未返回校验错误明细');

    var current = KS.Storage.getState();
    var good = KS.Storage.validateState(current);
    assert(good.ok === true, '当前存储状态自身未通过校验');
    assert(KS.Storage.parseJSON('{损坏数据') === null, '损坏 JSON 未被安全处理');

    // ---------- 阶段2：复习卡片字段贯穿 导入 → 导出 → 备份 → 快照恢复 ----------
    var testKey = 'ks.knowledge-star.smoke.review-fields';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var reviewNode = {
        id: 'kn-review-1',
        name: '复习字段回归节点',
        content: '用于校验复习卡片字段透传的概述文本。',
        keyPoints: ['要点一', '要点二'],
        formula: '',
        formulas: [
          { latex: 'E = mc^2', note: '质能方程' },
          { latex: '\\int_0^1 x\\,dx = \\frac{1}{2}', note: '定积分示例' }
        ],
        derivation: ['由面积关系推导'],
        examples: [{ question: '求 1+1', answer: '2', steps: ['识别同号相加', '得到结果 2'] }],
        pitfalls: ['忽略适用条件'],
        examTips: ['常以选择题出现'],
        difficultyLabel: '进阶',
        weight: 60,
        relationIds: [],
        status: 'not_master',
        groupTag: '阶段2回归'
      };
      var packText = JSON.stringify({
        type: 'knowledge-galaxy-pack',
        galaxy: {
          galaxyId: 'gx-review-smoke',
          galaxyName: '复习字段回归星系',
          knowledgeList: [reviewNode],
          createTime: Date.now(),
          updateTime: Date.now()
        }
      });

      // 路径 1：导入（normalizeKnowledge 白名单清洗后落库）
      var imported = KS.Store.importGalaxy(packText);
      assert(imported.ok === true, '带复习字段的星系导入失败：' + imported.reason);
      var gid = imported.galaxyId;
      var node = KS.Store.getGalaxy(gid).knowledgeList[0];
      assert(node.formulas.length === 2, '导入未透传 formulas');
      assert(node.formulas[1].note === '定积分示例', '导入未透传公式 note');
      assert(node.derivation.length === 1 && node.examples.length === 1 &&
        node.pitfalls.length === 1 && node.examTips.length === 1,
        '导入未透传推导 / 例题 / 易错点 / 考点提示');
      assert(node.examples[0].steps.length === 2, '导入未透传例题分步过程');
      assert(node.difficultyLabel === '进阶', '导入未透传难度文字标签');

      // 路径 2：导出（完整节点序列化）
      var exported = KS.Store.exportGalaxy(gid);
      assert(typeof exported === 'string', '导出失败');
      assert(exported.indexOf('E = mc^2') >= 0 && exported.indexOf('质能方程') >= 0,
        '导出包丢失 formulas');
      assert(exported.indexOf('阶段2回归') >= 0 && exported.indexOf('进阶') >= 0,
        '导出包丢失难度标签 / 分组字段');

      // 路径 3 + 4：备份快照 → 快照恢复（完整档案 JSON 往返）
      var snapshot = KS.Store.takeSnapshot('阶段2复习字段回归');
      assert(snapshot.ok === true, '备份快照失败：' + snapshot.reason);
      var restored = KS.Store.restoreSnapshot(0);
      assert(restored.ok === true, '快照恢复失败：' + restored.reason);
      var restoredNode = KS.Store.getGalaxy(gid).knowledgeList[0];
      assert(!!restoredNode, '快照恢复后知识点丢失');
      assert(restoredNode.formulas.length === 2 && restoredNode.formulas[0].note === '质能方程',
        '快照恢复丢失 formulas');
      assert(restoredNode.examples[0].steps.length === 2 && restoredNode.pitfalls.length === 1 &&
        restoredNode.examTips.length === 1 && restoredNode.derivation.length === 1,
        '快照恢复丢失复习卡片字段');
      assert(restoredNode.difficultyLabel === '进阶', '快照恢复丢失难度文字标签');
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      KS.Store.restoreKey(prevKey);
    }
  });

  test('预置包：源数据冻结且每次读取副本隔离', function () {
    var a = KS.Packs.get(CONFIG.PACK_ID);
    var b = KS.Packs.get(CONFIG.PACK_ID);
    assert(a && a.nodes && a.nodes.length > 0, '预置包为空');
    assert(a.nodes !== b.nodes, '两次读取返回了同一个引用');
    assert(a.nodes[0] !== b.nodes[0], '节点对象未做深拷贝');

    a.nodes[0].name = '被篡改的节点';
    var fresh = KS.Packs.get(CONFIG.PACK_ID);
    assert(fresh.nodes[0].name !== '被篡改的节点', '源数据被运行时修改污染');

    var checked = KS.Loader.validatePack(fresh);
    assert(checked.ok === true, '预置包结构校验失败：' + checked.errors.join('；'));
    assert(Array.isArray(checked.cycles) && checked.cycles.length === 0, '预置包不应包含有向环');

    // 环检测自检：人为构造一个两节点环，必须被识别
    var cycles = KS.Loader.detectCycles(fresh.nodes, [
      { source: 'propositional-logic', target: 'proof-methods' },
      { source: 'proof-methods', target: 'propositional-logic' }
    ]);
    assert(cycles.length >= 1, '有向环未被检测出来');

    // 阶段2：场景适配器必须透传复习卡片字段（星系档案 → 三维场景包的唯一通道）
    var scenePack = KS.Store.toScenePack({
      galaxyId: 'gx-review-scene',
      galaxyName: '复习字段透传自检',
      knowledgeList: [{
        id: 'kn-review-scene', name: '透传节点', content: '概述', keyPoints: ['要点'],
        formula: '', formulas: [{ latex: 'a^2+b^2=c^2', note: '勾股定理' }],
        derivation: ['推导一'], examples: [{ question: '题干', answer: '答案', steps: ['步骤一'] }],
        pitfalls: ['易错一'], examTips: ['考点一'], difficultyLabel: '基础',
        weight: 50, relationIds: [], status: 'not_master', groupTag: '测试'
      }]
    });
    var sceneNode = scenePack && scenePack.nodes ? scenePack.nodes[0] : null;
    assert(!!sceneNode, '场景适配器返回空节点');
    assert(sceneNode.formulas.length === 1 && sceneNode.formulas[0].note === '勾股定理',
      '场景包丢失 formulas');
    assert(sceneNode.derivation.length === 1 && sceneNode.examples[0].steps.length === 1,
      '场景包丢失推导 / 例题');
    assert(sceneNode.pitfalls.length === 1 && sceneNode.examTips.length === 1,
      '场景包丢失易错点 / 考点提示');
    assert(sceneNode.difficultyLabel === '基础', '场景包丢失难度文字标签');
  });

  test('场景底座：对象齐全且相机距离在安全区间', function () {
    assert(!!KS.Scene.getScene(), '场景对象缺失');
    assert(!!KS.Scene.getCamera(), '相机对象缺失');
    assert(!!KS.Scene.getRenderer(), '渲染器缺失');

    var distance = KS.Scene.getCameraDistance();
    assert(Number.isFinite(distance) && distance > 0, '相机距离非法：' + distance);
    assert(distance >= CONFIG.LIMITS.MIN_CAMERA_DISTANCE - 0.5, '相机距离小于下限：' + distance);
    assert(distance <= CONFIG.LIMITS.MAX_CAMERA_DISTANCE + 0.5, '相机距离超出上限：' + distance);
  });

  test('性能模式：开关生效、按钮同步且可恢复', function () {
    var button = document.getElementById('btn-perf');
    assert(!!button, '未找到性能模式按钮');

    var before = KS.Scene.isPerformanceMode();
    button.click();

    assert(KS.Scene.isPerformanceMode() === !before, '性能模式状态未切换');
    assert(button.getAttribute('aria-pressed') === String(!before), '性能模式按钮状态未同步');

    button.click();
    assert(KS.Scene.isPerformanceMode() === before, '性能模式未恢复到初始状态');
  });

  test('加载示例包：节点、标签与场景对象数量一致', function () {
    var ok = KS.Loader.load(CONFIG.PACK_ID);
    assert(ok === true, '预置包加载失败');

    var pack = KS.Packs.get(CONFIG.PACK_ID);
    var entries = KS.Loader.getEntries();
    assert(entries.length === pack.nodes.length, '渲染节点数与数据节点数不一致');

    var ids = Object.create(null);
    for (var i = 0; i < entries.length; i++) {
      assert(!ids[entries[i].data.id], '存在重复节点：' + entries[i].data.id);
      ids[entries[i].data.id] = true;
    }

    var labels = document.querySelectorAll('#label-layer .node-label');
    assert(labels.length === pack.nodes.length, '标签数量异常：' + labels.length);

    var summary = KS.Loader.getSummary();
    assert(summary && summary.nodeCount === pack.nodes.length, '摘要节点数不一致');
    assert(summary.linkCount === pack.links.length, '摘要关系数不一致');
  });

  test('重复加载：对象被回收且不产生残留', function () {
    var before = KS.Loader.getEntries().length;
    assert(before > 0, '前置条件失败：当前没有节点');

    var ok = KS.Loader.load(CONFIG.PACK_ID);
    assert(ok === true, '第二次加载失败');

    var after = KS.Loader.getEntries().length;
    assert(after === before, '重载后节点数异常：' + before + ' -> ' + after);

    var labels = document.querySelectorAll('#label-layer .node-label').length;
    assert(labels === after, '重载后标签残留：' + labels);

    // 每个节点：球体 + 光晕 + 大气层（master 额外 1 个光环），
    // 外加一条关系线与一层流光粒子；上界按 4 个/节点 + 2 层链路对象 + 余量 2 计算。
    var expectedMax = after * 4 + 4;
    var children = KS.Loader.getGroupChildCount();
    assert(children <= expectedMax, '场景对象超出预期：' + children + ' > ' + expectedMax);
  });

  test('射线拾取：命中最近星球', function () {
    var entries = KS.Loader.getEntries();
    assert(entries.length > 0, '无节点可供拾取');

    var camera = KS.Scene.getCamera();
    var vector = new THREE.Vector3();
    var target = null;
    var minDistance = Infinity;
    for (var i = 0; i < entries.length; i++) {
      entries[i].mesh.getWorldPosition(vector);
      var d = camera.position.distanceTo(vector);
      if (d < minDistance) {
        minDistance = d;
        target = entries[i];
      }
    }
    assert(!!target, '未找到候选节点');

    var projected = KS.Scene.project(target.mesh.position);
    assert(projected.visible === true, '目标节点不在视口内');

    var rect = KS.Scene.getCanvasRect();
    var hit = KS.Picking.pickAt(rect.left + projected.x, rect.top + projected.y);
    assert(!!hit, '射线未命中任何节点');
    assert(hit.data.id === target.data.id, '命中节点不匹配：' + hit.data.id + ' / ' + target.data.id);
  });

  test('射线拾取：空白区域不误点', function () {
    var rect = KS.Scene.getCanvasRect();
    assert(rect.width > 10 && rect.height > 10, '画布尺寸异常');
    var hit = KS.Picking.pickAt(rect.left + 3, rect.top + 3);
    assert(!hit, '画布空白角落被误判为星球');
  });

  test('弹窗单例：连续打开不堆叠，关闭后彻底移除', function () {
    var entries = KS.Loader.getEntries();
    assert(entries.length >= 2, '节点数量不足以测试弹窗');

    KS.UI.openDetail(entries[0].data, { related: [], packName: '示例包' });
    var first = document.querySelectorAll('[data-modal-shell]').length;

    KS.UI.openDetail(entries[1].data, { related: [], packName: '示例包' });
    var second = document.querySelectorAll('[data-modal-shell]').length;

    assert(first === 1, '首次打开弹窗数量异常：' + first);
    assert(second === 1, '弹窗发生堆叠：' + second);

    // ---------- 阶段2：复习卡片分区（折叠 / 条数 / 空字段不渲染） ----------
    var reviewNode = {
      id: 'kn-detail-review',
      name: '复习卡片详情自检',
      category: '测试',
      difficulty: 3,
      status: 'not_master',
      summary: '概述文本。',
      keyPoints: ['要点一', '要点二'],
      formulas: [
        { latex: 'a^2 + b^2 = c^2', note: '勾股定理' },
        { latex: '\\int_0^1 x\\,dx = \\frac{1}{2}', note: '定积分示例' }
      ],
      derivation: ['由面积关系推导'],
      examples: [{ question: '求 1+1', answer: '2', steps: ['步骤一', '步骤二'] }],
      pitfalls: ['易错点一'],
      examTips: ['考点一'],
      difficultyLabel: '基础'
    };
    KS.UI.openDetail(reviewNode, { related: ['关联节点A'], packName: '阶段2自检' });
    var shell = document.querySelector('[data-modal-shell]');
    assert(!!shell, '复习卡片详情未打开');

    var sections = shell.querySelectorAll('details.detail-section');
    assert(sections.length === 7, '复习卡片分区数量应为 7，实际 ' + sections.length);

    var titles = [];
    for (var s = 0; s < sections.length; s++) {
      titles.push(sections[s].querySelector('summary').textContent);
    }
    assert(titles[0] === '概述', '第 1 分区应为概述：' + titles[0]);
    assert(titles[1] === '核心公式 · 2', '核心公式条数标题错误：' + titles[1]);
    assert(titles[2] === '推导要点 · 1', '推导要点条数标题错误：' + titles[2]);
    assert(titles[3] === '典型例题 · 1', '典型例题条数标题错误：' + titles[3]);
    assert(titles[4] === '易错点 · 1', '易错点条数标题错误：' + titles[4]);
    assert(titles[5] === '考点提示 · 1', '考点提示条数标题错误：' + titles[5]);
    assert(titles[6] === '关联节点 · 1', '关联节点条数标题错误：' + titles[6]);

    assert(sections[0].open === true && sections[1].open === true,
      '概述 / 核心公式应默认展开');
    assert(sections[2].open === false && sections[3].open === false &&
      sections[4].open === false && sections[5].open === false,
      '推导要点 / 典型例题 / 易错点 / 考点提示应默认折叠');

    assert(shell.querySelectorAll('.formula-box').length === 2, '公式条数渲染错误');
    assert(shell.textContent.indexOf('勾股定理') >= 0, '公式 note 未渲染');
    assert(shell.textContent.indexOf('步骤一') >= 0, '例题分步过程未渲染');
    assert(shell.textContent.indexOf('难度标签 基础') >= 0, '难度文字标签未渲染');

    // 新字段全部缺失：只渲染概述分区，不出现空标题
    KS.UI.openDetail({ name: '仅有概述节点', summary: '只有概述文本。' }, { related: [] });
    var minimalShell = document.querySelector('[data-modal-shell]');
    assert(!!minimalShell, '仅有概述的详情未打开');
    var minimalSections = minimalShell.querySelectorAll('details.detail-section');
    assert(minimalSections.length === 1, '空字段分区不应渲染，实际 ' + minimalSections.length);
    assert(minimalSections[0].querySelector('summary').textContent === '概述',
      '空字段节点概述标题异常');

    KS.UI.closeModal();
    var closed = document.querySelectorAll('[data-modal-shell]').length;
    assert(closed === 0, '弹窗未彻底关闭，剩余 ' + closed);
  });

  test('指针事件：点击星球可打开详情弹窗', async function () {
    var entries = KS.Loader.getEntries();
    assert(entries.length > 0, '无节点可点击');

    var camera = KS.Scene.getCamera();
    var vector = new THREE.Vector3();
    var target = null;
    var minDistance = Infinity;
    for (var i = 0; i < entries.length; i++) {
      entries[i].mesh.getWorldPosition(vector);
      var d = camera.position.distanceTo(vector);
      if (d < minDistance) {
        minDistance = d;
        target = entries[i];
      }
    }
    assert(!!target, '未找到候选节点');

    var projected = KS.Scene.project(target.mesh.position);
    assert(projected.visible === true, '目标节点不在视口内');

    var rect = KS.Scene.getCanvasRect();
    var clientX = rect.left + projected.x;
    var clientY = rect.top + projected.y;
    var canvas = KS.Scene.getRenderer().domElement;

    canvas.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      clientX: clientX,
      clientY: clientY,
      button: 0,
      pointerId: 1,
      isPrimary: true
    }));
    canvas.dispatchEvent(new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      clientX: clientX,
      clientY: clientY,
      button: 0,
      pointerId: 1,
      isPrimary: true
    }));

    await U.sleep(60);

    var shells = document.querySelectorAll('[data-modal-shell]');
    assert(shells.length === 1, '点击后弹窗数量异常：' + shells.length);
    assert(shells[0].textContent.indexOf(target.data.name) >= 0, '详情弹窗未展示目标节点信息');
    assert(!!shells[0].querySelector('.formula-box'), '详情弹窗缺少公式展示区');

    // 阶段2：老包（仅 keyPoints + formula）必须优雅降级——只渲染已有分区
    var oldTitles = [];
    var oldSections = shells[0].querySelectorAll('details.detail-section');
    for (var os = 0; os < oldSections.length; os++) {
      oldTitles.push(oldSections[os].querySelector('summary').textContent);
    }
    assert(oldTitles[0] === '概述', '老包详情首个分区应为概述：' + oldTitles[0]);
    assert(oldTitles.indexOf('核心公式 · 1') >= 0, '老包详情未渲染核心公式分区');
    assert(oldTitles.indexOf('推导要点 · 1') < 0 && oldTitles.indexOf('典型例题 · 1') < 0 &&
      oldTitles.indexOf('易错点 · 1') < 0 && oldTitles.indexOf('考点提示 · 1') < 0,
      '老包不应渲染缺失字段的分区：' + oldTitles.join(' | '));

    KS.UI.closeModal();
    assert(document.querySelectorAll('[data-modal-shell]').length === 0, '详情弹窗未关闭');
  });

  test('重置视角：相机回到默认视距', function () {
    var camera = KS.Scene.getCamera();
    assert(!!camera, '相机缺失');

    // 阶段九：默认视距随目标半径动态缩放，断言改为读场景当前默认值（而非写死 46）
    var expected = KS.Scene.getDefaultCameraDistance();
    camera.position.set(88, 30, 92);
    var moved = KS.Scene.getCameraDistance();
    assert(Math.abs(moved - expected) > 5, '前置条件失败：未改变相机位置');

    KS.Scene.resetView();
    var distance = KS.Scene.getCameraDistance();
    assert(Math.abs(distance - expected) < 0.5, '重置后视距异常：' + distance);
    assert(distance >= CONFIG.LIMITS.MIN_CAMERA_DISTANCE && distance <= CONFIG.LIMITS.MAX_CAMERA_DISTANCE, '重置后视距越界');
  });

  test('异常捕获：错误被记录且不阻断执行', function () {
    var before = KS.Errors.count();
    KS.Errors.report('smoke-test', new Error('自检注入异常（可忽略）'), { silent: true });
    var after = KS.Errors.count();
    assert(after === before + 1, '异常计数未递增：' + before + ' -> ' + after);
    assert(KS.Errors.getLog().length > 0, '异常日志为空');
  });

  test('资源回收：清空后无节点、无标签、无场景残留', function () {
    KS.Loader.clear();
    assert(KS.Loader.getEntries().length === 0, '节点列表未清空');
    assert(document.querySelectorAll('#label-layer .node-label').length === 0, '标签 DOM 未清空');
    assert(KS.Loader.getGroupChildCount() === 0, '三维对象残留：' + KS.Loader.getGroupChildCount());

    var reload = KS.Loader.load(CONFIG.PACK_ID);
    assert(reload === true, '清理后重新加载失败');
  });

  test('萃取：候选只进预览缓冲区，不写入星系档案', function () {
    var Extract = KS.Extract;
    assert(!!Extract, '萃取模块缺失');

    var galaxy = KS.Store.getActiveGalaxy();
    assert(!!galaxy && Array.isArray(galaxy.knowledgeList), '前置条件失败：当前没有激活星系');
    var beforeJson = JSON.stringify(galaxy);
    var beforeCount = galaxy.knowledgeList.length;

    // 保存现场：预览缓冲区可能在演示中已有内容，结束后需原样恢复
    var previousPreview = Extract.getPreview();

    var notes = [
      '第1章 命题逻辑',
      '1. 命题与联结词',
      '命题是能够判断真假的陈述句。',
      '2. 真值表',
      '真值表列出命题变元的全部取值组合。',
      '第2章 集合与关系',
      '3. 集合运算',
      '集合的交、并、差是最基本的集合运算。',
      '4. 二元关系',
      '二元关系是有序对的集合。',
      '5. 等价关系',
      '等价关系同时满足自反、对称与传递。'
    ].join('\n');

    try {
      var result = Extract.suggest(notes);
      assert(!!result && result.ok === true, '萃取接口返回失败：' + (result && result.reason));
      assert(Array.isArray(result.candidates) && result.candidates.length > 0, '萃取未生成任何候选');

      // 与界面生成流程一致：候选只写入独立预览缓冲区
      Extract.setPreview({ candidates: result.candidates, relations: result.relations, createdAt: Date.now() });

      var preview = Extract.getPreview();
      assert(!!preview && Array.isArray(preview.candidates), '预览缓冲区结构异常');
      assert(preview.candidates.length > 0, '预览缓冲区候选数量应为正数，实际 ' + preview.candidates.length);
      assert(Extract.hasPreview() === true, '预览缓冲区未被标记为有内容');

      var after = KS.Store.getActiveGalaxy();
      assert(!!after && Array.isArray(after.knowledgeList), '萃取后激活星系丢失');
      assert(after.knowledgeList.length === beforeCount,
        '候选被误写入星系：' + beforeCount + ' -> ' + after.knowledgeList.length);
      assert(JSON.stringify(after) === beforeJson, '星系档案在预览阶段被修改');
    } finally {
      // 恢复现场：清空本次预览；若此前已有预览则还原
      if (previousPreview) Extract.setPreview(previousPreview);
      else Extract.clearPreview();
    }

    if (previousPreview) {
      assert(!!Extract.getPreview() && Extract.getPreview().candidates.length === previousPreview.candidates.length,
        '预览缓冲区现场未恢复');
    } else {
      assert(Extract.getPreview() === null && Extract.hasPreview() === false, '预览缓冲区未清空');
    }
  });

  test('闯关：题库对齐、逐题计分与完整报告', function () {
    var discrete = KS.Quiz && KS.Quiz.get ? KS.Quiz.get('discrete-math-smoke-quiz') : null;
    var math = KS.Quiz && KS.Quiz.get ? KS.Quiz.get('math-limits-derivative-quiz') : null;
    assert(!!discrete && discrete.questions.length === 15, '离散示例题库应保留 15 题');
    assert(!!math, '演示包配套题库缺失');
    assert(math.packId === 'math-limits-derivative', '演示包配套题库 packId 未对齐');
    assert(math.questions.length > 0, '演示包题库不能为空');

    var pack = KS.Packs.get('math-limits-derivative');
    assert(!!pack && Array.isArray(pack.nodes), '演示包缺失');
    assert(math.questions.length >= pack.nodes.length * 1.1,
      '题库密度不足：' + math.questions.length + ' 题 < 节点数 ' + pack.nodes.length + ' × 1.1');
    var nameById = Object.create(null);
    for (var n = 0; n < pack.nodes.length; n++) nameById[pack.nodes[n].id] = pack.nodes[n].name;

    var dist = [0, 0, 0, 0];
    var chapterCount = {};
    var seenText = Object.create(null);
    for (var i = 0; i < math.questions.length; i++) {
      var q = math.questions[i];
      assert(typeof q.id === 'string' && q.id, '第 ' + (i + 1) + ' 题缺少 id');
      assert(Object.prototype.hasOwnProperty.call(nameById, q.nodeId),
        '第 ' + (i + 1) + ' 题 nodeId 不存在于演示包：' + q.nodeId);
      assert(nameById[q.nodeId] === q.tag, '第 ' + (i + 1) + ' 题 tag 与演示包知识点不对齐：' + q.nodeId);
      assert(typeof q.level === 'number' && q.level >= 1 && q.level <= 3, '第 ' + (i + 1) + ' 题 level 非法');
      assert(typeof q.text === 'string' && q.text, '第 ' + (i + 1) + ' 题缺少题干');
      assert(Array.isArray(q.options) && q.options.length === 4, '第 ' + (i + 1) + ' 题选项数量不是 4');
      assert(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4,
        '第 ' + (i + 1) + ' 题 answer 不是合法索引：' + q.answer);
      assert(typeof q.why === 'string' && q.why.length > 0, '第 ' + (i + 1) + ' 题缺少 why');
      assert(typeof q.trap === 'string' && q.trap.length > 0, '第 ' + (i + 1) + ' 题缺少 trap');
      assert(Array.isArray(q.explain) && q.explain.length === 4, '第 ' + (i + 1) + ' 题 explain 长度不是 4');
      for (var e = 0; e < 4; e++) {
        assert(typeof q.explain[e] === 'string' && q.explain[e].length > 0,
          '第 ' + (i + 1) + ' 题 explain 第 ' + (e + 1) + ' 项为空');
        assert(q.options[e].indexOf('以上都') < 0, '第 ' + (i + 1) + ' 题出现无效选项');
      }
      var normText = q.text.replace(/\s+/g, '');
      assert(!seenText[normText], '第 ' + (i + 1) + ' 题题干重复：' + q.text);
      seenText[normText] = true;
      dist[q.answer] += 1;
      chapterCount[q.category] = (chapterCount[q.category] || 0) + 1;
    }
    // answer 分布：四个索引都出现，且各占比与 25% 偏差 ≤ 8 个百分点
    for (var di = 0; di < 4; di++) {
      assert(dist[di] >= 1, '正确答案索引 ' + di + ' 从未出现');
      var pct = dist[di] / math.questions.length * 100;
      assert(Math.abs(pct - 25) <= 8, '索引 ' + di + ' 占比偏差过大：' + pct.toFixed(1) + '%');
    }
    // 覆盖率断言 1：每个章节（题目 category）至少 1 题，不允许某章 0 题
    var chapters = [];
    for (var ck in chapterCount) {
      if (Object.prototype.hasOwnProperty.call(chapterCount, ck)) chapters.push(chapterCount[ck]);
    }
    assert(chapters.length > 0, '题库未划分章节');
    var minCh = Math.min.apply(null, chapters);
    assert(minCh >= 1, '存在 0 题的章节');

    // 覆盖率断言 2：有题节点占比 ≥ 80%（节点覆盖率够随机抽题）
    var coveredNode = Object.create(null);
    for (var ci = 0; ci < math.questions.length; ci++) coveredNode[math.questions[ci].nodeId] = true;
    var coveredCount = 0;
    for (var nn in coveredNode) {
      if (Object.prototype.hasOwnProperty.call(coveredNode, nn)) coveredCount += 1;
    }
    assert(coveredCount / pack.nodes.length >= 0.8,
      '有题节点占比不足 80%：' + coveredCount + ' / ' + pack.nodes.length);

    // 覆盖率断言 2（额外）：按节点分类（category）的类内覆盖——
    // 题数 ≥ 4 的节点分类，其类内每个节点至少 1 题。
    // 说明：用节点自身 category（11 类）而非题目 category（5 章）作覆盖粒度，
    // 因为数据里没有「章 → 节点」映射，硬造映射表违背「从数据派生」原则。
    var nodeCategory = Object.create(null);
    var catTotal = Object.create(null);
    for (var pn = 0; pn < pack.nodes.length; pn++) {
      var pnCat = pack.nodes[pn].category || '未分类';
      nodeCategory[pack.nodes[pn].id] = pnCat;
      catTotal[pnCat] = (catTotal[pnCat] || 0) + 1;
    }
    var catQuestions = Object.create(null);
    var catCovered = Object.create(null);
    for (var cj = 0; cj < math.questions.length; cj++) {
      var qCat = nodeCategory[math.questions[cj].nodeId];
      if (!qCat) continue;
      catQuestions[qCat] = (catQuestions[qCat] || 0) + 1;
      if (!catCovered[qCat]) catCovered[qCat] = Object.create(null);
      catCovered[qCat][math.questions[cj].nodeId] = true;
    }
    for (var catName in catQuestions) {
      if (!Object.prototype.hasOwnProperty.call(catQuestions, catName)) continue;
      if (catQuestions[catName] < 4) continue;
      var catCoveredCount = 0;
      for (var ccid in catCovered[catName]) {
        if (Object.prototype.hasOwnProperty.call(catCovered[catName], ccid)) catCoveredCount += 1;
      }
      assert(catCoveredCount === catTotal[catName],
        '题数 ≥ 4 的节点分类「' + catName + '」未覆盖全部节点：' + catCoveredCount + ' / ' + catTotal[catName]);
    }

    // 让当前场景切到演示包，验证按包 id 选择题库的映射链路
    var loaded = KS.Loader.load('math-limits-derivative');
    assert(loaded === true, '演示包加载失败');
    var archiveBefore = JSON.stringify(KS.Store.getActiveGalaxy());

    function fireClick(el) {
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }
    function scoreText() {
      var el = document.getElementById('quiz-score');
      return el ? el.textContent : '';
    }
    function currentCard(shell) {
      return shell.querySelector('.quiz-question-card');
    }
    // 选项已按题目 id 洗牌，DOM 顺序 ≠ 原始下标：统一按 dataset.originalIndex 定位
    function findOption(cardEl, originalIndex) {
      var opts = cardEl.querySelectorAll('.quiz-option');
      for (var k = 0; k < opts.length; k++) {
        if (opts[k].dataset.originalIndex === String(originalIndex)) return opts[k];
      }
      return null;
    }
    function optionTexts(cardEl) {
      var opts = cardEl.querySelectorAll('.quiz-option');
      var texts = [];
      for (var k = 0; k < opts.length; k++) texts.push(opts[k].textContent);
      return texts.join('｜');
    }

    // 第1阶段：闯关接入抽题引擎后每轮只出一部分题；先保存作答记录现场，测试后还原
    var savedQuizStats = KS.Storage.getQuizStats();
    var firstRoundIds = [];
    var firstRoundTexts = [];

    try {
      // ---------- 第一轮：全部答对，逐关验证计分、详解与报告 ----------
      KS.UI.openQuiz();
      // 第1阶段：本轮题目集合由抽题引擎产生，从只读快照取数据派生题量（断言口径不变，仅数据来源改为本轮实际题目）
      var roundSnap = KS.UI.getQuizRoundSnapshot();
      assert(!!roundSnap && Array.isArray(roundSnap.questions) && roundSnap.questions.length > 0,
        '抽题引擎未返回本轮题目');
      var roundQuestions = roundSnap.questions;
      var total = roundQuestions.length;
      var shell = document.querySelector('[data-modal-shell]');
      assert(!!shell, '自测弹窗未打开');
      assert(shell.querySelectorAll('.quiz-question-card').length === 1, '应一次只显示一道题');
      assert(shell.textContent.indexOf('第 1 / ' + total + ' 关') >= 0, '缺少关卡进度信息');
      assert(scoreText() === '0 / ' + total, '初始得分异常：' + scoreText());
      assert(shell.querySelectorAll('.quiz-feedback-verdict').length === 0, '未作答前不应出现判分结论');
      assert(shell.querySelectorAll('.quiz-report').length === 0, '未答完不应出现答题报告');

      for (var a = 0; a < total; a++) {
        var card = currentCard(shell);
        assert(!!card, '第 ' + (a + 1) + ' 关未渲染');
        assert(shell.textContent.indexOf('第 ' + (a + 1) + ' / ' + total + ' 关') >= 0,
          '关卡进度未更新：第 ' + (a + 1) + ' 关');
        var buttons = card.querySelectorAll('.quiz-option');
        assert(buttons.length === roundQuestions[a].options.length,
          '第 ' + (a + 1) + ' 关选项数量异常');
        var correctBtn = findOption(card, roundQuestions[a].answer);
        assert(!!correctBtn, '第 ' + (a + 1) + ' 关未定位到正确选项');
        assert(correctBtn.textContent === roundQuestions[a].options[roundQuestions[a].answer],
          '第 ' + (a + 1) + ' 关选项文本与原始下标错位');
        firstRoundIds.push(roundQuestions[a].id);
        firstRoundTexts.push(optionTexts(card));
        fireClick(correctBtn);
        assert(scoreText() === (a + 1) + ' / ' + total, '答对后计分错误：' + scoreText());

        for (var d = 0; d < buttons.length; d++) {
          assert(buttons[d].disabled === true, '作答后选项未锁定：第 ' + (a + 1) + ' 关');
        }
        // 四块详解对错都必须完整出现
        assert(shell.querySelectorAll('.quiz-feedback-verdict').length === 1, '缺少结论行');
        assert(shell.querySelectorAll('.quiz-why').length === 1, '缺少「为什么对」');
        assert(shell.querySelectorAll('.quiz-explain .quiz-explain-item').length === 4, '逐项解析不是 4 条');
        assert(shell.querySelectorAll('.quiz-trap').length === 1, '缺少「常见误区」');
        assert(shell.querySelectorAll('.quiz-related-chip').length === 1, '缺少关联知识点 chip');

        // 同一题重复点击不得二次计分
        var wrongIndex = (roundQuestions[a].answer + 1) % 4;
        var wrongBtn = findOption(card, wrongIndex);
        if (wrongBtn) fireClick(wrongBtn);
        assert(scoreText() === (a + 1) + ' / ' + total, '重复点击同题导致重复计分');

        var nextBtn = shell.querySelector('.quiz-next');
        assert(!!nextBtn && nextBtn.disabled === false, '详解出现后下一关仍不可点击');
        if (a < total - 1) {
          assert(nextBtn.textContent === '下一关', '非最后一关按钮文案错误：' + nextBtn.textContent);
          fireClick(nextBtn);
        } else {
          assert(nextBtn.textContent === '提交答卷', '最后一关按钮文案错误：' + nextBtn.textContent);
          fireClick(nextBtn); // 已自动进入报告，重复提交不得叠加
        }
      }

      assert(scoreText() === total + ' / ' + total, '全部答对后总分错误：' + scoreText());
      assert(shell.querySelectorAll('.quiz-report').length === 1, '全部答完后未自动出现答题报告');
      var titles = shell.querySelectorAll('.quiz-report .quiz-report-title');
      var expectedTitles = ['成绩总览', '章节掌握度', '考点掌握度', '错题清单', '复习建议'];
      assert(titles.length === expectedTitles.length, '报告分区数量应为 5，实际 ' + titles.length);
      for (var t = 0; t < expectedTitles.length; t++) {
        assert(titles[t].textContent === expectedTitles[t], '报告分区顺序错误：' + titles[t].textContent);
      }
      assert(shell.querySelector('.quiz-report-footer') &&
        shell.querySelector('.quiz-report-footer').textContent.indexOf('不写入存档') >= 0,
        '报告底部缺少不落库声明');
      assert(shell.textContent.indexOf('星级 ★★★') >= 0, '全对时星级应为三星');
      assert(shell.textContent.indexOf('通关判定：通过') >= 0, '全对时应显示通关');

      KS.UI.closeModal();
      assert(document.querySelectorAll('[data-modal-shell]').length === 0, '自测弹窗未关闭');

      // ---------- 第二轮：全部答错，验证薄弱分析、错题清单与报告 ----------
      KS.UI.openQuiz();
      shell = document.querySelector('[data-modal-shell]');
      assert(!!shell, '第二轮自测弹窗未打开');
      assert(scoreText() === '0 / ' + total, '重新作答未重置得分：' + scoreText());

      // 第1阶段：两轮集合由抽题引擎独立抽样；选项复现断言改为按题目 id 对齐两轮（同一题无论出现在哪一关，顺序必须一致）
      var roundSnap2 = KS.UI.getQuizRoundSnapshot();
      assert(!!roundSnap2 && Array.isArray(roundSnap2.questions) && roundSnap2.questions.length > 0,
        '第二轮抽题引擎未返回题目');
      var roundQuestions2 = roundSnap2.questions;
      var overlapCount = 0;

      for (var b = 0; b < total; b++) {
        var card2 = currentCard(shell);
        var qb = roundQuestions2[b];
        var firstIdx = firstRoundIds.indexOf(qb.id);
        if (firstIdx >= 0) {
          overlapCount += 1;
          assert(optionTexts(card2) === firstRoundTexts[firstIdx],
            '第 ' + (b + 1) + ' 关两次渲染选项顺序不一致（洗牌不可复现）');
        }
        var wrong = (qb.answer + 1) % 4;
        var wrongBtn2 = findOption(card2, wrong);
        var rightBtn2 = findOption(card2, qb.answer);
        assert(!!wrongBtn2 && !!rightBtn2, '第二轮未定位到第 ' + (b + 1) + ' 关选项');
        fireClick(wrongBtn2);
        assert(scoreText() === '0 / ' + total, '答错后不应计分：' + scoreText());
        assert(wrongBtn2.classList.contains('is-wrong'), '答错后错误选项未高亮');
        assert(rightBtn2.classList.contains('is-correct'), '答错后正确选项未高亮');
        var nextBtn2 = shell.querySelector('.quiz-next');
        assert(!!nextBtn2 && nextBtn2.disabled === false, '答错后下一关仍不可点击');
        fireClick(nextBtn2);
      }

      assert(shell.querySelectorAll('.quiz-report').length === 1, '全部答错后未生成报告');
      assert(shell.textContent.indexOf('星级 ★☆☆') >= 0, '全错时星级应为一星');
      assert(shell.textContent.indexOf('未通关，可重打本关') >= 0, '全错时应显示未通关');
      assert(shell.querySelectorAll('.quiz-wrong-item').length === total,
        '错题清单应列出全部错题，实际 ' + shell.querySelectorAll('.quiz-wrong-item').length);
      assert(shell.querySelectorAll('.quiz-tag-jump').length > 0, '薄弱考点缺少「去看看」入口');

      // 薄弱项跳转：保持弹窗单例并打开对应知识点详情
      var jumpBtn = shell.querySelector('.quiz-tag-jump');
      assert(!!jumpBtn, '未找到薄弱项跳转按钮');
      fireClick(jumpBtn);
      var detailShell = document.querySelector('[data-modal-shell]');
      assert(!!detailShell, '薄弱项跳转后未打开详情弹窗');
      assert(document.querySelectorAll('[data-modal-shell]').length === 1, '薄弱项跳转破坏了弹窗单例');
      assert(!!detailShell.querySelector('.detail'), '薄弱项跳转未定位到知识点详情');
    } finally {
      try { KS.UI.closeModal(); } catch (err) { /* ignore */ }
      // 第1阶段：闯关作答会写入偏好键 quizStats，测试后还原现场，不污染真实存档
      try { KS.Storage.setQuizStats(savedQuizStats); } catch (err) { /* ignore */ }
    }

    assert(document.querySelectorAll('[data-modal-shell]').length === 0, '自测弹窗未彻底关闭');
    assert(JSON.stringify(KS.Store.getActiveGalaxy()) === archiveBefore, '自测作答改动了星系存档');
  });

  test('发布模式：调试入口被隐藏且可恢复', function () {
    var btnDebug = document.getElementById('btn-debug');
    var leftBlock = document.querySelector('.panel-debug-entry');
    assert(!!btnDebug, '未找到顶栏调试按钮');
    assert(!!leftBlock, '未找到左栏调试区块');

    var panel = document.getElementById('debug-panel');
    var panelWasOpen = !!panel && !panel.classList.contains('hidden');
    var archiveBefore = JSON.stringify(KS.Store.getActiveGalaxy());

    try {
      // 调试入口默认隐藏：先启用（模拟 ?debug=1），再验证发布模式可隐藏
      KS.UI.setDebugEntry(true);
      var beforeBtn = window.getComputedStyle(btnDebug).display;
      var beforeBlock = window.getComputedStyle(leftBlock).display;
      assert(beforeBtn !== 'none', '启用调试入口后顶栏按钮应显示');
      assert(beforeBlock !== 'none', '启用调试入口后左栏区块应显示');

      // 开启发布模式：顶栏按钮与左栏区块都应被隐藏
      KS.UI.setPublishMode(true);
      assert(document.body.classList.contains('publish-mode'), '发布模式类名未生效');
      assert(window.getComputedStyle(btnDebug).display === 'none', '发布模式下顶栏调试按钮未隐藏');
      assert(window.getComputedStyle(leftBlock).display === 'none', '发布模式下左栏调试区块未隐藏');

      // 关闭发布模式：恢复初始显示状态
      KS.UI.setPublishMode(false);
      assert(!document.body.classList.contains('publish-mode'), '发布模式类名未移除');
      assert(window.getComputedStyle(btnDebug).display === beforeBtn, '顶栏调试按钮未恢复显示');
      assert(window.getComputedStyle(leftBlock).display === beforeBlock, '左栏调试区块未恢复显示');

      assert(JSON.stringify(KS.Store.getActiveGalaxy()) === archiveBefore, '发布模式切换改动了星系存档');
    } finally {
      // 兜底恢复：不残留发布模式 / 调试入口，并还原调试面板开合状态
      try { KS.UI.setPublishMode(false); } catch (err) { /* ignore */ }
      try { KS.UI.setDebugEntry(false); } catch (err) { /* ignore */ }
      try { KS.UI.toggleDebugPanel(panelWasOpen); } catch (err) { /* ignore */ }
    }
  });

  test('容量：60 节点模拟星系不再被拒绝', function () {
    var testKey = 'ks.knowledge-star.smoke.capacity-60';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var nodes = [];
      for (var i = 0; i < 60; i++) {
        nodes.push({
          id: 'kn-cap-' + i,
          name: '容量测试节点 ' + (i + 1),
          content: '用于验证三段式容量上限的模拟知识点。',
          weight: 50,
          relationIds: [],
          status: 'not_master',
          groupTag: '容量测试'
        });
      }
      var packText = JSON.stringify({
        type: 'knowledge-galaxy-pack',
        galaxy: {
          galaxyId: 'gx-cap-60',
          galaxyName: '容量测试星系',
          knowledgeList: nodes,
          createTime: Date.now(),
          updateTime: Date.now()
        }
      });
      var imported = KS.Store.importGalaxy(packText);
      assert(imported.ok === true, '60 节点星系被错误拒绝：' + imported.reason);
      var g = KS.Store.getGalaxy(imported.galaxyId);
      assert(!!g && g.knowledgeList.length === 60, '60 节点未完整写入，实际 ' + (g && g.knowledgeList.length));
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      KS.Store.restoreKey(prevKey);
    }
  });

  test('布局确定性：连续两次布局坐标一致', function () {
    var pack = KS.Packs.get('math-limits-derivative');
    assert(!!pack && Array.isArray(pack.nodes) && pack.nodes.length > 0, '演示包缺失');

    var a = KS.Loader.computeLayout(pack.nodes, pack.links);
    var b = KS.Loader.computeLayout(pack.nodes, pack.links);
    var ids = Object.keys(a);
    assert(ids.length === pack.nodes.length, '布局节点数不一致：' + ids.length + ' / ' + pack.nodes.length);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      var va = a[id];
      var vb = b[id];
      assert(!!va && !!vb, '节点位置缺失：' + id);
      assert(Math.abs(va.x - vb.x) < 1e-9 && Math.abs(va.y - vb.y) < 1e-9 && Math.abs(va.z - vb.z) < 1e-9,
        '同一节点两次布局坐标不一致：' + id);
    }
  });

  test('布局质量：最小距离达标比例 ≥ 95%', function () {
    var pack = KS.Packs.get('math-limits-derivative');
    assert(!!pack && Array.isArray(pack.nodes) && pack.nodes.length > 0, '演示包缺失');

    var positions = KS.Loader.computeLayout(pack.nodes, pack.links);
    var minSep = KS.Loader.computeLayoutParams(pack.nodes.length).minSep;
    var stats = KS.Loader.measureMinDistance(positions, minSep);
    assert(stats.total > 0, '无有效点对可供校验');
    var reachRate = (1 - stats.ratio) * 100;
    assert(stats.ratio <= 0.05, '最小距离达标比例不足 95%：达标率 ' + reachRate.toFixed(2) + '%');
  });

  test('布局质量：依赖密集图（三簇全连 22 节点 / 73 条依赖）达标率 ≥ 95%', function () {
    var nodes = [];
    for (var i = 0; i < 22; i++) nodes.push({ id: 'n' + i, name: 'n' + i, category: 'c' + (i % 6) });
    var clusters = [[0, 1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12, 13], [14, 15, 16, 17, 18, 19, 20, 21]];
    var links = [];
    for (var c = 0; c < clusters.length; c++) {
      var cl = clusters[c];
      for (var a = 0; a < cl.length; a++) {
        for (var b = a + 1; b < cl.length; b++) links.push({ source: 'n' + cl[a], target: 'n' + cl[b] });
      }
    }
    links.push({ source: 'n0', target: 'n10' }, { source: 'n10', target: 'n18' }, { source: 'n0', target: 'n18' });

    var positions = KS.Loader.computeLayout(nodes, links);
    var minSep = KS.Loader.computeLayoutParams(nodes.length).minSep;
    var stats = KS.Loader.measureMinDistance(positions, minSep);
    var rate = (1 - stats.ratio) * 100;
    assert(stats.ratio <= 0.05, '依赖密集图布局达标率不足 95%：' + rate.toFixed(2) + '%');

    // 同输入两次布局必须完全一致（确定性不能被补算破坏）
    var again = KS.Loader.computeLayout(nodes, links);
    for (var k = 0; k < nodes.length; k++) {
      var p1 = positions[nodes[k].id], p2 = again[nodes[k].id];
      assert(Math.abs(p1.x - p2.x) < 1e-9 && Math.abs(p1.y - p2.y) < 1e-9 && Math.abs(p1.z - p2.z) < 1e-9,
        '补算后布局不再确定：' + nodes[k].id);
    }
  });

  /* ------------------------- 第1阶段新增：抽题引擎 / 作答记录 / 掌握建议 ------------------------- */

  test('抽题引擎：分层轮转、无重复、覆盖度与随机性达标', function () {
    var QZ = CONFIG.QUIZ;
    var math = KS.Quiz.get('math-limits-derivative-quiz');
    assert(!!math && Array.isArray(math.questions) && math.questions.length > 0, '演示包配套题库缺失');
    var pool = math.questions.slice();

    // 池内真实节点数从数据派生，不写死题量 / 题号
    var nodeKeys = Object.create(null);
    for (var i = 0; i < pool.length; i++) nodeKeys[pool[i].nodeId || pool[i].tag] = true;
    var poolNodes = Object.keys(nodeKeys).length;
    assert(poolNodes > QZ.ROUND_SIZE, '题库节点数不足以验证轮转（需 > ROUND_SIZE）');

    // 1) 池充足时：题量 = ROUND_SIZE，未标注题库不足
    var r1 = KS.Store.selectQuizRound(pool, { seed: 12345 });
    assert(r1.picked.length === QZ.ROUND_SIZE, '一轮题量应等于 ROUND_SIZE，实际 ' + r1.picked.length);
    assert(r1.insufficient === false, '题库充足时不应标注题库不足');

    // 2) 同一轮内无重复题目
    var seenIds = Object.create(null);
    for (var p = 0; p < r1.picked.length; p++) {
      var qid = r1.picked[p].id;
      assert(!seenIds[qid], '同一轮出现重复题目：' + qid);
      seenIds[qid] = true;
    }

    // 3) 单节点在一轮内最多 PER_NODE_MAX 题
    var perNode = Object.create(null);
    for (var pn = 0; pn < r1.picked.length; pn++) {
      var nk = r1.picked[pn].nodeId || r1.picked[pn].tag;
      perNode[nk] = (perNode[nk] || 0) + 1;
      assert(perNode[nk] <= QZ.PER_NODE_MAX, '单节点超限：' + nk + ' 抽中 ' + perNode[nk] + ' 题');
    }

    // 4) 覆盖节点数 ≥ min(题量, 可用节点数) × COVERAGE_RATIO
    assert(r1.nodeCount >= Math.ceil(Math.min(QZ.ROUND_SIZE, poolNodes) * QZ.COVERAGE_RATIO),
      '覆盖节点数不足：' + r1.nodeCount + ' < 要求下限 ' +
      Math.ceil(Math.min(QZ.ROUND_SIZE, poolNodes) * QZ.COVERAGE_RATIO));

    // 5) 不同 seed 抽出的集合差异 ≥ SEED_DIFF_RATIO（随机性由程序断言证明，同 seed 则完全可复现）
    var r1b = KS.Store.selectQuizRound(pool, { seed: 12345 });
    assert(r1b.picked.length === r1.picked.length, '同 seed 两次抽题数量不一致');
    var sameAll = true;
    for (var s = 0; s < r1.picked.length; s++) {
      if (r1b.picked[s].id !== r1.picked[s].id) { sameAll = false; break; }
    }
    assert(sameAll, '同 seed 抽题结果不可复现');
    var r2 = KS.Store.selectQuizRound(pool, { seed: 67890 });
    var ids1 = Object.create(null);
    for (var s1 = 0; s1 < r1.picked.length; s1++) ids1[r1.picked[s1].id] = true;
    var ids2 = Object.create(null);
    var diffCount = 0;
    for (var s2 = 0; s2 < r2.picked.length; s2++) {
      ids2[r2.picked[s2].id] = true;
      if (!ids1[r2.picked[s2].id]) diffCount += 1;
    }
    for (var s3 in ids1) {
      if (Object.prototype.hasOwnProperty.call(ids1, s3) && !ids2[s3]) diffCount += 1;
    }
    var unionSize = Object.keys(ids2).length;
    for (var s4 in ids1) {
      if (Object.prototype.hasOwnProperty.call(ids1, s4) && !ids2[s4]) unionSize += 1;
    }
    var diffRatio = unionSize > 0 ? diffCount / unionSize : 0;
    assert(diffRatio >= QZ.SEED_DIFF_RATIO,
      '不同 seed 抽题差异不足：' + (diffRatio * 100).toFixed(1) + '% < ' + (QZ.SEED_DIFF_RATIO * 100) + '%');

    // 6) 题库不足：按实际数量全出并标注，不报错（不足题量从 ROUND_SIZE 派生）
    var smallPool = pool.slice(0, Math.max(1, QZ.ROUND_SIZE - 1));
    var r3 = KS.Store.selectQuizRound(smallPool, { seed: 1 });
    assert(r3.picked.length === smallPool.length, '题库不足时应按实际数量全出');
    assert(r3.insufficient === true, '题库不足时应标注 insufficient');

    // 7) 分层优先：从未作答的节点优先于「已连对」节点（stats 用假数据注入，不落真实存档）
    var fakeStats = Object.create(null);
    // 从数据尾部取若干节点标成「已连对」，其余节点保持从未作答
    var masteredNodes = Object.create(null);
    var masteredNeeded = Math.max(1, Math.floor(poolNodes / 2));
    var nodeOrder = Object.keys(nodeKeys);
    for (var mo = nodeOrder.length - 1; mo >= 0 && Object.keys(masteredNodes).length < masteredNeeded; mo--) {
      masteredNodes[nodeOrder[mo]] = true;
    }
    for (var wq = 0; wq < pool.length; wq++) {
      if (masteredNodes[pool[wq].nodeId]) {
        fakeStats[pool[wq].id] = { a: QZ.STREAK_MIN_CORRECT, c: QZ.STREAK_MIN_CORRECT, t: 1, lc: true };
      }
    }
    var freshNodes = poolNodes - Object.keys(masteredNodes).length;
    var r4 = KS.Store.selectQuizRound(pool, {
      seed: 42,
      roundSize: Math.min(QZ.ROUND_SIZE, freshNodes), // 题量 ≤ 未练节点数：理论上应全部落在未练节点
      stats: fakeStats
    });
    for (var r4i = 0; r4i < r4.picked.length; r4i++) {
      assert(!masteredNodes[r4.picked[r4i].nodeId],
        '仍有未练节点时不应抽「已连对」节点：' + r4.picked[r4i].nodeId);
    }
  });

  test('作答记录：quizStats 持久化、向前兼容与上限保护', function () {
    var QZ = CONFIG.QUIZ;
    // 现场保存：测试全程用假 qid / 真实题库 qid 操作，结束后整体还原
    var saved = KS.Storage.getQuizStats();

    try {
      // 1) 向前兼容：旧存档没有 quizStats 字段也能正常读，且补上缺省 {}
      var legacy = KS.Storage.validateState({
        schemaVersion: CONFIG.STORAGE.VERSION,
        seenGuide: true,
        perfMode: false,
        updatedAt: 1
      });
      assert(legacy.ok === true, '无 quizStats 字段的旧存档被误判非法');
      assert(legacy.value.quizStats && Object.keys(legacy.value.quizStats).length === 0,
        '旧存档读取后 quizStats 应缺省为空对象');

      // 2) 整体非法时不报错、不清档（其余字段保留），quizStats 回落 {}
      var broken = KS.Storage.validateState({
        schemaVersion: CONFIG.STORAGE.VERSION,
        seenGuide: false,
        perfMode: true,
        updatedAt: 2,
        quizStats: '不是对象'
      });
      assert(broken.ok === true, 'quizStats 非法导致整档被判损坏（应回落空对象）');
      assert(broken.value.seenGuide === false && broken.value.perfMode === true, 'quizStats 非法时误伤了其他字段');
      assert(Object.keys(broken.value.quizStats).length === 0, '非法 quizStats 未回落为空对象');

      // 3) recordQuizAttempt 聚合：a 累计、c 条件累计、t / lc 记录最后一次
      KS.Storage.setQuizStats({});
      KS.Store.recordQuizAttempt('smoke-q-x', true, 100);
      KS.Store.recordQuizAttempt('smoke-q-x', false, 200);
      var after = KS.Storage.getQuizStats();
      assert(after['smoke-q-x'] && after['smoke-q-x'].a === 2, '作答次数未正确累计');
      assert(after['smoke-q-x'].c === 1, '答对次数未正确累计');
      assert(after['smoke-q-x'].t === 200 && after['smoke-q-x'].lc === false, '最后作答时间 / 结果未更新');

      // 4) 节点汇总与建议：真实题库 qid → sourceId 链路反查。
      //    在 useTestKey 隔离环境里临时导入演示包（导入时写入 sourceId），验证完丢弃测试键，不污染真实档案
      var math = KS.Quiz.get('math-limits-derivative-quiz');
      assert(!!math && math.questions.length > 0, '演示包配套题库缺失');
      var q0 = math.questions[0];
      var matchKey = 'ks.knowledge-star.smoke.quiz-match';
      var prevMatchKey = KS.Store.useTestKey(matchKey);
      try {
        var freshImport = KS.Store.importFromPack(math.packId);
        assert(freshImport.ok === true, '隔离环境导入演示包失败：' + freshImport.reason);
        KS.Store.setActive(freshImport.galaxyId);
        var freshList = KS.Store.getGalaxy(freshImport.galaxyId).knowledgeList;
        var node0 = null;
        for (var f2 = 0; f2 < freshList.length; f2++) {
          if (freshList[f2].sourceId === q0.nodeId) { node0 = freshList[f2]; break; }
        }
        assert(!!node0, '导入星系未写入 sourceId，题库归属第 2 层链路断裂');

        KS.Storage.setQuizStats({});
        KS.Store.recordQuizAttempt(q0.id, true, 300);
        KS.Store.recordQuizAttempt(q0.id, true, 400);
        var summary = KS.Store.getNodeQuizSummary(node0.id);
        assert(summary.questionCount >= 1, '节点汇总未反查到该节点下的题目');
        assert(summary.answered >= 2 && summary.correct >= 2, '节点汇总答对合计异常');
        assert(summary.lastCorrect === true, '节点汇总最后作答结果异常');
        assert(KS.Store.suggestQuizStatus(node0.id) === CONFIG.STATUS.MASTER,
          '答对 ≥ MASTER_MIN_CORRECT 且最后一次正确，应建议「已掌握」');

        // 5) 建议分级：最后一次答错 → 降级建议；全部答错 → not_master；无作答 → 不产生建议
        KS.Store.recordQuizAttempt(q0.id, false, 500);
        assert(KS.Store.suggestQuizStatus(node0.id) === CONFIG.STATUS.CONSOLIDATE,
          '答对 ≥ CONSOLIDATE_MIN_CORRECT 且最后一次错误，应建议「待巩固」');
        KS.Storage.setQuizStats({});
        KS.Store.recordQuizAttempt(q0.id, false, 600);
        assert(KS.Store.suggestQuizStatus(node0.id) === CONFIG.STATUS.NOT_MASTER,
          '有过作答且全部错误，应建议「未掌握」');
        KS.Storage.setQuizStats({});
        assert(KS.Store.suggestQuizStatus(node0.id) === null, '完全没作答不应产生建议');

        // 6) 建议绝不自动改状态：suggest 后星系节点状态必须保持原值（getGalaxy 是深拷贝，状态断言重新拉取）
        function refetchStatus() {
          var g = KS.Store.getGalaxy(freshImport.galaxyId);
          var list = (g && Array.isArray(g.knowledgeList)) ? g.knowledgeList : [];
          for (var fi = 0; fi < list.length; fi++) {
            if (list[fi].id === node0.id) return list[fi].status;
          }
          return null;
        }
        var statusBefore = refetchStatus();
        KS.Storage.setQuizStats({});
        KS.Store.recordQuizAttempt(q0.id, true, 700);
        KS.Store.recordQuizAttempt(q0.id, true, 800);
        assert(KS.Store.suggestQuizStatus(node0.id) === CONFIG.STATUS.MASTER, '建议计算异常');
        assert(refetchStatus() === statusBefore, '建议机制擅自修改了节点掌握状态');
      } finally {
        try { localStorage.removeItem(matchKey); } catch (err) { /* ignore */ }
        KS.Store.restoreKey(prevMatchKey);
      }

      // 7) 上限保护：条目数超过 STATS_MAX_ENTRIES 时丢弃最旧条目（阈值从 config 派生）
      KS.Storage.setQuizStats({});
      for (var cap = 0; cap <= QZ.STATS_MAX_ENTRIES; cap++) {
        KS.Store.recordQuizAttempt('cap-q-' + cap, true, 1000 + cap);
      }
      var capped = KS.Storage.getQuizStats();
      assert(Object.keys(capped).length <= QZ.STATS_MAX_ENTRIES,
        'quizStats 条目数超上限：' + Object.keys(capped).length);
      assert(!capped['cap-q-0'], '最旧条目（cap-q-0）未被丢弃');
      assert(!!capped['cap-q-' + QZ.STATS_MAX_ENTRIES], '最新条目不应被丢弃');
    } finally {
      KS.Storage.setQuizStats(saved); // 现场还原
    }
  });

  test('掌握建议：只建议不改状态，采纳链路由手动触发', function () {
    var math = KS.Quiz.get('math-limits-derivative-quiz');
    assert(!!math && math.questions.length > 0, '演示包配套题库缺失');
    var saved = KS.Storage.getQuizStats();
    var suggestKey = 'ks.knowledge-star.smoke.quiz-suggest';
    var prevKey = KS.Store.useTestKey(suggestKey);

    try {
      // 隔离环境临时导入演示包（写入 sourceId 链路），验证完丢弃测试键，不污染真实档案
      var freshImport = KS.Store.importFromPack(math.packId);
      assert(freshImport.ok === true, '隔离环境导入演示包失败：' + freshImport.reason);
      var targetGalaxyId = freshImport.galaxyId;
      KS.Store.setActive(targetGalaxyId);
      var list = KS.Store.getGalaxy(targetGalaxyId).knowledgeList;
      var q0 = math.questions[0];
      var targetNode = null;
      for (var tn = 0; tn < list.length; tn++) {
        if (list[tn].sourceId === q0.nodeId) { targetNode = list[tn]; break; }
      }
      assert(!!targetNode, '导入星系找不到题库首题对应节点');

      // getGalaxy 返回深拷贝，状态断言统一重新拉取（保证读写走同一条正式链路）
      function fetchStatus() {
        var g = KS.Store.getGalaxy(targetGalaxyId);
        var flist = (g && Array.isArray(g.knowledgeList)) ? g.knowledgeList : [];
        for (var fi = 0; fi < flist.length; fi++) {
          if (flist[fi].id === targetNode.id) return flist[fi].status;
        }
        return null;
      }

      var statusBefore = fetchStatus();
      KS.Storage.setQuizStats({});
      // 制造「建议 master」的作答记录
      KS.Store.recordQuizAttempt(q0.id, true, 100);
      KS.Store.recordQuizAttempt(q0.id, true, 200);
      var suggestion = KS.Store.suggestQuizStatus(targetNode.id);
      assert(suggestion === CONFIG.STATUS.MASTER, '两条正确作答应产生「已掌握」建议');

      // 不点「采纳建议」：状态绝不能变化
      assert(fetchStatus() === statusBefore, '未采纳时节点状态发生了变化');

      // 手动采纳（模拟详情面板「采纳建议」按钮的落库动作，走 Store.updateKnowledge 正式链路）
      if (suggestion !== statusBefore) {
        var adopt = KS.Store.updateKnowledge(targetGalaxyId, targetNode.id, { status: suggestion });
        assert(adopt.ok === true, '手动采纳落库失败：' + adopt.reason);
        assert(fetchStatus() === CONFIG.STATUS.MASTER, '采纳后状态未写入');
        // 手动还原（测试不遗留状态改动）
        var revert = KS.Store.updateKnowledge(targetGalaxyId, targetNode.id, { status: statusBefore });
        assert(revert.ok === true, '采纳后还原失败：' + revert.reason);
      }
      assert(fetchStatus() === statusBefore, '测试结束后节点状态未还原');
    } finally {
      KS.Storage.setQuizStats(saved); // 现场还原
      try { localStorage.removeItem(suggestKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('复制星系：sourceId 链路、依赖重映射与题库归属全量命中', function () {
    var math = KS.Quiz.get('math-limits-derivative-quiz');
    assert(!!math && math.questions.length > 0, '演示包配套题库缺失');
    var saved = KS.Storage.getQuizStats();
    var copyKey = 'ks.knowledge-star.smoke.quiz-copy';
    var prevKey = KS.Store.useTestKey(copyKey);

    try {
      var freshImport = KS.Store.importFromPack(math.packId);
      assert(freshImport.ok === true, '隔离环境导入演示包失败：' + freshImport.reason);
      var src = KS.Store.getGalaxy(freshImport.galaxyId);

      var copied = KS.Store.copyGalaxy(freshImport.galaxyId);
      assert(copied.ok === true, '复制星系失败：' + copied.reason);
      var copy = KS.Store.getGalaxy(copied.galaxyId);

      // 1) 节点数一致，且每个节点的 sourceId 全量保留（多次复制可追源头）
      assert(copy.knowledgeList.length === src.knowledgeList.length, '复制后节点数不一致');
      for (var si = 0; si < src.knowledgeList.length; si++) {
        assert(copy.knowledgeList[si].sourceId === src.knowledgeList[si].sourceId,
          '复制丢失 sourceId：' + (src.knowledgeList[si].sourceId || ''));
      }

      // 2) 依赖边同步重映射：总数相等且零悬空（分子分母从数据来，不写死依赖条数）
      var copyIds = Object.create(null);
      for (var ci = 0; ci < copy.knowledgeList.length; ci++) copyIds[copy.knowledgeList[ci].id] = true;
      var srcRelTotal = 0;
      for (var sj = 0; sj < src.knowledgeList.length; sj++) {
        srcRelTotal += src.knowledgeList[sj].relationIds.length;
      }
      var copyRelTotal = 0;
      var dangling = 0;
      for (var ck = 0; ck < copy.knowledgeList.length; ck++) {
        var rels = copy.knowledgeList[ck].relationIds;
        copyRelTotal += rels.length;
        for (var rk = 0; rk < rels.length; rk++) {
          if (!copyIds[rels[rk]]) dangling += 1;
        }
      }
      assert(copyRelTotal === srcRelTotal,
        '复制后依赖总数不一致：副本 ' + copyRelTotal + ' / 源 ' + srcRelTotal);
      assert(dangling === 0, '副本存在悬空依赖：' + dangling + ' 条');

      // 3) 切到副本：全部题库题目按 sourceId 链路归属到节点（命中数 = 题库总题数，从数据派生）
      KS.Store.setActive(copied.galaxyId);
      var copyList = KS.Store.getGalaxy(copied.galaxyId).knowledgeList;
      var hit = 0;
      for (var qi = 0; qi < math.questions.length; qi++) {
        var q = math.questions[qi];
        var owner = null;
        for (var ni = 0; ni < copyList.length; ni++) {
          if (copyList[ni].sourceId === q.nodeId) { owner = copyList[ni]; break; }
        }
        if (!owner) continue;
        if (KS.Store.getNodeQuizSummary(owner.id).questionCount >= 1) hit += 1;
      }
      assert(hit === math.questions.length,
        '副本星系题库归属未全量命中：' + hit + ' / ' + math.questions.length);

      // 4) 同名歧义防护：把另一节点改名为已验证节点的名字后，两边汇总互不污染
      //    （旧实现按裸名匹配会让两个同名节点都吃进同一批题；现在第三层歧义禁用，只剩各自 sourceId 链路）
      var nodeA = null;
      var nodeB = null;
      for (var fi = 0; fi < copyList.length && !nodeA; fi++) {
        var qa = null;
        for (var qj = 0; qj < math.questions.length; qj++) {
          if (math.questions[qj].nodeId === copyList[fi].sourceId) { qa = math.questions[qj]; break; }
        }
        if (qa) {
          nodeA = copyList[fi];
          for (var fk = fi + 1; fk < copyList.length && !nodeB; fk++) {
            var qb = null;
            for (var ql = 0; ql < math.questions.length; ql++) {
              if (math.questions[ql].nodeId === copyList[fk].sourceId) { qb = math.questions[ql]; break; }
            }
            if (qb) nodeB = copyList[fk];
          }
        }
      }
      assert(!!nodeA && !!nodeB, '副本中找不到两个可验证的有题节点');

      var origNameB = nodeB.name;
      var rename = KS.Store.updateKnowledge(copied.galaxyId, nodeB.id, { name: nodeA.name });
      assert(rename.ok === true, '构造同名歧义场景失败：' + rename.reason);
      var expectedA = 0;
      var expectedB = 0;
      for (var qm = 0; qm < math.questions.length; qm++) {
        if (math.questions[qm].nodeId === nodeA.sourceId) expectedA += 1;
        if (math.questions[qm].nodeId === nodeB.sourceId) expectedB += 1;
      }
      assert(KS.Store.getNodeQuizSummary(nodeA.id).questionCount === expectedA,
        '同名歧义后 A 节点汇总被污染：期望 ' + expectedA);
      assert(KS.Store.getNodeQuizSummary(nodeB.id).questionCount === expectedB,
        '同名歧义后 B 节点汇总被污染：期望 ' + expectedB);
      var renameBack = KS.Store.updateKnowledge(copied.galaxyId, nodeB.id, { name: origNameB });
      assert(renameBack.ok === true, '还原节点名失败：' + renameBack.reason);
    } finally {
      KS.Storage.setQuizStats(saved); // 现场还原
      try { localStorage.removeItem(copyKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('合并防护：名称归一化去重、学科重叠预警与确认预览', function () {
    var math = KS.Packs.get(CONFIG.DEMO.PACK_ID);
    assert(!!math && Array.isArray(math.nodes) && math.nodes.length > 0, '演示包缺失');

    var testKey = 'ks.knowledge-star.smoke.merge-guard';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      // 期望值全部从包数据派生：演示包内本身存在归一化同名节点（扩章重名），按契约只收首个
      var nameSeen = Object.create(null);
      var expectedAdded = 0;
      var expectedNameDup = 0;
      for (var pi = 0; pi < math.nodes.length; pi++) {
        var pk = KS.Store.normalizeNameKey(math.nodes[pi].name);
        if (pk && nameSeen[pk]) expectedNameDup += 1;
        else {
          if (pk) nameSeen[pk] = true;
          expectedAdded += 1;
        }
      }

      // 1) 空星系预览：包节点按去重后全量计为新增；星系无分类 → 重叠率 0，触发学科警告
      var created = KS.Store.createGalaxy('合并防护空星系');
      assert(created.ok === true, '隔离环境新建星系失败：' + created.reason);
      KS.Store.setActive(created.galaxyId);
      var pv1 = KS.Store.previewMergeFromPack(math.id);
      assert(pv1.ok === true, '合并预览失败：' + pv1.reason);
      assert(pv1.added === expectedAdded,
        '空星系预览新增数应等于包内归一化去重节点数：' + pv1.added + ' / ' + expectedAdded);
      assert(pv1.skipped_by_name === expectedNameDup,
        '包内同名节点未被计为名称疑似重复：' + pv1.skipped_by_name + ' / ' + expectedNameDup);
      assert(pv1.skipped_by_id === 0, '空星系预览不应有 id 重复项');
      assert(pv1.categoryOverlap === 0, '空星系与演示包分类重叠率应为 0');
      assert(pv1.warn === true, '重叠率低于阈值未触发警告');

      // 2) 名称归一化疑似重复：手工加入与包首节点同名（不同 id，混入空格 / 大小写 / 副本后缀）的节点
      var srcName = math.nodes[0].name;
      var planted = KS.Store.addKnowledge(created.galaxyId, {
        name: ' ' + srcName.toUpperCase() + ' 副本 ',
        content: '名称归一化防错并测试节点。'
      });
      assert(planted.ok === true, '构造疑似重复节点失败：' + planted.reason);
      var pv2 = KS.Store.previewMergeFromPack(math.id);
      assert(pv2.skipped_by_name === expectedNameDup + 1,
        '归一化同名节点未被识别为疑似重复：' + pv2.skipped_by_name + ' / ' + (expectedNameDup + 1));
      assert(pv2.added === expectedAdded - 1, '疑似重复节点未从新增中剔除');
      assert(pv2.nameClashSamples.indexOf(srcName) >= 0, '疑似重复样例未报告');

      // 3) 实际合并与预览同口径；合并后再次预览应全部被 id / 名称双重去重拦下
      var r = KS.Store.mergeFromPack(math.id);
      assert(r.ok === true, '合并执行失败：' + r.reason);
      assert(r.added === pv2.added, '实际新增与预览不一致：' + r.added + ' / ' + pv2.added);
      assert(r.skipped_by_name === pv2.skipped_by_name,
        '实际合并按名称跳过数与预览不一致：' + r.skipped_by_name + ' / ' + pv2.skipped_by_name);
      var pv3 = KS.Store.previewMergeFromPack(math.id);
      assert(pv3.added === 0 &&
             pv3.skipped_by_id === pv2.added &&
             pv3.skipped_by_name === pv2.skipped_by_name,
        '合并后重复合并未被双重去重全量拦截');

      // 4) 同源星系（导入同一包）：重叠率应为 1，零新增零警告
      var imp = KS.Store.importFromPack(math.id);
      assert(imp.ok === true, '隔离环境导入演示包失败：' + imp.reason);
      KS.Store.setActive(imp.galaxyId);
      var pv4 = KS.Store.previewMergeFromPack(math.id);
      assert(pv4.categoryOverlap === 1, '同源星系重叠率应为 1：' + pv4.categoryOverlap);
      assert(pv4.added === 0 && pv4.warn === false, '同源合并不应有任何新增或警告');
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('合并撤销：回滚到合并前状态且不影响其他星系', function () {
    var math = KS.Packs.get(CONFIG.DEMO.PACK_ID);
    assert(!!math && Array.isArray(math.nodes) && math.nodes.length > 0, '演示包缺失');

    var testKey = 'ks.knowledge-star.smoke.merge-undo';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      // 主星系：两个节点 + 一条依赖；对照星系：独立导入，撤销绝不允许动它
      var a = KS.Store.createGalaxy('撤销测试主星系');
      assert(a.ok === true, '新建主星系失败：' + a.reason);
      var n1 = KS.Store.addKnowledge(a.galaxyId, { name: '撤销测试节点甲', content: '甲节点概述。' });
      var n2 = KS.Store.addKnowledge(a.galaxyId, { name: '撤销测试节点乙', content: '乙节点概述。' });
      assert(n1.ok === true && n2.ok === true, '构造主星系节点失败');
      var rel = KS.Store.setRelation(a.galaxyId, n1.id, n2.id, 'bind');
      assert(rel.ok === true, '构造依赖失败：' + rel.reason);
      var b = KS.Store.importFromPack(math.id);
      assert(b.ok === true, '隔离环境导入对照星系失败');

      var before = KS.Store.getGalaxy(a.galaxyId);
      var beforeNodes = before.knowledgeList.length;
      var beforeRels = 0;
      for (var i = 0; i < before.knowledgeList.length; i++) {
        beforeRels += before.knowledgeList[i].relationIds.length;
      }

      KS.Store.setActive(a.galaxyId);
      var r = KS.Store.mergeFromPack(math.id);
      assert(r.ok === true && r.added > 0, '合并未产生新增：added=' + r.added + '，' + r.reason);

      var undoInfo = KS.Store.getMergeUndoInfo();
      assert(undoInfo.available === true, '合并后撤销锚点不可用');
      assert(undoInfo.galaxyId === a.galaxyId, '撤销锚点指向了错误星系');

      var undone = KS.Store.undoMerge();
      assert(undone.ok === true, '撤销失败：' + undone.reason);

      var after = KS.Store.getGalaxy(a.galaxyId);
      assert(after.knowledgeList.length === beforeNodes,
        '撤销后节点数未还原：' + after.knowledgeList.length + ' / ' + beforeNodes);
      var afterRels = 0;
      for (var j = 0; j < after.knowledgeList.length; j++) {
        afterRels += after.knowledgeList[j].relationIds.length;
      }
      assert(afterRels === beforeRels,
        '撤销后依赖数未还原：' + afterRels + ' / ' + beforeRels);
      assert(KS.Store.getMergeUndoInfo().has === false, '撤销成功后锚点未清除');

      var bAfter = KS.Store.getGalaxy(b.galaxyId);
      assert(!!bAfter && bAfter.knowledgeList.length === math.nodes.length,
        '撤销误伤了对照星系');
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('合并撤销有效期：过期锚点拒绝回滚并可清理', function () {
    var testKey = 'ks.knowledge-star.smoke.merge-expired';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var a = KS.Store.createGalaxy('过期撤销测试星系');
      assert(a.ok === true, '新建星系失败：' + a.reason);
      KS.Store.setActive(a.galaxyId);
      var n = KS.Store.addKnowledge(a.galaxyId, { name: '过期锚点占位节点', content: '占位。' });
      assert(n.ok === true, '构造节点失败');

      // 直接构造「已过期」的锚点（时间戳 = 当前时间 - 有效期 - 1 秒），不真实等待
      var fake = {
        galaxyId: a.galaxyId,
        snapshotTime: Date.now(),
        time: Date.now() - CONFIG.MERGE.UNDO_WINDOW_MS - 1000,
        label: '构造过期锚点',
        added: 1
      };
      assert(KS.Storage.setMergeUndo(fake) === true, '写入过期锚点失败');
      var info = KS.Store.getMergeUndoInfo();
      assert(info.has === true && info.expired === true && info.available === false,
        '过期锚点未被识别为过期');
      var r = KS.Store.undoMerge();
      assert(r.ok === false, '过期锚点竟然撤销成功');
      assert(KS.Store.getMergeUndoInfo().has === false, '过期锚点未被清理');
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('题库绑定：未绑定星系不冒充配套，给出绑定引导', function () {
    var testKey = 'ks.knowledge-star.smoke.quiz-bind-unbound';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var created = KS.Store.createGalaxy('无题库测试星系');
      assert(created.ok === true, '创建空星系失败：' + created.reason);
      assert(KS.UI.loadGalaxyToScene(created.galaxyId, { silent: true }) === true, '空星系上场景失败');

      var snap = KS.UI.getQuizResolveSnapshot();
      assert(snap.resolvedId === null, '未绑定星系仍解析出题库：' + snap.resolvedId);

      KS.UI.openQuiz();
      assert(KS.UI.getQuizRoundSnapshot() === null, '未绑定星系仍进入了答题流程');
      var modalTitle = document.querySelector('.modal-title');
      assert(!!modalTitle && modalTitle.textContent.indexOf('暂无配套题库') >= 0, '未弹出绑定引导空态');
    } finally {
      try { KS.UI.closeModal(true); } catch (err) { /* ignore */ }
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('题库绑定：显式绑定的题库全量生效', function () {
    var testKey = 'ks.knowledge-star.smoke.quiz-bind-bound';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var math = KS.Quiz.get('math-limits-derivative-quiz');
      assert(!!math && math.questions.length > 0, '演示包配套题库缺失');
      var mathIds = Object.create(null);
      for (var i = 0; i < math.questions.length; i++) mathIds[math.questions[i].id] = true;

      var imported = KS.Store.importFromPack(math.packId);
      assert(imported.ok === true, '隔离环境导入演示包失败：' + imported.reason);
      assert(KS.UI.loadGalaxyToScene(imported.galaxyId, { silent: true }) === true, '测试星系上场景失败');

      var bind = KS.Store.setGalaxyQuizPackId(imported.galaxyId, math.id);
      assert(bind.ok === true, '题库绑定失败：' + bind.reason);
      var reread = KS.Store.getGalaxy(imported.galaxyId);
      assert(!!reread && reread.meta && reread.meta.quizPackId === math.id,
        '绑定未写回星系 meta.quizPackId（白名单可能将其 strip）');

      var snap = KS.UI.getQuizResolveSnapshot();
      assert(!!snap, '题库归属快照为空');
      assert(snap.resolvedId === math.id, '绑定后未解析到目标题库：' + snap.resolvedId);
      assert(snap.usedFallback === false, '已绑定星系仍标记为回落');
      assert(snap.questionIds.length > 0, '绑定题库未取到任何题目');
      for (var q = 0; q < snap.questionIds.length; q++) {
        assert(!!mathIds[snap.questionIds[q]], '题目不属于所绑题库：' + snap.questionIds[q]);
      }
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  test('跨题库统计清理：只删非绑定题库 qid', function () {
    var keep = 'math-limits-derivative-quiz';
    var math = KS.Quiz.get(keep);
    var other = KS.Quiz.get('discrete-math-smoke-quiz');
    assert(!!math && math.questions.length > 0, '演示包配套题库缺失');
    assert(!!other && other.questions.length >= 2, '离散示例题库不足 2 题，无法构造跨题库场景');

    var saved = KS.Storage.getQuizStats();
    try {
      var keepQid = math.questions[0].id;
      var otherQids = [other.questions[0].id, other.questions[1].id];
      var stats = {};
      stats[keepQid] = { a: 2, c: 1, t: 1, lc: false };
      for (var i = 0; i < otherQids.length; i++) {
        stats[otherQids[i]] = { a: 1, c: 0, t: 1, lc: false };
      }
      KS.Storage.setQuizStats(stats); // 内存降级环境也接受，后续以实际读取条数为准
      var before = Object.keys(KS.Storage.getQuizStats()).length;
      assert(before === 1 + otherQids.length, '构造跨题库作答记录失败：' + before + ' 条');
      var preview = KS.Store.countCrossLibraryQuizStats(keep);
      assert(preview.total === before, '清理前条数统计错误：' + preview.total + ' / ' + before);
      assert(preview.cross === otherQids.length, '跨题库条数统计错误：' + preview.cross);

      var result = KS.Store.cleanupCrossLibraryQuizStats(keep);
      var afterStats = KS.Storage.getQuizStats();
      var after = Object.keys(afterStats).length;
      assert(result.before === before, '清理返回的前置条数与实际不符');
      assert(result.after === after, '清理返回的后置条数与实际不符');
      assert(result.removed === otherQids.length, '清理条数错误：' + result.removed);
      assert(!!afterStats[keepQid], '绑定题库的记录被误删');
      for (var j = 0; j < otherQids.length; j++) {
        assert(!afterStats[otherQids[j]], '跨题库记录未清理：' + otherQids[j]);
      }
      assert(KS.Store.countCrossLibraryQuizStats(keep).cross === 0, '清理后仍存在跨题库记录');

      // 未指定保留题库时绝不静默删除（宁可不清，也不误删）
      var guarded = KS.Store.cleanupCrossLibraryQuizStats('');
      assert(guarded.removed === 0, '未指定题库时发生了删除');
      assert(Object.keys(KS.Storage.getQuizStats()).length === after, '未指定题库时作答记录被改动');
    } finally {
      KS.Storage.setQuizStats(saved); // 现场还原
    }
  });

  /* ------------------------- 阶段2：左栏跟随当前星系 ------------------------- */

  test('演示包区块：文案与数值从数据派生，不写死科目名', function () {
    var pack = KS.Packs.get(CONFIG.DEMO.PACK_ID);
    assert(!!pack && Array.isArray(pack.nodes), '演示包数据缺失');
    var linkCount = Array.isArray(pack.links) ? pack.links.length : 0;

    var title = document.getElementById('demo-pack-title');
    assert(!!title, '演示包标题缺失');
    assert(title.textContent === '演示知识包', '演示包标题必须固定为「演示知识包」，不得拼接科目名：' + title.textContent);

    var count = document.getElementById('demo-pack-count');
    assert(!!count, '演示包数量文案缺失');
    assert(count.textContent.indexOf(String(pack.nodes.length)) >= 0, '演示包知识点数未从数据派生');
    assert(count.textContent.indexOf(String(linkCount)) >= 0, '演示包依赖数未从数据派生');

    var source = document.getElementById('demo-pack-source');
    assert(!!source && source.textContent.indexOf(pack.name) >= 0, '包数据来源未从数据派生包名');

    var loadBtn = document.getElementById('btn-load-demo');
    assert(!!loadBtn && loadBtn.textContent.indexOf(pack.name) >= 0, '载入按钮文案未带出数据包名');

    var note = document.getElementById('demo-pack-independent-note');
    assert(!!note && note.textContent.indexOf('相互独立') >= 0, '演示包独立性说明缺失');
  });

  test('当前星系状态行：与 stage-meta 同源且题库绑定状态可见', function () {
    // 唯一测试键 + 结束清理：避免上次运行残留的档案把体积顶过上限
    var testKey = 'ks.knowledge-star.smoke.panel-sync-' + Date.now();
    try { localStorage.removeItem(testKey); } catch (err0) { /* ignore */ }
    var prevKey = KS.Store.useTestKey(testKey);
    var loaded = false;
    try {
      var result = KS.Store.importFromPack(CONFIG.DEMO.PACK_ID);
      assert(result.ok === true, '隔离环境导入演示包失败：' + result.reason);
      var galaxy = KS.Store.getGalaxy(result.galaxyId);
      assert(!!galaxy, '导入后找不到星系');

      loaded = KS.UI.loadGalaxyToScene(result.galaxyId, { silent: true });
      assert(loaded === true, '演示星系上场景失败');

      var kvName = document.getElementById('galaxy-kv-name');
      var stage = document.getElementById('stage-meta');
      assert(!!kvName && kvName.textContent === galaxy.galaxyName, '档案卡当前星系与激活星系不一致');
      assert(!!stage && stage.textContent === '星系档案 · ' + galaxy.galaxyName, 'stage-meta 与档案卡不同源');

      var kvQuiz = document.getElementById('galaxy-kv-quiz');
      var mathQuiz = KS.Quiz.get('math-limits-derivative-quiz');
      assert(!!kvQuiz && !!mathQuiz && kvQuiz.textContent.indexOf(mathQuiz.name) >= 0, '预置包导入后未自动绑定配套题库');

      var math = KS.Quiz.get('math-limits-derivative-quiz');
      assert(!!math, '演示包配套题库缺失');
      var bind = KS.Store.setGalaxyQuizPackId(galaxy.galaxyId, math.id);
      assert(bind.ok === true, '题库绑定失败：' + bind.reason);
      KS.UI.refreshArchiveUI();
      assert(kvQuiz.textContent.indexOf(math.name) >= 0, '档案卡未展示已绑定题库名');

      // 切换到另一个不同名称的星系（模拟「线性代数 → 演示包」），档案卡与 stage-meta 必须同步换名
      var other = KS.Store.createGalaxy('线性代数测试');
      assert(other.ok === true, '创建切换用星系失败：' + other.reason);
      var otherGalaxy = KS.Store.getGalaxy(other.galaxyId);
      assert(KS.UI.loadGalaxyToScene(other.galaxyId, { silent: true }) === true, '切换星系上场景失败');
      assert(kvName.textContent === otherGalaxy.galaxyName, '切换后档案卡仍显示旧星系名');
      assert(stage.textContent === '星系档案 · ' + otherGalaxy.galaxyName, '切换后 stage-meta 未同步');
      assert(kvQuiz.textContent.indexOf('未绑定') >= 0, '切换后题库绑定状态未同步');

      // 切回演示星系：名称与绑定状态必须原样恢复（同一取数源）
      assert(KS.Store.setActive(result.galaxyId) === true, '切回演示星系失败');
      assert(KS.UI.loadGalaxyToScene(result.galaxyId, { silent: true }) === true, '切回演示星系上场景失败');
      assert(kvName.textContent === galaxy.galaxyName, '切回后档案卡未恢复演示星系名');
      assert(stage.textContent === '星系档案 · ' + galaxy.galaxyName, '切回后 stage-meta 未恢复');
      assert(kvQuiz.textContent.indexOf(math.name) >= 0, '切回后题库绑定状态丢失');
    } finally {
      if (loaded) { try { KS.Loader.clear(); } catch (err) { /* ignore */ } }
      KS.Store.restoreKey(prevKey);
      try { localStorage.removeItem(testKey); } catch (err3) { /* ignore */ }
      try { KS.UI.refreshArchiveUI(); } catch (err2) { /* ignore */ }
    }
  });

  test('空态：无星系不等于没有演示包', function () {
    var testKey = 'ks.knowledge-star.smoke.panel-empty-' + Date.now();
    try { localStorage.removeItem(testKey); } catch (err0) { /* ignore */ }
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      assert(KS.Store.getActiveGalaxy() === null, '隔离环境不应有激活星系');
      KS.UI.refreshArchiveUI();
      var kvName = document.getElementById('galaxy-kv-name');
      assert(!!kvName && kvName.textContent === '—', '无星系时档案卡仍宣称当前星系');
      var note = document.getElementById('progress-empty-note');
      assert(!!note && note.textContent.indexOf('演示包') >= 0, '空态未说明演示包仍然可用');
      var stage = document.getElementById('stage-meta');
      assert(!!stage, 'stage-meta 节点缺失');
    } finally {
      KS.Store.restoreKey(prevKey);
      try { localStorage.removeItem(testKey); } catch (err2) { /* ignore */ }
      try { KS.UI.refreshArchiveUI(); } catch (err) { /* ignore */ }
    }
  });

  test('星系改名：去空格生效、空名拒绝、同名幂等、重名追加序号、不存在的 id 失败', function () {
    var testKey = 'ks.knowledge-star.smoke.rename-' + Date.now();
    try { localStorage.removeItem(testKey); } catch (e0) { /* ignore */ }
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var a = KS.Store.createGalaxy('改名前');
      assert(a.ok === true, '创建测试星系失败：' + a.reason);

      var r1 = KS.Store.setGalaxyName(a.galaxyId, '  线性代数 · 基础篇  ');
      assert(r1.ok === true, '改名失败：' + r1.reason);
      assert(KS.Store.getGalaxy(a.galaxyId).galaxyName === '线性代数 · 基础篇', '改名后名称与预期不一致');

      var r2 = KS.Store.setGalaxyName(a.galaxyId, '   ');
      assert(r2.ok === false, '空名应被拒绝');

      var r3 = KS.Store.setGalaxyName(a.galaxyId, '线性代数 · 基础篇');
      assert(r3.ok === true, '改成同名应幂等成功');

      var b = KS.Store.createGalaxy('占位星系');
      assert(b.ok === true, '创建第二个星系失败：' + b.reason);
      var r4 = KS.Store.setGalaxyName(a.galaxyId, '占位星系');
      assert(r4.ok === true, '重名改名应成功：' + r4.reason);
      assert(r4.galaxyName === '占位星系 (2)', '重名未追加序号，实际：' + r4.galaxyName);

      var r5 = KS.Store.setGalaxyName('not-exist-galaxy', '随便');
      assert(r5.ok === false, '不存在的星系应返回失败');
    } finally {
      KS.Store.restoreKey(prevKey);
      try { localStorage.removeItem(testKey); } catch (e2) { /* ignore */ }
      try { KS.UI.refreshArchiveUI(); } catch (e3) { /* ignore */ }
    }
  });

  test('updateKnowledge sourceId：合法写入可读回，非法值忽略且不清空原值', function () {
    var testKey = 'ks.knowledge-star.smoke.update-sourceid-' + Date.now();
    try { localStorage.removeItem(testKey); } catch (e0) { /* ignore */ }
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var g = KS.Store.createGalaxy('sourceId 写入测试星系');
      assert(g.ok === true, '创建测试星系失败：' + g.reason);
      var n = KS.Store.addKnowledge(g.galaxyId, { name: 'sourceId 测试节点', content: '用于验证归属链路写入。' });
      assert(n.ok === true, '创建测试节点失败：' + n.reason);

      // 1) 合法值可写入并读回
      var ok = KS.Store.updateKnowledge(g.galaxyId, n.id, { sourceId: 'node_limit_001' });
      assert(ok.ok === true, '合法 sourceId 写入失败：' + ok.reason);
      var after = KS.Store.getGalaxy(g.galaxyId).knowledgeList[0];
      assert(after.sourceId === 'node_limit_001', '合法 sourceId 未写入：' + after.sourceId);

      // 2) 非法值（含 ../ / 空串 / 超 64 字符）一律忽略：ok 仍为 true，原值不变
      var bads = ['../etc/passwd', '', 'a b', new Array(66).join('x')];
      for (var i = 0; i < bads.length; i++) {
        var r = KS.Store.updateKnowledge(g.galaxyId, n.id, { sourceId: bads[i] });
        assert(r.ok === true, '非法 sourceId 不应影响 ok 返回：' + r.reason);
        var read = KS.Store.getGalaxy(g.galaxyId).knowledgeList[0].sourceId;
        assert(read === 'node_limit_001', '非法值清空了原 sourceId：' + JSON.stringify(bads[i]));
      }
    } finally {
      KS.Store.restoreKey(prevKey);
      try { localStorage.removeItem(testKey); } catch (e2) { /* ignore */ }
    }
  });

  test('预置包导入自动绑定配套题库', function () {
    var testKey = 'ks.knowledge-star.smoke.quiz-bind-inherit';
    var prevKey = KS.Store.useTestKey(testKey);
    try {
      var imported = KS.Store.importFromPack('math-limits-derivative');
      assert(imported.ok === true, '隔离环境导入预置包失败：' + imported.reason);

      var galaxy = KS.Store.getGalaxy(imported.galaxyId);
      assert(!!galaxy && galaxy.meta && galaxy.meta.quizPackId === 'math-limits-derivative-quiz',
        '预置包导入后未自动写入 meta.quizPackId：' + (galaxy && galaxy.meta && galaxy.meta.quizPackId));

      assert(KS.UI.loadGalaxyToScene(imported.galaxyId, { silent: true }) === true, '测试星系上场景失败');

      var snap = KS.UI.getQuizResolveSnapshot();
      assert(!!snap && snap.resolvedId === 'math-limits-derivative-quiz',
        '导入星系未解析到配套题库：' + (snap && snap.resolvedId));
      assert(snap.usedFallback === false, '导入星系仍标记为回落');
    } finally {
      try { localStorage.removeItem(testKey); } catch (err) { /* ignore */ }
      try { KS.Store.restoreKey(prevKey); } catch (err) { /* ignore */ }
    }
  });

  /* ------------------------- 结果渲染 ------------------------- */

  function renderResults(results) {
    var output = document.getElementById('test-output');
    if (!output) return;

    output.innerHTML = '';
    var passed = 0;
    for (var i = 0; i < results.length; i++) {
      if (results[i].ok) passed += 1;
    }
    var failed = results.length - passed;

    var summary = document.createElement('div');
    summary.className = 'test-summary ' + (failed > 0 ? 'is-fail' : 'is-pass');
    summary.textContent = '诊断：' + passed + '/' + results.length + ' 通过' +
      (failed > 0 ? '，' + failed + ' 项失败' : '，全部通过');
    output.appendChild(summary);

    for (var j = 0; j < results.length; j++) {
      var item = results[j];
      var row = document.createElement('div');
      row.className = 'test-row ' + (item.ok ? 'is-pass' : 'is-fail');

      var name = document.createElement('span');
      name.className = 'test-name';
      name.textContent = (item.ok ? '[通过] ' : '[失败] ') + item.name;

      var info = document.createElement('span');
      info.className = 'test-info';
      info.textContent = item.ok ? (item.ms + 'ms') : (item.message || '未知错误');

      row.appendChild(name);
      row.appendChild(info);
      output.appendChild(row);
    }
  }

  /**
   * 运行全部冒烟用例。
   * 结束后会恢复现场（重新加载冒烟包并复位相机），避免影响正在演示的页面。
   */
  async function run() {
    if (running) return lastReport;

    running = true;
    try { KS.UI.toggleDebugPanel(true); } catch (err) { /* ignore */ }

    var output = document.getElementById('test-output');
    if (output) output.textContent = '诊断执行中…';

    var results = [];

    for (var i = 0; i < tests.length; i++) {
      var item = tests[i];
      var started = performance.now();
      try {
        await withTimeout(Promise.resolve().then(item.fn), 5000, item.name);
        results.push({
          name: item.name,
          ok: true,
          ms: Math.round(performance.now() - started)
        });
      } catch (err) {
        results.push({
          name: item.name,
          ok: false,
          ms: Math.round(performance.now() - started),
          message: err && err.message ? err.message : String(err)
        });
        E.report('smoke-test', err, { silent: true });
      }
    }

    // 恢复现场：关闭测试期间打开的弹窗，重新加载数据并复位视角
    try { KS.UI.closeModal(); } catch (err) { /* ignore */ }
    try { KS.Loader.load(CONFIG.PACK_ID); } catch (err) { /* ignore */ }
    try { KS.Scene.resetView(); } catch (err) { /* ignore */ }

    renderResults(results);

    var passed = results.filter(function (r) { return r.ok; }).length;
    var failed = results.length - passed;

    lastReport = {
      total: results.length,
      passed: passed,
      failed: failed,
      results: results,
      finishedAt: new Date().toISOString()
    };
    window.KS.__lastTestReport = lastReport;

    running = false;

    try {
      KS.UI.toast(
        failed > 0 ? 'error' : 'success',
        '诊断完成：' + passed + '/' + results.length + ' 通过' +
          (failed > 0 ? '，请查看调试面板' : ''),
        { duration: 4200 }
      );
    } catch (err) { /* ignore */ }

    return lastReport;
  }

  function snapshot() {
    var summary = null;
    try { summary = KS.Loader.getSummary(); } catch (err) { summary = null; }

    return {
      version: CONFIG.VERSION,
      build: CONFIG.BUILD,
      time: new Date().toISOString(),
      pack: summary,
      entries: KS.Loader.getEntries().length,
      labels: KS.Loader.getLabelCount(),
      groupChildren: KS.Loader.getGroupChildCount(),
      cameraDistance: KS.Scene.getCameraDistance(),
      errors: KS.Errors.count(),
      storage: KS.Storage.status(),
      lastReport: lastReport
    };
  }

  window.KS.SmokeTests = {
    run: run,
    snapshot: snapshot,
    names: function () {
      return tests.map(function (t) { return t.name; });
    }
  };
})();
