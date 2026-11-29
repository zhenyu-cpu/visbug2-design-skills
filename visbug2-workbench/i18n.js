/**
 * VisBug2 workbench i18n.
 * Two supported locales: zh-CN and en. Browser default chooses the locale.
 */

export const SUPPORTED_LOCALES = Object.freeze(['zh-CN', 'en'])
export const DEFAULT_LOCALE = 'zh-CN'

export function normalizeLocale(value) {
  const raw = String(value ?? '').toLowerCase().replace(/_/g, '-')
  if (raw.startsWith('zh')) return 'zh-CN'
  if (raw.startsWith('en')) return 'en'
  return DEFAULT_LOCALE
}

export const DICT = Object.freeze({
  'zh-CN': {
    guides: '对齐与测距',
    guidesDescription: '验证对齐并测量距离',
    guidesInstruction: '悬停显示参考线，点击开始测量，Shift + 点击测多段距离，Esc 清除。',

    inspector: '样式速查',
    inspectorDescription: '查看元素的常用样式',
    inspectorInstruction: '悬停元素查看样式摘要，点击可固定检查。',

    accessibility: '无障碍检查',
    accessibilityDescription: '检查 ARIA 属性与对比度合规',
    accessibilityInstruction: '悬停元素查看角色、ARIA 属性与对比度结果。',

    position: '自由定位',
    positionDescription: '拖动元素到任意位置',
    positionInstruction: '拖动元素改变定位；方向键可微调。',

    margin: '外间距',
    marginDescription: '调整元素外部间距',
    marginInstruction: '方向键增加外间距，Alt + 方向键减小，Cmd/Ctrl + 上下调整四边。',

    padding: '内间距',
    paddingDescription: '调整元素内部间距',
    paddingInstruction: '方向键增加内间距，Alt + 方向键减小，Cmd/Ctrl + 上下调整四边。',

    align: 'Flexbox 对齐',
    alignDescription: '调整 Flexbox 布局',
    alignInstruction: '调整主轴与交叉轴对齐方式，并可改变排列方向。',

    move: '位移',
    moveDescription: '改变元素位置',
    moveInstruction: '方向键移动元素，Shift 加大步长，Alt 反向移动。',

    hueshift: '色相偏移',
    hueshiftDescription: '改变元素色相',
    hueshiftInstruction: '拖动色相控制改变选中元素的颜色。',

    boxshadow: '投影',
    boxshadowDescription: '调整元素投影',
    boxshadowInstruction: '调整投影偏移、模糊与颜色。',

    export: '导出',
    transform3d: '3D 变换',
    font: '字体样式',
    fontDescription: '调整字体大小、字重与行高',
    fontInstruction: '方向键微调字号，组合键调整字重与行高。',

    text: '文本编辑',
    textDescription: '直接编辑页面文本',
    textInstruction: '双击页面上的文本即可编辑。',

    search: '元素搜索',
    searchDescription: '用选择器或命令查找元素',
    searchInstruction: '输入选择器或 /命令 查找元素并执行插件命令。',

    textColor: '文字色',
    bgColor: '背景或填充',
    borderColor: '描边色',
    selectedActions: '选中元素操作',
    bridge: '设计桥',
    bridgeDescription: '导出结构化修改记录并复制给 AI',
    collapseTools: '收起设计工具栏',
    expandTools: '展开设计工具栏',
    designToggleDescription: '收起工具栏；收起后可拖拽圆点重新定位',
    animationTools: '动画检查',
    animationDescription: '检查并控制页面动画',
    animationInspector: '动画检查器',
    noAnimations: '当前元素没有运行中的动画',
    playAnimation: '播放',
    pauseAnimation: '暂停',
    animationTarget: '目标',
    closePanel: '关闭面板',
    copyForAI: '复制给 AI',
    exportForAI: '导出给 AI',
    copyDescription: '把结构化修改记录复制到剪贴板',
    exportDescription: '把结构化修改记录导出为 JSON 文件',
    exportChanges: '导出修改记录',
    copyChanges: '复制给 AI',
    exportHtml: '导出为 HTML',
    changes: '条修改',
    exportInstruction: 'changes 数组可直接映射到原型源码；校验由外部套件完成。',
    briefTitle: 'AI 改动简报',
    briefTarget: '目标',
    briefAnchor: '锚点',
    briefSource: '源码',
    briefVerified: '已验证',
    briefNoChanges: '暂无修改记录',
    briefAnchorStatus: '锚点状态',
  },
  en: {
    guides: 'Guides',
    guidesDescription: 'Verify alignment and measure distances',
    guidesInstruction: 'Hover for guides, click to measure, Shift + click for multiple distances, Esc to clear.',

    inspector: 'Inspect',
    inspectorDescription: 'Inspect the common styles of an element',
    inspectorInstruction: 'Hover an element for a style summary; click to pin the inspection.',

    accessibility: 'Accessibility',
    accessibilityDescription: 'Inspect ARIA attributes and contrast compliance',
    accessibilityInstruction: 'Hover an element to read its role, ARIA attributes and contrast result.',

    position: 'Position',
    positionDescription: 'Grab and position elements anywhere',
    positionInstruction: 'Drag to reposition; arrow keys fine-tune the position.',

    margin: 'Margin',
    marginDescription: 'Adjust spacing outside an element',
    marginInstruction: 'Arrow keys increase margin, Alt + arrow decreases it, Cmd/Ctrl + up/down adjusts all sides.',

    padding: 'Padding',
    paddingDescription: 'Adjust spacing inside an element',
    paddingInstruction: 'Arrow keys increase padding, Alt + arrow decreases it, Cmd/Ctrl + up/down adjusts all sides.',

    align: 'Flex Align',
    alignDescription: 'Adjust flexbox layout features',
    alignInstruction: 'Change main and cross axis alignment and the flex direction.',

    move: 'Move',
    moveDescription: 'Change the position of elements',
    moveInstruction: 'Arrow keys move the element, Shift increases the step, Alt reverses it.',

    hueshift: 'Hue Shift',
    hueshiftDescription: 'Shift the hue of an element',
    hueshiftInstruction: 'Drag the hue control to recolor the selected element.',

    boxshadow: 'Box Shadow',
    export: 'Export',
    transform3d: '3D transform',
    boxshadowDescription: 'Adjust the box shadow of an element',
    boxshadowInstruction: 'Adjust shadow offset, blur and color.',

    font: 'Font',
    fontDescription: 'Adjust font size, weight and line height',
    fontInstruction: 'Arrow keys fine-tune font size; modifier keys adjust weight and line height.',

    text: 'Edit Text',
    textDescription: 'Edit any text on the page',
    textInstruction: 'Double click any text on the page to edit it.',

    search: 'Search',
    searchDescription: 'Find elements by selector or command',
    searchInstruction: 'Type a selector or /command to find elements and run plugin commands.',

    textColor: 'Text',
    bgColor: 'Background or Fill',
    borderColor: 'Border or Stroke',
    selectedActions: 'Selected element actions',
    bridge: 'Design bridge',
    bridgeDescription: 'Export the structured change record and copy it for AI',
    exportChanges: 'Export changes',
    copyChanges: 'Copy for AI',
    copyForAI: 'Copy for AI',
    exportForAI: 'Export for AI',
    collapseTools: 'Collapse design tools',
    expandTools: 'Expand design tools',
    designToggleDescription: 'Collapse the toolbar; drag the dot to reposition it afterwards',
    animationTools: 'Animation inspector',
    animationDescription: 'Inspect and control page animations',
    animationInspector: 'Animation inspector',
    noAnimations: 'No running animations on this element',
    playAnimation: 'Play',
    pauseAnimation: 'Pause',
    animationTarget: 'Target',
    closePanel: 'Close panel',
    copyDescription: 'Copy the structured change record to the clipboard',
    exportDescription: 'Export the structured change record as a JSON file',
    exportHtml: 'Export as HTML',
    changes: 'changes',
    exportInstruction: 'The changes array maps directly to prototype source; validation is handled by the external harness.',
    briefTitle: 'AI change brief',
    briefTarget: 'Target',
    briefAnchor: 'Anchor',
    briefSource: 'Source',
    briefVerified: 'Verified',
    briefNoChanges: 'No changes recorded',
    briefAnchorStatus: 'Anchor status',
  },
})

export function t(locale, key) {
  const table = DICT[normalizeLocale(locale)] ?? DICT[DEFAULT_LOCALE]
  return table[key] ?? key
}

export const REQUIRED_KEYS = Object.freeze(Object.keys(DICT[DEFAULT_LOCALE]))

export function browserLocale() {
  return normalizeLocale(typeof navigator === 'undefined'
    ? DEFAULT_LOCALE
    : navigator.language || navigator.browserLanguage)
}
