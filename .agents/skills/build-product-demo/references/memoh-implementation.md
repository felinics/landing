# Memoh landing 的实现索引

下列路径相对仓库根目录，核对于2027-01-01（Memoh 1.5）。使用前确认当前入口与代码；不要把这份索引当成永久架构约束。

## 两种演示同时存在

| 场景 | 当前入口 | 主要修改位置 |
| --- | --- | --- |
| Computer 四宫格自动动画 | `src/pages/HomePage.vue` → `src/components/computer/ComputerSection.vue` | `src/components/computer/` |
| Hero 内嵌真实前端 | `src/components/HeroShowcase.vue` → `/memoh-demo/index.html` | `demo-app/` 源码与适配器 |

不要直接修生成目录 `public/memoh-demo/assets/`。先查 `package.json` 中的 build/dev 脚本，再重建并验证宿主页面。

## 四宫格动画：可复用机制与边界

- `DemoPlayer.vue`：逻辑画布、统一缩放、动画时钟、起播延迟、循环停顿、暂停、离屏、页面隐藏和 reduced-motion。
- `DemoCursor.vue`：测量目标、文字 Range、坐标换算、弧线动画、取消旧移动、暂停和到位事件。
- `useDemoCheckpoints.ts`：等待必要的到位事件；重播时清理已到位状态。
- `DesktopDemo.vue` / `BuildDemo.vue`：聚焦、输入、发送、工具结果和预览的场景顺序。
- `MemohComposer.vue`：演示焦点、插入符、发送/执行中状态。
- `MemohWindow.vue`：1.5桌面窗口的外壳，用插槽放入会话、右侧面板和弹层；`MemohSidebar.vue`是Bot与会话侧栏。
- `MemohSettings.vue`：设置弹窗，账户设置与单个Bot的设置共用；`BotOverview.vue`是右侧面板的概览页。
- `bots.ts`：四个示例Bot，与内嵌demo一致；头像在`public/demo/bots/`。
- `ToolCallDemo.vue`：按真实消息组件结构简化的过程展示，仍然是模拟组件，不等于完整产品渲染器。
- `computer.css`、`src/locales/{en,zh,ja}.json`：布局、配色、动效与文案。界面文案取自产品的`demo-app/apps/web/messages/*.json`。
- `src/components/proof/`：首页下方的静态卡片，其中定时任务、记忆和Desktop渠道复刻产品界面，配色来自`src/style.css`的`.proof-dark`。

已有尺寸和时序只是这组场景的配置。修改场景后重新量目标，不能把旧坐标和秒数直接挪过去。

## 真实前端沙盒

先读`demo-app/README.md`与`demo-app/UPSTREAM.json`。UPSTREAM记录复制来源及版本，具体值以当前文件为准。

- `demo-app/apps`、`packages`、`patches`、`scripts`是原样复制的产品源码，不在里面直接改。
- `demo-app/demo/`是landing自己的代码：入口`src/main.ts`先替换浏览器能力（`isolate.ts`），再挂载应用（`app.ts`）；`overrides.ts`是对产品源码仅有的几处构建期插入，锚点必须恰好匹配一次。
- `demo-app/mocks/data.ts`、`conversations.ts`、`fixtures.ts`：示例数据、会话脚本、容器与用量等细节。
- `mocks/http.ts`、`socket.ts`、`terminal.ts`、`desktop.ts`：HTTP、聊天与终端通道、远程桌面画面。
- `mocks/scenario.json`：Agent、电脑和文件夹，四宫格动画也读取它。
- `mocks/mock.test.ts`、`demo/overrides.test.ts`：模拟层与插入点的回归测试。

沙盒没有API后端、真实桌面或终端。发送消息会保留草稿并提示，设置页不会打开；未覆盖的读取返回501，不支持的写操作返回403。引用能力前检查当前代码，不把视觉入口当作真实服务承诺。

## 应追踪的产品源码

优先查当前vendor或实际运行的checkout，而不是固定依赖开发者机器上的绝对路径。

| 关注点 | 源码入口（相对`demo-app/apps/web/src/`） |
| --- | --- |
| 用户气泡、助手正文、过程聚合 | `modules/chat/transcript/` |
| 输入框、Agent与模型选择 | `modules/chat/composer-ui/`、`modules/chat/composer/` |
| 侧栏、标题胶囊、窗口外壳 | `application/AppShell.tsx`、`application/shell/` |
| 右侧面板的标签、文件、终端、浏览器、桌面 | `modules/bots/workspace/RightPanelWorkspace.tsx` |
| localhost链接在面板中预览 | `shared/markdown/markdown-links.ts` |
| 应用市场列表、详情与安装弹窗 | `pages/settings/supermarket/` |
| 安装进度 | `shared/app-operations/AppProgressDialog.tsx` |
| 已安装应用、Connector授权 | `modules/bots/settings/AppsConnectorsSettingsPanel.tsx`、`modules/bots/settings/apps/` |
| 颜色、圆角、字号token | `demo-app/packages/ui/src/tokens/tokens.css` |

实际观察过的关键语义：

- 用户气泡和发送按钮的颜色跟随Bot，界面其余部分保持中性；蓝色只用于未读、链接和开关。
- 会话没有标签页，标题是居中的胶囊；标签只出现在右侧面板。新会话没有标题，也不显示右侧面板。
- 桌面以弹层打开，概览页有实时缩略图；文件、终端和浏览器在右侧面板的标签里打开。
- 应用市场和Bot的应用页都在设置弹窗中，安装与Connector授权是两个步骤。
- 连续工具调用聚合成一行摘要，默认收起；执行中显示当前步骤，单条调用不加组标题。

这些是观察索引，不是要求其他产品复制Memoh的交互。

## 参考站点的经验

本次研究了 `https://x.ai/bot` 的功能卡片、公开发布 JS、CSS 和运行 DOM。其演示使用基准尺寸、ResizeObserver 与统一 scale，外层控制留白与裁切。借鉴的是机制和节奏，不是把 Grok 的品牌、卡片配色或模拟应用组件照搬到 Memoh。

历史临时下载文件不随 skill 分发；如需进一步研究，应从当前页面加载的资源重新定位，并区分发布代码与原始源码。

## 验证命令的当前入口

- `npm run test:demo`：沙盒传输和状态回归。
- `npm run build`：当前会构建 pricing、demo、landing，并执行产物检查。
- `pnpm --dir demo-app dev`：单独开发内嵌应用。

先读当前 scripts 再执行。Skill 文档变更无需重建整个应用。不为通过演示检查而修改复制来的产品源码。
