# VisBug2 风格浏览器可视化设计工作台：从零构建的绿色field调研

**调研日期**：2026-11-29
**性质**：仅基于一手资料（MDN、W3C/WHATWG 规范与 Ediors' Draft、Chrome for Developers 官方文档、项目官方 GitHub 仓库与源码、npm 官方 registry 元数据）的桌面研究。未访问任何用户私有仓库，未做写操作（本报告文件除外），未运行任何构建/测试，未对任何结论做运行时验证。
**引用规则**：每条结论后直接附来源 URL；版本/支持度均为 2026-11-29 抓取时文档所示值。

---

## 0. 结论摘要（先给决策）

| 决策 | 对象 | 一句话依据 |
|---|---|---|
| **保留** | 点击取元素 + 即时改 DOM 样式/文本；hover 检查；多选；快捷键；"在真实页面状态中设计" | VisBug 的核心价值主张明确是"在任何状态直接编辑最终页面"，而不是从零创作 https://github.com/GoogleChromeLabs/ProjectVisBug |
| **保留** | 隔离世界 content script + top layer 覆盖层 + 显式源校验的消息通道 | Chrome 明确 content script 运行在 isolated world；top layer 是浏览器内建置顶层，不能被代码直接操控 https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts https://developer.mozilla.org/en-US/docs/Glossary/Top_layer |
| **简化** | UI 用 open shadow root + 构造式样式表；锚定定位作为渐进增强；单一变更记录模型 | closed shadow root 不是安全机制且会隐藏合成路径；anchor positioning 仍是 WD 且语法变过 https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM https://drafts.csswg.org/css-anchor-position-1/ |
| **简化** | 只做一个侧边面板 + 精确 `targetOrigin` 的 `postMessage` / `runtime.sendMessage` | MDN 明确反对对扩展用 `*` 广播，要求校验 origin/source https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage |
| **移除** | Electron 桌面壳、远程代码/CDN、遥测与云中继、剥离页面 CSP、npm 上的 "visbug Web Component" 承诺、`eval`/`new Function` | MV3 禁止远程代码与任意字符串执行；visbug npm 包实际只有 221 字节/2 文件；VibeLens 的 CSP 剥离会主动削弱页面安全 https://developer.chrome.com/docs/extensions/develop/migrate/improve-security https://registry.npmjs.org/visbug/latest https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/public/csp-rules.json |
| **重设计** | 事件穿透/shadow DOM 路径、变更记录导入与写回、agent 交接格式、安全与测试闸门 | DOM 规范 retarget 算法会重写事件目标；design-mode 的自审报告复现了 P1 导入 HTML 执行与 P2 CSS 逃逸、破坏性导入前无校验 https://dom.spec.whatwg.org/#retarget https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md |

---

## 1. 浏览器内 UI 编辑/设计工具的架构实践

### 1.1 Web Components 与 Shadow DOM：适合做"工具自己的 UI"，不是"探测页面的万能钥匙"

- Web Components 由 Custom Elements、Shadow DOM、`<template>/<slot>` 三部分组成；可用 `CustomElementRegistry()` 创建**作用域注册表**并用 `initialize()` 关联到 DOM 子树，避免宿主页面与工具组件的名字冲突。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_components
- Shadow DOM 提供双向封装：页面 CSS/JS 不会误伤组件内部，组件样式也不外溢；`document.querySelectorAll()` 找不到 shadow tree 内部节点。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
- `{mode:"closed"}` 使 `shadowRoot` 返回 `null`，但 MDN 明说**这不是强安全机制**（扩展等仍可绕过），它只是"页面不应访问内部"的声明。对设计工具的含义：不要把 closed root 当作权限边界。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
- 可用 `CSSStyleSheet.replaceSync()` + `ShadowRoot.adoptedStyleSheets` 把同一份样式表 adopted 到多个 shadow tree，减少重复样式节点；declarative shadow DOM（`<template shadowrootmode="open">`）可在 SSR 场景直接产出。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
- 结论：工具的**面板/浮层**用 open shadow root + 构造式样式表是自洽选择；但**被编辑的目标页面**可能含有 open/closed shadow tree，必须假设宿主页面自己使用组件封装，检测链路要单独设计（见 1.4、5）。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM

### 1.2 Popover 与 top layer：覆盖层应交给浏览器，而不是自己堆 z-index

- Popover API 提供声明式（`popovertarget`）与命令式（`showPopover()/hidePopover()/togglePopover()`）控制；**Popover 始终是非模态的**，需要模态请用 `<dialog>`，且 `<dialog popover>` 合法。来源：https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
- `showPopover()` 把元素加入 **top layer**；top layer 横跨视口、盖在所有普通层之上，其中元素各自生成新的层叠上下文；浏览器内部概念不能被代码直接操作，只能通过 CSS/JS 定向到元素。来源：https://developer.mozilla.org/en-US/docs/Web/API/Popover_API https://developer.mozilla.org/en-US/docs/Glossary/Top_layer
- `::backdrop`、``:popover-open`、`beforetoggle/toggle` 事件和 `interestfor`（hover/focus 显示）给了浮层完整的状态与样式钩子。来源：https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
- WHATWG HTML 规定 `popover` 是全局属性，元素在 show 之前不渲染，show 之后渲染在其他页面内容之上；并提示无语义元素应补 ARIA。来源：https://html.spec.whatwg.org/multipage/popover.html
- 结论：选择框/检查器浮层用 popover + top layer 可天然摆脱被编辑页面的 `overflow` 裁剪与 z-index 军备竞赛；需要"锁住页面"时改用 `<dialog>.showModal()`。来源：https://developer.mozilla.org/en-US/docs/Glossary/Top_layer https://developer.mozilla.org/en-US/docs/Web/API/Popover_API

### 1.3 事件穿透与 retargeting：这是最容易做错的一层

- `Event.composed` 决定事件能否穿过 shadow boundary；所有 UA 派发的 UI 事件（click/touch/mouseover/copy/paste）都是 composed，**合成事件默认不是**，必须显式设 `composed: true`；且要传播还需 `bubbles: true`。来源：https://developer.mozilla.org/en-US/docs/Web/API/Event/composed
- `composedPath()` 对 open root 返回 `[p, ShadowRoot, host, body, html, document, window]`，对 closed root 则从 host 起——内部节点完全不可见。来源：https://developer.mozilla.org/en-US/docs/Web/API/Event/composed
- DOM 规范的 retarget 算法：把对象 A 对 B retarget 时，若 A 不是节点、A 的 root 不是 shadow root、或 A 的 shadow-including root 是 B 的祖先则**返回 A**，否则 `A = A.root.host` 重复；该算法用于事件派发。来源：https://dom.spec.whatwg.org/#retarget
- 结论：工具在 shadow root 内派发的自定义选中/更新事件必须 `composed:true`，并且不要假设 `event.target` 就是用户点的真实元素，应以 `composedPath()[0]` 为准；对 closed root，任何"通用选择器取节点"的方案在规范层面就注定有边界。来源：https://developer.mozilla.org/en-US/docs/Web/API/Event/composed https://dom.spec.whatwg.org/#retarget

### 1.4 Content script / 隔离世界：架构主干

- Content script 运行在 **isolated world**：其 JS 变量对页面和其他扩展不可见，反之亦然；可直接用 `dom/i18n/storage/runtime.*` 子集，其他 API 需通过消息传递间接访问。来源：https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- 注入有三种方式：manifest 静态声明、Chrome 96+ `scripting.registerContentScripts()` 动态声明、以及需 host 权限/`activeTab` 的 `scripting.executeScript()` 程序化注入；`world` 字段默认 `ISOLATED`。来源：https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- `scripting` API 的 `ExecutionWorld` 只有 `ISOLATED`（扩展专用）与 `MAIN`（页面世界）两种；`insertCSS()` 可用字符串 CSS，`executeScript()` 不能执行字符串。来源：https://developer.chrome.com/docs/extensions/reference/api/scripting
- 扩展资源**默认不对网页可见**；`web_accessible_resources` 才开放，且 `use_dynamic_url:true` 可给每会话生成动态 ID 以缓解指纹。来源：https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources
- 结论：默认用 ISOLATED content script 读取/修改页面 DOM（DOM 是共享的，JS 世界隔离不影响改 DOM），只在确实要挂页面全局对象时才用 MAIN world；不要无谓扩大 web accessible resources。来源：https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources

---

## 2. 动画与交互设计的平台能力及生产适用性

### 2.1 View Transitions API：适合工具自身的视图切换，不适合当作页面编辑引擎

- API 的心智模型是三步：浏览器给新旧状态拍快照 → 抑制渲染时更新 DOM → 用 CSS Animation 驱动过渡；同文档用 `document.startViewTransition()`（Chrome 111+），跨文档用 `@view-transition { navigation: auto }`（Chrome 126+）。来源：https://developer.chrome.com/docs/web-platform/view-transitions
- 抓取到的支持度：同文档 Chrome/Edge 111、Firefox 144、Safari 18；跨文档 Chrome/Edge 126、Safari 18.2，**Firefox 不支持**。来源：https://developer.chrome.com/docs/web-platform/view-transitions
- 规范侧：CSS View Transitions Level 1 仍是 Editor's Draft（2025-02-16），并明确说明它避免了"新旧 DOM 同时在树里"带来的 UX/无障碍问题。来源：https://drafts.csswg.org/css-view-transitions-1/
- MDN 另有 `view-transition-name`、**元素级 view transition**（`view-transition-scope`，可并发/嵌套）、`ViewTransitionTypeSet` 等进阶能力。来源：https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
- 生产适用性：工具面板/撤销预览可做渐进增强（无 API 时直接更新 DOM 的 fallback 是官方示例写法）；**不要**把它用作对任意被编辑页面的通用动画录制/回放——跨浏览器缺口与快照语义决定的。来源：https://developer.chrome.com/docs/web-platform/view-transitions

### 2.2 CSS Anchor Positioning：工具浮层定位的正确长期方向，但必须带 fallback

- 能力：`anchor-name`/`position-anchor`/`anchor()`/`anchor-size()`/`position-area`，加上 `position-try-fallbacks` 备选位置、`position-visibility` 条件隐藏。来源：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning
- 与 top layer 协同是杀手锏：popover/dialog 在另一层，但锚定定位能把它们"拴回"普通 DOM 的元素并随滚动移动；Chrome 建议对锚定元素用 `inset:auto` 重置 UA 居中样式。来源：https://developer.chrome.com/blog/anchor-positioning-api
- 稳定性证据：Chrome 125 首发，随后 CSSWG 把 `inset-area` 改名 `position-area`、`position-try-options` 改名 `position-try-fallbacks`，Chrome 129 才跟上；规范到 2026-11-19 仍是 **W3C Working Draft**，并声明"不当作稳定引用"。来源：https://developer.chrome.com/blog/anchor-positioning-api https://www.w3.org/TR/2026/WD-css-anchor-position-1-20261119/
- 支持度（抓取时）：Chrome/Edge 125、Firefox 147、Safari 26；官方仍建议 `@supports (anchor-name: --x)` 检测，必要时用 Oddbird polyfill。来源：https://developer.chrome.com/blog/anchor-positioning-api
- 生产适用性：**渐进增强可用**，但核心拾取/框选不能依赖它；必须保留基于 `getBoundingClientRect()` 的 JS 定位回退。来源：https://developer.chrome.com/blog/anchor-positioning-api

### 2.3 Scroll-driven Animations：对工具是"被检查对象"，不是"实现手段"

- `scroll()`/`view()` + `animation-timeline` 把动画绑定到滚动进度或元素在滚动容器中的进度；`ScrollTimeline`/`ViewTimeline` 接口由 WAAPI 延伸而来。来源：https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_scroll-driven_animations
- 官方给出的性能论据：传统 scroll 事件在主线程、且滚动事件异步派发，难以同步；新 API 可**脱离主线程运行**。注意 `animation-timeline` 必须写在 `animation` 简写之后，滚动时间线下 `animation-duration` 应为 `auto`。来源：https://developer.chrome.com/docs/css-ui/scroll-driven-animations
- 支持度（抓取时）：Chrome/Edge 115、Firefox 159、Safari 26；规范 Editor's Draft 更新于 2026-09-25。来源：https://developer.chrome.com/docs/css-ui/scroll-driven-animations https://drafts.csswg.org/scroll-animations-1/
- 生产适用性：作为"读取/预览页面已有滚动动画"的检查能力有价值；把工具自己的覆盖层做成滚动驱动没有收益。来源：https://developer.chrome.com/docs/css-ui/scroll-driven-animations

### 2.4 Web Animations API：作为"时间轴/擦洗"引擎最务实

- WAAPI = Timing Model + Animation Model；`Element.animate()`、`Animation` 的播放控制、`document.getAnimations()`/`element.getAnimations()` 可枚举在效动画。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API
- 规范 Web Animations Level 1 为 Editor's Draft（2026-11-11），是与 CSS 动画共用模型的规范基础。来源：https://drafts.csswg.org/web-animations-1/
- MDN 明确无障碍要求：闪烁/特定运动会触发前庭障碍、癫痫等，应提供暂停/禁用机制并尊重 `prefers-reduced-motion`。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API
- 生产适用性：用于检查器里"播放/暂停/擦洗目标元素动画"很合适；用于工具自身动效时必须做 reduced-motion 分支。来源：https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API

**能力/适用性矩阵**

| 能力 | 规范状态（抓取时） | 主要浏览器支持 | 在 VisBug2 中的定位 |
|---|---|---|---|
| View Transitions | ED 2025-02-16 https://drafts.csswg.org/css-view-transitions-1/ | SPA 111/144/18；MPA 126/不支持/18.2 https://developer.chrome.com/docs/web-platform/view-transitions | 面板切换增强，附 fallback |
| Anchor Positioning | WD 2026-11-19，语法曾变更 https://drafts.csswg.org/css-anchor-position-1/ | 125/147/26 https://developer.chrome.com/blog/anchor-positioning-api | 浮层定位增强 + rect 回退 |
| Scroll-driven Animations | ED 2026-09-25 https://drafts.csswg.org/scroll-animations-1/ | 115/159/26 https://developer.chrome.com/docs/css-ui/scroll-driven-animations | 检查/预览目标页动画 |
| Web Animations | ED 2026-11-11 https://drafts.csswg.org/web-animations-1/ | 长青（MDN 作为通用 API 记录）https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API | 动画擦洗与播放控制 |

---

## 3. 离线自包含、性能、安全与维护

### 3.1 MV3 与 CSP：所有逻辑必须打包进扩展

- MV3 不能再通过 `executeScript()`/`eval()`/`new Function()` 执行外部逻辑；所有 JS/Wasm/CSS 必须进入扩展包，用 `runtime.getURL()` 拼资源地址；可用 sandbox iframe 作为有限例外。来源：https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
- 远程托管代码（开发者服务器上的 JS、CDN 脚本、会动态拉远程代码的第三方库）一律禁止；可选替代是"配置驱动特性"、远程服务做外部逻辑、或构建期打包第三方库。来源：https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
- 默认/最低 CSP：`extension_pages` 默认 `script-src 'self'; object-src 'self';`，最低可放宽到 `script-src 'self' 'wasm-unsafe-eval'; object-src 'self';`，**不能**加 `'unsafe-eval'` 等远程代码源；WebAssembly 默认可用 `wasm-unsafe-eval`。来源：https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
- MDN 的 CSP 指南给出纵深防御手段：`default-src/self`、nonce、SHA hash、`object-src 'none'`、Trusted Types；CSP 不替代输入清洗。来源：https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
- 结论：离线自包含不是"美好愿望"而是商店/平台硬约束；架构上应从第一天就把面板、浮层、解析器、样式全部本地打包，不引入运行时拉代码的库。来源：https://developer.chrome.com/docs/extensions/develop/migrate/improve-security

### 3.2 Bundle 体积与性能纪律

- npm registry 元数据：`react-grab@0.2.0` 解包 1,037,504 字节 / 34 文件；`visbug@0.1.14` 解包仅 221 字节 / 2 文件——后者证明 VisBug README 里 "Web Component (coming soon, npm i visbug)" 从未成为真实可分发实现。来源：https://registry.npmjs.org/react-grab/latest https://registry.npmjs.org/visbug/latest https://github.com/GoogleChromeLabs/ProjectVisBug
- VisBug 的构建是 Rollup + PostCSS 产出单一 `bundle.min.js`/`bundle.css`，依赖只有 tinycolor、blingblingjs、hotkeys-js、query-selector-shadow-dom、ragrid 等小包——"小依赖 + 单包"是值得保留的轻量化模式。来源：https://raw.githubusercontent.com/GoogleChromeLabs/ProjectVisBug/master/package.json
- react-grab 把性能写进工程规范：指针/滚动/动画热路径要求单态调用点、原地改字段避免逐帧分配、保持数字类型 lane、优先闭式计算；并有 15 个分片、base-vs-HEAD 配对的 Playwright 性能回归工作流。来源：https://raw.githubusercontent.com/aidenybai/react-grab/main/AGENTS.md https://raw.githubusercontent.com/aidenybai/react-grab/main/.github/workflows/test-perf.yml
- 结论：给 VisBug2 设一个"构建清单"式闸门（产物文件与体积入账、逐发布对比），而不是凭感觉判断轻量化。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/build-inventory.py

### 3.3 Service worker 生命周期：不要在后台 worker 里放长驻状态

- Chrome 会在 30 秒空闲、单次请求超过 5 分钟、或 `fetch()` 超过 30 秒时终止扩展 service worker；全局变量会丢失，应改用 `browser.storage`/IndexedDB/CacheStorage。来源：https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- Chrome 114+ 长连接消息可保活；Chrome 120+ alarm 最短 30s。来源：https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle
- 结论：侧边面板作为持久 UI/状态宿主更可靠；worker 只做短事务和消息路由，任何 agent 桥接都要有重连设计。来源：https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle

### 3.4 postMessage 与扩展消息：精确源、校验、结构化克隆

- `postMessage` 用结构化克隆传递数据；`targetOrigin` 必须写精确源，`*` 只在确实需要广播时用；MDN 强调**不校验 origin/source 等于自开 XSS**。来源：https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
- 扩展场景中 `event.source` 恒为 `null`；网页/content script **不能**用 `targetOrigin` 直连扩展，只能 `*` 广播（MDN 明确不推荐）；content script 应使用 `runtime.sendMessage`。来源：https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
- Chrome 官方消息机制：`runtime.sendMessage/tabs.sendMessage` 一次性 JSON 消息、`runtime.connect/tabs.connect` 长连接 Port；异步响应用 `return true` 或 Promise（Promise 支持从 Chrome 148 起逐步推出，且有 DevTools 页面时的版本差异）。来源：https://developer.chrome.com/docs/extensions/develop/concepts/messaging
- 真实项目证据：VibeLens 在 iframe 中用 `chrome.runtime.getURL('').slice(0,-1)` 推导扩展源作为 `postMessage` 的 targetOrigin，在标签页上下文走 `chrome.runtime.sendMessage`——这是"两种通道按上下文分流"的可借鉴实现。来源：https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/src/content/messaging.ts
- 结论：面板↔content script 用 runtime 通道；只有必须跨 chrome-extension:// iframe 时用精确扩展源的 postMessage，并校验 `event.origin`。来源：https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage https://developer.chrome.com/docs/extensions/develop/concepts/messaging

### 3.5 i18n：用平台自带机制，别自建字符串运行时

- 扩展有 `/_locales` 目录时 manifest 必须声明 `default_locale`；所有用户可见字符串进 `messages.json`，manifest/CSS 用 `__MSG_name__`，JS 用 `chrome.i18n.getMessage()`。来源：https://developer.chrome.com/docs/extensions/reference/api/i18n
- 查找顺序是"用户 locale → 去地区 locale → 默认 locale"，所以翻译可以稀疏；预定义 `@@ui_locale`、`@@bidi_dir` 等可处理方向与区域。来源：https://developer.chrome.com/docs/extensions/reference/api/i18n
- 结论：VisBug2 的按钮/面板文案直接用 `chrome.i18n`，避免把翻译 bundle 塞进页面注入脚本。来源：https://developer.chrome.com/docs/extensions/reference/api/i18n

### 3.6 安全：变更记录/导入是最脆弱的边界（有真实复现证据）

- design-mode 的公开自审报告（2026-09-21）列出 11 项发现，其中 **F01(P1)**：导入 `isHtml:true` 的文本会把 `onerror` 等处理器带进被检查页面并真实执行；**F02(P2)**：导入的样式值可逃出目标声明改写别的元素规则；**F07(P1)**：畸形导入会先清空用户工作再抛错。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
- 同一报告给出正确修法方向：导入前做 typed schema 校验、用 CSSOM `setProperty` 而非拼接声明文本、先全量校验/暂存再原子提交。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
- 该报告还指出 manifest 有宽泛 host 权限、扩展 CSP 为 self-only、只有一个 web 可访问图标——权限审计本身不等于 CSP 认证。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
- 写回源码可用 File System Access API：需用户通过 `showOpenFilePicker/showDirectoryPicker` 显式授权，`FileSystemWritableFileStream` 写入，句柄可序列化到 IndexedDB 或经 `postMessage` 转移。来源：https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
- 结论：变更记录必须当作**不可信输入**；写回应基于用户授权的文件句柄或复制补丁，绝不用 `innerHTML` 回放。来源：https://developer.mozilla.org/en-US/docs/Web/API/File_System_API https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md

### 3.7 测试与维护：诚实的覆盖率比"全绿"更值钱

- design-mode 报告：110 个扩展单测 + 52 个本地 MCP 测试通过，但人工 E2E 矩阵 **0/429 执行**，并明确"不存在有意义的总体通过率"；这是维护复杂度的直接证据。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
- VibeLens CI：Node 20/22 矩阵，build→lint→typecheck→test，再单独 build。来源：https://raw.githubusercontent.com/shandar/VibeLens/main/.github/workflows/ci.yml
- react-grab：Playwright E2E 覆盖 Vite/Next/TanStack 的 dev+production，并有独立 perf 工作流。来源：https://raw.githubusercontent.com/aidenybai/react-grab/main/AGENTS.md https://raw.githubusercontent.com/aidenybai/react-grab/main/.github/workflows/test-perf.yml
- 结论：最小可行闸门 = 单测 + 跨框架 E2E + 性能配对回归 + 针对导入/CSS/HTML 的对抗性用例，并在文档中区分"逻辑测试通过"与"浏览器人工验证"。来源：https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md

---

## 4. 同类项目对比：可借鉴与不应照搬

| 项目 | 定位与架构（一手证据） | 借鉴 | 不照搬 |
|---|---|---|---|
| **GoogleChromeLabs/ProjectVisBug** | Chrome/Firefox/Safari/Edge 扩展；`app/components/*element.js` 自研 Web Component；Rollup+PostCSS；小依赖；"在任何状态编辑任何页面"，明确"不是从零创作工具、不是交互原型工具" https://github.com/GoogleChromeLabs/ProjectVisBug https://raw.githubusercontent.com/GoogleChromeLabs/ProjectVisBug/master/package.json | 点击编辑、多选、hover 检查、快捷键映射、在真实/异常状态中设计的哲学；小依赖单包构建 | MV2 时代构建脚本与 sed 发版流程；README 的 "npm i visbug" Web Component 承诺（npm 包仅 221 B） https://registry.npmjs.org/visbug/latest |
| **aidenybai/react-grab** | 开发期注入脚本，把选中元素映射到组件栈源码位置；`react-grab/primitives` 暴露 hit testing / 冻结页面 / 剪贴板 / 编辑器跳转；`data-react-grab-ignore` 过滤；SolidJS；V8 热路径规范与 perf 分片 https://github.com/aidenybai/react-grab https://raw.githubusercontent.com/aidenybai/react-grab/main/AGENTS.md | 显式 hit-testing API、忽略属性、逐帧分配纪律、把"选择"变成结构化 agent 上下文、性能回归机制 | React 专属源码映射、`NODE_ENV==="development"` 限定（VisBug2 要能在任意页面状态工作）、把"复制源码位置"当最终产出 |
| **onlook-dev/desktop** | Electron+React+Tailwind+Vite 桌面应用，面向 React+Tailwind 项目，写回代码、AI chat、右键跳 IDE https://github.com/onlook-dev/desktop | "所见编辑 → diff → 写回源码"的闭环、右键定位代码的产品心智 | Electron 壳与大型 monorepo、框架锁定、AI chat 范围蔓延（与离线轻量目标冲突） |
| **SandeepBaskaran/design-mode** | MV3 扩展 + side panel + MCP + CLI；记录 style/text/DOM/comment 变更；复制 prompt 或经 MCP 交给 agent；Chrome/FF/Safari 分发差异；manifest 用 `<all_urls>` + 仅 icon 可 web 访问 https://github.com/SandeepBaskaran/design-mode https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/packages/extension/public/manifest.json | 类型化变更记录、**Changes 面板**、跨浏览器 manifest 变体、公开且诚实的安全/认证清单 | 1,268 条文档主张 vs 0/429 人工执行的复杂度；未校验 HTML/CSS 导入回放（F01/F02/F07）；云中继/遥测 https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md |
| **shandar/VibeLens** | Chrome MV3 扩展，仅 localhost/127.0.0.1；Preact+TS+Vite+CRXJS+Zustand+PostCSS+Babel；状态强制、WCAG 对比度、CSS 变量、视觉 diff、选择器锚定批注、File System Access 写回；**零网络请求**；可选 CLI bridge https://github.com/shandar/VibeLens https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/manifest.json | 离线零请求承诺、把 host 权限缩到 localhost、状态强制、选择器锚定批注、无 CLI 的直接写回、轻量 UI | `declarativeNetRequest` 剥离响应头中的 CSP/x-frame-options 来嵌 iframe（主动削弱安全，且只为预览） https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/public/csp-rules.json；Chromium-only 与可选 CLI 双轨带来的维护面 |

---

## 5. 对"保留 / 简化 / 移除 / 重设计"的证据化建议

### 5.1 保留

1. **点选 + 即时 DOM 编辑 + hover 检查 + 多选 + 快捷键**：这是 VisBug 被明确定位的核心，且被多个后来者继承（Onlook、Design Mode、VibeLens）。https://github.com/GoogleChromeLabs/ProjectVisBug https://github.com/onlook-dev/desktop https://github.com/shandar/VibeLens
2. **ISOLATED content script + 显式消息 API**：平台原生隔离最能兼顾"能改 DOM"与"不污染页面 JS"。https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
3. **top layer / popover 作为浮层底座**：避免被页面 z-index 与 overflow 干扰，且语义与无障碍钩子齐全。https://developer.mozilla.org/en-US/docs/Glossary/Top_layer https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
4. **功能检测 + fallback**：新 API 全部 `@supports`/`if (!document.startViewTransition)` 降级，官方示例就是这么写的。https://developer.chrome.com/docs/web-platform/view-transitions https://developer.chrome.com/blog/anchor-positioning-api
5. **reduced-motion 尊重**：WAAPI 文档把暂停/禁用与 `prefers-reduced-motion` 列为无障碍要求。https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API

### 5.2 简化

1. **一套 UI 宿主**：open shadow root + `adoptedStyleSheets`，单 side panel；去掉 popup/sidebar/PiP 多变体（Design Mode 的 Chromium-only 变体就是成本来源）。https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM https://github.com/SandeepBaskaran/design-mode
2. **一种变更记录**：style / text / DOM / comment 统一为 typed record + 单一 undo 栈；不要像 design-mode 那样 token、DOM、comment、undo 各自一套导致 Preview Original 漏回滚（F08/F09）。https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
3. **锚定定位降级**：anchor positioning 只在支持时启用，否则用 rect 计算；规范仍 WD 且语法变更过。https://drafts.csswg.org/css-anchor-position-1/ https://developer.chrome.com/blog/anchor-positioning-api
4. **host 权限最小化**：像 VibeLens 那样默认只覆盖 localhost/127.0.0.1，用 `activeTab` 处理临时页面，而不是 `<all_urls>`。https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/manifest.json https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
5. **构建与体积入账**：一个 Rollup/Vite 产物 + 构建清单，依赖保持 VisBug 级别的小集合。https://raw.githubusercontent.com/GoogleChromeLabs/ProjectVisBug/master/package.json https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/build-inventory.py

### 5.3 移除

1. **远程代码、CDN、eval/new Function**：MV3 硬禁止。https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
2. **Electron 桌面壳、云中继、遥测**：与"离线自包含"目标直接冲突；VibeLens 的零请求是更匹配的基线。https://github.com/shandar/VibeLens
3. **剥离页面 CSP 的 `declarativeNetRequest` 规则**：这是为嵌 iframe 预览付的安全代价，不应进入核心。https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/public/csp-rules.json https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
4. **"npm i visbug"式的假 Web Component 分发**：registry 显示只有 221 字节/2 文件，是事实上的空包。https://registry.npmjs.org/visbug/latest
5. **千条级功能目录与未执行的人工矩阵**：复现成本高且不可信，应以可执行测试为准。https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md

### 5.4 重设计

1. **命中测试与事件链**：以 `composedPath()[0]` 确定真实目标、自定义事件强制 `composed:true`；为 closed shadow root 明确"不可达"状态而不是假装支持。https://developer.mozilla.org/en-US/docs/Web/API/Event/composed https://dom.spec.whatwg.org/#retarget
2. **变更记录导入/回放**：采用 typed schema + CSSOM `setProperty` + 先暂存后原子提交；把 design-mode F01/F02/F07 转成回归用例。https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md
3. **agent 交接格式**：输出结构化补丁/选择器+属性+值，而不是 `innerHTML` 或拼接 CSS 文本；写回走用户授权的 File System Access 句柄或剪贴板。https://developer.mozilla.org/en-US/docs/Web/API/File_System_API https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/src/content/messaging.ts
4. **安全边界清单**：明确"不可信页面 DOM / 导入文件 → 特权面板"、"content script ↔ 后台"、"扩展 ↔ 本地 bridge"等边界，并逐项写对抗测试。https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md https://developer.chrome.com/docs/extensions/develop/concepts/messaging
5. **测试策略**：单测 + Playwright 跨框架 E2E + 配对性能回归 + 安全 fixture；文档区分逻辑测试与浏览器人工验证。https://raw.githubusercontent.com/shandar/VibeLens/main/.github/workflows/ci.yml https://raw.githubusercontent.com/aidenybai/react-grab/main/.github/workflows/test-perf.yml https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md

---

## 6. 证据边界与来源清单

**边界**：本报告没有做任何运行时测量；浏览器支持数字来自 Chrome for Developers 页面在 2026-11-29 抓取时渲染的 compat 数据；组件 star/版本数来自 GitHub API 抓取；npm 体积来自 registry metadata（`dist.unpackedSize`），不等于扩展包最终体积。Chrome 官方 concepts 路径 `.../concepts/content-security-policy` 抓取返回 404，已改用 manifest 参考页 `.../reference/manifest/content-security-policy` 作为一手来源。抓取文本中出现的占位符（如邮箱/人名）未被引用。

**一手来源（按主题）**

- Web Components / Shadow DOM：https://developer.mozilla.org/en-US/docs/Web/API/Web_components ; https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
- 事件与 retargeting：https://developer.mozilla.org/en-US/docs/Web/API/Event/composed ; https://dom.spec.whatwg.org/#retarget
- Popover / top layer：https://developer.mozilla.org/en-US/docs/Web/API/Popover_API ; https://developer.mozilla.org/en-US/docs/Glossary/Top_layer ; https://html.spec.whatwg.org/multipage/popover.html
- View Transitions：https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API ; https://developer.chrome.com/docs/web-platform/view-transitions ; https://drafts.csswg.org/css-view-transitions-1/
- Anchor Positioning：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Anchor_positioning ; https://developer.chrome.com/blog/anchor-positioning-api ; https://drafts.csswg.org/css-anchor-position-1/ ; https://www.w3.org/TR/2026/WD-css-anchor-position-1-20261119/
- Scroll-driven Animations：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Scroll-driven_animations ; https://developer.chrome.com/docs/css-ui/scroll-driven-animations ; https://drafts.csswg.org/scroll-animations-1/
- Web Animations：https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API ; https://drafts.csswg.org/web-animations-1/
- MV3 / content scripts / injection：https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts ; https://developer.chrome.com/docs/extensions/reference/api/scripting ; https://developer.chrome.com/docs/extensions/develop/migrate/improve-security
- CSP / WAR / 生命周期 / 消息 / i18n：https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy ; https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources ; https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle ; https://developer.chrome.com/docs/extensions/develop/concepts/messaging ; https://developer.chrome.com/docs/extensions/reference/api/i18n ; https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP ; https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
- 文件写回：https://developer.mozilla.org/en-US/docs/Web/API/File_System_API
- 项目仓库与源码：https://github.com/GoogleChromeLabs/ProjectVisBug ; https://raw.githubusercontent.com/GoogleChromeLabs/ProjectVisBug/master/package.json ; https://github.com/aidenybai/react-grab ; https://raw.githubusercontent.com/aidenybai/react-grab/main/AGENTS.md ; https://raw.githubusercontent.com/aidenybai/react-grab/main/.github/workflows/test-perf.yml ; https://github.com/onlook-dev/desktop ; https://github.com/SandeepBaskaran/design-mode ; https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/packages/extension/public/manifest.json ; https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/REPORT.md ; https://raw.githubusercontent.com/SandeepBaskaran/design-mode/main/docs/certification/2026-09-21/build-inventory.py ; https://github.com/shandar/VibeLens ; https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/manifest.json ; https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/public/csp-rules.json ; https://raw.githubusercontent.com/shandar/VibeLens/main/packages/extension/src/content/messaging.ts ; https://raw.githubusercontent.com/shandar/VibeLens/main/.github/workflows/ci.yml
- 包元数据：https://registry.npmjs.org/react-grab/latest ; https://registry.npmjs.org/visbug/latest
