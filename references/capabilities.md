# VisBug2 能力清单

`id` 用于代码与指标，`tool` 用于 `visbug.toolSelected()`，`command` 用于 `visbug.execCommand()`。

## 工具

| id | 键 | tool | zh-CN | EN | 代码侧 |
|---|---|---|---|---|---|
| guides | G | guides | 对齐与测距 | Guides | 参考线/距离覆盖层 |
| inspector | I | inspector | 样式速查 | Inspect | computed style |
| accessibility | X | accessibility | 无障碍检查 | Accessibility | ARIA/对比度 |
| position | L | position | 自由定位 | Position | position/transform |
| margin | M | margin | 外间距 | Margin | margin-* |
| padding | P | padding | 内间距 | Padding | padding-* |
| align | A | align | Flexbox 对齐 | Flex Align | justify/align/flex-direction |
| move | V | move | 位移 | Move | transform/left/top |
| hueshift | H | hueshift | 色相偏移 | Hue Shift | color/hue |
| boxshadow | D | boxshadow | 投影 | Box Shadow | box-shadow |
| font | F | font | 字体样式 | Font | font-* |
| text | E | text | 文本编辑 | Edit Text | textContent/innerHTML |
| search | S | search | 元素搜索与命令 | Search | selector/slash command |

## 插件

| id | command | zh-CN | EN |
|---|---|---|---|
| export | export-html/svg/dxf/dwg/emf/pdf/png/jpeg/webp | 导出 | Export |
| 3d-transform | 3d-transform | 3D 变换 | 3D transform |
| blank-page | empty page / blank page / clear canvas | 清空画布 | Blank page |
| barrel-roll | barrel roll / do a barrel roll | 翻转 | Barrel roll |
| tag-debugger | tag debugger / osmani | 标签调试 | Tag debugger |
| shuffle | shuffle | 打乱 | Shuffle |
| zindex | zindex / z-index | 层级检查 | Z-index |
| remove-css | remove css / disable css | 移除样式 | Remove CSS |
| detect-overflows | detect overflows / overflow | 溢出检测 | Detect overflows |
| loop-through-widths | loop through widths | 多宽度预览 | Loop widths |
| expand-text | expand-text | 文本膨胀模拟 | Expand text |


## 语义意图（AI 优先）

| id | 调用 | zh-CN | EN |
|---|---|---|---|
| shape-ring | `shape({kind:'ring', progress, thickness, fill, track, label})` | 圆环语义调整 | Ring intent |
| shape-circle | `shape({kind:'circle', diameter})` / `shape({kind:'radius', value})` | 圆形尺寸与圆角 | Circle intent |
| layout-center | `shape({kind:'layout', intent:'center', axis?})` | 居中布局意图 | Center intent |
| layout-distribute | `shape({kind:'layout', intent:'distribute', gap?})` | 等距分布意图 | Distribute intent |
| design-tokens | `designTokens(pid?)` | 设计令牌提取 | Token extraction |
| snapshot-diff | `compare(referenceSnapshot)` | 参考快照差异排序 | Snapshot diff |
| anchor-status | `anchorStatus()` / `rebindAnchors()` | 锚点状态与重绑 | Anchor status |

语义意图最终映射为 `applyBatch()` 的 CSS 写入；所有结果仍使用统一记录格式。

## 交接命令

| command | 说明 |
|---|---|
| `/brief-changes` | 输出带锚点与源码提示的 Markdown 简报 |

## 本地化规则

- 只支持 `zh-CN` 与 `en` 两种 locale；默认取 `navigator.language`，`zh-*` 映射为 `zh-CN`，`en-*` 映射为 `en`，其他语言回退 `zh-CN`。
- 字符串集中在 `visbug2-workbench/i18n.js`，两种 locale 的键集合必须完全一致；`REQUIRED_KEYS` 是唯一权威键表，由 `scripts/i18n-check.mjs` 校验。
- `toolbar_model` 在 `append` 前替换，保留 `icon`，翻译 `label / description / instruction`；`<u>` 标签保留在译文中以维持快捷键下划线。
- 选中菜单、颜色控件 aria-label、导出面板与导出说明同属 locale 表，禁止混入另一种语言的硬编码文案。
- `selectionActions[].label` 是纯字符串，直接按 locale 生成。
- URL 参数 `?locale=` 仅用于测试覆盖，默认行为始终由浏览器语言决定。
