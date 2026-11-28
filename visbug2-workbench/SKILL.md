---
name: visbug2-workbench
description: 可视化工作台：把 VisBug2 注入原型网页，支持 UI 级调整与结构化修改记录回写。用于网页里直接改 UI、注入设计工具、可视化调整。
---

# 可视化工作台

共享 reference：`../references/capabilities.md`、`../references/sidebar-behavior.md`、`../references/design-bridge.md`。

## 步骤

1. **本地化注入**：守卫 `customElements.get('vis-bug')` 后导入 bundle；在 `append` 前用原型链 setter 翻译 `toolbar_model`，保留 `icon`。完成条件：工具栏标签为当前 locale，`vis-bug` 已挂载。

2. **打开页面**：通过 HTTP 提供 `bundle.js`、`chunks/`、`tuts/`，用 relay 打开原型页。完成条件：控制台无模块错误，`document.querySelector('vis-bug')` 存在。

3. **注册入口**：左侧工具栏放「复制给 AI」「导出给 AI」两项，供人工使用；`registerPlugin()` 只注册命令，不在选中菜单重复动作。完成条件：两项在工具栏内，菜单无重复项。

4. **AI 程序化操作**：AI 直接调用 `window.__VISBUG_LAB__.apply({pid, property, value, capabilityId})` 或 `applyBatch([...])`，用 `result()` 取得结构化结果；不再依赖复制按钮。完成条件：每次调用返回带 `verified` 的记录，AI 直接消费返回值。

5. **回写**：把结构化记录应用到源码并刷新页面。完成条件：计算值与调整后状态一致。

## 注意

- `HistoryManager.subscribe` 只在 undo/redo 触发，新增改动必须包 `push`。
- bundle 是 ES module + `chunks/`，`file://` 不可用。
- `vis-bug` 使用 closed shadow DOM，外部只通过公开方法与原型链钩子操作。
- 命令含空格时（如 `empty page`）保持原样传给 `execCommand`。
- 运行时资源全部位于 `assets/`：`bundle.js`、`chunks/`、`tuts/`，由适配器通过 `import.meta.url` 相对解析；离线时从本地静态服务器打开即可，不加载任何外部资源。

- 侧边栏布局、收起/展开状态与选择隔离以 `../references/sidebar-behavior.md` 为准。

