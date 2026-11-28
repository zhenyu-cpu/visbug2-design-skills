# 参考方案与取舍

实现决策先找现成参考，再结合本 skill 的离线、浏览器内注入约束调整。

| 决策 | 参考方案 | 采纳 | 不照搬 |
|---|---|---|---|
| 类型化 apply 输入 | [design-mode 自审 F01/F02/F07](https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md) | 先校验再写、CSSOM `setProperty`、整批原子提交 | 其完整扩展/MCP/云中继复杂度 |
| CSS 写入方式 | [CSSOM `setProperty`](https://developer.mozilla.org/en-US/docs/Web/API/CSSStyleDeclaration/setProperty)、[CSSOM 规范](https://drafts.csswg.org/cssom/) | 所有样式写入统一 kebab-case + `setProperty`，拒绝 `url()/expression()/` 等注入值 | 字符串拼接声明文本 |
| i18n | [Chrome i18n](https://developer.chrome.com/docs/extensions/reference/api/i18n) | 键表 + 默认 locale 回退 + 稀疏翻译语义；本 skill 用本地 `i18n.js` 适配页面注入场景 | `chrome.i18n` 目录结构（当前不是扩展面板） |
| CI | [VibeLens CI](https://raw.githubusercontent.com/shandar/VibeLens/main/.github/workflows/ci.yml) | Node 20/22 矩阵、`npm test`、`fail-fast:false` | pnpm/build/lint/typecheck 全套（当前无依赖与构建步骤） |
| 性能纪律 | [react-grab AGENTS.md](https://raw.githubusercontent.com/aidenybai/react-grab/main/AGENTS.md)、[perf workflow](https://raw.githubusercontent.com/aidenybai/react-grab/main/.github/workflows/test-perf.yml) | 后续关注热路径分配与配对性能回归 | React 专属源码映射 |
| 浮层与动画 | [View Transitions](https://developer.chrome.com/docs/web-platform/view-transitions)、[Anchor Positioning](https://developer.chrome.com/blog/anchor-positioning-api)、[WAAPI](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API) | 工具面板渐进增强、动画检查能力、`@supports` 与 rect 回退 | 把实验性 API 当成核心命中测试 |
