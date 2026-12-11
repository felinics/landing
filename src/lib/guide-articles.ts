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
  author: { name: string; role: Localized }
  sections: ArticleSection[]
}

const img = (name: string) => `/guides/memoh-101/steps/${name}.jpg`

const memoh101: GuideArticle = {
  date: '2026-12-11',
  author: {
    name: 'Yanbo',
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

const articles: Record<string, GuideArticle> = {
  'memoh-101': memoh101,
}

export const getGuideArticle = (slug: string): GuideArticle | undefined => articles[slug]