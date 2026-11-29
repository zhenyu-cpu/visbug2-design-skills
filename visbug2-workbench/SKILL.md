---
name: visbug2-workbench
description: 用于网页里直接改 UI、注入设计工具、可视化调整：把 VisBug2 注入原型网页，支持 UI 级调整与结构化修改记录回写。
metadata:
  author: VisBug2 Design Skills
  tags: [design, browser, visbug2, ui-editing]
---

# 可视化工作台

共享 reference：`../references/capabilities.md`、`../references/sidebar-behavior.md`、`../references/design-bridge.md`。

## Instructions

1. **本地化注入**：守卫 `customElements.get('vis-bug')` 后导入 bundle；在 `append` 前用原型链 setter 翻译 `toolbar_model`，保留 `icon`。完成条件：工具栏标签为当前 locale，`vis-bug` 已挂载。

2. **打开页面**：通过 HTTP 提供 `bundle.js`、`chunks/`、`tuts/`，用 relay 打开原型页。完成条件：控制台无模块错误，`document.querySelector('vis-bug')` 存在。

3. **注册入口**：左侧工具栏放「复制给 AI」「导出给 AI」两项，供人工使用；`registerPlugin()` 只注册命令，不在选中菜单重复动作。完成条件：两项在工具栏内，菜单无重复项。

4. **AI 程序化操作**：AI 优先调用 `window.__VISBUG_LAB__.shape(...)` 表达形状/布局意图；低层改动用 `apply(...)` 或 `applyBatch([...])`。用 `designTokens()` 提取令牌、`compare(reference)` 得到按严重度排序的差距，再决定写入。用 `result()` / `briefForAI()` 取得结构化记录与 Markdown；`undo()` / `redo()` 回滚事务，`anchorStatus()` / `rebindAnchors()` 检查并修复锚点。完成条件：每次调用返回带 `verified` 的记录与五重锚点，失联锚点显式标记 `anchor-lost`。

5. **回写**：按记录的 `anchor.source` / selector / 文本签名定位源码并应用；刷新页面后计算值与调整后状态一致。完成条件：`failedCount=0`、`unintendedDiffs=0`。

## 注意

- `HistoryManager.subscribe` 只在 undo/redo 触发，新增改动必须包 `push`。
- bundle 是 ES module + `chunks/`，`file://` 不可用。
- `vis-bug` 使用 closed shadow DOM，外部只通过公开方法与原型链钩子操作。
- 命令含空格时（如 `empty page`）保持原样传给 `execCommand`。
- 运行时资源全部位于 `assets/`：`bundle.js`、`chunks/`、`tuts/`，由适配器通过 `import.meta.url` 相对解析；离线时从本地静态服务器打开即可，不加载任何外部资源。

- 侧边栏布局、收起/展开状态与选择隔离以 `../references/sidebar-behavior.md` 为准。


## Prerequisites

- Node.js 20 或更高版本用于本地测试与 CI。
- 通过本地 HTTP 服务打开原型；`file://` 受 ES module CORS 限制。
- 浏览器需支持 Custom Elements、Shadow DOM、Popover API；缺少时按代码中的 fallback 处理。

## Examples

```js
const record = await window.__VISBUG_LAB__.apply({
  pid: 'hero-title', property: 'fontSize', value: '32px', capabilityId: 'font',
})
```

## Limitations

- `vis-bug` 使用 closed shadow DOM；面板只能通过适配器公开的 seam 操作。
- View Transitions 与 Anchor Positioning 属于渐进增强，必须保留 fallback。
- 上游运行时为 vendored 生产包；升级需重新生成并校验 `assets/BUILD.md`。

## Troubleshooting

| Error | Cause | Solution |
|---|---|---|
| 模块加载失败 | 用 `file://` 打开 | 通过本地 HTTP 服务打开 |
| 工具未注入 | bundle 路径错误 / 缓存旧版 | 禁用缓存重载，确认 `assets/bundle.js` |
| `verified=false` | 属性名或值与页面计算值不一致 | 用 `result()` 查看 `computedAfter`，改用 CSSOM 合法值 |
| 面板打不开 | VisBug 未挂载 | 检查 `document.querySelector('vis-bug')` |
