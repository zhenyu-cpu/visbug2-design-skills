# 调整精度基准：统计标准、方式与函数

本套件独立于 skill：skill 文件不包含评分步骤、阈值或分数输出。这里是编辑 skill 时使用的外部检验仪器。

## 1. 统计标准

目标是 `TARGET = 95`（A 级）。设计艺术与风格一致性也以 95 为目标，由 `design-score.mjs` 计算。等级带：A ≥95、B ≥85、C ≥75、D ≥60、F <60。

总分 `S` 由五个维度加权：

| 维度 | 权重 | 定义 |
|---|---:|---|
| precision 调整精度 | 0.35 | 命中目标节点 × 命中属性 × 数值误差得分 |
| coverage 能力覆盖 | 0.15 | 本轮实际命中的能力 / 能力目录（按权重） |
| writeBack 回写保真 | 0.25 | 改动写回源码后计算值一致且无连带差异 |
| i18n 多语言一致 | 0.10 | 浏览器默认语言检测 + 两种 locale 的键集合一致率 + 往返一致率 |
| efficiency 交互效率 | 0.15 | 相对纯代码基线，操作步数与耗时的下降比例 |

硬闸门（容量封顶，不是加分项）：

- 任一 `criticalFailure`（改错节点、不可逆状态、错误文件）→ `S ≤ 60`
- `coverage < 100` → `S ≤ 85`
- `i18n < 100` → `S ≤ 85`
- `writeBack < 95` → `S ≤ 80`

容差：数值 1%，颜色归一化欧氏距离 2%，枚举/文本精确匹配。容差按场景可在 `baseline-cases.json` 覆盖。

稳定性：每个里程碑跑 3 轮，`mean ≥ 90` 且 `min ≥ 85` 才算达标；均值与总体标准差同时报告。

## 2. 统计方式

1. **基准场景集**：`baseline-cases.json` 定义 16 个场景，覆盖圆形组件、布局、内容、交互、本地化、响应式、无障碍、回写。每条给出 `pid / property / target value / tolerance / baselineOps`。
2. **采集**：`adapter.template.js` 记录每次 UI 调整的 `{pid, selector, property, oldValue, newValue, computedAfter, capabilityId, ops, elapsedMs}`；`i18n.js` 集中存放两种 locale 的全部文案，`i18n-check.mjs` 校验键集合与语言检测。
3. **回放**：把结构化修改记录应用到原型源码，重新打开页面，比较目标属性计算值（intended diff）与非目标属性差异（unintended diff）。
4. **评分**：`score.mjs` 对每条 case 先算 precision，再算五维分数与硬闸门，输出 `overall / grade / dimensions / gates`。
5. **聚合**：`aggregate(runs)` 计算 3 轮的 mean、sd、min、max 与达标判定。
6. **报告**：每轮落盘 `results-<n>.json`，最终报告写 `capability-report.md`，含分数表、未达标的 case、下一轮改进项。

7. **i18n 校验**：`node metrics/i18n-check.mjs` 输出 `keyCount / coverage / issues / passed`；`coverage` 必须 100 且 `issues` 为空，否则本轮 i18n 维度记 0。

8. **设计评分**：对精调后页面调用 `visbug.snapshot()` 采集计算样式快照，运行 `node metrics/design-score.mjs snapshots.json`，得到设计艺术评分与风格一致性评分，目标均为 95。

9. **技能能力**：用 `metrics/ability-score.mjs` 计算「还原能力」与「精细微调能力」，目标均为 100。还原能力按区域 40%、组件 25%、交互 15%、离线 10%、语言 10% 加权；精细微调按落点精度 40%、已验证 25%、回写 20%、效率 15% 加权。

## 3. 统计函数

实现位于 `score.mjs`，均为纯函数。

- `valueError(target, actual, tolerance) → [0,1]`：数值用相对误差 `|a-b| / max(|b|,1e-6)`；颜色用 RGB 立方体归一化距离；其他用精确匹配。
- `precisionOf(result, tolerance) → [0,1]`：`hit(node) × hit(property) × valueScore`；`valueScore = err ≤ tol ? 1 : max(0, 1 - err/(10×tol))`。
- `coverageOf(results, catalog) → [0,1]`：`Σweight(hit capability) / Σweight(catalog)`。
- `writeBackOf(results) → [0,1]`：`applied && computedMatches` 时取 `intended / (intended + unintended)`，否则 0，再按 case 平均。
- `i18nOf(results) → [0,1]`：`0.5 × present/required + 0.5 × roundTripOk/required`，按 case 平均。
- `efficiencyOf(results) → [0,1]`：`0.5 × (1 - skillOps/baselineOps) + 0.5 × (1 - skillMs/baselineMs)`，下限截断为 0。
- `score(results, {catalog, tolerance, weights, target}) → {overall, grade, dimensions, gates, cases}`。
- `aggregate(runs, {target}) → {runs, mean, sd, min, max, passed}`。

调用示例：

```bash
node metrics/score.mjs results-1.json metrics/baseline-cases.json
```

`baseline-cases.json` 同时提供 `catalog` 与 `tolerance`，可直接作为第二个参数传入。

设计相关函数位于 `design-score.mjs`：

- `designArtOf(snapshot) → [0,100]`：字号层级 20%、字体与行高 20%、配色与对比度 20%、间距节奏 20%、投影深度 10%、内容覆盖 10%。
- `styleConsistencyOf(snapshots) → [0,100]`：字体家族一致 30%、圆角一致 20%、字号一致 20%、间距刻度 15%、跨页配色共享 15%。
- `scorePages(snapshots) → {designArt, styleConsistency, perPage, targets, passed}`。
- `node metrics/i18n-check.mjs`：键集合一致率与 locale 映射校验。

能力函数位于 `ability-score.mjs`：`restorationOf({manifest, snapshot})`、`fineTuneOf(results)`、`abilityScores({clones, results})`。

## 4. 解释边界

- precision 只衡量"是否按规格落点"；审美由 `designArt` 维度量化，风格由 `styleConsistency` 维度量化，两者均独立于能力百分比单独报告。
- efficiency 的基线是纯代码改动同一目标所需的工具调用数与耗时；记录于每个 case 的 `baselineOps`，耗时由运行日志提供。
- 单一场景失败不直接否决总分，但会进入下一轮改进项；硬闸门失败则本轮不可用于生产流程。

## 5. 记录格式 v2

- 结构化记录与导出 payload 使用 `schemaVersion: 2`；旧消费者必须按版本解析，不能假设 v1 字段布局。
- `shape()` 产生的记录带 `intent`，低层 `apply()` 的 `intent` 为 `null`。
- 每条记录带 `anchor`：`pid`、selector、`tag.class:text` 签名、DOM 路径、`data-source` 源码提示。
- `applyBatch()` 先校验再原子写入，失败时回滚全部；`undo()` / `redo()` 操作同一历史栈。
- 当前基准目录含 18 项能力、19 个场景；新增的形状/简报场景尚未重跑全量评分。

## 6. 实测效率基线

- `baseline-raw.json` 由浏览器 relay 采集：10 轮 × 每轮 100 次直接 DOM 写入 / `LAB.apply` 调用，逐场景记录样本。
- `node measure-baseline.mjs baseline-raw.json baseline-measured.json` 取中位数并按 `baselineOps` / `skillOps` 展开，生成 `score.mjs` 可用的覆盖表。
- `node score.mjs results-1.json baseline-cases.json baseline-measured.json` 用实测基线覆盖旧的 `baselineMs=60000` 假设。
- 实测结果：`circle-padding-01` direct 0.002ms/次、skill 0.055ms/次；`efficiency` 从假设基线的 78.3 降到 29.2。这个下降是真实数据，不是回归：程序化接口比裸 DOM 写更慢，但换来可验证记录与回写定位。
- 19 个场景中 5 个没有直接 DOM 等价写入（attribute / export / locale / sourceHint / dataTransform），`circle-diameter-19` 的 direct 中位为 0 被聚合脚本丢弃，最终 14 个场景进入效率均值。
