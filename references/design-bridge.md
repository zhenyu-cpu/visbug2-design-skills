# DesignBridge 接口

`adapter.template.js` 是组合层；能力由 `bridge/` 下的模块提供。本文件是唯一接口规格。

## 公共接口

```
window.__VISBUG_LAB__ = {
  locale,
  changes,
  apply({pid, property, value, capabilityId, via?}) -> record | null,
  applyBatch(changes[]) -> records[],
  result() -> payload,
  copyForAI() -> text,
  exportForAI() -> payload,
  setToolbarVisible(bool) -> void
}
```

事件：`visbug-toolbar-toggle` (`detail.visible`)。

## 模块 seam

| 模块 | 接口 | 职责 |
|---|---|---|
| `bridge/locale.js` | `createLocale(search) -> {locale, t, translateModel}` | 语言检测、翻译查表、工具 model 文案替换 |
| `bridge/events.js` | `installPointerGating(state)` | 仅在安装时包装 document/body 指针监听，按 `state.designVisible` 放行 |
| `bridge/schema.js` | `parseApplyInput(input) -> {ok, value?, error?}`、`SCHEMA_VERSION` | 类型化输入边界、CSS 值白名单、版本号 |
| `bridge/records.js` | `createRecordBridge({state, t, visbug, updateBridgeButton})` | 变更序列化、验证、`apply/applyBatch/result/copy/export` |
| `bridge/sidebar.js` | `installSidebar({VisBugCE, visbug, state, t, copy, export})` | 工具栏入口、底部收起、拖拽圆点、展开锚点对齐 |

## 不变量

- `apply` 返回扁平记录，`verified` 必须来自页面真实计算值。
- 变更记录是可信输出、不可信输入；写回只接受白名单属性与 CSSOM 值。
- 收起态不产生设计选择、不残留覆盖层。
- 所有文案走 `t()`；新增 key 必须同时进入两种 locale。
- 运行时资源只从 `assets/` 相对解析。

- `applyBatch` 先校验整批再写入；单条 `apply` 先校验后写入。所有 CSS 写入走 `style.setProperty`。
- 结构化记录与导出payload 带 `schemaVersion`，外部消费者按版本解析。