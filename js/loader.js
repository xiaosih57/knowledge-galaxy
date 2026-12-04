/* =========================================================
   知识星球加载器
   - 只消费冻结预置包（每次读取深拷贝，源数据绝不外泄）
   - 加载前做结构校验与硬上限检查，不合格直接拒绝
   - 清空时逐个释放材质 / 几何 / DOM 标签，避免对象残留
   - 标签层使用 DOM 投影，仅用于展示，不参与拾取
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var U = KS.Utils;
  var E = KS.Errors;

  var state = {
    sceneApi: null,
    ui: null,
    group: null,
    line: null,
    entries: [],
    labels: [],
    entriesById: Object.create(null),
    labelById: Object.create(null),
    sphereGeo: null,
    ringGeo: null,                       // 阶段八：已掌握光环共享几何（一次创建，多节点复用）
    textureCache: Object.create(null),   // 阶段八：表面纹理缓存（键 = 分类色 + seed % 2，跨加载复用）
    textureBytes: 0,                     // 阶段九：纹理缓存估算字节（含 mipmap ×1.33）
    textureFallback: false,              // 阶段九：是否已触发 12MB 回落
    categoryCount: 0,                    // 阶段九：当前包分类数（供视觉统计）
    motionUnsub: null,                   // 阶段八：自转 / 光环动画帧回调注销句柄
    currentPack: null,
    summary: null,
    frameUnsub: null,
    flowUnsub: null,
    flow: null,
    loading: false,
    labelAccum: 0,
    projectOut: { x: 0, y: 0, z: 0, visible: false }
  };

  /* 阶段三：掌握状态 → 光晕 / 标签配色（三种状态明显区分，星球本体仍按分组标签着色） */
  var STATUS_GLOW = {
    not_master: 0x94a3b8,   // 未掌握 · 灰蓝
    consolidate: 0xfbbf24,  // 待巩固 · 琥珀
    master: 0x34d399        // 已掌握 · 翠绿
  };

  /* =========================================================
     阶段九 · 配色体系重建（与包无关的确定性配色规则）
     - 不再依赖分类白名单，按「分类名稳定哈希 → 色相角」生成颜色
     - 同名分类跨包同色；包内不同分类保证色相差 ≥ categoryMinHueGap
     - 分类名为空/非字符串时回落中性色 categoryFallback（深石板灰），
       与掌握状态色 not_master（0x94a3b8）彻底解耦，避免语义撞车
     ========================================================= */

  /** 分类名 → 稳定哈希值（字符码累加，同名分类永远得到同一哈希） */
  function categoryHash(category) {
    var h = 0;
    for (var i = 0; i < category.length; i++) {
      h = (h + category.charCodeAt(i)) >>> 0;
    }
    return h;
  }

  /** 由色相角 + 固定饱和度/亮度生成十六进制颜色（全项目唯一的配色写法） */
  function hueToHex(hue) {
    var color = new THREE.Color();
    color.setHSL(hue / 360, CONFIG.COLORS.categorySaturation, CONFIG.COLORS.categoryLightness);
    return color.getHex();
  }

  /** 单个分类名的基准色相角（哈希 → 黄金角递推） */
  function baseHue(category) {
    return (categoryHash(category) * CONFIG.COLORS.categoryHueFactor) % 360;
  }

  /**
   * 依据节点列表构建「分类名 → 颜色」调色板（包级、确定性）。
   * 1. 基准色相 = 分类名哈希黄金角（同名分类跨包同色）；
   * 2. 包内不同分类保证色相差 ≥ categoryMinHueGap：按基准色相排序后线性展开，
   *    并把「回绕缺口」放在最大原始色相空隙处，保证可行时（分类数 × 间隔 ≤ 360）必达最小间隔；
   * 3. 分类名为空/非字符串不进入调色板（调用方走 categoryFallback）。
   */
  function buildPalette(nodes) {
    var minGap = CONFIG.COLORS.categoryMinHueGap;

    // 1. 收集唯一分类（按出现顺序）并计算基准色相
    var order = [];
    var seen = Object.create(null);
    for (var i = 0; i < nodes.length; i++) {
      var category = nodes[i] && nodes[i].category;
      if (typeof category !== 'string' || !category) continue;
      if (seen[category]) continue;
      seen[category] = true;
      order.push(category);
    }

    var palette = Object.create(null);
    var n = order.length;
    if (n === 0) return palette;
    if (n === 1) {
      palette[order[0]] = hueToHex(baseHue(order[0]));
      return palette;
    }

    // 2. 按基准色相排序，找最大环形空隙，把回绕缺口放在那里
    var items = order.map(function (name) {
      return { name: name, raw: baseHue(name) };
    }).sort(function (a, b) { return a.raw - b.raw; });

    var maxGap = -1;
    var maxGapEnd = 0;
    for (var g = 0; g < n; g++) {
      var next = (g + 1) % n;
      var gap = (g === n - 1)
        ? (items[0].raw + 360 - items[n - 1].raw)
        : (items[g + 1].raw - items[g].raw);
      if (gap > maxGap) { maxGap = gap; maxGapEnd = next; }
    }

    // 3. 从最大空隙之后线性展开（跨圈累加 360），前向确保相邻 ≥ minGap
    var prevRaw = items[maxGapEnd].raw;
    var prevVal = prevRaw;
    var offset = 0;
    var unrolled = [{ name: items[maxGapEnd].name, val: prevVal }];
    for (var u = 1; u < n; u++) {
      var it = items[(maxGapEnd + u) % n];
      if (it.raw < prevRaw) offset += 360; // 跨过一圈
      prevRaw = it.raw;
      var rawUnrolled = it.raw + offset;
      var val = Math.max(prevVal + minGap, rawUnrolled);
      unrolled.push({ name: it.name, val: val });
      prevVal = val;
    }

    // 4. 归一化回 [0, 360) 并写回
    for (var m = 0; m < n; m++) {
      var hue = ((unrolled[m].val % 360) + 360) % 360;
      palette[unrolled[m].name] = hueToHex(hue);
    }
    return palette;
  }

  /** 取得某分类的十六进制颜色（非字符串 / 空 → 中性兜底深石板灰） */
  function categoryColorHex(palette, category) {
    if (typeof category !== 'string' || !category) return CONFIG.COLORS.categoryFallback;
    return palette[category] !== undefined ? palette[category] : CONFIG.COLORS.categoryFallback;
  }

  /* ------------------------- 初始化 ------------------------- */

  function init(sceneApi, uiApi) {
    state.sceneApi = sceneApi;
    state.ui = uiApi;

    var scene = sceneApi && sceneApi.getScene ? sceneApi.getScene() : null;
    if (!scene) throw new Error('三维场景未就绪');

    state.group = new THREE.Group();
    state.group.name = 'knowledge-graph';
    scene.add(state.group);

    // 共享几何体：节点球体只创建一次，清空时保留复用，销毁时统一释放
    state.sphereGeo = new THREE.SphereGeometry(1, 24, 18);

    state.frameUnsub = sceneApi.addFrameCallback(updateLabels);
    state.flowUnsub = sceneApi.addFrameCallback(updateFlow); // 阶段三：连线流光动画帧回调
    // 阶段八：星球自转 + 光环旋转，复用场景现有帧回调机制（不新开 requestAnimationFrame）
    state.motionUnsub = sceneApi.addFrameCallback(updatePlanetMotion);
  }

  /* ------------------------- 数据校验 ------------------------- */

  /**
   * 有向图环检测（迭代 DFS，三色标记法）。
   * 阶段一虽然不做路径遍历，但环检测作为全局硬约束先落地：
   * 后续学习路径 / 递归遍历必须依赖该结果，避免无限递归。
   * @returns {Array<Array<string>>} 最多返回 5 个环的节点序列
   */
  function detectCycles(nodes, links) {
    var cycles = [];
    if (!Array.isArray(nodes) || !Array.isArray(links)) return cycles;

    var adjacency = Object.create(null);
    var color = Object.create(null);
    var i;

    for (i = 0; i < nodes.length; i++) {
      var id = String(nodes[i] && nodes[i].id || '');
      if (!id) continue;
      adjacency[id] = [];
      color[id] = 0; // 0 未访问 / 1 访问中 / 2 已完成
    }

    for (i = 0; i < links.length; i++) {
      var link = links[i];
      if (!link) continue;
      var source = String(link.source || '');
      var target = String(link.target || '');
      if (adjacency[source] && adjacency[target]) {
        adjacency[source].push(target);
      }
    }

    function walk(startId) {
      var stack = [{ id: startId, index: 0 }];
      color[startId] = 1;

      while (stack.length > 0) {
        var frame = stack[stack.length - 1];
        var neighbors = adjacency[frame.id] || [];

        if (frame.index < neighbors.length) {
          var next = neighbors[frame.index];
          frame.index += 1;

          if (color[next] === 1) {
            // 命中灰色节点，说明存在有向环
            var chain = [];
            for (var s = 0; s < stack.length; s++) chain.push(stack[s].id);
            var start = chain.indexOf(next);
            cycles.push(chain.slice(start >= 0 ? start : 0));
            if (cycles.length >= 5) return true;
          } else if (color[next] === 0) {
            color[next] = 1;
            stack.push({ id: next, index: 0 });
          }
        } else {
          color[frame.id] = 2;
          stack.pop();
        }
      }
      return false;
    }

    for (var key in adjacency) {
      if (color[key] === 0) {
        if (walk(key)) break;
      }
    }
    return cycles;
  }

  function validatePack(pack) {
    var errors = [];

    function fail(message) {
      if (errors.length < 10) errors.push(message);
    }

    if (!pack || typeof pack !== 'object' || Array.isArray(pack)) {
      return { ok: false, errors: ['预置包必须是对象'] };
    }
    if (typeof pack.id !== 'string' || !pack.id) fail('缺少合法的包标识');
    if (typeof pack.name !== 'string' || !pack.name) fail('缺少包名称');
    if (!Array.isArray(pack.nodes) || pack.nodes.length === 0) {
      fail('节点列表为空');
      return { ok: false, errors: errors };
    }
    if (pack.nodes.length > LIMITS.MAX_NODES) {
      fail('节点数量 ' + pack.nodes.length + ' 超出硬上限 ' + LIMITS.MAX_NODES);
    }

    var seenIds = Object.create(null);
    for (var i = 0; i < pack.nodes.length; i++) {
      var node = pack.nodes[i];
      if (!node || typeof node !== 'object') {
        fail('第 ' + (i + 1) + ' 个节点不是对象');
        continue;
      }
      var id = String(node.id || '');
      if (!/^[a-z0-9-]{1,64}$/i.test(id)) {
        fail('节点 ' + (i + 1) + ' 的 id 非法：' + id);
      } else if (seenIds[id]) {
        fail('节点 id 重复：' + id);
      } else {
        seenIds[id] = true;
      }

      if (typeof node.name !== 'string' || !node.name.trim() || node.name.length > 40) {
        fail('节点 ' + id + ' 的 name 非法');
      }
      if (typeof node.category !== 'string' || !node.category || node.category.length > 30) {
        fail('节点 ' + id + ' 的 category 非法');
      }
      if (typeof node.difficulty !== 'number' || node.difficulty < 1 || node.difficulty > 5) {
        fail('节点 ' + id + ' 的 difficulty 必须是 1-5');
      }
      if (typeof node.summary !== 'string' || node.summary.length > LIMITS.MAX_TEXT_LENGTH) {
        fail('节点 ' + id + ' 的 summary 非法');
      }
      if (!Array.isArray(node.keyPoints) || node.keyPoints.length > LIMITS.MAX_KEY_POINTS) {
        fail('节点 ' + id + ' 的 keyPoints 非法');
      } else {
        for (var k = 0; k < node.keyPoints.length; k++) {
          if (typeof node.keyPoints[k] !== 'string' || node.keyPoints[k].length > 120) {
            fail('节点 ' + id + ' 的关键要点非法');
            break;
          }
        }
      }
      if (node.formula !== undefined && node.formula !== null) {
        if (typeof node.formula !== 'string' || node.formula.length > LIMITS.MAX_FORMULA_LENGTH) {
          fail('节点 ' + id + ' 的 formula 非法');
        }
      }
    }

    var links = pack.links;
    if (!Array.isArray(links)) {
      fail('links 必须是数组');
    } else if (links.length > LIMITS.MAX_LINKS) {
      fail('关系数量 ' + links.length + ' 超出硬上限 ' + LIMITS.MAX_LINKS);
    } else {
      var seenLinks = Object.create(null);
      for (var j = 0; j < links.length; j++) {
        var link = links[j];
        if (!link || typeof link !== 'object') {
          fail('第 ' + (j + 1) + ' 条关系非法');
          continue;
        }
        var source = String(link.source || '');
        var target = String(link.target || '');
        if (!seenIds[source] || !seenIds[target]) {
          fail('关系引用了不存在的节点：' + source + ' -> ' + target);
          continue;
        }
        if (source === target) {
          fail('关系不允许自环：' + source);
          continue;
        }
        var key = source + '->' + target;
        if (seenLinks[key]) {
          fail('关系重复：' + key);
          continue;
        }
        seenLinks[key] = true;
      }
    }

    if (errors.length > 0) {
      return { ok: false, errors: errors, cycles: [], warnings: [] };
    }

    // 环检测：知识关联本身允许成环，但必须显式感知，后续遍历据此避免死循环
    var cycles = Array.isArray(pack.links) ? detectCycles(pack.nodes, pack.links) : [];
    var warnings = [];
    if (cycles.length > 0) {
      warnings.push('检测到 ' + cycles.length + ' 个有向环，后续路径遍历需按环安全策略处理');
    }

    return {
      ok: true,
      errors: [],
      warnings: warnings,
      cycles: cycles,
      value: pack
    };
  }

  /* ------------------------- 布局 ------------------------- */

  /**
   * 斐波那契球面布局 + 阶段三轻量斥力松弛：
   * 1. 先用确定性的斐波那契球面做初始落位（可复现，回归测试稳定）；
   * 2. 再跑固定迭代次数的斥力松弛，把过近的星球推开、依赖连线收敛到理想长度，
   *    避免节点扎堆重叠。不引入任何物理引擎，迭代结束后星球稳定落位（无持续模拟）。
   * @param {Array} nodes 节点列表
   * @param {Array} [links] 依赖连线列表（可省略，省略时只做斥力展开）
   */
  /**
   * 阶段九 · 布局与相机自适应参数（单点计算，布局/尺寸/相机三处共用，避免口径不一致）。
   * @param {number} n 节点数
   */
  function computeLayoutParams(n) {
    var count = Math.max(1, Number(n) || 0);
    // 目标半径 = 22 * sqrt(n / 14)，上限 46；n=14 时恰好 22，与历史口径一致
    var targetRadius = Math.min(46, 22 * Math.sqrt(count / 14));
    // MIN_SEP 分档：n ≤ 30 → 7.2；30~80 → 6.8；> 80 → 5.4
    var minSep = count <= 30 ? 7.2 : (count <= 80 ? 6.8 : 5.4);
    // 星球尺寸整体系数与 MIN_SEP 分档对齐，避免大包球体过密
    var sizeFactor = count <= 30 ? 1.0 : (count <= 80 ? 0.9 : 0.8);
    var sphereRadius = Math.max(1, targetRadius - minSep);
    // 相机默认视距 = 46 * (目标半径 / 22)，上限 110
    var cameraDistance = Math.min(LIMITS.DEFAULT_CAMERA_DISTANCE_MAX,
      LIMITS.DEFAULT_CAMERA_DISTANCE * (targetRadius / 22));
    return {
      targetRadius: targetRadius,
      minSep: minSep,
      sphereRadius: sphereRadius,
      sizeFactor: sizeFactor,
      cameraDistance: cameraDistance
    };
  }

  /** 统计两两距离低于 minSep 的违例点对（供收敛判断与回归断言复用） */
  function countMinDistanceViolations(positions, minSep) {
    var ids = [];
    for (var key in positions) ids.push(key);
    var n = ids.length;
    var total = n * (n - 1) / 2;
    var violations = 0;
    for (var i = 0; i < n; i++) {
      var pa = positions[ids[i]];
      for (var j = i + 1; j < n; j++) {
        var pb = positions[ids[j]];
        var dx = pb.x - pa.x;
        var dy = pb.y - pa.y;
        var dz = pb.z - pa.z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) < minSep) violations += 1;
      }
    }
    return { total: total, violations: violations, ratio: total > 0 ? violations / total : 0 };
  }

  function measureMinDistance(positions, minSep) {
    return countMinDistanceViolations(positions, minSep);
  }

  /**
   * 斐波那契球面布局 + 轻量斥力松弛（阶段九自适应版）：
   * 1. 目标半径 / MIN_SEP / 球面半径 / 尺寸系数由 computeLayoutParams 按 n 自适应；
   * 2. 确定性斐波那契球面初始落位（无 Math.random，连续两次布局坐标严格一致）；
   * 3. 固定迭代斥力松弛把过近星球推开、依赖连线收敛到理想长度；
   * 4. 收敛：违例点对 > 5% 时把目标半径放大 10% 重算，最多 2 次，之后再做最多 8 轮纯斥力分离补算，
   *    仍不达标 console.warn 不阻塞。
   */
  function computeLayout(nodes, links) {
    var total = nodes.length;
    var params = computeLayoutParams(total);
    var minSep = params.minSep;
    var targetRadius = params.targetRadius;
    var golden = Math.PI * (3 - Math.sqrt(5));
    var sphereRadius = params.sphereRadius;

    var map = Object.create(null);
    for (var i = 0; i < total; i++) {
      var y = total === 1 ? 0 : 1 - (i / (total - 1)) * 2;
      var ring = Math.sqrt(Math.max(0, 1 - y * y));
      var theta = golden * i;
      // 轻微半径扰动，避免视觉上过度规则；扰动只依赖下标，保证可复现
      var jitter = 0.88 + ((i * 37) % 23) / 23 * 0.3;
      var radius = sphereRadius * jitter;
      map[nodes[i].id] = new THREE.Vector3(
        Math.cos(theta) * ring * radius,
        y * radius,
        Math.sin(theta) * ring * radius
      );
    }

    // 收敛重试：违例超 5% 就放大目标半径 10% 重算，重试次数写死上限 2
    var maxRetries = 2;
    var retries = 0;
    while (true) {
      relaxLayout(map, links, minSep, targetRadius);
      var stats = countMinDistanceViolations(map, minSep);
      if (stats.ratio <= 0.05 || retries >= maxRetries) {
        break;
      }
      targetRadius = Math.min(46, targetRadius * 1.1);
      retries += 1;
    }

    // 阶段5：依赖密集时引力会把节点拽回彼此，纯斥力补算只推开、不拉近
    for (var sepPass = 0; sepPass < 8; sepPass++) {
      var sepStats = countMinDistanceViolations(map, minSep);
      if (sepStats.ratio <= 0.05) break;
      relaxSeparationOnly(map, minSep, targetRadius);
    }

    // 告警口径对齐最终结果：只有补算后仍不达标才提示（避免出现"已修复却仍报黄字"）
    var finalStats = countMinDistanceViolations(map, minSep);
    if (finalStats.ratio > 0.05) {
      try {
        console.warn('[知识星图] 布局最小间距达标率 ' + Math.round((1 - finalStats.ratio) * 100) +
          '% 仍低于 95%，已按上限重试 ' + retries + ' 次并完成分离补算，继续渲染。');
      } catch (err) { /* ignore */ }
    }
    return map;
  }

  /**
   * 阶段5 · 纯斥力分离补算（只推开、不拉近）：
   * 引力会把依赖密集的节点重新拽近，这里在收敛后单独做若干轮排斥，
   * 每轮力度线性衰减，结束后统一做半径约束与 NaN 防护，保证确定性。
   */
  function relaxSeparationOnly(positions, minSep, maxRadius) {
    var ids = [];
    for (var k in positions) ids.push(k);
    var n = ids.length;
    for (var it = 0; it < 24; it++) {
      var damp = 1 - (it / 24) * 0.7;
      for (var i = 0; i < n; i++) {
        var pa = positions[ids[i]];
        for (var j = i + 1; j < n; j++) {
          var pb = positions[ids[j]];
          var dx = pb.x - pa.x, dy = pb.y - pa.y, dz = pb.z - pa.z;
          var d2 = dx * dx + dy * dy + dz * dz;
          var dist = Math.sqrt(d2) || 0.0001;
          if (dist >= minSep) continue;
          var push = ((minSep - dist) / dist) * 0.6 * damp;
          var mx = dx * push * 0.5, my = dy * push * 0.5, mz = dz * push * 0.5;
          pa.x -= mx; pa.y -= my; pa.z -= mz;
          pb.x += mx; pb.y += my; pb.z += mz;
        }
      }
      for (var m = 0; m < n; m++) {
        var p = positions[ids[m]];
        if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) { p.set(0, 0, 0); }
        var L = p.length();
        if (L > maxRadius) p.multiplyScalar(maxRadius / L);
      }
    }
  }

  /**
   * 轻量斥力布局松弛（阶段三，性能安全）：
   * - 斥力：两两间距小于最小间距时相互推开，消除扎堆重叠；
   * - 引力：依赖连线两端向理想长度收敛，保持图谱结构可读；
   * - 约束：全部位置收敛在半径上限内，任何 NaN / 非法值立即回落到球面安全位置。
   * 复杂度 O(迭代次数 × 节点数²)，节点数在硬上限内开销可接受；
   * 固定迭代次数后布局结束，不占用任何逐帧计算资源（稳定落位）。
   */
  function relaxLayout(positions, links, minSep, maxRadius) {
    var ids = [];
    for (var key in positions) ids.push(key);
    var n = ids.length;
    if (n < 2) return;

    var MIN_SEP = minSep;   // 星球最小间距（含光晕视觉半径），低于此值相互排斥
    var REST_LEN = 11.0;    // 依赖连线的理想长度
    var MAX_RADIUS = maxRadius; // 收敛半径上限（配合动态默认视距保证全景可见）
    var ITERATIONS = n <= 16 ? 90 : 70;
    var CULL_DIST_SQ = 900; // 间距超过 30 的点对跳过斥力计算（剪枝）

    var linkPairs = [];
    if (Array.isArray(links)) {
      for (var li = 0; li < links.length; li++) {
        var link = links[li];
        if (!link) continue;
        var a = positions[link.source];
        var b = positions[link.target];
        if (a && b && a !== b) linkPairs.push([a, b]);
      }
    }

    for (var it = 0; it < ITERATIONS; it++) {
      // 前期力度大、后期收敛，避免末期抖动
      var damp = 1 - (it / ITERATIONS) * 0.85;

      // 斥力：过近点对相互推开
      for (var i = 0; i < n; i++) {
        var pa = positions[ids[i]];
        for (var j = i + 1; j < n; j++) {
          var pb = positions[ids[j]];
          var dx = pb.x - pa.x;
          var dy = pb.y - pa.y;
          var dz = pb.z - pa.z;
          var d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > CULL_DIST_SQ) continue;
          var dist = Math.sqrt(d2) || 0.0001;
          if (dist >= MIN_SEP) continue;

          var push = ((MIN_SEP - dist) / dist) * 0.5 * damp;
          var mx = dx * push * 0.5;
          var my = dy * push * 0.5;
          var mz = dz * push * 0.5;
          pa.x -= mx; pa.y -= my; pa.z -= mz;
          pb.x += mx; pb.y += my; pb.z += mz;
        }
      }

      // 引力：依赖连线向理想长度收敛
      for (var k = 0; k < linkPairs.length; k++) {
        var pair = linkPairs[k];
        var pa2 = pair[0];
        var pb2 = pair[1];
        var vx = pb2.x - pa2.x;
        var vy = pb2.y - pa2.y;
        var vz = pb2.z - pa2.z;
        var len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 0.0001;
        if (len <= REST_LEN) continue;
        var pull = ((len - REST_LEN) / len) * 0.08 * damp;
        var gx = vx * pull * 0.5;
        var gy = vy * pull * 0.5;
        var gz = vz * pull * 0.5;
        pa2.x += gx; pa2.y += gy; pa2.z += gz;
        pb2.x -= gx; pb2.y -= gy; pb2.z -= gz;
      }

      // 约束：半径收敛 + NaN 防护（任何非法值立即回落，绝不让坏数据进渲染管线）
      for (var m = 0; m < n; m++) {
        var p = positions[ids[m]];
        if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.z)) {
          p.set(0, 0, 0);
        }
        var len2 = p.length();
        if (len2 > MAX_RADIUS) {
          p.multiplyScalar(MAX_RADIUS / len2);
        } else if (len2 < 2) {
          // 过度收缩的点回到默认球面，避免塌缩到原点
          p.set(0, 12.5, 0);
        }
      }
    }
  }

  /* ------------------------- 构建 ------------------------- */

  /* ===================== 阶段八 · 星球表面程序化质感 =====================
     视觉层次自上而下：
       1. 星球本体（MeshStandardMaterial + 程序化表面纹理 map）——岩石 / 云层质感；
       2. 光晕（Sprite，按掌握状态着色）——状态识别；
       3. 大气层（略大的背面球壳，加色混合）——行星边缘的散射光，是"像星球"的关键；
       4. 已掌握光环（RingGeometry，仅 master）——成就标识。
     所有纹理 / 几何均缓存复用，禁止每节点新建、禁止每帧重建。 */

  /** 字符串 → 32 位种子（FNV-1a），保证同一节点每次生成的纹理完全一致 */
  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /** 确定性伪随机数发生器（mulberry32）：同一 seed 产出同一序列，保证纹理可复现 */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rgbFromHex(hex) {
    return { r: (hex >> 16) & 255, g: (hex >> 8) & 255, b: hex & 255 };
  }

  /** 同色系明暗缩放（只改亮度不改色相）：factor > 1 变亮，< 1 变暗 */
  function shadeRgb(rgb, factor) {
    return {
      r: Math.max(0, Math.min(255, Math.round(rgb.r * factor))),
      g: Math.max(0, Math.min(255, Math.round(rgb.g * factor))),
      b: Math.max(0, Math.min(255, Math.round(rgb.b * factor)))
    };
  }

  function cssRgb(rgb, alpha) {
    if (alpha === undefined) return 'rgb(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ')';
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + alpha + ')';
  }

  /**
   * 程序化生成星球表面纹理（离屏 Canvas，384×192，等距圆柱投影）。
   * 三层叠加：① 底噪圆斑 ② 纬向明暗色带 ③ 细颗粒噪点，
   * 全部颜色由分类色派生（同色系明暗变化），不引入第二种色相。
   * @param {number} baseColorHex 分类色（0xRRGGBB）
   * @param {number} seed 随机种子（由节点 id 派生）
   * @returns {THREE.CanvasTexture}
   */
  function makePlanetTexture(baseColorHex, seed, width, height) {
    var w = width;
    var h = height;

    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    var rnd = mulberry32(seed >>> 0);
    var base = rgbFromHex(baseColorHex);
    var i;

    // 底色：同色系略暗的基调，避免大面积纯色
    ctx.fillStyle = cssRgb(shadeRgb(base, 0.86));
    ctx.fillRect(0, 0, w, h);

    // ① 底噪：多层随机圆斑，透明度 0.10~0.28，形成高低起伏的地貌感
    var blobCount = 70 + Math.floor(rnd() * 50);
    for (i = 0; i < blobCount; i++) {
      var cx = rnd() * w;
      var cy = rnd() * h;
      var radius = 4 + rnd() * 16;
      // 明暗二选一，亮度系数落在 0.78~1.22 的同色系区间
      var blobFactor = 0.78 + rnd() * 0.44;
      ctx.globalAlpha = 0.10 + rnd() * 0.18;
      ctx.fillStyle = cssRgb(shadeRgb(base, blobFactor));
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // ② 色带：沿垂直方向 3~5 条明暗带，模拟纬向云带
    var bandCount = 3 + Math.floor(rnd() * 3);
    var bandHeight = h / bandCount;
    for (i = 0; i < bandCount; i++) {
      // 相邻带交替偏亮 / 偏暗，再叠加随机扰动，避免机械重复
      var bandFactor = (i % 2 === 0 ? 0.85 : 1.15) + (rnd() - 0.5) * 0.10; // 色带明暗差 ±15%
      ctx.globalAlpha = 0.14 + rnd() * 0.10;
      ctx.fillStyle = cssRgb(shadeRgb(base, bandFactor));
      // 每条带上下各溢出 1px，避免缩放采样时出现缝线
      ctx.fillRect(0, i * bandHeight - 1, w, bandHeight + 2);
    }

    // ③ 细颗粒：轻微噪点，打散色带与底噪的平滑过渡
    var grainCount = Math.floor((w * h) / 28);
    for (i = 0; i < grainCount; i++) {
      var grainFactor = rnd() < 0.5 ? 0.75 : 1.25;
      ctx.globalAlpha = 0.03 + rnd() * 0.04;
      ctx.fillStyle = cssRgb(shadeRgb(base, grainFactor));
      ctx.fillRect(rnd() * w, rnd() * h, 1, 1);
    }
    ctx.globalAlpha = 1;

    var texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    if (THREE.SRGBColorSpace !== undefined) {
      texture.colorSpace = THREE.SRGBColorSpace;
    }
    texture.needsUpdate = true;
    return texture;
  }

  /** 阶段九：单张纹理估算字节 = 原始 RGBA × mipmap 系数 1.33（三件套完整 mipmap 链 ≈ 4/3） */
  function textureByteSize(w, h) {
    return Math.round(w * h * 4 * 1.33);
  }

  /** 按「分类色 + seed % 2」缓存纹理：跨加载复用；差异由倾角与自转补偿 */
  function getPlanetTexture(baseColorHex, seed) {
    var key = baseColorHex + ':' + (seed % 2);
    var cached = state.textureCache[key];
    if (cached) return cached;

    var VIS = CONFIG.VISUAL;
    var w = VIS.PLANET_TEXTURE_WIDTH;
    var h = VIS.PLANET_TEXTURE_HEIGHT;
    // 阶段九：缓存估算超 12MB 自动回落 256×128（只降本张及后续，不重建已有）
    if (!state.textureFallback && state.textureBytes + textureByteSize(w, h) > VIS.PLANET_TEXTURE_BYTES_LIMIT) {
      state.textureFallback = true;
      try {
        console.warn('[知识星图] 纹理缓存预估 ' +
          (Math.round(state.textureBytes / 1024 / 1024 * 10) / 10) + 'MB 即将超 ' +
          (VIS.PLANET_TEXTURE_BYTES_LIMIT / 1024 / 1024) + 'MB，已自动回落 256×128。');
      } catch (err) { /* ignore */ }
    }
    if (state.textureFallback) {
      w = VIS.PLANET_TEXTURE_FALLBACK_WIDTH;
      h = VIS.PLANET_TEXTURE_FALLBACK_HEIGHT;
    }

    var texture = makePlanetTexture(baseColorHex, seed, w, h);
    state.textureCache[key] = texture;
    state.textureBytes += textureByteSize(w, h);
    return texture;
  }

  /** 阶段九：打印视觉统计（固定格式，供验收复制）：分类数 / 纹理张数 / 含 mipmap 估算显存 / 回落 / 分辨率 */
  function logTextureStats() {
    try {
      var count = 0;
      for (var key in state.textureCache) count += 1;
      var mb = Math.round(state.textureBytes / 1024 / 1024 * 10) / 10;
      var VIS = CONFIG.VISUAL;
      var resolution = state.textureFallback
        ? (VIS.PLANET_TEXTURE_FALLBACK_WIDTH + 'x' + VIS.PLANET_TEXTURE_FALLBACK_HEIGHT)
        : (VIS.PLANET_TEXTURE_WIDTH + 'x' + VIS.PLANET_TEXTURE_HEIGHT);
      console.log('[视觉统计] 分类数=' + state.categoryCount +
        ' 纹理张数=' + count +
        ' 估算显存=' + mb + 'MB' +
        ' 回落=' + (state.textureFallback ? '是' : '否') +
        ' 分辨率=' + resolution);
    } catch (err) { /* ignore */ }
  }

  /** 已掌握光环共享几何：内 1.35 / 外 1.5（单位尺度），所有 master 节点复用同一份 */
  function ensureRingGeometry() {
    if (state.ringGeo) return state.ringGeo;
    var VIS = CONFIG.VISUAL;
    state.ringGeo = new THREE.RingGeometry(VIS.PLANET_RING_INNER, VIS.PLANET_RING_OUTER, 48);
    return state.ringGeo;
  }

  function buildNodes(pack, positions) {
    // 阶段九：与包无关的确定性配色（分类名哈希），不再用分类白名单
    var palette = buildPalette(pack.nodes);
    var categoryNames = [];
    for (var ck in palette) categoryNames.push(ck);
    state.categoryCount = categoryNames.length; // 供视觉统计输出
    var glowTexture = state.sceneApi.getGlowTexture();
    var VIS = CONFIG.VISUAL;
    var STATUS = CONFIG.STATUS;

    // 阶段九：包内尺寸归一化 —— 先求包内 weight min/max（缺失 weight 按难度折算），
    // 再映射尺寸；min == max 时取中位，杜绝 NaN
    var nodeWeights = [];
    for (var w = 0; w < pack.nodes.length; w++) {
      var wn = pack.nodes[w];
      var wv = (typeof wn.weight === 'number' && isFinite(wn.weight))
        ? wn.weight
        : ((wn.difficulty || 3) * 20);
      nodeWeights.push(U.clamp(wv, LIMITS.MIN_WEIGHT, LIMITS.MAX_WEIGHT, LIMITS.MIN_WEIGHT));
    }
    var wMin = LIMITS.MAX_WEIGHT;
    var wMax = LIMITS.MIN_WEIGHT;
    for (var mm = 0; mm < nodeWeights.length; mm++) {
      if (nodeWeights[mm] < wMin) wMin = nodeWeights[mm];
      if (nodeWeights[mm] > wMax) wMax = nodeWeights[mm];
    }
    var sizeFactor = computeLayoutParams(pack.nodes.length).sizeFactor;

    for (var i = 0; i < pack.nodes.length; i++) {
      var node = pack.nodes[i];
      var position = positions[node.id];
      if (!position) continue;

      var color = categoryColorHex(palette, node.category);

      // 阶段八：由节点 id 派生固定 seed，决定纹理细节与自转轴倾角（同一节点每次完全一致）
      var seed = hashSeed(String(node.id));
      var tilt = VIS.PLANET_TILT_MIN + (seed / 0xFFFFFFFF) * (VIS.PLANET_TILT_MAX - VIS.PLANET_TILT_MIN);

      // 阶段九：包内归一化（0 = 包内最低权重，1 = 包内最高权重），min == max 取中位 0.5，
      // 最终尺寸再乘包级尺寸系数（1.0 / 0.9 / 0.8），不修改原型常量
      var weightRatio = (wMax > wMin) ? (nodeWeights[i] - wMin) / (wMax - wMin) : 0.5;
      var baseScale = (VIS.NODE_BASE_SCALE_MIN + weightRatio * VIS.NODE_BASE_SCALE_RANGE) * sizeFactor;

      // 阶段三：星球本体按分组标签着色，光晕按掌握状态着色（三种状态明显区分）
      var glowColor = STATUS_GLOW[node.status] || color;

      // 阶段七 A3：权重越高越光滑、自发光越强；低权重偏粗糙哑光
      var roughness = VIS.NODE_ROUGHNESS_BASE + (1 - weightRatio) * VIS.NODE_ROUGHNESS_RANGE;
      var emissiveIntensity = VIS.NODE_EMISSIVE_BASE + weightRatio * VIS.NODE_EMISSIVE_RANGE;
      // 阶段七 A4：已掌握额外提亮自发光（只调参数，不新增对象）
      if (node.status === STATUS.MASTER) {
        emissiveIntensity *= VIS.NODE_MASTER_EMISSIVE_FACTOR;
      }

      // 阶段八：map 与 color 相乘 —— color 保留整体色调，map 提供同色系明暗细节。
      // 阶段1.5：复用同一张缓存纹理作 bumpMap（getPlanetTexture 按 key 缓存，不会另建 canvas），
      // 配合哑光 roughness 与低金属度，让色带凹凸在哑光表面显现，而不是靠高光反射。
      var planetTexture = getPlanetTexture(color, seed);
      var material = new THREE.MeshStandardMaterial({
        color: color,
        map: planetTexture,
        bumpMap: planetTexture,
        bumpScale: VIS.NODE_BUMP_SCALE,
        roughness: roughness,
        metalness: VIS.NODE_METALNESS,
        emissive: color,
        emissiveIntensity: emissiveIntensity
      });

      var mesh = new THREE.Mesh(state.sphereGeo, material);
      mesh.name = 'node:' + node.id;
      mesh.userData.nodeId = node.id;
      mesh.position.copy(position);
      // 阶段八：固定倾角，避免所有星球纹理正对镜头（由 seed 决定 0.12~0.2 弧度）
      mesh.rotation.x = tilt;
      // 阶段七 A4：未掌握星球视觉上略收小（只改 mesh.scale，entry.baseScale 仍保留原值供高亮动画）
      var visualScale = node.status === STATUS.NOT_MASTER
        ? baseScale * VIS.NODE_NOT_MASTER_SCALE
        : baseScale;
      mesh.scale.setScalar(visualScale);
      state.group.add(mesh);

      // 阶段八 · 大气层：略大于本体的背面球壳 + 加色混合，模拟行星边缘散射光。
      // 复用共享球体几何；仅新增独立材质（便于逐节点释放）；不透明度按掌握状态分级。
      var atmosphereOpacity = VIS.PLANET_ATMOSPHERE_OPACITY[node.status];
      if (typeof atmosphereOpacity !== 'number') atmosphereOpacity = VIS.PLANET_ATMOSPHERE_OPACITY.not_master;
      var atmosphereMaterial = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: atmosphereOpacity,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var atmosphere = new THREE.Mesh(state.sphereGeo, atmosphereMaterial);
      atmosphere.name = 'atmo:' + node.id;
      atmosphere.position.copy(position);
      atmosphere.scale.setScalar(visualScale * VIS.PLANET_ATMOSPHERE_SCALE);
      atmosphere.rotation.x = tilt;
      state.group.add(atmosphere);

      // 阶段八 · 已掌握光环：仅 master 节点添加，共享 RingGeometry，按 baseScale 缩放。
      // 光环平面默认垂直镜头（法线 +Z），绕 X 轴转 -90° 放平到赤道面，再叠加 0.35 弧度倾角。
      var ring = null;
      var ringMaterial = null;
      if (node.status === STATUS.MASTER) {
        ringMaterial = new THREE.MeshBasicMaterial({
          color: STATUS_GLOW.master,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        ring = new THREE.Mesh(ensureRingGeometry(), ringMaterial);
        ring.name = 'ring:' + node.id;
        ring.position.copy(position);
        ring.scale.setScalar(baseScale);
        ring.rotation.x = -Math.PI / 2 + VIS.PLANET_RING_TILT;
        state.group.add(ring);
      }

      // 阶段七 A2：光晕尺寸随权重放大（3.2~5.0 倍），权重越大越淡越锐
      var glowOpacity = VIS.NODE_GLOW_OPACITY_BASE - weightRatio * VIS.NODE_GLOW_OPACITY_RANGE;
      // 阶段七 A4：已掌握光晕额外提亮，强化状态区分
      if (node.status === STATUS.MASTER) {
        glowOpacity += VIS.NODE_MASTER_GLOW_BONUS;
      }

      // 外层光晕：使用共享贴图，单独材质便于按节点释放；颜色代表掌握状态
      var glowMaterial = new THREE.SpriteMaterial({
        map: glowTexture,
        color: glowColor,
        transparent: true,
        opacity: glowOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      var glow = new THREE.Sprite(glowMaterial);
      glow.position.copy(position);
      glow.scale.setScalar(baseScale * (VIS.NODE_GLOW_SCALE_MIN + weightRatio * VIS.NODE_GLOW_SCALE_RANGE));
      state.group.add(glow);

      var entry = {
        data: node,
        mesh: mesh,
        glow: glow,
        material: material,
        glowMaterial: glowMaterial,
        atmosphere: atmosphere,           // 阶段八：大气层（共享几何，独立材质）
        atmosphereMaterial: atmosphereMaterial,
        ring: ring,                       // 阶段八：已掌握光环（仅 master，可能为 null）
        ringMaterial: ringMaterial,
        baseScale: baseScale,
        radiusScale: baseScale,
        hovered: false
      };
      state.entries.push(entry);
      state.entriesById[node.id] = entry;
    }
  }

  function buildLinks(pack, positions) {
    var links = Array.isArray(pack.links) ? pack.links : [];
    if (links.length === 0) return;

    var array = new Float32Array(links.length * 6);
    var count = 0;
    var flowLinks = [];
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var a = positions[link.source];
      var b = positions[link.target];
      if (!a || !b) continue;
      array[count * 6] = a.x;
      array[count * 6 + 1] = a.y;
      array[count * 6 + 2] = a.z;
      array[count * 6 + 3] = b.x;
      array[count * 6 + 4] = b.y;
      array[count * 6 + 5] = b.z;
      // 阶段三：为每条连线记录端点与流光参数（速度 / 相位只依赖下标，保证可复现）
      flowLinks.push({
        ax: a.x, ay: a.y, az: a.z,
        bx: b.x, by: b.y, bz: b.z,
        offset: ((i * 53) % 17) / 17,
        speed: 0.08 + ((i * 29) % 11) / 11 * 0.07
      });
      count += 1;
    }
    if (count === 0) return;

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(array.subarray(0, count * 6), 3));
    var material = new THREE.LineBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.26,
      depthWrite: false
    });
    var line = new THREE.LineSegments(geometry, material);
    line.name = 'knowledge-links';
    line.frustumCulled = false;
    state.group.add(line);
    state.line = line;

    buildFlowParticles(flowLinks);
  }

  /**
   * 阶段三：连线流光粒子（柔和流光动画的实现体）。
   * 每条连线一枚小光点沿连线匀速移动，加色混合形成柔和流光；
   * 每帧只更新一个顶点缓冲（连线 ≤ 数百条），开销极低；
   * 性能模式下整体隐藏（可见性开关，零计算），背景粒子削减逻辑仍由 Scene 层负责。
   */
  function buildFlowParticles(flowLinks) {
    try {
      var total = flowLinks.length;
      var positions = new Float32Array(total * 3);
      var geometry = new THREE.BufferGeometry();
      var attr = new THREE.BufferAttribute(positions, 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('position', attr);

      var material = new THREE.PointsMaterial({
        size: 1.5,
        map: state.sceneApi.getGlowTexture(),
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true
      });

      var points = new THREE.Points(geometry, material);
      points.name = 'knowledge-link-flow';
      points.frustumCulled = false;
      state.group.add(points);

      state.flow = {
        points: points,
        geometry: geometry,
        material: material,
        attr: attr,
        links: flowLinks
      };
    } catch (err) {
      E.report('flow-build', err);
      disposeFlow();
    }
  }

  /** 流光逐帧推进：性能模式下一键关闭（隐藏 + 跳过计算），恢复高画质后自动续播 */
  function updateFlow(dt, ts) {
    var flow = state.flow;
    if (!flow || !flow.points) return;

    // 性能模式轮询（一次函数调用，开销可忽略）：开启时隐藏流光并跳过顶点更新
    var perfOff = state.sceneApi && typeof state.sceneApi.isPerformanceMode === 'function'
      ? state.sceneApi.isPerformanceMode()
      : false;
    if (flow.points.visible !== !perfOff) flow.points.visible = !perfOff;
    if (perfOff) return;

    try {
      var arr = flow.attr.array;
      for (var i = 0; i < flow.links.length; i++) {
        var link = flow.links[i];
        // 时间驱动相位，速度/相位各不相同，形成错落的流光节奏
        var t = (ts * 0.0001 * link.speed + link.offset) % 1;
        arr[i * 3] = link.ax + (link.bx - link.ax) * t;
        arr[i * 3 + 1] = link.ay + (link.by - link.ay) * t;
        arr[i * 3 + 2] = link.az + (link.bz - link.az) * t;
      }
      flow.attr.needsUpdate = true;
    } catch (err) {
      E.report('flow-update', err);
      disposeFlow(); // 流光属于装饰层，异常时直接摘除，不影响连线与节点渲染
    }
  }

  /** 销毁流光粒子（清场 / 异常摘除共用，逐项释放几何与材质） */
  function disposeFlow() {
    var flow = state.flow;
    if (!flow) return;
    try {
      if (flow.points && state.group) state.group.remove(flow.points);
      if (flow.geometry) flow.geometry.dispose();
      if (flow.material) flow.material.dispose();
    } catch (err) {
      E.report('flow-dispose', err);
    }
    state.flow = null;
  }

  /**
   * 阶段八：星球自转 + 已掌握光环反向旋转（复用场景帧回调，不新开 rAF）。
   * - 自转：rotation.y 每帧缓慢累加（约 0.0006 弧度），性能模式减半；
   * - 大气层与本体同步自转，避免球壳纹理/光照错位；
   * - 光环：rotation.z 反向缓慢旋转，性能模式减半；
   * - 隐藏节点直接跳过，零额外开销。
   */
  function updatePlanetMotion() {
    var entries = state.entries;
    if (entries.length === 0) return;

    var perfOff = state.sceneApi && typeof state.sceneApi.isPerformanceMode === 'function'
      ? state.sceneApi.isPerformanceMode()
      : false;
    var spin = CONFIG.VISUAL.PLANET_SPIN_SPEED * (perfOff ? 0.5 : 1);
    var ringSpin = CONFIG.VISUAL.PLANET_RING_SPIN * (perfOff ? 0.5 : 1);

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (entry.hidden) continue;
      entry.mesh.rotation.y += spin;
      if (entry.atmosphere) entry.atmosphere.rotation.y += spin;
      if (entry.ring) entry.ring.rotation.z -= ringSpin;
    }
  }

  function buildLabels(pack) {
    var layer = document.getElementById('label-layer');
    if (!layer) return;

    var limit = Math.min(pack.nodes.length, LIMITS.MAX_LABELS);
    for (var i = 0; i < limit; i++) {
      var node = pack.nodes[i];
      var el = document.createElement('div');
      // 阶段三：标签按掌握状态着色（st-master / st-consolidate / st-not_master）
      el.className = 'node-label st-' + (node.status || 'not_master');
      el.dataset.nodeId = node.id;
      el.textContent = node.name;
      layer.appendChild(el);
      state.labels.push({ el: el, nodeId: node.id });
      state.labelById[node.id] = el;
    }
  }

  /* ------------------------- 标签投影 ------------------------- */

  function updateLabels(dt) {
    if (state.labels.length === 0) return;

    state.labelAccum += dt;
    if (state.labelAccum < 1 / 30) return; // 标签刷新限制到约 30fps，降低 DOM 压力
    state.labelAccum = 0;

    var layer = document.getElementById('label-layer');
    if (!layer) return;
    var width = layer.clientWidth;
    var height = layer.clientHeight;
    if (width < 1 || height < 1) return;

    // 背面标签剔除：只显示朝向相机半球的节点标签，避免正反面标签重叠成一团
    var camera = state.sceneApi.getCamera ? state.sceneApi.getCamera() : null;
    var camX = camera ? camera.position.x : 0;
    var camY = camera ? camera.position.y : 0;
    var camZ = camera ? camera.position.z : 0;
    var camLen = Math.sqrt(camX * camX + camY * camY + camZ * camZ);
    var cullBack = camLen > 15;

    for (var i = 0; i < state.labels.length; i++) {
      var item = state.labels[i];
      var entry = state.entriesById[item.nodeId];
      if (!entry) {
        item.el.style.opacity = '0';
        continue;
      }

      // 阶段二：分组隐藏的节点标签强制不可见，投影循环不得恢复其透明度
      if (entry.hidden) {
        item.el.style.opacity = '0';
        continue;
      }

      var pos = entry.mesh.position;
      if (cullBack) {
        var nodeLen = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z) || 1;
        var facing = (pos.x * camX + pos.y * camY + pos.z * camZ) / (nodeLen * camLen);
        if (facing < 0.02) {
          item.el.style.opacity = '0';
          continue;
        }
      }

      var p = state.sceneApi.project(pos, state.projectOut);
      if (!p.visible || p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) {
        item.el.style.opacity = '0';
        continue;
      }
      item.el.style.opacity = '1';
      item.el.style.transform =
        'translate(' + p.x.toFixed(1) + 'px, ' + p.y.toFixed(1) + 'px) translate(-50%, -140%)';
    }
  }

  /* ------------------------- 交互辅助 ------------------------- */

  function setHover(nodeId) {
    var id = nodeId || null;
    for (var i = 0; i < state.entries.length; i++) {
      var entry = state.entries[i];
      var on = entry.data.id === id;
      if (entry.hovered === on) continue;
      entry.hovered = on;
      entry.mesh.scale.setScalar(on ? entry.baseScale * 1.07 : entry.baseScale);
      entry.material.emissiveIntensity = on ? 0.45 : 0.18;
      var label = state.labelById[entry.data.id];
      if (label) {
        if (on) label.classList.add('is-hovered');
        else label.classList.remove('is-hovered');
      }
    }
  }

  function getRelated(nodeId) {
    if (!state.currentPack || !state.currentPack.links) return [];
    var nameById = Object.create(null);
    for (var i = 0; i < state.currentPack.nodes.length; i++) {
      nameById[state.currentPack.nodes[i].id] = state.currentPack.nodes[i].name;
    }
    var result = [];
    var seen = Object.create(null);
    for (var j = 0; j < state.currentPack.links.length; j++) {
      var link = state.currentPack.links[j];
      var other = null;
      if (link.source === nodeId) other = link.target;
      else if (link.target === nodeId) other = link.source;
      if (other && nameById[other] && !seen[other]) {
        seen[other] = true;
        result.push(nameById[other]);
        if (result.length >= 8) break;
      }
    }
    return result;
  }

  /* ===================== 阶段三 · 第 4 项：路径查找 + 环检测 + 高亮跃迁动画 =====================
     - 依赖方向约定：pack.links 中 source → target 表示「source 依赖 target」，
       因此「前置依赖链路」= 从目标节点沿 source→target 方向向外回溯。
     - 全部逻辑 try-catch 收口，任何异常只上报不中断渲染；动画提供强制停止入口，防卡死在帧循环。 */

  var PATH_STEP_INTERVAL = 0.15;   // 高亮动画每个星球点亮间隔（秒）
  var PATH_MAX_RESULTS = 64;       // 单次回溯最多返回的完整链路数（防 DAG 高扇出组合爆炸）
  var PATH_DIM_OPACITY = 0.2;      // 非路径星球压暗后的不透明度
  var PATH_LIT_SCALE = 1.12;       // 已点亮星球的放大系数（跃迁视觉）
  var PATH_WARN_COLOR = 0xff6b6b;  // 环检测告警色（红）

  /**
   * 回溯指定知识点的全部前置依赖链路。
   * 边界条件：
   * 1. 无前置依赖（无出边）→ 返回 hasPrereq=false，由调用方提示「暂无依赖关系」，不强行遍历；
   * 2. 最大遍历深度 TRAVERSE_MAX_DEPTH（25，按链路节点数计）→ 达上限强制截断并标记 truncated；
   * 3. 环检测（迭代 DFS + 栈内标记）→ 命中闭环即标记相关节点为告警态、终止该分支并标记 cycleHit；
   * 4. 链路结果数封顶 PATH_MAX_RESULTS，防止高扇出 DAG 造成内存爆炸；
   * 5. 深度/环均不阻断其余分支，仍返回已回溯到的无环链路（供用户核对）。
   * @param {string} nodeId 目标知识点 id
   * @returns {{ok:boolean, hasPrereq:boolean, cycleHit:boolean, truncated:boolean,
   *            paths:Array<Array<string>>, cycleIds:Array<string>, maxDepth:number}}
   */
  function findPrerequisitePaths(nodeId) {
    var result = {
      ok: false, hasPrereq: false, cycleHit: false, truncated: false,
      paths: [], cycleIds: [], maxDepth: LIMITS.TRAVERSE_MAX_DEPTH
    };
    try {
      if (!state.currentPack) return result;
      var nodes = state.currentPack.nodes;
      var links = state.currentPack.links || [];
      var target = String(nodeId || '');

      var known = Object.create(null);
      for (var i = 0; i < nodes.length; i++) known[nodes[i].id] = true;
      if (!known[target]) return result; // 目标不存在：不视为异常，交由调用方判定

      // 依赖方向邻接表：adj[id] = 该节点依赖（前置）的 id 列表
      var adj = Object.create(null);
      for (var k = 0; k < nodes.length; k++) adj[nodes[k].id] = [];
      for (var j = 0; j < links.length; j++) {
        var l = links[j];
        if (l && known[l.source] && known[l.target]) adj[l.source].push(l.target);
      }

      var direct = adj[target] || [];
      result.hasPrereq = direct.length > 0;
      if (!result.hasPrereq) { result.ok = true; return result; }

      var onStack = Object.create(null); // 仅标记「当前回溯栈内」，用于环检测；回溯时复位，避免漏枚举
      var maxDepth = LIMITS.TRAVERSE_MAX_DEPTH;
      var cycleSeen = Object.create(null);

      var stack = [{ id: target, index: 0, depth: 1 }];
      onStack[target] = true;

      while (stack.length > 0) {
        var frame = stack[stack.length - 1];
        var neighbors = adj[frame.id] || [];

        if (frame.index >= neighbors.length) {
          // 该分支走到底：栈深 > 1 才算一条完整链路（起点自身不构成链路）
          if (stack.length > 1) {
            if (result.paths.length < PATH_MAX_RESULTS) {
              var chain = [];
              for (var s = 0; s < stack.length; s++) chain.push(stack[s].id);
              result.paths.push(chain);
            } else {
              result.truncated = true;
            }
          }
          onStack[frame.id] = false;
          stack.pop();
          continue;
        }

        var next = neighbors[frame.index];
        frame.index += 1;

        if (onStack[next]) {
          // 命中栈内节点：闭环 → 记录环上节点为告警态，终止该分支（不再深入）
          result.cycleHit = true;
          for (var ci = 0; ci < stack.length; ci++) {
            var cid = stack[ci].id;
            if (!cycleSeen[cid]) { cycleSeen[cid] = true; result.cycleIds.push(cid); }
          }
          continue;
        }

        if (frame.depth + 1 > maxDepth) {
          // 达到最大遍历深度：强制截断，不再深入
          result.truncated = true;
          continue;
        }

        onStack[next] = true;
        stack.push({ id: next, index: 0, depth: frame.depth + 1 });
      }

      result.ok = true;
      return result;
    } catch (err) {
      E.report('path-find', err);
      result.ok = false;
      return result;
    }
  }

  /**
   * 生成高亮「点亮序列」：从目标节点出发做 BFS 层序遍历。
   * 顺序 = 目标 → 第一层前置 → 第二层前置 → …，形成从目标向外扩散的「跃迁」节奏。
   * 边界条件：visited 去重天然终止（无环死循环风险），序列长度封顶于节点总数。
   * @param {string} nodeId 目标知识点 id
   * @returns {Array<string>} 有序的点亮节点 id 列表
   */
  function buildPathSequence(nodeId) {
    var seq = [];
    try {
      if (!state.currentPack) return seq;
      var nodes = state.currentPack.nodes;
      var links = state.currentPack.links || [];
      var target = String(nodeId || '');

      var known = Object.create(null);
      for (var i = 0; i < nodes.length; i++) known[nodes[i].id] = true;
      if (!known[target]) return seq;

      var adj = Object.create(null);
      for (var k = 0; k < nodes.length; k++) adj[nodes[k].id] = [];
      for (var j = 0; j < links.length; j++) {
        var l = links[j];
        if (l && known[l.source] && known[l.target]) adj[l.source].push(l.target);
      }

      var queue = [target];
      var visited = Object.create(null);
      visited[target] = true;
      var head = 0;
      while (head < queue.length && seq.length <= nodes.length) {
        var cur = queue[head];
        head += 1;
        seq.push(cur);
        var neighbors = adj[cur] || [];
        for (var n = 0; n < neighbors.length; n++) {
          var next = neighbors[n];
          if (!visited[next]) {
            visited[next] = true;
            queue.push(next);
          }
        }
      }
      return seq;
    } catch (err) {
      E.report('path-sequence', err);
      return [];
    }
  }

  /**
   * 回溯指定知识点的全部下游依赖链路（findPrerequisitePaths 的反向兜底版本）。
   * 依赖方向约定：links 的 source 依赖 target，故「下游」= 把 target→source 反向视为被依赖关系。
   * 边界条件与 findPrerequisitePaths 完全一致，仅 hasPrereq 换成 hasDependent，其余字段同名同义：
   * 1. 无下游依赖（无反向边）→ 返回 hasDependent=false，由调用方决定兜底提示；
   * 2. 最大遍历深度 TRAVERSE_MAX_DEPTH（按链路节点数计）→ 达上限强制截断并标记 truncated；
   * 3. 环检测（迭代 DFS + 栈内标记）→ 命中闭环即记录环上节点并标记 cycleHit；
   * 4. 链路结果数封顶 PATH_MAX_RESULTS，防止高扇出 DAG 造成内存爆炸；
   * 5. 深度/环均不阻断其余分支，仍返回已回溯到的无环链路（供用户核对）。
   * @param {string} nodeId 起点知识点 id
   * @returns {{ok:boolean, hasDependent:boolean, cycleHit:boolean, truncated:boolean,
   *            paths:Array<Array<string>>, cycleIds:Array<string>, maxDepth:number}}
   */
  function findDependentPaths(nodeId) {
    var result = {
      ok: false, hasDependent: false, cycleHit: false, truncated: false,
      paths: [], cycleIds: [], maxDepth: LIMITS.TRAVERSE_MAX_DEPTH
    };
    try {
      if (!state.currentPack) return result;
      var nodes = state.currentPack.nodes;
      var links = state.currentPack.links || [];
      var target = String(nodeId || '');

      var known = Object.create(null);
      for (var i = 0; i < nodes.length; i++) known[nodes[i].id] = true;
      if (!known[target]) return result; // 目标不存在：不视为异常，交由调用方判定

      // 反向邻接表：revAdj[id] = 依赖该 id 的下游节点 id 列表（links 的 target→source）
      var revAdj = Object.create(null);
      for (var k = 0; k < nodes.length; k++) revAdj[nodes[k].id] = [];
      for (var j = 0; j < links.length; j++) {
        var l = links[j];
        if (l && known[l.source] && known[l.target]) revAdj[l.target].push(l.source);
      }

      var direct = revAdj[target] || [];
      result.hasDependent = direct.length > 0;
      if (!result.hasDependent) { result.ok = true; return result; }

      var onStack = Object.create(null); // 仅标记「当前回溯栈内」，用于环检测；回溯时复位，避免漏枚举
      var maxDepth = LIMITS.TRAVERSE_MAX_DEPTH;
      var cycleSeen = Object.create(null);

      var stack = [{ id: target, index: 0, depth: 1 }];
      onStack[target] = true;

      while (stack.length > 0) {
        var frame = stack[stack.length - 1];
        var neighbors = revAdj[frame.id] || [];

        if (frame.index >= neighbors.length) {
          // 该分支走到底：栈深 > 1 才算一条完整链路（起点自身不构成链路）
          if (stack.length > 1) {
            if (result.paths.length < PATH_MAX_RESULTS) {
              var chain = [];
              for (var s = 0; s < stack.length; s++) chain.push(stack[s].id);
              result.paths.push(chain);
            } else {
              result.truncated = true;
            }
          }
          onStack[frame.id] = false;
          stack.pop();
          continue;
        }

        var next = neighbors[frame.index];
        frame.index += 1;

        if (onStack[next]) {
          // 命中栈内节点：闭环 → 记录环上节点为告警态，终止该分支（不再深入）
          result.cycleHit = true;
          for (var ci = 0; ci < stack.length; ci++) {
            var cid = stack[ci].id;
            if (!cycleSeen[cid]) { cycleSeen[cid] = true; result.cycleIds.push(cid); }
          }
          continue;
        }

        if (frame.depth + 1 > maxDepth) {
          // 达到最大遍历深度：强制截断，不再深入
          result.truncated = true;
          continue;
        }

        onStack[next] = true;
        stack.push({ id: next, index: 0, depth: frame.depth + 1 });
      }

      result.ok = true;
      return result;
    } catch (err) {
      E.report('path-find-dependent', err);
      result.ok = false;
      return result;
    }
  }

  /**
   * 生成下游高亮「点亮序列」：从起点节点出发沿反向邻接做 BFS 层序遍历。
   * 顺序 = 起点 → 第一层下游 → 第二层下游 → …，形成从起点向外扩散的「跃迁」节奏。
   * 边界条件：visited 去重天然终止（无环死循环风险），序列长度封顶于节点总数。
   * @param {string} nodeId 起点知识点 id
   * @returns {Array<string>} 去重后的有序点亮节点 id 列表（含起点）
   */
  function buildDependentSequence(nodeId) {
    var seq = [];
    try {
      if (!state.currentPack) return seq;
      var nodes = state.currentPack.nodes;
      var links = state.currentPack.links || [];
      var target = String(nodeId || '');

      var known = Object.create(null);
      for (var i = 0; i < nodes.length; i++) known[nodes[i].id] = true;
      if (!known[target]) return seq;

      var revAdj = Object.create(null);
      for (var k = 0; k < nodes.length; k++) revAdj[nodes[k].id] = [];
      for (var j = 0; j < links.length; j++) {
        var l = links[j];
        if (l && known[l.source] && known[l.target]) revAdj[l.target].push(l.source);
      }

      var queue = [target];
      var visited = Object.create(null);
      visited[target] = true;
      var head = 0;
      while (head < queue.length && seq.length <= nodes.length) {
        var cur = queue[head];
        head += 1;
        seq.push(cur);
        var neighbors = revAdj[cur] || [];
        for (var n = 0; n < neighbors.length; n++) {
          var next = neighbors[n];
          if (!visited[next]) {
            visited[next] = true;
            queue.push(next);
          }
        }
      }
      return seq;
    } catch (err) {
      E.report('path-sequence-dependent', err);
      return [];
    }
  }

  /* ------------------------- 高亮跃迁动画（视觉层） ------------------------- */

  /** 快照全部节点当前视觉状态（供停止/完成后精确还原，不残留任何着色改动） */
  function snapshotVisuals() {
    var snap = Object.create(null);
    for (var i = 0; i < state.entries.length; i++) {
      var e = state.entries[i];
      snap[e.data.id] = {
        emissiveHex: e.material.emissive.getHex(),
        emissiveIntensity: e.material.emissiveIntensity,
        opacity: e.material.opacity,
        transparent: !!e.material.transparent,
        depthWrite: e.material.depthWrite !== false,
        glowHex: e.glowMaterial.color.getHex(),
        glowOpacity: e.glowMaterial.opacity,
        scale: e.mesh.scale.x
      };
    }
    return snap;
  }

  /** 从快照精确还原单个节点的视觉状态 */
  function restoreVisuals(snap) {
    if (!snap) return;
    for (var i = 0; i < state.entries.length; i++) {
      var e = state.entries[i];
      var v = snap[e.data.id];
      if (!v) continue;
      e.material.emissive.setHex(v.emissiveHex);
      e.material.emissiveIntensity = v.emissiveIntensity;
      e.material.opacity = v.opacity;
      e.material.transparent = v.transparent;
      e.material.depthWrite = v.depthWrite;
      e.material.needsUpdate = true;
      e.glowMaterial.color.setHex(v.glowHex);
      e.glowMaterial.opacity = v.glowOpacity;
      e.mesh.scale.setScalar(v.scale);
    }
  }

  /** 压暗单个星球（非路径节点） */
  function applyDim(e) {
    e.material.transparent = true;
    e.material.opacity = PATH_DIM_OPACITY;
    e.material.depthWrite = false;
    e.material.emissiveIntensity = 0.05;
    e.material.needsUpdate = true;
    e.glowMaterial.opacity = 0.05;
  }

  /** 点亮单个星球（路径节点，保持分组色，放大 + 高自发光） */
  function applyLit(e) {
    e.material.transparent = false;
    e.material.opacity = 1;
    e.material.depthWrite = true;
    e.material.emissiveIntensity = 1.0;
    e.material.needsUpdate = true;
    e.glowMaterial.opacity = 0.95;
    e.mesh.scale.setScalar(e.baseScale * PATH_LIT_SCALE);
  }

  /** 告警态星球（环检测命中，红色高亮，突出「需手动修正」） */
  function applyWarn(e) {
    e.material.transparent = false;
    e.material.opacity = 1;
    e.material.depthWrite = true;
    e.material.emissive.setHex(PATH_WARN_COLOR);
    e.material.emissiveIntensity = 1.1;
    e.material.needsUpdate = true;
    e.glowMaterial.color.setHex(PATH_WARN_COLOR);
    e.glowMaterial.opacity = 0.95;
    e.mesh.scale.setScalar(e.baseScale * PATH_LIT_SCALE);
  }

  /**
   * 启动高亮跃迁动画（单例：先停掉上一个，避免叠加）。
   * mode='sequence'：按 orderedIds 顺序依次点亮（其余压暗）；
   * mode='warning'：一次性把 orderedIds 全部点亮为告警红（环检测命中场景）。
   * @param {Array<string>} orderedIds 参与高亮的节点 id（按点亮顺序）
   * @param {{mode?: 'sequence'|'warning', onDone?: Function}} [options]
   * @returns {boolean} 是否成功启动
   */
  function startPathHighlight(orderedIds, options) {
    var opts = options || {};
    stopPathHighlight(); // 单例：先清理上一个高亮会话

    var ids = [];
    if (Array.isArray(orderedIds)) {
      for (var i = 0; i < orderedIds.length; i++) {
        var id = orderedIds[i];
        var entry = state.entriesById[id];
        if (entry && !entry.hidden && ids.indexOf(id) < 0) ids.push(id);
      }
    }
    if (ids.length === 0) return false;

    setHover(null); // 清空悬停，避免与路径高亮叠加

    var originals = snapshotVisuals();

    // 压暗全部可见节点（隐藏分组不参与，保持原隐藏态）
    for (var j = 0; j < state.entries.length; j++) {
      if (!state.entries[j].hidden) applyDim(state.entries[j]);
    }

    var hl = {
      active: true,
      mode: opts.mode === 'warning' ? 'warning' : 'sequence',
      sequence: ids,
      index: 0,
      accum: 0,
      interval: PATH_STEP_INTERVAL,
      originals: originals,
      onDone: typeof opts.onDone === 'function' ? opts.onDone : null,
      unsub: null,
      finished: false
    };
    state.hl = hl;

    if (hl.mode === 'warning') {
      for (var w = 0; w < ids.length; w++) applyWarn(state.entriesById[ids[w]]);
      hl.index = ids.length;
      hl.finished = true;
    } else {
      hl.unsub = state.sceneApi.addFrameCallback(updatePathHighlight);
    }
    return true;
  }

  /** 高亮动画帧回调：按固定间隔依次点亮（跃迁节奏），全部点亮后自动停止推进 */
  function updatePathHighlight(dt) {
    var hl = state.hl;
    if (!hl || !hl.active || hl.mode !== 'sequence') return;

    hl.accum += isFinite(dt) ? dt : 0;
    while (hl.accum >= hl.interval && hl.index < hl.sequence.length) {
      hl.accum -= hl.interval;
      var entry = state.entriesById[hl.sequence[hl.index]];
      if (entry) applyLit(entry);
      hl.index += 1;
    }

    if (hl.index >= hl.sequence.length && !hl.finished) {
      hl.finished = true;
      if (hl.unsub) { try { hl.unsub(); } catch (err) { /* ignore */ } hl.unsub = null; }
      var done = hl.onDone;
      if (typeof done === 'function') { try { done('complete'); } catch (err) { /* ignore */ } }
    }
  }

  /**
   * 强制停止高亮并精确还原全部节点视觉（供「停止高亮」按钮调用）。
   * 幂等：无进行中的高亮时直接返回 false。
   * @returns {boolean}
   */
  function stopPathHighlight() {
    var hl = state.hl;
    if (!hl) return false;
    try {
      if (hl.unsub) { try { hl.unsub(); } catch (err) { /* ignore */ } hl.unsub = null; }
      restoreVisuals(hl.originals);
    } catch (err) {
      E.report('path-hl-stop', err);
    }
    var done = hl.onDone;
    state.hl = null;
    if (typeof done === 'function') { try { done('stop'); } catch (err) { /* ignore */ } }
    return true;
  }

  /** 是否正在进行路径高亮（供 UI 判定控制条显隐） */
  function isPathHighlighting() {
    return !!(state.hl && state.hl.active);
  }

  /* ------------------------- 加载 / 清理 ------------------------- */

  function notify(type, message) {
    try {
      if (state.ui && typeof state.ui.toast === 'function') state.ui.toast(type, message);
    } catch (err) {
      E.report('loader-notify', err);
    }
  }

  function load(packId) {
    if (state.loading) {
      notify('warn', '预置包正在加载，请稍候');
      return false;
    }

    var pack = KS.Packs.get(packId);
    if (!pack) {
      E.report('pack-load', new Error('未找到预置包：' + packId));
      notify('error', '未找到预置包：' + packId);
      return false;
    }
    return loadData(pack);
  }

  /** 空数据包加载：清空全部三维对象与会话状态，展示空态（新建空星系 / 全删光后的正确画面） */
  function loadEmptyPack(pack, options) {
    state.loading = true;
    try {
      clearGraph();

      state.currentPack = pack;
      state.summary = {
        id: pack.id,
        name: pack.name,
        version: pack.version,
        nodeCount: 0,
        linkCount: 0,
        cycleCount: 0
      };

      if (state.ui && typeof state.ui.updatePackInfo === 'function') {
        state.ui.updatePackInfo(state.summary);
      }
      // 阶段九：空星系回落到基准默认视距
      if (state.sceneApi && typeof state.sceneApi.setDefaultCameraDistance === 'function') {
        state.sceneApi.setDefaultCameraDistance(LIMITS.DEFAULT_CAMERA_DISTANCE);
      }
      if (!(options && options.keepCamera === true) &&
          state.sceneApi && typeof state.sceneApi.resetView === 'function') {
        state.sceneApi.resetView();
      }
      return true;
    } catch (err) {
      E.report('empty-pack-load', err);
      notify('error', '空星系场景切换异常，已回滚到空场景');
      try { clearGraph(); } catch (err2) { E.report('empty-pack-rollback', err2); }
      return false;
    } finally {
      state.loading = false;
    }
  }

  /* ===================== 阶段二新增（增量 API，渲染链路不变） ===================== */

  /**
   * 通用数据加载入口（阶段二）：直接消费 pack 形状的数据对象。
   * 星系档案经由 Store.toScenePack 适配后从这里上场景；
   * 校验、构建、清理链路与 load(packId) 完全共用，不另起第二套渲染路径。
   * 阶段三新增 options.keepCamera：编辑后局部刷新时保留当前视角（不重置相机）。
   * @param {object} pack 满足 validatePack 结构的数据包
   * @param {{keepCamera?: boolean}} [options]
   */
  function loadData(pack, options) {
    if (state.loading) {
      notify('warn', '数据正在加载，请稍候');
      return false;
    }

    // 阶段三：空星系（0 知识点）是合法档案 —— 清空场景进入空态，
    // 否则新建 / 切换到空星系时场景会残留上一个星系的画面（脏数据串台）
    if (!Array.isArray(pack.nodes) || pack.nodes.length === 0) {
      return loadEmptyPack(pack, options);
    }

    var checked = validatePack(pack);
    if (!checked.ok) {
      E.report('pack-validate', new Error(checked.errors.join('；')));
      notify('error', '数据校验失败：' + checked.errors[0]);
      return false;
    }
    if (checked.warnings && checked.warnings.length > 0) {
      try { console.warn('[知识星图] 数据结构提示：' + checked.warnings.join('；')); } catch (err) { /* ignore */ }
    }

    state.loading = true;
    try {
      clearGraph();

      var positions = computeLayout(pack.nodes, pack.links);
      buildNodes(pack, positions);
      logTextureStats(); // 阶段九：启动/载入后打印纹理缓存统计
      buildLinks(pack, positions);
      buildLabels(pack);

      state.currentPack = pack;
      state.summary = {
        id: pack.id,
        name: pack.name,
        version: pack.version,
        nodeCount: pack.nodes.length,
        linkCount: pack.links ? pack.links.length : 0,
        cycleCount: checked.cycles ? checked.cycles.length : 0
      };

      if (state.ui && typeof state.ui.updatePackInfo === 'function') {
        state.ui.updatePackInfo(state.summary);
      }
      // 阶段九：载入新星系后按目标半径动态视距重置相机（DEFAULT = 46 * 目标半径/22，上限 110）
      if (state.sceneApi && typeof state.sceneApi.setDefaultCameraDistance === 'function') {
        state.sceneApi.setDefaultCameraDistance(computeLayoutParams(pack.nodes.length).cameraDistance);
      }
      // keepCamera=true 时保留当前相机视角（编辑刷新用）；默认重置视角（切星系用）
      if (!(options && options.keepCamera === true) &&
          state.sceneApi && typeof state.sceneApi.resetView === 'function') {
        state.sceneApi.resetView();
      }
      return true;
    } catch (err) {
      E.report('pack-load', err);
      notify('error', '数据加载异常，已回滚到空场景');
      clearGraph();
      return false;
    } finally {
      state.loading = false;
    }
  }

  /**
   * 按知识点 id 设置可见性（阶段二分组标签「视觉隐藏」用）。
   * 只切换 mesh / glow 的 visible 与标签显隐，不动几何与材质，开销为零；
   * 隐藏节点不会参与标签投影，也不会被拾取（picking 层会跳过 hidden 条目）。
   */
  function setNodeVisibility(nodeId, visible) {
    var entry = state.entriesById[nodeId];
    if (!entry) return false;
    entry.hidden = visible === false;
    entry.mesh.visible = !entry.hidden;
    if (entry.glow) entry.glow.visible = !entry.hidden;
    if (entry.atmosphere) entry.atmosphere.visible = !entry.hidden; // 阶段八：大气层随节点一起隐藏
    if (entry.ring) entry.ring.visible = !entry.hidden;             // 阶段八：光环随节点一起隐藏
    var label = state.labelById[nodeId];
    if (label) {
      if (entry.hidden) {
        label.style.opacity = '0';
        label.classList.remove('is-hovered');
      }
      // 恢复显示时不强制置 opacity，交给标签投影循环按帧恢复
    }
    return true;
  }

  /** 批量可见性：全部显示 / 全部隐藏 */
  function setAllNodesVisibility(visible) {
    for (var i = 0; i < state.entries.length; i++) {
      setNodeVisibility(state.entries[i].data.id, visible);
    }
  }

  /** 查询某节点当前是否处于隐藏状态 */
  function isNodeHidden(nodeId) {
    var entry = state.entriesById[nodeId];
    return !!(entry && entry.hidden);
  }

  function clearGraph() {
    // 阶段三：清场前先取消进行中的路径高亮动画，防止其帧回调引用已销毁对象
    if (state.hl && state.hl.active) {
      if (state.hl.unsub) { try { state.hl.unsub(); } catch (err) { /* ignore */ } }
      state.hl = null;
    }
    try {
      for (var i = 0; i < state.entries.length; i++) {
        var entry = state.entries[i];
        if (state.group) {
          state.group.remove(entry.mesh);
          state.group.remove(entry.glow);
          if (entry.atmosphere) state.group.remove(entry.atmosphere); // 阶段八：摘除大气层
          if (entry.ring) state.group.remove(entry.ring);             // 阶段八：摘除光环
        }
        if (entry.material) entry.material.dispose();
        if (entry.glowMaterial) entry.glowMaterial.dispose();
        // 大气层 / 光环材质逐节点释放；共享球体与光环几何保留复用，不在此 dispose
        if (entry.atmosphereMaterial) entry.atmosphereMaterial.dispose();
        if (entry.ringMaterial) entry.ringMaterial.dispose();
      }
      state.entries.length = 0;
      state.entriesById = Object.create(null);

      if (state.line) {
        if (state.group) state.group.remove(state.line);
        if (state.line.geometry) state.line.geometry.dispose();
        if (state.line.material) state.line.material.dispose();
        state.line = null;
      }

      disposeFlow(); // 阶段三：同步回收流光粒子，杜绝几何 / 材质泄漏

      for (var j = 0; j < state.labels.length; j++) {
        var item = state.labels[j];
        if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
      }
      state.labels.length = 0;
      state.labelById = Object.create(null);

      state.currentPack = null;
      state.summary = null;
      state.labelAccum = 0;

      if (state.ui && typeof state.ui.updatePackInfo === 'function') {
        state.ui.updatePackInfo(null);
      }
    } catch (err) {
      E.report('graph-clear', err);
    }
  }

  function dispose() {
    clearGraph();
    if (state.frameUnsub) {
      try { state.frameUnsub(); } catch (err) { /* ignore */ }
      state.frameUnsub = null;
    }
    if (state.flowUnsub) {
      try { state.flowUnsub(); } catch (err) { /* ignore */ }
      state.flowUnsub = null;
    }
    // 阶段八：注销自转 / 光环动画帧回调，避免销毁后仍访问已清空场景
    if (state.motionUnsub) {
      try { state.motionUnsub(); } catch (err) { /* ignore */ }
      state.motionUnsub = null;
    }
    if (state.sphereGeo) {
      try { state.sphereGeo.dispose(); } catch (err) { /* ignore */ }
      state.sphereGeo = null;
    }
    // 阶段八：释放共享光环几何与全部缓存纹理（清场时保留缓存供复用，仅整体销毁时释放）
    if (state.ringGeo) {
      try { state.ringGeo.dispose(); } catch (err) { /* ignore */ }
      state.ringGeo = null;
    }
    for (var texKey in state.textureCache) {
      var tex = state.textureCache[texKey];
      if (tex && typeof tex.dispose === 'function') {
        try { tex.dispose(); } catch (err) { /* ignore */ }
      }
    }
    state.textureCache = Object.create(null);
    if (state.group && state.group.parent) {
      state.group.parent.remove(state.group);
    }
    state.group = null;
    state.sceneApi = null;
    state.ui = null;
  }

  /* ------------------------- 对外接口 ------------------------- */

  window.KS.Loader = {
    init: init,
    load: load,
    loadData: loadData,                       // 阶段二新增：通用数据加载入口
    clear: clearGraph,
    dispose: dispose,
    validatePack: validatePack,
    detectCycles: detectCycles,
    computeLayout: computeLayout,               // 阶段九：确定性布局（回归断言用）
    computeLayoutParams: computeLayoutParams,   // 阶段九：布局/相机自适应参数（验收核验用）
    measureMinDistance: measureMinDistance,     // 阶段九：最小距离达标比例（回归断言用）
    logTextureStats: logTextureStats,           // 阶段九：纹理缓存统计（自检/验收用）
    setHover: setHover,
    setNodeVisibility: setNodeVisibility,     // 阶段二新增：节点可见性
    setAllNodesVisibility: setAllNodesVisibility,
    isNodeHidden: isNodeHidden,
    getRelated: getRelated,
    findPrerequisitePaths: findPrerequisitePaths,   // 阶段三：路径查找（回溯前置依赖链路）
    buildPathSequence: buildPathSequence,           // 阶段三：生成点亮序列（BFS 层序）
    findDependentPaths: findDependentPaths,         // 兜底：反向查找下游依赖链路
    buildDependentSequence: buildDependentSequence, // 兜底：生成下游点亮序列（反向 BFS 层序）
    startPathHighlight: startPathHighlight,         // 阶段三：高亮跃迁动画（含告警模式）
    stopPathHighlight: stopPathHighlight,           // 阶段三：强制停止并还原视觉
    isPathHighlighting: isPathHighlighting,         // 阶段三：是否正在高亮
    getEntries: function () { return state.entries.slice(); },
    getSummary: function () { return state.summary ? U.cloneDeep(state.summary) : null; },
    getGroupChildCount: function () { return state.group ? state.group.children.length : 0; },
    getGroup: function () { return state.group; },
    getLabelCount: function () { return state.labels.length; }
  };
})();
