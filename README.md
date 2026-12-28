# Quartz · 个人主页

在原来的星夜 / 樱花玻璃拟态风格上，用**原生 ES Module**重新整理了一个零依赖的个人主页。

## 新增能力

- **主题切换**：保持原站深色星夜主题，新增浅色模式；切换结果保存在 `localStorage`，并支持多标签页同步。
- **Markdown 实验室**：左侧编辑、右侧实时预览，支持标题、强调、删除线、链接、图片、引用、表格、嵌套列表、任务清单与代码块高亮。原始 HTML 会被转义，链接协议会过滤 `javascript:` 等危险地址。
- **代码编辑器**：原生实现的高亮覆盖层，支持 HTML / CSS / JavaScript / JSON；支持 Tab / Shift+Tab 缩进、Enter 自动缩进、复制、下载与按语言独立自动保存。
- **AI 对话入口**：DeepSeek 官网链接 `https://www.deepseek.com/`，同时提供一个“先写问题 → 复制 → 打开 DeepSeek”的辅助输入框。本页**不会**伪造内置聊天，也不会代你发送任何内容。
- **原有功能保留**：打字机、技能条动画、樱花飘落和“下载本页 HTML”都还在。

## 运行

站点使用浏览器原生 ES Module，必须通过 HTTP(S) 打开，不能直接双击 `index.html`。

```powershell
# 方式一：项目自带的零依赖静态服务器
node tools/dev-server.mjs

# 方式二
npm run dev

# 方式三：使用 Python
python -m http.server 5173
```

然后访问 <http://127.0.0.1:5173>。

> 如果直接以 `file://` 打开，页面会显示提示条；这是浏览器对本地 ES Module 的限制。

## 目录结构

```text
.
├─ index.html                 页面结构与内容
├─ favicon.svg                站点图标
├─ style.css                  样式入口，只负责 @import
├─ script.js                  应用入口，只做模块装配
├─ package.json               预览 / 测试脚本
├─ styles/
│  ├─ tokens.css              深色 / 浅色主题令牌
│  ├─ base.css                重置、背景、排版与 section
│  ├─ components.css          快捷操作、Hero、按钮、Toast
│  ├─ labs.css                Markdown 与代码编辑器
│  ├─ ai.css                  AI 对话入口
│  └─ responsive.css          响应式
├─ js/
│  ├─ data/samples.js         默认 Markdown / 代码示例
│  ├─ modules/
│  │  ├─ theme.js             主题切换
│  │  ├─ markdown.js          Markdown 解析与渲染
│  │  ├─ highlighter.js       语法高亮器
│  │  ├─ markdown-lab.js      Markdown 交互
│  │  ├─ code-editor.js       代码编辑器
│  │  ├─ ai-chat.js           DeepSeek 跳转与复制
│  │  ├─ typing.js            打字机
│  │  ├─ skill-bars.js        技能条
│  │  ├─ sakura.js            樱花
│  │  └─ page-download.js     HTML 下载
│  ├─ ui/toast.js             Toast
│  └─ utils/                  存储与剪贴板工具
├─ tests/markdown.test.mjs    Markdown 与高亮器测试
└─ tools/dev-server.mjs       本地预览服务器
```

## 改造位置

- 想换主题色：改 `styles/tokens.css` 里的 `:root` 与 `:root[data-theme="light"]`。
- 想换默认示例：改 `js/data/samples.js`。
- 想扩语言：在 `js/modules/highlighter.js` 中增加规则集，并在 `js/data/samples.js` 中补充语言元数据。
- 想改 AI 入口：在 `index.html` 与 `js/modules/ai-chat.js` 中搜索 `deepseek.com`。

## 说明

- 没有构建步骤、没有第三方运行时依赖。
- Markdown 与代码内容会保存在浏览器本地，不会上传。
- “下载本页 HTML”会写入当前主题和编辑区内容；导出的文件仍按原目录引用 `style.css` 与 `js/` 资源，建议和项目一起保存。
- DeepSeek 官网若调整登录或对话入口，以官网实际页面为准。页面会复制问题，但 URL 参数预填并非官方保证能力，因此不依赖它。

## 测试

```powershell
npm test
```

也可以直接运行测试文件：

```powershell
node tests/markdown.test.mjs
```
