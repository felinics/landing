// Long-form guide articles (text + figures + video), keyed by guide slug.
//
// Layout follows a "101" walkthrough: a centered hero, a short intro, the
// full video, then one section per step with a still from the video. Every
// figure carries the timestamp it was taken from, so readers can jump from
// the text straight to that moment in the walkthrough.

import type { GuideLocale } from './guides'

type Localized = Record<GuideLocale, string>

export type ArticleBlock =
  | { type: 'p'; text: Localized }
  | { type: 'list'; items: Localized[] }
  | { type: 'figure'; src: string; alt: Localized; caption: Localized; time?: number }
  | { type: 'code'; label: Localized; text: Localized }
  | { type: 'video' }

export type ArticleSection = {
  id: string
  heading?: Localized
  blocks: ArticleBlock[]
}

export type GuideArticle = {
  date: string
  author: { name: string; role: Localized; url?: string }
  sections: ArticleSection[]
}

const img = (name: string) => `/guides/memoh-101/steps/${name}.jpg`

const memoh101: GuideArticle = {
  date: '2026-12-11',
  author: {
    name: 'Yanbo',
    url: 'https://x.com/yanbo2004',
    role: {
      en: 'Marketing & Developer Relations, Memoh',
      zh: 'Memoh 市场与开发者关系',
      ja: 'Memoh マーケティング & デベロッパーリレーションズ',
    },
  },
  sections: [
    {
      id: 'intro',
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Memoh is an agent with its own computer.',
            zh: 'Memoh 是一个拥有自己电脑的 Agent。',
            ja: 'Memoh は、自分のコンピューターを持つエージェントです。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'Every bot gets a cloud computer: files, a terminal, a browser, and long-term memory. You talk to it like a teammate, in the app or on Telegram, Slack, and WeChat. Close your laptop and it keeps working.',
            zh: '每个 Bot 都有一台云电脑：文件、终端、浏览器，还有长期记忆。你可以像跟同事聊天一样跟它说话，在 App 里，或者在 Telegram、Slack、微信上。合上电脑，它照样在干活。',
            ja: 'Bot にはそれぞれクラウドコンピューターがあります。ファイル、ターミナル、ブラウザ、そして長期メモリ。アプリでも Telegram・Slack・WeChat でも、同僚に話しかけるように頼めます。ノート PC を閉じても、作業は続きます。',
          },
        },
        {
          type: 'p',
          text: {
            en: "I'm Yanbo. I write the docs, record tutorials, and answer questions in the community. This guide goes from sign-up to a scheduled task, one step at a time. If you'd rather watch, the full six-minute walkthrough is right below, and every screenshot links to its moment in the video.",
            zh: '我是 Yanbo，负责写文档、录教程，也在社区里答疑。这篇教程会一步步带你从注册走到第一个定时任务。想直接看视频的话，完整的六分钟演示就在下面；文中每张截图都能跳到视频里对应的时间点。',
            ja: 'Yanbo です。ドキュメントを書き、チュートリアルを録画し、コミュニティで質問に答えています。このガイドでは、登録から定期タスクまでを一歩ずつ進めます。動画で見たい方は、すぐ下に 6 分のウォークスルーがあります。各スクリーンショットから動画の該当箇所へ移動できます。',
          },
        },
        { type: 'video' },
      ],
    },
    {
      id: 'pricing',
      heading: { en: 'What it costs', zh: '价格', ja: '料金' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'The Go plan is $5 a month. It includes 2,500 credits for models, plus 8 CPU cores, 16 GB of memory, and 40 GB of storage shared by all your bots. There is no limit on how many bots you create.',
            zh: 'Go 套餐每月 5 美元，包含 2,500 模型积分，以及所有 Bot 共享的 8 核 CPU、16 GB 内存和 40 GB 存储。Bot 数量不限。',
            ja: 'Go プランは月額 5 ドル。モデル用の 2,500 クレジットに加えて、全 Bot で共有する 8 コア CPU・16 GB メモリ・40 GB ストレージが含まれます。Bot の数に上限はありません。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'For comparison, an on-demand 8-core, 16 GB machine on AWS in Tokyo is about $300 a month.',
            zh: '作为对比，在 AWS 东京按需租一台 8 核 16 GB 的机器，每月大约要 300 美元。',
            ja: '比較すると、AWS 東京リージョンで 8 コア・16 GB のマシンをオンデマンドで借りると、月額およそ 300 ドルです。',
          },
        },
        {
          type: 'figure',
          src: img('pricing'),
          time: 34,
          alt: { en: 'Memoh pricing plans', zh: 'Memoh 价格方案', ja: 'Memoh の料金プラン' },
          caption: { en: 'Plans start at $5 a month', zh: '每月 5 美元起', ja: '月額 5 ドルから' },
        },
      ],
    },
    {
      id: 'install',
      heading: { en: 'Install and sign in', zh: '安装并登录', ja: 'インストールしてサインイン' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Installers are at memoh.ai/download for macOS (Apple Silicon and Intel), Windows, and Linux (.deb, .rpm, and AppImage). You can also skip the install and use the web app at app.memoh.net. Everything stays in sync.',
            zh: '安装包在 memoh.ai/download，支持 macOS（Apple Silicon 和 Intel）、Windows 和 Linux（.deb、.rpm、AppImage）。不想安装也可以直接用网页版 app.memoh.net，两边实时同步。',
            ja: 'インストーラーは memoh.ai/download にあります。macOS（Apple Silicon と Intel）、Windows、Linux（.deb・.rpm・AppImage）に対応しています。インストールせずに Web 版 app.memoh.net を使うこともでき、どちらも同期されます。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'A new account starts with a short setup, and you can add your own API key right there.',
            zh: '新账号会先走一个简短的引导，可以在那一步直接填上你自己的 API Key。',
            ja: '新しいアカウントでは短いセットアップから始まり、その場で自分の API キーも追加できます。',
          },
        },
        {
          type: 'figure',
          src: img('download'),
          time: 83,
          alt: { en: 'Memoh download page', zh: 'Memoh 下载页', ja: 'Memoh のダウンロードページ' },
          caption: { en: 'Pick your platform', zh: '选择你的平台', ja: 'プラットフォームを選ぶ' },
        },
      ],
    },
    {
      id: 'byok',
      heading: { en: 'Bring your own key', zh: '用自己的 API Key', ja: '自分の API キーを使う' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Credits are only spent on the models Memoh provides. Bring your own key for Google, OpenAI, Anthropic, or any other provider, and that usage is billed by your provider, not from your credits.',
            zh: '积分只用于 Memoh 提供的模型。你也可以接入自己的 Google、OpenAI、Anthropic 或任何其他提供方的 Key，这部分用量由提供方直接计费，不扣积分。',
            ja: 'クレジットが消費されるのは Memoh が提供するモデルだけです。Google・OpenAI・Anthropic などの自分のキーを使えば、その利用分はプロバイダーから直接請求され、クレジットは減りません。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'Open Settings → Providers, pick one, and paste your key. Every provider you add is available to all of your bots.',
            zh: '打开 设置 → Providers，选一个提供方，粘贴 Key 即可。添加的每个提供方，所有 Bot 都能用。',
            ja: '設定 → Providers を開き、プロバイダーを選んでキーを貼り付けるだけです。追加したプロバイダーはすべての Bot で使えます。',
          },
        },
        {
          type: 'figure',
          src: img('providers'),
          time: 118,
          alt: { en: 'Provider settings', zh: '提供方设置', ja: 'プロバイダー設定' },
          caption: {
            en: 'Use Memoh models, your own keys, or both',
            zh: '用 Memoh 的模型、自己的 Key，或两者都用',
            ja: 'Memoh のモデル、自分のキー、または両方',
          },
        },
      ],
    },
    {
      id: 'first-chat',
      heading: { en: 'Start a chat', zh: '开始第一次对话', ja: '最初のチャット' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Start a new chat and ask for anything: a task, or a plan. Under the composer you choose who does the work. That is Memoh itself, or an ACP agent like Codex or Claude Code running on the same computer.',
            zh: '新建一个对话，直接提需求：可以是一个任务，也可以是一个计划。输入框下方可以选择谁来干活：Memoh 本身，或者跑在同一台电脑上的 ACP Agent，比如 Codex、Claude Code。',
            ja: '新しいチャットを始めて、タスクでも計画でも何でも頼んでください。入力欄の下で、作業する担当を選べます。Memoh 本体か、同じコンピューターで動く Codex や Claude Code などの ACP エージェントです。',
          },
        },
        {
          type: 'figure',
          src: img('agents'),
          time: 150,
          alt: { en: 'Choosing an agent in the composer', zh: '在输入框选择 Agent', ja: '入力欄でエージェントを選ぶ' },
          caption: { en: 'Memoh, Codex, or Claude Code', zh: 'Memoh、Codex 或 Claude Code', ja: 'Memoh、Codex、Claude Code' },
        },
        {
          type: 'p',
          text: {
            en: 'Be specific, the way you would brief a coworker: what you want back, which sources to use, and where to stop.',
            zh: '像给同事交代工作一样说清楚：要什么结果、用哪些资料、到哪一步停下来等你确认。',
            ja: '同僚に頼むときと同じように具体的に。欲しい結果、使う情報源、どこで止まって確認するかを伝えます。',
          },
        },
        {
          type: 'code',
          label: { en: 'Try this', zh: '试试这句', ja: '試してみる' },
          text: {
            en: 'Clone my Telegram bot repo, install its dependencies with pnpm, and keep it running.\nTell me if it crashes. Remember that this project uses pnpm.',
            zh: '克隆我的 Telegram Bot 仓库，用 pnpm 安装依赖，并让它一直运行。\n如果崩溃了就告诉我。记住：这个项目用 pnpm。',
            ja: '私の Telegram Bot のリポジトリをクローンして、pnpm で依存関係を入れ、動かし続けて。\n落ちたら教えて。このプロジェクトは pnpm を使うことを覚えておいて。',
          },
        },
      ],
    },
    {
      id: 'workspace',
      heading: { en: 'Arrange your workspace', zh: '布置你的工作区', ja: 'ワークスペースを整える' },
      blocks: [
        {
          type: 'p',
          text: {
            en: "Next to the chat you can open the bot's desktop, a terminal, a browser, its tasks, and its schedule. Drag panels wherever you like and resize them. Here, my desktop is running my Telegram bots while I chat.",
            zh: '对话旁边可以打开 Bot 的桌面、终端、浏览器、任务和定时任务面板。面板可以随意拖动、调整大小。图里我一边聊天，一边看着桌面上运行的 Telegram Bot。',
            ja: 'チャットの横に、Bot のデスクトップ、ターミナル、ブラウザ、タスク、スケジュールを開けます。パネルは好きな場所へドラッグしてサイズも変えられます。ここではチャットしながら、デスクトップで Telegram Bot を動かしています。',
          },
        },
        {
          type: 'figure',
          src: img('workspace'),
          time: 171,
          alt: { en: 'Chat with the desktop panel open', zh: '对话与桌面面板', ja: 'チャットとデスクトップパネル' },
          caption: {
            en: 'Chat on the left, the cloud computer on the right',
            zh: '左边是对话，右边是云电脑',
            ja: '左にチャット、右にクラウドコンピューター',
          },
        },
        {
          type: 'p',
          text: {
            en: 'When a site needs a login or a CAPTCHA, take over the desktop, finish that step yourself, and hand it back. The bot never sees your password, and the browser stays signed in for next time.',
            zh: '遇到需要登录或验证码的网站，你可以接管桌面，自己完成那一步再交还给它。Bot 看不到你的密码，浏览器下次也还是登录状态。',
            ja: 'ログインや CAPTCHA が必要なサイトでは、デスクトップを引き継いで自分でその手順を済ませ、また Bot に戻せます。Bot がパスワードを見ることはなく、ブラウザは次回もサインインしたままです。',
          },
        },
      ],
    },
    {
      id: 'settings',
      heading: { en: 'Bot settings', zh: 'Bot 设置', ja: 'Bot の設定' },
      blocks: [
        {
          type: 'p',
          text: {
            en: "A bot's Overview shows its CPU, memory, and storage, plus its MCP servers, agents, apps, and memory. You can adjust its resource limits here, and choose whether it works on its cloud computer or on your own computer.",
            zh: 'Bot 的总览页能看到 CPU、内存和存储，还有 MCP、Agent、应用和记忆。可以在这里调整资源上限，也能选择让它在云电脑上工作，还是在你自己的电脑上工作。',
            ja: 'Bot の概要では、CPU・メモリ・ストレージに加えて、MCP サーバー、エージェント、アプリ、メモリを確認できます。リソースの上限もここで調整でき、クラウドコンピューターで動かすか、自分のコンピューターで動かすかも選べます。',
          },
        },
        {
          type: 'figure',
          src: img('settings'),
          time: 210,
          alt: { en: 'Bot overview with resource usage', zh: 'Bot 总览与资源用量', ja: 'Bot の概要とリソース使用量' },
          caption: { en: 'Status, resources, and usage at a glance', zh: '状态、资源和用量一目了然', ja: '状態・リソース・使用量をひと目で' },
        },
      ],
    },
    {
      id: 'files-memory',
      heading: { en: 'Files and memory', zh: '文件与记忆', ja: 'ファイルとメモリ' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Files is the /data folder of the cloud computer. Your project lives here, and it is still there next session or next week. I uploaded my Telegram bot repo from my laptop, and now it runs on the cloud computer.',
            zh: '「文件」就是云电脑上的 /data 目录。你的项目放在这里，下次对话、下周再来，都还在。我把 Telegram Bot 的仓库从笔记本传了上去，现在它就跑在云电脑上。',
            ja: '「ファイル」はクラウドコンピューターの /data フォルダです。プロジェクトはここに置かれ、次のセッションでも来週でも残っています。私はノート PC から Telegram Bot のリポジトリをアップロードし、今はクラウドコンピューター上で動いています。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'Memory lives here too, as one Markdown file per memory. When I said this project uses pnpm, it was saved. They are plain files, so you can open, download, or rename them like any other file.',
            zh: '记忆也在这里，每条记忆是一个 Markdown 文件。我说过「这个项目用 pnpm」，它已经记下了。这些都是普通文件，可以像其他文件一样打开、下载或重命名。',
            ja: 'メモリもここにあり、1 つのメモリが 1 つの Markdown ファイルです。「このプロジェクトは pnpm を使う」と伝えた内容も保存済み。普通のファイルなので、ほかのファイルと同じように開く・ダウンロードする・名前を変えることができます。',
          },
        },
        {
          type: 'figure',
          src: img('files'),
          time: 259,
          alt: { en: 'The Files panel', zh: '文件面板', ja: 'ファイルパネル' },
          caption: {
            en: 'Everything the bot keeps is a file you can open',
            zh: 'Bot 保存的一切，都是你能打开的文件',
            ja: 'Bot が保存するものはすべて、開けるファイル',
          },
        },
      ],
    },
    {
      id: 'schedule',
      heading: { en: 'Schedule a task', zh: '设置定时任务', ja: '定期タスクを作る' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'In Schedule, click New task. Give it a name and an instruction, then choose when it runs: daily, weekly, or your own cron. To see a result right away, I set mine to every two minutes.',
            zh: '在「定时任务」里点 New task，填上名称和指令，再选运行时间：每天、每周，或自定义 cron。为了马上看到结果，我设成了每两分钟一次。',
            ja: 'スケジュールで New task をクリックし、名前と指示を入力して、実行タイミングを選びます。毎日・毎週・独自の cron から選べます。すぐに結果を見たいので、私は 2 分ごとに設定しました。',
          },
        },
        {
          type: 'figure',
          src: img('schedule'),
          time: 316,
          alt: { en: 'Creating a new scheduled task', zh: '新建定时任务', ja: '新しい定期タスクの作成' },
          caption: { en: 'Name, instruction, and when it runs', zh: '名称、指令和运行时间', ja: '名前・指示・実行タイミング' },
        },
        {
          type: 'p',
          text: {
            en: 'Then pick the model, a run limit, and when you want to hear about it. It can reach you on Telegram or WeChat too. It keeps running with your laptop closed.',
            zh: '接着选模型、运行次数上限，以及什么时候通知你。它也可以通过 Telegram 或微信找你。电脑合上，它也照常运行。',
            ja: '次に、モデル、実行回数の上限、通知のタイミングを選びます。Telegram や WeChat に届けることもできます。ノート PC を閉じても動き続けます。',
          },
        },
        {
          type: 'figure',
          src: img('notify'),
          time: 334,
          alt: { en: 'Model, run limit, and notifications', zh: '模型、次数上限与通知', ja: 'モデル・実行上限・通知' },
          caption: {
            en: 'Choose the model, the run limit, and how it reaches you',
            zh: '选择模型、次数上限和通知方式',
            ja: 'モデル、実行上限、通知方法を選ぶ',
          },
        },
        {
          type: 'p',
          text: {
            en: 'You can also skip the form entirely and just ask in chat:',
            zh: '也可以完全不填表，直接在对话里说：',
            ja: 'フォームを使わず、チャットで頼むだけでも作れます。',
          },
        },
        {
          type: 'code',
          label: { en: 'Or just ask', zh: '或者直接说', ja: 'または頼むだけ' },
          text: {
            en: 'Every weekday at 9:00, check that my Telegram bot is running and summarize\nyesterday\'s errors. Only message me on Telegram if something is wrong.',
            zh: '每个工作日 9:00，检查我的 Telegram Bot 是否在运行，并总结昨天的报错。\n只有出问题时才在 Telegram 上告诉我。',
            ja: '平日の毎朝 9:00 に、Telegram Bot が動いているか確認して、昨日のエラーをまとめて。\n問題があるときだけ Telegram で知らせて。',
          },
        },
      ],
    },
    {
      id: 'next',
      heading: { en: "What's next", zh: '接下来', ja: '次のステップ' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'That is the whole loop: sign up, bring a key if you want, give the bot a real task, check its files and memory, and put it on a schedule. From here:',
            zh: '整个流程就是这样：注册，按需接入自己的 Key，交给 Bot 一个真实任务，看看它的文件和记忆，再把任务定时化。接下来可以看看：',
            ja: 'これで一通りです。登録し、必要なら自分のキーを追加し、Bot に実際のタスクを任せ、ファイルとメモリを確認し、スケジュールに載せる。次はこちら：',
          },
        },
        {
          type: 'list',
          items: [
            {
              en: '[Prompt library](https://docs.memoh.ai/guides/prompts): copy-paste prompts for research, files, the browser, and schedules',
              zh: '[提示词目录](https://docs.memoh.ai/zh/guides/prompts)：研究、文件、浏览器、定时任务的现成提示词',
              ja: '[プロンプト集](https://docs.memoh.ai/ja/guides/prompts)：リサーチ・ファイル・ブラウザ・スケジュール向けのコピペ用プロンプト',
            },
            {
              en: '[Channels](https://docs.memoh.ai/integrations/channels/): reach your bot from Telegram, Slack, Discord, Feishu, WeChat, and more',
              zh: '[渠道](https://docs.memoh.ai/zh/integrations/channels/)：在 Telegram、Slack、Discord、飞书、微信等平台找到你的 Bot',
              ja: '[チャンネル](https://docs.memoh.ai/ja/integrations/channels/)：Telegram・Slack・Discord・Feishu・WeChat などから Bot に話しかける',
            },
            {
              en: '[Help Center](https://memoh.ai/help): plans, credits, and account questions',
              zh: '[帮助中心](https://memoh.ai/help)：套餐、积分与账号问题',
              ja: '[ヘルプセンター](https://memoh.ai/help)：プラン・クレジット・アカウントに関する質問',
            },
          ],
        },
        {
          type: 'p',
          text: {
            en: "In the next video I'll go deeper into Memoh. See you then.",
            zh: '下一期视频我会更深入地讲 Memoh。下次见。',
            ja: '次の動画では、Memoh をさらに深く掘り下げます。またお会いしましょう。',
          },
        },
      ],
    },
  ],
}

const rw = (name: string) => `/guides/real-workflows/steps/${name}.jpg`

const realWorkflows: GuideArticle = {
  date: '2026-12-29',
  author: memoh101.author,
  sections: [
    {
      id: 'intro',
      blocks: [
        {
          type: 'p',
          text: {
            en: 'People often ask what separates an agent cloud computer like Memoh from a regular chatbot.',
            zh: '很多人问我，Memoh 这种 Agent 云电脑，跟普通聊天机器人到底有什么区别？',
            ja: 'Memoh のようなエージェント用クラウドコンピューターは、普通のチャットボットと何が違うのか。よく聞かれる質問です。',
          },
        },
        {
          type: 'p',
          text: {
            en: "Instead of theory, this guide walks through the workflows I've been running for the past few weeks: a flight price monitor, a news trading bot, a shared doc that gets edited for me, and an arrival card that fills itself in. Each one comes with the exact prompt I sent, so you can copy it.",
            zh: '这篇不讲概念，直接拆我这几周真实在跑的几个工作流：机票价格监控、新闻交易 Bot、帮我改飞书文档，还有自动填入境卡。每个案例都附上我发给 Memoh 的原始提示词，可以直接复制。',
            ja: '理屈ではなく、この数週間実際に動かしているワークフローを紹介します。航空券の価格監視、ニュース取引 Bot、共有ドキュメントの編集、入国カードの自動入力。どれも Memoh に送ったプロンプトをそのまま載せているので、コピーして使えます。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'I built all of these on Grok Bot first and later moved them to Memoh. The last section explains why. The full six-minute video is right below, and every screenshot links to its moment in it.',
            zh: '这几个场景我最早都是在 Grok Bot 上搭的，后来才搬到 Memoh，原因放在最后一节。完整的六分钟视频就在下面，文中每张图都能跳到视频里对应的时间点。',
            ja: 'これらは最初 Grok Bot で作り、あとから Memoh に移しました。理由は最後の節で説明します。6 分のフル動画はすぐ下にあり、各スクリーンショットから動画の該当箇所へ移動できます。',
          },
        },
        { type: 'video' },
      ],
    },
    {
      id: 'flight-monitor',
      heading: { en: 'Case 1: A flight price monitor', zh: '案例一：机票价格监控', ja: 'ケース 1：航空券の価格監視' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'My flight monitor bot has been running for weeks. For price tracking, reliable scheduling is everything: you do not want to prompt an AI by hand every single day.',
            zh: '我的机票监控 Bot 已经连续跑了好几周。盯价格这件事，最重要的就是定时可靠：你不会想每天手动去问一遍 AI。',
            ja: '航空券の監視 Bot は何週間も動き続けています。価格の追跡では、確実に定期実行されることがすべてです。毎日手動で AI に聞きたくはありません。',
          },
        },
        {
          type: 'code',
          label: { en: 'The prompt I sent', zh: '我发的提示词', ja: '送ったプロンプト' },
          text: {
            en: 'Monitor round-trip flights from Shanghai to Milan or Paris next February.\nCheck every day at 9 AM and 9 PM. Save prices locally and alert me on Telegram\nwith a booking link if a fare falls below $650 or drops more than 10% from yesterday.',
            zh: '监控明年二月从上海往返米兰或巴黎的机票。\n每天早上 9 点和晚上 9 点各查一次，把价格保存在本地；\n如果票价低于 650 美元，或者比前一天下降超过 10%，就在 Telegram 上提醒我，并附上订票链接。',
            ja: '来年 2 月の上海発ミラノまたはパリ行き往復航空券を監視して。\n毎日 9 時と 21 時にチェックし、価格をローカルに保存。\n650 ドルを下回るか、前日より 10% 以上下がったら、予約リンク付きで Telegram に知らせて。',
          },
        },
        {
          type: 'figure',
          src: rw('flight-prompt'),
          time: 65,
          alt: { en: 'The flight monitor prompt in the composer', zh: '输入框里的机票监控提示词', ja: '入力欄の航空券監視プロンプト' },
          caption: { en: 'One prompt sets up the whole job', zh: '一句提示词就把整件事安排好', ja: 'プロンプト 1 つで全体をセットアップ' },
        },
        {
          type: 'p',
          text: {
            en: 'Once you send that, Memoh sets up the schedule by itself. On cue it wakes up, checks the routes, compares against the saved history, and pings me if there is a drop. Because everything lives on one persistent cloud computer, it never forgets yesterday’s baseline.',
            zh: '发出去之后，Memoh 会自己把定时任务配好。到点它就醒来查航线，跟保存的历史价格对比，有降价就通知我。因为所有东西都在同一台持久化的云电脑上，它不会忘记昨天的基准价。',
            ja: '送信すると、Memoh が自分でスケジュールを設定します。時間になると起きて路線を確認し、保存した履歴と比べ、値下がりがあれば知らせてくれます。すべてが 1 台の永続的なクラウドコンピューターにあるので、昨日の基準価格を忘れません。',
          },
        },
        {
          type: 'figure',
          src: rw('flight-result'),
          time: 76,
          alt: { en: 'The bot reporting the morning fare check', zh: 'Bot 汇报早上的查价结果', ja: '朝の価格チェックを報告する Bot' },
          caption: { en: 'It compares with yesterday and tells me only when it matters', zh: '跟昨天对比，只在值得说的时候才提醒', ja: '前日と比べ、必要なときだけ知らせる' },
        },
      ],
    },
    {
      id: 'news-bot',
      heading: { en: 'Case 2: A news trading bot', zh: '案例二：新闻交易 Bot', ja: 'ケース 2：ニュース取引 Bot' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'This one is more hardcore. It hooks into a live news feed API, scores breaking headlines in real time, and sends trade signals. The biggest risk is downtime. Run it on your laptop and it dies the moment you close the lid. A standard chat UI cannot stay online polling an API around the clock.',
            zh: '这个更硬核一些。它接入实时新闻 API，给突发新闻实时打分，然后推送交易信号。最大的风险是掉线：跑在自己电脑上，合上盖子就停了；普通的聊天界面也没法 24 小时在线轮询 API。',
            ja: 'こちらはもう少し本格的です。リアルタイムのニュースフィード API につなぎ、速報をその場で採点し、取引シグナルを送ります。最大のリスクは停止です。ノート PC で動かすと、ふたを閉じた瞬間に止まります。普通のチャット UI では、24 時間 API をポーリングし続けられません。',
          },
        },
        {
          type: 'figure',
          src: rw('always-on'),
          time: 122,
          alt: { en: 'Laptop off, cloud computer still on', zh: '电脑关着，云电脑还开着', ja: 'ノート PC はオフ、クラウドコンピューターはオン' },
          caption: { en: 'Laptop off, me asleep, the feed still watched', zh: '电脑关了，人睡了，新闻还有人盯着', ja: 'PC を閉じて寝ていても、フィードは監視中' },
        },
        {
          type: 'code',
          label: { en: 'The prompt I sent', zh: '我发的提示词', ja: '送ったプロンプト' },
          text: {
            en: 'Read my scripts and trading notes in /news-bot. Poll the financial news feed\nevery 30 seconds for Fed decisions and major tech earnings. Alert me for scores\nof 8 or higher, archive each signal locally, and keep the listener running 24/7\nwith automatic restarts.',
            zh: '读一下 /news-bot 里我的脚本和交易笔记。每 30 秒轮询一次财经新闻，\n关注美联储决议和大型科技公司财报。评分 8 分及以上就提醒我，\n每条信号都在本地存档，并让监听程序 24 小时运行，挂了自动重启。',
            ja: '/news-bot にあるスクリプトと取引メモを読んで。金融ニュースフィードを\n30 秒ごとにポーリングし、FRB の決定と大手テック企業の決算を追って。\nスコア 8 以上は知らせて、各シグナルをローカルに保存し、\nリスナーは自動再起動つきで 24 時間動かし続けて。',
          },
        },
        {
          type: 'figure',
          src: rw('news-prompt'),
          time: 145,
          alt: { en: 'The news bot prompt in the composer', zh: '输入框里的新闻 Bot 提示词', ja: '入力欄のニュース Bot プロンプト' },
          caption: { en: 'It starts from the scripts and notes already in its files', zh: '它从文件里已有的脚本和笔记开始', ja: 'ファイルにあるスクリプトとメモから始める' },
        },
      ],
    },
    {
      id: 'file-system',
      heading: { en: 'Bring your scripts and memories with you', zh: '把脚本和记忆一起带过来', ja: 'スクリプトとメモリを持ち込む' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'The news bot shows one of my favorite features: Memoh’s file system. I started building it on another agent. When I moved over, I imported the existing automation scripts and my previous conversation memories straight into the bot’s files. Memoh read them and picked up where I left off, with nothing rebuilt from scratch.',
            zh: '新闻 Bot 正好用到了我最喜欢的功能之一：Memoh 的文件系统。这个 Bot 我最早是在另一个 Agent 上搭的，搬过来的时候，我把现成的自动化脚本和之前的对话记忆直接导进了 Bot 的文件里。Memoh 读完就接着往下干，完全不用从零开始。',
            ja: 'ニュース Bot では、私のお気に入りの機能である Memoh のファイルシステムが活きています。この Bot は最初、別のエージェントで作り始めました。移行のとき、既存の自動化スクリプトと過去の会話メモリを Bot のファイルにそのまま取り込みました。Memoh はそれを読んで続きから作業し、ゼロから作り直す必要はありませんでした。',
          },
        },
        {
          type: 'figure',
          src: rw('file-system'),
          time: 176,
          alt: { en: 'Files from other agents moving into Memoh', zh: '其他 Agent 的文件导入 Memoh', ja: '他のエージェントのファイルを Memoh へ' },
          caption: { en: 'Your past context stays portable and ready to use', zh: '过去的上下文可以带着走，随时能用', ja: '過去のコンテキストを持ち運び、すぐ使える' },
        },
        {
          type: 'p',
          text: {
            en: 'Going forward, I also have it log every trading signal into the files for easy review. If you have memories in another agent, import them: they are plain files here, and the bot can use them right away.',
            zh: '之后每一条交易信号，我也让它直接记到文件里，方便回看。如果你在别的 Agent 里攒了记忆，建议导进来：在这里它们就是普通文件，Bot 马上能用。',
            ja: '今後は、すべての取引シグナルもファイルに記録させて、あとで見返せるようにしています。別のエージェントにメモリがあるなら、取り込んでください。ここでは普通のファイルなので、Bot がすぐに使えます。',
          },
        },
      ],
    },
    {
      id: 'docs',
      heading: { en: 'Case 3: Edit a Feishu or Lark doc', zh: '案例三：一句话改飞书文档', ja: 'ケース 3：Feishu / Lark ドキュメントの編集' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'This is my favorite for day-to-day work. Normally, getting an AI to edit a Feishu or Lark doc is a headache: register an app, wrestle with CLIs, configure OAuth scopes, and debug API permissions. With Memoh I skip all of that and drop the doc link and my instructions into the chat.',
            zh: '这是我日常工作里最喜欢的一个。平时想让 AI 改飞书文档很头疼：要注册应用、折腾 CLI、配 OAuth 权限、调 API。用 Memoh 我把这些全跳过，直接把文档链接和要求丢进对话。',
            ja: '日々の仕事でいちばん気に入っている使い方です。普通、AI に Feishu / Lark のドキュメントを編集させるのは面倒です。アプリを登録し、CLI と格闘し、OAuth スコープを設定し、API 権限をデバッグする必要があります。Memoh ではそれを全部飛ばして、ドキュメントのリンクと指示をチャットに入れるだけです。',
          },
        },
        {
          type: 'code',
          label: { en: 'The prompt I sent', zh: '我发的提示词', ja: '送ったプロンプト' },
          text: {
            en: 'Open the roadmap in Feishu directly, without setting up a CLI or API.\nIn "Weekly Progress", mark payment restoration as "Completed", add\n"Now live on Memoh Pay powered by Stripe", and polish the English paragraph below it.\nSave the document.',
            zh: '直接在飞书里打开路线图，不要配置 CLI 或 API。\n在「Weekly Progress」里把支付恢复标记为「Completed」，\n加上一句「Now live on Memoh Pay powered by Stripe」，再润色它下面那段英文。\n保存文档。',
            ja: 'CLI や API を設定せずに、Feishu でロードマップを直接開いて。\n「Weekly Progress」で決済の復旧を「Completed」にし、\n「Now live on Memoh Pay powered by Stripe」を追加して、その下の英語の段落を整えて。\nドキュメントを保存して。',
          },
        },
        {
          type: 'figure',
          src: rw('doc-result'),
          time: 211,
          alt: { en: 'The bot editing a Feishu doc in its browser', zh: 'Bot 在浏览器里修改飞书文档', ja: 'ブラウザで Feishu ドキュメントを編集する Bot' },
          caption: { en: 'It opens the page, finds the section, edits, and saves', zh: '打开页面，找到位置，修改，保存', ja: 'ページを開き、該当箇所を見つけ、編集して保存' },
        },
        {
          type: 'p',
          text: {
            en: 'This works because the bot lives inside a full cloud computer with a real browser. It opens the page the way you would.',
            zh: '能这么做，是因为 Bot 住在一台完整的云电脑里，有真正的浏览器。它打开页面的方式跟你一样。',
            ja: 'これができるのは、Bot が本物のブラウザを備えた完全なクラウドコンピューターの中にいるからです。あなたと同じようにページを開きます。',
          },
        },
      ],
    },
    {
      id: 'arrival-card',
      heading: { en: 'Side case: Fill in an arrival card', zh: 'Side case：自动填入境卡', ja: 'サイドケース：入国カードの自動入力' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Typing out your passport number, flight details, and hotel address every time you fly is tedious. I keep that information in my bot’s files, so I only drop the arrival card link in the chat.',
            zh: '每次出国都要手敲护照号、航班信息和酒店地址，很烦。这些信息我存在 Bot 的文件里，所以只要把入境卡链接丢进对话就行。',
            ja: '飛行機に乗るたびにパスポート番号、フライト情報、ホテルの住所を入力するのは面倒です。その情報は Bot のファイルに置いてあるので、入国カードのリンクをチャットに入れるだけです。',
          },
        },
        {
          type: 'code',
          label: { en: 'The prompt I sent', zh: '我发的提示词', ja: '送ったプロンプト' },
          text: {
            en: 'Open https://e-arrival.example/apply and fill out my digital arrival card using\nthe passport, flight and hotel details stored on my cloud computer. Send a\nscreenshot for review and wait for my confirmation before submitting.',
            zh: '打开 https://e-arrival.example/apply，用我云电脑里存的护照、航班和酒店信息\n填好电子入境卡。发一张截图给我检查，等我确认之后再提交。',
            ja: 'https://e-arrival.example/apply を開き、クラウドコンピューターに保存してある\nパスポート・フライト・ホテルの情報でデジタル入国カードを入力して。\n確認用にスクリーンショットを送り、私の確認を待ってから送信して。',
          },
        },
        {
          type: 'figure',
          src: rw('card-result'),
          time: 241,
          alt: { en: 'The filled-in arrival card waiting for review', zh: '填好的入境卡等待确认', ja: '入力済みの入国カードと確認待ち' },
          caption: { en: 'Every field filled in, nothing submitted until I say so', zh: '每一栏都填好了，我确认之前不会提交', ja: 'すべて入力済み。確認するまで送信しない' },
        },
      ],
    },
    {
      id: 'privacy',
      heading: { en: 'What about privacy?', zh: '隐私怎么办？', ja: 'プライバシーは？' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'That is the point of a dedicated cloud computer. Your passport and travel details stay in your own private environment instead of being handed to a random third-party form filler. You get the automation without giving up your privacy.',
            zh: '这正是专属云电脑的意义。护照和行程信息留在你自己的私有环境里，不用交给来路不明的第三方填表工具。既能自动填表，隐私也还在自己手里。',
            ja: 'それこそが専用のクラウドコンピューターの意味です。パスポートや旅程の情報は、見知らぬサードパーティのフォーム入力ツールに渡すのではなく、自分のプライベートな環境に残ります。プライバシーを手放さずに自動化できます。',
          },
        },
        {
          type: 'figure',
          src: rw('privacy'),
          time: 266,
          alt: { en: 'Sensitive files stay in your private environment', zh: '敏感文件留在你的私有环境里', ja: '機密ファイルはプライベート環境に残る' },
          caption: { en: 'Sensitive files stay where they are', zh: '敏感文件留在原地', ja: '機密ファイルはその場に残る' },
        },
      ],
    },
    {
      id: 'why-switched',
      heading: { en: 'Why I switched', zh: '为什么换到 Memoh', ja: '乗り換えた理由' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Grok Bot is a great product, but it could not meet two of my needs: bringing my own keys, and cost.',
            zh: 'Grok Bot 当然是很好的产品，但有两个需求它满足不了：自带 API Key，还有价格。',
            ja: 'Grok Bot はもちろん良いプロダクトですが、私の 2 つのニーズには合いませんでした。自分の API キーを使うことと、コストです。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'Different tasks call for different models. For backend scripts or complex logic I might want Claude. For writing I prefer Gemini, and the script for this video was written with it. For high-frequency polling like flight checks or news filtering, a lightweight model is plenty. Memoh lets you plug in your own API keys and switch models per task, with no vendor lock-in.',
            zh: '不同任务需要的模型完全不一样。写后台脚本、改复杂逻辑，我可能想用 Claude；写作我更喜欢 Gemini，这期视频的稿子就是用它写的；机票监控、新闻初筛这种高频轮询，用轻量模型就够了。Memoh 可以直接填自己的 API Key，按任务自由切换模型，不会被一家厂商锁死。',
            ja: 'タスクによって必要なモデルは違います。バックエンドのスクリプトや複雑なロジックには Claude を使いたいことがあります。文章には Gemini が好みで、この動画の台本もそれで書きました。航空券のチェックやニュースのふるい分けのような高頻度のポーリングなら、軽量モデルで十分です。Memoh では自分の API キーを入れて、タスクごとにモデルを切り替えられます。ベンダーロックインはありません。',
          },
        },
        {
          type: 'figure',
          src: rw('models'),
          time: 301,
          alt: { en: 'Choosing a model per task', zh: '按任务选择模型', ja: 'タスクごとにモデルを選ぶ' },
          caption: { en: 'Pick the model that fits the task', zh: '按任务选合适的模型', ja: 'タスクに合ったモデルを選ぶ' },
        },
        {
          type: 'p',
          text: {
            en: 'If you only chat now and then, you might not notice the cost. Once you run always-on bots and recurring schedules, it adds up fast. Memoh’s Go plan is $5 a month for the cloud computer, and usage on your own keys is billed by your provider, which makes long-running automation much more affordable.',
            zh: '如果只是偶尔聊两句，可能感觉不出来。但一旦跑起 24 小时在线的 Bot 和定时任务，费用涨得很快。Memoh 的 Go 套餐每月 5 美元就有云电脑，自己 Key 的用量由提供方直接计费，长期自动化的成本会低很多。',
            ja: 'たまにチャットするだけなら、コストは気にならないかもしれません。常時稼働の Bot や定期タスクを動かし始めると、すぐに膨らみます。Memoh の Go プランは月額 5 ドルでクラウドコンピューターが使え、自分のキーの利用分はプロバイダーから直接請求されるので、長時間の自動化がずっと手頃になります。',
          },
        },
      ],
    },
    {
      id: 'next',
      heading: { en: 'Try it yourself', zh: '自己试试', ja: '試してみる' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'If you want an AI that does more than chat, one that runs schedules, monitors APIs around the clock, manages your files, edits your docs, and fills out forms, give Memoh a try. We want to keep you out of settings and menus: a single prompt should be all it takes.',
            zh: '如果你想要的 AI 不只是聊天，而是能跑定时任务、24 小时盯 API、管理文件、动手改文档、甚至帮你填表，可以试试 Memoh。我们希望你尽量不用碰繁琐的设置和菜单：一句提示词就能把事情办完。',
            ja: 'チャットだけでなく、定期タスクを実行し、24 時間 API を監視し、ファイルを管理し、ドキュメントを編集し、フォームまで入力してくれる AI が欲しいなら、Memoh を試してください。設定やメニューに触れずに済むようにしたいと考えています。プロンプト 1 つで足りるはずです。',
          },
        },
        {
          type: 'figure',
          src: rw('examples'),
          time: 366,
          alt: { en: 'A ready-to-use prompt in the composer', zh: '输入框里的现成提示词', ja: '入力欄のすぐ使えるプロンプト' },
          caption: { en: 'Copy a prompt, change the details, send', zh: '复制提示词，改掉细节，发送', ja: 'プロンプトをコピーし、詳細を変えて送信' },
        },
        {
          type: 'list',
          items: [
            {
              en: '[Memoh 101](https://memoh.ai/guides/memoh-101): from sign-up to your first scheduled task',
              zh: '[Memoh 101](https://memoh.ai/guides/memoh-101)：从注册到第一个定时任务',
              ja: '[Memoh 101](https://memoh.ai/guides/memoh-101)：登録から最初の定期タスクまで',
            },
            {
              en: '[Prompt library](https://docs.memoh.ai/guides/prompts): copy-paste prompts for research, files, the browser, and schedules',
              zh: '[提示词目录](https://docs.memoh.ai/zh/guides/prompts)：研究、文件、浏览器、定时任务的现成提示词',
              ja: '[プロンプト集](https://docs.memoh.ai/ja/guides/prompts)：リサーチ・ファイル・ブラウザ・スケジュール向けのコピペ用プロンプト',
            },
            {
              en: '[Help Center](https://memoh.ai/help): plans, credits, and account questions',
              zh: '[帮助中心](https://memoh.ai/help)：套餐、积分与账号问题',
              ja: '[ヘルプセンター](https://memoh.ai/help)：プラン・クレジット・アカウントに関する質問',
            },
          ],
        },
      ],
    },
  ],
}

const tour = (name: string) => `/guides/memoh-1-5-tour/steps/${name}.jpg`

const memoh15Tour: GuideArticle = {
  date: '2026-12-30',
  author: memoh101.author,
  sections: [
    {
      id: 'intro',
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Memoh 1.5 looks different from 1.0. If you used 1.0, this guide shows where everything went.',
            zh: 'Memoh 1.5 的界面和 1.0 不一样了。如果你用过 1.0，这篇带你看看各项功能现在在哪里。',
            ja: 'Memoh 1.5 は 1.0 と見た目が変わりました。1.0 を使っていた方に、それぞれの機能がどこへ移ったかを案内します。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'The four-minute video is right below, and every screenshot links to its moment in it.',
            zh: '四分钟的视频就在下面，文中每张截图都能跳到视频里对应的时间点。',
            ja: '4 分の動画はすぐ下にあり、各スクリーンショットから動画の該当箇所へ移動できます。',
          },
        },
        { type: 'video' },
      ],
    },
    {
      id: 'layout',
      heading: { en: 'One window instead of a top bar', zh: '顶部标签栏没了，都在一个窗口里', ja: 'トップバーの代わりに 1 つのウィンドウ' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'In 1.0 you switched pages at the top: Chat, Files, Schedule, and Supermarket. In 1.5 that bar is gone, and everything is in one window: bots and sessions on the left, the conversation in the middle, and the bot itself on the right, with its computer, its setup, and its usage.',
            zh: '在 1.0 里，你通过顶部的标签切换页面：聊天、文件、定时任务和 Supermarket。在 1.5 中，这排标签取消了，所有内容都在一个窗口里：左边是 Bot 和会话，中间是对话内容，右边是 Bot 本身，包括它的云电脑、设置和用量。',
            ja: '1.0 では上部でページを切り替えていました。チャット、ファイル、スケジュール、Supermarket です。1.5 ではそのバーがなくなり、すべてが 1 つのウィンドウに収まります。左に Bot とセッション、中央に会話、右に Bot 自身（コンピューター、設定、使用量）です。',
          },
        },
        {
          type: 'figure',
          src: tour('layout'),
          time: 41,
          alt: { en: 'The 1.5 window with three columns', zh: '1.5 的三栏窗口', ja: '3 カラムの 1.5 ウィンドウ' },
          caption: { en: 'Bots and sessions, the conversation, and the bot page', zh: 'Bot 和会话、对话内容、Bot 页面', ja: 'Bot とセッション、会話、Bot ページ' },
        },
      ],
    },
    {
      id: 'lists',
      heading: { en: 'Two lists on the left', zh: '左侧分成两个列表', ja: '左側は 2 つのリスト' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'On top are your bots, each with its face, its name, and its last message. Sort them into groups when you have many.',
            zh: '上方是你的 Bot，每个都显示形象、名字和最近一条消息。Bot 较多时，可以把它们分组整理。',
            ja: '上には Bot が並び、それぞれの顔、名前、最新メッセージが表示されます。数が多いときはグループに分けられます。',
          },
        },
        {
          type: 'p',
          text: {
            en: 'Below are your sessions from every bot in one place. Pin the ones you need, and use Group and Sort to arrange the rest. A dot on the right means unread.',
            zh: '下方集中展示所有 Bot 的会话。常用的会话可以置顶，其余的用分组和排序来整理。右侧的小圆点表示有未读内容。',
            ja: '下には、すべての Bot のセッションがまとめて表示されます。よく使うものはピン留めし、残りはグループと並べ替えで整理します。右側の点は未読を表します。',
          },
        },
        {
          type: 'figure',
          src: tour('lists'),
          time: 62,
          alt: { en: 'The bot list above the session list', zh: 'Bot 列表在会话列表上方', ja: 'セッション一覧の上にある Bot 一覧' },
          caption: { en: 'Bots on top, sessions below', zh: '上面是 Bot，下面是会话', ja: '上に Bot、下にセッション' },
        },
      ],
    },
    {
      id: 'schedule',
      heading: { en: 'Scheduled tasks come into your sessions', zh: '定时任务进了会话', ja: '定期タスクはセッションの中へ' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'In 1.0, scheduled tasks lived on their own tab. In 1.5 they come into your sessions. Create one by asking the bot in chat, or in that bot’s settings, under Schedule.',
            zh: '在 1.0 里，定时任务有自己单独的标签页。在 1.5 中，它们进到了会话里。你可以直接在聊天中让 Bot 创建任务，也可以在这个 Bot 的设置里，从「定时任务」新建。',
            ja: '1.0 では定期タスクは専用のタブにありました。1.5 ではセッションの中に入ります。チャットで Bot に頼んで作るか、その Bot の設定の「スケジュール」から作成します。',
          },
        },
        {
          type: 'figure',
          src: tour('new-task'),
          time: 80,
          alt: { en: 'The New task button in bot settings', zh: 'Bot 设置里的新建任务按钮', ja: 'Bot 設定の新規タスクボタン' },
          caption: { en: 'New task, in the bot’s settings', zh: '在 Bot 设置里新建任务', ja: 'Bot の設定から新規タスク' },
        },
        {
          type: 'p',
          text: {
            en: 'Every run shows up in the session list as a scheduled task. You can also let a task keep running inside one session you choose. Too many runs? Group by type and fold them away.',
            zh: '每次运行都会作为定时任务出现在会话列表中。你也可以让任务一直在你指定的同一个会话里运行。运行记录太多的话，按类型分组，再把它们折叠起来。',
            ja: '実行のたびに、定期タスクとしてセッション一覧に表示されます。指定した 1 つのセッションの中で実行し続けることもできます。実行が多すぎるときは、種類でグループ化して折りたためます。',
          },
        },
        {
          type: 'figure',
          src: tour('runs'),
          time: 86,
          alt: { en: 'Scheduled runs in the session list', zh: '会话列表里的定时运行', ja: 'セッション一覧の定期実行' },
          caption: { en: 'Each run is a session', zh: '每次运行都是一个会话', ja: '実行ごとに 1 つのセッション' },
        },
        {
          type: 'p',
          text: {
            en: 'Open a run, and the calendar button shows the task history. By default, the bot notifies you only when a run needs you.',
            zh: '打开某一次运行，点日历按钮可以看到这个任务的执行记录。默认情况下，只有任务需要你介入时，Bot 才会通知你。',
            ja: '実行を開くと、カレンダーボタンからそのタスクの履歴を確認できます。既定では、あなたの対応が必要なときだけ Bot が通知します。',
          },
        },
      ],
    },
    {
      id: 'new-bot',
      heading: { en: 'A face and a computer for every bot', zh: '每个 Bot 都有自己的形象和电脑', ja: 'Bot ごとに顔とコンピューター' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'In 1.5, every bot gets a face. Pick a shape and a color, then add a mouth and something to wear on its head. Or press Random until one feels right.',
            zh: '在 1.5 中，每个 Bot 都有自己的面孔。先选外形和颜色，再加上嘴巴和头上的装饰。也可以一直点随机，直到出现你喜欢的样子。',
            ja: '1.5 では、すべての Bot に顔があります。形と色を選び、口と頭の飾りを加えます。気に入るまで「ランダム」を押してもかまいません。',
          },
        },
        {
          type: 'figure',
          src: tour('face'),
          time: 118,
          alt: { en: 'The face editor in the New Bot window', zh: '新建 Bot 窗口里的形象编辑', ja: '新規 Bot ウィンドウの顔エディター' },
          caption: { en: 'Look, Face, and Extras', zh: '外形、表情和配饰', ja: '外見・顔・アクセサリー' },
        },
        {
          type: 'p',
          text: {
            en: 'Next, in the same New Bot window, you set up its computer: its size, how much disk, and which model it uses by default. Each bot gets its own.',
            zh: '接着，在同一个新建 Bot 窗口里设置它的电脑：计算规格、磁盘容量，以及默认使用的模型。每个 Bot 都有自己独立的配置。',
            ja: '続いて、同じ新規 Bot ウィンドウでコンピューターを設定します。スペック、ディスク容量、既定のモデルです。Bot ごとに個別の設定になります。',
          },
        },
        {
          type: 'figure',
          src: tour('computer'),
          time: 139,
          alt: { en: 'Computer settings in the New Bot window', zh: '新建 Bot 窗口里的电脑设置', ja: '新規 Bot ウィンドウのコンピューター設定' },
          caption: { en: 'Compute, disk size, and default model', zh: '计算规格、磁盘容量和默认模型', ja: 'スペック、ディスク容量、既定のモデル' },
        },
        {
          type: 'p',
          text: {
            en: 'When you start a new chat, you pick which bot takes the task. Your message bubbles and the Send button take the bot’s color too, so you always know which bot you are talking to.',
            zh: '新建对话时，你可以选择由哪个 Bot 来执行任务。消息气泡和发送按钮也会采用这个 Bot 的颜色，所以你始终知道自己在跟哪个 Bot 说话。',
            ja: '新しいチャットを始めるとき、どの Bot に任せるかを選びます。メッセージの吹き出しと送信ボタンもその Bot の色になるので、どの Bot と話しているかがいつでも分かります。',
          },
        },
        {
          type: 'figure',
          src: tour('accent'),
          time: 145,
          alt: { en: 'A new chat with the new bot', zh: '和新 Bot 的新对话', ja: '新しい Bot との新規チャット' },
          caption: { en: 'The chat takes the bot’s color', zh: '对话会跟着 Bot 的颜色走', ja: 'チャットは Bot の色に合わせて変わる' },
        },
      ],
    },
    {
      id: 'bot-settings',
      heading: { en: 'Where Bot Settings went', zh: 'Bot 设置搬到哪了', ja: 'Bot 設定の移動先' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'In 1.0, Bot Settings was a full page with a row of tabs. In 1.5 it is a window that opens over your chat. There are three ways in:',
            zh: '在 1.0 里，Bot 设置是一个带一排标签的完整页面。在 1.5 中，它以窗口形式在聊天上方打开。入口有三个：',
            ja: '1.0 では、Bot 設定はタブが並ぶ 1 ページでした。1.5 ではチャットの上に開くウィンドウです。入り口は 3 つあります。',
          },
        },
        {
          type: 'list',
          items: [
            { en: 'Right-click a bot and choose Bot Settings', zh: '右键点击 Bot，选择 Bot 设置', ja: 'Bot を右クリックして「Bot 設定」を選ぶ' },
            { en: 'Click the title at the top of the chat', zh: '点击聊天顶部的标题', ja: 'チャット上部のタイトルをクリックする' },
            { en: 'Use the gear above the bot page', zh: '点击 Bot 页面上方的齿轮按钮', ja: 'Bot ページ上の歯車を使う' },
          ],
        },
        {
          type: 'figure',
          src: tour('settings-menu'),
          time: 163,
          alt: { en: 'The right-click menu on a bot', zh: 'Bot 的右键菜单', ja: 'Bot の右クリックメニュー' },
          caption: { en: 'Right-click a bot: Move to, Rename, Bot settings', zh: '右键点击 Bot：移动、重命名、Bot 设置', ja: 'Bot を右クリック：移動、名前の変更、Bot 設定' },
        },
        {
          type: 'p',
          text: {
            en: 'The sections are on the left: Model, Channels, MCP, Agents, Skills, Apps, Memory, Computer, and more. Scheduled tasks are here too, with hooks right below them. What used to be General is now under Advanced.',
            zh: '各个分区在左侧：模型、渠道、MCP、Agent、Skills、应用、记忆、电脑等等。定时任务也在这里，Hooks 就在它下面。原来的「通用」现在归到了「高级」里。',
            ja: 'セクションは左側にあります。モデル、チャンネル、MCP、エージェント、Skills、アプリ、メモリ、コンピューターなどです。定期タスクもここにあり、そのすぐ下にフックがあります。以前の「一般」は「詳細」に入りました。',
          },
        },
        {
          type: 'figure',
          src: tour('settings'),
          time: 178,
          alt: { en: 'The Bot Settings window', zh: 'Bot 设置窗口', ja: 'Bot 設定ウィンドウ' },
          caption: { en: 'Settings open over the chat', zh: '设置在聊天上方打开', ja: '設定はチャットの上に開く' },
        },
      ],
    },
    {
      id: 'more-moves',
      heading: { en: 'A few more moves', zh: '还有几处位置调整', ja: 'そのほかの移動' },
      blocks: [
        {
          type: 'p',
          text: {
            en: 'Files left the top bar. Press the plus on the right for a new tab. From there, open Files, Terminal, Browser, or your cloud computer’s desktop. Sub-sessions are listed there too: the work your bot handed to sub-agents.',
            zh: '文件不在顶部了。点击右侧的加号，打开一个新标签页，从那里可以打开文件、终端、浏览器，或者云电脑桌面。子会话也列在那里，它们是 Bot 交给子智能体处理的工作。',
            ja: 'ファイルはトップバーからなくなりました。右側のプラスを押すと新しいタブが開き、そこからファイル、ターミナル、ブラウザ、クラウドコンピューターのデスクトップを開けます。サブセッション、つまり Bot がサブエージェントに任せた作業もそこに並びます。',
          },
        },
        {
          type: 'figure',
          src: tour('new-tab'),
          time: 207,
          alt: { en: 'The new tab page on the right', zh: '右侧的新标签页', ja: '右側の新しいタブページ' },
          caption: { en: 'Open files, Terminal, Browser, Desktop, and sub-sessions', zh: '打开文件、终端、浏览器、桌面，以及子会话', ja: 'ファイル、ターミナル、ブラウザ、デスクトップ、サブセッション' },
        },
        {
          type: 'p',
          text: {
            en: 'The desktop is on the bot page as well. Click it to watch or take over. Usage is on that page too, bot by bot. Theme and language are in the account menu, bottom left.',
            zh: 'Bot 页面上也有桌面入口，点一下就可以观看或接管。页面上还会显示每个 Bot 各自的用量。主题和语言设置在左下角的账户菜单里。',
            ja: 'デスクトップは Bot ページにもあります。クリックすると、様子を見たり操作を引き継いだりできます。使用量も同じページに Bot ごとに表示されます。テーマと言語は左下のアカウントメニューにあります。',
          },
        },
        {
          type: 'figure',
          src: tour('bot-page'),
          time: 201,
          alt: { en: 'The bot page with desktop and usage', zh: '带桌面和用量的 Bot 页面', ja: 'デスクトップと使用量のある Bot ページ' },
          caption: { en: 'Desktop, configuration, and usage on the bot page', zh: 'Bot 页面上的桌面、配置和用量', ja: 'Bot ページのデスクトップ、設定、使用量' },
        },
      ],
    },
    {
      id: 'lookup',
      heading: { en: 'Quick lookup: 1.0 to 1.5', zh: '速查：从 1.0 到 1.5', ja: '早見表：1.0 から 1.5 へ' },
      blocks: [
        {
          type: 'list',
          items: [
            { en: 'Top bar (Chat, Files, Schedule, Supermarket): gone, everything is in one window', zh: '顶部标签（聊天、文件、定时任务、Supermarket）：取消了，都在一个窗口里', ja: 'トップバー（チャット、ファイル、スケジュール、Supermarket）：廃止。すべて 1 つのウィンドウに' },
            { en: 'Files: the plus on the right, then Open files', zh: '文件：右侧加号，然后打开文件', ja: 'ファイル：右側のプラスから「ファイルを開く」' },
            { en: 'Schedule: in your sessions, and in Bot Settings under Schedule', zh: '定时任务：在会话里，以及 Bot 设置的「定时任务」', ja: 'スケジュール：セッションの中と、Bot 設定の「スケジュール」' },
            { en: 'Bot Settings: right-click a bot, the chat title, or the gear above the bot page', zh: 'Bot 设置：右键 Bot、聊天标题，或 Bot 页面上方的齿轮', ja: 'Bot 設定：Bot の右クリック、チャットのタイトル、Bot ページ上の歯車' },
            { en: 'General settings: now under Advanced', zh: '通用设置：现在在「高级」里', ja: '一般設定：「詳細」の中へ' },
            { en: 'Desktop and usage: on the bot page', zh: '桌面和用量：在 Bot 页面上', ja: 'デスクトップと使用量：Bot ページ' },
            { en: 'Theme and language: the account menu, bottom left', zh: '主题和语言：左下角的账户菜单', ja: 'テーマと言語：左下のアカウントメニュー' },
          ],
        },
        {
          type: 'p',
          text: {
            en: 'That is the new layout. Open Memoh 1.5 and look around. If you have any questions, find answers in our [Help Center](https://memoh.ai/help) and community. See you next time.',
            zh: '新界面就是这样。打开 Memoh 1.5 四处看看吧。有任何问题，欢迎到我们的[帮助中心](https://memoh.ai/help)和社群里寻找答案。我们下期再见。',
            ja: '以上が新しいレイアウトです。Memoh 1.5 を開いて、あちこち触ってみてください。質問があれば、[ヘルプセンター](https://memoh.ai/help)とコミュニティで答えを探せます。また次回。',
          },
        },
      ],
    },
  ],
}

const articles: Record<string, GuideArticle> = {
  'memoh-101': memoh101,
  'real-workflows': realWorkflows,
  'memoh-1-5-tour': memoh15Tour,
}

export const getGuideArticle = (slug: string): GuideArticle | undefined => articles[slug]