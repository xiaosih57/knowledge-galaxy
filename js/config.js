/* =========================================================
   全局配置（阶段一）
   - 所有硬上限、相机边界、存储版本集中在此，禁止在业务代码里散落魔法数字
   - 配置对象整体冻结，避免运行期被意外改写
   ========================================================= */
(function () {
  'use strict';

  window.KS = window.KS || {};

  var CONFIG = {
    APP_NAME: '知识星图孵化器',
    VERSION: '0.9.2-stage9-loop',
    BUILD: 'stage9-learning-loop',

    /* 本地存储：带版本号 + 体积上限，读取时必须校验 */
    STORAGE: {
      KEY: 'ks.knowledge-star.v1',          // 阶段一：界面偏好（引导已读 / 性能模式）
      VERSION: 1,
      MAX_BYTES: 64 * 1024
    },

    /* 阶段二新增：星系档案独立根键（与偏好存储完全隔离，防止脏数据串台） */
    GALAXY_STORAGE: {
      KEY: 'knowledge_galaxy_storage',       // 数据结构契约规定的存储根键
      VERSION: 1,                            // 档案结构版本，升级时做版本兼容处理
      MAX_BYTES: 512 * 1024,                 // 档案体积上限（含 3 份快照）
      SNAPSHOT_MAX_BYTES: 200 * 1024,        // 单份快照体积上限
      BACKUP_COUNT: 3,                       // 最近快照保留份数
      BACKUP_REMIND_MS: 10 * 60 * 1000       // 定期备份提醒间隔（10 分钟）
    },

    /* 全局硬性限制：任何数据入口都必须先经过这些上限校验 */
    LIMITS: {
      MAX_NODES: 150,            // 单包节点上限（与 HARD 对齐，消除「包允许 150、星系只允许 50」的错位）
      MAX_LINKS: 240,            // 单包关系上限
      MAX_LABELS: 150,           // 同时存在的 DOM 标签上限（150 节点需 150 标签，避免缺失）
      MAX_KEY_POINTS: 12,        // 单节点关键要点条数上限（阶段2：8 → 12）
      MAX_FORMULA_LENGTH: 600,   // 公式字符串长度上限（阶段2：240 → 600，KaTeX 隔离输入）
      /* 阶段2新增：期末复习卡片字段上限（全部可选，缺失时优雅降级） */
      MAX_FORMULAS_PER_NODE: 8,  // 单节点公式条数上限
      MAX_EXAMPLES_PER_NODE: 4,  // 单节点典型例题条数上限
      MAX_PITFALLS_PER_NODE: 6,  // 单节点易错点条数上限
      MAX_TEXT_LENGTH: 400,      // 普通文本字段上限
      MAX_PARTICLES_HIGH: 1800,  // 高画质背景粒子数
      MAX_PARTICLES_LOW: 420,    // 性能模式背景粒子数
      MAX_TOASTS: 4,             // 右下角同时存在的提示条数
      MAX_ERROR_LOG: 40,         // 错误日志环形缓冲上限
      MAX_PIXEL_RATIO: 2,        // 设备像素比上限
      MIN_CAMERA_DISTANCE: 16,   // 相机最小视距（防穿模）
      MAX_CAMERA_DISTANCE: 220,  // 相机最大视距（防丢失目标，配合大节点数自适应布局）
      DEFAULT_CAMERA_DISTANCE: 46, // n=14 基准默认视距，随目标半径动态缩放
      DEFAULT_CAMERA_DISTANCE_MAX: 110, // 动态默认视距上限
      MIN_POLAR_ANGLE: 0.22,     // 防止相机翻到极点
      MAX_POLAR_ANGLE: Math.PI - 0.22,
      PICK_MOVE_TOLERANCE: 6,    // 指针位移超过该值视为拖拽，不触发拾取
      PICK_MAX_DURATION: 800,    // 按下到抬起的最大时长（毫秒）
      PICK_MIN_INTERVAL: 120,    // 两次拾取的最小间隔（防连点）
      MAX_CAMERA_TARGET: 45,     // 目标点允许漂移范围（配合大半径布局放大）

      /* 阶段二新增：星系档案容量上限（阶段九改三段式：SOFT 警告 / HARD 拒绝） */
      MAX_KNOWLEDGE_SOFT: 80,    // 软上限：超过仅警告，允许载入
      MAX_KNOWLEDGE_HARD: 150,   // 硬上限：超过才拒绝，提示拆分为多个科目星系
      MAX_KNOWLEDGE: 150,        // 保留键名，等于 HARD，避免旧引用失效
      MAX_GALAXY_NAME: 30,       // 星系名称长度上限
      MAX_GROUP_TAG: 16,         // 分组标签长度上限
      MAX_CONTENT_LENGTH: 2000,  // content 字段长度上限（萃取语义分析的唯一输入）
      MIN_WEIGHT: 10,            // 权重下限
      MAX_WEIGHT: 100,           // 权重上限
      MAX_RELATIONS_PER_NODE: 20,// 单节点依赖数上限（防关系爆炸）
      TRAVERSE_MAX_DEPTH: 25,    // 依赖路径遍历最大深度（后续阶段沿用，防无限递归）
      MAX_GALAXIES: 20,          // 星系总数上限（防存档体积失控）
      TEXT_SYMBOL_WARN_RATIO: 0.45, // 特殊符号占比告警阈值（文本预处理用）

      /* 阶段四新增：智能萃取限制（只做文本切分与关键词关联，不植入重型语义算法） */
      MAX_EXTRACT_TEXT: 8000,           // 单次萃取输入文本长度上限（超长友好拦截）
      MIN_EXTRACT_TEXT: 12,             // 有效文本最小长度（过短友好提示）
      MAX_EXTRACT_CANDIDATES: 40,       // 单次萃取候选知识点上限（低于 50，为合并留余量）
      EXTRACT_GENERATE_MIN_INTERVAL: 1500 // 重复提交生成请求的拦截窗口（毫秒）
    },

    /* 阶段二新增：掌握状态枚举（统计看板与状态标签共用） */
    STATUS: {
      NOT_MASTER: 'not_master',  // 未掌握
      CONSOLIDATE: 'consolidate',// 待巩固
      MASTER: 'master'           // 已掌握
    },

    /* 视觉配色：阶段九起不再用分类白名单，改为「与包无关的确定性配色规则」
       - 分类名稳定哈希 → 色相角 (h * 137.5) % 360（黄金角递推，相邻分类色差明显）
       - 饱和度 / 亮度固定，统一视觉明度；同名分类跨包同色 */
    COLORS: {
      background: 0x05070f,
      fog: 0x05070f,
      categoryFallback: 0x5b6472,   // 分类名空/非字符串时的中性兜底（深石板灰，避开 not_master 的 0x94a3b8）
      categorySaturation: 0.62,     // 饱和度固定
      categoryLightness: 0.65,      // 亮度固定
      categoryHueFactor: 137.5,     // 黄金角递推系数
      categoryMinHueGap: 25         // 包内不同分类的最小色相差（度），哈希过近时按出现顺序微调
    },

    /* 阶段一固定加载的冻结冒烟包（回归测试基线，禁止改动） */
    PACK_ID: 'discrete-math-smoke',

    /* 阶段五 · 步骤 B：演示星系包（首次访问与左侧按钮默认载入） */
    DEMO: {
      PACK_ID: 'math-limits-derivative'
    },

    /* 阶段五新增：主题彩蛋（仅界面外壳配色，不影响三维数据着色） */
    THEMES: [
      { id: 'indigo', label: '靛蓝' },
      { id: 'violet', label: '深紫' },
      { id: 'starlight', label: '星光粉' }
    ],
    DEFAULT_THEME: 'indigo',

    /* 阶段五新增：性能模式「弱化特效」与答辩演示参数 */
    VISUAL: {
      EXPOSURE_HIGH: 1.05,          // 高画质曝光强度
      EXPOSURE_LOW: 0.9,            // 性能模式曝光（弱化后期特效）
      PARTICLE_OPACITY_HIGH: 0.78,  // 高画质背景粒子不透明度
      PARTICLE_OPACITY_LOW: 0.48,   // 性能模式背景粒子不透明度
      AUTO_ROTATE_SPEED: 0.8,       // 答辩演示自动旋转速度

      /* 阶段七 A：星球尺寸 / 光晕 / 材质按权重连续映射（权重越大越突出、越锐利） */
      NODE_BASE_SCALE_MIN: 0.95,       // 最低权重（10）对应的球体基础尺寸
      NODE_BASE_SCALE_RANGE: 0.62,     // 权重 10→100 的尺寸增量（终值 1.57，与旧上限一致）
      NODE_GLOW_SCALE_MIN: 3.2,        // 最低权重光晕相对球体的倍率
      NODE_GLOW_SCALE_RANGE: 1.8,      // 权重 10→100 的光晕倍率增量（终值 5.0 倍）
      NODE_GLOW_OPACITY_BASE: 0.34,    // 最低权重光晕不透明度
      NODE_GLOW_OPACITY_RANGE: 0.12,   // 权重越高光晕越淡（10→100 递减量）
      NODE_ROUGHNESS_BASE: 0.55,       // 最低权重粗糙度（越粗糙越哑光，阶段1.5 上调配凹凸）
      NODE_ROUGHNESS_RANGE: 0.20,      // 权重越高越光滑（10→100 递减量，区间 0.55~0.75）
      NODE_METALNESS: 0.04,            // 球体金属度（阶段1.5 压到 0.05 以下，消除镜面发白）
      NODE_BUMP_SCALE: 0.02,           // 阶段1.5：复用 map 纹理作凹凸贴图的强度（哑光星球立体感）
      NODE_EMISSIVE_BASE: 0.14,        // 最低权重自发光强度
      NODE_EMISSIVE_RANGE: 0.10,       // 权重越高自发光越强（10→100 增量）
      NODE_MASTER_GLOW_BONUS: 0.06,    // 已掌握：光晕不透明度额外加成
      NODE_MASTER_EMISSIVE_FACTOR: 1.25, // 已掌握：自发光强度额外倍率
      NODE_NOT_MASTER_SCALE: 0.94,     // 未掌握：球体视觉缩放系数（不改变 entry.baseScale）

      /* 阶段八 A：星球表面质感（全部程序化生成，禁止网络贴图） */
      PLANET_TEXTURE_WIDTH: 384,        // 表面纹理画布宽（阶段九：256 → 384，纹理池化控制显存）
      PLANET_TEXTURE_HEIGHT: 192,       // 表面纹理画布高（2:1 等距圆柱投影比例）
      PLANET_TEXTURE_FALLBACK_WIDTH: 256,  // 纹理缓存超 12MB 时回落的画布宽
      PLANET_TEXTURE_FALLBACK_HEIGHT: 128, // 纹理缓存超 12MB 时回落的画布高
      PLANET_TEXTURE_BYTES_LIMIT: 12 * 1024 * 1024, // 纹理缓存估算上限，超限自动回落
      PLANET_TILT_MIN: 0.12,            // 星球最小自转轴倾角（弧度，由 seed 决定）
      PLANET_TILT_MAX: 0.20,            // 星球最大自转轴倾角（弧度，由 seed 决定）
      PLANET_SPIN_SPEED: 0.0006,        // 每帧自转角速度（弧度）；性能模式减半
      PLANET_ATMOSPHERE_SCALE: 1.10,    // 大气层相对星球本体的放大倍率（阶段九：1.06 → 1.10）
      /* 大气层不透明度按掌握状态分级：已掌握最亮，未掌握最淡（阶段九整体提升） */
      PLANET_ATMOSPHERE_OPACITY: {
        master: 0.35,
        consolidate: 0.26,
        not_master: 0.18
      },
      PLANET_RING_INNER: 1.35,          // 已掌握光环内半径（按 baseScale 缩放前）
      PLANET_RING_OUTER: 1.50,          // 已掌握光环外半径（按 baseScale 缩放前）
      PLANET_RING_TILT: 0.35,           // 已掌握光环相对黄道面的倾角（弧度）
      PLANET_RING_SPIN: 0.0004          // 光环每帧反向旋转角速度（弧度）；性能模式减半
    },

    /* 预置包合并防护：名称去重 + 学科重叠警告 + 撤销窗口（阈值集中在此可调） */
    MERGE: {
      SUBJECT_OVERLAP_WARN: 0.3,       // 分类重叠率低于该值时确认面板给黄字提示（仅警告，不拦截）
      UNDO_WINDOW_MS: 10 * 60 * 1000   // 合并撤销有效期（10 分钟），超时按钮自动失效
    },

    /* 阶段六新增：自测闯关（预置题库 + 按当前星系包 id 选择配套题库） */
    QUIZ: {
      PACK_ID: 'discrete-math-smoke-quiz',     // 兼容旧引用：离散示例题库标识
      FALLBACK_ID: 'discrete-math-smoke-quiz', // 找不到配套题库时回落的示例题库
      FALLBACK_TOAST: '当前星系暂无配套题库，已回落到示例题库',
      /* 包 id → 题库 id 映射（按当前星系对应的预置包选择题库） */
      BY_PACK: {
        'discrete-math-smoke': 'discrete-math-smoke-quiz',
        'math-limits-derivative': 'math-limits-derivative-quiz'
      },

      /* 第1阶段新增：抽题引擎（分层加权 + 节点轮转，阈值集中在此可调） */
      ROUND_SIZE: 10,             // 一轮闯关默认题量（QUIZ_ROUND_SIZE）
      PER_NODE_MAX: 2,            // 单个节点在一轮内最多抽题数（QUIZ_PER_NODE_MAX）
      WEIGHT_NEVER_ANSWERED: 2.0, // 该题从未作答的抽中权重
      WEIGHT_LAST_WRONG: 2.0,     // 上次答错的抽中权重
      WEIGHT_FIRST_CORRECT: 1.0,  // 上次答对且历史答对次数 = 1 的抽中权重
      WEIGHT_STREAK_CORRECT: 0.5, // 连续答对 ≥ STREAK_MIN_CORRECT 次的抽中权重
      STREAK_MIN_CORRECT: 2,      // 「连续答对」判定的最少答对次数（结合 lc 与 c 从数据派生）
      COVERAGE_RATIO: 0.7,        // 一轮覆盖节点数 ≥ min(题量, 可用节点数) 的该比例
      SEED_DIFF_RATIO: 0.3,       // 两个不同 seed 抽出的题目集合最少差异比例（抽题随机性自检）

      /* 第1阶段新增：作答记录持久化（存进现有偏好键 quizStats 字段，不新开 localStorage 键） */
      STATS_MAX_ENTRIES: 500,     // quizStats 条目上限，超出丢弃最后作答时间最旧的条目

      /* 第1阶段新增：掌握度建议阈值（只产生建议，绝不自动改状态） */
      MASTER_MIN_CORRECT: 2,      // 答对次数合计 ≥ 此值且最近一次作答正确 → 建议「已掌握」
      CONSOLIDATE_MIN_CORRECT: 1, // 答对次数合计 ≥ 此值（未达已掌握条件）→ 建议「待巩固」
      SUGGEST_LIST_MAX: 8         // 掌握进度面板建议清单最多展示条数，超出折叠为提示文字
    }
  };

  window.KS.CONFIG = Object.freeze(CONFIG);
})();
