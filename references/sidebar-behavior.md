# 侧边栏收起 / 展开行为

本文件是 `adapter.template.js` 中侧边栏行为的最终规格，改造适配器时以此为准。

## 布局

- 主工具栏：13 个 VisBug 原生工具 + 复制给 AI + 导出给 AI，共 15 项；后两项在末尾且与其它工具同规格。
- 圆形控件区：文字色、背景色、描边色、收起入口，共 4 项；收起入口位于最底部，保持同一竖直平面。
- 收起入口在展开态带三点拖拽提示与左向 chevron；与整套工具栏一起拖拽。

## 状态

### 展开态

- 工具栏、圆形控件与收起入口全部可见。
- 收起入口文案为 `collapseTools`。
- 复制/导出只通过左侧工具栏入口操作；选中元素菜单不重复提供。

### 收起态

- 隐藏 VisBug 宿主、所有 `visbug-*` 覆盖层，并清空当前选择。
- 原底部收起入口变成一个白底深色描边的圆形按钮，文案为 `expandTools`。
- 圆点可拖拽到任意位置；拖拽过程中不产生设计选择或覆盖层。
- 点击圆点展开；如果圆点被拖动过，VisBug 宿主的 left/top 会调整，使底部入口与圆点中心对齐后恢复工具栏与上一个工具。

## 选择隔离

- 适配器在 bundle 加载前包装 `document` 与 `document.body` 的指针事件监听；`LAB.designVisible === false` 时 VisBug 的指针监听不执行。
- 收起态圆点的拖拽由 `window` 捕获阶段处理，先于 VisBug 的 body 捕获监听。
- 展开时的合成 click 被一次性抑制，避免视觉工具误选页面元素。

## 对外接口

- `window.__VISBUG_LAB__.setToolbarVisible(bool)`
- `visbug-toolbar-toggle` 事件，`detail.visible` 为布尔值
- `collapseTools` / `expandTools` / `designToggleDescription` 三处文案随 locale 切换

## 不变量

- 只控制工具栏显隐，不改变 `apply / applyBatch / result` 的语义。
- 不加载任何外部资源；运行时与演示 GIF 全部来自 `assets/`。
- 复制/导出行为与多语言表保持不变。
