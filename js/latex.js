/* =========================================================
   独立 LaTeX 公式模块（阶段三新增）
   - 职责单一：只负责 formula 字符串 → KaTeX 渲染，不参与任何依赖挖掘
   - formula 字段隔离（全局硬约束 10）：本模块只消费纯字符串，
     绝不把公式内容拼接进 HTML，渲染全程独立异常捕获，失败只提示不阻塞页面
   - 内置常用数学公式模板一键填充（极限 / 导数 / 定积分 / 拉格朗日中值定理 / 泰勒公式）
   - KaTeX 本地资源加载失败时自动降级为纯文本展示，主流程完全不受影响
   ========================================================= */
(function () {
  'use strict';

  var KS = window.KS;
  var CONFIG = KS.CONFIG;
  var LIMITS = CONFIG.LIMITS;
  var E = KS.Errors;

  /* 常用高数 LaTeX 模板（数据契约：只作为纯文本填充输入框，用户可自由改写） */
  var TEMPLATES = [
    { name: '极限', latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1' },
    { name: '导数定义', latex: "f'(x) = \\lim_{\\Delta x \\to 0} \\frac{f(x + \\Delta x) - f(x)}{\\Delta x}" },
    { name: '定积分', latex: '\\int_{a}^{b} f(x)\\,dx = F(b) - F(a)' },
    { name: '拉格朗日中值定理', latex: "f(b) - f(a) = f'(\\xi)(b - a), \\quad \\xi \\in (a, b)" },
    { name: '泰勒公式', latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(x_0)}{n!}(x - x_0)^n' }
  ];

  /**
   * 安全渲染公式到指定容器（独立异常捕获，绝不抛出）。
   * @param {HTMLElement} container 渲染目标容器
   * @param {string} formula LaTeX 字符串（只当纯字符串用，禁止任何 HTML 拼接）
   * @returns {{ok: boolean, error: string, degraded: boolean}}
   *          degraded=true 表示 KaTeX 不可用，已降级为纯文本
   */
  function renderFormula(container, formula) {
    var result = { ok: false, error: '', degraded: false };
    if (!container) return result;

    var text = typeof formula === 'string' ? formula.slice(0, LIMITS.MAX_FORMULA_LENGTH) : '';
    if (!text.trim()) {
      container.textContent = '（暂无公式，可在下方输入 LaTeX 或点击模板一键填充）';
      container.classList.add('latex-preview--empty');
      result.ok = true;
      return result;
    }
    container.classList.remove('latex-preview--empty');

    // KaTeX 未加载（本地 vendor 资源缺失）：降级为等宽纯文本，不阻塞页面
    if (!window.katex || typeof window.katex.render !== 'function') {
      container.textContent = text;
      result.ok = true;
      result.degraded = true;
      return result;
    }

    try {
      // throwOnError=false：非法语法由 KaTeX 自身标红展示，而不是抛异常
      window.katex.render(text, container, {
        throwOnError: false,
        displayMode: true,
        strict: 'ignore'
      });
      result.ok = true;
      return result;
    } catch (err) {
      // 渲染异常兜底：只提示，不清空输入、不阻塞页面
      E.report('latex-render', err);
      container.textContent = text;
      result.error = '公式渲染失败，已按纯文本展示，请检查 LaTeX 语法。';
      return result;
    }
  }

  /**
   * 构建模板一键填充按钮条。
   * @param {Function} onPick(name, latex) 用户点击模板后的回调（由调用方填充输入框）
   * @returns {HTMLElement|null} 按钮条容器
   */
  function buildTemplateBar(onPick) {
    if (typeof onPick !== 'function') return null;
    var bar = document.createElement('div');
    bar.className = 'template-bar';
    for (var i = 0; i < TEMPLATES.length; i++) {
      (function (tpl) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'template-btn';
        btn.textContent = tpl.name;
        btn.setAttribute('data-tip', '点击填充模板：' + tpl.name);
        btn.addEventListener('click', function () {
          try { onPick(tpl.name, tpl.latex); } catch (err) { E.report('template-pick', err); }
        });
        bar.appendChild(btn);
      })(TEMPLATES[i]);
    }
    return bar;
  }

  /* ------------------------- 对外接口 ------------------------- */

  window.KS.Latex = {
    renderFormula: renderFormula,
    buildTemplateBar: buildTemplateBar,
    getTemplates: function () { return TEMPLATES.slice(); }
  };
})();
