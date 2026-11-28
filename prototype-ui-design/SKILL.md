---
name: prototype-ui-design
description: 原型设计：实现 HTML/CSS 原型时必须同时交付中文或多语言「能力清单」；需要界面内调整时进入「可视化工作台」。用于原型图、设计稿落地、mockup、改 UI。
---

# 原型设计

## 步骤

1. **生成原型**：输出可独立打开的 HTML/CSS 文件，每个可调整元素带稳定 `data-pid`。完成条件：页面在浏览器打开后，需求中的组件、状态与交互逐条可点可查。

2. **生成能力清单**：读 `../../references/capabilities.md`，按用户语言输出表格。每条含 `能力名 / 快捷键 / 工具或命令 ID / 用途 / 代码侧对应属性`。完成条件：清单条目与 reference 一致，`zh-CN` 与当前 locale 两列齐全。

3. **路由调整**：用户要求在网页里直接拖改时进入 `visbug2-workbench`；否则按能力清单做代码级调整。完成条件：每个用户调整都映射到某个能力 ID，并在源码中落实。

## 共享 reference

- `../../references/capabilities.md`：能力目录、快捷键、多语言字典、代码侧属性映射。
