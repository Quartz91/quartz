# Quartz · 个人主页

在原来的星夜 / 樱花玻璃拟态风格上，用**原生 ES Module**重新整理的个人主页。

页面采用「首页卡片 + 模块视图」结构：首页由吸顶导航、Hero 和 7 张模块卡片组成；点击卡片或顶部导航后，模块卡片使用 anime.js 飞出/飞入，顶部吸顶导航可随时返回首页。

## 主要能力

- **首页卡片 + 模块视图**：首页展示全部模块卡片；点击卡片或导航时用 [anime.js](https://animejs.com/) 5.1.0 的 `animate()` 打开模块卡片，支持返回首页、浏览器前进/后退、移动端下拉菜单。
- **主题切换**：深色星夜 + 浅色晨光，使用 `localStorage` 持久化，并支持多标签页同步。
- **Markdown 实验室**：左侧编辑、右侧实时预览，支持标题、强调、删除线、链接、图片、引用、表格、嵌套列表、任务清单与代码块高亮。原始 HTML 会转义，链接协议会过滤 `javascript:` 等危险地址。
- **代码编辑器**：原生高亮覆盖层，支持 HTML / CSS / JavaScript / JSON；有行号、Tab / Shift+Tab 缩进、Enter 自动缩进、复制、下载和按语言自动保存。
- **DeepSeek API 对话**：浏览器只请求本站 `/api/`，服务端使用你的 `DEEPSEEK_API_KEY` 调用 DeepSeek，并按 IP 限制每分钟请求数、每日请求数和每日 token 数。
- **原有功能保留**：打字机、技能条动画、樱花飘落和“下载本页 HTML”。

## 启动

需要 Node.js 20+。

```powershell
# 1. 安装依赖？本项目不需要 npm install

# 2. 配置 API Key
Copy-Item .env.example .env
# 编辑 .env，填入 DEEPSEEK_API_KEY

# 3. 启动（静态站点 + API 一起运行）
node tools/dev-server.mjs
# 或
npm start
```

打开 <http://127.0.0.1:5173>。

如果暂时不填 API Key，页面仍可打开，但 AI 模块会显示“服务端未配置 DEEPSEEK_API_KEY”，发送按钮不可用。

> 站点使用原生 ES Module，不能直接双击 `index.html`。直接打开时页面会显示提示条。

## API 配置

把 `.env.example` 复制成 `.env`，至少设置这一项：

```dotenv
DEEPSEEK_API_KEY=sk-your-key
```

常用配置：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DEEPSEEK_MODEL` | `deepseek-flash` | 默认使用 Flash；也可设为 `deepseek-v4-pro` |
| `DEEPSEEK_THINKING` | `disabled` | 是否开启思考模式；设为 `enabled` 可启用 |
| `DEEPSEEK_API_URL` | `https://api.deepseek.com/chat/completions` | OpenAI 兼容接口地址 |
| `MAX_TOKENS` | `800` | 单次回复最大 token |
| `RATE_LIMIT_PER_MINUTE` | `10` | 每个 IP 每分钟请求数 |
| `RATE_LIMIT_PER_DAY` | `50` | 每个 IP 每日请求数 |
| `DAILY_TOKEN_LIMIT` | `50000` | 每个 IP 每日 token 总数 |
| `MAX_INPUT_CHARS` | `4000` | 单条消息最大字符数 |
| `MAX_TOTAL_CHARS` | `12000` | 单次请求上下文最大字符数 |
| `MAX_HISTORY_MESSAGES` | `12` | 单次请求最多携带的消息条数 |
| `QUOTA_TIMEZONE_OFFSET_MINUTES` | `480` | 每日额度按 UTC+8 切分 |
| `TRUST_PROXY` | `false` | 位于可信反向代理后面时改为 `true` |
| `ALLOWED_ORIGINS` | 空 | 跨域前端来源列表，逗号分隔 |

完整变量和注释见 [.env.example](./.env.example)。

### 关于 IP 限流

- 额度由服务端按 IP 维护，浏览器只能展示剩余额度，不能绕过。
- 默认额度：每分钟 10 次、每天 50 次、每天 50000 tokens。
- 请求失败（DeepSeek 网络错误/认证错误/超时）会退回本次请求次数。
- 内存存储：重启 Node 进程后额度清零；多实例部署需要把 `server/quota.mjs` 替换为 Redis 等共享存储。
- 在 Render / Nginx / 其他反向代理后面部署时，设置 `TRUST_PROXY=true`，否则所有用户都会被识别为同一个代理 IP。

### 部署与静态托管

API 需要 Node 运行环境，**GitHub Pages 只能托管静态文件，不能运行 API**。两种可行方式：

1. **整站部署到 Node 服务**：Render、Railway、VPS、自建服务器等，启动命令使用 `node tools/dev-server.mjs`。
2. **前端静态托管 + API 单独部署**：
   - 静态页面的 [index.html](./index.html) 中把 `<meta name="quartz-api-base" content="">` 改成 API 地址（例如 `https://api.example.com`）；
   - Node 服务上把 `ALLOWED_ORIGINS` 设置为静态站来源（例如 `https://quartz91.github.io`）；
   - 前端会请求 `{API_BASE}/api/usage` 和 `{API_BASE}/api/chat`。

## 目录结构

```text
.
├─ index.html                 页面结构与模块导航
├─ favicon.svg                站点图标
├─ style.css                  样式入口，只负责 @import
├─ script.js                  应用入口，只做模块装配
├─ package.json               dev / start / test 脚本
├─ .env.example               环境变量示例
├─ styles/
│  ├─ tokens.css              深色 / 浅色主题令牌
│  ├─ base.css                重置、背景、排版与 section
│  ├─ components.css          通用按钮、Hero、表单控件、Toast
│  ├─ modules.css             单卡片模块舞台
│  ├─ landing.css             吸顶导航、首页模块卡片、模块视图
│  ├─ labs.css                Markdown 与代码编辑器
│  ├─ ai.css                  AI 对话界面
│  └─ responsive.css          响应式
├─ js/
│  ├─ config.js               API Base 配置
│  ├─ data/samples.js         默认 Markdown / 代码示例
│  ├─ modules/
│  │  ├─ theme.js             主题切换
│  │  ├─ site-header.js       吸顶导航与移动端菜单
│  │  ├─ view-router.js       首页 / 模块视图路由与 anime.js 动画
│  │  ├─ markdown.js          Markdown 解析与渲染
│  │  ├─ highlighter.js       语法高亮器
│  │  ├─ markdown-lab.js      Markdown 交互
│  │  ├─ code-editor.js       代码编辑器
│  │  ├─ ai-chat.js           DeepSeek 对话界面
│  │  ├─ typing.js            打字机
│  │  ├─ skill-bars.js        技能条
│  │  ├─ sakura.js            樱花
│  │  └─ page-download.js     HTML 下载
│  ├─ ui/toast.js             Toast
│  └─ utils/                  存储与剪贴板工具
├─ server/
│  ├─ app.mjs                 静态服务 + API 路由
│  ├─ config.mjs              .env 解析与配置
│  ├─ deepseek.mjs            DeepSeek 请求封装
│  └─ quota.mjs               按 IP 的分钟 / 天 / token 额度
├─ vendor/
│  ├─ anime.esm.min.js        anime.js 5.1.0（MIT）
│  └─ LICENSE-animejs.md
├─ tests/
│  ├─ markdown.test.mjs
│  ├─ config.test.mjs
│  ├─ quota.test.mjs
│  ├─ deepseek.test.mjs
│  └─ server.test.mjs
└─ tools/dev-server.mjs       服务入口
```

## 自定义

- 换主题色：改 `styles/tokens.css` 的 `:root` 与 `:root[data-theme="light"]`。
- 换示例：改 `js/data/samples.js`。
- 加语言：在 `js/modules/highlighter.js` 增加规则集，并在 `js/data/samples.js` 补充语言元数据。
- 改首页卡片：改 [index.html](./index.html) 里的 `.module-card`，样式在 `styles/landing.css`。
- 改卡片飞入动画：改 `js/modules/view-router.js` 里的 `INCOMING` / `OUTGOING`。
- 换 API Key：改 `.env` 后重启服务。

## 测试

```powershell
npm test
```

也可以分别直接运行：

```powershell
node tests/markdown.test.mjs
node tests/config.test.mjs
node tests/quota.test.mjs
node tests/deepseek.test.mjs
node tests/server.test.mjs
```

当前共 24 项测试，范围包括 Markdown 安全渲染、高亮器、环境变量加载、按 IP 额度窗口、DeepSeek 错误映射、API 代理与 CORS。

## 说明

- 除 `vendor/` 中 MIT 许可的 anime.js 外，没有其他第三方前端运行时依赖；后端使用 Node 内置模块。
- API Key 只从服务端环境变量读取，不会下发到浏览器；静态服务会拒绝以点开头的敏感文件（如 `.env`、`.git`）。
- “下载本页 HTML”会写入当前主题和编辑区内容；导出的文件仍按原目录引用 `style.css` 与 `js/` 资源。
- DeepSeek API 调用可能产生费用；按 IP 的请求与 token 额度用于控制用量。
- AI 回复由 DeepSeek 生成，可能有误；对话只保存在当前页面的内存中，刷新即清空。
- 当前的 IP 额度存储在 Node 进程内存中。单进程、单实例可用；如果要水平扩容或跨重启保留额度，请接入 Redis。
