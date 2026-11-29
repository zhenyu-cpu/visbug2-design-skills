# DesignBridge 接口

`adapter.template.js` 是组合层；能力由 `bridge/` 下的模块提供。本文件是唯一接口规格。

## 公共接口

```
window.__VISBUG_LAB__ = {
  locale,
  changes,
  apply({pid, property, value, capabilityId, via?}) -> record | null,
  applyBatch(changes[]) -> records[],
  shape({pid, kind, ...params}) -> records[],
  shapeSnapshot(pid?) -> snapshot | null,
  designTokens(pid?) -> tokens,
  snapshot() -> rows[],
  compare(referenceSnapshot) -> ranked gaps,
  briefForAI() -> Markdown,
  rebindAnchors() -> {live, rebound, lost},
  anchorStatus() -> {live, rebound, lost},
  undo() -> boolean,
  result() -> payload,
  copyForAI() -> text,
  exportForAI() -> payload,
  animations(pid?) -> records[],
  animationControl(index, action, time?) -> record | null,
}
```

事件：`visbug-toolbar-toggle` (`detail.visible`)。

## 模块 seam

| 模块 | 接口 | 职责 |
|---|---|---|
| `bridge/locale.js` | `createLocale(search) -> {locale, t, translateModel}` | 语言检测、翻译查表、工具 model 文案替换 |
| `bridge/events.js` | `installPointerGating(state)` | 仅在安装时包装 document/body 指针监听，按 `state.designVisible` 放行 |
| `bridge/schema.js` | `parseApplyInput(input)`、`parseShapeInput(input)`、`validateCssValue(value, property?)`、`SCHEMA_VERSION` | 类型化输入边界、CSS 值白名单、形状意图解析、版本号 |
| `bridge/records.js` | `createRecordBridge(...)`、`rebindAnchors()`、`anchorStatus()` | 变更序列化、形状意图、原子批次、锚点重绑、撤销/重做、`briefForAI` |
| `bridge/tokens.js` | `collectTokens(elements)`、`compareSnapshots(reference, actual)`、`designArtOf`、`styleConsistencyOf` | 设计令牌提取、快照差异排序；与 `metrics/design-score.mjs` 共用同一纯函数 |

## 不变量

- `apply` 返回扁平记录，`verified` 必须来自页面真实计算值。
- 变更记录是可信输出、不可信输入；写回只接受白名单属性与 CSSOM 值。
- 收起态不产生设计选择、不残留覆盖层。
- 所有文案走 `t()`；新增 key 必须同时进入两种 locale。
- 运行时资源只从 `assets/` 相对解析。

- `applyBatch` 先校验整批再原子写入；任一失败回滚全部；单条 `apply` 先校验后写入。所有 CSS 写入走 `style.setProperty`。
- 锚点失联时显式标记 `anchorStatus: 'lost'` 与 `failureReason: 'anchor-lost'`，并把记录加入 failures；不确定时不猜测节点。
- 结构化记录与导出 payload 使用 `schemaVersion: 2`，外部消费者按版本解析。

## 语义意图

`shape()` 是 `applyBatch()` 的上层封装，AI 表达设计意图而不是 CSS 细节：

```js
shape({pid: 'ring-core', kind: 'ring', progress: 0.6, thickness: 20, label: '60%'})
shape({pid: 'avatar', kind: 'circle', diameter: 80})
shape({pid: 'radial-menu', kind: 'layout', intent: 'center', axis: 'x'})
```

圆环优先写入 `--ring-progress` / `--ring-thickness` / `--ring-fill` / `--ring-track`；`label` 会同步 `[data-role="ring-value"]` 的文本。页面没有这些变量时回退到完整的 `conic-gradient()` 写入。

记录带五重锚点：`pid`、selector、`tag.class:text` 签名、DOM 路径、`data-source`。源码提示由原型生成器提供；`briefForAI()` 把这些锚点写成 Markdown，JSON payload 中同时保留 `brief` 字段。

## 复刻辅助

`designTokens()` 返回按使用频次排序的 palette、typeScale、spacingScale、radii、shadows 与 contrastPairs；`compare(referenceSnapshot)` 返回按 `severity × weight` 排序的 gap 列表和 0–100 的匹配分。两者都不修改页面，只消费 `visbug.snapshot()`。