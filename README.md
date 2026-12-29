# Quartz · 个人主页

在原来的星夜 / 樱花玻璃拟态风格上，用 **React 19 + Vite 8** 重写的前端，加上原来的 Node.js API 服务。

页面采用「首页卡片 + 模块视图」结构：首页由吸顶导航、Hero 和 7 张模块卡片组成；点击卡片或顶部导航后，模块卡片使用 anime.js 飞出/飞入，顶部吸顶导航可随时返回首页。

## 主要能力

- **首页卡片 + 模块视图**：首页展示全部模块卡片；点击卡片或导航时用 [anime.js](https://animejs.com/) 5.1.0 的 `animate()` 打开模块卡片，支持返回首页、浏览器前进/后退、移动端下拉菜单。
- **主题切换**：深色星夜 + 浅色晨光，使用 `localStorage` 持久化，并支持多标签页同步。
- **Markdown 实验室**：左侧编辑、右侧实时预览，支持标题、强调、删除线、链接、图片、引用、表格、嵌套列表、任务清单与代码块高亮。原始 HTML 会转义，链接协议会过滤 `javascript:` 等危险地址。
- **代码编辑器**：原生高亮覆盖层，支持 HTML / CSS / JavaScript / JSON；有行号、Tab / Shift+Tab 缩进、Enter 自动缩进、复制、下载和按语言自动保存。
- **DeepSeek API 对话**：浏览器只请求本站 `/api/`，服务端使用你的 `DEEPSEEK_API_KEY` 调用 DeepSeek，并按 IP 限制每分钟请求数、每日请求数和每日 token 数。AI 功能需要先输入访问口令，未解锁时不会调用 DeepSeek。
- **原有功能保留**：打字机、技能条动画、樱花飘落和“下载本页 HTML”静态快照。

## 技术栈

- 前端：React 19、Vite 8、原生 CSS、anime.js
- 后端：Node.js 内置 HTTP 模块，不使用 Express
- 测试：Node 内置 `node:test`

需要 Node.js 20+。

## 开发

先安装依赖并配置 API Key：

```powershell
npm install
Copy-Item .env.example .env
# 编辑 .env，填入 DEEPSEEK_API_KEY 和 ACCESS_PASSWORD
```

开发时要同时启动 Node API 和 Vite：

```powershell
# 终端 1：启动 Node API，默认 127.0.0.1:5173
npm run dev:api

# 终端 2：启动 Vite，默认 127.0.0.1:5174
npm run dev
```

打开 <http://127.0.0.1:5174>。Vite 会把 `/api/` 代理到 Node 的 5173 端口。

如果暂时不填 API Key，登录后 AI 模块会显示“服务端未配置 DEEPSEEK_API_KEY”，发送按钮不可用。
如果没填 `ACCESS_PASSWORD`，AI 模块会显示“AI 访问口令未配置”，并且服务端会关闭 AI 接口。

## 构建与生产运行

先构建前端：

```powershell
npm run build
```

产物在 `dist/`。然后启动 Node：

```powershell
node tools/dev-server.mjs
# 或
npm start
```

Node 会自动发现并托管 `dist/`，同时提供 `/api/`。打开 <http://127.0.0.1:5173>。

如果 `dist/` 不存在，Node 会回退到项目根目录；这种方式只适合调试，生产环境请先运行 `npm run build`。

> 站点使用 Vite 构建和原生 ES Module，不能直接双击根目录的 `index.html`。

## 生产部署（Nginx）

前端构建产物是 `dist/`，**不要把 Nginx 的 `root` 指向项目根目录**，因为根目录里包含源码和 `.env`。例如：

```nginx
server {
    listen 80;
    server_name _;

    root /home/admin/quartz/dist;
    index index.html;

    location ^~ /api/ {
        proxy_pass http://127.0.0.1:5173;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    location / {
        try_files $uri $uri/ =404;
    }

    location ~ /\.(?!well-known) {
        deny all;
        return 404;
    }
}
```

修改后：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

也可以让 Nginx 全部反向代理给 Node（Node 会自动托管 `dist/`）：

```nginx
location / {
    proxy_pass http://127.0.0.1:5173;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 60s;
}
```

生产环境需要：

```dotenv
HOST=127.0.0.1
PORT=5173
TRUST_PROXY=true
ACCESS_PASSWORD=一个足够长的随机口令
```

并确保 Node 以 systemd 等方式常驻运行。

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
| `ACCESS_PASSWORD` | 空 | AI 功能的访问口令；留空会关闭 AI 接口 |
| `ACCESS_SESSION_TTL_HOURS` | `168` | 登录会话有效期，默认 7 天 |
| `SESSION_COOKIE_SECURE` | `false` | 强制会话 Cookie 使用 Secure；HTTPS 下建议开启 |
| `LOGIN_MAX_ATTEMPTS` | `5` | 同一 IP 在窗口期内允许输错的次数 |
| `LOGIN_WINDOW_MINUTES` | `15` | 登录失败次数窗口 |

完整变量和注释见 [.env.example](./.env.example)。

### AI 访问保护

- `/api/chat` 和 `/api/usage` 默认需要登录，登录接口为 `POST /api/login`。
- 登录成功后，服务端签发随机的 **HttpOnly Cookie**，页面 JavaScript 不能读取。
- 登录状态只保存在 Node 进程内存中，重启 Node 后所有人需要重新输入口令；多实例部署需要把会话存储换成 Redis 等共享存储。
- 未配置 `ACCESS_PASSWORD` 时，AI 接口返回 `503 access_not_configured`，不会向后端发起 DeepSeek 请求。
- 同一 IP 连续输错达到 `LOGIN_MAX_ATTEMPTS` 后，会暂时返回 `429 login_rate_limited`。
- HTTPS 部署时，如果 Nginx 设置了 `X-Forwarded-Proto $scheme`，会话 Cookie 会自动加 `Secure`；也可以直接设置 `SESSION_COOKIE_SECURE=true`。
- 当前使用同源 Cookie 鉴权，推荐让前端和 API 通过同一个 Nginx 域名/端口提供。如果前端和 API 分属不同域名，Cookie 鉴权不适用，需要改用其他登录方案。
- 不要把 `ACCESS_PASSWORD` 写进 React 源码、`index.html` 或任何 `VITE_` 变量；这些内容都会进入浏览器。

### 前端和 API 分属不同域名

默认同域名部署，`index.html` 中：

```html
<meta name="quartz-api-base" content="">
```

保持为空即可。如果前端和 API 分域，把 `index.html` 中的 `quartz-api-base` 改成 API 地址后重新构建，并在 API 端设置：

```dotenv
ALLOWED_ORIGINS=https://你的前端域名
```

注意：当前 AI 登录使用同源会话 Cookie。上面的跨域 API 方式与口令登录不兼容；如果必须分域，需要另外改造为跨域会话/Bearer Token 方案。

### 关于 IP 限流

- 额度由服务端按 IP 维护，浏览器只能展示剩余额度，不能绕过。
- 默认额度：每分钟 10 次、每天 50 次、每天 50000 tokens。
- 请求失败（DeepSeek 网络错误/认证错误/超时）会退回本次请求次数。
- 内存存储：重启 Node 进程后额度清零；多实例部署需要把 `server/quota.mjs` 替换为 Redis 等共享存储。
- 在 Nginx 后面部署时必须设置 `TRUST_PROXY=true`，否则所有用户都会被识别成同一个代理 IP。

## 目录结构

```text
.
├─ index.html                 Vite 入口与主题引导
├─ style.css                  样式入口，只负责 @import
├─ public/favicon.svg          站点图标
├─ vite.config.js             React 插件、开发代理和生产构建
├─ package.json               dev / dev:api / build / start / test
├─ .env.example               环境变量示例
├─ src/
│  ├─ main.jsx                React 挂载入口
│  ├─ App.jsx                 页面骨架
│  ├─ data/modules.js         首页卡片与模块元数据
│  ├─ context/                Toast 上下文
│  ├─ hooks/                  useTheme / useViewRouter / useReducedMotion
│  ├─ lib/                    路由、下载、Markdown 内部链接
│  └─ components/
│     ├─ SiteHeader.jsx       吸顶导航
│     ├─ HomeView.jsx         Hero 与模块卡片
│     ├─ ModuleView.jsx       模块视图
│     ├─ Sakura.jsx           樱花装饰
│     ├─ TypingText.jsx       打字机
│     └─ panels/              Markdown、代码编辑器、AI 对话等面板
├─ js/
│  ├─ config.js               API Base 配置
│  ├─ data/samples.js         默认 Markdown / 代码示例
│  ├─ modules/markdown.js     Markdown 解析与渲染（React 与测试共用）
│  ├─ modules/highlighter.js  语法高亮器
│  └─ utils/                  存储与剪贴板工具
├─ styles/                    主题、组件、模块与响应式样式
├─ server/
│  ├─ app.mjs                 静态服务 + API 路由
│  ├─ auth.mjs                访问口令、会话 Cookie 和登录限制
│  ├─ config.mjs              .env 解析与配置
│  ├─ deepseek.mjs            DeepSeek 请求封装
│  └─ quota.mjs               按 IP 的分钟 / 天 / token 额度
├─ tests/                     Node 测试（含鉴权测试）
├─ tools/dev-server.mjs       Node 服务入口
└─ vendor/LICENSE-animejs.md  anime.js MIT 许可证
```

`dist/` 是 `npm run build` 的产物，不提交到仓库。

## 自定义

- 首页卡片和导航：改 `src/data/modules.js`，卡片样式在 `styles/landing.css`。
- 主题色：改 `styles/tokens.css` 的 `:root` 与 `:root[data-theme="light"]`。
- 卡片飞入动画：改 `src/hooks/useViewRouter.js` 里的 `INCOMING` / `OUTGOING`。
- Markdown / 代码示例：改 `js/data/samples.js`。
- 加高亮语言：在 `js/modules/highlighter.js` 增加规则集，并在 `js/data/samples.js` 补充语言元数据。
- AI 界面：改 `src/components/panels/AiPanel.jsx`。
- 换 API Key：改 `.env` 后重启 Node。

## 测试

```powershell
npm test
```

当前共 31 项测试，覆盖 Markdown 安全渲染、高亮器、环境变量加载、按 IP 额度窗口、DeepSeek 错误映射、API 代理、CORS 与 AI 访问口令会话。前端交互还需要浏览器测试。

## 说明

- 前端运行时依赖为 React、React DOM、anime.js；它们都由 Vite 打包，不依赖外部 CDN。后端使用 Node 内置模块。
- API Key 只从服务端环境变量读取，不会下发到浏览器；静态服务会拒绝以点开头的敏感文件（如 `.env`、`.git`）。
- “下载本页 HTML”导出的是当前页面的静态快照，会把 CSS 内联进文件并移除脚本；它用于保存当前显示内容，不再保留 React 交互。
- DeepSeek API 调用可能产生费用；按 IP 的请求与 token 额度用于控制用量。
- AI 回复由 DeepSeek 生成，可能有误；对话只保存在当前页面的内存中，刷新即清空。
- 当前的 IP 额度存储在 Node 进程内存中。单进程、单实例可用；如果要水平扩容或跨重启保留额度，请接入 Redis。
- AI 登录会话也存储在 Node 进程内存中；重启进程或部署多个实例时会要求重新登录，多实例需要共享会话存储。
