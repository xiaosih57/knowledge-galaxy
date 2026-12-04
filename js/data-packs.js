/* =========================================================
   冻结预置包：离散数学冒烟包
   - 纯静态数据，构建后深冻结，运行时只允许读取克隆副本
   - 阶段一不接入任何文档解析 / 自动萃取逻辑
   - formula 字段只作为纯字符串交给 KaTeX，禁止参与 HTML 拼接
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var U = KS.Utils;

  var DISCRETE_MATH_SMOKE = {
    id: 'discrete-math-smoke',
    name: '离散数学 · 示例包',
    version: '1.0.0',
    source: 'preset-frozen',
    description: '内置示例知识包，覆盖离散数学主干知识点，供功能演示与回归自检使用。',
    nodes: [
      {
        id: 'propositional-logic',
        name: '命题逻辑',
        category: '数理逻辑',
        difficulty: 2,
        summary: '研究命题之间的真值关系与推理规则，是离散数学的形式化起点。',
        keyPoints: ['命题与联结词', '真值表与等值演算', '永真式与可满足性'],
        formula: '\\neg(P \\land Q) \\equiv \\neg P \\lor \\neg Q'
      },
      {
        id: 'proof-methods',
        name: '证明方法',
        category: '数理逻辑',
        difficulty: 2,
        summary: '直接证明、反证法与数学归纳法构成课程中最常用的推理工具。',
        keyPoints: ['直接证明与逆否证明', '反证法的适用场景', '数学归纳法的基本结构'],
        formula: 'P \\rightarrow Q \\equiv \\neg Q \\rightarrow \\neg P'
      },
      {
        id: 'sets',
        name: '集合与运算',
        category: '集合与关系',
        difficulty: 2,
        summary: '集合是描述对象整体的基础结构，交、并、差与幂集构成后续关系与函数的基础。',
        keyPoints: ['子集与幂集', '交并差与补运算', '容斥原理的集合形式'],
        formula: '|A \\cup B| = |A| + |B| - |A \\cap B|'
      },
      {
        id: 'relations',
        name: '二元关系',
        category: '集合与关系',
        difficulty: 3,
        summary: '关系是有序对的集合，自反性、对称性与传递性决定了等价关系与偏序关系。',
        keyPoints: ['关系矩阵与关系图', '等价关系与划分', '偏序与哈斯图'],
        formula: 'R \\subseteq A \\times B'
      },
      {
        id: 'functions',
        name: '函数与映射',
        category: '集合与关系',
        difficulty: 2,
        summary: '函数是满足单值性的特殊二元关系，单射、满射与双射刻画了集合之间的对应强度。',
        keyPoints: ['定义域与值域', '单射、满射与双射', '复合函数与逆函数'],
        formula: 'f: A \\rightarrow B'
      },
      {
        id: 'graphs',
        name: '图的基本概念',
        category: '图论',
        difficulty: 3,
        summary: '图由顶点与边构成，是刻画离散对象之间关联关系的核心模型。',
        keyPoints: ['无向图与有向图', '度与握手定理', '连通性与连通分量'],
        formula: '\\sum_{v \\in V} \\deg(v) = 2|E|'
      },
      {
        id: 'trees',
        name: '树与生成树',
        category: '图论',
        difficulty: 3,
        summary: '树是无回路的连通图，生成树在网络与数据结构中具有基础地位。',
        keyPoints: ['树的等价刻画', '最小生成树', '根树与二叉树'],
        formula: '|E| = |V| - 1'
      },
      {
        id: 'euler-hamilton',
        name: '欧拉图与哈密顿图',
        category: '图论',
        difficulty: 4,
        summary: '欧拉路径关注“走遍每条边”，哈密顿路径关注“走遍每个顶点”，二者判定条件不同。',
        keyPoints: ['欧拉回路的充要条件', '哈密顿路径的判定难点', '旅行商问题的关联'],
        formula: '\\forall v \\in V,\\ \\deg(v) \\text{ 为偶数}'
      },
      {
        id: 'counting',
        name: '组合计数',
        category: '组合与递推',
        difficulty: 3,
        summary: '排列、组合与容斥是计数问题的基本工具，也是复杂度分析的前置知识。',
        keyPoints: ['排列与组合', '容斥原理', '鸽巢原理'],
        formula: '\\binom{n}{k} = \\frac{n!}{k!(n-k)!}'
      },
      {
        id: 'recurrence',
        name: '递推关系',
        category: '组合与递推',
        difficulty: 4,
        summary: '递推关系用前项刻画后项，常结合特征方程求解线性递推。',
        keyPoints: ['一阶与二阶线性递推', '特征方程法', '分治算法复杂度递推'],
        formula: 'a_n = c_1 a_{n-1} + c_2 a_{n-2}'
      },
      {
        id: 'generating-functions',
        name: '生成函数',
        category: '组合与递推',
        difficulty: 4,
        summary: '生成函数把数列编码为形式幂级数，是处理计数与递推问题的统一工具。',
        keyPoints: ['普通生成函数', '形式幂级数运算', '卷积与计数'],
        formula: 'G(x) = \\sum_{n \\ge 0} a_n x^n'
      },
      {
        id: 'boolean-algebra',
        name: '布尔代数',
        category: '代数结构',
        difficulty: 3,
        summary: '布尔代数刻画二值逻辑运算，是数字电路与逻辑化简的理论基础。',
        keyPoints: ['布尔运算与恒等律', '德摩根律', '布尔函数化简'],
        formula: 'x \\land (y \\lor z) = (x \\land y) \\lor (x \\land z)'
      },
      {
        id: 'groups',
        name: '群与代数结构',
        category: '代数结构',
        difficulty: 4,
        summary: '群是带有一个二元运算并满足四条公理的代数结构，是抽象代数的入门概念。',
        keyPoints: ['封闭性与结合律', '单位元与逆元', '子群与同态'],
        formula: '(G, *) \\text{ 满足封闭、结合、单位元与逆元}'
      },
      {
        id: 'number-theory',
        name: '初等数论',
        category: '数论',
        difficulty: 3,
        summary: '整除、同余与最大公约数是密码学与算法竞赛中反复出现的基础工具。',
        keyPoints: ['整除与带余除法', '同余与模运算', '欧几里得算法'],
        formula: 'a \\equiv b \\pmod m'
      }
    ],
    links: [
      { source: 'propositional-logic', target: 'proof-methods' },
      { source: 'propositional-logic', target: 'boolean-algebra' },
      { source: 'sets', target: 'relations' },
      { source: 'sets', target: 'functions' },
      { source: 'relations', target: 'functions' },
      { source: 'relations', target: 'graphs' },
      { source: 'graphs', target: 'trees' },
      { source: 'graphs', target: 'euler-hamilton' },
      { source: 'trees', target: 'euler-hamilton' },
      { source: 'counting', target: 'recurrence' },
      { source: 'counting', target: 'generating-functions' },
      { source: 'recurrence', target: 'generating-functions' },
      { source: 'counting', target: 'graphs' },
      { source: 'boolean-algebra', target: 'groups' },
      { source: 'number-theory', target: 'proof-methods' },
      { source: 'number-theory', target: 'counting' },
      { source: 'functions', target: 'groups' },
      { source: 'sets', target: 'counting' }
    ]
  };

  /* =========================================================
     阶段五 · 步骤 B：演示包（一元微积分）
     - 节点与依赖数量随分批追加动态增长（描述中的「N 个知识点、M 条依赖」由 Packs 实时拼接，勿写死）
     - 节点在原有字段基础上新增 status（掌握状态）与 weight（权重）
     - 与原离散数学包完全独立，原包继续供回归测试使用
     ========================================================= */
  var MATH_LIMITS_DERIVATIVE = {
    id: 'math-limits-derivative',
    name: '高等数学 · 一元微积分',
    version: '1.0.0',
    source: 'preset-frozen',
    description: '内置高等数学「一元微积分」演示知识包，覆盖极限与连续、导数概念与求导法则、微分中值定理与导数应用、不定积分、定积分与反常积分，供课堂演示与答辩展示使用。',
    nodes: [
      {
        id: 'sequence-limit',
        name: '数列极限',
        category: '极限基础',
        difficulty: 2,
        weight: 40,
        status: 'master',
        summary: '数列极限研究当项数无限增大时通项的变化趋势，是极限思想最朴素的入口。理解 ε-N 定义的关键，在于把“无限接近”转化为对任意给定精度的可控不等式，并由此掌握收敛数列的有界性、唯一性与四则运算法则。',
        keyPoints: ['ε-N 定义的量词顺序', '收敛数列极限唯一', '收敛必有界，有界未必收敛', '夹逼准则', '单调有界准则', '四则运算法则', '子列与极限的关系'],
        formulas: [
          { latex: '\\lim_{n \\to \\infty} a_n = A \\iff \\forall \\varepsilon>0,\\ \\exists N,\\ n>N \\Rightarrow |a_n-A|<\\varepsilon', note: '数列极限的 ε-N 定义，把无限接近写成可控不等式' },
          { latex: '\\lim_{n\\to\\infty}\\frac{1}{n}=0', note: '最基础的收敛数列，可用定义直接验证' },
          { latex: '|q|<1 \\Rightarrow \\lim_{n\\to\\infty} q^n=0', note: '等比数列收敛判据，公比绝对值小于一' }
        ],
        derivation: [
          '由 ε 的任意性，取定 ε 后只需找到满足条件的 N',
          '利用绝对值不等式 |a_n-A|<ε 把目标转化为 n 的约束',
          '单调有界准则通过上确界构造出极限值'
        ],
        examples: [
          {
            question: '求极限 lim_{n→∞}(n+1)/(2n+3)。',
            answer: '1/2',
            steps: [
              '分子分母同时除以 n，得 (1+1/n)/(2+3/n)',
              '当 n→∞ 时 1/n→0、3/n→0',
              '极限为 (1+0)/(2+0)=1/2'
            ]
          }
        ],
        pitfalls: [
          '把 N 写成依赖 n，弄反 ε 与 N 的量词顺序',
          '认为有界数列一定收敛，例如 (-1)^n 有界但发散'
        ],
        examTips: [
          '定义证明题通常只需按 ε 反解出 N 的表达式',
          '选择题常考有界、收敛与子列之间的关系'
        ]
      },
      {
        id: 'function-limit',
        name: '函数极限',
        category: '极限基础',
        difficulty: 3,
        weight: 60,
        status: 'consolidate',
        summary: '函数极限描述自变量趋近某一点或无穷远时函数值的走向，是连续性、导数与积分共同的分析基础。需要区分去心邻域与单侧极限，理解极限存在要求左右极限同时存在且相等，并熟练掌握 ε-δ 语言与无穷远处的表述。',
        keyPoints: ['ε-δ 定义', '左极限与右极限', '极限存在的充要条件', '无穷远处的极限', '局部有界性', '保号性', '极限与函数值无关'],
        formulas: [
          { latex: '\\lim_{x \\to x_0} f(x)=A', note: '函数在某点的极限，与函数值 f(x_0) 无关' },
          { latex: '\\lim_{x \\to x_0} f(x)=A \\iff \\lim_{x \\to x_0^-} f(x)=\\lim_{x \\to x_0^+} f(x)=A', note: '极限存在的充要条件是左右极限存在且相等' },
          { latex: '\\lim_{x \\to \\infty} f(x)=A', note: '自变量趋于无穷时的极限' }
        ],
        derivation: [
          '极限描述的是 x 趋近 x_0 时函数值的走向，与 x_0 处是否有定义无关',
          '左右极限分别从两侧逼近，两者相等才说明极限存在',
          '无穷远处的极限用 ε-M 语言刻画，取足够大的 M 控制 f(x)'
        ],
        examples: [
          {
            question: '设 f(x)=(x²-1)/(x-1)，求 lim_{x→1} f(x)。',
            answer: '2',
            steps: [
              '分子因式分解 x²-1=(x-1)(x+1)',
              'x≠1 时约去 (x-1)，得 f(x)=x+1',
              'lim_{x→1}(x+1)=2，与 f(1) 无定义无关'
            ]
          }
        ],
        pitfalls: [
          '混淆极限值与函数值，误以为极限必须在 x_0 处有定义',
          '忽略左右极限，直接代入导致在分段点出错'
        ],
        examTips: [
          '分段函数在分界点的极限必须分别求左右极限',
          '无穷远处极限常考多项式比值的处理'
        ]
      },
      {
        id: 'limit-properties',
        name: '极限性质与运算法则',
        category: '极限基础',
        difficulty: 3,
        weight: 60,
        status: 'not_master',
        summary: '极限性质与运算法则把复杂表达式拆解为可计算的基本单元。核心是四则运算的适用前提、无穷小与有界量的乘积、复合函数极限与变量替换，以及夹逼准则；同时要学会先识别未定式类型，再决定变形或换元策略。',
        keyPoints: ['四则运算前提', '无穷小乘有界量', '复合函数极限', '夹逼准则', '变量替换', '极限存在的判定顺序', '未定式的识别'],
        formulas: [
          { latex: '\\lim (f \\pm g)=\\lim f \\pm \\lim g', note: '和差的极限等于极限的和差，前提是各项极限存在' },
          { latex: '\\lim (f\\cdot g)=\\lim f \\cdot \\lim g', note: '乘积的极限，前提仍是各极限存在' },
          { latex: '\\lim \\frac{f}{g}=\\frac{\\lim f}{\\lim g}\\ (\\lim g\\ne 0)', note: '商的极限，分母极限不能为零' }
        ],
        derivation: [
          '由极限定义用三角不等式证明和差法则',
          '无穷小乘有界量仍是无穷小，这是乘积法则的常用推论',
          '复合函数极限通过内层变量替换后按外层极限计算'
        ],
        examples: [
          {
            question: '求 lim_{x→0} x·sin(1/x)。',
            answer: '0',
            steps: [
              'sin(1/x) 在 [-1,1] 内有界',
              'x→0 时 x 是无穷小',
              '无穷小乘有界量仍为无穷小，故极限为 0'
            ]
          }
        ],
        pitfalls: [
          '拆分四则运算前不检查各极限是否存在',
          '对未定式 0·∞ 或 ∞-∞ 直接套用四则法则'
        ],
        examTips: [
          '常考判断极限是否存在及四则运算的适用条件',
          '无穷小乘有界量是高频小题，注意区分有界与收敛'
        ]
      },
      {
        id: 'two-important-limits',
        name: '两个重要极限',
        category: '极限计算',
        difficulty: 3,
        weight: 60,
        status: 'consolidate',
        summary: '两个重要极限是极限计算中使用频率最高的结论：正弦与自变量之比趋于一，以及底数趋近一、指数趋于无穷时得到自然常数 e。掌握它们的变形、等价形式与适用条件，可以快速处理三角型与幂指型未定式。',
        keyPoints: ['第一个重要极限', '第二个重要极限', '自然常数 e 的定义', '等价变形', '1^∞ 型未定式', '底数指数化', '常见错误'],
        formulas: [
          { latex: '\\lim_{x \\to 0}\\frac{\\sin x}{x}=1', note: '第一个重要极限，处理三角型 0/0 未定式' },
          { latex: '\\lim_{x \\to \\infty}\\left(1+\\frac{1}{x}\\right)^x=e', note: '第二个重要极限，处理 1^∞ 型未定式' },
          { latex: '\\lim_{x \\to 0}(1+x)^{1/x}=e', note: '第二个重要极限的等价变形' }
        ],
        derivation: [
          '第一个极限由单位圆中 sin x < x < tan x 夹逼得到',
          '第二个极限把 1^∞ 型写为 (1+1/t)^t 并令 t=x 或 t=1/x',
          '变形时先凑出与重要极限一致的结构，再处理指数'
        ],
        examples: [
          {
            question: '求 lim_{x→0} sin(3x)/x。',
            answer: '3',
            steps: [
              '分子分母同乘 3，写成 3·sin(3x)/(3x)',
              '令 t=3x，当 x→0 时 t→0',
              '由 lim_{t→0} sin t/t = 1，得原极限为 3·1 = 3'
            ]
          }
        ],
        pitfalls: [
          '第一个重要极限要求 x 趋于 0，不是趋于无穷',
          '忘记配凑指数或底数，导致第二个重要极限变形错误'
        ],
        examTips: [
          '常考对两个重要极限的变形套用，先凑结构再代结论',
          '1^∞ 型几乎必考，记住先化为 e 的指数形式'
        ]
      },
      {
        id: 'infinitesimal',
        name: '无穷小与无穷大',
        category: '极限基础',
        difficulty: 2,
        weight: 40,
        status: 'not_master',
        summary: '无穷小是以零为极限的变量，无穷大则是绝对值无限增大的变量，两者通过倒数关系相互转化。理解高阶、同阶与等价无穷小的比较，是后续等价替换与误差估计的基础，也要注意无穷小并不是一个很小的常数。',
        keyPoints: ['无穷小的定义', '无穷小的比较', '高阶、同阶与等价', '无穷大与无穷小关系', '无穷小的运算', '有界量与无穷小', '阶的估计'],
        formulas: [
          { latex: '\\lim_{x \\to x_0}\\alpha(x)=0', note: '无穷小是极限为零的变量' },
          { latex: '\\lim\\frac{\\beta}{\\alpha}=0 \\Rightarrow \\beta \\text{ 是 } \\alpha \\text{ 的高阶无穷小}', note: '高阶无穷小的定义' },
          { latex: '\\alpha(x)\\ne 0 \\Rightarrow \\frac{1}{\\alpha(x)} \\text{ 是无穷大}', note: '非零无穷小的倒数是无穷大' }
        ],
        derivation: [
          '无穷小是以零为极限的变量，不是很小的固定常数',
          '比较两个无穷小通过求比值极限判断高阶、同阶或等价',
          '由倒数的极限关系说明无穷大与无穷小的相互转化'
        ],
        examples: [
          {
            question: '当 x→0 时比较 x² 与 x 的阶。',
            answer: 'x² 是 x 的高阶无穷小',
            steps: [
              '计算比值 lim_{x→0} x²/x = lim_{x→0} x',
              '该极限为 0',
              '比值为 0，故 x² 是 x 的高阶无穷小'
            ]
          }
        ],
        pitfalls: [
          '把无穷小理解成一个很小的常数',
          '混淆高阶无穷小与等价无穷小的判定条件'
        ],
        examTips: [
          '常考无穷小阶的比较，求比值极限即可判断',
          '注意区分高阶、同阶与等价三种情形'
        ]
      },
      {
        id: 'equivalent-infinitesimal',
        name: '等价无穷小替换',
        category: '极限计算',
        difficulty: 3,
        weight: 60,
        status: 'master',
        summary: '等价无穷小替换能在乘除结构中大幅简化极限计算，但替换有严格边界：一般只适用于乘除因子，加减项直接替换可能改变主部而得到错误结果。熟练记住常用等价式并养成替换后验算的习惯，是稳定得分的关键。',
        keyPoints: ['常用等价无穷小', '替换只适用于乘除', '加减替换的风险', 'sin x ~ x', '1-cos x ~ x²/2', 'ln(1+x) ~ x', 'e^x-1 ~ x', '替换后的验算'],
        formulas: [
          { latex: '\\sin x \\sim x', note: '正弦等价于自变量，最常用的替换' },
          { latex: '1-\\cos x \\sim \\frac{x^2}{2}', note: '一减余弦等价于 x²/2' },
          { latex: '\\ln(1+x)\\sim x,\\quad e^x-1\\sim x', note: '对数与指数函数的等价无穷小' }
        ],
        derivation: [
          '等价无穷小定义为两个无穷小比值的极限为 1',
          '由第一个重要极限得 sin x ~ x，再由半角公式得 1-cos x ~ x²/2',
          '替换只对乘除因子成立，加减项替换会丢失主部'
        ],
        examples: [
          {
            question: '求 lim_{x→0} (1-cos x)/x²。',
            answer: '1/2',
            steps: [
              'x→0 时 1-cos x ~ x²/2',
              '分子分母同为 x 的二次，替换得 (x²/2)/x²',
              '约去 x² 得极限为 1/2'
            ]
          }
        ],
        pitfalls: [
          '在加减项中直接替换，例如 sin x - x 不能替换为 0',
          '替换后不验算，导致高阶项丢失'
        ],
        examTips: [
          '乘除结构中优先使用等价无穷小简化计算',
          '加减项替换是高频失分点，须先判断是否可替换'
        ]
      },
      {
        id: 'lhopital-rule',
        name: '洛必达法则',
        category: '极限计算',
        difficulty: 4,
        weight: 80,
        status: 'consolidate',
        summary: '洛必达法则把零比零或无穷比无穷型未定式的极限转化为导数之比的极限。使用前必须核验未定式类型与可导条件，求导后若仍为未定式可重复使用，但要注意它并非万能，部分题目配合等价无穷小或代数变形会更简洁。',
        keyPoints: ['0/0 与 ∞/∞', '求导比值的极限', '适用条件核验', '可重复使用', '与等价无穷小配合', '非未定式禁用', '数列极限的转换'],
        formulas: [
          { latex: '\\lim\\frac{f(x)}{g(x)}=\\lim\\frac{f^{\\prime}(x)}{g^{\\prime}(x)}', note: '洛必达法则，仅适用于 0/0 或 ∞/∞ 未定式' },
          { latex: '\\frac{0}{0},\\ \\frac{\\infty}{\\infty}', note: '洛必达法则允许的两种未定式' },
          { latex: '\\lim\\frac{\\ln x}{x}=\\lim\\frac{1/x}{1}=0', note: '∞/∞ 型示例，求导后得 0' }
        ],
        derivation: [
          '先核验未定式类型与分子分母可导条件',
          '对分子分母分别求导后再取极限',
          '求导后仍为未定式可重复使用，直到确定'
        ],
        examples: [
          {
            question: '求 lim_{x→0} (e^x - 1)/x。',
            answer: '1',
            steps: [
              'x→0 时分子分母都趋于 0，为 0/0 型',
              '对分子分母分别求导得 e^x/1',
              'lim_{x→0} e^x = 1，故极限为 1'
            ]
          }
        ],
        pitfalls: [
          '对非未定式直接使用洛必达，导致结果错误',
          '求导后极限不存在就误以为原极限不存在'
        ],
        examTips: [
          '先用等价无穷小化简，再用洛必达可减少计算量',
          '注意洛必达不是万能，配合代数变形更稳妥'
        ]
      },
      {
        id: 'continuity',
        name: '函数连续性',
        category: '连续与间断',
        difficulty: 2,
        weight: 40,
        status: 'not_master',
        summary: '函数在一点连续等价于该点极限存在、函数值存在且两者相等，几何上表现为曲线不断开。连续函数对四则运算与复合运算封闭，初等函数在其定义区间内连续；闭区间上的连续函数还具有最值、介值与一致连续性等性质。',
        keyPoints: ['连续的三个等价表述', '左连续与右连续', '连续与极限的关系', '四则运算连续性', '复合函数连续性', '初等函数连续性', '闭区间连续性质'],
        formulas: [
          { latex: '\\lim_{x \\to x_0} f(x)=f(x_0)', note: '函数在一点连续的充要条件' },
          { latex: '\\lim_{\\Delta x\\to 0}\\Delta y = 0', note: '连续等价于函数增量趋于零' },
          { latex: '\\lim_{x \\to x_0^-} f(x)=\\lim_{x \\to x_0^+} f(x)=f(x_0)', note: '左右连续且等于函数值' }
        ],
        derivation: [
          '连续要求极限存在、函数值存在且两者相等',
          '由极限的四则运算可推出连续对四则与复合封闭',
          '初等函数在定义区间内连续，可直接代入求值'
        ],
        examples: [
          {
            question: '讨论 f(x)=x²+1 在 x=1 处的连续性。',
            answer: '连续',
            steps: [
              'lim_{x→1}(x²+1)=1²+1=2',
              'f(1)=2',
              '极限值等于函数值，故在 x=1 处连续'
            ]
          }
        ],
        pitfalls: [
          '只检查极限存在而忘记比较极限值与函数值',
          '误以为可导才能连续，顺序颠倒'
        ],
        examTips: [
          '常考给定分段函数判断在某点是否连续',
          '利用连续性求未知参数是高频题型'
        ]
      },
      {
        id: 'discontinuity',
        name: '间断点分类',
        category: '连续与间断',
        difficulty: 3,
        weight: 60,
        status: 'not_master',
        summary: '间断点按左右极限的存在情况分为第一类与第二类：左右极限都存在的是第一类，进一步分为可去与跳跃；至少一侧极限不存在的是第二类，包括无穷与振荡。分类的关键是先分别求左右极限，再对照定义判断，而不是凭函数图像猜测。',
        keyPoints: ['第一类间断点', '可去间断点', '跳跃间断点', '第二类间断点', '无穷间断点', '振荡间断点', '分类判定步骤'],
        formulas: [
          { latex: '\\lim_{x \\to x_0^-} f(x)=\\lim_{x \\to x_0^+} f(x)\\ne f(x_0)', note: '可去间断点：左右极限存在且相等但不等于函数值' },
          { latex: '\\lim_{x \\to x_0^-} f(x)\\ne \\lim_{x \\to x_0^+} f(x)', note: '跳跃间断点：左右极限存在但不相等' },
          { latex: '\\lim_{x \\to x_0} f(x)=\\infty', note: '无穷间断点，属第二类间断点' }
        ],
        derivation: [
          '先分别求左右极限判断是否存在',
          '左右极限都存在为第一类，再细分可去与跳跃',
          '至少一侧极限不存在为第二类，含无穷与振荡'
        ],
        examples: [
          {
            question: '判断 f(x)=x/|x| 在 x=0 处的间断点类型。',
            answer: '跳跃间断点（第一类）',
            steps: [
              'x→0⁺ 时 f(x)=x/x=1',
              'x→0⁻ 时 f(x)=x/(-x)=-1',
              '左右极限存在但不相等，故为跳跃间断点'
            ]
          }
        ],
        pitfalls: [
          '凭图像猜测间断类型而不求左右极限',
          '把无定义点都误当作间断点，须先确认是否可补定义'
        ],
        examTips: [
          '间断点分类是常考小题，按左右极限步骤判定',
          '可去间断点常结合补定义成连续的命题'
        ]
      },
      {
        id: 'derivative-definition',
        name: '导数定义',
        category: '导数概念',
        difficulty: 3,
        weight: 60,
        status: 'master',
        summary: '导数定义为函数增量与自变量增量之比的极限，几何意义是曲线在该点切线的斜率，物理意义是瞬时变化率。理解定义式中的增量结构与左右导数，是判断可导性、推导求导法则以及处理分段点问题的根本依据。',
        keyPoints: ['差商极限定义', '导数的几何意义', '切线斜率', '左导数与右导数', '可导必连续', '导函数', '用定义求导'],
        formulas: [
          { latex: 'f^{\\prime}(x_0)=\\lim_{\\Delta x \\to 0}\\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}', note: '导数的差商极限定义' },
          { latex: 'f^{\\prime}(x_0)=\\lim_{x \\to x_0}\\frac{f(x)-f(x_0)}{x-x_0}', note: '导数的等价定义形式' },
          { latex: 'k=f^{\\prime}(x_0)', note: '导数几何意义是切线的斜率' }
        ],
        derivation: [
          '差商是割线斜率，取极限得到切线斜率',
          '左导数与右导数分别对应两侧差商的极限',
          '用定义求导是最基本的方法，尤其适合分段点'
        ],
        examples: [
          {
            question: '用定义求 f(x)=x² 在 x=1 处的导数。',
            answer: '2',
            steps: [
              '差商 [(1+Δx)²-1]/Δx = (2Δx+Δx²)/Δx',
              '约去 Δx 得 2+Δx',
              '令 Δx→0 得 f′(1)=2'
            ]
          }
        ],
        pitfalls: [
          '把差商中的 Δx 与 x 混用，导致极限写错',
          '用求导公式直接算分段点，忽略可导性判断'
        ],
        examTips: [
          '分段函数在分界点的导数必须用定义求',
          '用定义求导是证明题常考形式'
        ]
      },
      {
        id: 'differentiability',
        name: '可导与连续的关系',
        category: '导数概念',
        difficulty: 3,
        weight: 60,
        status: 'not_master',
        summary: '可导一定连续，但连续不一定可导。尖点、角点与垂直切线处都可能连续而不可导。判断分段函数在分界点是否可导，需要分别计算左右导数并确认二者存在且相等，不能只用连续性代替可导性。',
        keyPoints: ['可导与连续的关系', '连续不一定可导', '尖点不可导', '左右导数存在且相等', '可导的充要条件', '分段点求导', '绝对值函数举例'],
        formulas: [
          { latex: 'f \\text{ 在 } x_0 \\text{ 可导} \\Rightarrow f \\text{ 在 } x_0 \\text{ 连续}', note: '可导必连续，反之不成立' },
          { latex: 'f^{\\prime}_-(x_0)=f^{\\prime}_+(x_0)', note: '可导的充要条件是左右导数存在且相等' },
          { latex: 'f(x)=|x| \\text{ 在 } 0 \\text{ 连续但不可导}', note: '连续不可导的经典反例' }
        ],
        derivation: [
          '由 Δy=f′(x_0)Δx+o(Δx) 得 Δy→0，故连续',
          '绝对值函数在零点左右导数分别为 -1 和 1，不相等',
          '尖点、角点处左右导数不同，故不可导'
        ],
        examples: [
          {
            question: '判断 f(x)=|x| 在 x=0 处是否可导。',
            answer: '连续但不可导',
            steps: [
              '左导数 lim_{h→0⁻} |h|/h = -1',
              '右导数 lim_{h→0⁺} |h|/h = 1',
              '左右导数不相等，故在 0 处不可导'
            ]
          }
        ],
        pitfalls: [
          '用连续性代替可导性，漏掉不可导情形',
          '分段点求导时只算一侧导数'
        ],
        examTips: [
          '常考判断分段函数在分界点是否可导',
          '绝对值函数在零点不可导是经典考点'
        ]
      },
      {
        id: 'derivative-rules',
        name: '求导法则',
        category: '求导法则',
        difficulty: 3,
        weight: 60,
        status: 'consolidate',
        summary: '求导法则把基本初等函数的导数扩展为复杂表达式的求导工具，包括和差、乘积、商与反函数法则。熟练记住基本导数表，并能按结构选择合适法则，是后续复合、隐函数与高阶求导的前提。',
        keyPoints: ['和差积商法则', '常数与幂函数', '基本初等函数导数表', '乘积法则', '商的求导', '反函数求导', '运算法则的组合使用'],
        formulas: [
          { latex: '(u\\pm v)^{\\prime}=u^{\\prime}\\pm v^{\\prime}', note: '和差法则' },
          { latex: '(uv)^{\\prime}=u^{\\prime}v+uv^{\\prime}', note: '乘积法则' },
          { latex: '\\left(\\frac{u}{v}\\right)^{\\prime}=\\frac{u^{\\prime}v-uv^{\\prime}}{v^2}', note: '商法则，分母平方' }
        ],
        derivation: [
          '由导数定义展开差商，用极限四则运算证明和差法则',
          '乘积法则对差商中的 (uv)(x+Δx) 配方分解',
          '商法则由乘积法则结合倒数的导数推出'
        ],
        examples: [
          {
            question: '求 f(x)=x·sin x 的导数。',
            answer: 'sin x + x·cos x',
            steps: [
              '用乘积法则 (uv)′=u′v+uv′',
              'u=x, u′=1；v=sin x, v′=cos x',
              'f′(x)=1·sin x + x·cos x'
            ]
          }
        ],
        pitfalls: [
          '忘记乘积法则中的两项相加，漏乘一项',
          '商法则分子符号写反，把 u′v 与 uv′ 顺序颠倒'
        ],
        examTips: [
          '乘积与商法则的混合求导是必考题型',
          '先化简表达式再求导可减少计算量'
        ]
      },
      {
        id: 'chain-rule',
        name: '复合函数求导',
        category: '求导法则',
        difficulty: 4,
        weight: 80,
        status: 'master',
        summary: '复合函数求导的核心是链式法则：由外向内逐层求导并相乘。多层复合时先识别最外层结构，再逐层展开，最后回代中间变量。常见的失分点是漏乘内层导数或层次划分错误，做完后可用量纲与结构反查。',
        keyPoints: ['复合结构识别', '由外向内逐层求导', '链式法则', '多层复合', '与乘积法则组合', '中间变量回代', '常见漏乘错误'],
        formulas: [
          { latex: '\\frac{dy}{dx}=\\frac{dy}{du}\\cdot\\frac{du}{dx}', note: '链式法则' },
          { latex: '(f(g(x)))^{\\prime}=f^{\\prime}(g(x))\\cdot g^{\\prime}(x)', note: '复合函数求导公式' },
          { latex: '(\\sin x^2)^{\\prime}=\\cos x^2\\cdot 2x', note: '示例：外层正弦内层平方' }
        ],
        derivation: [
          '把复合函数拆成外层与内层，由外向内逐层求导',
          '每层求导后相乘，中间变量最后回代',
          '多层复合时依次嵌套，不要漏乘内层导数'
        ],
        examples: [
          {
            question: '求 f(x)=sin(x²) 的导数。',
            answer: '2x·cos(x²)',
            steps: [
              '外层是 sin u，内层 u=x²',
              '外层导数 cos u，内层导数 2x',
              'f′(x)=cos(x²)·2x = 2x·cos(x²)'
            ]
          }
        ],
        pitfalls: [
          '漏乘内层导数，只写外层导数',
          '多层复合时层次划分错误，导致少乘中间导数'
        ],
        examTips: [
          '复合函数求导几乎每题必考，重点检查内层导数',
          '先识别最外层结构，再逐层展开'
        ]
      },
      {
        id: 'implicit-differentiation',
        name: '隐函数与参数方程求导',
        category: '求导法则',
        difficulty: 4,
        weight: 80,
        status: 'not_master',
        summary: '当函数以方程形式隐式给出时，可对等式两边同时关于自变量求导，并把因变量视为自变量的函数，再解出导数。参数方程则通过分别对参数求导后相除得到斜率。两类问题都要注意二阶导数的再求导与切线方程的应用。',
        keyPoints: ['隐函数求导步骤', '两边同时对 x 求导', '把 y 视为 x 的函数', '参数方程求导', 'dy/dx 的表示', '二阶导数的处理', '切线方程求解'],
        formulas: [
          { latex: '\\frac{dy}{dx}=-\\frac{F_x}{F_y}', note: '隐函数求导公式，F_x、F_y 为偏导' },
          { latex: '\\frac{dy}{dx}=\\frac{dy/dt}{dx/dt}', note: '参数方程求导，参数导数之比' },
          { latex: '\\frac{d^2y}{dx^2}=\\frac{d}{dx}\\left(\\frac{dy}{dx}\\right)', note: '二阶导数需对 x 再求一次' }
        ],
        derivation: [
          '隐函数求导时对等式两边同时关于 x 求导',
          '把 y 视为 x 的函数，链式法则产生 dy/dx 项',
          '参数方程分别对 t 求导后相除得到斜率'
        ],
        examples: [
          {
            question: '设 x²+y²=1，求 dy/dx。',
            answer: '-x/y',
            steps: [
              '两边对 x 求导：2x+2y·dy/dx=0',
              '移项得 2y·dy/dx=-2x',
              '解得 dy/dx=-x/y'
            ]
          }
        ],
        pitfalls: [
          '对 y² 求导时漏掉链式法则中的 dy/dx',
          '二阶导数忘记再对 x 求导，直接再对 t 求导'
        ],
        examTips: [
          '隐函数求导常与切线方程结合考查',
          '参数方程的二阶导数是高频易错点'
        ]
      },
      {
        id: 'higher-order-derivative',
        name: '高阶导数',
        category: '高阶导数与微分',
        difficulty: 4,
        weight: 80,
        status: 'not_master',
        summary: '高阶导数是导数的反复求导，二阶导数刻画变化率的变化率，与凹凸性和加速度直接相关。常用函数的高阶导数具有规律性，乘积的高阶导数可用莱布尼茨公式；隐函数与参数方程的二阶导数需要回到定义逐层计算。',
        keyPoints: ['高阶导数记号', '逐阶求导', '常见函数的高阶导', '莱布尼茨公式', '二阶导数的意义', '隐函数二阶导', '参数方程二阶导'],
        formulas: [
          { latex: 'f^{(n)}(x)=\\frac{d^n}{dx^n}f(x)', note: '高阶导数的记号' },
          { latex: '(e^x)^{(n)}=e^x,\\quad (\\sin x)^{(n)}=\\sin(x+\\frac{n\\pi}{2})', note: '常见函数高阶导的规律' },
          { latex: '(uv)^{(n)}=\\sum_{k=0}^{n}\\binom{n}{k}u^{(k)}v^{(n-k)}', note: '莱布尼茨公式' }
        ],
        derivation: [
          '高阶导数是对导数逐阶再求导',
          '指数与三角函数的 n 阶导具有周期性规律',
          '乘积高阶导用莱布尼茨公式展开'
        ],
        examples: [
          {
            question: '求 f(x)=x³ 的三阶导数。',
            answer: '6',
            steps: [
              'f′(x)=3x²',
              'f″(x)=6x',
              'f‴(x)=6'
            ]
          }
        ],
        pitfalls: [
          '混淆二阶导数记号 f″ 与 (f′)²',
          '对隐函数或参数方程求二阶导时漏掉再对 x 求导'
        ],
        examTips: [
          '常考常见函数的 n 阶导数规律',
          '莱布尼茨公式用于乘积的高阶导'
        ]
      },
      {
        id: 'differential',
        name: '微分与线性近似',
        category: '高阶导数与微分',
        difficulty: 3,
        weight: 60,
        status: 'consolidate',
        summary: '微分描述函数增量的线性主部，可微与可导在一元函数中等价。微分形式不变性使复合运算中的微分表达保持简洁，而线性近似与误差估计则把微分用于近似计算，是工程与数值分析中的常用手段。',
        keyPoints: ['微分定义', '可微与可导等价', 'dy=f^{\\prime}(x)dx', '线性近似', '误差估计', '微分形式不变性', '近似计算应用'],
        formulas: [
          { latex: 'dy=f^{\\prime}(x)\\,dx', note: '微分的定义，函数增量的线性主部' },
          { latex: 'f(x_0+\\Delta x)\\approx f(x_0)+f^{\\prime}(x_0)\\Delta x', note: '线性近似公式' },
          { latex: '\\Delta y=dy+o(\\Delta x)', note: '增量与微分相差高阶无穷小' }
        ],
        derivation: [
          '可微等价于可导，dy=f′(x)Δx',
          '把 Δy 用切线近似，得到线性近似公式',
          '误差由 o(Δx) 控制，Δx 越小越精确'
        ],
        examples: [
          {
            question: '用微分近似计算 √(4.01)。',
            answer: '约 2.0025',
            steps: [
              '取 f(x)=√x，x_0=4，Δx=0.01',
              'f′(x)=1/(2√x)，f′(4)=1/4',
              '√4.01 ≈ 2 + (1/4)·0.01 = 2.0025'
            ]
          }
        ],
        pitfalls: [
          '把微分 dy 与增量 Δy 混为一谈',
          '线性近似时选错展开点导致误差过大'
        ],
        examTips: [
          '常考用微分近似计算无理数或根式',
          '微分与可导等价是一元函数的重要结论'
        ]
      },
      {
        id: 'rolle-theorem',
        name: '罗尔定理',
        category: '微分中值定理',
        difficulty: 3,
        weight: 60,
        status: 'not_master',
        summary: '罗尔定理指出：闭区间连续、开区间可导且两端函数值相等时，区间内至少存在一点导数为零。三个条件缺一不可，几何上表现为曲线存在水平切线。它是拉格朗日中值定理与泰勒公式证明的基础工具。',
        keyPoints: ['三个前提条件', '开区间可导', '闭区间连续', '端点函数值相等', '至少存在一点导数为零', '条件缺失的反例', '几何直观'],
        formulas: [
          { latex: 'f(a)=f(b) \\Rightarrow \\exists\\xi\\in(a,b),\\ f^{\\prime}(\\xi)=0', note: '罗尔定理结论' },
          { latex: 'f \\text{ 在 }[a,b] \\text{ 连续，在 }(a,b) \\text{ 可导}', note: '罗尔定理的两个可微性前提' },
          { latex: 'f(a)=f(b)', note: '端点函数值相等是第三个前提' }
        ],
        derivation: [
          '三个条件：闭区间连续、开区间可导、端点函数值相等',
          '由闭区间连续取到最值，最值点导数为零',
          '条件缺失时结论可能不成立，如端点不等'
        ],
        examples: [
          {
            question: '验证 f(x)=x²-x 在 [0,1] 上满足罗尔定理。',
            answer: '存在 ξ=1/2 使 f′(ξ)=0',
            steps: [
              'f 在 [0,1] 连续，在 (0,1) 可导，且 f(0)=f(1)=0',
              'f′(x)=2x-1',
              '令 f′(ξ)=2ξ-1=0，得 ξ=1/2 ∈ (0,1)'
            ]
          }
        ],
        pitfalls: [
          '漏掉端点函数值相等这个条件',
          '把结论误写成 f(ξ)=0 而不是 f′(ξ)=0'
        ],
        examTips: [
          '常考验证或应用罗尔定理找 ξ',
          '三个前提条件缺一不可，注意反例'
        ]
      },
      {
        id: 'lagrange-mean-value',
        name: '拉格朗日中值定理',
        category: '微分中值定理',
        difficulty: 4,
        weight: 80,
        status: 'consolidate',
        summary: '拉格朗日中值定理把函数在区间上的增量表示为某点导数与区间长度之积，是连接局部导数与整体变化的核心桥梁。它可用于证明不等式、判断单调性以及估计函数值，使用时要先核验连续与可导条件。',
        keyPoints: ['拉格朗日公式', '与罗尔定理的关系', '辅助函数构造', '有限增量公式', '函数单调性判定', '证明不等式', '条件核验'],
        formulas: [
          { latex: 'f(b)-f(a)=f^{\\prime}(\\xi)(b-a)', note: '拉格朗日中值定理结论' },
          { latex: '\\xi=a+\\theta(b-a),\\ 0<\\theta<1', note: 'ξ 的另一种表示' },
          { latex: 'f^{\\prime}(x)=0 \\Rightarrow f(x)\\equiv C', note: '由中值定理推得导数为零则函数为常数' }
        ],
        derivation: [
          '由罗尔定理构造辅助函数 φ(x)=f(x)-kx',
          '选 k 使 φ(a)=φ(b)，即 k=(f(b)-f(a))/(b-a)',
          '对 φ 用罗尔定理得 φ′(ξ)=0，即得结论'
        ],
        examples: [
          {
            question: '验证 f(x)=x² 在 [1,3] 上满足拉格朗日中值定理并求 ξ。',
            answer: 'ξ=2',
            steps: [
              'f(b)-f(a)=9-1=8，b-a=2',
              'f′(x)=2x，令 2ξ=8/2=4',
              '解得 ξ=2 ∈ (1,3)'
            ]
          }
        ],
        pitfalls: [
          '忘记核验闭区间连续、开区间可导',
          '把 f(b)-f(a) 与 f′(ξ)(b-a) 的对应关系写反'
        ],
        examTips: [
          '常考用中值定理证明不等式或等式',
          '构造辅助函数是解题关键'
        ]
      },
      {
        id: 'taylor-formula',
        name: '泰勒公式',
        category: '微分中值定理',
        difficulty: 5,
        weight: 100,
        status: 'not_master',
        summary: '泰勒公式用多项式逼近函数，并用余项刻画逼近误差。理解皮亚诺余项与拉格朗日余项的区别，熟记常用函数的麦克劳林展开，是处理极限、近似计算与不等式证明的高阶工具；展开阶数要与题目精度匹配。',
        keyPoints: ['泰勒多项式', '皮亚诺余项', '拉格朗日余项', '麦克劳林公式', '常用展开式', '展开阶数选择', '近似与误差'],
        formulas: [
          { latex: 'f(x)=\\sum_{k=0}^{n}\\frac{f^{(k)}(x_0)}{k!}(x-x_0)^k+R_n(x)', note: '泰勒公式一般形式' },
          { latex: 'R_n(x)=o((x-x_0)^n)', note: '皮亚诺余项，用于极限计算' },
          { latex: 'e^x=1+x+\\frac{x^2}{2!}+\\cdots+\\frac{x^n}{n!}+o(x^n)', note: '指数函数的麦克劳林展开' }
        ],
        derivation: [
          '用多项式在 x_0 处的各阶导数匹配函数值',
          '皮亚诺余项刻画 x→x_0 时的逼近误差',
          '拉格朗日余项给出误差的定量估计'
        ],
        examples: [
          {
            question: '写出 sin x 在 x=0 处的三阶麦克劳林展开。',
            answer: 'sin x = x - x³/6 + o(x³)',
            steps: [
              'sin 0=0，sin′0=1，sin″0=0，sin‴0=-1',
              '代入麦克劳林公式 f(0)+f′(0)x+f″(0)x²/2!+f‴(0)x³/3!',
              '得 sin x = x - x³/3! + o(x³) = x - x³/6 + o(x³)'
            ]
          }
        ],
        pitfalls: [
          '混淆皮亚诺余项与拉格朗日余项的使用场景',
          '展开阶数不足导致极限或近似计算错误'
        ],
        examTips: [
          '常考用泰勒展开求极限，注意展开到足够阶数',
          '熟记 e^x、sin x、cos x、ln(1+x) 的展开式'
        ]
      },
      {
        id: 'derivative-application',
        name: '导数与单调性极值',
        category: '导数应用',
        difficulty: 4,
        weight: 80,
        status: 'consolidate',
        summary: '导数符号决定函数单调性，极值点出现在导数为零或导数不存在的点，并需用一阶或二阶充分条件确认。结合凹凸性、拐点与最值方法，可以系统解决函数作图与优化建模问题；实际应用还要检查端点与可行域边界。',
        keyPoints: ['单调性与导数符号', '极值必要条件', '极值充分条件', '最值问题', '凹凸性与二阶导', '拐点判定', '实际优化建模'],
        formulas: [
          { latex: 'f^{\\prime}(x)>0 \\Rightarrow f \\text{ 单调递增}', note: '导数符号决定单调性' },
          { latex: 'f^{\\prime}(x_0)=0', note: '极值的必要条件' },
          { latex: 'f^{\\prime\\prime}(x_0)<0 \\Rightarrow x_0 \\text{ 为极大值点}', note: '二阶导数充分条件' }
        ],
        derivation: [
          '由拉格朗日中值定理把单调性与导数符号联系起来',
          '极值点必是驻点或不可导点，反之不成立',
          '用一阶导变号或二阶导符号判断极值'
        ],
        examples: [
          {
            question: '求 f(x)=x³-3x 的单调区间与极值。',
            answer: '(-∞,-1)增、(-1,1)减、(1,∞)增；极大值 2，极小值 -2',
            steps: [
              'f′(x)=3x²-3=3(x-1)(x+1)',
              '令 f′(x)=0 得 x=±1',
              'x<-1 时 f′>0 增；-1<x<1 时 f′<0 减；x>1 时 f′>0 增，故极大 f(-1)=2，极小 f(1)=-2'
            ]
          }
        ],
        pitfalls: [
          '把 f′(x)=0 误当作极值的充分条件',
          '求最值时漏掉区间端点或不可导点'
        ],
        examTips: [
          '单调区间与极值是最值问题的基础，必考',
          '先求导找驻点，再用一阶或二阶条件判定'
        ]
      },

      /* =========================================================
         学科知识体系数据生成 · 批次：函数与极限（10 个节点）
         - 仅追加数据，不改动上方任何既有节点与依赖
         - 字段严格按复习卡片规范：summary / keyPoints / formulas /
           derivation / examples / pitfalls / examTips
         ========================================================= */
      {
        id: 'function-concept',
        name: '函数概念与性质',
        category: '极限基础',
        difficulty: 2,
        status: 'not_master',
        summary: '函数刻画两个变量之间的确定对应关系：对定义域内每个自变量，按对应法则有唯一确定的函数值。理解定义域、对应法则与值域三要素，掌握有界性、单调性、奇偶性、周期性等基本性质，是后续讨论极限、连续与导数的共同前提。许多极限题的第一步就是先确定定义域与分段结构，因此这部分看似基础，却直接影响后面所有计算的正确性。',
        keyPoints: [
          '函数三要素是定义域、对应法则与值域',
          '两个函数相同要求定义域与对应法则都相同',
          '分段函数在不同区间使用不同的表达式',
          '有界性指存在正数 M 使绝对值不超过 M',
          '单调性由区间上任意两点的函数值大小决定',
          '奇函数满足 f(-x) 等于负的 f(x)',
          '偶函数满足 f(-x) 等于 f(x)',
          '周期函数满足 f(x+T)=f(x)，T 为非零常数',
          '复合函数要求内层函数值落在外层定义域内',
          '反函数存在的充分条件是函数严格单调'
        ],
        formulas: [
          { latex: 'y=f(x),\\ x\\in D', note: '函数是定义域 D 上的对应关系' },
          { latex: 'f(-x)=-f(x)', note: '奇函数的判定式，图像关于原点对称' },
          { latex: 'f(-x)=f(x)', note: '偶函数的判定式，图像关于 y 轴对称' }
        ],
        derivation: [
          '两个函数相同看三要素，定义域不同即视为不同函数',
          '有界性可化为求绝对值在定义域上的一个上界',
          '判断奇偶性前必须先检查定义域是否关于原点对称'
        ],
        examples: [
          {
            question: '判断 f(x)=ln(x+√(x²+1)) 的奇偶性。',
            answer: 'f(x) 是奇函数。',
            steps: [
              '定义域为全体实数，关于原点对称',
              '计算 f(-x)=ln(√(x²+1)-x)',
              '由 (√(x²+1)-x)(√(x²+1)+x)=1，得 f(-x)=-f(x)，故为奇函数'
            ]
          }
        ],
        pitfalls: [
          '判断奇偶性时忘记先检查定义域是否关于原点对称',
          '把值域与定义域混淆，求反函数时写错范围',
          '只写外层函数定义域，漏掉内层函数的约束',
          '分段函数在分界点重复写区间或漏写区间'
        ],
        examTips: [
          '常考求定义域、判断奇偶性与单调性',
          '选择题常用两个函数是否相同的判定',
          '复合函数定义域是期末高频小题'
        ]
      },
      {
        id: 'seq-limit',
        name: '数列极限',
        category: '极限基础',
        difficulty: 3,
        status: 'consolidate',
        summary: '数列极限描述当项数无限增大时通项趋近的固定值。ε-N 定义把无限接近翻译成：任意给定精度 ε，都能找到序号 N，使之后所有项都落在极限值的 ε 邻域内。收敛数列的极限唯一，且有界性、保号性与四则运算法则都由此推出。它是最朴素的极限模型，也是理解函数极限与级数敛散性的基础。',
        keyPoints: [
          'ε-N 定义中 ε 任意而 N 依赖 ε',
          '收敛数列的极限唯一，且任意子列同极限',
          '收敛数列一定有界，有界数列未必收敛',
          '改变数列的有限项不影响其敛散性',
          '夹逼准则要求两端数列的极限相同',
          '单调递增且有上界的数列一定收敛',
          '四则运算法则要求各数列极限都存在',
          '定义中 N 只要求存在，不要求最小',
          '有界但来回振荡的数列可能不收敛',
          '数列收敛的必要条件是该数列有界'
        ],
        formulas: [
          { latex: '\\lim_{n\\to\\infty}a_n=A\\iff\\forall\\varepsilon>0,\\ \\exists N,\\ n>N\\Rightarrow|a_n-A|<\\varepsilon', note: '数列极限的 ε-N 定义' },
          { latex: '0<|q|<1\\Rightarrow\\lim_{n\\to\\infty}q^n=0', note: '等比数列的极限，公比绝对值小于一' },
          { latex: 'a_n\\le b_n\\le c_n,\\ \\lim a_n=\\lim c_n=A\\Rightarrow\\lim b_n=A', note: '夹逼准则的数列形式' }
        ],
        derivation: [
          '由 ε 的任意性，用绝对值不等式控制项与极限的接近程度',
          '利用三角不等式可证明极限唯一与收敛必有界',
          '单调有界准则通过上确界构造出极限值'
        ],
        examples: [
          {
            question: '求极限 lim_{n→∞}(1+2+…+n)/n²。',
            answer: '极限为 1/2。',
            steps: [
              '分子求和得 1+2+…+n=n(n+1)/2',
              '原式化为 n(n+1)/(2n²)=(1+1/n)/2',
              '令 n→∞，由 1/n→0 得极限为 1/2'
            ]
          },
          {
            question: '用定义说明 lim_{n→∞}1/n=0 时 N 应如何取。',
            answer: '对任意 ε>0，取 N=⌊1/ε⌋ 即可。',
            steps: [
              '要使 |1/n-0|=1/n<ε，只需 n>1/ε',
              '取 N=⌊1/ε⌋，则当 n>N 时必有 1/n<ε',
              '因此按定义极限为零'
            ]
          }
        ],
        pitfalls: [
          '把 N 写成依赖 n，弄反 ε 与 N 的量词顺序',
          '认为有界数列一定收敛，例如负一的 n 次方',
          '拆分四则运算前不检查各极限是否存在',
          '分段数列忽略 n 的取值起点，导致首项错位'
        ],
        examTips: [
          '定义证明题通常只需按 ε 找出对应的 N',
          '夹逼准则多用于含 n 项和或根式的极限',
          '选择题常考有界、收敛与子列之间的关系'
        ]
      },
      {
        id: 'function-limit-basic',
        name: '函数极限',
        category: '极限基础',
        difficulty: 3,
        status: 'consolidate',
        summary: '函数极限研究自变量趋近某一点或无穷远时函数值的走向，是连续性、导数与积分共同的分析基础。它与函数在该点是否有定义、取什么值无关，只关心去心邻域内的变化趋势。理解 ε-δ 定义、左右极限与极限存在的充要条件，才能正确处理分段函数、绝对值函数在分界点的问题。',
        keyPoints: [
          '函数极限只与去心邻域内的取值有关',
          'ε-δ 定义中 δ 依赖 ε 且必须为正',
          '极限存在要求左右极限存在并且相等',
          '函数在一点有极限与该点函数值无关',
          '自变量趋于无穷时用 X 控制绝对值',
          '局部有界性指极限存在则附近有界',
          '保号性指极限为正则附近函数值为正',
          '分段函数在分界点必须分别求左右极限',
          '左右极限都存在且相等才可拼接为极限'
        ],
        formulas: [
          { latex: '\\lim_{x\\to x_0}f(x)=A\\iff\\forall\\varepsilon>0,\\exists\\delta>0,\\ 0<|x-x_0|<\\delta\\Rightarrow|f(x)-A|<\\varepsilon', note: '函数极限的 ε-δ 定义' },
          { latex: '\\lim_{x\\to x_0}f(x)=A\\iff\\lim_{x\\to x_0^-}f(x)=\\lim_{x\\to x_0^+}f(x)=A', note: '极限存在等价于左右极限同值' },
          { latex: '\\lim_{x\\to\\infty}f(x)=A', note: '自变量趋于无穷时的极限记号' }
        ],
        derivation: [
          '由 |f(x)-A|<ε 反解出 0<|x-x₀|<δ，从而确定 δ',
          '左右极限同值可拼成完整极限，反之可拆开分别讨论',
          '无穷远极限用 X 控制绝对值足够大的部分'
        ],
        examples: [
          {
            question: '设 f(x)=|x|/x（x≠0），求 x→0 时的左右极限并判断极限是否存在。',
            answer: '左极限为 -1，右极限为 1，极限不存在。',
            steps: [
              '当 x<0 时 |x|=-x，故 f(x)=-1',
              '当 x>0 时 |x|=x，故 f(x)=1',
              '左右极限不相等，所以 x→0 时极限不存在'
            ]
          },
          {
            question: '求 lim_{x→1}(x²-1)/(x-1)。',
            answer: '极限为 2。',
            steps: [
              '定义域要求 x≠1，恰为去心邻域',
              '因式分解并约分得 x+1（x≠1）',
              '代入 x=1 得极限为 2'
            ]
          }
        ],
        pitfalls: [
          '把该点函数值直接当作极限值代入',
          '只算出一侧极限就下结论',
          '忘记去心条件，用函数值参与比较',
          '分段点两侧表达式用错所属区间'
        ],
        examTips: [
          '分段函数在分界点必考左右极限',
          'ε-δ 证明题按定义凑出 δ 即可',
          '含绝对值或根式的极限先化简再判断'
        ]
      },
      {
        id: 'infinitesimal-infinity',
        name: '无穷小与无穷大',
        category: '极限基础',
        difficulty: 2,
        status: 'not_master',
        summary: '无穷小是以零为极限的变量，无穷大是绝对值无限增大的变量，两者通过倒数关系相互转化。它们都不是某个固定的小数或大数，而是描述变化趋势。掌握高阶、同阶与等价无穷小的比较，以及有界量与无穷小之积仍为无穷小，是后续学习等价无穷小替换与误差估计的直接基础。',
        keyPoints: [
          '无穷小是极限为零的变量，不是常数',
          '有限个无穷小之和与乘积仍是无穷小',
          '有界量与无穷小之积仍然是无穷小',
          '非零无穷大的倒数一定是一个无穷小',
          '高阶无穷小记作小 o，比值趋于零',
          '同阶无穷小之比的极限为非零常数',
          '等价无穷小之比在同一过程中极限为一',
          '无穷大之间同样用阶来比较增长速度',
          '两个无穷小之和未必是更高阶无穷小'
        ],
        formulas: [
          { latex: '\\lim_{x\\to x_0}\\alpha(x)=0', note: '无穷小的定义式' },
          { latex: '\\lim_{x\\to x_0}\\frac{\\beta(x)}{\\alpha(x)}=0', note: 'β 是 α 的高阶无穷小，记 β=o(α)' },
          { latex: '\\lim_{x\\to x_0}\\frac{1}{f(x)}=0', note: '非零无穷大的倒数趋于零' }
        ],
        derivation: [
          '由极限定义，任意 ε 下绝对值为无穷小即说明其趋于零',
          '用两个无穷小比值的极限定义高阶、同阶与等价',
          '无穷大与无穷小互为倒数，可由极限运算法则推出'
        ],
        examples: [
          {
            question: '当 x→0 时，比较 α=x² 与 β=3x 的阶。',
            answer: 'α 是 β 的高阶无穷小，即 α=o(β)。',
            steps: [
              '计算比值 α/β=x²/(3x)=x/3',
              '当 x→0 时 x/3→0',
              '比值极限为零，故 α 是 β 的高阶无穷小'
            ]
          },
          {
            question: '当 x→0 时，判断 sin x 与 x 是否等价。',
            answer: '二者等价，即 sin x~x。',
            steps: [
              '写出比值 sin x/x',
              '由第一个重要极限得该比值趋于 1',
              '比值极限为一，故二者是等价无穷小'
            ]
          }
        ],
        pitfalls: [
          '把无穷小当成零或很小的常数参与运算',
          '认为两个无穷小之和一定是更高阶无穷小',
          '忽略无穷大取倒数前必须非零的前提',
          '比较阶时忘记说明自变量的趋向过程'
        ],
        examTips: [
          '常考判断无穷小阶的高低',
          '无穷小乘有界量是选择题常客',
          '极限计算中先用等价无穷小简化再求值'
        ]
      },
      {
        id: 'limit-operations',
        name: '极限运算法则',
        category: '极限基础',
        difficulty: 3,
        status: 'master',
        summary: '极限运算法则把复杂表达式拆成若干基本极限分别计算，包括四则运算、复合函数极限、夹逼准则与变量替换。使用前必须确认各部分极限都存在，且分母极限不为零。遇到零比零、无穷比无穷等未定式时，应先约分、通分或有理化，再决定能否代入。它是整个极限计算章节的操作手册。',
        keyPoints: [
          '四则运算法则要求参与运算的极限都存在',
          '商的法则额外要求分母极限不为零',
          '有限个函数和的极限等于极限之和',
          '无穷小与有界量之积仍然是无穷小',
          '夹逼准则适用于两端易求中间难求的极限',
          '变量替换后自变量趋向过程要同步改写',
          '零比零型未定式必须先变形再求极限',
          '无穷比无穷可同除最高次幂后计算',
          '复合函数求极限要求外层函数连续'
        ],
        formulas: [
          { latex: '\\lim[f(x)\\pm g(x)]=\\lim f(x)\\pm\\lim g(x)', note: '和差的极限运算法则' },
          { latex: '\\lim[f(x)g(x)]=\\lim f(x)\\cdot\\lim g(x)', note: '乘积的极限运算法则' },
          { latex: '\\lim\\frac{f(x)}{g(x)}=\\frac{\\lim f(x)}{\\lim g(x)},\\ \\lim g(x)\\ne0', note: '商的极限运算法则' },
          { latex: '\\lim_{x\\to x_0}g(f(x))=g\\left(\\lim_{x\\to x_0}f(x)\\right)', note: '外层函数在极限值处连续时成立' }
        ],
        derivation: [
          '由极限定义分别控制两个函数与各自极限的偏差即可证和差积',
          '商法则需先说明分母最终不为零且有正下界',
          '夹逼准则用同一个 ε 同时约束两端再传递到中间'
        ],
        examples: [
          {
            question: '求 lim_{x→∞}(3x²+2x-1)/(x²-5)。',
            answer: '极限为 3。',
            steps: [
              '分子分母同除以 x²',
              '得到 (3+2/x-1/x²)/(1-5/x²)',
              '由 1/x→0、1/x²→0，极限为 3/1=3'
            ]
          },
          {
            question: '求 lim_{x→2}(x²-4)/(x-2)。',
            answer: '极限为 4。',
            steps: [
              '因式分解得 x²-4=(x-2)(x+2)',
              '在 x≠2 时约去 x-2',
              '代入 x=2 得极限为 4'
            ]
          }
        ],
        pitfalls: [
          '分母极限为零时仍直接套用商法则',
          '忽略各极限存在的前提强行拆分',
          '无穷比无穷型不做变形直接代入',
          '变量替换后仍沿用旧的趋向过程'
        ],
        examTips: [
          '有理式在无穷远处的极限看最高次项',
          '零比零型优先考虑因式分解或有理化',
          '夹逼准则常与 n 项和、三角函数放缩结合'
        ]
      },
      {
        id: 'two-key-limits',
        name: '两个重要极限',
        category: '极限基础',
        difficulty: 4,
        status: 'not_master',
        summary: '两个重要极限是极限计算的支柱结论：正弦与自变量之比在自变量趋于零时极限为一，以及底数趋近一、指数趋于无穷时得到自然常数 e。前者处理三角型未定式，后者处理一的无穷次幂型幂指函数。掌握它们的等价变形与适用条件，能把大量看似复杂的极限化归为两种标准形式。',
        keyPoints: [
          '正弦与自变量之比在零处极限为一',
          '第一个重要极限要求角与分母结构一致',
          '第二个重要极限给出自然常数 e 的定义',
          '一的无穷次幂型是第二个极限的识别标志',
          '一加 x 的 x 分之一次方极限为 e',
          '使用前必须把表达式化为标准形式',
          '幂指函数可先取对数化为乘积再求极限',
          '底数趋于一且指数趋于无穷才是该型'
        ],
        formulas: [
          { latex: '\\lim_{x\\to0}\\frac{\\sin x}{x}=1', note: '第一个重要极限' },
          { latex: '\\lim_{x\\to\\infty}\\left(1+\\frac1x\\right)^x=e', note: '第二个重要极限' },
          { latex: '\\lim_{x\\to0}(1+x)^{1/x}=e', note: '第二个重要极限的等价形式' }
        ],
        derivation: [
          'sin x/x 的极限可由单位圆中三角形与扇形面积夹逼得到',
          '利用单调有界准则证明 (1+1/x)^x 收敛，其极限记为 e',
          '把 sin(ax)/x 写成 a·sin(ax)/(ax) 化为标准型'
        ],
        examples: [
          {
            question: '求 lim_{x→0}sin 3x/x。',
            answer: '极限为 3。',
            steps: [
              '将表达式凑成标准形式：sin3x/x=3·sin3x/(3x)',
              '令 u=3x，当 x→0 时 u→0',
              '由 sin u/u→1，原极限为 3·1=3'
            ]
          },
          {
            question: '求 lim_{x→∞}(1+2/x)^x。',
            answer: '极限为 e²。',
            steps: [
              '改写为 [(1+2/x)^(x/2)]²',
              '令 u=x/2，当 x→∞ 时 u→∞',
              '方括号内趋于 e，故原极限为 e²'
            ]
          }
        ],
        pitfalls: [
          '把 sin x/x 的极限误写成零',
          '忽略角的系数，未凑成同分母的标准型',
          '把一的无穷次幂直接当成一计算',
          '底数结构不匹配时仍硬套第二个重要极限'
        ],
        examTips: [
          '三角型零比零极限优先用第一个重要极限',
          '幂指型极限先判断是否为一的无穷次幂型',
          '常考化归标准形式后的系数处理'
        ]
      },
      {
        id: 'equiv-infinitesimal',
        name: '等价无穷小替换',
        category: '极限基础',
        difficulty: 3,
        status: 'master',
        summary: '等价无穷小替换把乘除结构中的因子换成更简单的等价量，从而快速消去未定式。常用结论有正弦与自变量等价、一减余弦与二分之平方等价、对数与自变量等价。替换的关键边界是：一般只对乘除因子整体替换，加减项直接替换可能改变主部导致错误；拿不准时先变形再判断。',
        keyPoints: [
          '等价无穷小指两者比值的极限等于一',
          'x 趋于零时正弦、正切都与 x 等价',
          '一减余弦与二分之 x 平方是等价无穷小',
          '对数一加 x 与 x 等价，指数减一也等价',
          '替换一般只适用于乘除中的整体因子',
          '加减项直接替换可能改变主部而出错',
          '替换后应检查是否遗漏高阶修正项',
          '乘除结构中不同因子可以分别替换'
        ],
        formulas: [
          { latex: '\\sin x\\sim x,\\quad\\tan x\\sim x\\quad(x\\to0)', note: '一阶等价无穷小' },
          { latex: '1-\\cos x\\sim\\frac{x^2}{2}\\quad(x\\to0)', note: '二阶等价无穷小' },
          { latex: '\\ln(1+x)\\sim x,\\quad e^x-1\\sim x\\quad(x\\to0)', note: '对数与指数型等价无穷小' },
          { latex: '\\alpha\\sim\\beta\\iff\\lim\\frac{\\alpha}{\\beta}=1', note: '等价无穷小的定义' }
        ],
        derivation: [
          '等价关系由两个无穷小比值的极限为一直接定义',
          '1-cos x 用半角公式化为 2sin²(x/2) 后与 x²/2 比较',
          'ln(1+x) 与 e^x-1 的等价可由标准极限或展开得到'
        ],
        examples: [
          {
            question: '求 lim_{x→0}(1-cos x)/x²。',
            answer: '极限为 1/2。',
            steps: [
              '由 1-cos x~x²/2',
              '原式等价于 (x²/2)/x²',
              '化简得 1/2，替换只发生在分子整体，合法'
            ]
          },
          {
            question: '求 lim_{x→0}(tan x-sin x)/x³。',
            answer: '极限为 1/2。',
            steps: [
              '变形得 tanx-sinx=sinx(1-cosx)/cosx',
              '用 sinx~x、1-cosx~x²/2，且 cosx→1',
              '原式等价于 x·(x²/2)/x³=1/2'
            ]
          }
        ],
        pitfalls: [
          '在加减式中把 tan x 直接换成 x 再相减',
          '忘记一减余弦是二阶无穷小',
          '替换时漏掉表达式前的常数系数',
          '在 x 不趋于零时套用趋于零的等价式'
        ],
        examTips: [
          '乘除型极限优先用等价无穷小化简',
          '加减型先变形为乘积再替换',
          '常考一减余弦与 x²/2 的配对'
        ]
      },
      {
        id: 'continuity-basic',
        name: '连续性',
        category: '极限基础',
        difficulty: 2,
        status: 'consolidate',
        summary: '函数在一点连续，等价于该点极限存在、函数值存在且两者相等，几何上表现为曲线在该点不断开。连续函数对四则运算与复合运算封闭，初等函数在其定义区间内连续。判断连续性的标准动作是：先看函数值是否有定义，再求极限，最后比较二者是否相等。它是导数与闭区间性质的前提。',
        keyPoints: [
          '连续的三个条件是有定义、有极限且相等',
          '函数在一点连续等价于左右都连续',
          '连续函数的和差积商仍连续，分母非零',
          '内外层都连续时复合函数仍然连续',
          '基本初等函数在其定义区间内连续',
          '连续性与可导性是两个不同的概念',
          '分段函数在分界点需按定义检验连续性',
          '极限值等于函数值是连续的核心等式'
        ],
        formulas: [
          { latex: '\\lim_{x\\to x_0}f(x)=f(x_0)', note: '函数在一点连续的定义式' },
          { latex: '\\lim_{\\Delta x\\to0}\\Delta y=0', note: '增量形式的连续定义' },
          { latex: '\\lim_{x\\to x_0^-}f(x)=f(x_0)', note: '左连续条件，右连续同理' }
        ],
        derivation: [
          '把极限定义式中的极限值换成函数值即得连续定义',
          '增量形式等价于自变量增量趋于零时函数增量也趋于零',
          '左右连续同时成立才能拼出该点连续'
        ],
        examples: [
          {
            question: '设 f(x)=(x²-1)/(x-1)（x≠1），f(1)=a，问 a 取何值时 f 在 x=1 处连续。',
            answer: 'a=2。',
            steps: [
              '当 x≠1 时约分得 f(x)=x+1',
              'x→1 时极限为 2',
              '连续要求 f(1)=a 等于极限值，故 a=2'
            ]
          },
          {
            question: '判断 f(x)=|x| 在 x=0 处是否连续。',
            answer: '连续。',
            steps: [
              '左极限 lim_{x→0⁻}|x|=0',
              '右极限 lim_{x→0⁺}|x|=0',
              '两侧极限相等且等于 f(0)=0，故连续'
            ]
          }
        ],
        pitfalls: [
          '只验证极限存在就断言函数连续',
          '忽略函数在该点是否有定义',
          '把连续与可导混为一谈',
          '分段点两侧误用同一个表达式'
        ],
        examTips: [
          '分段函数连续性常考待定参数的确定',
          '判断初等函数连续性先看定义区间',
          '连续性与间断点分类常合并出题'
        ]
      },
      {
        id: 'discontinuity-basic',
        name: '间断点分类',
        category: '极限基础',
        difficulty: 3,
        status: 'not_master',
        summary: '间断点按左右极限的存在情况分为两类：左右极限都存在的为第一类，其中二者相等但函数值缺失或不等的是可去间断点，二者不等的是跳跃间断点；至少一侧极限不存在的为第二类，包括无穷间断点与振荡间断点。判定的正确顺序是先找无定义点或分段点，再分别算左右极限，最后归类。',
        keyPoints: [
          '第一类间断点的左右极限都必须存在',
          '左右极限相等但函数值缺失为可去间断点',
          '左右极限都存在但不相等的为跳跃间断点',
          '第二类间断点至少有一侧极限不存在',
          '函数值趋于无穷的间断点称为无穷间断点',
          '函数值来回振荡且无极限的是振荡间断点',
          '分类前必须先确认该点确实不连续',
          '可去间断点补充定义后可以变为连续'
        ],
        formulas: [
          { latex: '\\lim_{x\\to x_0^-}f(x)\\ne\\lim_{x\\to x_0^+}f(x)', note: '跳跃间断点的左右极限特征' },
          { latex: 'f(x_0)\\ \\text{无定义或}\\ \\lim_{x\\to x_0}f(x)\\ne f(x_0)', note: '可去间断点的判定线索' },
          { latex: '\\lim_{x\\to x_0}|f(x)|=+\\infty', note: '无穷间断点的典型特征' }
        ],
        derivation: [
          '分类依据是左右极限是否存在以及二者是否相等',
          '可去间断点源于函数值缺失或与极限值不符',
          '振荡间断点由函数值反复摆动导致极限不存在'
        ],
        examples: [
          {
            question: '讨论 f(x)=sin x/x 在 x=0 处的间断类型（补充定义前）。',
            answer: '可去间断点。',
            steps: [
              'x=0 处函数无定义，是间断点',
              '由第一个重要极限得 lim_{x→0}sinx/x=1 存在',
              '极限存在但函数值缺失，故为可去间断点，补充 f(0)=1 即连续'
            ]
          },
          {
            question: '讨论 f(x)=1/x 在 x=0 处的间断类型。',
            answer: '第二类无穷间断点。',
            steps: [
              'x=0 处函数无定义，是间断点',
              'x→0⁺ 时 1/x→+∞',
              '至少一侧极限不存在且为无穷，故属第二类无穷间断点'
            ]
          }
        ],
        pitfalls: [
          '把可去间断点误判为跳跃间断点',
          '只看单侧极限就下分类结论',
          '把无定义点一律当作第二类间断点',
          '忽略 sin(1/x) 这类振荡行为'
        ],
        examTips: [
          '给分段函数判断分界点间断类型是必考题型',
          '可去间断点常与补充定义结合考查',
          '第二类只需指出有一侧极限不存在'
        ]
      },
      {
        id: 'closed-interval-props',
        name: '闭区间连续函数性质',
        category: '极限基础',
        difficulty: 4,
        status: 'not_master',
        summary: '闭区间上的连续函数具有最值定理、介值定理、零点定理与一致连续性等性质，把局部的连续条件转化为整体结论。它们常用于证明方程有根、估计函数取值范围与判断存在性。使用前必须同时检查两个条件：区间是闭区间且有界，函数在该闭区间上连续，缺一不可，否则结论可能不成立。',
        keyPoints: [
          '闭区间连续函数一定取得最大值与最小值',
          '介值定理说明介于两端函数值之间的数能取到',
          '零点定理是介值定理判断根存在的特殊情形',
          '零点定理要求区间端点函数值异号',
          '开区间上的连续函数不一定取得最值',
          '闭区间上连续的函数一定一致连续',
          '使用前必须核验闭区间与连续性两个条件',
          '介值定理只保证存在性，不给出具体位置'
        ],
        formulas: [
          { latex: 'm\\le f(x)\\le M,\\quad x\\in[a,b]', note: '最值定理中的最小值 m 与最大值 M' },
          { latex: 'f(a)f(b)<0\\Rightarrow\\exists\\xi\\in(a,b),\\ f(\\xi)=0', note: '零点定理' },
          { latex: '\\forall\\mu\\in[m,M],\\ \\exists\\xi\\in[a,b],\\ f(\\xi)=\\mu', note: '介值定理' }
        ],
        derivation: [
          '最值定理来自闭区间连续函数的紧性，可用确界原理证明',
          '零点定理把端点函数值异号代入介值定理',
          '一致连续由闭区间上连续函数的整体性质保证'
        ],
        examples: [
          {
            question: '证明方程 x³-x-1=0 在区间 (1,2) 内至少有一个根。',
            answer: '由零点定理，存在 ξ∈(1,2) 使 f(ξ)=0。',
            steps: [
              '令 f(x)=x³-x-1，它是多项式，在 [1,2] 上连续',
              '计算 f(1)=-1<0，f(2)=5>0',
              '两端异号，由零点定理存在 ξ∈(1,2) 使 f(ξ)=0'
            ]
          },
          {
            question: '求 f(x)=x² 在闭区间 [-1,2] 上的最大值与最小值。',
            answer: '最大值为 4，最小值为 0。',
            steps: [
              'f 在闭区间上连续，最值一定存在',
              '顶点 x=0 在区间内，f(0)=0',
              '比较端点 f(-1)=1、f(2)=4，故最大值为 4、最小值为 0'
            ]
          }
        ],
        pitfalls: [
          '忽略闭区间条件，在开区间上套用最值定理',
          '只检验连续性，忘记区间必须封闭有界',
          '把介值定理当成能求出具体根的位置',
          '零点定理使用前未验证两端函数值异号'
        ],
        examTips: [
          '证明方程有根优先考虑零点定理',
          '求闭区间上函数最值需比较端点与驻点',
          '介值定理常与存在性证明结合'
        ]
      },

      /* =========================================================
         学科知识体系数据生成 · 批次：导数与微分（10 个节点）
         - 仅追加数据，不改动上方任何既有节点与依赖
         ========================================================= */
      {
        id: 'derivative-definition-review',
        name: '导数定义',
        category: '导数概念',
        difficulty: 3,
        status: 'master',
        summary: '导数定义把瞬时变化率写成差商的极限：函数增量与自变量增量之比，在增量趋于零时的极限值。它回答某一瞬间变化有多快这一根本问题，也是切线斜率、边际分析与后续全部求导公式的起点。判断分段函数在分界点是否可导、用定义求某些特殊极限，都离不开这个式子。',
        keyPoints: [
          '导数等于差商在自变量增量趋于零时的极限',
          '差商的增量必须以同一点为基准且可正可负',
          '导数存在意味着该极限是有限常数而非无穷',
          '左导数与右导数都存在且相等时导数才存在',
          '导数值是局部性质，只与某点附近函数值有关',
          '用定义求导时先写出 f(x0+Δx) 再作差',
          '导数记号 f′(x0) 与 dy/dx 在 x0 处含义相同',
          '记住可导必连续但连续不一定可导',
          'Δx 趋于零是双侧趋近，不能只取单侧',
          '导数定义可用于求含差商结构的抽象极限'
        ],
        formulas: [
          { latex: 'f^{\\prime}(x_0)=\\lim_{\\Delta x\\to 0}\\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}', note: '导数的差商极限定义' },
          { latex: 'f^{\\prime}(x_0)=\\lim_{x\\to x_0}\\frac{f(x)-f(x_0)}{x-x_0}', note: '导数定义的等价点形式' },
          { latex: 'f^{\\prime}_{-}(x_0)=\\lim_{\\Delta x\\to 0^{-}}\\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}', note: '左导数定义' },
          { latex: 'f^{\\prime}_{+}(x_0)=\\lim_{\\Delta x\\to 0^{+}}\\frac{f(x_0+\\Delta x)-f(x_0)}{\\Delta x}', note: '右导数定义' }
        ],
        derivation: [
          '从平均变化率出发，Δy/Δx 表示区间上的平均变化速度',
          '让 Δx 趋于零，把平均变化率过渡为瞬时变化率',
          '若该极限存在且有限，就称函数在该点可导，极限值即导数',
          '分界点处分别按左、右增量取极限，得到左右导数'
        ],
        examples: [
          {
            question: '用导数定义求 f(x)=x² 在 x=2 处的导数。',
            answer: 'f′(2)=4。',
            steps: [
              '写出差商：[(2+Δx)²-2²]/Δx',
              '展开分子得 4Δx+(Δx)²，除以 Δx 得 4+Δx',
              '令 Δx→0，极限为 4，故 f′(2)=4'
            ]
          },
          {
            question: '设 f 在 x=0 处可导且 f(0)=0，求 lim_{x→0} f(x)/x。',
            answer: '极限等于 f′(0)。',
            steps: [
              '把 f(x)/x 改写成 [f(x)-f(0)]/(x-0)',
              '由导数定义，该差商的极限就是 f′(0)',
              '因此所求极限等于 f′(0)'
            ]
          }
        ],
        pitfalls: [
          '把 Δx→0 写成 Δx=0，直接代入造成分母为零的无效运算',
          '只算单侧增量的极限就断言导数存在',
          '把导数值与函数值混为一谈，误写成 f(x0)',
          '在分段点用整段表达式求导而不检查左右导数是否相等',
          '忽略极限必须为有限数，把无穷大也当作可导'
        ],
        examTips: [
          '定义题常考用定义求导或求含差商的极限',
          '分界点可导性判断几乎必考左右导数',
          '选择题常把导数定义与连续、极限概念混合辨析'
        ]
      },
      {
        id: 'derivative-geometric-physical',
        name: '导数的几何与物理意义',
        category: '导数概念',
        difficulty: 2,
        status: 'consolidate',
        summary: '导数的几何意义是曲线在一点处切线的斜率，切线方程可用点斜式直接写出；物理意义是位移对时间的瞬时变化率，即瞬时速度，推而广之是各种量的瞬时变化率。把几何与物理两种解释对应起来，能帮助判断导数符号、比较变化快慢，并在应用题中正确建立变量与单位。',
        keyPoints: [
          '导数的几何意义是曲线在该点切线的斜率',
          '切线方程用点斜式 y−y0=f′(x0)(x−x0)',
          '法线斜率是切线斜率的负倒数（切线非水平时）',
          '位移对时间的导数等于该时刻的瞬时速度',
          '速度对时间的导数等于瞬时加速度',
          '导数符号反映函数在该点附近增减的方向',
          '导数绝对值大小反映曲线在该点的陡峭程度',
          '导数为零处切线水平，但不一定是极值点',
          '实际问题中导数带单位，等于因变量单位除以自变量单位',
          '平均变化率对应割线斜率，瞬时变化率对应切线斜率'
        ],
        formulas: [
          { latex: 'k=f^{\\prime}(x_0)', note: '曲线在点 x0 处切线的斜率' },
          { latex: 'y-f(x_0)=f^{\\prime}(x_0)(x-x_0)', note: '切线方程的点斜式' },
          { latex: 'v(t)=s^{\\prime}(t)', note: '瞬时速度等于位移对时间的导数' },
          { latex: 'a(t)=s^{\\prime\\prime}(t)', note: '瞬时加速度等于位移对时间的二阶导数' }
        ],
        derivation: [
          '割线斜率 [f(x0+Δx)-f(x0)]/Δx 随 Δx 缩小趋于切线斜率',
          '由点斜式，已知切点与切线斜率即可写出切线方程',
          '位移增量比时间增量取极限，得到瞬时速度',
          '速度再对时间求导，得到瞬时加速度'
        ],
        examples: [
          {
            question: '求曲线 y=x³ 在点 (1,1) 处的切线方程。',
            answer: 'y=3x−2。',
            steps: [
              '先求导得 y′=3x²',
              '在 x=1 处切线斜率为 y′(1)=3',
              '由点斜式 y−1=3(x−1)，整理得 y=3x−2'
            ]
          },
          {
            question: '质点沿直线运动，位移 s(t)=t²+2t（米），求 t=3 秒时的瞬时速度。',
            answer: '瞬时速度为 8 米/秒。',
            steps: [
              '对位移求导得速度 v(t)=s′(t)=2t+2',
              '代入 t=3 得 v(3)=8',
              '速度单位是米/秒，故答案为 8 米/秒'
            ]
          }
        ],
        pitfalls: [
          '把切线斜率写成函数值，混淆 f(x0) 与 f′(x0)',
          '切线方程忘记代入切点坐标，只写斜率',
          '认为切线一定只与曲线有一个交点',
          '物理应用题忽略单位，速度与位移单位混用',
          '把导数为零直接当作极值点'
        ],
        examTips: [
          '求切线、法线方程是高频计算题',
          '物理意义常考瞬时速度与加速度的换算',
          '选择题常考切线斜率与函数值的大小比较'
        ]
      },
      {
        id: 'differentiability-continuity-review',
        name: '可导与连续的关系',
        category: '导数概念',
        difficulty: 3,
        status: 'not_master',
        summary: '可导必连续，但连续不一定可导。连续只保证曲线不断开，可导还要求曲线在该点有确定的切线斜率；尖点、角点和垂直切线处都可能连续而不可导。判断分段函数在分界点是否可导，必须分别计算左右导数并确认二者存在且相等，不能把连续性当作可导的充分条件，也不能用连续性替代可导性判断。',
        keyPoints: [
          '记住可导必连续，连续不一定可导',
          '连续只要求极限值等于该点函数值',
          '可导还要求差商的极限存在且为有限数',
          '尖点处左右导数不等，因此不可导',
          '角点处曲线出现折角，切线方向不唯一',
          '垂直切线处导数为无穷，按定义不可导',
          '分段函数分界点要分别求左右导数',
          '左右导数都存在且相等时函数才可导',
          '可导是比连续更强的一种局部条件',
          '连续是可导的必要条件而非充分条件'
        ],
        formulas: [
          { latex: 'f\\text{ 在 }x_0\\text{ 可导}\\Rightarrow f\\text{ 在 }x_0\\text{ 连续}', note: '可导是连续的必要条件' },
          { latex: 'f^{\\prime}_{-}(x_0)=f^{\\prime}_{+}(x_0)\\Rightarrow f^{\\prime}(x_0)\\text{ 存在}', note: '左右导数相等是可导的充要条件' },
          { latex: 'f(x)=|x|,\\quad f^{\\prime}_{-}(0)=-1,\\ f^{\\prime}_{+}(0)=1', note: '尖点反例：连续但左右导数不等' },
          { latex: 'f(x)=\\sqrt[3]{x},\\quad f^{\\prime}(x)\\to+\\infty\\ (x\\to 0)', note: '垂直切线反例：导数不是有限数' }
        ],
        derivation: [
          '由可导定义写出差商极限，再证明函数增量趋于零',
          '连续只要求 Δy→0，不要求 Δy/Δx 有极限',
          '分界点可导性转化为左右导数是否相等',
          '举出尖点与垂直切线反例，说明连续推不出可导'
        ],
        examples: [
          {
            question: '讨论 f(x)=|x| 在 x=0 处的连续性与可导性。',
            answer: '在 x=0 处连续但不可导。',
            steps: [
              'f(0)=0，左右极限都为 0，故连续',
              '左差商 (|0+Δx|-0)/Δx 在 Δx<0 时等于 -1',
              '右差商在 Δx>0 时等于 1，左右导数不等，故不可导'
            ]
          },
          {
            question: '设 f(x)=x²（x≤1），f(x)=ax+b（x>1），若 f 在 x=1 可导，求 a 与 b。',
            answer: 'a=2，b=−1。',
            steps: [
              '可导必连续，左极限为 1，右极限为 a+b，故 a+b=1',
              '左导数为 x² 在 1 处的导数 2，右导数为 a',
              '可导要求左右导数相等，得 a=2，再代回得 b=−1'
            ]
          }
        ],
        pitfalls: [
          '认为连续一定可导，忽略尖点反例',
          '只验证连续性就判定分段函数可导',
          '左右导数只算一个就下结论',
          '把导数为无穷大的垂直切线误认为可导',
          '分段函数求导时忘记先保证分界点连续'
        ],
        examTips: [
          '分段函数在分界点求参数是必考题型',
          '判断绝对值、根式函数在特殊点可导性常见',
          '概念题常考可导与连续的推出关系'
        ]
      },
      {
        id: 'differentiation-rules-review',
        name: '求导法则',
        category: '求导法则',
        difficulty: 3,
        status: 'master',
        summary: '求导法则把基本初等函数的导数组合成复杂表达式的求导工具，核心是和差、乘积、商与反函数法则。使用时要先识别表达式结构，再选择对应法则，并与基本导数表配合。熟记幂函数、指数函数、对数函数与三角函数的导数，是后续链式法则、隐函数求导与高阶导数计算的共同基础。',
        keyPoints: [
          '函数和的导数等于各函数导数之和',
          '常数因子可以直接提到导数符号外面',
          '乘积法则是前导后不导加前不导后导',
          '商法则的分子是前导乘后减前乘后导',
          '商法则的分母必须是原分母的平方',
          '幂函数 x^n 的导数是 n x^(n−1)',
          '指数函数 e^x 的导数仍是 e^x',
          '对数函数 ln x 的导数是 1/x',
          '反函数导数等于原函数导数在对应点的倒数',
          '求导前先化简或通分往往能减少错误'
        ],
        formulas: [
          { latex: '(u\\pm v)^{\\prime}=u^{\\prime}\\pm v^{\\prime}', note: '和差的求导法则' },
          { latex: '(uv)^{\\prime}=u^{\\prime}v+uv^{\\prime}', note: '乘积的求导法则' },
          { latex: '\\left(\\frac{u}{v}\\right)^{\\prime}=\\frac{u^{\\prime}v-uv^{\\prime}}{v^{2}}', note: '商的求导法则，分母不能为零' },
          { latex: '(x^{n})^{\\prime}=nx^{n-1},\\quad (e^{x})^{\\prime}=e^{x},\\quad (\\ln x)^{\\prime}=\\frac{1}{x}', note: '常用基本初等函数的导数' },
          { latex: '(f^{-1})^{\\prime}(y_0)=\\frac{1}{f^{\\prime}(x_0)},\\quad y_0=f(x_0)', note: '反函数求导法则' }
        ],
        derivation: [
          '乘积法则由差商加项减项拆分，再分别取极限得到',
          '商法则可由乘积法则与倒数求导推出',
          '反函数法则由复合恒等式 f(f⁻¹(y))=y 两边求导得到',
          '基本导数表由导数定义逐条计算得到'
        ],
        examples: [
          {
            question: '求 y=x²ln x 的导数。',
            answer: 'y′=2xln x+x。',
            steps: [
              '识别为乘积结构，取 u=x²，v=ln x',
              'u′=2x，v′=1/x',
              '由乘积法则得 y′=2xln x+x²·(1/x)=2xln x+x'
            ]
          },
          {
            question: '求 y=(x+1)/(x−1) 的导数。',
            answer: 'y′=−2/(x−1)²。',
            steps: [
              '取 u=x+1，v=x−1，则 u′=1，v′=1',
              '由商法则得 y′=[1·(x−1)−(x+1)·1]/(x−1)²',
              '化简分子得 x−1−x−1=−2，故 y′=−2/(x−1)²'
            ]
          }
        ],
        pitfalls: [
          '乘积法则漏项，写成 u′v′',
          '商法则分子符号写反或漏掉分母平方',
          '把 (uv)′ 直接写成 u′v′',
          '忘记先化简就套商法则，导致计算量过大',
          '反函数求导时忘记除以原函数在对应点的导数'
        ],
        examTips: [
          '乘积与商法则组合求导是基础必得分题',
          '基本导数表需要熟记，尤其是幂、指、对、三角',
          '反函数求导常与 arcsin、arctan 等结合考查'
        ]
      },
      {
        id: 'chain-rule-review',
        name: '复合函数链式法则',
        category: '求导法则',
        difficulty: 4,
        status: 'consolidate',
        summary: '复合函数求导的核心是链式法则：外层对中间变量求导，再乘以内层对自变量的导数。多层复合时从最外层开始逐层剥开，最后回代中间变量。常见失分是漏乘内层导数或层次划分错误；做完后可以检查是否每一层都乘到了，并用简单数值或量纲做反查，只有逐层乘全结果才可靠。',
        keyPoints: [
          '链式法则等于外层导数乘以内层导数',
          '多层复合要由外向内逐层求导并连乘',
          '外层求导时把内层整体当作一个变量',
          '每一层的内层导数都必须乘在结果里',
          '先识别最外层结构再决定求导顺序',
          '复合与乘积并存时要先分层再分项',
          '最后要把中间变量回代成原自变量',
          '链式法则可写成 dy/dx=(dy/du)(du/dx)',
          '多层复合的导数等于各层导数连乘',
          '求导后可代特殊值检验结果的合理性'
        ],
        formulas: [
          { latex: '\\frac{dy}{dx}=\\frac{dy}{du}\\cdot\\frac{du}{dx}', note: '链式法则的微分形式' },
          { latex: '[f(g(x))]^{\\prime}=f^{\\prime}(g(x))\\,g^{\\prime}(x)', note: '复合函数的求导公式' },
          { latex: '[f(g(h(x)))]^{\\prime}=f^{\\prime}(g(h(x)))\\,g^{\\prime}(h(x))\\,h^{\\prime}(x)', note: '三层复合逐层连乘' }
        ],
        derivation: [
          '设 u=g(x) 可导，y=f(u) 可导，考察 Δy/Δx=(Δy/Δu)(Δu/Δx)',
          '当 Δx→0 时 Δu→0，两个差商分别趋于对应导数',
          '于是复合函数导数等于外层导数乘以内层导数',
          '多层复合重复使用该结论即可'
        ],
        examples: [
          {
            question: '求 y=sin(x²) 的导数。',
            answer: 'y′=2xcos(x²)。',
            steps: [
              '设 u=x²，外层为 sin u，外导数为 cos u',
              '内层 u=x² 的导数为 2x',
              '由链式法则 y′=cos(x²)·2x=2xcos(x²)'
            ]
          },
          {
            question: '求 y=ln(cos x) 的导数。',
            answer: 'y′=−tan x。',
            steps: [
              '设 u=cos x，外层为 ln u，外导数为 1/u',
              '内层导数为 (cos x)′=−sin x',
              '相乘得 y′=(1/cos x)·(−sin x)=−tan x'
            ]
          }
        ],
        pitfalls: [
          '漏乘内层导数，只对外层求导',
          '把 sin²x 与 sin(x²) 的复合结构混淆',
          '层次划分错误，把和式整体当作一层',
          '回代时把中间变量留在答案里',
          '复合与乘积同时出现时直接连乘所有因子'
        ],
        examTips: [
          '链式法则是期末求导题的核心，几乎必考',
          '常与乘积、商法则组合出现',
          '选择题常考复合结构识别与漏乘辨析'
        ]
      },
      {
        id: 'implicit-differentiation-review',
        name: '隐函数求导',
        category: '求导法则',
        difficulty: 4,
        status: 'not_master',
        summary: '当函数以方程 F(x,y)=0 的形式隐式给出时，不必先解出 y，可以直接对等式两边关于 x 求导，并把 y 看作 x 的函数。整理后解出 y′，结果通常同时含 x 与 y。隐函数求导适合圆、椭圆等难以显化的曲线，求切线斜率与二阶导数时要注意 y′ 会再次出现。',
        keyPoints: [
          '隐函数求导对等式两边同时关于 x 求导',
          '求导时把 y 看成 x 的函数，对 y 求导要乘 y′',
          '含 y 的项要用链式法则多乘一个 y′',
          '整理方程后解出 y′，结果可含 x 与 y',
          '不必先解出 y 的显式表达式再求导',
          '求切线斜率时把切点坐标代入 y′',
          '二阶导数要对 y′ 再关于 x 求导',
          '对 y′ 再求导时仍要把 y 看作 x 的函数',
          '隐函数存在需要方程在局部确定唯一 y',
          '圆与椭圆的切线问题常用隐函数求导'
        ],
        formulas: [
          { latex: 'F(x,y)=0\\Rightarrow F_x+F_y\\,y^{\\prime}=0', note: '方程两边对 x 求导的结果' },
          { latex: 'y^{\\prime}=-\\frac{F_x}{F_y}\\quad(F_y\\ne 0)', note: '隐函数导数的偏导形式' },
          { latex: 'x^{2}+y^{2}=r^{2}\\Rightarrow y^{\\prime}=-\\frac{x}{y}', note: '圆的隐函数求导' },
          { latex: '\\frac{d}{dx}(y^{2})=2y\\,y^{\\prime}', note: '含 y 项求导必须乘 y′' }
        ],
        derivation: [
          '把 y=y(x) 代入方程，得到关于 x 的恒等式 F(x,y(x))=0',
          '两边对 x 求导，含 y 的项由链式法则产生 y′',
          '把含 y′ 的项移到一边，解出 y′=−F_x/F_y',
          '二阶导数对 y′ 表达式再求导并再次代入 y′'
        ],
        examples: [
          {
            question: '由 x²+y²=25 求 y′，并求点 (3,4) 处的切线斜率。',
            answer: 'y′=−x/y，点 (3,4) 处斜率为 −3/4。',
            steps: [
              '两边对 x 求导得 2x+2yy′=0',
              '解得 y′=−x/y',
              '代入 x=3，y=4 得斜率 −3/4'
            ]
          },
          {
            question: '设 e^y+xy=e 确定 y=y(x)，求 y′(0)。',
            answer: 'y′(0)=−1/e。',
            steps: [
              '令 x=0，由 e^y=e 得 y=1',
              '两边对 x 求导得 e^y·y′+y+x·y′=0',
              '代入 x=0，y=1 得 e·y′+1=0，故 y′=−1/e'
            ]
          }
        ],
        pitfalls: [
          '对 y 求导时忘记乘 y′',
          '把 y 当作常数处理',
          '解出 y′ 后忘记代入切点坐标',
          '二阶导数直接对 y′ 求导却漏掉链式项',
          '在 F_y=0 处强行套用 y′=−F_x/F_y'
        ],
        examTips: [
          '圆、椭圆、双曲线的切线问题是高频题',
          '隐函数二阶导数常作为压轴小问',
          '选择题常考对 y 项链式法则的处理'
        ]
      },
      {
        id: 'parametric-differentiation',
        name: '参数方程求导',
        category: '求导法则',
        difficulty: 4,
        status: 'not_master',
        summary: '参数方程用第三个变量 t 分别表示 x 与 y，求 dy/dx 时先分别求 x′(t) 与 y′(t)，再相除得到斜率。二阶导数不是简单再对 t 求导，而是对一阶导数关于 t 求导后再除以 x′(t)。参数方程适合描述圆、摆线与抛物线等曲线，求切线时要同时确定参数值与切点坐标。',
        keyPoints: [
          '参数方程求导先分别求 x′(t) 与 y′(t)',
          '一阶导数 dy/dx 等于 y′(t) 除以 x′(t)',
          '要求 x′(t) 不为零，否则斜率可能无穷',
          '二阶导数等于对 dy/dx 关于 t 求导再除以 x′(t)',
          '求切线前先用参数值确定切点坐标',
          '参数方程可表示多值曲线，需注意参数范围',
          '摆线、圆与椭圆的切线常用参数法',
          '消去参数可得显式方程，但不一定必要',
          '二阶导数不能直接把 y″(t) 除以 x″(t)',
          '参数单调区间内 x′(t) 保持同号'
        ],
        formulas: [
          { latex: '\\frac{dy}{dx}=\\frac{y^{\\prime}(t)}{x^{\\prime}(t)}\\quad(x^{\\prime}(t)\\ne 0)', note: '参数方程的一阶导数' },
          { latex: '\\frac{d^{2}y}{dx^{2}}=\\frac{\\frac{d}{dt}\\left(\\frac{dy}{dx}\\right)}{x^{\\prime}(t)}', note: '参数方程的二阶导数' },
          { latex: '\\frac{d^{2}y}{dx^{2}}=\\frac{y^{\\prime\\prime}x^{\\prime}-y^{\\prime}x^{\\prime\\prime}}{(x^{\\prime})^{3}}', note: '二阶导数的展开形式' },
          { latex: 'x=x(t),\\quad y=y(t)', note: '参数方程的一般形式' }
        ],
        derivation: [
          '由链式法则 dy/dt=(dy/dx)(dx/dt)',
          '当 x′(t)≠0 时，两边除以 x′(t) 得 dy/dx=y′/x′',
          '二阶导数是对 dy/dx 再关于 x 求导，即先对 t 求导再除以 x′',
          '展开后得到 (y″x′−y′x″)/(x′)³'
        ],
        examples: [
          {
            question: '设 x=t²，y=t³（t≠0），求 dy/dx 与 d²y/dx²。',
            answer: 'dy/dx=3t/2，d²y/dx²=3/(4t)。',
            steps: [
              '先求 x′=2t，y′=3t²',
              '一阶导数 dy/dx=(3t²)/(2t)=3t/2',
              '对 t 求导得 3/2，再除以 x′=2t，得 d²y/dx²=3/(4t)'
            ]
          },
          {
            question: '圆 x=2cos t，y=2sin t，求 t=π/4 处切线的斜率。',
            answer: '斜率为 −1。',
            steps: [
              '求导得 x′=−2sin t，y′=2cos t',
              '一阶导数 dy/dx=(2cos t)/(−2sin t)=−cot t',
              '代入 t=π/4 得 −cot(π/4)=−1'
            ]
          }
        ],
        pitfalls: [
          '把二阶导数写成 y″(t)/x″(t)',
          '忘记除以 x′(t) 或漏掉再次除以 x′(t)',
          '在 x′(t)=0 处仍用斜率公式',
          '求切线时只代入斜率不代入参数求切点',
          '忽略参数范围导致切线方向判断错误'
        ],
        examTips: [
          '参数方程一阶、二阶导数是常考计算题',
          '圆与椭圆的参数切线常与几何结合',
          '注意 x′(t)=0 时切线为竖直线'
        ]
      },
      {
        id: 'higher-order-derivative-review',
        name: '高阶导数',
        category: '高阶导数与微分',
        difficulty: 4,
        status: 'not_master',
        summary: '高阶导数是导数的反复求导，二阶导数刻画变化率的变化率，与曲线凹凸性和加速度直接相关。常见函数的高阶导数具有规律，例如 e^x 与 sin x 会保持形式或循环；乘积的高阶导数可用莱布尼茨公式。计算时要逐阶求导并整理，隐函数与参数方程的二阶导数要回到定义处理。',
        keyPoints: [
          '二阶导数是导函数再对自变量求导',
          'n 阶导数记作 f^(n)(x) 或 d^n y/dx^n',
          '二阶导数的符号决定曲线的凹凸性',
          '瞬时加速度是位移对时间的二阶导数',
          'e^x 的任意阶导数仍是 e^x',
          'sin x 的高阶导数每四阶循环一次',
          '乘积高阶导数用莱布尼茨公式展开',
          '莱布尼茨公式中各项的系数是组合数',
          '逐阶求导后要整理成通项再找规律',
          '隐函数二阶导数需再次使用链式法则'
        ],
        formulas: [
          { latex: 'f^{(n)}(x)=\\frac{d^{n}}{dx^{n}}f(x)', note: 'n 阶导数的记号' },
          { latex: '(e^{x})^{(n)}=e^{x}', note: '指数函数的高阶导数保持不变' },
          { latex: '(\\sin x)^{(n)}=\\sin\\left(x+\\frac{n\\pi}{2}\\right)', note: '正弦函数的 n 阶导数通项' },
          { latex: '(uv)^{(n)}=\\sum_{k=0}^{n}C_{n}^{k}\\,u^{(n-k)}\\,v^{(k)}', note: '乘积高阶导数的莱布尼茨公式' },
          { latex: '(x^{n})^{(n)}=n!', note: '幂函数求到 n 阶的结果' }
        ],
        derivation: [
          '二阶导数由一阶导数再求导定义，依此类推',
          'sin 与 cos 每次求导相位移动 π/2，归纳得通项',
          '莱布尼茨公式由乘积法则逐次求导归纳得到',
          '隐函数二阶导数把 y′ 的表达式再关于 x 求导'
        ],
        examples: [
          {
            question: '求 y=xe^x 的二阶导数。',
            answer: 'y″=(x+2)e^x。',
            steps: [
              '由乘积法则得 y′=e^x+xe^x=(x+1)e^x',
              '再对 (x+1)e^x 求导得 e^x+(x+1)e^x',
              '整理得 y″=(x+2)e^x'
            ]
          },
          {
            question: '求 y=sin x 的 n 阶导数。',
            answer: 'y^(n)=sin(x+nπ/2)。',
            steps: [
              'y′=cos x=sin(x+π/2)',
              'y″=−sin x=sin(x+π)',
              '每次求导相位增加 π/2，归纳得 y^(n)=sin(x+nπ/2)'
            ]
          }
        ],
        pitfalls: [
          '把 f″(x) 与 [f′(x)]² 混淆',
          '求高阶导数时忘记逐阶整理导致符号错误',
          '莱布尼茨公式漏掉组合数或项数',
          'sin 与 cos 的相位移动方向写反',
          '隐函数二阶导数漏乘 y′'
        ],
        examTips: [
          '常见函数的高阶导数通项是必背内容',
          '莱布尼茨公式常考乘积型高阶导数',
          '二阶导数的物理与几何意义常与应用题结合'
        ]
      },
      {
        id: 'differential-linear-approximation',
        name: '微分与线性近似',
        category: '高阶导数与微分',
        difficulty: 3,
        status: 'consolidate',
        summary: '微分是函数增量的线性主部，记作 dy=f′(x)dx；当 |Δx| 很小时，用 dy 近似 Δy，就把复杂函数在一点附近替换成切线。可微与可导在一元函数中等价，微分形式不变性让复合运算的微分表达保持简洁。线性近似是工程估算与数值计算的基本工具，误差是 Δx 的高阶无穷小。',
        keyPoints: [
          '微分是函数增量中关于 Δx 线性的主部',
          'dy=f′(x)dx 是微分的标准表达式',
          '一元函数中可微与可导是等价条件',
          'Δy≈dy 当 |Δx| 足够小时成立',
          '线性近似用切线代替曲线在一点附近的值',
          'f(x0+Δx)≈f(x0)+f′(x0)Δx',
          '微分形式不变性指 dy=f′(u)du 对中间变量也成立',
          '近似误差是 Δx 的高阶无穷小',
          'Δx 太大时线性近似会明显失真',
          'dx 与 Δx 在自变量处相等，但含义不同'
        ],
        formulas: [
          { latex: 'dy=f^{\\prime}(x)\\,dx', note: '微分的定义式' },
          { latex: '\\Delta y=f(x+\\Delta x)-f(x)=f^{\\prime}(x)\\Delta x+o(\\Delta x)', note: '增量等于微分加高阶无穷小' },
          { latex: 'f(x_0+\\Delta x)\\approx f(x_0)+f^{\\prime}(x_0)\\,\\Delta x', note: '一阶线性近似公式' },
          { latex: 'd(uv)=u\\,dv+v\\,du', note: '乘积的微分公式' }
        ],
        derivation: [
          '由可导定义，Δy/Δx=f′(x)+α，其中 α→0',
          '两边乘 Δx 得 Δy=f′(x)Δx+αΔx',
          '把线性部分 f′(x)Δx 定义为微分 dy，余项为 o(Δx)',
          '忽略余项即得线性近似公式'
        ],
        examples: [
          {
            question: '求 y=x² 在 x=1 处、Δx=0.01 时的微分 dy 与增量 Δy。',
            answer: 'dy=0.02，Δy=0.0201。',
            steps: [
              '先求导得 y′=2x，在 x=1 处为 2',
              '微分 dy=2·0.01=0.02',
              '增量 Δy=(1.01)²−1²=1.0201−1=0.0201'
            ]
          },
          {
            question: '用线性近似估算 √1.02 的值。',
            answer: '√1.02≈1.01。',
            steps: [
              '取 f(x)=√x，x0=1，Δx=0.02',
              'f(1)=1，f′(1)=1/2',
              '由 f(x0+Δx)≈f(x0)+f′(x0)Δx 得 1+0.5×0.02=1.01'
            ]
          }
        ],
        pitfalls: [
          '把 dy 与 Δy 当作完全相等',
          '忘记 dx 与 Δx 在自变量处可以互换',
          '在 Δx 很大时仍用线性近似',
          '复合函数微分时漏掉内层微分 du',
          '把可微与连续混为一谈'
        ],
        examTips: [
          '求微分与用微分做近似是高频小题',
          '线性近似常考根式、三角函数值估算',
          '微分形式不变性常与复合函数结合'
        ]
      },
      {
        id: 'error-estimation',
        name: '误差估计',
        category: '高阶导数与微分',
        difficulty: 4,
        status: 'not_master',
        summary: '误差估计用微分把自变量的微小误差传播到函数值上：当 x 有误差 Δx 时，y 的绝对误差约为 |f′(x)|·|Δx|，相对误差约为 |f′(x)/f(x)|·|Δx|。它把线性近似用于测量与计算，核心是分清绝对误差与相对误差，并注意误差可能放大或缩小；多个变量同时有误差时还需合成各项贡献。',
        keyPoints: [
          '绝对误差定义为测量值与真值之差',
          '相对误差等于绝对误差除以真值的绝对值',
          '函数绝对误差约为 |f′(x)| 乘自变量误差',
          '函数相对误差约为 |f′(x)/f(x)| 乘自变量误差',
          '误差传播系数是函数导数的绝对值',
          '相对误差无量纲，便于比较不同量',
          '多变量误差要按各偏导数分别合成',
          '线性误差估计只适用于小误差情形',
          '分母接近零时相对误差可能急剧放大',
          '测量结果应同时给出误差范围与单位'
        ],
        formulas: [
          { latex: '\\Delta y\\approx f^{\\prime}(x)\\,\\Delta x', note: '函数增量的线性近似' },
          { latex: '|\\Delta y|\\approx |f^{\\prime}(x)|\\,|\\Delta x|', note: '绝对误差的估计式' },
          { latex: '\\delta_y\\approx \\left|\\frac{f^{\\prime}(x)}{f(x)}\\right|\\,|\\Delta x|', note: '相对误差的估计式' },
          { latex: '|\\Delta z|\\approx |z_x|\\,|\\Delta x|+|z_y|\\,|\\Delta y|', note: '二元函数误差的线性合成' }
        ],
        derivation: [
          '由线性近似 Δy≈f′(x)Δx',
          '两边取绝对值得到绝对误差估计',
          '再除以 |f(x)| 得到相对误差估计',
          '多变量时对每个变量分别用偏导数估计再相加'
        ],
        examples: [
          {
            question: '测量圆半径 r=10 cm，误差 |Δr|≤0.05 cm，用微分估计圆面积 S=πr² 的绝对误差。',
            answer: '绝对误差约为 π cm²，即约 3.14 cm²。',
            steps: [
              '面积对半径求导得 S′=2πr',
              '在 r=10 处 S′=20π',
              '绝对误差约为 |S′|·|Δr|=20π×0.05=π cm²'
            ]
          },
          {
            question: '已知量 x 的相对误差约为 1%，用微分估计 y=x³ 的相对误差。',
            answer: 'y 的相对误差约为 3%。',
            steps: [
              '由 y′=3x² 得 y′/y=3/x',
              '相对误差约为 |y′/y|·|Δx|=3·|Δx/x|',
              '因 |Δx/x|≈1%，故 y 的相对误差约为 3%'
            ]
          }
        ],
        pitfalls: [
          '把绝对误差与相对误差混用',
          '忘记对导数取绝对值，得出负误差',
          '相对误差计算时分母用测量值或真值不统一',
          '多变量误差直接相加而不看偏导数符号与量级',
          '在大误差下仍套用线性估计'
        ],
        examTips: [
          '圆面积、球体积、圆柱体积的误差估计是典型题',
          '相对误差与绝对误差的换算是选择题常客',
          '多变量误差估计常与全微分结合'
        ]
      },

      /* =========================================================
         学科知识体系数据生成 · 批次：微分中值定理与导数应用（10 个节点）
         - 仅追加数据，不改动上方任何既有节点与依赖
         - 包内已有同名旧节点时使用独立 id 避免冲突，旧节点保持原样
         ========================================================= */
      {
        id: 'rolle-theorem-basic',
        name: '罗尔定理',
        category: '微分中值定理',
        difficulty: 3,
        status: 'consolidate',
        summary: '罗尔定理说：若函数在闭区间上连续、在开区间内可导，且两端函数值相等，则区间内至少存在一点导数为零。三个条件缺一不可，几何上意味着曲线至少有一处水平切线。它由最值定理与费马引理推出，是证明拉格朗日、柯西中值定理与泰勒公式的起点，也常用于判断方程根的存在性与个数。',
        keyPoints: [
          '闭区间连续、开区间可导、端点值相等是三个前提',
          '结论是区间内至少存在一点的导数为零',
          '三个条件缺一不可，去掉任一条结论可能不成立',
          '端点值相等保证最值能在区间内部取得',
          '最大值等于最小值时函数恒为常数，结论显然成立',
          '几何意义是曲线上至少存在一条水平切线',
          '罗尔定理可用来证明方程在区间内至少有一个根',
          '证明含导数等式时常用构造辅助函数的思路',
          '导数为零的点只是驻点，不一定是极值点',
          '开区间可导不能随意放宽为闭区间可导'
        ],
        formulas: [
          { latex: 'f\\in C[a,b],\\ f\\text{ 在 }(a,b)\\text{ 内可导},\\ f(a)=f(b)\\Rightarrow \\exists\\xi\\in(a,b),\\ f^{\\prime}(\\xi)=0', note: '罗尔定理的完整条件与结论' },
          { latex: 'f^{\\prime}(\\xi)=0', note: '结论：区间内存在驻点，对应水平切线' },
          { latex: 'f^{\\prime}(\\xi)=\\frac{f(b)-f(a)}{b-a}', note: '拉格朗日中值定理，罗尔定理是其特例' }
        ],
        derivation: [
          '由闭区间上连续函数的最值定理，f 在 [a,b] 上取到最大值与最小值',
          '若最大值等于最小值，则 f 为常数，开区间内任一点的导数都为零',
          '否则由 f(a)=f(b)，最大值与最小值中至少有一个在开区间内部取得',
          '在该内部最值点处由费马引理得导数等于零'
        ],
        examples: [
          {
            question: '验证 f(x)=x²-2x 在 [0,2] 上满足罗尔定理，并求出定理中的 ξ。',
            answer: '满足条件，ξ=1。',
            steps: [
              'f 是多项式，在 [0,2] 连续、在 (0,2) 内可导',
              'f(0)=0，f(2)=4-4=0，两端函数值相等',
              '令 f′(x)=2x-2=0，解得 x=1，且 1∈(0,2)'
            ]
          }
        ],
        pitfalls: [
          '只验证端点值相等，忽略闭区间连续与开区间可导',
          '把 ξ 取在端点，定理要求 ξ 落在开区间内',
          '认为导数为零的点一定是极值点',
          '用罗尔定理证根的存在时，忘记说明辅助函数满足三个条件'
        ],
        examTips: [
          '常考验证条件并求 ξ，或判断条件缺失时结论是否成立',
          '证明题常用辅助函数加罗尔定理证明存在导数为零的点',
          '与零点定理结合讨论方程根的个数'
        ]
      },
      {
        id: 'lagrange-mean-value-basic',
        name: '拉格朗日中值定理',
        category: '微分中值定理',
        difficulty: 4,
        status: 'master',
        summary: '拉格朗日中值定理指出：函数在闭区间连续、开区间可导时，区间内至少存在一点，使函数增量等于该点导数乘以区间长度。它把整体的平均变化率与某点的瞬时变化率联系起来，是导数与函数整体性质之间的核心桥梁。由此可推出导数恒为零则函数为常数，也常用于判定单调性、证明不等式与估计增量。',
        keyPoints: [
          '条件是闭区间连续、开区间内可导',
          '结论把增量表示成某点导数乘区间长度',
          '几何意义是曲线上存在与割线平行的切线',
          '罗尔定理是端点值相等时的特例',
          '区间上导数恒为零则函数恒为常数',
          '由导数符号可以判定函数的单调性',
          '有限增量公式用中值点的导数表示整体增量',
          '证明不等式时常对差函数使用中值定理',
          'ξ 的具体位置通常无法求出，只保证存在',
          '定理中的区间必须是单个区间，不能是并集'
        ],
        formulas: [
          { latex: 'f(b)-f(a)=f^{\\prime}(\\xi)(b-a),\\ \\xi\\in(a,b)', note: '拉格朗日中值公式' },
          { latex: 'f^{\\prime}(\\xi)=\\frac{f(b)-f(a)}{b-a}', note: '某点导数等于区间上的平均变化率' },
          { latex: 'f^{\\prime}(x)\\equiv 0\\Rightarrow f(x)\\equiv C', note: '导数恒为零则函数为常数' }
        ],
        derivation: [
          '构造辅助函数 F(x)=f(x)-f(a)-[f(b)-f(a)](x-a)/(b-a)',
          'F 在闭区间连续、开区间可导，且 F(a)=F(b)=0',
          '对 F 使用罗尔定理，存在 ξ 使 F′(ξ)=0',
          '把 F′(ξ)=0 展开整理即得拉格朗日公式'
        ],
        examples: [
          {
            question: '证明：当 x>0 时，ln(1+x)<x。',
            answer: '由拉格朗日中值定理可证得严格不等式。',
            steps: [
              '取 f(t)=ln(1+t)，它在 [0,x] 连续、在 (0,x) 内可导',
              '由中值定理，ln(1+x)-ln1=f′(ξ)·x=x/(1+ξ)，其中 ξ∈(0,x)',
              '因 ξ>0，故 1/(1+ξ)<1，于是 ln(1+x)=x/(1+ξ)<x'
            ]
          },
          {
            question: '求 f(x)=x³ 在 [1,2] 上满足拉格朗日中值定理的 ξ。',
            answer: 'ξ=√(7/3)，约为 1.53。',
            steps: [
              'f(2)-f(1)=8-1=7，区间长度为 1',
              'f′(x)=3x²，故需满足 3ξ²=7',
              '解得 ξ=√(7/3)，且它落在 (1,2) 内'
            ]
          }
        ],
        pitfalls: [
          '忽略开区间可导条件，端点不可导也直接套用',
          '把 ξ 说成可以求出，实际定理只保证存在',
          '在非单个区间（如两段并集）上使用中值定理',
          '用中值定理证明不等式时把不等号方向放反',
          '把平均变化率的分母写成 f(b)-f(a)'
        ],
        examTips: [
          '常考求满足条件的 ξ 或验证存在性',
          '不等式证明与增量估计是高频题型',
          '利用导数恒为零证明恒等式也常出现'
        ]
      },
      {
        id: 'cauchy-mean-value',
        name: '柯西中值定理',
        category: '微分中值定理',
        difficulty: 4,
        status: 'not_master',
        summary: '柯西中值定理把两个函数的变化率放在一起：当两者在同一区间上连续、内部可导且分母函数导数不为零时，两个函数增量之比等于同一点处导数之比。它是拉格朗日中值定理的参数化推广，取分母函数为自变量时即退化为拉格朗日公式。该定理是推导洛必达法则与泰勒余项的理论基础，使用时必须核验两个函数的条件。',
        keyPoints: [
          '两个函数都要在闭区间连续、开区间可导',
          '要求分母函数在开区间内导数不为零',
          '结论是同一点处两个函数导数之比等于增量之比',
          '取分母函数为自变量时退化为拉格朗日定理',
          '三个中值定理中的 ξ 一般不是同一个点',
          '分母导数非零保证增量之比有意义',
          '几何上是参数曲线切线平行于对应弦',
          '常用于证明含两个函数的比值型等式',
          '不能对分子分母分别用拉格朗日定理后相除',
          '它是推导洛必达法则的关键工具'
        ],
        formulas: [
          { latex: '\\frac{f(b)-f(a)}{g(b)-g(a)}=\\frac{f^{\\prime}(\\xi)}{g^{\\prime}(\\xi)},\\ \\xi\\in(a,b)', note: '柯西中值公式，要求 g′(ξ)≠0' },
          { latex: 'g(x)=x\\Rightarrow f(b)-f(a)=f^{\\prime}(\\xi)(b-a)', note: '取 g(x)=x 时退化为拉格朗日公式' },
          { latex: 'g^{\\prime}(x)\\neq 0,\\ x\\in(a,b)', note: '保证分母不为零，同时 g(b)≠g(a)' }
        ],
        derivation: [
          '构造辅助函数 F(x)=f(x)-f(a)-[f(b)-f(a)](g(x)-g(a))/(g(b)-g(a))',
          '由 g′≠0 知 g(b)≠g(a)，辅助函数因此有意义',
          '验证 F(a)=F(b)=0，且 F 满足罗尔定理条件',
          '对 F 用罗尔定理得 F′(ξ)=0，整理即得柯西公式'
        ],
        examples: [
          {
            question: '对 f(x)=x²、g(x)=x³ 在 [1,2] 上求满足柯西中值定理的 ξ。',
            answer: 'ξ=14/9，约为 1.56。',
            steps: [
              '计算增量之比：(f(2)-f(1))/(g(2)-g(1))=(4-1)/(8-1)=3/7',
              '导数之比为 f′(x)/g′(x)=2x/(3x²)=2/(3x)',
              '令 2/(3ξ)=3/7，解得 ξ=14/9，且位于 (1,2) 内'
            ]
          }
        ],
        pitfalls: [
          '忘记验证分母函数导数不为零，导致分母可能为零',
          '误以为柯西定理中两个函数的中值点是同一个',
          '对两个函数分别用拉格朗日定理后直接相除',
          '把 g(b)-g(a) 直接替换成 g′(ξ)(b-a) 而混淆条件',
          '忽略两个函数必须定义在同一区间上'
        ],
        examTips: [
          '常考验证条件并求解 ξ',
          '证明题中与罗尔定理、辅助函数结合使用',
          '要理解它是洛必达法则的理论来源'
        ]
      },
      {
        id: 'lhopital-application',
        name: '洛必达法则',
        category: '微分中值定理',
        difficulty: 4,
        status: 'consolidate',
        summary: '洛必达法则用于计算零比零或无穷比无穷型未定式：在分子分母都趋于零或无穷、去心邻域内可导、分母导数不为零的条件下，原极限等于导数之比的极限（若该极限存在）。它是柯西中值定理的直接应用，能把复杂未定式化为更简单的形式。使用前必须先确认类型，非未定式滥用会得到错误结果，求导后仍为未定式时可重复使用。',
        keyPoints: [
          '只能用于零比零或无穷比无穷型未定式',
          '使用前先代入确认未定式的类型',
          '分子分母在去心邻域内都要可导',
          '要求分母的导数在去心邻域内不为零',
          '导数之比的极限存在时原极限才成立',
          '求导后仍是未定式可以继续使用法则',
          '非未定式直接求导数比值会得到错误结果',
          '与等价无穷小、代数变形配合更简洁',
          '数列极限可先转化为函数极限再使用',
          '导数之比极限不存在不代表原极限不存在'
        ],
        formulas: [
          { latex: '\\lim_{x\\to a}\\frac{f(x)}{g(x)}=\\lim_{x\\to a}\\frac{f^{\\prime}(x)}{g^{\\prime}(x)}', note: '零比零或无穷比无穷型未定式的洛必达法则' },
          { latex: '\\lim_{x\\to a}f(x)=\\lim_{x\\to a}g(x)=0', note: '零比零型未定式的判定条件' },
          { latex: '\\lim_{x\\to a}|f(x)|=\\lim_{x\\to a}|g(x)|=\\infty', note: '无穷比无穷型未定式的判定条件' }
        ],
        derivation: [
          '在 a 的去心邻域内取点 x，对区间用柯西中值定理',
          '得到 f(x)/g(x) 与某点 f′(ξ)/g′(ξ) 的关系',
          '令 x 趋近 a，则 ξ 也趋近 a，取极限即得洛必达法则',
          '重复使用对应逐次求导后仍为未定式的情形'
        ],
        examples: [
          {
            question: '求极限 lim_{x→0}(tan x - x)/x³。',
            answer: '极限为 1/3。',
            steps: [
              '原式为 0/0 型，用洛必达法则得 lim (sec²x-1)/(3x²)',
              '由 sec²x-1=tan²x，化为 lim tan²x/(3x²)',
              '利用 tan x 与 x 等价，得极限为 1/3'
            ]
          },
          {
            question: '求极限 lim_{x→+∞} x/e^x。',
            answer: '极限为 0。',
            steps: [
              '原式为 ∞/∞ 型，分子分母都可导，满足法则条件',
              '求导得 lim 1/e^x',
              'x→+∞ 时 e^x→+∞，故极限为 0'
            ]
          }
        ],
        pitfalls: [
          '不是未定式也套用洛必达法则',
          '把分子分母当成整体用商的求导法则，导致求错导数',
          '忽略分母导数的零点，法则条件不满足仍强行使用',
          '求导后极限不存在就断言原极限不存在',
          '遇到零乘无穷、无穷减无穷型未先化成分式就求导'
        ],
        examTips: [
          '零比零与无穷比无穷型计算是必考基础题',
          '常与等价无穷小结合以简化计算',
          '一的无穷次、零的零次等幂指型先取对数再化型'
        ]
      },
      {
        id: 'taylor-expansion',
        name: '泰勒公式',
        category: '微分中值定理',
        difficulty: 5,
        status: 'master',
        summary: '泰勒公式用某点处的函数值与各阶导数构造多项式逼近函数，并用余项刻画误差。带拉格朗日余项的版本给出误差的显式估计，带皮亚诺余项的版本适合讨论极限与局部性质。熟记指数、正弦、余弦、对数与二项式型函数的麦克劳林展开，并按题目所需精度选择展开阶数，是求极限、近似计算与不等式证明的高阶工具。',
        keyPoints: [
          '泰勒公式用多项式逼近函数并给出余项',
          '展开点取零时特称为麦克劳林公式',
          '拉格朗日余项可用来估计逼近误差',
          '皮亚诺余项只说明误差是高阶无穷小',
          '展开阶数要与题目要求的精度匹配',
          '指数函数的展开在全体实数上成立',
          '正弦与余弦的展开是交错级数',
          '对数函数的展开只在展开点附近使用',
          '常用展开式要记到足够高的阶数',
          '求极限时展开到分子分母同阶为止'
        ],
        formulas: [
          { latex: 'f(x)=\\sum_{k=0}^{n}\\frac{f^{(k)}(x_0)}{k!}(x-x_0)^k+R_n(x)', note: '带余项的泰勒公式的一般形式' },
          { latex: 'R_n(x)=\\frac{f^{(n+1)}(\\xi)}{(n+1)!}(x-x_0)^{n+1}', note: '拉格朗日余项，ξ 介于 x 与 x₀ 之间' },
          { latex: 'e^x=1+x+\\frac{x^2}{2!}+\\cdots+\\frac{x^n}{n!}+o(x^n)', note: '指数函数的麦克劳林展开' },
          { latex: '\\sin x=x-\\frac{x^3}{3!}+\\frac{x^5}{5!}-\\cdots+o(x^{2m})', note: '正弦函数的麦克劳林展开' },
          { latex: '\\ln(1+x)=x-\\frac{x^2}{2}+\\frac{x^3}{3}-\\cdots+o(x^n)', note: '对数函数在 x=0 附近的展开' },
          { latex: '(1+x)^{\\alpha}=1+\\alpha x+\\frac{\\alpha(\\alpha-1)}{2!}x^2+\\cdots+o(x^n)', note: '二项式型函数的展开' }
        ],
        derivation: [
          '从函数值出发，用多项式逐次匹配函数值及各阶导数',
          '由各阶导数相等的条件得到泰勒系数 f^{(k)}(x₀)/k!',
          '用柯西中值定理反复对余项求导，得到拉格朗日余项',
          '取展开点为零即得麦克劳林公式'
        ],
        examples: [
          {
            question: '求极限 lim_{x→0}(e^x-1-x)/x²。',
            answer: '极限为 1/2。',
            steps: [
              '将 e^x 展开到二阶：e^x=1+x+x²/2+o(x²)',
              '分子化为 x²/2+o(x²)',
              '除以 x² 后取极限得 1/2'
            ]
          },
          {
            question: '用二阶泰勒多项式近似 e^0.1，并用拉格朗日余项估计误差。',
            answer: '近似值为 1.105，误差绝对值小于约 1.85×10⁻⁴。',
            steps: [
              '取展开点为零、n=2，得 e^x=1+x+x²/2+R₂(x)',
              '代入 x=0.1，近似值为 1+0.1+0.005=1.105',
              '拉格朗日余项 R₂(x)=e^ξ x³/6，ξ∈(0,0.1)',
              '因 e^ξ<e^0.1<1.11，故 |R₂|<1.11×0.001/6≈1.85×10⁻⁴'
            ]
          }
        ],
        pitfalls: [
          '展开阶数不足，导致同阶项没有抵消完',
          '混淆皮亚诺余项与拉格朗日余项的适用场合',
          '把带余项的展开式当成没有误差的恒等式',
          '在对数或根式展开时超出展开点附近的适用范围',
          '求极限时分子分母展开到不同阶，导致结果错误'
        ],
        examTips: [
          '利用泰勒展开求极限是期末高频大题',
          '近似计算与误差估计常考拉格朗日余项',
          '证明不等式时展开到合适阶数并分析余项符号'
        ]
      },
      {
        id: 'monotonicity',
        name: '函数的单调性',
        category: '导数应用',
        difficulty: 3,
        status: 'not_master',
        summary: '函数的单调性由导数的符号决定：区间内导数大于零则严格递增，小于零则严格递减；导数非负且只在个别点取零时仍严格递增。判定时先确定定义域并求导，再用驻点和不可导点划分区间，列表判断每段导数符号。单调性是求极值、证明不等式与作函数图像的基础，也是连接导数与函数整体性态的第一座桥梁。',
        keyPoints: [
          '导数大于零的区间上函数严格递增',
          '导数小于零的区间上函数严格递减',
          '导数为零的点把定义域划分为若干区间',
          '不可导点同样可能改变函数的单调性',
          '先确定定义域再讨论单调区间',
          '导数非负且只在个别点取零时仍严格递增',
          '单调区间必须写成区间，不能用并集连接',
          '利用单调性可证明形如两函数比较的不等式',
          '求导后要因式分解便于判断符号',
          '单调性改变的位置可能是极值点'
        ],
        formulas: [
          { latex: 'f^{\\prime}(x)>0\\Rightarrow f\\text{ 在区间上严格递增}', note: '导数符号与单调性的关系' },
          { latex: 'f^{\\prime}(x)<0\\Rightarrow f\\text{ 在区间上严格递减}', note: '导数符号与单调性的关系' },
          { latex: 'f^{\\prime}(x)\\ge 0,\\ f^{\\prime}(x)\\not\\equiv 0\\Rightarrow f\\text{ 严格递增}', note: '导数非负且不恒为零时的严格单调判定' }
        ],
        derivation: [
          '在区间内任取两点 x₁<x₂，由拉格朗日中值定理',
          'f(x₂)-f(x₁)=f′(ξ)(x₂-x₁)，ξ 介于两点之间',
          '因 x₂-x₁>0，函数增减性完全由 f′(ξ) 的符号决定',
          '故可用导数符号判断整个区间上的单调性'
        ],
        examples: [
          {
            question: '求 f(x)=x³-3x 的单调区间。',
            answer: '递增区间为 (-∞,-1) 与 (1,+∞)，递减区间为 (-1,1)。',
            steps: [
              '定义域为全体实数，求导得 f′(x)=3x²-3=3(x-1)(x+1)',
              '令 f′(x)=0 得驻点 x=-1 与 x=1',
              '列表判断：f′ 在 (-∞,-1) 与 (1,+∞) 为正，在 (-1,1) 为负',
              '故单调递增区间为 (-∞,-1) 与 (1,+∞)，递减区间为 (-1,1)'
            ]
          }
        ],
        pitfalls: [
          '把单调区间写成并集，如 (-∞,-1)∪(1,+∞)',
          '忘记先求定义域，在定义域外讨论导数符号',
          '只考虑驻点，遗漏导数不存在的点',
          '认为导数非负就一定是严格递增，忽略恒为零的情形',
          '解导数不等式时符号表写错方向'
        ],
        examTips: [
          '求单调区间并列表是必考基础题',
          '常与极值、最值问题连在一起考',
          '用单调性证明不等式是常见证明题'
        ]
      },
      {
        id: 'extrema',
        name: '函数的极值',
        category: '导数应用',
        difficulty: 4,
        status: 'not_master',
        summary: '极值是函数在局部范围内的最大值或最小值，极值点只可能出现在导数为零的驻点或导数不存在的点。第一充分条件看导数在点两侧是否变号，第二充分条件看该点二阶导数的符号。求极值与最值要先找可疑点、算出函数值再比较，闭区间上的最值还必须比较两个端点的函数值，不能只盯着极值点。',
        keyPoints: [
          '极值是局部概念，最值是整体概念',
          '极值点只可能在驻点或不可导点取得',
          '第一充分条件看导数在点两侧是否变号',
          '第二充分条件用二阶导数的符号判断',
          '导数为零但两侧不变号时不是极值点',
          '二阶导数小于零时该点为极大值点',
          '二阶导数大于零时该点为极小值点',
          '二阶导数等于零时第二充分条件失效',
          '闭区间最值要比较内部可疑点与端点',
          '极值点不一定是整个区间上的最大值点'
        ],
        formulas: [
          { latex: 'f^{\\prime}(x_0)=0\\text{ 或 }f^{\\prime}(x_0)\\text{ 不存在}', note: '极值点的必要条件' },
          { latex: 'f^{\\prime\\prime}(x_0)<0\\Rightarrow x_0\\text{ 为极大值点}', note: '第二充分条件的极大值判定' },
          { latex: 'f^{\\prime\\prime}(x_0)>0\\Rightarrow x_0\\text{ 为极小值点}', note: '第二充分条件的极小值判定' }
        ],
        derivation: [
          '极值点若可导，则由费马引理必有 f′(x₀)=0',
          '第一充分条件：两侧导数由正变负为极大，由负变正为极小',
          '第二充分条件由泰勒公式 f(x₀+h)=f(x₀)+f″(x₀)h²/2+o(h²) 判断',
          'f″(x₀)≠0 时函数值在 x₀ 两侧都朝同一方向变化'
        ],
        examples: [
          {
            question: '求 f(x)=x³-3x 的极值。',
            answer: '极大值为 2，在 x=-1 处取得；极小值为 -2，在 x=1 处取得。',
            steps: [
              'f′(x)=3x²-3，令其为零得驻点 x=-1 与 x=1',
              'f″(x)=6x，f″(-1)=-6<0，故 x=-1 为极大值点，极大值 f(-1)=2',
              'f″(1)=6>0，故 x=1 为极小值点，极小值 f(1)=-2'
            ]
          },
          {
            question: '求 f(x)=x³-3x 在闭区间 [-2,2] 上的最大值与最小值。',
            answer: '最大值为 2，最小值为 -2。',
            steps: [
              '内部驻点为 x=-1 与 x=1，函数值分别为 f(-1)=2、f(1)=-2',
              '端点函数值 f(-2)=-2、f(2)=2',
              '比较四个值，最大值为 2（在 x=-1 与 x=2 处），最小值为 -2（在 x=1 与 x=-2 处）'
            ]
          }
        ],
        pitfalls: [
          '把极值点与最值点混为一谈',
          '认为导数为零的点一定是极值点',
          '漏掉导数不存在但可能取极值的点',
          '第二充分条件失效时直接下结论',
          '闭区间求最值时忘记比较端点函数值'
        ],
        examTips: [
          '求极值与单调区间常合并为一道大题',
          '闭区间最值必须比较端点，是常见失分点',
          '含参数的极值讨论是高频题型'
        ]
      },
      {
        id: 'concavity-inflection',
        name: '凹凸性与拐点',
        category: '导数应用',
        difficulty: 3,
        status: 'not_master',
        summary: '凹凸性描述曲线弯曲的方向，由二阶导数的符号判定：二阶导数为正时曲线呈凹形、开口向上，为负时呈凸形、开口向下。二阶导数变号的点称为拐点，拐点处曲线由凹变凸或由凸变凹。判断拐点要先找二阶导数为零和二阶导数不存在的点，再检验二阶导数在两侧是否变号，仅凭二阶导数为零不能断定拐点。',
        keyPoints: [
          '二阶导数的符号决定曲线的凹凸性',
          '二阶导数为正时曲线凹，开口向上',
          '二阶导数为负时曲线凸，开口向下',
          '拐点是曲线凹凸性发生改变的点',
          '拐点处二阶导数可能为零或不存在',
          '二阶导数为零的点不一定是拐点',
          '拐点必须满足二阶导数在两侧变号',
          '拐点是曲线上的点，要写出纵坐标',
          '求拐点先找二阶导数为零和不存在的点',
          '凹凸性用于函数作图与不等式估计'
        ],
        formulas: [
          { latex: 'f^{\\prime\\prime}(x)>0\\Rightarrow\\text{曲线凹，开口向上}', note: '二阶导数为正时的凹凸性判定' },
          { latex: 'f^{\\prime\\prime}(x)<0\\Rightarrow\\text{曲线凸，开口向下}', note: '二阶导数为负时的凹凸性判定' },
          { latex: 'f^{\\prime\\prime}(x_0)=0\\text{ 且两侧变号}\\Rightarrow(x_0,f(x_0))\\text{ 为拐点}', note: '拐点的判定条件' }
        ],
        derivation: [
          '由一阶导数 f′ 的单调性刻画曲线的弯曲方向',
          'f′ 递增意味着切线斜率增大，对应二阶导数为正与凹形',
          'f′ 递减意味着切线斜率减小，对应二阶导数为负与凸形',
          '凹凸性改变处即 f′ 增减性改变处，对应拐点'
        ],
        examples: [
          {
            question: '求 f(x)=x³-3x² 的凹凸区间与拐点。',
            answer: '凹区间为 (1,+∞)，凸区间为 (-∞,1)，拐点为 (1,-2)。',
            steps: [
              '求二阶导数 f″(x)=6x-6=6(x-1)',
              '令 f″=0 得 x=1，且 x<1 时 f″<0，x>1 时 f″>0',
              '二阶导数在 x=1 两侧变号，故 (1,-2) 为拐点',
              '凹区间为 (1,+∞)，凸区间为 (-∞,1)'
            ]
          }
        ],
        pitfalls: [
          '把二阶导数为零的点直接当成拐点',
          '混淆凹与凸的命名约定，把结论写反',
          '只写拐点的横坐标，漏写纵坐标',
          '忽略二阶导数不存在但可能为拐点的点',
          '把凹凸性与单调性混为一谈'
        ],
        examTips: [
          '求凹凸区间与拐点是常规计算题',
          '拐点判定常与二阶导数符号表结合',
          '函数作图题中凹凸性是必备信息'
        ]
      },
      {
        id: 'asymptote',
        name: '曲线的渐近线',
        category: '导数应用',
        difficulty: 3,
        status: 'not_master',
        summary: '渐近线描述曲线在趋于无穷或趋近某点时无限接近的直线，分为水平、垂直与斜渐近线三类。水平渐近线看自变量趋于无穷时函数是否有有限极限；垂直渐近线出现在函数趋于无穷的有限点；斜渐近线先由函数除以自变量求斜率，再用函数减去斜率乘自变量求截距。三类渐近线的判定相互独立，作图前应逐项检查，不能遗漏任何方向。',
        keyPoints: [
          '渐近线分水平、垂直与斜渐近线三类',
          '水平渐近线对应自变量趋于无穷时的有限极限',
          '垂直渐近线对应函数趋于无穷的有限点',
          '斜渐近线的斜率由函数除以自变量求极限得到',
          '斜渐近线的截距由函数减去斜率乘自变量求极限得到',
          '斜渐近线要求斜率与截距的极限都存在',
          '同一条曲线可能同时存在多种渐近线',
          '水平渐近线是自变量趋于无穷方向的渐近线',
          '垂直渐近线通常出现在无定义点或边界点',
          '求渐近线要分别讨论正负无穷两个方向'
        ],
        formulas: [
          { latex: '\\lim_{x\\to\\infty}f(x)=b\\Rightarrow y=b\\text{ 为水平渐近线}', note: '水平渐近线的判定' },
          { latex: '\\lim_{x\\to x_0}f(x)=\\infty\\Rightarrow x=x_0\\text{ 为垂直渐近线}', note: '垂直渐近线的判定' },
          { latex: 'k=\\lim_{x\\to\\infty}\\frac{f(x)}{x},\\quad b=\\lim_{x\\to\\infty}[f(x)-kx]', note: '斜渐近线 y=kx+b 的斜率与截距' }
        ],
        derivation: [
          '曲线与直线 y=kx+b 的距离趋于零要求 f(x)-(kx+b) 趋于零',
          '两边除以 x 得 f(x)/x 趋于 k，从而确定斜率',
          '斜率确定后再由 f(x)-kx 趋于 b 求截距',
          '若 f(x) 本身有有限极限而斜率为零，则得到水平渐近线'
        ],
        examples: [
          {
            question: '求 f(x)=(x²+1)/x 的渐近线。',
            answer: '垂直渐近线为 x=0，斜渐近线为 y=x，无水平渐近线。',
            steps: [
              '定义域为 x≠0，x→0 时 f(x) 趋于无穷，故 x=0 为垂直渐近线',
              'k=lim f(x)/x=lim (x²+1)/x²=1',
              'b=lim [f(x)-x]=lim 1/x=0，故斜渐近线为 y=x',
              'x 趋于无穷时 f(x) 无有限极限，故无水平渐近线'
            ]
          },
          {
            question: '求 f(x)=2+1/x 的渐近线。',
            answer: '垂直渐近线为 x=0，水平渐近线为 y=2。',
            steps: [
              '定义域为 x≠0，x→0 时 f(x) 趋于无穷，故 x=0 为垂直渐近线',
              'x 趋于正负无穷时 f(x) 趋于 2，故 y=2 为水平渐近线',
              '因斜率为零，不再存在另需计算的斜渐近线'
            ]
          }
        ],
        pitfalls: [
          '把无定义点直接当成垂直渐近线，未验证极限为无穷',
          '求斜渐近线只算了斜率而漏算截距',
          '漏掉自变量趋于负无穷方向的水平渐近线',
          '在有水平渐近线时又重复计算同一条斜渐近线',
          '曲线与渐近线相交就误认为该直线不是渐近线'
        ],
        examTips: [
          '求渐近线是期末常规计算题',
          '常与函数作图、极限计算结合考查',
          '注意正负无穷两个方向可能对应不同渐近线'
        ]
      },
      {
        id: 'curve-sketching',
        name: '函数作图',
        category: '导数应用',
        difficulty: 4,
        status: 'consolidate',
        summary: '函数作图把定义域、对称性、单调性、极值、凹凸性、拐点与渐近线等信息综合到一张图上。标准步骤是：先确定定义域并检查奇偶性与周期性，再求一阶导数划分单调区间并求极值，求二阶导数确定凹凸区间与拐点，接着求渐近线并补充与坐标轴的交点等特殊点，最后用平滑曲线连接。作图题考查的是对函数整体性态的完整分析与表格化整理能力。',
        keyPoints: [
          '作图第一步是确定定义域并检查对称性',
          '一阶导数用于划分单调区间与求极值',
          '二阶导数用于确定凹凸区间与拐点',
          '渐近线要在描点作图之前单独求出',
          '列表汇总各区间上的导数符号与性态',
          '补充与坐标轴的交点等特殊点',
          '用平滑曲线连接，避免出现尖角',
          '垂直渐近线附近曲线趋向无穷',
          '作图结果要与单调性、凹凸性保持一致',
          '奇偶性可以减少一半区间的讨论量'
        ],
        formulas: [
          { latex: 'f^{\\prime}(x)=0\\text{ 或不存在}\\Rightarrow\\text{单调性与极值的分界点}', note: '一阶导数为作图提供单调与极值信息' },
          { latex: 'f^{\\prime\\prime}(x)=0\\text{ 或不存在}\\Rightarrow\\text{凹凸性与拐点的分界点}', note: '二阶导数为作图提供凹凸信息' },
          { latex: 'y=kx+b,\\ k=\\lim_{x\\to\\infty}\\frac{f(x)}{x}', note: '作图前先确定斜渐近线' }
        ],
        derivation: [
          '由定义域与对称性缩减需要讨论的区间',
          '用一阶导数的零点与不存在的点把定义域分段',
          '在各段判断一阶导数符号，得到单调性与极值',
          '再用二阶导数符号补充凹凸性与拐点',
          '结合渐近线和特殊点描出曲线走势'
        ],
        examples: [
          {
            question: '分析 f(x)=x³-3x 的性态并说明作图要点。',
            answer: '奇函数，增区间 (-∞,-1) 与 (1,+∞)，减区间 (-1,1)，极大值 2，极小值 -2，拐点 (0,0)，无渐近线。',
            steps: [
              '定义域为全体实数，f 为奇函数，可先讨论 x≥0 再对称',
              'f′(x)=3x²-3，驻点为 ±1，导数符号给出增减区间与极值',
              'f″(x)=6x，x<0 时凸、x>0 时凹，拐点为 (0,0)',
              '极大值 f(-1)=2，极小值 f(1)=-2，无渐近线，与 x 轴交于 -√3、0、√3'
            ]
          }
        ],
        pitfalls: [
          '作图前不先求定义域，导致渐近线与区间被遗漏',
          '只算一阶导数，忽略凹凸性与拐点',
          '把极值点与拐点的位置标错',
          '曲线直接穿过垂直渐近线绘制',
          '列表写出的性态与实际曲线走向不一致'
        ],
        examTips: [
          '函数作图是大题，按步骤列表更容易得分',
          '常要求写出单调区间、极值、凹凸区间、拐点与渐近线',
          '作图题分步给分明显，步骤比最终图形更重要'
        ]
      },

      /* =========================================================
         学科知识体系数据生成 · 批次：不定积分与定积分（10 个节点）
         - 仅追加数据，不改动上方任何既有节点与依赖
         - 字段严格按复习卡片规范：summary / keyPoints / formulas /
           derivation / examples / pitfalls / examTips
         ========================================================= */
      {
        id: 'antiderivative-indefinite',
        name: '原函数与不定积分',
        category: '不定积分',
        difficulty: 2,
        status: 'master',
        summary: '原函数是求导的逆运算：若 F′(x)=f(x)，就称 F(x) 是 f(x) 的一个原函数。由于常数求导为零，同一函数的任意两个原函数只相差常数，因此全部原函数写成 F(x)+C，称为不定积分。它是积分学的起点，掌握基本积分表与线性性质，才能顺利进入换元、分部积分，并最终用牛顿-莱布尼茨公式计算定积分。',
        keyPoints: [
          '原函数若存在则有无穷多个，彼此仅差常数 C',
          '连续函数一定存在原函数，这是存在性保证',
          '不定积分表示全体原函数，结果必须带常数 C',
          '求导与积分互为逆运算，可用来验算结果',
          '基本积分表由基本导数表逆向来记忆',
          '积分具有线性性质，常数可提到积分号外',
          '幂函数积分公式要求指数不等于负一',
          '指数函数求积分后仍然是指数函数',
          '三角函数积分要特别留意正负号方向',
          '验算方法是对结果求导看是否回到被积函数'
        ],
        formulas: [
          { latex: '\\int f(x)\\,dx=F(x)+C,\\quad F^{\\prime}(x)=f(x)', note: '不定积分的定义，结果是全体原函数' },
          { latex: '\\int x^{a}\\,dx=\\frac{x^{a+1}}{a+1}+C\\ (a\\neq-1)', note: '幂函数积分公式，指数不能为负一' },
          { latex: '\\int \\frac{1}{x}\\,dx=\\ln|x|+C', note: '倒数函数积分，必须加绝对值' },
          { latex: '\\int e^{x}\\,dx=e^{x}+C', note: '指数函数积分，形式保持不变' },
          { latex: '\\int \\cos x\\,dx=\\sin x+C', note: '余弦的积分为正弦' },
          { latex: '\\int \\sin x\\,dx=-\\cos x+C', note: '正弦的积分为负余弦' }
        ],
        derivation: [
          '由 (x^{a+1}/(a+1))′=x^{a} 反推幂函数积分公式',
          '由 (sin x)′=cos x 与 (-cos x)′=sin x 反推三角函数积分',
          '由 (ln|x|)′=1/x 说明积分结果为何要加绝对值',
          '任意两个原函数之差导数为零，故只能相差常数'
        ],
        examples: [
          {
            question: '求不定积分 ∫(3x² − 2/x + eˣ) dx。',
            answer: 'x³ − 2ln|x| + eˣ + C',
            steps: [
              '利用线性性质拆成三项分别积分',
              '3∫x²dx = 3·x³/3 = x³',
              '−2∫1/x dx = −2ln|x|，∫eˣdx = eˣ',
              '合并并加上任意常数 C'
            ]
          },
          {
            question: '已知 f′(x)=2x 且 f(1)=3，求 f(x)。',
            answer: 'f(x)=x²+2',
            steps: [
              '由 f′(x)=2x 积分得 f(x)=x²+C',
              '代入 f(1)=1+C=3，解得 C=2',
              '故 f(x)=x²+2'
            ]
          }
        ],
        pitfalls: [
          '忘记写任意常数 C，把函数族写成单个函数',
          '把 1/x 的积分写成 ln x 而漏掉绝对值',
          '指数为 −1 时仍套用幂函数积分公式',
          '验算时只求导一次却不检查是否回到被积函数'
        ],
        examTips: [
          '基本积分表必须熟记，小题直接查表得分',
          '用求导验算积分结果，考场上可自查',
          '已知导数与一点求原函数是常见题型'
        ]
      },
      {
        id: 'substitution-integration',
        name: '换元积分法',
        category: '不定积分',
        difficulty: 3,
        status: 'consolidate',
        summary: '换元积分法对应复合函数求导的逆过程，分为第一类凑微分与第二类变量代换。第一类把被积表达式中的某部分整体设为 u，利用 du=g′(x)dx 改写积分；第二类主动令 x=φ(t)，把复杂的根式或分式化简。核心判断是识别导数关系：被积函数同时出现 g(x) 与 g′(x) 时优先换元，换完别忘了把变量换回原变量。',
        keyPoints: [
          '第一类换元本质是把某部分凑成微分 du',
          '被积函数含 g(x) 与 g′(x) 时优先换元',
          '第二类换元通过 x=φ(t) 化简根式结构',
          '换元后被积表达式中的变量要全部替换',
          '不定积分换元结果必须回代为原变量',
          '三角代换用于含 a²−x²、a²+x² 的根式',
          '根式代换的目标是去掉一次根号',
          '倒代换常用于分母次数偏高的情形',
          '换元后要检查新变量的取值范围'
        ],
        formulas: [
          { latex: '\\int f(g(x))g^{\\prime}(x)\\,dx=\\int f(u)\\,du', note: '第一类换元（凑微分）的基本形式' },
          { latex: '\\sqrt{a^{2}-x^{2}}:\\ x=a\\sin t', note: '根号下平方差用正弦代换' },
          { latex: 'a^{2}+x^{2}:\\ x=a\\tan t', note: '根号下平方和用正切代换' },
          { latex: '\\sqrt{x^{2}-a^{2}}:\\ x=a\\sec t', note: '根号下平方差另一型用正割代换' }
        ],
        derivation: [
          '由链式法则 [F(g(x))]′=f(g(x))g′(x)，两边积分得第一类换元',
          '令 u=g(x)，则 du=g′(x)dx，积分化为关于 u 的形式',
          '第二类换元反用链式法则，把 dx 写成 φ′(t)dt',
          '三角代换后用恒等式化简根号，再积分并回代'
        ],
        examples: [
          {
            question: '求不定积分 ∫ 2x·e^{x²} dx。',
            answer: 'e^{x²}+C',
            steps: [
              '令 u=x²，则 du=2x dx',
              '原积分化为 ∫eᵘ du = eᵘ + C',
              '回代 u=x² 得 e^{x²}+C'
            ]
          },
          {
            question: '求不定积分 ∫ x√(1−x²) dx。',
            answer: '−(1/3)(1−x²)^{3/2}+C',
            steps: [
              '令 u=1−x²，则 du=−2x dx，即 x dx=−du/2',
              '原积分化为 −(1/2)∫u^{1/2}du',
              '积分得 −(1/2)·(2/3)u^{3/2} = −(1/3)u^{3/2}',
              '回代 u=1−x² 得 −(1/3)(1−x²)^{3/2}+C'
            ]
          }
        ],
        pitfalls: [
          '换元后忘记把 dx 一并换成 du',
          '不定积分做出结果后漏掉回代原变量',
          '第二类换元未处理 t 的范围导致符号出错',
          '把加减项整体当作可凑微分的一部分'
        ],
        examTips: [
          '凑微分是期末积分计算最高频的手法',
          '三角代换常与根式化简一起命题',
          '见到 √(a²−x²) 优先想到三角代换'
        ]
      },
      {
        id: 'integration-by-parts',
        name: '分部积分法',
        category: '不定积分',
        difficulty: 4,
        status: 'consolidate',
        summary: '分部积分法来源于乘积求导公式的逆用，把 ∫u dv 转化为 uv−∫v du，适合被积函数是两类函数乘积的情形，如幂函数乘指数、乘三角函数、乘对数或反三角函数。选 u 的原则是求导后变简单、dv 容易积分；对数与反三角通常取作 u，指数与三角通常取作 dv。多次分部时注意符号交替，别把最后一项再展开过头。',
        keyPoints: [
          '分部积分由乘积求导公式逆推得到',
          '公式把 ∫u dv 替换成 uv−∫v du',
          'u 要选求导后结构变简单的因子',
          'dv 要选容易求出原函数的因子',
          '对数函数与反三角函数通常设为 u',
          '指数函数与三角函数通常设为 dv',
          '幂函数乘指数常需连续分部两次',
          '出现循环积分时可移项解出原积分'
        ],
        formulas: [
          { latex: '\\int u\\,dv=uv-\\int v\\,du', note: '分部积分公式，交换求导与积分的对象' },
          { latex: '\\int x e^{x}\\,dx=(x-1)e^{x}+C', note: '幂乘指数的典型结果' },
          { latex: '\\int \\ln x\\,dx=x\\ln x-x+C', note: '对数单独积分也靠分部积分' },
          { latex: '\\int x\\sin x\\,dx=-x\\cos x+\\sin x+C', note: '幂乘正弦的典型结果' }
        ],
        derivation: [
          '由乘积求导 (uv)′=u′v+uv′ 移项得 uv′=(uv)′−u′v',
          '两边积分得 ∫u dv=uv−∫v du',
          'u 与 dv 的选取依据是让新积分比原积分更简单',
          '连续分部时每次都按同一原则重新选取 u 与 dv'
        ],
        examples: [
          {
            question: '求不定积分 ∫ x eˣ dx。',
            answer: '(x−1)eˣ+C',
            steps: [
              '取 u=x，dv=eˣdx，则 du=dx，v=eˣ',
              '代入公式得 x eˣ−∫eˣdx',
              '计算得 x eˣ−eˣ+C=(x−1)eˣ+C'
            ]
          },
          {
            question: '求不定积分 ∫ ln x dx。',
            answer: 'x ln x−x+C',
            steps: [
              '取 u=ln x，dv=dx，则 du=dx/x，v=x',
              '代入公式得 x ln x−∫x·(1/x)dx',
              '化简为 x ln x−∫1 dx = x ln x−x+C'
            ]
          }
        ],
        pitfalls: [
          'u 与 dv 选反，导致积分越做越复杂',
          '只对 u 求导却忘了对 dv 求积分',
          '连续分部时符号交替写错正负号',
          '循环积分移项解出后忘记加常数 C'
        ],
        examTips: [
          '幂函数乘指数或三角函数是必考题型',
          '对数与反三角单独出现也要用分部积分',
          '循环型积分要先移项再求解'
        ]
      },
      {
        id: 'rational-function-integration',
        name: '有理函数积分',
        category: '不定积分',
        difficulty: 5,
        status: 'not_master',
        summary: '有理函数积分指两个多项式之比的积分。标准做法是先把假分式化为多项式与真分式之和，再把真分式的分母因式分解，拆成部分分式后逐项积分。部分分式对应几种基本形式，分别积成对数、幂函数与反正切。难点在因式分解与待定系数，计算量大但步骤固定，只要系数算对，每一项都能落到基本积分表上。',
        keyPoints: [
          '假分式先做多项式长除法化为真分式',
          '真分式分母要分解到一次与不可约二次因式',
          '部分分式按因式类型设相应的待定系数',
          '一次单因式对应 A/(x−a) 这种形式',
          '重因式要写出一到最高次的全部项',
          '不可约二次因式配方后积成反正切',
          '待定系数可用通分比较分子系数求出',
          '特殊值代入能快速求出简单系数'
        ],
        formulas: [
          { latex: '\\int \\frac{1}{x-a}\\,dx=\\ln|x-a|+C', note: '一次单因式对应的对数积分' },
          { latex: '\\int \\frac{1}{(x-a)^{n}}\\,dx=\\frac{(x-a)^{1-n}}{1-n}+C\\ (n\\neq1)', note: '重因式的幂函数积分' },
          { latex: '\\int \\frac{1}{x^{2}+a^{2}}\\,dx=\\frac{1}{a}\\arctan\\frac{x}{a}+C', note: '不可约二次因式配方法后的反正切' },
          { latex: '\\int \\frac{2x}{x^{2}+a^{2}}\\,dx=\\ln(x^{2}+a^{2})+C', note: '分子恰为分母导数时的对数积分' }
        ],
        derivation: [
          '用多项式长除法把分子次数降到低于分母次数',
          '依分母因式分解结果写出部分分式的一般形式',
          '通分后比较同次幂系数，建立方程组解出待定系数',
          '逐项代入基本积分公式并求和，得到最终结果'
        ],
        examples: [
          {
            question: '求不定积分 ∫ (x+3)/((x−1)(x+2)) dx。',
            answer: '(4/3)ln|x−1|−(1/3)ln|x+2|+C',
            steps: [
              '设 (x+3)/((x−1)(x+2))=A/(x−1)+B/(x+2)',
              '通分得 A(x+2)+B(x−1)=x+3',
              '令 x=1 得 3A=4，故 A=4/3',
              '令 x=−2 得 −3B=1，故 B=−1/3',
              '逐项积分得 (4/3)ln|x−1|−(1/3)ln|x+2|+C'
            ]
          },
          {
            question: '求不定积分 ∫ (2x+1)/(x²+1) dx。',
            answer: 'ln(x²+1)+arctan x+C',
            steps: [
              '拆成 ∫2x/(x²+1)dx 与 ∫1/(x²+1)dx 两项',
              '第一项凑微分得 ln(x²+1)',
              '第二项为 arctan x',
              '合并并加常数 C'
            ]
          }
        ],
        pitfalls: [
          '假分式不先化真分式就直接拆项',
          '重因式只写最高次一项，漏掉低次项',
          '比较系数时漏项导致方程组不完整',
          '配方法忘记提出系数使反正切系数出错'
        ],
        examTips: [
          '分母可分解的有理积分是计算大题',
          '待定系数求系数是主要得分点',
          '遇到不可约二次因式要熟练配方'
        ]
      },
      {
        id: 'definite-integral-definition',
        name: '定积分定义',
        category: '定积分',
        difficulty: 3,
        status: 'consolidate',
        summary: '定积分用分割、近似、求和、取极限四步，把曲边梯形的面积抽象为黎曼和的极限。它与不定积分不同，是一个确定的数，只依赖被积函数与积分区间，与积分变量的记号无关。理解黎曼和与可积条件，是掌握定积分性质、微积分基本定理以及用定积分求面积体积的起点。连续函数在闭区间上一定可积。',
        keyPoints: [
          '定积分是黎曼和的极限，结果是一个数',
          '分割越细、取点任意，和式趋于同一极限',
          '定积分的值只与函数和积分区间有关',
          '积分变量换成别的字母不影响定积分值',
          '连续函数在闭区间上一定可积',
          '有界且只有有限个间断点的函数也可积',
          '几何意义是曲线与坐标轴围成的代数面积',
          '轴上方面积取正，下方面积取负'
        ],
        formulas: [
          { latex: '\\int_{a}^{b}f(x)\\,dx=\\lim_{n\\to\\infty}\\sum_{i=1}^{n}f(\\xi_i)\\Delta x_i', note: '定积分的黎曼和定义' },
          { latex: '\\Delta x_i=x_i-x_{i-1}', note: '第 i 个小区间的长度' },
          { latex: '\\int_{a}^{a}f(x)\\,dx=0', note: '上下限相同，积分为零' },
          { latex: '\\int_{a}^{b}f\\,dx=-\\int_{b}^{a}f\\,dx', note: '交换上下限，积分变号' }
        ],
        derivation: [
          '把区间分成 n 个小区间，在每个小区间上任取一点 ξ_i',
          '用 f(ξ_i)Δx_i 近似小曲边梯形的面积并求和',
          '令最大区间长度趋于零，若和式极限存在即为定积分',
          '连续函数在该极限下必存在，故一定可积'
        ],
        examples: [
          {
            question: '用定义计算 ∫₀¹ x² dx。',
            answer: '1/3',
            steps: [
              '把 [0,1] 等分为 n 份，Δx=1/n，取 ξ_i=i/n',
              '和式为 Σ(i/n)²·(1/n)=(1/n³)Σi²',
              '由 Σi²=n(n+1)(2n+1)/6，和式化为 (n+1)(2n+1)/(6n²)',
              '令 n→∞，极限为 2/6=1/3'
            ]
          }
        ],
        pitfalls: [
          '把定积分当成函数而不是一个确定的数',
          '忽略积分上下限方向导致符号写反',
          '误以为积分变量换字母会改变积分值',
          '认为所有有界函数都一定可积'
        ],
        examTips: [
          '定义主要用于概念题与简单的极限求和',
          '常考定积分与不定积分概念的区别',
          '对称区间上奇偶函数是快速计算技巧'
        ]
      },
      {
        id: 'definite-integral-properties',
        name: '定积分性质',
        category: '定积分',
        difficulty: 3,
        status: 'not_master',
        summary: '定积分性质包括线性、区间可加、保号与估值、绝对值不等式以及积分中值定理。区间可加性是分段函数与分段区间计算的基础；保号性与估值不等式常用于比较积分大小或估计范围；积分中值定理则把积分平均值与函数某点的取值联系起来。熟练运用这些性质，可以在不求出原函数的情况下比较或估计定积分。',
        keyPoints: [
          '定积分对函数满足线性运算性质',
          '区间可加：a 到 c 等于两段积分之和',
          '积分上下限可以互换，符号随之改变',
          '被积函数非负时定积分也非负',
          '可用被积函数在区间上的最值估计积分',
          '积分的绝对值不超过绝对值的积分',
          '积分中值定理把平均值对应到某点函数值',
          '常数因子可以提到积分号外'
        ],
        formulas: [
          { latex: '\\int_{a}^{b}[\\alpha f+\\beta g]\\,dx=\\alpha\\int_{a}^{b}f\\,dx+\\beta\\int_{a}^{b}g\\,dx', note: '定积分的线性性质' },
          { latex: '\\int_{a}^{c}f\\,dx=\\int_{a}^{b}f\\,dx+\\int_{b}^{c}f\\,dx', note: '区间可加性，分段计算的基础' },
          { latex: 'm(b-a)\\leq\\int_{a}^{b}f\\,dx\\leq M(b-a)', note: '用最小值 m 与最大值 M 估计积分' },
          { latex: '\\int_{a}^{b}f\\,dx=f(\\xi)(b-a)', note: '积分中值定理，ξ 在区间内' }
        ],
        derivation: [
          '由黎曼和的线性运算直接得到定积分的线性性质',
          '把区间 [a,c] 在 b 处切开，两段和式相加得区间可加',
          '对 f 取上下界 m、M，逐项放缩得到估值不等式',
          '对连续函数取平均值，由介值性得到积分中值定理'
        ],
        examples: [
          {
            question: '已知 ∫₀² f dx=5，∫₀¹ f dx=2，求 ∫₁² f dx。',
            answer: '3',
            steps: [
              '由区间可加性，∫₀² f dx=∫₀¹ f dx+∫₁² f dx',
              '代入已知得 5=2+∫₁² f dx',
              '解得 ∫₁² f dx=3'
            ]
          },
          {
            question: '估计 ∫₀¹ e^{−x} dx 的取值范围。',
            answer: 'e^{−1} ≤ ∫₀¹ e^{−x} dx ≤ 1',
            steps: [
              'e^{−x} 在 [0,1] 上单调递减',
              '最大值为 e⁰=1，最小值为 e^{−1}',
              '由估值不等式 m(1−0)≤积分≤M(1−0) 得结论'
            ]
          }
        ],
        pitfalls: [
          '区间可加时端点写错或积分方向写反',
          '把保号性质误当成被积函数严格大于零',
          '估计积分时忽略函数在区间上的单调性',
          '交换上下限后忘记把符号改成相反'
        ],
        examTips: [
          '性质常与比较积分大小结合命题',
          '分段函数的积分必须先拆分区间',
          '积分中值定理常用于证明与估值小题'
        ]
      },
      {
        id: 'fundamental-theorem-calculus',
        name: '微积分基本定理',
        category: '定积分',
        difficulty: 4,
        status: 'master',
        summary: '微积分基本定理把定积分与不定积分连接起来：变上限积分 Φ(x)=∫ₐˣ f(t)dt 的导数是 f(x)，而牛顿-莱布尼茨公式说明只要找到原函数，定积分就等于原函数在两端点的差。它把求定积分从黎曼和极限转化为求原函数，是整门课程的核心定理。使用前要确认被积函数连续，并注意原函数取值的方向。',
        keyPoints: [
          '变上限积分是原函数存在性的一种构造',
          '对变上限积分求导直接得到被积函数',
          '牛顿-莱布尼茨公式把定积分化为原函数之差',
          '公式要求被积函数在积分区间上连续',
          '结果等于原函数在上限值减下限值',
          '使用前必须先求出一个原函数',
          '变限积分求导要套链式法则处理上限',
          '该定理沟通了微分与积分两类运算'
        ],
        formulas: [
          { latex: '\\Phi(x)=\\int_{a}^{x}f(t)\\,dt,\\quad \\Phi^{\\prime}(x)=f(x)', note: '变上限积分函数的求导' },
          { latex: '\\int_{a}^{b}f(x)\\,dx=F(b)-F(a),\\quad F^{\\prime}=f', note: '牛顿-莱布尼茨公式' },
          { latex: '\\frac{d}{dx}\\int_{u(x)}^{v(x)}f(t)\\,dt=f(v)v^{\\prime}-f(u)u^{\\prime}', note: '上下限都是函数时的求导' }
        ],
        derivation: [
          '先用差商与积分中值定理证明变上限积分可导，且导数为 f(x)',
          '由 Φ 是 f 的一个原函数，任意原函数都只与它相差常数',
          '取 x=b 与 x=a 两式相减，常数被消去，得牛顿-莱布尼茨公式'
        ],
        examples: [
          {
            question: '计算 ∫₀¹ (3x²+1) dx。',
            answer: '2',
            steps: [
              '求原函数 F(x)=x³+x',
              '代入上限 F(1)=1+1=2',
              '代入下限 F(0)=0，相减得 2−0=2'
            ]
          },
          {
            question: '求 d/dx ∫₀^{x²} sin t dt。',
            answer: '2x·sin(x²)',
            steps: [
              '上限是复合函数 v(x)=x²',
              '由变限求导公式，结果为 sin(v)·v′',
              '代入得 sin(x²)·2x=2x sin(x²)'
            ]
          }
        ],
        pitfalls: [
          '用牛顿-莱布尼茨公式前不检查连续性',
          '上限是复合函数时漏乘上限的导数',
          '原函数上下限代入顺序颠倒导致符号错',
          '把变限积分的上限变量与积分变量混用'
        ],
        examTips: [
          '牛顿-莱布尼茨公式是定积分计算必考',
          '变限积分求导是高频小题',
          '结合洛必达法则求极限见于综合题'
        ]
      },
      {
        id: 'definite-substitution-parts',
        name: '定积分换元与分部',
        category: '定积分',
        difficulty: 4,
        status: 'not_master',
        summary: '定积分同样可以使用换元法与分部积分法，但与不定积分的区别在于：换元时必须同步更换积分上下限，换完直接在新上下限下计算，不必也不应回代原变量；分部积分则沿用 uv 减去交换后的积分，只是边界项要代入具体上下限。掌握这两条规则可以避免回代出错，也能让计算过程更简洁。',
        keyPoints: [
          '定积分换元要同时替换积分的上下限',
          '换元后不需要也不应该回代原变量',
          '新上下限由 u=g(x) 在端点处的取值得到',
          '换元函数在积分区间上要单调可导',
          '定积分分部积分保留 uv 的边界项',
          '边界项要按上下限代入后相减',
          '对称区间可利用奇偶性简化计算',
          '换元时注意区间方向与整体符号'
        ],
        formulas: [
          { latex: '\\int_{a}^{b}f(g(x))g^{\\prime}(x)\\,dx=\\int_{g(a)}^{g(b)}f(u)\\,du', note: '定积分换元，上下限随之替换' },
          { latex: '\\int_{a}^{b}u\\,dv=[uv]_{a}^{b}-\\int_{a}^{b}v\\,du', note: '定积分分部积分，保留边界项' },
          { latex: '\\int_{-a}^{a}f\\,dx=0\\ (f\\text{ 为奇函数})', note: '对称区间奇函数积分为零' },
          { latex: '\\int_{-a}^{a}f\\,dx=2\\int_{0}^{a}f\\,dx\\ (f\\text{ 为偶函数})', note: '对称区间偶函数积分为两倍半区间' }
        ],
        derivation: [
          '在换元公式中把上下限 a、b 换成 u=g(x) 对应的 g(a)、g(b)',
          '换元后的积分直接对新变量在新区间上计算，无需回代',
          '分部积分对 uv 项在 a、b 处分别取值后相减'
        ],
        examples: [
          {
            question: '计算 ∫₀¹ x e^{x²} dx。',
            answer: '(e−1)/2',
            steps: [
              '令 u=x²，则 du=2x dx，x dx=du/2',
              'x=0 时 u=0，x=1 时 u=1，上下限变为 0 到 1',
              '原积分化为 (1/2)∫₀¹ eᵘ du=(1/2)(e−1)'
            ]
          },
          {
            question: '计算 ∫₀^{π} x sin x dx。',
            answer: 'π',
            steps: [
              '取 u=x，dv=sin x dx，则 v=−cos x',
              '分部得 [−x cos x]₀^{π}+∫₀^{π}cos x dx',
              '第一项为 (−π·(−1))−0=π，第二项 [sin x]₀^{π}=0',
              '相加得 π'
            ]
          }
        ],
        pitfalls: [
          '换元后仍用原上下限导致结果完全错误',
          '换元后又回代原变量造成计算混乱',
          '分部积分边界项忘记代入上下限',
          '使用奇偶性前未验证函数与区间的对称性'
        ],
        examTips: [
          '定积分换元必须改上下限是常见考点',
          '分部积分的边界项易错，要重点检查',
          '对称区间奇偶性是选择填空的技巧'
        ]
      },
      {
        id: 'improper-integral',
        name: '反常积分',
        category: '反常积分',
        difficulty: 5,
        status: 'not_master',
        summary: '反常积分把定积分推广到无穷区间或无界函数的情形，分别称为无穷限反常积分与瑕积分。计算方法都是先取有限上限或下限，再令其趋于极限，若极限存在则收敛，否则发散。判断敛散性常用 p 积分作比较标准，重要的是先识别瑕点位置与类型，再决定用定义直接算还是用比较判别法。',
        keyPoints: [
          '无穷限积分用极限定义，先积分再取极限',
          '瑕积分在瑕点处拆开并取单侧极限',
          '收敛指极限存在且为有限的确定值',
          'p 积分是判断敛散性的标准模型',
          '无穷区间上 1/x^p 当 p 大于 1 时收敛',
          '瑕点附近 1/(x−a)^p 当 p 小于 1 时收敛',
          '比较判别法适用于非负的被积函数',
          '多个瑕点要拆成多个反常积分分别判断'
        ],
        formulas: [
          { latex: '\\int_{a}^{+\\infty}f\\,dx=\\lim_{b\\to+\\infty}\\int_{a}^{b}f\\,dx', note: '无穷上限反常积分的定义' },
          { latex: '\\int_{1}^{+\\infty}\\frac{1}{x^{p}}\\,dx\\ \\text{收敛}\\iff p>1', note: '无穷区间 p 积分的收敛条件' },
          { latex: '\\int_{0}^{1}\\frac{1}{x^{p}}\\,dx\\ \\text{收敛}\\iff p<1', note: '瑕点 p 积分的收敛条件' },
          { latex: '\\int_{a}^{b}f\\,dx=\\lim_{c\\to a^{+}}\\int_{c}^{b}f\\,dx', note: 'a 为瑕点时的瑕积分定义' }
        ],
        derivation: [
          '把无穷上限换成有限 b，先算出定积分再令 b 趋于无穷',
          '对瑕点 a 用 c 从右侧趋近 a，取 c 到 b 积分的极限',
          '以 p 积分的收敛结论作为比较判别法的基准模型'
        ],
        examples: [
          {
            question: '判断 ∫₁^{∞} 1/x² dx 的敛散性并求值。',
            answer: '收敛，值为 1',
            steps: [
              '按定义写成 lim_{b→∞}∫₁^{b} x^{−2}dx',
              '原函数为 −1/x，在 [1,b] 上取值',
              '得 lim_{b→∞}(−1/b+1)=1，故收敛且值为 1'
            ]
          },
          {
            question: '判断 ∫₀¹ 1/√x dx 的敛散性并求值。',
            answer: '收敛，值为 2',
            steps: [
              'x=0 是瑕点，写成 lim_{c→0⁺}∫_{c}^{1}x^{−1/2}dx',
              '原函数为 2√x，代入上下限',
              '得 lim_{c→0⁺}(2−2√c)=2，故收敛'
            ]
          }
        ],
        pitfalls: [
          '把含瑕点的积分直接当普通定积分计算',
          '未识别瑕点位置就套用牛顿-莱布尼茨公式',
          '混淆无穷限与瑕积分两类 p 的收敛条件',
          '多个瑕点只处理一个导致敛散性判断错误'
        ],
        examTips: [
          '反常积分敛散性判断是期末重点',
          '常考 p 积分与比较判别法',
          '计算题要完整写出取极限的过程'
        ]
      },
      {
        id: 'definite-integral-geometry',
        name: '定积分的几何应用',
        category: '定积分',
        difficulty: 4,
        status: 'not_master',
        summary: '定积分的几何应用主要有求平面图形面积、旋转体体积与弧长。面积用上减下或右减左的被积函数；绕坐标轴旋转的体积用圆盘法或柱壳法；弧长则用导数平方和的积分。关键是先画图确定积分区间与被积表达式，再判断用 x 还是 y 作积分变量更简单，避免因分割不当导致积分复杂。',
        keyPoints: [
          '平面图形面积等于上曲线减下曲线的积分',
          '两曲线有交点时必须分区间分别积分',
          '绕 x 轴旋转体积可用圆盘法求',
          '绕 y 轴旋转常用柱壳法求体积',
          '选择 x 还是 y 作积分变量影响计算量',
          '弧长公式是根号下 1 加导数平方的积分',
          '参数方程弧长要单独代入参数导数',
          '解题第一步是画图确定区间与被积式'
        ],
        formulas: [
          { latex: 'S=\\int_{a}^{b}[f(x)-g(x)]\\,dx', note: '上曲线减下曲线求平面面积' },
          { latex: 'V=\\pi\\int_{a}^{b}[f(x)]^{2}\\,dx', note: '绕 x 轴旋转的圆盘法体积' },
          { latex: 'V=2\\pi\\int_{a}^{b}x f(x)\\,dx', note: '绕 y 轴旋转的柱壳法体积' },
          { latex: 'L=\\int_{a}^{b}\\sqrt{1+[f^{\\prime}(x)]^{2}}\\,dx', note: '直角坐标下的弧长公式' }
        ],
        derivation: [
          '面积由微元 f(x)dx 累加，上下曲线相减得到被积函数',
          '圆盘法把每片截面看作半径 f(x) 的圆，面积 πf² 乘厚度 dx',
          '柱壳法把薄壳展开成矩形，周长 2πx 乘高 f(x) 再乘厚度 dx',
          '弧长由勾股定理取微元 √(dx²+dy²)，提出 dx 得到公式'
        ],
        examples: [
          {
            question: '求抛物线 y=x² 与直线 y=x 围成的图形面积。',
            answer: '1/6',
            steps: [
              '联立 y=x² 与 y=x 得交点 x=0 与 x=1',
              '在 [0,1] 上 x≥x²，故面积为 ∫₀¹(x−x²)dx',
              '原函数为 x²/2−x³/3，代入 1 得 1/2−1/3=1/6'
            ]
          },
          {
            question: '求 y=√x 在 [0,1] 上绕 x 轴旋转所得体积。',
            answer: 'π/2',
            steps: [
              '被积函数平方为 (√x)²=x',
              '由圆盘法 V=π∫₀¹ x dx',
              '积分得 π·[x²/2]₀¹=π/2'
            ]
          }
        ],
        pitfalls: [
          '没有先求交点就随意确定积分区间',
          '上减下写反导致算出的面积为负值',
          '绕 y 轴旋转却误用圆盘法',
          '弧长公式漏掉根号内的常数 1'
        ],
        examTips: [
          '面积与旋转体体积是定积分应用必考',
          '画图与求交点是解题的第一步',
          '圆盘法与柱壳法的选择是常见考点'
        ]
      }
    ],
    links: [
      { source: 'sequence-limit', target: 'function-limit' },
      { source: 'function-limit', target: 'limit-properties' },
      { source: 'limit-properties', target: 'two-important-limits' },
      { source: 'function-limit', target: 'infinitesimal' },
      { source: 'infinitesimal', target: 'equivalent-infinitesimal' },
      { source: 'limit-properties', target: 'lhopital-rule' },
      { source: 'equivalent-infinitesimal', target: 'lhopital-rule' },
      { source: 'two-important-limits', target: 'continuity' },
      { source: 'function-limit', target: 'continuity' },
      { source: 'continuity', target: 'discontinuity' },
      { source: 'continuity', target: 'derivative-definition' },
      { source: 'derivative-definition', target: 'differentiability' },
      { source: 'differentiability', target: 'derivative-rules' },
      { source: 'derivative-rules', target: 'chain-rule' },
      { source: 'derivative-rules', target: 'implicit-differentiation' },
      { source: 'chain-rule', target: 'higher-order-derivative' },
      { source: 'derivative-rules', target: 'differential' },
      { source: 'differential', target: 'higher-order-derivative' },
      { source: 'continuity', target: 'rolle-theorem' },
      { source: 'rolle-theorem', target: 'lagrange-mean-value' },
      { source: 'lagrange-mean-value', target: 'taylor-formula' },
      { source: 'higher-order-derivative', target: 'taylor-formula' },
      { source: 'derivative-rules', target: 'derivative-application' },
      { source: 'lagrange-mean-value', target: 'derivative-application' },
      { source: 'two-important-limits', target: 'derivative-definition' },

      /* 批次：函数与极限 · 新增依赖 18 条（source 为前置，target 为后继） */
      { source: 'function-concept', target: 'seq-limit' },
      { source: 'function-concept', target: 'function-limit-basic' },
      { source: 'seq-limit', target: 'function-limit-basic' },
      { source: 'seq-limit', target: 'limit-operations' },
      { source: 'seq-limit', target: 'two-key-limits' },
      { source: 'function-limit-basic', target: 'limit-operations' },
      { source: 'function-limit-basic', target: 'infinitesimal-infinity' },
      { source: 'infinitesimal-infinity', target: 'limit-operations' },
      { source: 'infinitesimal-infinity', target: 'equiv-infinitesimal' },
      { source: 'limit-operations', target: 'two-key-limits' },
      { source: 'limit-operations', target: 'equiv-infinitesimal' },
      { source: 'limit-operations', target: 'continuity-basic' },
      { source: 'two-key-limits', target: 'equiv-infinitesimal' },
      { source: 'two-key-limits', target: 'continuity-basic' },
      { source: 'function-limit-basic', target: 'continuity-basic' },
      { source: 'continuity-basic', target: 'discontinuity-basic' },
      { source: 'continuity-basic', target: 'closed-interval-props' },
      { source: 'limit-operations', target: 'closed-interval-props' },

      /* 批次：导数与微分 · 新增依赖 19 条（source 为前置，target 为后继） */
      { source: 'function-limit-basic', target: 'derivative-definition-review' },
      { source: 'limit-operations', target: 'derivative-definition-review' },
      { source: 'continuity-basic', target: 'differentiability-continuity-review' },
      { source: 'derivative-definition', target: 'derivative-geometric-physical' },
      { source: 'differentiability', target: 'differentiation-rules-review' },
      { source: 'derivative-rules', target: 'chain-rule-review' },
      { source: 'derivative-rules', target: 'implicit-differentiation-review' },
      { source: 'implicit-differentiation', target: 'parametric-differentiation' },
      { source: 'differential', target: 'error-estimation' },
      { source: 'derivative-definition-review', target: 'derivative-geometric-physical' },
      { source: 'derivative-definition-review', target: 'differentiability-continuity-review' },
      { source: 'differentiability-continuity-review', target: 'differentiation-rules-review' },
      { source: 'differentiation-rules-review', target: 'chain-rule-review' },
      { source: 'differentiation-rules-review', target: 'implicit-differentiation-review' },
      { source: 'differentiation-rules-review', target: 'parametric-differentiation' },
      { source: 'differentiation-rules-review', target: 'higher-order-derivative-review' },
      { source: 'chain-rule-review', target: 'higher-order-derivative-review' },
      { source: 'differentiation-rules-review', target: 'differential-linear-approximation' },
      { source: 'differential-linear-approximation', target: 'error-estimation' },

      /* 批次：微分中值定理与导数应用 · 新增依赖 20 条（source 为前置，target 为后继） */
      { source: 'continuity', target: 'rolle-theorem-basic' },
      { source: 'differentiability', target: 'rolle-theorem-basic' },
      { source: 'rolle-theorem-basic', target: 'lagrange-mean-value-basic' },
      { source: 'lagrange-mean-value-basic', target: 'cauchy-mean-value' },
      { source: 'cauchy-mean-value', target: 'lhopital-application' },
      { source: 'lhopital-rule', target: 'lhopital-application' },
      { source: 'cauchy-mean-value', target: 'taylor-expansion' },
      { source: 'higher-order-derivative', target: 'taylor-expansion' },
      { source: 'lagrange-mean-value-basic', target: 'taylor-expansion' },
      { source: 'lagrange-mean-value-basic', target: 'monotonicity' },
      { source: 'derivative-rules', target: 'monotonicity' },
      { source: 'monotonicity', target: 'extrema' },
      { source: 'derivative-rules', target: 'extrema' },
      { source: 'higher-order-derivative', target: 'concavity-inflection' },
      { source: 'derivative-rules', target: 'concavity-inflection' },
      { source: 'function-limit-basic', target: 'asymptote' },
      { source: 'monotonicity', target: 'curve-sketching' },
      { source: 'extrema', target: 'curve-sketching' },
      { source: 'concavity-inflection', target: 'curve-sketching' },
      { source: 'asymptote', target: 'curve-sketching' },

      /* 批次：不定积分与定积分 · 新增依赖 20 条（source 为前置，target 为后继） */
      { source: 'derivative-rules', target: 'antiderivative-indefinite' },
      { source: 'chain-rule', target: 'substitution-integration' },
      { source: 'derivative-rules', target: 'integration-by-parts' },
      { source: 'antiderivative-indefinite', target: 'substitution-integration' },
      { source: 'antiderivative-indefinite', target: 'integration-by-parts' },
      { source: 'substitution-integration', target: 'rational-function-integration' },
      { source: 'antiderivative-indefinite', target: 'rational-function-integration' },
      { source: 'derivative-definition', target: 'definite-integral-definition' },
      { source: 'continuity', target: 'definite-integral-definition' },
      { source: 'definite-integral-definition', target: 'definite-integral-properties' },
      { source: 'definite-integral-properties', target: 'fundamental-theorem-calculus' },
      { source: 'antiderivative-indefinite', target: 'fundamental-theorem-calculus' },
      { source: 'definite-integral-definition', target: 'fundamental-theorem-calculus' },
      { source: 'fundamental-theorem-calculus', target: 'definite-substitution-parts' },
      { source: 'substitution-integration', target: 'definite-substitution-parts' },
      { source: 'integration-by-parts', target: 'definite-substitution-parts' },
      { source: 'definite-integral-definition', target: 'improper-integral' },
      { source: 'definite-integral-properties', target: 'improper-integral' },
      { source: 'fundamental-theorem-calculus', target: 'definite-integral-geometry' },
      { source: 'definite-integral-properties', target: 'definite-integral-geometry' }
    ]
  };

  // 深冻结：源数据在运行时不可被任何模块修改
  U.deepFreeze(DISCRETE_MATH_SMOKE);
  U.deepFreeze(MATH_LIMITS_DERIVATIVE);

  var REGISTRY = Object.freeze({
    'discrete-math-smoke': DISCRETE_MATH_SMOKE,
    'math-limits-derivative': MATH_LIMITS_DERIVATIVE
  });

  /**
   * 获取预置包副本。
   * 每次调用都返回全新深拷贝，调用方对副本的任何修改都不会污染源数据。
   */
  function get(id) {
    var key = String(id || '');
    if (!Object.prototype.hasOwnProperty.call(REGISTRY, key)) return null;
    return U.cloneDeep(REGISTRY[key]);
  }

  function list() {
    return Object.keys(REGISTRY).map(function (key) {
      var pack = REGISTRY[key];
      return {
        id: pack.id,
        name: pack.name,
        version: pack.version,
        nodeCount: pack.nodes.length,
        linkCount: pack.links.length
      };
    });
  }

  window.KS.Packs = {
    get: get,
    list: list
  };

  /* =========================================================
     阶段六新增：冻结预置自测题库（彩蛋占位模块）
     - 题目为人工撰写，配合「离散数学冒烟小包」兜底，仅用于演示自测流程
     - 自动生成题目能力有限，不作为核心卖点；不接入任何自动出题算法
     - 与 Packs 一样深冻结，运行时只读；作答结果绝不写入任何存档
     ========================================================= */
  var DISCRETE_MATH_QUIZ = {
    id: 'discrete-math-smoke-quiz',
    packId: 'discrete-math-smoke',
    name: '离散数学 · 示例包配套自测',
    version: '2.0.0',
    source: 'preset-frozen',
    description: '配合内置示例包的人工撰写自测题，用于演示「学完即测」流程；自动生成题目能力有限，不作为核心卖点。',
    // 每题字段：id / nodeId / tag（考点，与知识点名称一致）/ level（1 基础 2 进阶 3 综合）/ text / options / answer / why / trap
    questions: [
      /* ---------- 数理逻辑（3 题） ---------- */
      {
        id: 'q1',
        nodeId: 'propositional-logic',
        tag: '命题逻辑',
        level: 1,
        text: '命题逻辑中，德摩根律（De Morgan）的正确形式是：',
        options: [
          '¬(P ∧ Q) ≡ ¬P ∧ ¬Q',
          '¬(P ∨ Q) ≡ ¬P ∨ ¬Q',
          '¬(P ∧ Q) ≡ ¬P ∨ ¬Q',
          '¬(P ∧ Q) ≡ P ∨ Q'
        ],
        answer: 2,
        why: '德摩根律指出：合取的否定等于各支否定的析取，即 ¬(P∧Q) ≡ ¬P∨¬Q，可由真值表逐行验算。',
        trap: '把否定号直接分配进括号而忘了翻转联结词，得到 ¬P∧¬Q。'
      },
      {
        id: 'q2',
        nodeId: 'propositional-logic',
        tag: '命题逻辑',
        level: 2,
        text: '命题 P → Q 与下列哪个命题逻辑等价？',
        options: [
          'Q → P',
          '¬Q → ¬P',
          '¬P → ¬Q',
          'P ∧ ¬Q'
        ],
        answer: 1,
        why: '蕴含式的逆否命题与原命题等价，即 P→Q ≡ ¬Q→¬P；两者的真值表完全相同。',
        trap: '将逆命题 Q→P 或否命题 ¬P→¬Q 误当成原命题的等价形式。'
      },
      {
        id: 'q3',
        nodeId: 'proof-methods',
        tag: '证明方法',
        level: 2,
        text: '用数学归纳法证明关于自然数 n 的命题时，必须完成的两个步骤是：',
        options: [
          '验证起始值成立，并证明「n = k 成立可推出 n = k+1 成立」',
          '只验证起始值成立即可',
          '验证 n = 1 与 n = 2 都成立即可',
          '先假设 n = k+1 成立，再由它推出 n = k 成立'
        ],
        answer: 0,
        why: '归纳法由基础步与归纳步共同构成：先验证起始值成立，再由 n=k 推 n=k+1，两者缺一不可。',
        trap: '只做基础步而跳过归纳步，或把归纳推理的方向写反。'
      },

      /* ---------- 集合与关系（3 题） ---------- */
      {
        id: 'q4',
        nodeId: 'sets',
        tag: '集合与运算',
        level: 1,
        text: '含有 n 个元素的集合，其幂集包含的元素个数是：',
        options: [
          'n²',
          '2n',
          'n!',
          '2^n'
        ],
        answer: 3,
        why: '幂集是由全部子集组成的集合，每个元素都有「取或不取」两种选择，故子集总数为 2^n。',
        trap: '把幂集元素误当作原集合元素的倍数，写成 2n。'
      },
      {
        id: 'q5',
        nodeId: 'relations',
        tag: '二元关系',
        level: 1,
        text: '同时满足自反性、对称性、传递性的二元关系称为：',
        options: [
          '等价关系',
          '偏序关系',
          '相容关系',
          '全序关系'
        ],
        answer: 0,
        why: '等价关系要求自反、对称、传递三性同时成立，它把集合划分为若干互不相交的等价类。',
        trap: '偏序关系要求反对称而非对称，相容关系不要求传递。'
      },
      {
        id: 'q6',
        nodeId: 'functions',
        tag: '函数与映射',
        level: 2,
        text: '设 A、B 都是有限集合，若存在双射 f: A → B，则必然成立的是：',
        options: [
          '|A| ≤ |B|',
          '|A| ≥ |B|',
          '|A| = |B|',
          '|A| = 2|B|'
        ],
        answer: 2,
        why: '双射既是单射又是满射，两个方向都无重复无遗漏，因此有限集合 A 与 B 的元素个数相等。',
        trap: '把单射的 |A|≤|B| 或满射的 |A|≥|B| 当成双射的结论。'
      },

      /* ---------- 图论（3 题） ---------- */
      {
        id: 'q7',
        nodeId: 'graphs',
        tag: '图的基本概念',
        level: 1,
        text: '握手定理表明：无向图中所有顶点的度数之和等于：',
        options: [
          '边数',
          '顶点数',
          '顶点数的 2 倍',
          '边数的 2 倍'
        ],
        answer: 3,
        why: '握手定理：Σdeg(v) = 2|E|。每条边为两个端点各贡献 1 度，故度数和恰为边数的两倍。',
        trap: '误以为度数和等于边数，忽略了每条边被两个端点各计一次。'
      },
      {
        id: 'q8',
        nodeId: 'trees',
        tag: '树与生成树',
        level: 1,
        text: '一棵具有 n 个顶点（n ≥ 1）的树，其边数为：',
        options: [
          'n',
          'n - 1',
          'n + 1',
          '2n - 2'
        ],
        answer: 1,
        why: '树是连通无回路的图，每添加一个顶点恰好需要一条边把它接上，因此 |E| = |V| - 1。',
        trap: '把树的边数记成顶点数 n，或套用其他特殊图的公式。'
      },
      {
        id: 'q9',
        nodeId: 'euler-hamilton',
        tag: '欧拉图与哈密顿图',
        level: 3,
        text: '连通无向图存在欧拉回路的充要条件是：',
        options: [
          '恰有两个顶点的度数为奇数',
          '所有顶点的度数均为奇数',
          '所有顶点的度数均为偶数',
          '每个顶点的度数都不小于 2'
        ],
        answer: 2,
        why: '欧拉回路要求从某点出发走遍每条边恰好一次并回到起点，进出配对使得每个顶点度数必为偶数。',
        trap: '「恰有两个奇度顶点」是欧拉通路的条件，不是欧拉回路。'
      },

      /* ---------- 组合与递推（3 题） ---------- */
      {
        id: 'q10',
        nodeId: 'counting',
        tag: '组合计数',
        level: 1,
        text: '从 n 个不同元素中取出 k 个的组合数 C(n, k) 等于：',
        options: [
          'n! / (k!(n-k)!)',
          'n! / k!',
          'n! / (n-k)!',
          'k!(n-k)!'
        ],
        answer: 0,
        why: '先从排列数 n!/(n-k)! 出发，再除以 k 个元素自身的排列数 k!，即得 C(n,k)。',
        trap: '漏除 k! 得到的是排列数 A(n,k)，不是组合数。'
      },
      {
        id: 'q11',
        nodeId: 'recurrence',
        tag: '递推关系',
        level: 2,
        text: '递推关系 aₙ = 5aₙ₋₁ - 6aₙ₋₂ 对应的特征方程是：',
        options: [
          'x² + 5x - 6 = 0',
          'x² - 5x + 6 = 0',
          'x² - 6x + 5 = 0',
          '5x² - x + 6 = 0'
        ],
        answer: 1,
        why: '二阶常系数线性递推按 aₙ = c₁aₙ₋₁ + c₂aₙ₋₂ 对应 x² = c₁x + c₂，移项即 x² - 5x + 6 = 0。',
        trap: '移项时符号出错，或把系数顺序与常数项写混。'
      },
      {
        id: 'q12',
        nodeId: 'generating-functions',
        tag: '生成函数',
        level: 3,
        text: '数列 1, 1, 1, 1, … 的普通生成函数 G(x) = Σ(n≥0) xⁿ 在 |x| < 1 时等于：',
        options: [
          '1 / (1 + x)',
          '1 - x',
          'x / (1 - x)',
          '1 / (1 - x)'
        ],
        answer: 3,
        why: '这是公比为 x 的等比级数，收敛时其和为 1/(1-x)，正是常数数列的普通生成函数。',
        trap: '与交错数列 1, -1, 1, -1, … 的生成函数 1/(1+x) 混淆。'
      },

      /* ---------- 代数结构（2 题） ---------- */
      {
        id: 'q13',
        nodeId: 'boolean-algebra',
        tag: '布尔代数',
        level: 2,
        text: '布尔代数中，表达式 x ∧ (y ∨ z) 等于：',
        options: [
          '(x ∧ y) ∨ (x ∧ z)',
          '(x ∨ y) ∧ (x ∨ z)',
          '(x ∧ y) ∨ z',
          'x ∨ (y ∧ z)'
        ],
        answer: 0,
        why: '与对或满足分配律：x∧(y∨z) ≡ (x∧y)∨(x∧z)，可用真值表对 8 种取值逐一验证。',
        trap: '误用对偶形式或吸收律，把外层运算符与内层写反。'
      },
      {
        id: 'q14',
        nodeId: 'groups',
        tag: '群与代数结构',
        level: 2,
        text: '关于群 (G, *)，下列说法正确的是：',
        options: [
          '群中元素个数一定是有限的',
          '每个元素都有逆元，且单位元唯一',
          '群运算一定满足交换律',
          '群的任意子集都构成子群'
        ],
        answer: 1,
        why: '群的定义只要求封闭、结合、存在单位元、每个元素有逆元；由此可证单位元与逆元均唯一。',
        trap: '把交换律（阿贝尔群）或有限性当成所有群的普遍性质。'
      },

      /* ---------- 数论（1 题） ---------- */
      {
        id: 'q15',
        nodeId: 'number-theory',
        tag: '初等数论',
        level: 1,
        text: '用欧几里得算法计算，gcd(48, 18) 等于：',
        options: [
          '12',
          '3',
          '6',
          '9'
        ],
        answer: 2,
        why: '48 = 2×18 + 12，18 = 1×12 + 6，12 = 2×6 + 0，最后一个非零余数为 6，故最大公约数为 6。',
        trap: '把 3 这类较小公因数误当最大公约数，忽略 2 的因子。'
      }
    ]
  };

  /* =========================================================
     阶段四（闯关重构）新增：一元微积分配套题库
     - 72 题，覆盖 5 个章节：函数与极限 21 / 导数与微分 20 /
       中值定理与应用 16 / 不定积分 7 / 定积分 8
     - 每题 nodeId 均指向 math-limits-derivative 中真实存在的节点，
       tag 与对应知识点 name 完全一致（用于考点聚合与薄弱项跳转）
     - 正确答案位置 0/1/2/3 各 18 题，选项顺序在界面层按题目 id 确定性洗牌
     - explain 数组与 options 原始顺序一一对应，界面洗牌后同步重排展示
     - level 分布：1 级 36 题 / 2 级 25 题 / 3 级 11 题（约 50%/35%/15%）
     ========================================================= */
  var MATH_LIMITS_DERIVATIVE_QUIZ = {
    id: 'math-limits-derivative-quiz',
    packId: 'math-limits-derivative',
    name: '高等数学 · 一元微积分 · 通关自测',
    version: '1.0.0',
    source: 'preset-frozen',
    description: '配合「高等数学 · 一元微积分」演示包的人工撰写基础自测题，按关卡逐题作答并展开完整详解；结果仅本地展示，不落库。',
    questions: [
      /* ---------- 第一章 函数与极限（5 题） ---------- */
      {
        id: 'md-q1',
        nodeId: 'function-concept',
        tag: '函数概念与性质',
        category: '函数与极限',
        level: 1,
        text: '函数 f(x)=√(x-1) 的定义域是：',
        options: ['x ≥ 1', 'x > 1', 'x ≤ 1', '全体实数'],
        answer: 0,
        why: '根号内必须非负，即 x-1≥0，解得 x≥1；端点 x=1 时根号为 0，仍有定义，因为 0 的平方根仍是 0，所以等号可以取到。',
        trap: '误以为根号内必须严格大于零，漏掉端点 x=1，导致定义域少一个点。',
        explain: [
          '正确。x-1≥0 得 x≥1；端点 1 使根号为 0，仍有定义。',
          '错误。x>1 漏掉了 x=1，根号下为 0 时函数值仍存在。',
          '错误。x≤1 时根号内为负，在实数范围内无定义。',
          '错误。x<1 时根号内为负，不能取全体实数。'
        ]
      },
      {
        id: 'md-q2',
        nodeId: 'seq-limit',
        tag: '数列极限',
        category: '函数与极限',
        level: 1,
        text: '极限 lim(n→∞) 1/n 等于：',
        options: ['1', '0', '+∞', '不存在'],
        answer: 1,
        why: '对任意 ε>0，取 N=⌊1/ε⌋，当 n>N 时 1/n<ε，故极限为 0；这是 ε-N 定义的直接验证。',
        trap: '把 1/n 随 n 增大越来越小误认为趋于负无穷或不存在，忽略了它始终为正且趋近零。',
        explain: [
          '错误。1/n 只有在 n=1 时等于 1，之后不断变小。',
          '正确。n 越大 1/n 越接近 0，可由 ε-N 定义直接验证。',
          '错误。数列项始终为正且递减，不会无限增大。',
          '错误。该数列单调递减且有下界 0，极限存在且为 0。'
        ]
      },
      {
        id: 'md-q3',
        nodeId: 'function-limit-basic',
        tag: '函数极限',
        category: '函数与极限',
        level: 1,
        text: '极限 lim(x→2) (x²-4)/(x-2) 等于：',
        options: ['0', '2', '4', '不存在'],
        answer: 2,
        why: '在 x≠2 时 x²-4=(x-2)(x+2)，约去 x-2 得 x+2，令 x→2 即得极限 4；函数在 x=2 处无定义不影响极限。',
        trap: '直接把 x=2 代入得到 0/0，就误判极限不存在，忘记先因式分解约分。',
        explain: [
          '错误。0/0 是未定式，不能直接当作极限值 0。',
          '错误。约分后为 x+2，代入 x=2 得 4，不是 2。',
          '正确。因式分解并约分得 x+2，x→2 时极限为 4。',
          '错误。函数在 x=2 无定义，但去心邻域内极限存在。'
        ]
      },
      {
        id: 'md-q4',
        nodeId: 'two-key-limits',
        tag: '两个重要极限',
        category: '函数与极限',
        level: 2,
        text: '极限 lim(x→0) (sin 3x)/x 等于：',
        options: ['0', '1/3', '不存在', '3'],
        answer: 3,
        why: '把 sin3x/x 凑成 3·sin3x/(3x)，令 u=3x，u→0 时 sinu/u→1，故极限为 3·1=3。',
        trap: '忘记角上的系数 3，直接套 sin x/x→1 而漏乘，导致答案写成 1。',
        explain: [
          '错误。sin3x 与 3x 等价，比值应趋于 3 而非 0。',
          '错误。1/3 是把系数方向弄反，实际应乘 3 不是除以 3。',
          '错误。该式为 0/0 型未定式，但极限存在且等于 3。',
          '正确。sin3x/x=3·sin3x/(3x)，括号内趋于 1，极限为 3。'
        ]
      },
      {
        id: 'md-q5',
        nodeId: 'equiv-infinitesimal',
        tag: '等价无穷小替换',
        category: '函数与极限',
        level: 2,
        text: '当 x→0 时，1-cos x 与下列哪个量等价？',
        options: ['x²/2', 'x', 'x²', '2x'],
        answer: 0,
        why: '由半角公式 1-cosx=2sin²(x/2)，而 sin(x/2)~x/2，故 1-cosx~2·(x/2)²=x²/2。',
        trap: '把 1-cos x 当作一阶无穷小，误认为与 x 等价，忽略了它是二阶无穷小。',
        explain: [
          '正确。利用 1-cosx=2sin²(x/2)，可得其等价于 x²/2。',
          '错误。1-cosx 是二阶无穷小，与 x 的比值趋于 0。',
          '错误。与 x² 的比值趋于 1/2，不是等价而是同阶。',
          '错误。与 2x 的比值趋于 0，阶数不匹配。'
        ]
      },

      /* ---------- 第二章 导数与微分（5 题） ---------- */
      {
        id: 'md-q6',
        nodeId: 'derivative-definition-review',
        tag: '导数定义',
        category: '导数与微分',
        level: 1,
        text: '函数 f(x)=x² 在 x=3 处的导数为：',
        options: ['3', '6', '9', '12'],
        answer: 1,
        why: "f'(x)=2x，代入 x=3 得 6；也可用定义式 lim(Δx→0)[(3+Δx)²-9]/Δx=6 验算。",
        trap: '把函数值 9 当作导数值，混淆了原函数值与导函数在该点的取值。',
        explain: [
          '错误。3 是自变量取值，不是该点导数值。',
          "正确。f'(x)=2x，故 f'(3)=6。",
          '错误。9 是 f(3) 的函数值，不是导数值。',
          '错误。求导结果为 2x，代入 3 得 6，不是 12。'
        ]
      },
      {
        id: 'md-q7',
        nodeId: 'derivative-geometric-physical',
        tag: '导数的几何与物理意义',
        category: '导数与微分',
        level: 1,
        text: '函数在某点可导，则其图像在该点处：',
        options: ['一定存在水平切线', '一定是直线段', '一定存在切线，且切线斜率等于导数值', '一定存在尖点'],
        answer: 2,
        why: "导数的几何意义是曲线在该点切线的斜率；可导意味着差商极限存在，因此切线存在且斜率等于 f'(x₀)。",
        trap: '把导数为零与可导混为一谈，误以为可导点一定存在水平切线。',
        explain: [
          '错误。只有导数为零时切线才水平，并非所有可导点。',
          '错误。可导只要求局部光滑，曲线不必是直线段。',
          '正确。导数值就是该点切线的斜率，可导即切线存在。',
          '错误。尖点处左右导数不相等，恰恰不可导。'
        ]
      },
      {
        id: 'md-q8',
        nodeId: 'differentiability-continuity-review',
        tag: '可导与连续的关系',
        category: '导数与微分',
        level: 1,
        text: '关于函数在一点可导与连续的关系，正确的是：',
        options: ['连续必可导，可导不一定连续', '两者没有关系', '可导必连续，连续必可导', '可导必连续，连续不一定可导'],
        answer: 3,
        why: '由导数定义可推出函数在该点连续，即可导必连续；但 f(x)=|x| 在 0 点连续，左右导数分别为 -1 与 1，故连续不一定可导。',
        trap: '把连续当成可导的充分条件，忽略绝对值函数在尖点处连续却不可导。',
        explain: [
          '错误。方向说反了，连续不能推出可导。',
          '错误。可导与连续存在明确的蕴涵关系。',
          '错误。后半句错，连续不一定可导。',
          '正确。可导蕴涵连续，而绝对值函数在 0 点连续但不可导。'
        ]
      },
      {
        id: 'md-q9',
        nodeId: 'chain-rule-review',
        tag: '复合函数链式法则',
        category: '导数与微分',
        level: 2,
        text: '设 y=sin(x²)，则 dy/dx 等于：',
        options: ['2x cos(x²)', 'cos(x²)', '2x sin(x²)', '-cos(x²)'],
        answer: 0,
        why: "外层是 sin u，内层 u=x²；由链式法则 y'=cosu·u'=cos(x²)·2x，即 2x cos(x²)。",
        trap: '只对外层求导得 cos(x²)，漏乘内层导数 2x，导致结果少一个因子。',
        explain: [
          '正确。链式法则给出 cos(x²)·2x，即 2x cos(x²)。',
          '错误。漏乘内层导数 2x，只完成了外层求导。',
          '错误。外层是正弦，求导后应为余弦，不是正弦。',
          '错误。sin 的导数是 cos，不应多出负号。'
        ]
      },
      {
        id: 'md-q10',
        nodeId: 'differential-linear-approximation',
        tag: '微分与线性近似',
        category: '导数与微分',
        level: 2,
        text: '函数 y=x² 在 x=1 处、增量 Δx=0.1 时，微分 dy 等于：',
        options: ['0.1', '0.2', '0.21', '1'],
        answer: 1,
        why: "微分为 dy=f'(x)dx，f'(x)=2x，在 x=1 处 dy=2×0.1=0.2；实际增量 Δy=1.21-1=0.21，微分是线性主部。",
        trap: '把实际增量 0.21 当作微分，混淆了 dy 与 Δy 的区别，忽略了微分只是线性主部。',
        explain: [
          '错误。0.1 只是 Δx，没有乘上导数 2。',
          "正确。dy=f'(1)dx=2×0.1=0.2。",
          '错误。0.21 是实际增量 Δy，不是微分 dy。',
          '错误。1 是 f(1)，与微分无关。'
        ]
      },

      /* ---------- 第三章 中值定理与应用（4 题） ---------- */
      {
        id: 'md-q11',
        nodeId: 'rolle-theorem-basic',
        tag: '罗尔定理',
        category: '中值定理与应用',
        level: 2,
        text: '罗尔定理的三个条件不包括下列哪一项？',
        options: ['在闭区间 [a,b] 上连续', '在开区间 (a,b) 内可导', 'f(a)=0', 'f(a)=f(b)'],
        answer: 2,
        why: "罗尔定理要求闭区间连续、开区间可导、两端函数值相等，结论是存在 ξ 使 f'(ξ)=0；并不要求端点值为零。",
        trap: "把结论 f'(ξ)=0 与条件 f(a)=0 混淆，误给罗尔定理增加端点为零的要求。",
        explain: [
          '错误。这是罗尔定理的必要条件之一，属于三个条件。',
          '错误。开区间可导是必要条件，属于三个条件。',
          '正确。端点值只需相等，不必为零，因此它不是条件。',
          '错误。两端函数值相等是罗尔定理的关键条件。'
        ]
      },
      {
        id: 'md-q12',
        nodeId: 'lagrange-mean-value-basic',
        tag: '拉格朗日中值定理',
        category: '中值定理与应用',
        level: 2,
        text: '设 f 在 [1,3] 上连续、(1,3) 内可导，则拉格朗日中值定理保证存在 ξ∈(1,3) 使：',
        options: ["f'(ξ)=0", "f(3)-f(1)=f'(ξ)", "f'(ξ)=f(1)", "f(3)-f(1)=2f'(ξ)"],
        answer: 3,
        why: "拉格朗日公式为 f(b)-f(a)=f'(ξ)(b-a)；这里 a=1、b=3，b-a=2，故 f(3)-f(1)=2f'(ξ)。",
        trap: "忘记乘区间长度 b-a，把结论写成 f(3)-f(1)=f'(ξ)。",
        explain: [
          "错误。f'(ξ)=0 是罗尔定理在 f(a)=f(b) 时的结论。",
          '错误。漏乘区间长度 2，仅在 b-a=1 时才成立。',
          '错误。中值定理联系的是区间增量与导数，不是端点函数值。',
          "正确。区间长度为 2，公式为 f(3)-f(1)=2f'(ξ)。"
        ]
      },
      {
        id: 'md-q13',
        nodeId: 'cauchy-mean-value',
        tag: '柯西中值定理',
        category: '中值定理与应用',
        level: 3,
        text: '柯西中值定理中，除 f、g 在闭区间连续、开区间可导外，还需附加的条件是：',
        options: ["g'(x) 在开区间内处处不为零", "g'(x) 在开区间内处处为零", 'f(a)=g(b)', 'f 与 g 均为奇函数'],
        answer: 0,
        why: "柯西中值定理要求 g'(x)≠0，以保证分母 g(b)-g(a) 与 g'(ξ) 不为零，结论为 [f(b)-f(a)]/[g(b)-g(a)]=f'(ξ)/g'(ξ)。",
        trap: "把分母条件记反，误以为 g' 可以为零，导致柯西中值定理分母失效。",
        explain: [
          "正确。g'(x)≠0 保证 g(b)-g(a) 与 g'(ξ) 均不为零。",
          "错误。若 g' 处处为零，分母无法作为除法使用，定理失效。",
          '错误。定理不要求 f(a)=g(b)，两函数可以独立取值。',
          '错误。奇偶性与柯西中值定理的条件无关。'
        ]
      },
      {
        id: 'md-q14',
        nodeId: 'monotonicity',
        tag: '函数的单调性',
        category: '中值定理与应用',
        level: 2,
        text: '若在区间 I 上恒有 f\'(x)>0，则 f 在 I 上：',
        options: ['严格单调递减', '严格单调递增', '为常数函数', '一定取得最大值'],
        answer: 1,
        why: "导数符号决定单调性：f'(x)>0 时，对区间内任意 x₁<x₂，由拉格朗日中值定理得 f(x₂)-f(x₁)=f'(ξ)(x₂-x₁)>0，故严格递增。",
        trap: "把 f'(x)>0 与 f(x)>0 混淆，误以为函数值恒为正，两者含义完全不同。",
        explain: [
          "错误。f'(x)>0 对应递增，递减需要 f'(x)<0。",
          '正确。f\' 恒正说明函数值随自变量增大而严格增大。',
          '错误。常数函数的导数为零，而不是恒正。',
          '错误。开区间上的严格递增函数不一定取得最大值。'
        ]
      },

      /* ---------- 第四章 不定积分（3 题） ---------- */
      {
        id: 'md-q15',
        nodeId: 'antiderivative-indefinite',
        tag: '原函数与不定积分',
        category: '不定积分',
        level: 1,
        text: '下列哪个是 f(x)=2x 的一个原函数？',
        options: ['2', 'x', 'x²', 'x²+2x'],
        answer: 2,
        why: "原函数 F 需满足 F'(x)=f(x)。(x²)'=2x，故 x² 是 2x 的一个原函数；所有原函数形如 x²+C。",
        trap: '把 f(x)=2x 本身或它的常数倍当作原函数，忘记用求导来验证。',
        explain: [
          '错误。常数 2 的导数为 0，不等于 2x。',
          "错误。(x)'=1，不等于 2x。",
          "正确。(x²)'=2x，满足原函数定义。",
          "错误。(x²+2x)'=2x+2，多出了常数项 2。"
        ]
      },
      {
        id: 'md-q16',
        nodeId: 'substitution-integration',
        tag: '换元积分法',
        category: '不定积分',
        level: 2,
        text: '计算 ∫2x·cos(x²)dx，正确结果是：',
        options: ['2sin(x²)+C', 'cos(x²)+C', 'x²sin(x²)+C', 'sin(x²)+C'],
        answer: 3,
        why: '令 u=x²，则 du=2x dx，原积分化为 ∫cosu du=sinu+C，回代得 sin(x²)+C。',
        trap: '忘记换元后回代，或把 du 与 dx 的关系弄反，导致多乘一个 2。',
        explain: [
          '错误。多乘了 2，换元时 2xdx 已整体变成 du。',
          '错误。cos 的原函数是 sin，不是 cos。',
          '错误。该结果求导后无法还原被积函数。',
          '正确。令 u=x²，du=2xdx，积分得 sinu+C，回代为 sin(x²)+C。'
        ]
      },
      {
        id: 'md-q17',
        nodeId: 'integration-by-parts',
        tag: '分部积分法',
        category: '不定积分',
        level: 2,
        text: '使用分部积分法计算 ∫x·e^x dx，正确结果是：',
        options: ['x e^x - e^x + C', 'x e^x + e^x + C', 'x²e^x/2 + C', 'e^x + C'],
        answer: 0,
        why: '取 u=x、dv=e^x dx，则 du=dx、v=e^x，由 ∫u dv=uv-∫v du 得 x e^x-∫e^x dx=x e^x-e^x+C。',
        trap: '分部积分公式符号写错，把 uv-∫v du 中的减号写成加号，导致结果多出一项。',
        explain: [
          '正确。按 uv-∫vdu 计算得 x e^x-e^x+C。',
          '错误。第二项符号应为减，写成加号求导后不还原。',
          '错误。该结果相当于把 x 当作常数，未使用分部积分。',
          '错误。e^x 求导为 e^x，不能得到 x e^x。'
        ]
      },

      /* ---------- 第五章 定积分（3 题） ---------- */
      {
        id: 'md-q18',
        nodeId: 'definite-integral-definition',
        tag: '定积分定义',
        category: '定积分',
        level: 1,
        text: '定积分 ∫₀¹ 2x dx 的值等于：',
        options: ['0', '1', '2', '1/2'],
        answer: 1,
        why: '由牛顿-莱布尼茨公式，∫₀¹ 2x dx=x²|₀¹=1-0=1；也可由直线 y=2x 与 x 轴围成的三角形面积验算。',
        trap: '忘记代入上下限相减，直接把原函数在 0 处的值当作积分结果。',
        explain: [
          '错误。0 是下限处原函数值，不是积分值。',
          '正确。原函数为 x²，代入上下限得 1-0=1。',
          '错误。2 是被积函数在 x=1 处的值，不是积分值。',
          '错误。1/2 对应的是 ∫₀¹ x dx，被积函数不同。'
        ]
      },
      {
        id: 'md-q19',
        nodeId: 'definite-integral-properties',
        tag: '定积分性质',
        category: '定积分',
        level: 2,
        text: '若 f 在 [-a,a] 上连续且为奇函数，则 ∫₋ₐᵃ f(x)dx 等于：',
        options: ['2∫₀ᵃ f(x)dx', '∫₀ᵃ f(x)dx', '0', 'f(a)-f(-a)'],
        answer: 2,
        why: '奇函数图像关于原点对称，区间 [-a,a] 上正负面积相互抵消，故积分为 0；也可用换元 x=-t 证明两部分互为相反数。',
        trap: '把奇函数与偶函数的积分性质混淆，误用 2∫₀ᵃ 的结果，奇函数对称区间积分应为零。',
        explain: [
          '错误。这是偶函数在对称区间上的积分性质。',
          '错误。积分应为 0，不是半区间积分的 1 倍。',
          '正确。奇函数在对称区间上正负面积抵消，积分为 0。',
          '错误。f(a)-f(-a) 与定积分的面积含义无关。'
        ]
      },
      {
        id: 'md-q20',
        nodeId: 'fundamental-theorem-calculus',
        tag: '微积分基本定理',
        category: '定积分',
        level: 2,
        text: "设 F(x)=∫₀ˣ sin t dt，则 F'(x) 等于：",
        options: ['cos x', '-cos x', '1-cos x', 'sin x'],
        answer: 3,
        why: "微积分基本定理指出，变上限积分 F(x)=∫ₐˣ f(t)dt 的导数为 f(x)；这里 f(t)=sin t，故 F'(x)=sin x。",
        trap: "先算出 F(x)=1-cos x 再求导也可得 sin x，但误把 F(x) 本身当作导数。",
        explain: [
          '错误。cos x 是 sin x 的原函数之一，不是其积分函数的导数。',
          '错误。多出负号，sin 的原函数是 -cos，但求导方向相反。',
          '错误。1-cos x 是 F(x) 本身，不是 F\'(x)。',
          "正确。由变上限积分求导公式，F'(x)=sin x。"
        ]
      },

      /* ---------- 扩容：第一章 函数与极限（续 16 题） ---------- */
      {
        id: 'md-q21',
        nodeId: 'sequence-limit',
        tag: '数列极限',
        category: '函数与极限',
        level: 1,
        text: '求极限 lim(n→∞) (n+1)/(2n+3)。',
        options: ['1/2', '1', '2', '0'],
        answer: 0,
        why: '分子分母同时除以 n，得 (1+1/n)/(2+3/n)；n→∞ 时 1/n→0、3/n→0，故极限为 (1+0)/(2+0)=1/2。',
        trap: '忘记同除最高次项，误把分子分母系数比之外的常数项也算进去。',
        explain: [
          '正确。同除 n 得 (1+1/n)/(2+3/n)，极限为 1/2。',
          '错误。分子分母最高次项系数比为 1/2，不是 1。',
          '错误。2 只是分母系数，比值应为 1/2。',
          '错误。分子分母同阶，极限为 1/2 而非 0。'
        ]
      },
      {
        id: 'md-q22',
        nodeId: 'function-limit',
        tag: '函数极限',
        category: '函数与极限',
        level: 1,
        text: '求极限 lim(x→1) (x²-1)/(x-1)。',
        options: ['0', '2', '1', '不存在'],
        answer: 1,
        why: '分子分解为 (x-1)(x+1)，x≠1 时约去 x-1 得 x+1，令 x→1 得 2；x=1 处无定义不影响极限。',
        trap: '直接代入 x=1 得 0/0 就误判不存在，忘记先因式分解约分。',
        explain: [
          '错误。0/0 是未定式，不能直接当作 0。',
          '正确。约分得 x+1，代入 x=1 得 2。',
          '错误。约分后为 x+1 而非 1。',
          '错误。去心邻域内极限存在，为 2。'
        ]
      },
      {
        id: 'md-q23',
        nodeId: 'limit-properties',
        tag: '极限性质与运算法则',
        category: '函数与极限',
        level: 2,
        text: '求极限 lim(x→0) x·sin(1/x)。',
        options: ['1', '不存在', '0', 'sin1'],
        answer: 2,
        why: 'x→0 时 x 是无穷小，sin(1/x) 在 [-1,1] 内有界；无穷小乘有界量仍为无穷小，故极限为 0。',
        trap: '把 sin(1/x) 在 0 附近无极限误当作乘积无极限，忽略有界量乘无穷小。',
        explain: [
          '错误。sin(1/x) 振荡无极限，不能拆开求乘积。',
          '错误。乘积是有界量乘无穷小，极限存在为 0。',
          '正确。无穷小乘有界量仍为无穷小，极限为 0。',
          '错误。sin(1/x) 无极限，不能写成 sin1。'
        ]
      },
      {
        id: 'md-q24',
        nodeId: 'two-important-limits',
        tag: '两个重要极限',
        category: '函数与极限',
        level: 1,
        text: '第二重要极限 lim(x→∞)(1+1/x)^x 的值是：',
        options: ['1', '0', '∞', 'e'],
        answer: 3,
        why: '这是第二重要极限的标准形式，底数趋于 1、指数趋于无穷，极限定义为自然常数 e。',
        trap: '误以为底数趋于 1 时 1 的任意次幂仍为 1，忽略 1^∞ 是未定式。',
        explain: [
          '错误。1^∞ 是未定式，结果不是 1。',
          '错误。底数大于 1，极限为正不是 0。',
          '错误。极限存在且有限，不是无穷大。',
          '正确。这正是自然常数 e 的定义式。'
        ]
      },
      {
        id: 'md-q25',
        nodeId: 'infinitesimal',
        tag: '无穷小与无穷大',
        category: '函数与极限',
        level: 1,
        text: '当 x→0 时，下列哪个量是无穷小？',
        options: ['x²', '1/x', 'x+1', 'e^x'],
        answer: 0,
        why: 'x²→0，故是无穷小；1/x→∞、x+1→1、e^x→1，均不是无穷小。',
        trap: '把 1/x 的发散或把趋于 1 的量误当作无穷小。',
        explain: [
          '正确。x→0 时 x²→0，是无穷小。',
          '错误。1/x 的绝对值无限增大，是无穷大。',
          '错误。x+1 的极限为 1，不是 0。',
          '错误。e^x 的极限为 1，不是无穷小。'
        ]
      },
      {
        id: 'md-q26',
        nodeId: 'equivalent-infinitesimal',
        tag: '等价无穷小替换',
        category: '函数与极限',
        level: 2,
        text: '当 x→0 时，tan x 与下列哪个无穷小等价？',
        options: ['x²', 'x', '1-cos x', 'x³'],
        answer: 1,
        why: 'tan x=sin x/cos x，sin x~x 且 cos x→1，故 tan x~x。',
        trap: '把 tan x 的阶误判为二阶或三阶，忘记它与 sin x 同为 x 的一阶等价无穷小。',
        explain: [
          '错误。tan x 是一阶无穷小，与 x² 比值趋于无穷。',
          '正确。tan x=sinx/cosx，sinx~x、cosx→1，故 tanx~x。',
          '错误。1-cosx 是二阶无穷小，与 tanx 不同阶。',
          '错误。x³ 是三阶无穷小，阶数高于 tanx。'
        ]
      },
      {
        id: 'md-q27',
        nodeId: 'lhopital-rule',
        tag: '洛必达法则',
        category: '函数与极限',
        level: 3,
        text: '求极限 lim(x→0) (x - sin x)/x³。',
        options: ['0', '1', '1/6', '∞'],
        answer: 2,
        why: '0/0 型，连续三次洛必达：(1-cosx)/(3x²)→sinx/(6x)→cosx/6→1/6；也可用 sinx=x-x³/6+o(x³) 直接得 1/6。',
        trap: '用等价替换 sinx~x 会得 0/0 仍无法确定，误把结果算成 0，忽略了 x³/6 阶。',
        explain: [
          '错误。简单替换 sinx~x 会误得 0，但差是 x³/6 阶。',
          '错误。1 是保留到一阶的误判，未含高阶项。',
          '正确。三次洛必达或泰勒展开得极限为 1/6。',
          '错误。极限有限，为 1/6，不是无穷大。'
        ]
      },
      {
        id: 'md-q28',
        nodeId: 'continuity',
        tag: '函数连续性',
        category: '函数与极限',
        level: 1,
        text: '函数 f(x) 在点 x₀ 处连续的定义是：',
        options: ['f(x₀) 存在', 'f 在 x₀ 可导', 'f 在 x₀ 有界', 'lim(x→x₀) f(x)=f(x₀)'],
        answer: 3,
        why: '连续要求 f(x₀) 有定义、lim f(x) 存在且二者相等，即 lim(x→x₀) f(x)=f(x₀)。',
        trap: '把“函数值存在”当作连续，忽略极限存在且等于函数值这两个条件。',
        explain: [
          '错误。函数值存在只是必要条件之一，还不够连续。',
          '错误。可导比连续更强，连续不必可导。',
          '错误。有界与连续无关。',
          '正确。极限存在且等于函数值，这是连续的定义。'
        ]
      },
      {
        id: 'md-q29',
        nodeId: 'discontinuity',
        tag: '间断点分类',
        category: '函数与极限',
        level: 1,
        text: '函数 f(x)=1/x 在 x=0 处的间断点类型是：',
        options: ['无穷间断点（第二类）', '可去间断点', '跳跃间断点', '连续点'],
        answer: 0,
        why: '当 x→0 时 1/x 的绝对值无限增大，左右极限均趋于无穷，属于第二类无穷间断点。',
        trap: '把 1/x 在 0 处“无定义”误当作可去间断点，忽略其极限趋于无穷而非有限值。',
        explain: [
          '正确。1/x 在 0 处趋于无穷，是第二类无穷间断点。',
          '错误。可去间断点要求极限存在且有限。',
          '错误。跳跃间断点要求左右极限有限但不相等。',
          '错误。f(0) 无定义且极限为无穷，不是连续点。'
        ]
      },
      {
        id: 'md-q30',
        nodeId: 'infinitesimal-infinity',
        tag: '无穷小与无穷大',
        category: '函数与极限',
        level: 1,
        text: '求极限 lim(x→∞) 1/x。',
        options: ['1', '0', '∞', '不存在'],
        answer: 1,
        why: 'x 的绝对值无限增大时 1/x 无限接近 0，由定义得极限为 0。',
        trap: '把“分母趋于无穷”误写成结果也趋于无穷，忽略倒数关系应为 0。',
        explain: [
          '错误。x→∞ 时 1/x 趋于 0，不是 1。',
          '正确。x 无限增大时其倒数无限接近 0。',
          '错误。1/x 的绝对值无限减小，不是无穷大。',
          '错误。极限存在且为 0。'
        ]
      },
      {
        id: 'md-q31',
        nodeId: 'limit-operations',
        tag: '极限运算法则',
        category: '函数与极限',
        level: 1,
        text: '若 lim f(x)=2、lim g(x)=3，则 lim [f(x)+g(x)] 等于：',
        options: ['6', '1', '5', '不能确定'],
        answer: 2,
        why: '和的极限等于极限的和，前提是各项极限都存在；这里两项极限均存在，故极限为 2+3=5。',
        trap: '把和的极限误写成乘积，或怀疑运算法则适用性而选“不能确定”。',
        explain: [
          '错误。6 是乘积 2×3，不是和。',
          '错误。1 是差 3-2，与求和无关。',
          '正确。和极限=极限和，2+3=5。',
          '错误。两极限均存在，可直接相加。'
        ]
      },
      {
        id: 'md-q32',
        nodeId: 'continuity-basic',
        tag: '连续性',
        category: '函数与极限',
        level: 1,
        text: '若函数 f(x) 在 x₀ 处连续，则必有：',
        options: ['f 在 x₀ 可导', 'f 在 x₀ 单调', 'f 在 x₀ 取得极值', 'lim(x→x₀) f(x)=f(x₀)'],
        answer: 3,
        why: '连续的定义就是极限等于函数值；可导、单调、取极值都不是连续的必然结论。',
        trap: '把连续与可导、单调等更强或无关的性质混淆。',
        explain: [
          '错误。连续不一定可导，如 |x| 在 0 处。',
          '错误。连续与单调无关。',
          '错误。连续点不一定是极值点。',
          '正确。连续即极限等于函数值。'
        ]
      },
      {
        id: 'md-q33',
        nodeId: 'discontinuity-basic',
        tag: '间断点分类',
        category: '函数与极限',
        level: 2,
        text: '函数 f(x)=(x²-1)/(x-1) 在 x=1 处的间断点类型是：',
        options: ['可去间断点', '跳跃间断点', '无穷间断点', '第二类间断点'],
        answer: 0,
        why: 'x≠1 时 f(x)=x+1，故 lim(x→1) f(x)=2 存在且有限，但 f(1) 无定义，属于可去间断点。',
        trap: '看到 0/0 就误判为无穷间断点，忽略约分后极限存在且有限。',
        explain: [
          '正确。约分后极限为 2 有限，是可去间断点。',
          '错误。跳跃间断点要求左右极限有限但不相等。',
          '错误。该点极限有限，不是无穷间断点。',
          '错误。可去间断点属第一类，不是第二类。'
        ]
      },
      {
        id: 'md-q34',
        nodeId: 'closed-interval-props',
        tag: '闭区间连续函数性质',
        category: '函数与极限',
        level: 3,
        text: '闭区间 [a,b] 上的连续函数一定：',
        options: ['在 (a,b) 内可导', '取得最大值与最小值', '严格单调', '在端点处可导'],
        answer: 1,
        why: '由最值定理，闭区间上的连续函数必在该区间上取得最大值与最小值；可导、单调均非必然。',
        trap: '把“连续”误推广为“可导”或“单调”，忽略最值定理只需连续这一前提。',
        explain: [
          '错误。闭区间连续不一定可导，如 |x|。',
          '正确。闭区间连续函数必取到最大值和最小值。',
          '错误。连续函数可非单调，如正弦函数。',
          '错误。端点处的可导性没有保证。'
        ]
      },
      {
        id: 'md-q35',
        nodeId: 'two-key-limits',
        tag: '两个重要极限',
        category: '函数与极限',
        level: 1,
        text: '第一重要极限 lim(x→0) (sin x)/x 的值是：',
        options: ['0', '不存在', '1', '∞'],
        answer: 2,
        why: '这是第一重要极限的标准结论：sin x 与 x 在 x→0 时等价，比值趋于 1。',
        trap: '把 sinx→0 与 x→0 误认为 0/0 无意义，忽略两个重要极限的结论。',
        explain: [
          '错误。0/0 是未定式，极限存在。',
          '错误。极限存在，是确定值 1。',
          '正确。sin x~x，故比值极限为 1。',
          '错误。比值有界且趋于 1，不是无穷。'
        ]
      },
      {
        id: 'md-q36',
        nodeId: 'lhopital-rule',
        tag: '洛必达法则',
        category: '函数与极限',
        level: 1,
        text: '用洛必达法则求 lim(x→0) (e^x - 1)/x。',
        options: ['0', 'e', '不存在', '1'],
        answer: 3,
        why: '0/0 型未定式，对分子分母分别求导得 lim(e^x)/1，代入 x=0 得 e⁰=1。',
        trap: '忘记洛必达是分子分母分别求导，或把 e^x 在 0 处的值 1 与导数混淆。',
        explain: [
          '错误。0/0 型未定式，不能直接得 0。',
          '错误。e 是 e^x 的导数在 x=1 处的值，不是这里。',
          '错误。洛必达后极限存在，为 1。',
          '正确。求导得 e^x/1，代入 0 得 1。'
        ]
      },

      /* ---------- 扩容：第二章 导数与微分（续 15 题） ---------- */
      {
        id: 'md-q37',
        nodeId: 'derivative-definition',
        tag: '导数定义',
        category: '导数与微分',
        level: 1,
        text: '按定义，函数 f 在 x₀ 处的导数 f\'(x₀) 等于：',
        options: ['lim(Δx→0)[f(x₀+Δx)-f(x₀)]/Δx', 'f(x₀)', 'lim(Δx→0)[f(x₀+Δx)+f(x₀)]/Δx', '[f(x₀+Δx)-f(x₀)]/x₀'],
        answer: 0,
        why: '导数是函数增量与自变量增量之比的极限，即 lim(Δx→0)[f(x₀+Δx)-f(x₀)]/Δx。',
        trap: '把增量比的分子写成加号，或忘记取 Δx→0 的极限。',
        explain: [
          '正确。导数是差商 Δy/Δx 在 Δx→0 时的极限。',
          '错误。f(x₀) 是函数值，不是导数。',
          '错误。分子应为差，不是和。',
          '错误。分母应为 Δx 而非 x₀。'
        ]
      },
      {
        id: 'md-q38',
        nodeId: 'differentiability',
        tag: '可导与连续的关系',
        category: '导数与微分',
        level: 1,
        text: '下列函数在 x=0 处连续但不可导的是：',
        options: ['f(x)=x²', 'f(x)=|x|', 'f(x)=sin x', 'f(x)=e^x'],
        answer: 1,
        why: '|x| 在 0 处左右导数分别为 -1 和 1，不相等故不可导，但极限等于函数值故连续。',
        trap: '误以为 |x| 在 0 处可导，忽略尖点处左右导数不相等。',
        explain: [
          '错误。x² 在 0 处可导且导数为 0。',
          '正确。|x| 在 0 处连续但左右导数不等，不可导。',
          '错误。sin x 处处可导。',
          '错误。e^x 处处可导。'
        ]
      },
      {
        id: 'md-q39',
        nodeId: 'derivative-rules',
        tag: '求导法则',
        category: '导数与微分',
        level: 1,
        text: '设 f(x)=3x²+2x+1，则 f\'(x) 等于：',
        options: ['3x+2', '6x', '6x+2', '6x+2x'],
        answer: 2,
        why: '逐项求导：(3x²)\'=6x、(2x)\'=2、常数 1 的导数为 0，故 f\'(x)=6x+2。',
        trap: '忘记常数项导数为零，或把 2x 的导数误算成 2x。',
        explain: [
          '错误。3x² 的导数是 6x，不是 3x。',
          '错误。漏掉了 2x 求导得到的常数 2。',
          '正确。逐项求导得 6x+2。',
          '错误。2x 的导数是 2，不是 2x。'
        ]
      },
      {
        id: 'md-q40',
        nodeId: 'chain-rule',
        tag: '复合函数求导',
        category: '导数与微分',
        level: 2,
        text: '设 y=e^(2x)，则 dy/dx 等于：',
        options: ['e^(2x)', 'e^x', '2x·e^(2x-1)', '2e^(2x)'],
        answer: 3,
        why: '外层 e^u 的导数为 e^u，内层 u=2x 的导数为 2，由链式法则得 2e^(2x)。',
        trap: '只求外层忘记乘内层导数 2，得到 e^(2x)。',
        explain: [
          '错误。漏乘内层导数 2。',
          '错误。指数函数的指数不变，不能写成 e^x。',
          '错误。指数函数求导不是幂函数法则。',
          '正确。链式法则：e^u·u\'=e^(2x)·2。'
        ]
      },
      {
        id: 'md-q41',
        nodeId: 'implicit-differentiation',
        tag: '隐函数与参数方程求导',
        category: '导数与微分',
        level: 2,
        text: '设 x²+y²=1，则 dy/dx 等于：',
        options: ['-x/y', '-y/x', 'x/y', 'y/x'],
        answer: 0,
        why: '两边对 x 求导：2x+2y·y\'=0，解得 y\'=-x/y。',
        trap: '隐函数求导时忘记 y 是 x 的函数，需对 y 项使用链式法则乘 y\'。',
        explain: [
          '正确。对 x 求导得 2x+2yy\'=0，故 y\'=-x/y。',
          '错误。-y/x 是把 x、y 位置弄反了。',
          '错误。x/y 少一个负号。',
          '错误。y/x 符号与位置均错。'
        ]
      },
      {
        id: 'md-q42',
        nodeId: 'higher-order-derivative',
        tag: '高阶导数',
        category: '导数与微分',
        level: 1,
        text: '设 f(x)=x³，则二阶导数 f\'\'(x) 等于：',
        options: ['3x²', '6x', '6', 'x³'],
        answer: 1,
        why: '一阶导 f\'(x)=3x²，再求导得 f\'\'(x)=6x。',
        trap: '把一阶导 3x² 当作二阶导，或对 3x² 求导时算错指数。',
        explain: [
          '错误。3x² 是一阶导数，不是二阶导数。',
          '正确。f\'(x)=3x²，f\'\'(x)=6x。',
          '错误。6 是 x³ 的三阶导数。',
          '错误。x³ 是原函数本身。'
        ]
      },
      {
        id: 'md-q43',
        nodeId: 'differential',
        tag: '微分与线性近似',
        category: '导数与微分',
        level: 2,
        text: '设 y=x³，当 x=1、Δx=0.1 时，微分 dy 等于：',
        options: ['0.1', '0.331', '0.3', '1'],
        answer: 2,
        why: 'dy=f\'(x)Δx=3x²·Δx，在 x=1 处 dy=3×0.1=0.3；实际增量 Δy=1.331-1=0.331。',
        trap: '把实际增量 0.331 当作微分，混淆 dy 与 Δy，微分只是线性主部。',
        explain: [
          '错误。0.1 只是 Δx，未乘导数 3。',
          '错误。0.331 是实际增量 Δy，不是微分 dy。',
          '正确。dy=3x²·Δx=3×0.1=0.3。',
          '错误。1 是函数值，与微分无关。'
        ]
      },
      {
        id: 'md-q44',
        nodeId: 'differentiation-rules-review',
        tag: '求导法则',
        category: '导数与微分',
        level: 1,
        text: '设 f(x)=ln x，则 f\'(x) 等于：',
        options: ['x', 'e^x', 'ln x', '1/x'],
        answer: 3,
        why: '自然对数函数的导数为 1/x，这是基本求导公式。',
        trap: '把 ln x 的导数记成 x，或把指数函数与对数函数的导数混淆。',
        explain: [
          '错误。x 不是 lnx 的导数。',
          '错误。e^x 的导数是 e^x，与 lnx 无关。',
          '错误。lnx 是原函数，不是导数。',
          '正确。(ln x)\'=1/x。'
        ]
      },
      {
        id: 'md-q45',
        nodeId: 'implicit-differentiation-review',
        tag: '隐函数求导',
        category: '导数与微分',
        level: 2,
        text: '设 e^y = x + y，则 dy/dx 等于：',
        options: ['1/(e^y-1)', 'e^y-1', '1/(e^y+1)', '(e^y-1)/1'],
        answer: 0,
        why: '两边对 x 求导：e^y·y\'=1+y\'，移项得 y\'(e^y-1)=1，故 y\'=1/(e^y-1)。',
        trap: '移项时符号出错，把 e^y·y\' 与 y\' 合并方向弄反。',
        explain: [
          '正确。整理得 y\'=1/(e^y-1)。',
          '错误。这是分母的一部分，不是完整导数。',
          '错误。分母应为 e^y-1，不是 e^y+1。',
          '错误。缺少倒数，是 y\' 的倒数。'
        ]
      },
      {
        id: 'md-q46',
        nodeId: 'parametric-differentiation',
        tag: '参数方程求导',
        category: '导数与微分',
        level: 3,
        text: '设 x=t²、y=t³，则 dy/dx 等于：',
        options: ['2t/3', '(3/2)t', '3t/2', 't'],
        answer: 1,
        why: '参数方程求导公式 dy/dx=(dy/dt)/(dx/dt)=3t²/(2t)=(3/2)t。',
        trap: '把分子分母写反得 2t/(3t²)，或用错公式算成 2t/3。',
        explain: [
          '错误。分子分母写反，应为 3t²/(2t)。',
          '正确。dy/dx=(dy/dt)/(dx/dt)=(3/2)t。',
          '错误。3t/2 漏掉了 t 的因子，应为 (3/2)t。',
          '错误。t 是化简错误的结果。'
        ]
      },
      {
        id: 'md-q47',
        nodeId: 'higher-order-derivative-review',
        tag: '高阶导数',
        category: '导数与微分',
        level: 1,
        text: '设 f(x)=sin x，则二阶导数 f\'\'(x) 等于：',
        options: ['cos x', 'sin x', '-sin x', '-cos x'],
        answer: 2,
        why: 'f\'(x)=cos x，再求导得 f\'\'(x)=-sin x。',
        trap: '连续两次求导时第二次符号记错，误以为 cosx 的导数是 cosx。',
        explain: [
          '错误。cosx 是一阶导数，不是二阶导数。',
          '错误。sinx 是原函数本身。',
          '正确。f\'(x)=cosx，f\'\'(x)=-sinx。',
          '错误。-cosx 符号错，cosx 的导数是 -sinx。'
        ]
      },
      {
        id: 'md-q48',
        nodeId: 'error-estimation',
        tag: '误差估计',
        category: '导数与微分',
        level: 3,
        text: '用微分近似计算 √4.04，得到的结果最接近：',
        options: ['2.02', '2.00', '2.04', '2.01'],
        answer: 3,
        why: '取 f(x)=√x、x₀=4、Δx=0.04，f\'(x)=1/(2√x)，f\'(4)=1/4，故 √4.04≈2+(1/4)×0.04=2.01。',
        trap: '直接把 0.04 加在 2 上得 2.04，或误乘系数，未按 dy=f\'·Δx 计算。',
        explain: [
          '错误。2.02 是把 0.04 除以 2 后未乘导数 1/4 的结果。',
          '错误。2.00 忽略了增量项。',
          '错误。2.04 错误地全额加上 Δx。',
          '正确。√4.04≈2+0.04×1/4=2.01。'
        ]
      },
      {
        id: 'md-q49',
        nodeId: 'derivative-definition',
        tag: '导数定义',
        category: '导数与微分',
        level: 1,
        text: '设 f(x) 在 x₀ 处可导，则 lim(h→0) [f(x₀+h)-f(x₀)]/h 等于：',
        options: ['f\'(x₀)', 'f(x₀)', '0', '不存在'],
        answer: 0,
        why: '这正是导数定义式，差商 [f(x₀+h)-f(x₀)]/h 在 h→0 时的极限就是 f\'(x₀)。',
        trap: '把差商的极限与函数值 f(x₀) 混淆，或误以为极限为 0。',
        explain: [
          '正确。定义式 lim[h→0](f(x₀+h)-f(x₀))/h=f\'(x₀)。',
          '错误。f(x₀) 是函数值，与差商极限不同。',
          '错误。差商的极限不是 0，而是导数值。',
          '错误。可导前提保证该极限存在。'
        ]
      },
      {
        id: 'md-q50',
        nodeId: 'chain-rule',
        tag: '复合函数求导',
        category: '导数与微分',
        level: 2,
        text: '设 y=sin(3x)，则 dy/dx 等于：',
        options: ['cos(3x)', '3cos(3x)', 'cos x', '3cos x'],
        answer: 1,
        why: '外层 sin u 的导数为 cos u，内层 u=3x 的导数为 3，链式法则得 3cos(3x)。',
        trap: '只求外层忘记乘内层导数 3，得到 cos(3x)。',
        explain: [
          '错误。漏乘内层导数 3。',
          '正确。链式法则：cos(3x)·3=3cos(3x)。',
          '错误。内层是 3x 而非 x，不能写成 cos x。',
          '错误。cos x 是 sinx 的导数，未考虑 3x。'
        ]
      },
      {
        id: 'md-q51',
        nodeId: 'derivative-rules',
        tag: '求导法则',
        category: '导数与微分',
        level: 1,
        text: '设 f(x)=x·e^x，则 f\'(x) 等于：',
        options: ['e^x', 'xe^x', 'e^x(x+1)', 'e^x+1'],
        answer: 2,
        why: '用乘积法则：(x)\'·e^x+x·(e^x)\'=1·e^x+x·e^x=e^x(x+1)。',
        trap: '忘记乘积法则、只对一项求导，得到 e^x 或 xe^x。',
        explain: [
          '错误。漏掉了乘积法则的另一项。',
          '错误。xe^x 是原函数，未求导。',
          '正确。乘积法则得 e^x+xe^x=e^x(x+1)。',
          '错误。缺少 x·e^x 这一项。'
        ]
      },

      /* ---------- 扩容：第三章 中值定理与应用（续 12 题） ---------- */
      {
        id: 'md-q52',
        nodeId: 'rolle-theorem',
        tag: '罗尔定理',
        category: '中值定理与应用',
        level: 1,
        text: '设 f 在 [0,1] 连续、(0,1) 可导且 f(0)=f(1)，则由罗尔定理可知：',
        options: ['f(0)=0', 'f 是常数', 'f(1)=0', '存在 ξ∈(0,1) 使 f\'(ξ)=0'],
        answer: 3,
        why: '罗尔定理：闭区间连续、开区间可导、两端函数值相等，则开区间内至少有一点导数为零。',
        trap: '把条件 f(0)=f(1) 与结论 f\'(ξ)=0 混淆，误选 f(0)=0。',
        explain: [
          '错误。f(0)=0 不是罗尔定理的条件或结论。',
          '错误。f 不一定是常数，只保证存在驻点。',
          '错误。f(1)=0 与定理无关。',
          '正确。两端相等时必存在 ξ 使 f\'(ξ)=0。'
        ]
      },
      {
        id: 'md-q53',
        nodeId: 'lagrange-mean-value',
        tag: '拉格朗日中值定理',
        category: '中值定理与应用',
        level: 2,
        text: '设 f(x)=x² 在 [1,2] 上，由拉格朗日中值定理，存在 ξ∈(1,2) 使 f\'(ξ) 等于：',
        options: ['3', '2', '1', '4'],
        answer: 0,
        why: 'f\'(ξ)=[f(2)-f(1)]/(2-1)=(4-1)/1=3，故 f\'(ξ)=3。',
        trap: '把 f(2)-f(1)=3 与 f\'(ξ) 的表达式混淆，或除以区间长度时算错。',
        explain: [
          '正确。[f(2)-f(1)]/(2-1)=3。',
          '错误。2 是左端点函数值。',
          '错误。1 是区间长度，不是结论值。',
          '错误。4 是 f(2) 的值。'
        ]
      },
      {
        id: 'md-q54',
        nodeId: 'taylor-formula',
        tag: '泰勒公式',
        category: '中值定理与应用',
        level: 3,
        text: '函数 f(x)=e^x 在 x₀=0 处的二阶泰勒多项式是：',
        options: ['1+x', '1+x+x²/2', '1+x+x²', '1-x+x²/2'],
        answer: 1,
        why: 'e^x 的麦克劳林展开为 1+x+x²/2!+…，故二阶泰勒多项式为 1+x+x²/2。',
        trap: '忘记除以 2!，把 x² 的系数写成 1 而非 1/2。',
        explain: [
          '错误。这是一阶泰勒多项式，漏了二次项。',
          '正确。e^x≈1+x+x²/2!，二阶为 1+x+x²/2。',
          '错误。x² 项系数应为 1/2，不是 1。',
          '错误。符号错误，e^x 展开各项均为正。'
        ]
      },
      {
        id: 'md-q55',
        nodeId: 'derivative-application',
        tag: '导数与单调性极值',
        category: '中值定理与应用',
        level: 2,
        text: '函数 f(x)=x² 的单调递增区间是：',
        options: ['(-∞,0)', '(-∞,+∞)', '(0,+∞)', '不存在'],
        answer: 2,
        why: 'f\'(x)=2x，当 x>0 时 f\'(x)>0，故递增区间为 (0,+∞)。',
        trap: '忽略 x<0 时导数为负，误以为在整个实数上递增。',
        explain: [
          '错误。x<0 时 f\'<0，是递减区间。',
          '错误。函数在负半轴递减，非整体递增。',
          '正确。f\'(x)=2x>0 当 x>0，故 (0,+∞) 递增。',
          '错误。递增区间确实存在。'
        ]
      },
      {
        id: 'md-q56',
        nodeId: 'lhopital-application',
        tag: '洛必达法则',
        category: '中值定理与应用',
        level: 2,
        text: '求极限 lim(x→0) (1-cos x)/x²。',
        options: ['1', '0', '∞', '1/2'],
        answer: 3,
        why: '0/0 型，可用等价替换 1-cosx~x²/2 得 1/2；或两次洛必达得 cosx/2→1/2。',
        trap: '误以为 1-cosx~x 或把 x² 的系数算成 1，得到错误结果 1。',
        explain: [
          '错误。1 是忘记除以 2 的结果。',
          '错误。0 是误判未定式的结果。',
          '错误。极限有限，为 1/2，不是无穷。',
          '正确。1-cosx~x²/2，故极限为 1/2。'
        ]
      },
      {
        id: 'md-q57',
        nodeId: 'taylor-expansion',
        tag: '泰勒公式',
        category: '中值定理与应用',
        level: 3,
        text: '函数 f(x)=sin x 在 x₀=0 处的三阶泰勒多项式是：',
        options: ['x-x³/6', 'x+x³/6', '1-x²/2', 'x-x²/2'],
        answer: 0,
        why: 'sin x 的麦克劳林展开为 x-x³/3!+…=x-x³/6+…，三阶泰勒多项式为 x-x³/6。',
        trap: '忘记除以 3!=6，把 x³ 系数写成 1/2 或 1。',
        explain: [
          '正确。sinx=x-x³/3!+…，三阶为 x-x³/6。',
          '错误。符号错，sinx 展开的 x³ 项为负。',
          '错误。1-x²/2 是 cosx 的二阶展开。',
          '错误。x² 项在 sinx 展开中不出现。'
        ]
      },
      {
        id: 'md-q58',
        nodeId: 'extrema',
        tag: '函数的极值',
        category: '中值定理与应用',
        level: 2,
        text: '函数 f(x)=x²-2x 的极小值点是：',
        options: ['x=0', 'x=1', 'x=2', 'x=-1'],
        answer: 1,
        why: 'f\'(x)=2x-2，令其为零得 x=1；f\'\'(x)=2>0，故 x=1 是极小值点。',
        trap: '把极值点 x=1 与极值 f(1)=-1 混淆，或求导后解方程出错。',
        explain: [
          '错误。x=0 处 f\'(0)=-2，不是驻点。',
          '正确。f\'(x)=2x-2=0 得 x=1，且 f\'\'(1)>0。',
          '错误。x=2 不是驻点。',
          '错误。x=-1 不是驻点。'
        ]
      },
      {
        id: 'md-q59',
        nodeId: 'concavity-inflection',
        tag: '凹凸性与拐点',
        category: '中值定理与应用',
        level: 3,
        text: '函数 f(x)=x³ 的拐点是：',
        options: ['(1,1)', '(0,1)', '(0,0)', '(-1,-1)'],
        answer: 2,
        why: 'f\'\'(x)=6x，x=0 时 f\'\' 变号（左负右正），且 f(0)=0，故拐点为 (0,0)。',
        trap: '把拐点写成横坐标 0 而漏掉纵坐标，或误以为 (1,1) 是拐点。',
        explain: [
          '错误。(1,1) 处 f\'\'=6>0，是凹区间内点。',
          '错误。拐点纵坐标应为 0，不是 1。',
          '正确。f\'\'(x)=6x 在 0 处变号，拐点为 (0,0)。',
          '错误。(-1,-1) 处 f\'\'=-6<0，非拐点。'
        ]
      },
      {
        id: 'md-q60',
        nodeId: 'asymptote',
        tag: '曲线的渐近线',
        category: '中值定理与应用',
        level: 1,
        text: '曲线 y=1/(x-1) 的垂直渐近线是：',
        options: ['y=0', 'y=1', 'x=0', 'x=1'],
        answer: 3,
        why: '当 x→1 时 1/(x-1) 趋于无穷，故 x=1 是垂直渐近线；x→∞ 时 y→0，y=0 是水平渐近线。',
        trap: '把水平渐近线 y=0 与垂直渐近线 x=1 混淆，或把分母零点 x=1 写成 y=1。',
        explain: [
          '错误。y=0 是水平渐近线，不是垂直。',
          '错误。y=1 不是渐近线。',
          '错误。x=0 不是分母零点。',
          '正确。x=1 使分母为零，是垂直渐近线。'
        ]
      },
      {
        id: 'md-q61',
        nodeId: 'curve-sketching',
        tag: '函数作图',
        category: '中值定理与应用',
        level: 3,
        text: '函数 f(x)=x³-3x 的极大值是：',
        options: ['2', '-2', '0', '3'],
        answer: 0,
        why: 'f\'(x)=3x²-3=3(x-1)(x+1)，驻点 x=±1；x=-1 处 f\'\'(-1)=-6<0 为极大，极大值 f(-1)=-1+3=2。',
        trap: '把极大值 2 与极小值 -2 混淆，或把驻点横坐标当作极值。',
        explain: [
          '正确。x=-1 处取得极大值 f(-1)=2。',
          '错误。-2 是极小值 f(1)。',
          '错误。0 不是极值。',
          '错误。3 是系数，不是极值。'
        ]
      },
      {
        id: 'md-q62',
        nodeId: 'extrema',
        tag: '函数的极值',
        category: '中值定理与应用',
        level: 1,
        text: '可导函数在点 x₀ 处取得极值的必要条件是：',
        options: ['f\'\'(x₀)>0', 'f\'(x₀)=0', 'f(x₀)=0', 'f\'(x₀)>0'],
        answer: 1,
        why: '费马引理：可导函数在极值点处导数为零，即 f\'(x₀)=0 是极值的必要条件。',
        trap: '把必要条件与充分条件混淆，误以为 f\'(x₀)=0 一定取极值。',
        explain: [
          '错误。f\'\'(x₀)>0 是极小值的充分条件之一。',
          '正确。极值点处若可导，导数必为零。',
          '错误。f(x₀)=0 与极值无关。',
          '错误。f\'(x₀)>0 对应递增，不取极值。'
        ]
      },
      {
        id: 'md-q63',
        nodeId: 'concavity-inflection',
        tag: '凹凸性与拐点',
        category: '中值定理与应用',
        level: 1,
        text: '若在区间 I 上恒有 f\'\'(x)>0，则曲线 y=f(x) 在 I 上是：',
        options: ['凸的（向下凹）', '直线', '凹的（向上凹）', '水平线'],
        answer: 2,
        why: '二阶导数大于零表示切线斜率递增，曲线向上凹（凹函数），即开口向上的形态。',
        trap: '把 f\'\'(x)>0 与凸性符号记反，误判为凸（向下凹）。',
        explain: [
          '错误。向下凹对应 f\'\'(x)<0。',
          '错误。直线二阶导数为零。',
          '正确。f\'\'(x)>0 对应曲线向上凹（凹）。',
          '错误。水平线二阶导数为零。'
        ]
      },

      /* ---------- 扩容：第四章 不定积分（续 4 题） ---------- */
      {
        id: 'md-q64',
        nodeId: 'rational-function-integration',
        tag: '有理函数积分',
        category: '不定积分',
        level: 3,
        text: '计算 ∫ 1/(x²-1) dx，正确结果是：',
        options: ['ln|x²-1|+C', 'arctan x + C', 'ln|(x-1)/(x+1)|+C', '(1/2)ln|(x-1)/(x+1)|+C'],
        answer: 3,
        why: '部分分式分解 1/(x²-1)=(1/2)[1/(x-1)-1/(x+1)]，积分得 (1/2)(ln|x-1|-ln|x+1|)+C=(1/2)ln|(x-1)/(x+1)|+C。',
        trap: '忘记部分分式的系数 1/2，或漏掉绝对值符号。',
        explain: [
          '错误。ln|x²-1| 求导为 2x/(x²-1)，不对。',
          '错误。arctanx 是 1/(1+x²) 的原函数。',
          '错误。漏掉了部分分式分解的系数 1/2。',
          '正确。部分分式分解后积分为 (1/2)ln|(x-1)/(x+1)|+C。'
        ]
      },
      {
        id: 'md-q65',
        nodeId: 'rational-function-integration',
        tag: '有理函数积分',
        category: '不定积分',
        level: 2,
        text: '计算 ∫ x/(x²+1) dx，正确结果是：',
        options: ['(1/2)ln(x²+1)+C', 'ln(x²+1)+C', 'arctan x + C', 'x²/2 + C'],
        answer: 0,
        why: '令 u=x²+1，则 du=2x dx，∫x/(x²+1)dx=(1/2)∫du/u=(1/2)ln(x²+1)+C。',
        trap: '忘记换元产生的系数 1/2，直接写成 ln(x²+1)+C。',
        explain: [
          '正确。换元 u=x²+1 得 (1/2)ln(x²+1)+C。',
          '错误。漏掉了换元的系数 1/2。',
          '错误。arctanx 是 1/(1+x²) 的原函数，这里分子有 x。',
          '错误。x²/2 求导为 x，不对。'
        ]
      },
      {
        id: 'md-q66',
        nodeId: 'substitution-integration',
        tag: '换元积分法',
        category: '不定积分',
        level: 1,
        text: '计算 ∫ e^(2x) dx，正确结果是：',
        options: ['e^(2x)+C', '(1/2)e^(2x)+C', '2e^(2x)+C', 'e^(2x)/(2x)+C'],
        answer: 1,
        why: '令 u=2x，则 du=2dx，∫e^(2x)dx=(1/2)∫e^u du=(1/2)e^(2x)+C。',
        trap: '忘记换元产生的系数 1/2，或把系数 2 写到分子上。',
        explain: [
          '错误。漏掉了换元的系数 1/2。',
          '正确。令 u=2x 得 (1/2)e^(2x)+C。',
          '错误。系数方向弄反，应为 1/2 而非 2。',
          '错误。被积函数不含 x 在分母，结果不是分式。'
        ]
      },
      {
        id: 'md-q67',
        nodeId: 'antiderivative-indefinite',
        tag: '原函数与不定积分',
        category: '不定积分',
        level: 1,
        text: '计算 ∫ cos x dx，正确结果是：',
        options: ['-cos x + C', 'cos x + C', 'sin x + C', '-sin x + C'],
        answer: 2,
        why: 'sin x 的导数是 cos x，故 cos x 的原函数是 sin x，即 ∫cos x dx=sin x+C。',
        trap: '把 sin 与 cos 的导数方向记反，误以为 cosx 的原函数带负号。',
        explain: [
          '错误。-cosx 是 sinx 的导数，不是原函数。',
          '错误。cosx 是原函数本身，未求积分。',
          '正确。(sin x)\'=cos x，故积分为 sin x+C。',
          '错误。-sinx 的导数是 -cosx，不对。'
        ]
      },

      /* ---------- 扩容：第五章 定积分（续 5 题） ---------- */
      {
        id: 'md-q68',
        nodeId: 'definite-substitution-parts',
        tag: '定积分换元与分部',
        category: '定积分',
        level: 2,
        text: '计算定积分 ∫₀¹ x·e^x dx 的值。',
        options: ['e', 'e-1', '0', '1'],
        answer: 3,
        why: '分部积分 ∫x e^x dx=(x-1)e^x，代入上下限得 [(x-1)e^x]₀¹=0-(-1)=1。',
        trap: '分部积分后漏代入下限，或上下限代入符号出错。',
        explain: [
          '错误。e 是未代上限减下限的结果。',
          '错误。e-1 是把原函数算成 e^x 的结果。',
          '错误。被积函数在 [0,1] 上为正，积分不为 0。',
          '正确。(x-1)e^x 从 0 到 1 得 0-(-1)=1。'
        ]
      },
      {
        id: 'md-q69',
        nodeId: 'improper-integral',
        tag: '反常积分',
        category: '定积分',
        level: 3,
        text: '计算反常积分 ∫₁^∞ 1/x² dx 的值。',
        options: ['1', '∞（发散）', '0', '1/2'],
        answer: 0,
        why: '∫1/x²dx=-1/x，代入上下限得 lim(x→∞)(-1/x)-(-1)=0+1=1，收敛于 1。',
        trap: '把 p=2>1 的 p 积分误判为发散，或把 -1/x 代入时符号算错。',
        explain: [
          '正确。[-1/x]₁^∞=0-(-1)=1。',
          '错误。p=2>1，该反常积分收敛而非发散。',
          '错误。被积函数恒正，积分不为 0。',
          '错误。结果应为 1，不是 1/2。'
        ]
      },
      {
        id: 'md-q70',
        nodeId: 'definite-integral-geometry',
        tag: '定积分的几何应用',
        category: '定积分',
        level: 1,
        text: '由曲线 y=x、直线 x=0、x=1 与 x 轴围成的图形面积是：',
        options: ['1', '1/2', '2', '1/4'],
        answer: 1,
        why: '面积 S=∫₀¹ x dx=x²/2|₀¹=1/2；也可由直角三角形面积 (1/2)×1×1=1/2 验算。',
        trap: '把积分结果 x²/2 忘记代入，或把三角形面积公式算成 1。',
        explain: [
          '错误。1 是 ∫₀¹ 1 dx 的结果，被积函数是 x。',
          '正确。∫₀¹ x dx=1/2，即三角形面积。',
          '错误。2 是底乘高未乘 1/2。',
          '错误。面积应为 1/2，不是 1/4。'
        ]
      },
      {
        id: 'md-q71',
        nodeId: 'improper-integral',
        tag: '反常积分',
        category: '定积分',
        level: 1,
        text: '计算反常积分 ∫₀¹ 1/√x dx 的值。',
        options: ['∞（发散）', '1', '2', '0'],
        answer: 2,
        why: '∫x^(-1/2)dx=2√x，代入上下限得 2√1-2√0=2，该反常积分收敛于 2。',
        trap: '把 p=1/2<1 的瑕积分误判为发散，或忘记乘以 2。',
        explain: [
          '错误。p=1/2<1，该瑕积分收敛。',
          '错误。结果应为 2，不是 1。',
          '正确。2√x 从 0 到 1 得 2。',
          '错误。被积函数恒正，积分不为 0。'
        ]
      },
      {
        id: 'md-q72',
        nodeId: 'definite-integral-geometry',
        tag: '定积分的几何应用',
        category: '定积分',
        level: 1,
        text: '由曲线 y=x²、直线 x=0、x=1 与 x 轴围成的图形面积是：',
        options: ['1', '1/2', '1/4', '1/3'],
        answer: 3,
        why: '面积 S=∫₀¹ x² dx=x³/3|₀¹=1/3。',
        trap: '把 x² 的原函数算成 x³（漏除以 3），或代入上下限时出错。',
        explain: [
          '错误。1 是被积函数为 1 时的面积。',
          '错误。1/2 是 ∫x dx 的结果。',
          '错误。1/4 代入出错，应为 1/3。',
          '正确。∫₀¹ x² dx=1/3。'
        ]
      }
    ]
  };

  // 深冻结：自测题库源数据在运行时不可被修改
  U.deepFreeze(DISCRETE_MATH_QUIZ);
  U.deepFreeze(MATH_LIMITS_DERIVATIVE_QUIZ);

  var QUIZ_REGISTRY = Object.freeze({
    'discrete-math-smoke-quiz': DISCRETE_MATH_QUIZ,
    'math-limits-derivative-quiz': MATH_LIMITS_DERIVATIVE_QUIZ
  });

  /**
   * 获取预置自测题库副本（每次返回全新深拷贝，杜绝调用方污染源数据）。
   * @param {string} id 题库标识
   */
  function getQuiz(id) {
    var key = String(id || '');
    if (!Object.prototype.hasOwnProperty.call(QUIZ_REGISTRY, key)) return null;
    return U.cloneDeep(QUIZ_REGISTRY[key]);
  }

  function listQuizzes() {
    return Object.keys(QUIZ_REGISTRY).map(function (key) {
      var quiz = QUIZ_REGISTRY[key];
      return {
        id: quiz.id,
        name: quiz.name,
        version: quiz.version,
        questionCount: quiz.questions.length
      };
    });
  }

  window.KS.Quiz = {
    get: getQuiz,
    list: listQuizzes
  };
})();
