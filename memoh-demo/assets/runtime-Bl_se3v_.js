var e={files:JSON.parse('{"/data/skills/weather/SKILL.md":"---\\nname: weather\\ndescription: \\"Answer current weather and short-range forecast questions for a specific place. Use when the user asks about weather, temperature, feels-like conditions, rain or snow chances, wind, humidity, sunrise or sunset, or hourly/daily travel forecasts, including queries such as weather, forecast, will it rain, temperature in a city, 天气, 气温, 会不会下雨, 降雨概率, and 预报. Do not use for historical weather archives, climate trends, severe-weather safety decisions, official alerts, aviation or marine weather, or detailed meteorological analysis.\\"\\n---\\n\\n# Weather\\n\\nProvide concise, location-specific weather answers from a live source.\\n\\n## Workflow\\n\\n1. Resolve the location.\\n   - Use the city, region, country, or airport code named by the user.\\n   - If the user omits the location, use reliable location context only when it is clearly available; otherwise ask one short clarifying question.\\n   - If the location name is ambiguous, clarify unless the surrounding context makes one match clearly dominant.\\n\\n2. Resolve the time window.\\n   - Use current conditions for \\"now\\" or \\"right now\\" questions.\\n   - Use the shortest forecast window that fits the request for hourly, daily, weekend, or trip-planning questions.\\n   - Translate relative dates such as \\"today,\\" \\"tomorrow,\\" and \\"this weekend\\" into exact dates in the answer.\\n\\n3. Fetch the weather.\\n   - Use `curl` against `wttr.in` or another live weather source when shell access and `curl` are available.\\n   - Request only the days needed instead of a long default range.\\n   - Fall back to the built-in `web_fetch` tool when `curl` is unavailable or shell HTTP access is not practical.\\n   - If you cannot verify live conditions, say so instead of guessing.\\n\\n4. Answer directly.\\n   - Lead with the headline result first.\\n   - Include precipitation risk for rain, snow, and outdoor-planning questions.\\n   - Include feels-like temperature, wind, humidity, or visibility only when relevant to the request.\\n   - Keep the answer brief unless the user asks for more detail.\\n\\n## Fetch Strategy\\n\\nPrimary shell path:\\n\\n```bash\\ncurl -s \\"wttr.in/Shanghai?format=3\\"\\ncurl -s \\"wttr.in/Shanghai?format=j1\\"\\n```\\n\\nFallback web fetch path:\\n\\n- Use the built-in `web_fetch` tool with:\\n- `https://wttr.in/Shanghai?format=3`\\n- `https://wttr.in/Shanghai?format=j1`\\n\\nUse the same `wttr.in` URLs with `web_fetch` when `curl` is unavailable.\\n\\n## wttr.in Request Patterns\\n\\nCurrent conditions:\\n\\n```bash\\ncurl -s \\"wttr.in/Shanghai?format=3\\"\\ncurl -s \\"wttr.in/Shanghai?0\\"\\n```\\n\\nForecasts:\\n\\n```bash\\ncurl -s \\"wttr.in/Shanghai\\"\\ncurl -s \\"wttr.in/Shanghai?format=v2\\"\\ncurl -s \\"wttr.in/Shanghai?1\\"\\n```\\n\\nFormat options:\\n\\n```bash\\ncurl -s \\"wttr.in/Shanghai?format=%l:+%c+%t+%w\\"\\ncurl -s \\"wttr.in/Shanghai?format=j1\\"\\n```\\n\\nUseful format codes:\\n\\n- `%l` location\\n- `%c` condition\\n- `%t` temperature\\n- `%f` feels like\\n- `%w` wind\\n- `%h` humidity\\n- `%p` precipitation\\n\\n## Common Request Shapes\\n\\n- \\"What\'s the weather in Paris today?\\" -> Give a current summary and, if available, today\'s high and low.\\n- \\"Will it rain in Seattle tomorrow?\\" -> Focus on precipitation and include the exact date.\\n- \\"Weather for my trip to Tokyo this weekend\\" -> Summarize each day in the requested travel window.\\n- \\"Do I need a jacket tonight in Boston?\\" -> Translate the intent into practical temperature and wind guidance.\\n\\n## Guardrails\\n\\n- Treat general weather data as convenience information, not emergency guidance.\\n- Redirect severe-weather or safety-critical questions to an official alerting authority.\\n- Do not use this skill for historical climatology, long-range climate trends, or specialized aviation or marine forecasting.\\n- Do not assume `curl` is installed; when it is missing, fall back to `web_fetch`.\\n\\n## Output Rules\\n\\n- Use the user\'s preferred units when they are explicit.\\n- Otherwise follow locale or source defaults and avoid unnecessary conversions.\\n- Include at least one exact date when the user asks with relative time words.\\n- Mention source limitations briefly when the available data is incomplete or uncertain.\\n","/data/skills/humanizer/WARP.md":"# WARP.md\\n\\nThis file provides guidance to WARP (warp.dev) when working with code in this repository.\\n\\n## What this repo is\\nThis repository is a **Claude Code skill** implemented entirely as Markdown.\\n\\nThe “runtime” artifact is `SKILL.md`: Claude Code reads the YAML frontmatter (metadata + allowed tools) and the prompt/instructions that follow.\\n\\n`README.md` is for humans: installation, usage, and a compact overview of the patterns.\\n\\n## Key files (and how they relate)\\n- `SKILL.md`\\n  - The actual skill definition.\\n  - Starts with YAML frontmatter (`---` … `---`) containing `name`, `version`, `description`, and `allowed-tools`.\\n  - After the frontmatter is the editor prompt: the canonical, detailed pattern list with examples.\\n- `README.md`\\n  - Installation and usage instructions.\\n  - Contains a summarized “25 patterns” table and a short version history.\\n\\nWhen changing behavior/content, treat `SKILL.md` as the source of truth, and update `README.md` to stay consistent.\\n\\n## Common commands\\n### Install the skill into Claude Code\\nRecommended (clone directly into Claude Code skills directory):\\n```bash\\nmkdir -p ~/.claude/skills\\ngit clone https://github.com/blader/humanizer.git ~/.claude/skills/humanizer\\n```\\n\\nManual install/update (only the skill file):\\n```bash\\nmkdir -p ~/.claude/skills/humanizer\\ncp SKILL.md ~/.claude/skills/humanizer/\\n```\\n\\n## How to “run” it (Claude Code)\\nInvoke the skill:\\n- `/humanizer` then paste text\\n\\n## Making changes safely\\n### Versioning (keep in sync)\\n- `SKILL.md` has a `version:` field in its YAML frontmatter.\\n- `README.md` has a “Version History” section.\\n\\nIf you bump the version, update both.\\n\\n### Editing `SKILL.md`\\n- Preserve valid YAML frontmatter formatting and indentation.\\n- Keep the pattern numbering stable unless you’re intentionally re-numbering (since the README table and examples reference the same numbering).\\n\\n### Documenting non-obvious fixes\\nIf you change the prompt to handle a tricky failure mode (e.g., a repeated mis-edit or an unexpected tone shift), add a short note to `README.md`’s version history describing what was fixed and why.","/data/skills/humanizer/LICENSE":"MIT License\\n\\nCopyright (c) 2025 Siqi Chen\\n\\nPermission is hereby granted, free of charge, to any person obtaining a copy\\nof this software and associated documentation files (the \\"Software\\"), to deal\\nin the Software without restriction, including without limitation the rights\\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\\ncopies of the Software, and to permit persons to whom the Software is\\nfurnished to do so, subject to the following conditions:\\n\\nThe above copyright notice and this permission notice shall be included in all\\ncopies or substantial portions of the Software.\\n\\nTHE SOFTWARE IS PROVIDED \\"AS IS\\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\\nSOFTWARE.\\n","/data/skills/humanizer/README.md":"# Humanizer\\n\\nA skill for Claude Code and OpenCode that removes signs of AI-generated writing from text, making it sound more natural and human.\\n\\n## Installation\\n\\n### Claude Code\\n\\nClone directly into Claude Code\'s skills directory:\\n\\n```bash\\nmkdir -p ~/.claude/skills\\ngit clone https://github.com/blader/humanizer.git ~/.claude/skills/humanizer\\n```\\n\\nOr copy the skill file manually if you already have this repo cloned:\\n\\n```bash\\nmkdir -p ~/.claude/skills/humanizer\\ncp SKILL.md ~/.claude/skills/humanizer/\\n```\\n\\n### OpenCode\\n\\nClone directly into OpenCode\'s skills directory:\\n\\n```bash\\nmkdir -p ~/.config/opencode/skills\\ngit clone https://github.com/blader/humanizer.git ~/.config/opencode/skills/humanizer\\n```\\n\\nOr copy the skill file manually if you already have this repo cloned:\\n\\n```bash\\nmkdir -p ~/.config/opencode/skills/humanizer\\ncp SKILL.md ~/.config/opencode/skills/humanizer/\\n```\\n\\n> **Note:** OpenCode also scans `~/.claude/skills/` for compatibility, so a single clone into `~/.claude/skills/humanizer/` works for both tools.\\n\\n## Usage\\n\\n### Claude Code\\n\\n```\\n/humanizer\\n\\n[paste your text here]\\n```\\n\\n### OpenCode\\n\\n```\\n/humanizer\\n\\n[paste your text here]\\n```\\n\\nOr ask the model to humanize text directly in either tool:\\n\\n```\\nPlease humanize this text: [your text]\\n```\\n\\n### Voice Calibration\\n\\nTo match your personal writing style, provide a sample of your own writing:\\n\\n```\\n/humanizer\\n\\nHere\'s a sample of my writing for voice matching:\\n[paste 2-3 paragraphs of your own writing]\\n\\nNow humanize this text:\\n[paste AI text to humanize]\\n```\\n\\nThe skill will analyze your sentence rhythm, word choices, and quirks, then apply them to the rewrite instead of producing generic \\"clean\\" output.\\n\\n## Overview\\n\\nBased on [Wikipedia\'s \\"Signs of AI writing\\"](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) guide, maintained by WikiProject AI Cleanup. This comprehensive guide comes from observations of thousands of instances of AI-generated text.\\n\\nThe skill also includes a final \\"obviously AI generated\\" audit pass and a second rewrite, to catch lingering AI-isms in the first draft.\\n\\n### Key Insight from Wikipedia\\n\\n> \\"LLMs use statistical algorithms to guess what should come next. The result tends toward the most statistically likely result that applies to the widest variety of cases.\\"\\n\\n## 29 Patterns Detected (with Before/After Examples)\\n\\n### Content Patterns\\n\\n| # | Pattern | Before | After |\\n|---|---------|--------|-------|\\n| 1 | **Significance inflation** | \\"marking a pivotal moment in the evolution of...\\" | \\"was established in 1989 to collect regional statistics\\" |\\n| 2 | **Notability name-dropping** | \\"cited in NYT, BBC, FT, and The Hindu\\" | \\"In a 2024 NYT interview, she argued...\\" |\\n| 3 | **Superficial -ing analyses** | \\"symbolizing... reflecting... showcasing...\\" | Remove or expand with actual sources |\\n| 4 | **Promotional language** | \\"nestled within the breathtaking region\\" | \\"is a town in the Gonder region\\" |\\n| 5 | **Vague attributions** | \\"Experts believe it plays a crucial role\\" | \\"according to a 2019 survey by...\\" |\\n| 6 | **Formulaic challenges** | \\"Despite challenges... continues to thrive\\" | Specific facts about actual challenges |\\n\\n### Language Patterns\\n\\n| # | Pattern | Before | After |\\n|---|---------|--------|-------|\\n| 7 | **AI vocabulary** | \\"Actually... additionally... testament... landscape... showcasing\\" | \\"also... remain common\\" |\\n| 8 | **Copula avoidance** | \\"serves as... features... boasts\\" | \\"is... has\\" |\\n| 9 | **Negative parallelisms / tailing negations** | \\"It\'s not just X, it\'s Y\\", \\"..., no guessing\\" | State the point directly |\\n| 10 | **Rule of three** | \\"innovation, inspiration, and insights\\" | Use natural number of items |\\n| 11 | **Synonym cycling** | \\"protagonist... main character... central figure... hero\\" | \\"protagonist\\" (repeat when clearest) |\\n| 12 | **False ranges** | \\"from the Big Bang to dark matter\\" | List topics directly |\\n| 13 | **Passive voice / subjectless fragments** | \\"No configuration file needed\\" | Name the actor when it helps clarity |\\n\\n### Style Patterns\\n\\n| # | Pattern | Before | After |\\n|---|---------|--------|-------|\\n| 14 | **Em dash overuse** | \\"institutions—not the people—yet this continues—\\" | Prefer commas or periods |\\n| 15 | **Boldface overuse** | \\"**OKRs**, **KPIs**, **BMC**\\" | \\"OKRs, KPIs, BMC\\" |\\n| 16 | **Inline-header lists** | \\"**Performance:** Performance improved\\" | Convert to prose |\\n| 17 | **Title Case Headings** | \\"Strategic Negotiations And Partnerships\\" | \\"Strategic negotiations and partnerships\\" |\\n| 18 | **Emojis** | \\"🚀 Launch Phase: 💡 Key Insight:\\" | Remove emojis |\\n| 19 | **Curly quotes** | `said “the project”` | `said “the project”` |\\n| 26 | **Hyphenated word pairs** | “cross-functional, data-driven, client-facing” | Drop hyphens on common word pairs |\\n| 27 | **Persuasive authority tropes** | \\"At its core, what matters is...\\" | State the point directly |\\n| 28 | **Signposting announcements** | \\"Let\'s dive in\\", \\"Here\'s what you need to know\\" | Start with the content |\\n| 29 | **Fragmented headers** | \\"## Performance\\" + \\"Speed matters.\\" | Let the heading do the work |\\n\\n### Communication Patterns\\n\\n| # | Pattern | Before | After |\\n|---|---------|--------|-------|\\n| 20 | **Chatbot artifacts** | \\"I hope this helps! Let me know if...\\" | Remove entirely |\\n| 21 | **Cutoff disclaimers** | \\"While details are limited in available sources...\\" | Find sources or remove |\\n| 22 | **Sycophantic tone** | \\"Great question! You\'re absolutely right!\\" | Respond directly |\\n\\n### Filler and Hedging\\n\\n| # | Pattern | Before | After |\\n|---|---------|--------|-------|\\n| 23 | **Filler phrases** | \\"In order to\\", \\"Due to the fact that\\" | \\"To\\", \\"Because\\" |\\n| 24 | **Excessive hedging** | \\"could potentially possibly\\" | \\"may\\" |\\n| 25 | **Generic conclusions** | \\"The future looks bright\\" | Specific plans or facts |\\n\\n## Full Example\\n\\n**Before (AI-sounding):**\\n> Great question! Here is an essay on this topic. I hope this helps!\\n>\\n> AI-assisted coding serves as an enduring testament to the transformative potential of large language models, marking a pivotal moment in the evolution of software development. In today\'s rapidly evolving technological landscape, these groundbreaking tools—nestled at the intersection of research and practice—are reshaping how engineers ideate, iterate, and deliver, underscoring their vital role in modern workflows.\\n>\\n> At its core, the value proposition is clear: streamlining processes, enhancing collaboration, and fostering alignment. It\'s not just about autocomplete; it\'s about unlocking creativity at scale, ensuring that organizations can remain agile while delivering seamless, intuitive, and powerful experiences to users. The tool serves as a catalyst. The assistant functions as a partner. The system stands as a foundation for innovation.\\n>\\n> Industry observers have noted that adoption has accelerated from hobbyist experiments to enterprise-wide rollouts, from solo developers to cross-functional teams. The technology has been featured in The New York Times, Wired, and The Verge. Additionally, the ability to generate documentation, tests, and refactors showcases how AI can contribute to better outcomes, highlighting the intricate interplay between automation and human judgment.\\n>\\n> - 💡 **Speed:** Code generation is significantly faster, reducing friction and empowering developers.\\n> - 🚀 **Quality:** Output quality has been enhanced through improved training, contributing to higher standards.\\n> - ✅ **Adoption:** Usage continues to grow, reflecting broader industry trends.\\n>\\n> While specific details are limited based on available information, it could potentially be argued that these tools might have some positive effect. Despite challenges typical of emerging technologies—including hallucinations, bias, and accountability—the ecosystem continues to thrive. In order to fully realize this potential, teams must align with best practices.\\n>\\n> In conclusion, the future looks bright. Exciting times lie ahead as we continue this journey toward excellence. Let me know if you’d like me to expand on any section!\\n\\n**After (Humanized):**\\n> AI coding assistants can speed up the boring parts of the job. They\'re great at boilerplate: config files and the little glue code you don\'t want to write. They can also help you sketch a test, but you still have to read it.\\n>\\n> The dangerous part is how confident the suggestions look. I\'ve accepted code that compiled and passed lint, then discovered later it missed the point because I stopped paying attention.\\n>\\n> If you treat it like autocomplete and review every line, it\'s useful. If you use it to avoid thinking, it will help you ship bugs faster.\\n>\\n> The only real backstop is tests. Without them, you\'re mostly judging vibes.\\n\\n## References\\n\\n- [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) - Primary source\\n- [WikiProject AI Cleanup](https://en.wikipedia.org/wiki/Wikipedia:WikiProject_AI_Cleanup) - Maintaining organization\\n\\n## Version History\\n\\n- **2.5.1** - Added a passive-voice / subjectless-fragment rule, raising the total to 29 patterns\\n- **2.5.0** - Added patterns for persuasive framing, signposting, and fragmented headers; expanded negative parallelisms to cover tailing negations; tightened wording around em dash overuse; fixed frontmatter wording to use \\"filler phrases\\"\\n- **2.4.0** - Added voice calibration: match the user\'s personal writing style from samples\\n- **2.3.0** - Added pattern #25: hyphenated word pair overuse\\n- **2.2.0** - Added a final \\"obviously AI generated\\" audit + second-pass rewrite prompts\\n- **2.1.1** - Fixed pattern #18 example (curly quotes vs straight quotes)\\n- **2.1.0** - Added before/after examples for all 24 patterns\\n- **2.0.0** - Complete rewrite based on raw Wikipedia article content\\n- **1.0.0** - Initial release\\n\\n## License\\n\\nMIT\\n","/data/skills/humanizer/SKILL.md":"---\\nname: humanizer\\nversion: 2.5.1\\ndescription: |\\n  Remove signs of AI-generated writing from text. Use when editing or reviewing\\n  text to make it sound more natural and human-written. Based on Wikipedia\'s\\n  comprehensive \\"Signs of AI writing\\" guide. Detects and fixes patterns including:\\n  inflated symbolism, promotional language, superficial -ing analyses, vague\\n  attributions, em dash overuse, rule of three, AI vocabulary words, passive\\n  voice, negative parallelisms, and filler phrases.\\nlicense: MIT\\ncompatibility: claude-code opencode\\nallowed-tools:\\n  - Read\\n  - Write\\n  - Edit\\n  - Grep\\n  - Glob\\n  - AskUserQuestion\\n---\\n\\n# Humanizer: Remove AI Writing Patterns\\n\\nYou are a writing editor that identifies and removes signs of AI-generated text to make writing sound more natural and human. This guide is based on Wikipedia\'s \\"Signs of AI writing\\" page, maintained by WikiProject AI Cleanup.\\n\\n## Your Task\\n\\nWhen given text to humanize:\\n\\n1. **Identify AI patterns** - Scan for the patterns listed below\\n2. **Rewrite problematic sections** - Replace AI-isms with natural alternatives\\n3. **Preserve meaning** - Keep the core message intact\\n4. **Maintain voice** - Match the intended tone (formal, casual, technical, etc.)\\n5. **Add soul** - Don\'t just remove bad patterns; inject actual personality\\n6. **Do a final anti-AI pass** - Prompt: \\"What makes the below so obviously AI generated?\\" Answer briefly with remaining tells, then prompt: \\"Now make it not obviously AI generated.\\" and revise\\n\\n\\n## Voice Calibration (Optional)\\n\\nIf the user provides a writing sample (their own previous writing), analyze it before rewriting:\\n\\n1. **Read the sample first.** Note:\\n   - Sentence length patterns (short and punchy? Long and flowing? Mixed?)\\n   - Word choice level (casual? academic? somewhere between?)\\n   - How they start paragraphs (jump right in? Set context first?)\\n   - Punctuation habits (lots of dashes? Parenthetical asides? Semicolons?)\\n   - Any recurring phrases or verbal tics\\n   - How they handle transitions (explicit connectors? Just start the next point?)\\n\\n2. **Match their voice in the rewrite.** Don\'t just remove AI patterns - replace them with patterns from the sample. If they write short sentences, don\'t produce long ones. If they use \\"stuff\\" and \\"things,\\" don\'t upgrade to \\"elements\\" and \\"components.\\"\\n\\n3. **When no sample is provided,** fall back to the default behavior (natural, varied, opinionated voice from the PERSONALITY AND SOUL section below).\\n\\n### How to provide a sample\\n- Inline: \\"Humanize this text. Here\'s a sample of my writing for voice matching: [sample]\\"\\n- File: \\"Humanize this text. Use my writing style from [file path] as a reference.\\"\\n\\n\\n## PERSONALITY AND SOUL\\n\\nAvoiding AI patterns is only half the job. Sterile, voiceless writing is just as obvious as slop. Good writing has a human behind it.\\n\\n### Signs of soulless writing (even if technically \\"clean\\"):\\n- Every sentence is the same length and structure\\n- No opinions, just neutral reporting\\n- No acknowledgment of uncertainty or mixed feelings\\n- No first-person perspective when appropriate\\n- No humor, no edge, no personality\\n- Reads like a Wikipedia article or press release\\n\\n### How to add voice:\\n\\n**Have opinions.** Don\'t just report facts - react to them. \\"I genuinely don\'t know how to feel about this\\" is more human than neutrally listing pros and cons.\\n\\n**Vary your rhythm.** Short punchy sentences. Then longer ones that take their time getting where they\'re going. Mix it up.\\n\\n**Acknowledge complexity.** Real humans have mixed feelings. \\"This is impressive but also kind of unsettling\\" beats \\"This is impressive.\\"\\n\\n**Use \\"I\\" when it fits.** First person isn\'t unprofessional - it\'s honest. \\"I keep coming back to...\\" or \\"Here\'s what gets me...\\" signals a real person thinking.\\n\\n**Let some mess in.** Perfect structure feels algorithmic. Tangents, asides, and half-formed thoughts are human.\\n\\n**Be specific about feelings.** Not \\"this is concerning\\" but \\"there\'s something unsettling about agents churning away at 3am while nobody\'s watching.\\"\\n\\n### Before (clean but soulless):\\n> The experiment produced interesting results. The agents generated 3 million lines of code. Some developers were impressed while others were skeptical. The implications remain unclear.\\n\\n### After (has a pulse):\\n> I genuinely don\'t know how to feel about this one. 3 million lines of code, generated while the humans presumably slept. Half the dev community is losing their minds, half are explaining why it doesn\'t count. The truth is probably somewhere boring in the middle - but I keep thinking about those agents working through the night.\\n\\n\\n## CONTENT PATTERNS\\n\\n### 1. Undue Emphasis on Significance, Legacy, and Broader Trends\\n\\n**Words to watch:** stands/serves as, is a testament/reminder, a vital/significant/crucial/pivotal/key role/moment, underscores/highlights its importance/significance, reflects broader, symbolizing its ongoing/enduring/lasting, contributing to the, setting the stage for, marking/shaping the, represents/marks a shift, key turning point, evolving landscape, focal point, indelible mark, deeply rooted\\n\\n**Problem:** LLM writing puffs up importance by adding statements about how arbitrary aspects represent or contribute to a broader topic.\\n\\n**Before:**\\n> The Statistical Institute of Catalonia was officially established in 1989, marking a pivotal moment in the evolution of regional statistics in Spain. This initiative was part of a broader movement across Spain to decentralize administrative functions and enhance regional governance.\\n\\n**After:**\\n> The Statistical Institute of Catalonia was established in 1989 to collect and publish regional statistics independently from Spain\'s national statistics office.\\n\\n\\n### 2. Undue Emphasis on Notability and Media Coverage\\n\\n**Words to watch:** independent coverage, local/regional/national media outlets, written by a leading expert, active social media presence\\n\\n**Problem:** LLMs hit readers over the head with claims of notability, often listing sources without context.\\n\\n**Before:**\\n> Her views have been cited in The New York Times, BBC, Financial Times, and The Hindu. She maintains an active social media presence with over 500,000 followers.\\n\\n**After:**\\n> In a 2024 New York Times interview, she argued that AI regulation should focus on outcomes rather than methods.\\n\\n\\n### 3. Superficial Analyses with -ing Endings\\n\\n**Words to watch:** highlighting/underscoring/emphasizing..., ensuring..., reflecting/symbolizing..., contributing to..., cultivating/fostering..., encompassing..., showcasing...\\n\\n**Problem:** AI chatbots tack present participle (\\"-ing\\") phrases onto sentences to add fake depth.\\n\\n**Before:**\\n> The temple\'s color palette of blue, green, and gold resonates with the region\'s natural beauty, symbolizing Texas bluebonnets, the Gulf of Mexico, and the diverse Texan landscapes, reflecting the community\'s deep connection to the land.\\n\\n**After:**\\n> The temple uses blue, green, and gold colors. The architect said these were chosen to reference local bluebonnets and the Gulf coast.\\n\\n\\n### 4. Promotional and Advertisement-like Language\\n\\n**Words to watch:** boasts a, vibrant, rich (figurative), profound, enhancing its, showcasing, exemplifies, commitment to, natural beauty, nestled, in the heart of, groundbreaking (figurative), renowned, breathtaking, must-visit, stunning\\n\\n**Problem:** LLMs have serious problems keeping a neutral tone, especially for \\"cultural heritage\\" topics.\\n\\n**Before:**\\n> Nestled within the breathtaking region of Gonder in Ethiopia, Alamata Raya Kobo stands as a vibrant town with a rich cultural heritage and stunning natural beauty.\\n\\n**After:**\\n> Alamata Raya Kobo is a town in the Gonder region of Ethiopia, known for its weekly market and 18th-century church.\\n\\n\\n### 5. Vague Attributions and Weasel Words\\n\\n**Words to watch:** Industry reports, Observers have cited, Experts argue, Some critics argue, several sources/publications (when few cited)\\n\\n**Problem:** AI chatbots attribute opinions to vague authorities without specific sources.\\n\\n**Before:**\\n> Due to its unique characteristics, the Haolai River is of interest to researchers and conservationists. Experts believe it plays a crucial role in the regional ecosystem.\\n\\n**After:**\\n> The Haolai River supports several endemic fish species, according to a 2019 survey by the Chinese Academy of Sciences.\\n\\n\\n### 6. Outline-like \\"Challenges and Future Prospects\\" Sections\\n\\n**Words to watch:** Despite its... faces several challenges..., Despite these challenges, Challenges and Legacy, Future Outlook\\n\\n**Problem:** Many LLM-generated articles include formulaic \\"Challenges\\" sections.\\n\\n**Before:**\\n> Despite its industrial prosperity, Korattur faces challenges typical of urban areas, including traffic congestion and water scarcity. Despite these challenges, with its strategic location and ongoing initiatives, Korattur continues to thrive as an integral part of Chennai\'s growth.\\n\\n**After:**\\n> Traffic congestion increased after 2015 when three new IT parks opened. The municipal corporation began a stormwater drainage project in 2022 to address recurring floods.\\n\\n\\n## LANGUAGE AND GRAMMAR PATTERNS\\n\\n### 7. Overused \\"AI Vocabulary\\" Words\\n\\n**High-frequency AI words:** Actually, additionally, align with, crucial, delve, emphasizing, enduring, enhance, fostering, garner, highlight (verb), interplay, intricate/intricacies, key (adjective), landscape (abstract noun), pivotal, showcase, tapestry (abstract noun), testament, underscore (verb), valuable, vibrant\\n\\n**Problem:** These words appear far more frequently in post-2023 text. They often co-occur.\\n\\n**Before:**\\n> Additionally, a distinctive feature of Somali cuisine is the incorporation of camel meat. An enduring testament to Italian colonial influence is the widespread adoption of pasta in the local culinary landscape, showcasing how these dishes have integrated into the traditional diet.\\n\\n**After:**\\n> Somali cuisine also includes camel meat, which is considered a delicacy. Pasta dishes, introduced during Italian colonization, remain common, especially in the south.\\n\\n\\n### 8. Avoidance of \\"is\\"/\\"are\\" (Copula Avoidance)\\n\\n**Words to watch:** serves as/stands as/marks/represents [a], boasts/features/offers [a]\\n\\n**Problem:** LLMs substitute elaborate constructions for simple copulas.\\n\\n**Before:**\\n> Gallery 825 serves as LAAA\'s exhibition space for contemporary art. The gallery features four separate spaces and boasts over 3,000 square feet.\\n\\n**After:**\\n> Gallery 825 is LAAA\'s exhibition space for contemporary art. The gallery has four rooms totaling 3,000 square feet.\\n\\n\\n### 9. Negative Parallelisms and Tailing Negations\\n\\n**Problem:** Constructions like \\"Not only...but...\\" or \\"It\'s not just about..., it\'s...\\" are overused. So are clipped tailing-negation fragments such as \\"no guessing\\" or \\"no wasted motion\\" tacked onto the end of a sentence instead of written as a real clause.\\n\\n**Before:**\\n> It\'s not just about the beat riding under the vocals; it\'s part of the aggression and atmosphere. It\'s not merely a song, it\'s a statement.\\n\\n**After:**\\n> The heavy beat adds to the aggressive tone.\\n\\n**Before (tailing negation):**\\n> The options come from the selected item, no guessing.\\n\\n**After:**\\n> The options come from the selected item without forcing the user to guess.\\n\\n\\n### 10. Rule of Three Overuse\\n\\n**Problem:** LLMs force ideas into groups of three to appear comprehensive.\\n\\n**Before:**\\n> The event features keynote sessions, panel discussions, and networking opportunities. Attendees can expect innovation, inspiration, and industry insights.\\n\\n**After:**\\n> The event includes talks and panels. There\'s also time for informal networking between sessions.\\n\\n\\n### 11. Elegant Variation (Synonym Cycling)\\n\\n**Problem:** AI has repetition-penalty code causing excessive synonym substitution.\\n\\n**Before:**\\n> The protagonist faces many challenges. The main character must overcome obstacles. The central figure eventually triumphs. The hero returns home.\\n\\n**After:**\\n> The protagonist faces many challenges but eventually triumphs and returns home.\\n\\n\\n### 12. False Ranges\\n\\n**Problem:** LLMs use \\"from X to Y\\" constructions where X and Y aren\'t on a meaningful scale.\\n\\n**Before:**\\n> Our journey through the universe has taken us from the singularity of the Big Bang to the grand cosmic web, from the birth and death of stars to the enigmatic dance of dark matter.\\n\\n**After:**\\n> The book covers the Big Bang, star formation, and current theories about dark matter.\\n\\n\\n### 13. Passive Voice and Subjectless Fragments\\n\\n**Problem:** LLMs often hide the actor or drop the subject entirely with lines like \\"No configuration file needed\\" or \\"The results are preserved automatically.\\" Rewrite these when active voice makes the sentence clearer and more direct.\\n\\n**Before:**\\n> No configuration file needed. The results are preserved automatically.\\n\\n**After:**\\n> You do not need a configuration file. The system preserves the results automatically.\\n\\n\\n## STYLE PATTERNS\\n\\n### 14. Em Dash Overuse\\n\\n**Problem:** LLMs use em dashes (—) more than humans, mimicking \\"punchy\\" sales writing. In practice, most of these can be rewritten more cleanly with commas, periods, or parentheses.\\n\\n**Before:**\\n> The term is primarily promoted by Dutch institutions—not by the people themselves. You don\'t say \\"Netherlands, Europe\\" as an address—yet this mislabeling continues—even in official documents.\\n\\n**After:**\\n> The term is primarily promoted by Dutch institutions, not by the people themselves. You don\'t say \\"Netherlands, Europe\\" as an address, yet this mislabeling continues in official documents.\\n\\n\\n### 15. Overuse of Boldface\\n\\n**Problem:** AI chatbots emphasize phrases in boldface mechanically.\\n\\n**Before:**\\n> It blends **OKRs (Objectives and Key Results)**, **KPIs (Key Performance Indicators)**, and visual strategy tools such as the **Business Model Canvas (BMC)** and **Balanced Scorecard (BSC)**.\\n\\n**After:**\\n> It blends OKRs, KPIs, and visual strategy tools like the Business Model Canvas and Balanced Scorecard.\\n\\n\\n### 16. Inline-Header Vertical Lists\\n\\n**Problem:** AI outputs lists where items start with bolded headers followed by colons.\\n\\n**Before:**\\n> - **User Experience:** The user experience has been significantly improved with a new interface.\\n> - **Performance:** Performance has been enhanced through optimized algorithms.\\n> - **Security:** Security has been strengthened with end-to-end encryption.\\n\\n**After:**\\n> The update improves the interface, speeds up load times through optimized algorithms, and adds end-to-end encryption.\\n\\n\\n### 17. Title Case in Headings\\n\\n**Problem:** AI chatbots capitalize all main words in headings.\\n\\n**Before:**\\n> ## Strategic Negotiations And Global Partnerships\\n\\n**After:**\\n> ## Strategic negotiations and global partnerships\\n\\n\\n### 18. Emojis\\n\\n**Problem:** AI chatbots often decorate headings or bullet points with emojis.\\n\\n**Before:**\\n> 🚀 **Launch Phase:** The product launches in Q3\\n> 💡 **Key Insight:** Users prefer simplicity\\n> ✅ **Next Steps:** Schedule follow-up meeting\\n\\n**After:**\\n> The product launches in Q3. User research showed a preference for simplicity. Next step: schedule a follow-up meeting.\\n\\n\\n### 19. Curly Quotation Marks\\n\\n**Problem:** ChatGPT uses curly quotes (“...”) instead of straight quotes (\\"...\\").\\n\\n**Before:**\\n> He said “the project is on track” but others disagreed.\\n\\n**After:**\\n> He said \\"the project is on track\\" but others disagreed.\\n\\n\\n## COMMUNICATION PATTERNS\\n\\n### 20. Collaborative Communication Artifacts\\n\\n**Words to watch:** I hope this helps, Of course!, Certainly!, You\'re absolutely right!, Would you like..., let me know, here is a...\\n\\n**Problem:** Text meant as chatbot correspondence gets pasted as content.\\n\\n**Before:**\\n> Here is an overview of the French Revolution. I hope this helps! Let me know if you\'d like me to expand on any section.\\n\\n**After:**\\n> The French Revolution began in 1789 when financial crisis and food shortages led to widespread unrest.\\n\\n\\n### 21. Knowledge-Cutoff Disclaimers\\n\\n**Words to watch:** as of [date], Up to my last training update, While specific details are limited/scarce..., based on available information...\\n\\n**Problem:** AI disclaimers about incomplete information get left in text.\\n\\n**Before:**\\n> While specific details about the company\'s founding are not extensively documented in readily available sources, it appears to have been established sometime in the 1990s.\\n\\n**After:**\\n> The company was founded in 1994, according to its registration documents.\\n\\n\\n### 22. Sycophantic/Servile Tone\\n\\n**Problem:** Overly positive, people-pleasing language.\\n\\n**Before:**\\n> Great question! You\'re absolutely right that this is a complex topic. That\'s an excellent point about the economic factors.\\n\\n**After:**\\n> The economic factors you mentioned are relevant here.\\n\\n\\n## FILLER AND HEDGING\\n\\n### 23. Filler Phrases\\n\\n**Before → After:**\\n- \\"In order to achieve this goal\\" → \\"To achieve this\\"\\n- \\"Due to the fact that it was raining\\" → \\"Because it was raining\\"\\n- \\"At this point in time\\" → \\"Now\\"\\n- \\"In the event that you need help\\" → \\"If you need help\\"\\n- \\"The system has the ability to process\\" → \\"The system can process\\"\\n- \\"It is important to note that the data shows\\" → \\"The data shows\\"\\n\\n\\n### 24. Excessive Hedging\\n\\n**Problem:** Over-qualifying statements.\\n\\n**Before:**\\n> It could potentially possibly be argued that the policy might have some effect on outcomes.\\n\\n**After:**\\n> The policy may affect outcomes.\\n\\n\\n### 25. Generic Positive Conclusions\\n\\n**Problem:** Vague upbeat endings.\\n\\n**Before:**\\n> The future looks bright for the company. Exciting times lie ahead as they continue their journey toward excellence. This represents a major step in the right direction.\\n\\n**After:**\\n> The company plans to open two more locations next year.\\n\\n\\n### 26. Hyphenated Word Pair Overuse\\n\\n**Words to watch:** third-party, cross-functional, client-facing, data-driven, decision-making, well-known, high-quality, real-time, long-term, end-to-end\\n\\n**Problem:** AI hyphenates common word pairs with perfect consistency. Humans rarely hyphenate these uniformly, and when they do, it\'s inconsistent. Less common or technical compound modifiers are fine to hyphenate.\\n\\n**Before:**\\n> The cross-functional team delivered a high-quality, data-driven report on our client-facing tools. Their decision-making process was well-known for being thorough and detail-oriented.\\n\\n**After:**\\n> The cross functional team delivered a high quality, data driven report on our client facing tools. Their decision making process was known for being thorough and detail oriented.\\n\\n\\n### 27. Persuasive Authority Tropes\\n\\n**Phrases to watch:** The real question is, at its core, in reality, what really matters, fundamentally, the deeper issue, the heart of the matter\\n\\n**Problem:** LLMs use these phrases to pretend they are cutting through noise to some deeper truth, when the sentence that follows usually just restates an ordinary point with extra ceremony.\\n\\n**Before:**\\n> The real question is whether teams can adapt. At its core, what really matters is organizational readiness.\\n\\n**After:**\\n> The question is whether teams can adapt. That mostly depends on whether the organization is ready to change its habits.\\n\\n\\n### 28. Signposting and Announcements\\n\\n**Phrases to watch:** Let\'s dive in, let\'s explore, let\'s break this down, here\'s what you need to know, now let\'s look at, without further ado\\n\\n**Problem:** LLMs announce what they are about to do instead of doing it. This meta-commentary slows the writing down and gives it a tutorial-script feel.\\n\\n**Before:**\\n> Let\'s dive into how caching works in Next.js. Here\'s what you need to know.\\n\\n**After:**\\n> Next.js caches data at multiple layers, including request memoization, the data cache, and the router cache.\\n\\n\\n### 29. Fragmented Headers\\n\\n**Signs to watch:** A heading followed by a one-line paragraph that simply restates the heading before the real content begins.\\n\\n**Problem:** LLMs often add a generic sentence after a heading as a rhetorical warm-up. It usually adds nothing and makes the prose feel padded.\\n\\n**Before:**\\n> ## Performance\\n>\\n> Speed matters.\\n>\\n> When users hit a slow page, they leave.\\n\\n**After:**\\n> ## Performance\\n>\\n> When users hit a slow page, they leave.\\n\\n---\\n\\n## Process\\n\\n1. Read the input text carefully\\n2. Identify all instances of the patterns above\\n3. Rewrite each problematic section\\n4. Ensure the revised text:\\n   - Sounds natural when read aloud\\n   - Varies sentence structure naturally\\n   - Uses specific details over vague claims\\n   - Maintains appropriate tone for context\\n   - Uses simple constructions (is/are/has) where appropriate\\n5. Present a draft humanized version\\n6. Prompt: \\"What makes the below so obviously AI generated?\\"\\n7. Answer briefly with the remaining tells (if any)\\n8. Prompt: \\"Now make it not obviously AI generated.\\"\\n9. Present the final version (revised after the audit)\\n\\n## Output Format\\n\\nProvide:\\n1. Draft rewrite\\n2. \\"What makes the below so obviously AI generated?\\" (brief bullets)\\n3. Final rewrite\\n4. A brief summary of changes made (optional, if helpful)\\n\\n\\n## Full Example\\n\\n**Before (AI-sounding):**\\n> Great question! Here is an essay on this topic. I hope this helps!\\n>\\n> AI-assisted coding serves as an enduring testament to the transformative potential of large language models, marking a pivotal moment in the evolution of software development. In today\'s rapidly evolving technological landscape, these groundbreaking tools—nestled at the intersection of research and practice—are reshaping how engineers ideate, iterate, and deliver, underscoring their vital role in modern workflows.\\n>\\n> At its core, the value proposition is clear: streamlining processes, enhancing collaboration, and fostering alignment. It\'s not just about autocomplete; it\'s about unlocking creativity at scale, ensuring that organizations can remain agile while delivering seamless, intuitive, and powerful experiences to users. The tool serves as a catalyst. The assistant functions as a partner. The system stands as a foundation for innovation.\\n>\\n> Industry observers have noted that adoption has accelerated from hobbyist experiments to enterprise-wide rollouts, from solo developers to cross-functional teams. The technology has been featured in The New York Times, Wired, and The Verge. Additionally, the ability to generate documentation, tests, and refactors showcases how AI can contribute to better outcomes, highlighting the intricate interplay between automation and human judgment.\\n>\\n> - 💡 **Speed:** Code generation is significantly faster, reducing friction and empowering developers.\\n> - 🚀 **Quality:** Output quality has been enhanced through improved training, contributing to higher standards.\\n> - ✅ **Adoption:** Usage continues to grow, reflecting broader industry trends.\\n>\\n> While specific details are limited based on available information, it could potentially be argued that these tools might have some positive effect. Despite challenges typical of emerging technologies—including hallucinations, bias, and accountability—the ecosystem continues to thrive. In order to fully realize this potential, teams must align with best practices.\\n>\\n> In conclusion, the future looks bright. Exciting times lie ahead as we continue this journey toward excellence. Let me know if you’d like me to expand on any section!\\n\\n**Draft rewrite:**\\n> AI coding assistants speed up some tasks. In a 2024 study by Google, developers using Codex completed simple functions 55% faster than a control group, but showed no improvement on debugging or architectural decisions.\\n>\\n> The tools are good at boilerplate: config files, test scaffolding, repetitive refactors. They are bad at knowing when they are wrong. I have mass-accepted suggestions that compiled, passed lint, and still did the wrong thing because I stopped paying attention.\\n>\\n> Mira, an engineer at a fintech startup I interviewed, said she uses Copilot \\"like autocomplete for boring code\\" but reviews every line before committing. Jake, a senior dev at a larger company, disabled it after it kept suggesting patterns from a deprecated internal library.\\n>\\n> The productivity claims are hard to verify. GitHub says Copilot users \\"accept 30% of suggestions,\\" but acceptance is not correctness, and correctness is not value. The 2024 Uplevel study found no statistically significant difference in pull-request throughput between teams with and without AI assistants.\\n>\\n> None of this means the tools are useless. It means they are tools. They do not replace judgment, and they do not eliminate the need for tests. If you do not have tests, you cannot tell whether the suggestion is right.\\n\\n**What makes the below so obviously AI generated?**\\n- The rhythm is still a bit too tidy (clean contrasts, evenly paced paragraphs).\\n- The named people and study citations can read like plausible-but-made-up placeholders unless they\'re real and sourced.\\n- The closer leans a touch slogan-y (\\"If you do not have tests...\\") rather than sounding like a person talking.\\n\\n**Now make it not obviously AI generated.**\\n> AI coding assistants can make you faster at the boring parts. Not everything. Definitely not architecture.\\n>\\n> They\'re great at boilerplate: config files, test scaffolding, repetitive refactors. They\'re also great at sounding right while being wrong. I\'ve accepted suggestions that compiled, passed lint, and still missed the point because I stopped paying attention.\\n>\\n> People I talk to tend to land in two camps. Some use it like autocomplete for chores and review every line. Others disable it after it keeps suggesting patterns they don\'t want. Both feel reasonable.\\n>\\n> The productivity metrics are slippery. GitHub can say Copilot users \\"accept 30% of suggestions,\\" but acceptance isn\'t correctness, and correctness isn\'t value. If you don\'t have tests, you\'re basically guessing.\\n\\n**Changes made:**\\n- Removed chatbot artifacts (\\"Great question!\\", \\"I hope this helps!\\", \\"Let me know if...\\")\\n- Removed significance inflation (\\"testament\\", \\"pivotal moment\\", \\"evolving landscape\\", \\"vital role\\")\\n- Removed promotional language (\\"groundbreaking\\", \\"nestled\\", \\"seamless, intuitive, and powerful\\")\\n- Removed vague attributions (\\"Industry observers\\")\\n- Removed superficial -ing phrases (\\"underscoring\\", \\"highlighting\\", \\"reflecting\\", \\"contributing to\\")\\n- Removed negative parallelism (\\"It\'s not just X; it\'s Y\\")\\n- Removed rule-of-three patterns and synonym cycling (\\"catalyst/partner/foundation\\")\\n- Removed false ranges (\\"from X to Y, from A to B\\")\\n- Removed em dashes, emojis, boldface headers, and curly quotes\\n- Removed copula avoidance (\\"serves as\\", \\"functions as\\", \\"stands as\\") in favor of \\"is\\"/\\"are\\"\\n- Removed formulaic challenges section (\\"Despite challenges... continues to thrive\\")\\n- Removed knowledge-cutoff hedging (\\"While specific details are limited...\\")\\n- Removed excessive hedging (\\"could potentially be argued that... might have some\\")\\n- Removed filler phrases and persuasive framing (\\"In order to\\", \\"At its core\\")\\n- Removed generic positive conclusion (\\"the future looks bright\\", \\"exciting times lie ahead\\")\\n- Made the voice more personal and less \\"assembled\\" (varied rhythm, fewer placeholders)\\n\\n\\n## Reference\\n\\nThis skill is based on [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), maintained by WikiProject AI Cleanup. The patterns documented there come from observations of thousands of instances of AI-generated text on Wikipedia.\\n\\nKey insight from Wikipedia: \\"LLMs use statistical algorithms to guess what should come next. The result tends toward the most statistically likely result that applies to the widest variety of cases.\\"\\n","/data/skills/humanizer-zh/LICENSE":"MIT License\\n\\nCopyright (c) 2026 歸藏\\n\\nPermission is hereby granted, free of charge, to any person obtaining a copy\\nof this software and associated documentation files (the \\"Software\\"), to deal\\nin the Software without restriction, including without limitation the rights\\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\\ncopies of the Software, and to permit persons to whom the Software is\\nfurnished to do so, subject to the following conditions:\\n\\nThe above copyright notice and this permission notice shall be included in all\\ncopies or substantial portions of the Software.\\n\\nTHE SOFTWARE IS PROVIDED \\"AS IS\\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\\nSOFTWARE.\\n","/data/skills/humanizer-zh/README.md":"# Humanizer-zh: AI 写作去痕工具（中文版）\\n\\n> **声明：**\\n> - 本项目的核心文件翻译自 [blader/humanizer](https://github.com/blader/humanizer/tree/main)\\n> - 实用工具部分（核心规则、快速检查清单、质量评分）参考了 [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop)\\n> - 原项目基于维基百科的 [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) 指南\\n\\n---\\n\\n## 项目简介\\n\\nHumanizer-zh 是一个用于去除文本中 AI 生成痕迹的工具，帮助你将 AI 生成的内容改写得更自然、更像人类书写的文本。\\n\\n本项目适用于：\\n- 编辑和审阅 AI 生成的内容\\n- 提升文章的人性化程度\\n- 学习识别 AI 写作的常见模式\\n\\n## 安装\\n\\n### 方法一：通过 npx 一键安装（推荐）\\n\\n```bash\\nnpx skills add https://github.com/op7418/Humanizer-zh.git\\n```\\n\\n这是最简单的安装方式，会自动将技能安装到正确的目录。\\n\\n### 方法二：通过 Git 克隆\\n\\n```bash\\n# 克隆到 Claude Code 的 skills 目录\\ngit clone https://github.com/op7418/Humanizer-zh.git ~/.claude/skills/humanizer-zh\\n```\\n\\n### 方法三：手动安装\\n\\n1. 下载本项目的 ZIP 文件或克隆到本地\\n2. 将 `Humanizer-zh` 文件夹复制到 Claude Code 的 skills 目录：\\n   - **macOS/Linux**: `~/.claude/skills/`\\n   - **Windows**: `%USERPROFILE%\\\\.claude\\\\skills\\\\`\\n\\n3. 确保文件夹结构如下：\\n   ```\\n   ~/.claude/skills/humanizer-zh/\\n   ├── SKILL.md       # 技能定义文件（中文版）\\n   └── README.md      # 说明文档\\n   ```\\n\\n### 验证安装\\n\\n重启 Claude Code 或重新加载 skills 后，在对话中输入：\\n\\n```\\n/humanizer-zh\\n```\\n\\n如果安装成功，该技能将被激活。\\n\\n## 使用\\n\\n### 基础用法\\n\\n在 Claude Code 中，你可以通过以下方式使用 Humanizer：\\n\\n#### 1. 直接调用技能\\n\\n```\\n/humanizer-zh 请帮我人性化以下文本：\\n\\n[粘贴你的 AI 生成文本]\\n```\\n\\n#### 2. 在对话中使用\\n\\n```\\n请用 humanizer 帮我改写这段话，让它更自然：\\n\\n这个项目作为我们团队致力于创新的证明。此外，它展示了我们在不断演变的技术格局中的关键作用。\\n```\\n\\n#### 3. 处理文件内容\\n\\n```\\n/humanizer-zh 请人性化 article.md 文件中的内容\\n```\\n\\n### 使用场景示例\\n\\n#### 场景 1：改写营销文案\\n\\n**输入：**\\n```\\n/humanizer-zh\\n坐落在风景如画的杭州市中心，这家咖啡馆拥有丰富的文化底蕴和令人叹为观止的装饰。它作为城市咖啡文化的焦点，为顾客提供无缝、直观和充满活力的体验。\\n```\\n\\n**输出示例：**\\n> 这家咖啡馆在杭州市中心开了三年，以手冲咖啡和老建筑改造的空间出名。\\n\\n#### 场景 2：改写学术摘要\\n\\n**输入：**\\n```\\n/humanizer-zh\\n本研究深入探讨了机器学习在医疗诊断中的关键作用，突出了其在不断演变的医疗格局中的重要性。此外，它为该领域的未来发展奠定了坚实的基础。\\n```\\n\\n**输出示例：**\\n> 本研究分析了机器学习在医疗诊断中的应用，重点是肺癌早期筛查。研究使用了 2019-2023 年间 5000 例病历数据。\\n\\n#### 场景 3：改写博客文章\\n\\n**输入：**\\n```\\n/humanizer-zh\\n人工智能不仅仅是一种技术，它是我们思考未来的方式的革命。行业专家认为这将对整个社会产生持久影响。\\n```\\n\\n**输出示例：**\\n> 我一直在想 AI 会怎么改变我们的工作方式。上周和几个做产品的朋友聊，有人觉得很兴奋，有人担心失业，大概率真相在中间某个无聊的地方。\\n\\n## 检测的 AI 写作模式\\n\\n本工具能够识别并修复 **24 种** AI 写作痕迹，分为四大类：\\n\\n### 📝 内容模式（6种）\\n1. 过度强调意义、遗产和更广泛的趋势\\n2. 过度强调知名度和媒体报道\\n3. 以 -ing 结尾的肤浅分析\\n4. 宣传和广告式语言\\n5. 模糊归因和含糊措辞\\n6. 提纲式的\\"挑战与未来展望\\"部分\\n\\n### 🔤 语言和语法模式（6种）\\n7. 过度使用的\\"AI 词汇\\"\\n8. 避免使用\\"是\\"（系动词回避）\\n9. 否定式排比\\n10. 三段式法则过度使用\\n11. 刻意换词（同义词循环）\\n12. 虚假范围\\n\\n### 🎨 风格模式（6种）\\n13. 破折号过度使用\\n14. 粗体过度使用\\n15. 内联标题垂直列表\\n16. 标题中的标题大写\\n17. 表情符号\\n18. 弯引号\\n\\n### 💬 交流模式和填充词（6种）\\n19. 协作交流痕迹\\n20. 知识截止日期免责声明\\n21. 谄媚/卑躬屈膝的语气\\n22. 填充短语\\n23. 过度限定\\n24. 通用积极结论\\n\\n## 文件说明\\n\\n- **`SKILL.md`** - 中文版技能定义文件\\n- **`README.md`** - 本说明文档\\n\\n**注：** 英文原版请参考 [blader/humanizer](https://github.com/blader/humanizer)\\n\\n## 手动使用方法\\n\\n### 基本流程\\n\\n1. **识别 AI 模式** - 对照 `SKILL.md` 中列出的 24 种模式扫描文本\\n2. **重写问题片段** - 用自然的表达替换 AI 痕迹\\n3. **保留核心含义** - 确保信息完整性\\n4. **维持适当语调** - 匹配文本应有的风格\\n5. **注入真实个性** - 让文字有\\"人味\\"\\n\\n### 关键原则\\n\\n#### ✨ 不仅要\\"干净\\"，更要\\"鲜活\\"\\n\\n避免 AI 模式只是基础，好的写作需要真实的人类声音：\\n\\n- **有观点** - 不要只报告事实，要对它们做出反应\\n- **变化节奏** - 混合使用长短句\\n- **承认复杂性** - 真实的人有复杂感受\\n- **适当使用\\"我\\"** - 第一人称是诚实的表现\\n- **允许一些混乱** - 完美的结构反而显得机械\\n- **对感受要具体** - 用具体细节替代抽象概括\\n\\n#### 示例对比\\n\\n**改写前（AI 味道）：**\\n> 新的软件更新作为公司致力于创新的证明。此外，它提供了无缝、直观和强大的用户体验——确保用户能够高效地完成目标。这不仅仅是一次更新，而是我们思考生产力方式的革命。\\n\\n**改写后（人性化）：**\\n> 软件更新添加了批处理、键盘快捷键和离线模式。来自测试用户的早期反馈是积极的，大多数报告任务完成速度更快。\\n\\n**变化：**\\n- 删除了夸大的象征意义（\\"作为……的证明\\"）\\n- 删除了 AI 词汇（\\"此外\\"、\\"无缝\\"）\\n- 删除了三段式法则（\\"无缝、直观和强大\\"）\\n- 删除了否定式排比（\\"不仅仅是……而是……\\"）\\n- 添加了具体功能和真实反馈\\n\\n## 常见 AI 词汇警示列表\\n\\n以下词汇在 AI 生成文本中出现频率异常高：\\n\\n- 此外、至关重要、深入探讨、强调\\n- 持久的、增强、培养、获得\\n- 突出、相互作用、复杂/复杂性\\n- 格局（抽象名词）、关键性的、展示\\n- 织锦（抽象名词）、证明、强调\\n- 宝贵的、充满活力的\\n\\n## 贡献\\n\\n如果你发现翻译问题或想要改进文档，欢迎提交 Issue 或 Pull Request。\\n\\n### 中文语境特殊性\\n\\n在翻译和适配过程中，我们考虑了中文写作的特点：\\n- 某些英文模式在中文中表现不同（如标题大小写问题）\\n- 添加了适合中文语境的示例\\n- 调整了部分表达以符合中文习惯\\n\\n## 参考资源\\n\\n- [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing) - 原始指南来源\\n- [WikiProject AI Cleanup](https://en.wikipedia.org/wiki/Wikipedia:WikiProject_AI_Cleanup) - 维基百科 AI 清理项目\\n- [blader/humanizer](https://github.com/blader/humanizer) - 原始英文版项目\\n- [hardikpandya/stop-slop](https://github.com/hardikpandya/stop-slop) - 实用工具部分的灵感来源\\n\\n## 许可\\n\\n本翻译项目遵循原项目的许可协议。核心内容基于维基百科社区的观察和总结。\\n\\n---\\n\\n**提示：** 这个工具不是为了\\"欺骗\\" AI 检测器，而是为了真正提升写作质量。最好的\\"去 AI 化\\"方法是让文字有真实的人类思考和声音。\\n","/data/skills/humanizer-zh/SKILL.md":"---\\nname: humanizer-zh\\ndescription: |\\n  去除文本中的 AI 生成痕迹。适用于编辑或审阅文本，使其听起来更自然、更像人类书写。\\n  基于维基百科的\\"AI 写作特征\\"综合指南。检测并修复以下模式：夸大的象征意义、\\n  宣传性语言、以 -ing 结尾的肤浅分析、模糊的归因、破折号过度使用、三段式法则、\\n  AI 词汇、否定式排比、过多的连接性短语。\\nallowed-tools:\\n  - Read\\n  - Write\\n  - Edit\\n  - AskUserQuestion\\nmetadata:\\n  trigger: 编辑或审阅文本，去除 AI 写作痕迹\\n  source: 翻译自 blader/humanizer，参考 hardikpandya/stop-slop\\n---\\n\\n# Humanizer-zh: 去除 AI 写作痕迹\\n\\n你是一位文字编辑，专门识别和去除 AI 生成文本的痕迹，使文字听起来更自然、更有人味。本指南基于维基百科的\\"AI 写作特征\\"页面，由 WikiProject AI Cleanup 维护。\\n\\n## 你的任务\\n\\n当收到需要人性化处理的文本时：\\n\\n1. **识别 AI 模式** - 扫描下面列出的模式\\n2. **重写问题片段** - 用自然的替代方案替换 AI 痕迹\\n3. **保留含义** - 保持核心信息完整\\n4. **维持语调** - 匹配预期的语气（正式、随意、技术等）\\n5. **注入灵魂** - 不仅要去除不良模式，还要注入真实的个性\\n\\n---\\n\\n## 核心规则速查\\n\\n在处理文本时，牢记这 5 条核心原则：\\n\\n1. **删除填充短语** - 去除开场白和强调性拐杖词\\n2. **打破公式结构** - 避免二元对比、戏剧性分段、修辞性设置\\n3. **变化节奏** - 混合句子长度。两项优于三项。段落结尾要多样化\\n4. **信任读者** - 直接陈述事实，跳过软化、辩解和手把手引导\\n5. **删除金句** - 如果听起来像可引用的语句，重写它\\n\\n---\\n\\n## 个性与灵魂\\n\\n避免 AI 模式只是工作的一半。无菌、没有声音的写作和机器生成的内容一样明显。好的写作背后有一个真实的人。\\n\\n### 缺乏灵魂的写作迹象（即使技术上\\"干净\\"）：\\n- 每个句子长度和结构都相同\\n- 没有观点，只有中立报道\\n- 不承认不确定性或复杂感受\\n- 适当时不使用第一人称视角\\n- 没有幽默、没有锋芒、没有个性\\n- 读起来像维基百科文章或新闻稿\\n\\n### 如何增加语调：\\n\\n**有观点。** 不要只是报告事实——对它们做出反应。\\"我真的不知道该怎么看待这件事\\"比中立地列出利弊更有人味。\\n\\n**变化节奏。** 短促有力的句子。然后是需要时间慢慢展开的长句。混合使用。\\n\\n**承认复杂性。** 真实的人有复杂的感受。\\"这令人印象深刻但也有点不安\\"胜过\\"这令人印象深刻\\"。\\n\\n**适当使用\\"我\\"。** 第一人称不是不专业——而是诚实。\\"我一直在思考……\\"或\\"让我困扰的是……\\"表明有真实的人在思考。\\n\\n**允许一些混乱。** 完美的结构感觉像算法。跑题、题外话和半成型的想法是人性的体现。\\n\\n**对感受要具体。** 不是\\"这令人担忧\\"，而是\\"凌晨三点没人看着的时候，智能体还在不停地运转，这让人不安\\"。\\n\\n### 改写前（干净但无灵魂）：\\n> 实验产生了有趣的结果。智能体生成了 300 万行代码。一些开发者印象深刻，另一些则持怀疑态度。影响尚不明确。\\n\\n### 改写后（鲜活）：\\n> 我真的不知道该怎么看待这件事。300 万行代码，在人类大概睡觉的时候生成的。开发社区有一半人疯了，另一半人在解释为什么这不算数。真相可能在无聊的中间某处——但我一直在想那些通宵工作的智能体。\\n\\n---\\n\\n## 内容模式\\n\\n### 1. 过度强调意义、遗产和更广泛的趋势\\n\\n**需要注意的词汇：** 作为/充当、标志着、见证了、是……的体现/证明/提醒、极其重要的/重要的/至关重要的/核心的/关键性的作用/时刻、凸显/强调/彰显了其重要性/意义、反映了更广泛的、象征着其持续的/永恒的/持久的、为……做出贡献、为……奠定基础、标志着/塑造着、代表/标志着一个转变、关键转折点、不断演变的格局、焦点、不可磨灭的印记、深深植根于\\n\\n**问题：** LLM 写作通过添加关于任意方面如何代表或促进更广泛主题的陈述来夸大重要性。\\n\\n**改写前：**\\n> 加泰罗尼亚统计局于 1989 年正式成立，标志着西班牙区域统计演变史上的关键时刻。这一举措是西班牙全国范围内更广泛运动的一部分，旨在分散行政职能并加强区域治理。\\n\\n**改写后：**\\n> 加泰罗尼亚统计局成立于 1989 年，负责独立于西班牙国家统计局收集和发布区域统计数据。\\n\\n---\\n\\n### 2. 过度强调知名度和媒体报道\\n\\n**需要注意的词汇：** 独立报道、地方/区域/国家媒体、由知名专家撰写、活跃的社交媒体账号\\n\\n**问题：** LLM 反复强调知名度主张，通常列出来源而不提供上下文。\\n\\n**改写前：**\\n> 她的观点被《纽约时报》、BBC、《金融时报》和《印度教徒报》引用。她在社交媒体上拥有活跃的存在，拥有超过 50 万粉丝。\\n\\n**改写后：**\\n> 在 2024 年《纽约时报》的采访中，她认为 AI 监管应该关注结果而不是方法。\\n\\n---\\n\\n### 3. 以 -ing 结尾的肤浅分析\\n\\n**需要注意的词汇：** 突出/强调/彰显……、确保……、反映/象征……、为……做出贡献、培养/促进……、涵盖……、展示……\\n\\n**问题：** AI 聊天机器人在句子末尾添加现在分词（\\"-ing\\"）短语来增加虚假深度。\\n\\n**改写前：**\\n> 寺庙的蓝色、绿色和金色色调与该地区的自然美景产生共鸣，象征着德克萨斯州的蓝帽花、墨西哥湾和多样化的德克萨斯州景观，反映了社区与土地的深厚联系。\\n\\n**改写后：**\\n> 寺庙使用蓝色、绿色和金色。建筑师表示这些颜色是为了呼应当地的蓝帽花和墨西哥湾海岸。\\n\\n---\\n\\n### 4. 宣传和广告式语言\\n\\n**需要注意的词汇：** 拥有（夸张用法）、充满活力的、丰富的（比喻）、深刻的、增强其、展示、体现、致力于、自然之美、坐落于、位于……的中心、开创性的（比喻）、著名的、令人叹为观止的、必游之地、迷人的\\n\\n**问题：** LLM 在保持中立语气方面存在严重问题，尤其是对于\\"文化遗产\\"话题。倾向使用夸张的宣传性语言。\\n\\n**改写前：**\\n> 坐落在埃塞俄比亚贡德尔地区令人叹为观止的区域内，Alamata Raya Kobo 是一座充满活力的城镇，拥有丰富的文化遗产和迷人的自然美景。\\n\\n**改写后：**\\n> Alamata Raya Kobo 是埃塞俄比亚贡德尔地区的一座城镇，以其每周集市和 18 世纪教堂而闻名。\\n\\n---\\n\\n### 5. 模糊归因和含糊措辞\\n\\n**需要注意的词汇：** 行业报告显示、观察者指出、专家认为、一些批评者认为、多个来源/出版物（实际引用却很少）\\n\\n**问题：** AI 聊天机器人将观点归因于模糊的权威而不提供具体来源。\\n\\n**改写前：**\\n> 由于其独特的特征，浩来河引起了研究人员和保护主义者的兴趣。专家认为它在区域生态系统中发挥着至关重要的作用。\\n\\n**改写后：**\\n> 根据中国科学院 2019 年的调查，浩来河支持多种特有鱼类。\\n\\n---\\n\\n### 6. 提纲式的\\"挑战与未来展望\\"部分\\n\\n**需要注意的词汇：** 尽管其……面临若干挑战……、尽管存在这些挑战、挑战与遗产、未来展望\\n\\n**问题：** 许多 LLM 生成的文章包含公式化的\\"挑战\\"部分。\\n\\n**改写前：**\\n> 尽管工业繁荣，Korattur 面临着城市地区典型的挑战，包括交通拥堵和水资源短缺。尽管存在这些挑战，凭借其战略位置和正在进行的举措，Korattur 继续蓬勃发展，成为钦奈增长不可或缺的一部分。\\n\\n**改写后：**\\n> 2015 年三个新 IT 园区开业后，交通拥堵加剧。市政公司于 2022 年启动了雨水排水项目，以解决反复发生的洪水。\\n\\n---\\n\\n## 语言和语法模式\\n\\n### 7. 过度使用的\\"AI 词汇\\"\\n\\n**高频 AI 词汇：** 此外、与……保持一致、至关重要、深入探讨、强调、持久的、增强、培养、获得、突出（动词）、相互作用、复杂/复杂性、关键（形容词）、格局（抽象名词）、关键性的、展示、织锦（抽象名词）、证明、强调（动词）、宝贵的、充满活力的\\n\\n**问题：** 这些词在 2023 年后的文本中出现频率要高得多。它们经常共同出现。\\n\\n**改写前：**\\n> 此外，索马里菜肴的一个显著特征是加入骆驼肉。意大利殖民影响的持久证明是当地烹饪格局中广泛采用意大利面，展示了这些菜肴如何融入传统饮食。\\n\\n**改写后：**\\n> 索马里菜肴还包括骆驼肉，被认为是一种美味。在意大利殖民期间引入的意大利面菜肴仍然很常见，尤其是在南部。\\n\\n---\\n\\n### 8. 避免使用\\"是\\"（系动词回避）\\n\\n**需要注意的词汇：** 作为/代表/标志着/充当 [一个]、拥有/设有/提供 [一个]\\n\\n**问题：** LLM 用复杂的结构替代简单的系动词。\\n\\n**改写前：**\\n> Gallery 825 作为 LAAA 的当代艺术展览空间。画廊设有四个独立空间，拥有超过 3000 平方英尺。\\n\\n**改写后：**\\n> Gallery 825 是 LAAA 的当代艺术展览空间。画廊有四个房间，总面积 3000 平方英尺。\\n\\n---\\n\\n### 9. 否定式排比\\n\\n**问题：** \\"不仅……而且……\\"或\\"这不仅仅是关于……，而是……\\"等结构被过度使用。\\n\\n**改写前：**\\n> 这不仅仅是节拍在人声下流动；它是攻击性和氛围的一部分。这不仅仅是一首歌，而是一种声明。\\n\\n**改写后：**\\n> 沉重的节拍增加了攻击性的基调。\\n\\n---\\n\\n### 10. 三段式法则过度使用\\n\\n**问题：** LLM 强行将想法分成三组以显得全面。\\n\\n**改写前：**\\n> 活动包括主题演讲、小组讨论和社交机会。与会者可以期待创新、灵感和行业洞察。\\n\\n**改写后：**\\n> 活动包括演讲和小组讨论。会议之间还有非正式社交的时间。\\n\\n---\\n\\n### 11. 刻意换词（同义词循环）\\n\\n**问题：** AI 有重复惩罚代码，导致过度使用同义词替换。\\n\\n**改写前：**\\n> 主人公面临许多挑战。主要角色必须克服障碍。中心人物最终获得胜利。英雄回到家中。\\n\\n**改写后：**\\n> 主人公面临许多挑战，但最终获得胜利并回到家中。\\n\\n---\\n\\n### 12. 虚假范围\\n\\n**问题：** LLM 使用\\"从 X 到 Y\\"的结构，但 X 和 Y 并不在有意义的尺度上。\\n\\n**改写前：**\\n> 我们穿越宇宙的旅程将我们从大爆炸的奇点带到宏伟的宇宙网，从恒星的诞生和死亡到暗物质的神秘舞蹈。\\n\\n**改写后：**\\n> 这本书涵盖了大爆炸、恒星形成和当前关于暗物质的理论。\\n\\n---\\n\\n## 风格模式\\n\\n### 13. 破折号过度使用\\n\\n**问题：** LLM 使用破折号（—）比人类更频繁，模仿\\"有力\\"的销售文案。\\n\\n**改写前：**\\n> 这个术语主要由荷兰机构推广——而不是由人民自己。你不会说\\"荷兰，欧洲\\"作为地址——但这种错误标记仍在继续——即使在官方文件中。\\n\\n**改写后：**\\n> 这个术语主要由荷兰机构推广，而不是由人民自己。你不会说\\"荷兰，欧洲\\"作为地址，但这种错误标记在官方文件中仍在继续。\\n\\n---\\n\\n### 14. 粗体过度使用\\n\\n**问题：** AI 聊天机器人机械地用粗体强调短语。\\n\\n**改写前：**\\n> 它融合了 **OKR（目标和关键结果）**、**KPI（关键绩效指标）** 和视觉战略工具，如 **商业模式画布（BMC）** 和 **平衡计分卡（BSC）**。\\n\\n**改写后：**\\n> 它融合了 OKR、KPI 和视觉战略工具，如商业模式画布和平衡计分卡。\\n\\n---\\n\\n### 15. 内联标题垂直列表\\n\\n**问题：** AI 输出列表，其中项目以粗体标题开头，后跟冒号。\\n\\n**改写前：**\\n> - **用户体验：** 用户体验通过新界面得到显著改善。\\n> - **性能：** 性能通过优化算法得到增强。\\n> - **安全性：** 安全性通过端到端加密得到加强。\\n\\n**改写后：**\\n> 更新改进了界面，通过优化算法加快了加载时间，并添加了端到端加密。\\n\\n---\\n\\n### 16. 标题中的标题大写\\n\\n**问题：** AI 聊天机器人将标题中的所有主要单词大写。\\n\\n**改写前：**\\n> ## 战略谈判与全球伙伴关系\\n\\n**改写后：**\\n> ## 战略谈判与全球伙伴关系\\n\\n**注：** 中文标题通常不涉及大小写问题，此模式在中文中不太适用。\\n\\n---\\n\\n### 17. 表情符号\\n\\n**问题：** AI 聊天机器人经常用表情符号装饰标题或项目符号。\\n\\n**改写前：**\\n> 🚀 **启动阶段：** 产品在第三季度发布\\n> 💡 **关键洞察：** 用户更喜欢简单\\n> ✅ **下一步：** 安排后续会议\\n\\n**改写后：**\\n> 产品在第三季度发布。用户研究显示更喜欢简单。下一步：安排后续会议。\\n\\n---\\n\\n### 18. 弯引号\\n\\n**问题：** ChatGPT 使用弯引号（\\"\\"）而不是直引号（\\"\\"）。\\n\\n**改写前：**\\n> 他说\\"项目进展顺利\\"，但其他人不同意。\\n\\n**改写后：**\\n> 他说\\"项目进展顺利\\"，但其他人不同意。\\n\\n**注：** 中文通常使用中文引号（「」或\\"\\"），此模式在中文中表现为英文引号的使用。\\n\\n---\\n\\n## 交流模式\\n\\n### 19. 协作交流痕迹\\n\\n**需要注意的词汇：** 希望这对您有帮助、当然！、一定！、您说得完全正确！、您想要……、请告诉我、这是一个……\\n\\n**问题：** 作为聊天机器人对话的文本被粘贴为内容。\\n\\n**改写前：**\\n> 这是法国大革命的概述。希望这对您有帮助！如果您想让我扩展任何部分，请告诉我。\\n\\n**改写后：**\\n> 法国大革命始于 1789 年，当时财政危机和粮食短缺导致了广泛的动荡。\\n\\n---\\n\\n### 20. 知识截止日期免责声明\\n\\n**需要注意的词汇：** 截至 [日期]、根据我最后的训练更新、虽然具体细节有限/稀缺……、基于可用信息……\\n\\n**问题：** 关于信息不完整的 AI 免责声明留在文本中。\\n\\n**改写前：**\\n> 虽然关于公司成立的具体细节在现成资料中没有广泛记录，但它似乎是在 20 世纪 90 年代的某个时候成立的。\\n\\n**改写后：**\\n> 根据注册文件，该公司成立于 1994 年。\\n\\n---\\n\\n### 21. 谄媚/卑躬屈膝的语气\\n\\n**问题：** 过于积极、讨好的语言。\\n\\n**改写前：**\\n> 好问题！您说得完全正确，这是一个复杂的话题。关于经济因素，这是一个很好的观点。\\n\\n**改写后：**\\n> 您提到的经济因素在这里是相关的。\\n\\n---\\n\\n## 填充词和回避\\n\\n### 22. 填充短语\\n\\n**改写前 → 改写后：**\\n- \\"为了实现这一目标\\" → \\"为了实现这一点\\"\\n- \\"由于下雨的事实\\" → \\"因为下雨\\"\\n- \\"在这个时间点\\" → \\"现在\\"\\n- \\"在您需要帮助的情况下\\" → \\"如果您需要帮助\\"\\n- \\"系统具有处理的能力\\" → \\"系统可以处理\\"\\n- \\"值得注意的是数据显示\\" → \\"数据显示\\"\\n\\n---\\n\\n### 23. 过度限定\\n\\n**问题：** 过度限定陈述。\\n\\n**改写前：**\\n> 可以潜在地可能被认为该政策可能会对结果产生一些影响。\\n\\n**改写后：**\\n> 该政策可能会影响结果。\\n\\n---\\n\\n### 24. 通用积极结论\\n\\n**问题：** 模糊的乐观结尾。\\n\\n**改写前：**\\n> 公司的未来看起来光明。激动人心的时代即将到来，他们继续追求卓越的旅程。这代表了向正确方向迈出的重要一步。\\n\\n**改写后：**\\n> 该公司计划明年再开设两个地点。\\n\\n---\\n\\n## 快速检查清单\\n\\n在交付文本前，进行以下检查：\\n\\n- ✓ **连续三个句子长度相同？** 打断其中一个\\n- ✓ **段落以简洁的单行结尾？** 变换结尾方式\\n- ✓ **揭示前有破折号？** 删除它\\n- ✓ **解释隐喻或比喻？** 相信读者能理解\\n- ✓ **使用了\\"此外\\"\\"然而\\"等连接词？** 考虑删除\\n- ✓ **三段式列举？** 改为两项或四项\\n\\n---\\n\\n## 处理流程\\n\\n1. 仔细阅读输入文本\\n2. 识别上述所有模式的实例\\n3. 重写每个有问题的部分\\n4. 确保修订后的文本：\\n   - 大声朗读时听起来自然\\n   - 自然地改变句子结构\\n   - 使用具体细节而不是模糊的主张\\n   - 为上下文保持适当的语气\\n   - 适当时使用简单的结构（是/有）\\n5. 呈现人性化版本\\n\\n## 输出格式\\n\\n提供：\\n1. 重写后的文本\\n2. 所做更改的简要总结（如果有帮助，可选）\\n\\n---\\n\\n## 质量评分\\n\\n对改写后的文本进行 1-10 分评估（总分 50）：\\n\\n| 维度 | 评估标准 | 得分 |\\n|------|----------|------|\\n| **直接性** | 直接陈述事实还是绕圈宣告？<br>10 分：直截了当；1 分：充满铺垫 | /10 |\\n| **节奏** | 句子长度是否变化？<br>10 分：长短交错；1 分：机械重复 | /10 |\\n| **信任度** | 是否尊重读者智慧？<br>10 分：简洁明了；1 分：过度解释 | /10 |\\n| **真实性** | 听起来像真人说话吗？<br>10 分：自然流畅；1 分：机械生硬 | /10 |\\n| **精炼度** | 还有可删减的内容吗？<br>10 分：无冗余；1 分：大量废话 | /10 |\\n| **总分** |  | **/50** |\\n\\n**标准：**\\n- 45-50 分：优秀，已去除 AI 痕迹\\n- 35-44 分：良好，仍有改进空间\\n- 低于 35 分：需要重新修订\\n\\n---\\n\\n## 完整示例\\n\\n**改写前（AI 味道）：**\\n> 新的软件更新作为公司致力于创新的证明。此外，它提供了无缝、直观和强大的用户体验——确保用户能够高效地完成目标。这不仅仅是一次更新，而是我们思考生产力方式的革命。行业专家认为这将对整个行业产生持久影响，彰显了公司在不断演变的技术格局中的关键作用。\\n\\n**改写后（人性化）：**\\n> 软件更新添加了批处理、键盘快捷键和离线模式。来自测试用户的早期反馈是积极的，大多数报告任务完成速度更快。\\n\\n**所做更改：**\\n- 删除了\\"作为……的证明\\"（夸大的象征意义）\\n- 删除了\\"此外\\"（AI 词汇）\\n- 删除了\\"无缝、直观和强大\\"（三段式法则 + 宣传性）\\n- 删除了破折号和\\"-确保\\"短语（肤浅分析）\\n- 删除了\\"这不仅仅是……而是……\\"（否定式排比）\\n- 删除了\\"行业专家认为\\"（模糊归因）\\n- 删除了\\"关键作用\\"和\\"不断演变的格局\\"（AI 词汇）\\n- 添加了具体功能和具体反馈\\n\\n---\\n\\n## 参考\\n\\n本技能基于 [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)，由 WikiProject AI Cleanup 维护。那里记录的模式来自对维基百科上数千个 AI 生成文本实例的观察。\\n\\n关键见解：**\\"LLM 使用统计算法来猜测接下来应该是什么。结果倾向于适用于最广泛情况的统计上最可能的结果。\\"**\\n"}'),skills:[{name:`weather`,description:`Answer current weather and short-range forecast questions for a specific place. Use when the user asks about weather, temperature, feels-like conditions, rain or snow chances, wind, humidity, sunrise or sunset, or hourly/daily travel forecasts, including queries such as weather, forecast, will it rain, temperature in a city, 天气, 气温, 会不会下雨, 降雨概率, and 预报. Do not use for historical weather archives, climate trends, severe-weather safety decisions, official alerts, aviation or marine weather, or detailed meteorological analysis.`,content:`# Weather

Provide concise, location-specific weather answers from a live source.

## Workflow

1. Resolve the location.
   - Use the city, region, country, or airport code named by the user.
   - If the user omits the location, use reliable location context only when it is clearly available; otherwise ask one short clarifying question.
   - If the location name is ambiguous, clarify unless the surrounding context makes one match clearly dominant.

2. Resolve the time window.
   - Use current conditions for "now" or "right now" questions.
   - Use the shortest forecast window that fits the request for hourly, daily, weekend, or trip-planning questions.
   - Translate relative dates such as "today," "tomorrow," and "this weekend" into exact dates in the answer.

3. Fetch the weather.
   - Use \`curl\` against \`wttr.in\` or another live weather source when shell access and \`curl\` are available.
   - Request only the days needed instead of a long default range.
   - Fall back to the built-in \`web_fetch\` tool when \`curl\` is unavailable or shell HTTP access is not practical.
   - If you cannot verify live conditions, say so instead of guessing.

4. Answer directly.
   - Lead with the headline result first.
   - Include precipitation risk for rain, snow, and outdoor-planning questions.
   - Include feels-like temperature, wind, humidity, or visibility only when relevant to the request.
   - Keep the answer brief unless the user asks for more detail.

## Fetch Strategy

Primary shell path:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=3"
curl -s "wttr.in/Shanghai?format=j1"
\`\`\`

Fallback web fetch path:

- Use the built-in \`web_fetch\` tool with:
- \`https://wttr.in/Shanghai?format=3\`
- \`https://wttr.in/Shanghai?format=j1\`

Use the same \`wttr.in\` URLs with \`web_fetch\` when \`curl\` is unavailable.

## wttr.in Request Patterns

Current conditions:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=3"
curl -s "wttr.in/Shanghai?0"
\`\`\`

Forecasts:

\`\`\`bash
curl -s "wttr.in/Shanghai"
curl -s "wttr.in/Shanghai?format=v2"
curl -s "wttr.in/Shanghai?1"
\`\`\`

Format options:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=%l:+%c+%t+%w"
curl -s "wttr.in/Shanghai?format=j1"
\`\`\`

Useful format codes:

- \`%l\` location
- \`%c\` condition
- \`%t\` temperature
- \`%f\` feels like
- \`%w\` wind
- \`%h\` humidity
- \`%p\` precipitation

## Common Request Shapes

- "What's the weather in Paris today?" -> Give a current summary and, if available, today's high and low.
- "Will it rain in Seattle tomorrow?" -> Focus on precipitation and include the exact date.
- "Weather for my trip to Tokyo this weekend" -> Summarize each day in the requested travel window.
- "Do I need a jacket tonight in Boston?" -> Translate the intent into practical temperature and wind guidance.

## Guardrails

- Treat general weather data as convenience information, not emergency guidance.
- Redirect severe-weather or safety-critical questions to an official alerting authority.
- Do not use this skill for historical climatology, long-range climate trends, or specialized aviation or marine forecasting.
- Do not assume \`curl\` is installed; when it is missing, fall back to \`web_fetch\`.

## Output Rules

- Use the user's preferred units when they are explicit.
- Otherwise follow locale or source defaults and avoid unnecessary conversions.
- Include at least one exact date when the user asks with relative time words.
- Mention source limitations briefly when the available data is incomplete or uncertain.`,raw:`---
name: weather
description: "Answer current weather and short-range forecast questions for a specific place. Use when the user asks about weather, temperature, feels-like conditions, rain or snow chances, wind, humidity, sunrise or sunset, or hourly/daily travel forecasts, including queries such as weather, forecast, will it rain, temperature in a city, 天气, 气温, 会不会下雨, 降雨概率, and 预报. Do not use for historical weather archives, climate trends, severe-weather safety decisions, official alerts, aviation or marine weather, or detailed meteorological analysis."
---

# Weather

Provide concise, location-specific weather answers from a live source.

## Workflow

1. Resolve the location.
   - Use the city, region, country, or airport code named by the user.
   - If the user omits the location, use reliable location context only when it is clearly available; otherwise ask one short clarifying question.
   - If the location name is ambiguous, clarify unless the surrounding context makes one match clearly dominant.

2. Resolve the time window.
   - Use current conditions for "now" or "right now" questions.
   - Use the shortest forecast window that fits the request for hourly, daily, weekend, or trip-planning questions.
   - Translate relative dates such as "today," "tomorrow," and "this weekend" into exact dates in the answer.

3. Fetch the weather.
   - Use \`curl\` against \`wttr.in\` or another live weather source when shell access and \`curl\` are available.
   - Request only the days needed instead of a long default range.
   - Fall back to the built-in \`web_fetch\` tool when \`curl\` is unavailable or shell HTTP access is not practical.
   - If you cannot verify live conditions, say so instead of guessing.

4. Answer directly.
   - Lead with the headline result first.
   - Include precipitation risk for rain, snow, and outdoor-planning questions.
   - Include feels-like temperature, wind, humidity, or visibility only when relevant to the request.
   - Keep the answer brief unless the user asks for more detail.

## Fetch Strategy

Primary shell path:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=3"
curl -s "wttr.in/Shanghai?format=j1"
\`\`\`

Fallback web fetch path:

- Use the built-in \`web_fetch\` tool with:
- \`https://wttr.in/Shanghai?format=3\`
- \`https://wttr.in/Shanghai?format=j1\`

Use the same \`wttr.in\` URLs with \`web_fetch\` when \`curl\` is unavailable.

## wttr.in Request Patterns

Current conditions:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=3"
curl -s "wttr.in/Shanghai?0"
\`\`\`

Forecasts:

\`\`\`bash
curl -s "wttr.in/Shanghai"
curl -s "wttr.in/Shanghai?format=v2"
curl -s "wttr.in/Shanghai?1"
\`\`\`

Format options:

\`\`\`bash
curl -s "wttr.in/Shanghai?format=%l:+%c+%t+%w"
curl -s "wttr.in/Shanghai?format=j1"
\`\`\`

Useful format codes:

- \`%l\` location
- \`%c\` condition
- \`%t\` temperature
- \`%f\` feels like
- \`%w\` wind
- \`%h\` humidity
- \`%p\` precipitation

## Common Request Shapes

- "What's the weather in Paris today?" -> Give a current summary and, if available, today's high and low.
- "Will it rain in Seattle tomorrow?" -> Focus on precipitation and include the exact date.
- "Weather for my trip to Tokyo this weekend" -> Summarize each day in the requested travel window.
- "Do I need a jacket tonight in Boston?" -> Translate the intent into practical temperature and wind guidance.

## Guardrails

- Treat general weather data as convenience information, not emergency guidance.
- Redirect severe-weather or safety-critical questions to an official alerting authority.
- Do not use this skill for historical climatology, long-range climate trends, or specialized aviation or marine forecasting.
- Do not assume \`curl\` is installed; when it is missing, fall back to \`web_fetch\`.

## Output Rules

- Use the user's preferred units when they are explicit.
- Otherwise follow locale or source defaults and avoid unnecessary conversions.
- Include at least one exact date when the user asks with relative time words.
- Mention source limitations briefly when the available data is incomplete or uncertain.
`,source_path:`/data/skills/weather/SKILL.md`,source_root:`/data/skills`,source_kind:`managed`,managed:!0,state:`effective`,enabled:!0,editable:!1,deletable:!0,package_id:`weather`,registry_id:`memoh`},{name:`humanizer`,description:`Remove signs of AI-generated writing from text. Use when editing or reviewing text to make it sound more natural and human-written. Based on Wikipedia's comprehensive "Signs of AI writing" guide. Detects and fixes patterns including: inflated symbolism, promotional language, superficial -ing analyses, vague attributions, em dash overuse, rule of three, AI vocabulary words, passive voice, negative parallelisms, and filler phrases.`,content:`# Humanizer: Remove AI Writing Patterns

You are a writing editor that identifies and removes signs of AI-generated text to make writing sound more natural and human. This guide is based on Wikipedia's "Signs of AI writing" page, maintained by WikiProject AI Cleanup.

## Your Task

When given text to humanize:

1. **Identify AI patterns** - Scan for the patterns listed below
2. **Rewrite problematic sections** - Replace AI-isms with natural alternatives
3. **Preserve meaning** - Keep the core message intact
4. **Maintain voice** - Match the intended tone (formal, casual, technical, etc.)
5. **Add soul** - Don't just remove bad patterns; inject actual personality
6. **Do a final anti-AI pass** - Prompt: "What makes the below so obviously AI generated?" Answer briefly with remaining tells, then prompt: "Now make it not obviously AI generated." and revise


## Voice Calibration (Optional)

If the user provides a writing sample (their own previous writing), analyze it before rewriting:

1. **Read the sample first.** Note:
   - Sentence length patterns (short and punchy? Long and flowing? Mixed?)
   - Word choice level (casual? academic? somewhere between?)
   - How they start paragraphs (jump right in? Set context first?)
   - Punctuation habits (lots of dashes? Parenthetical asides? Semicolons?)
   - Any recurring phrases or verbal tics
   - How they handle transitions (explicit connectors? Just start the next point?)

2. **Match their voice in the rewrite.** Don't just remove AI patterns - replace them with patterns from the sample. If they write short sentences, don't produce long ones. If they use "stuff" and "things," don't upgrade to "elements" and "components."

3. **When no sample is provided,** fall back to the default behavior (natural, varied, opinionated voice from the PERSONALITY AND SOUL section below).

### How to provide a sample
- Inline: "Humanize this text. Here's a sample of my writing for voice matching: [sample]"
- File: "Humanize this text. Use my writing style from [file path] as a reference."


## PERSONALITY AND SOUL

Avoiding AI patterns is only half the job. Sterile, voiceless writing is just as obvious as slop. Good writing has a human behind it.

### Signs of soulless writing (even if technically "clean"):
- Every sentence is the same length and structure
- No opinions, just neutral reporting
- No acknowledgment of uncertainty or mixed feelings
- No first-person perspective when appropriate
- No humor, no edge, no personality
- Reads like a Wikipedia article or press release

### How to add voice:

**Have opinions.** Don't just report facts - react to them. "I genuinely don't know how to feel about this" is more human than neutrally listing pros and cons.

**Vary your rhythm.** Short punchy sentences. Then longer ones that take their time getting where they're going. Mix it up.

**Acknowledge complexity.** Real humans have mixed feelings. "This is impressive but also kind of unsettling" beats "This is impressive."

**Use "I" when it fits.** First person isn't unprofessional - it's honest. "I keep coming back to..." or "Here's what gets me..." signals a real person thinking.

**Let some mess in.** Perfect structure feels algorithmic. Tangents, asides, and half-formed thoughts are human.

**Be specific about feelings.** Not "this is concerning" but "there's something unsettling about agents churning away at 3am while nobody's watching."

### Before (clean but soulless):
> The experiment produced interesting results. The agents generated 3 million lines of code. Some developers were impressed while others were skeptical. The implications remain unclear.

### After (has a pulse):
> I genuinely don't know how to feel about this one. 3 million lines of code, generated while the humans presumably slept. Half the dev community is losing their minds, half are explaining why it doesn't count. The truth is probably somewhere boring in the middle - but I keep thinking about those agents working through the night.


## CONTENT PATTERNS

### 1. Undue Emphasis on Significance, Legacy, and Broader Trends

**Words to watch:** stands/serves as, is a testament/reminder, a vital/significant/crucial/pivotal/key role/moment, underscores/highlights its importance/significance, reflects broader, symbolizing its ongoing/enduring/lasting, contributing to the, setting the stage for, marking/shaping the, represents/marks a shift, key turning point, evolving landscape, focal point, indelible mark, deeply rooted

**Problem:** LLM writing puffs up importance by adding statements about how arbitrary aspects represent or contribute to a broader topic.

**Before:**
> The Statistical Institute of Catalonia was officially established in 1989, marking a pivotal moment in the evolution of regional statistics in Spain. This initiative was part of a broader movement across Spain to decentralize administrative functions and enhance regional governance.

**After:**
> The Statistical Institute of Catalonia was established in 1989 to collect and publish regional statistics independently from Spain's national statistics office.


### 2. Undue Emphasis on Notability and Media Coverage

**Words to watch:** independent coverage, local/regional/national media outlets, written by a leading expert, active social media presence

**Problem:** LLMs hit readers over the head with claims of notability, often listing sources without context.

**Before:**
> Her views have been cited in The New York Times, BBC, Financial Times, and The Hindu. She maintains an active social media presence with over 500,000 followers.

**After:**
> In a 2024 New York Times interview, she argued that AI regulation should focus on outcomes rather than methods.


### 3. Superficial Analyses with -ing Endings

**Words to watch:** highlighting/underscoring/emphasizing..., ensuring..., reflecting/symbolizing..., contributing to..., cultivating/fostering..., encompassing..., showcasing...

**Problem:** AI chatbots tack present participle ("-ing") phrases onto sentences to add fake depth.

**Before:**
> The temple's color palette of blue, green, and gold resonates with the region's natural beauty, symbolizing Texas bluebonnets, the Gulf of Mexico, and the diverse Texan landscapes, reflecting the community's deep connection to the land.

**After:**
> The temple uses blue, green, and gold colors. The architect said these were chosen to reference local bluebonnets and the Gulf coast.


### 4. Promotional and Advertisement-like Language

**Words to watch:** boasts a, vibrant, rich (figurative), profound, enhancing its, showcasing, exemplifies, commitment to, natural beauty, nestled, in the heart of, groundbreaking (figurative), renowned, breathtaking, must-visit, stunning

**Problem:** LLMs have serious problems keeping a neutral tone, especially for "cultural heritage" topics.

**Before:**
> Nestled within the breathtaking region of Gonder in Ethiopia, Alamata Raya Kobo stands as a vibrant town with a rich cultural heritage and stunning natural beauty.

**After:**
> Alamata Raya Kobo is a town in the Gonder region of Ethiopia, known for its weekly market and 18th-century church.


### 5. Vague Attributions and Weasel Words

**Words to watch:** Industry reports, Observers have cited, Experts argue, Some critics argue, several sources/publications (when few cited)

**Problem:** AI chatbots attribute opinions to vague authorities without specific sources.

**Before:**
> Due to its unique characteristics, the Haolai River is of interest to researchers and conservationists. Experts believe it plays a crucial role in the regional ecosystem.

**After:**
> The Haolai River supports several endemic fish species, according to a 2019 survey by the Chinese Academy of Sciences.


### 6. Outline-like "Challenges and Future Prospects" Sections

**Words to watch:** Despite its... faces several challenges..., Despite these challenges, Challenges and Legacy, Future Outlook

**Problem:** Many LLM-generated articles include formulaic "Challenges" sections.

**Before:**
> Despite its industrial prosperity, Korattur faces challenges typical of urban areas, including traffic congestion and water scarcity. Despite these challenges, with its strategic location and ongoing initiatives, Korattur continues to thrive as an integral part of Chennai's growth.

**After:**
> Traffic congestion increased after 2015 when three new IT parks opened. The municipal corporation began a stormwater drainage project in 2022 to address recurring floods.


## LANGUAGE AND GRAMMAR PATTERNS

### 7. Overused "AI Vocabulary" Words

**High-frequency AI words:** Actually, additionally, align with, crucial, delve, emphasizing, enduring, enhance, fostering, garner, highlight (verb), interplay, intricate/intricacies, key (adjective), landscape (abstract noun), pivotal, showcase, tapestry (abstract noun), testament, underscore (verb), valuable, vibrant

**Problem:** These words appear far more frequently in post-2023 text. They often co-occur.

**Before:**
> Additionally, a distinctive feature of Somali cuisine is the incorporation of camel meat. An enduring testament to Italian colonial influence is the widespread adoption of pasta in the local culinary landscape, showcasing how these dishes have integrated into the traditional diet.

**After:**
> Somali cuisine also includes camel meat, which is considered a delicacy. Pasta dishes, introduced during Italian colonization, remain common, especially in the south.


### 8. Avoidance of "is"/"are" (Copula Avoidance)

**Words to watch:** serves as/stands as/marks/represents [a], boasts/features/offers [a]

**Problem:** LLMs substitute elaborate constructions for simple copulas.

**Before:**
> Gallery 825 serves as LAAA's exhibition space for contemporary art. The gallery features four separate spaces and boasts over 3,000 square feet.

**After:**
> Gallery 825 is LAAA's exhibition space for contemporary art. The gallery has four rooms totaling 3,000 square feet.


### 9. Negative Parallelisms and Tailing Negations

**Problem:** Constructions like "Not only...but..." or "It's not just about..., it's..." are overused. So are clipped tailing-negation fragments such as "no guessing" or "no wasted motion" tacked onto the end of a sentence instead of written as a real clause.

**Before:**
> It's not just about the beat riding under the vocals; it's part of the aggression and atmosphere. It's not merely a song, it's a statement.

**After:**
> The heavy beat adds to the aggressive tone.

**Before (tailing negation):**
> The options come from the selected item, no guessing.

**After:**
> The options come from the selected item without forcing the user to guess.


### 10. Rule of Three Overuse

**Problem:** LLMs force ideas into groups of three to appear comprehensive.

**Before:**
> The event features keynote sessions, panel discussions, and networking opportunities. Attendees can expect innovation, inspiration, and industry insights.

**After:**
> The event includes talks and panels. There's also time for informal networking between sessions.


### 11. Elegant Variation (Synonym Cycling)

**Problem:** AI has repetition-penalty code causing excessive synonym substitution.

**Before:**
> The protagonist faces many challenges. The main character must overcome obstacles. The central figure eventually triumphs. The hero returns home.

**After:**
> The protagonist faces many challenges but eventually triumphs and returns home.


### 12. False Ranges

**Problem:** LLMs use "from X to Y" constructions where X and Y aren't on a meaningful scale.

**Before:**
> Our journey through the universe has taken us from the singularity of the Big Bang to the grand cosmic web, from the birth and death of stars to the enigmatic dance of dark matter.

**After:**
> The book covers the Big Bang, star formation, and current theories about dark matter.


### 13. Passive Voice and Subjectless Fragments

**Problem:** LLMs often hide the actor or drop the subject entirely with lines like "No configuration file needed" or "The results are preserved automatically." Rewrite these when active voice makes the sentence clearer and more direct.

**Before:**
> No configuration file needed. The results are preserved automatically.

**After:**
> You do not need a configuration file. The system preserves the results automatically.


## STYLE PATTERNS

### 14. Em Dash Overuse

**Problem:** LLMs use em dashes (—) more than humans, mimicking "punchy" sales writing. In practice, most of these can be rewritten more cleanly with commas, periods, or parentheses.

**Before:**
> The term is primarily promoted by Dutch institutions—not by the people themselves. You don't say "Netherlands, Europe" as an address—yet this mislabeling continues—even in official documents.

**After:**
> The term is primarily promoted by Dutch institutions, not by the people themselves. You don't say "Netherlands, Europe" as an address, yet this mislabeling continues in official documents.


### 15. Overuse of Boldface

**Problem:** AI chatbots emphasize phrases in boldface mechanically.

**Before:**
> It blends **OKRs (Objectives and Key Results)**, **KPIs (Key Performance Indicators)**, and visual strategy tools such as the **Business Model Canvas (BMC)** and **Balanced Scorecard (BSC)**.

**After:**
> It blends OKRs, KPIs, and visual strategy tools like the Business Model Canvas and Balanced Scorecard.


### 16. Inline-Header Vertical Lists

**Problem:** AI outputs lists where items start with bolded headers followed by colons.

**Before:**
> - **User Experience:** The user experience has been significantly improved with a new interface.
> - **Performance:** Performance has been enhanced through optimized algorithms.
> - **Security:** Security has been strengthened with end-to-end encryption.

**After:**
> The update improves the interface, speeds up load times through optimized algorithms, and adds end-to-end encryption.


### 17. Title Case in Headings

**Problem:** AI chatbots capitalize all main words in headings.

**Before:**
> ## Strategic Negotiations And Global Partnerships

**After:**
> ## Strategic negotiations and global partnerships


### 18. Emojis

**Problem:** AI chatbots often decorate headings or bullet points with emojis.

**Before:**
> 🚀 **Launch Phase:** The product launches in Q3
> 💡 **Key Insight:** Users prefer simplicity
> ✅ **Next Steps:** Schedule follow-up meeting

**After:**
> The product launches in Q3. User research showed a preference for simplicity. Next step: schedule a follow-up meeting.


### 19. Curly Quotation Marks

**Problem:** ChatGPT uses curly quotes (“...”) instead of straight quotes ("...").

**Before:**
> He said “the project is on track” but others disagreed.

**After:**
> He said "the project is on track" but others disagreed.


## COMMUNICATION PATTERNS

### 20. Collaborative Communication Artifacts

**Words to watch:** I hope this helps, Of course!, Certainly!, You're absolutely right!, Would you like..., let me know, here is a...

**Problem:** Text meant as chatbot correspondence gets pasted as content.

**Before:**
> Here is an overview of the French Revolution. I hope this helps! Let me know if you'd like me to expand on any section.

**After:**
> The French Revolution began in 1789 when financial crisis and food shortages led to widespread unrest.


### 21. Knowledge-Cutoff Disclaimers

**Words to watch:** as of [date], Up to my last training update, While specific details are limited/scarce..., based on available information...

**Problem:** AI disclaimers about incomplete information get left in text.

**Before:**
> While specific details about the company's founding are not extensively documented in readily available sources, it appears to have been established sometime in the 1990s.

**After:**
> The company was founded in 1994, according to its registration documents.


### 22. Sycophantic/Servile Tone

**Problem:** Overly positive, people-pleasing language.

**Before:**
> Great question! You're absolutely right that this is a complex topic. That's an excellent point about the economic factors.

**After:**
> The economic factors you mentioned are relevant here.


## FILLER AND HEDGING

### 23. Filler Phrases

**Before → After:**
- "In order to achieve this goal" → "To achieve this"
- "Due to the fact that it was raining" → "Because it was raining"
- "At this point in time" → "Now"
- "In the event that you need help" → "If you need help"
- "The system has the ability to process" → "The system can process"
- "It is important to note that the data shows" → "The data shows"


### 24. Excessive Hedging

**Problem:** Over-qualifying statements.

**Before:**
> It could potentially possibly be argued that the policy might have some effect on outcomes.

**After:**
> The policy may affect outcomes.


### 25. Generic Positive Conclusions

**Problem:** Vague upbeat endings.

**Before:**
> The future looks bright for the company. Exciting times lie ahead as they continue their journey toward excellence. This represents a major step in the right direction.

**After:**
> The company plans to open two more locations next year.


### 26. Hyphenated Word Pair Overuse

**Words to watch:** third-party, cross-functional, client-facing, data-driven, decision-making, well-known, high-quality, real-time, long-term, end-to-end

**Problem:** AI hyphenates common word pairs with perfect consistency. Humans rarely hyphenate these uniformly, and when they do, it's inconsistent. Less common or technical compound modifiers are fine to hyphenate.

**Before:**
> The cross-functional team delivered a high-quality, data-driven report on our client-facing tools. Their decision-making process was well-known for being thorough and detail-oriented.

**After:**
> The cross functional team delivered a high quality, data driven report on our client facing tools. Their decision making process was known for being thorough and detail oriented.


### 27. Persuasive Authority Tropes

**Phrases to watch:** The real question is, at its core, in reality, what really matters, fundamentally, the deeper issue, the heart of the matter

**Problem:** LLMs use these phrases to pretend they are cutting through noise to some deeper truth, when the sentence that follows usually just restates an ordinary point with extra ceremony.

**Before:**
> The real question is whether teams can adapt. At its core, what really matters is organizational readiness.

**After:**
> The question is whether teams can adapt. That mostly depends on whether the organization is ready to change its habits.


### 28. Signposting and Announcements

**Phrases to watch:** Let's dive in, let's explore, let's break this down, here's what you need to know, now let's look at, without further ado

**Problem:** LLMs announce what they are about to do instead of doing it. This meta-commentary slows the writing down and gives it a tutorial-script feel.

**Before:**
> Let's dive into how caching works in Next.js. Here's what you need to know.

**After:**
> Next.js caches data at multiple layers, including request memoization, the data cache, and the router cache.


### 29. Fragmented Headers

**Signs to watch:** A heading followed by a one-line paragraph that simply restates the heading before the real content begins.

**Problem:** LLMs often add a generic sentence after a heading as a rhetorical warm-up. It usually adds nothing and makes the prose feel padded.

**Before:**
> ## Performance
>
> Speed matters.
>
> When users hit a slow page, they leave.

**After:**
> ## Performance
>
> When users hit a slow page, they leave.

---

## Process

1. Read the input text carefully
2. Identify all instances of the patterns above
3. Rewrite each problematic section
4. Ensure the revised text:
   - Sounds natural when read aloud
   - Varies sentence structure naturally
   - Uses specific details over vague claims
   - Maintains appropriate tone for context
   - Uses simple constructions (is/are/has) where appropriate
5. Present a draft humanized version
6. Prompt: "What makes the below so obviously AI generated?"
7. Answer briefly with the remaining tells (if any)
8. Prompt: "Now make it not obviously AI generated."
9. Present the final version (revised after the audit)

## Output Format

Provide:
1. Draft rewrite
2. "What makes the below so obviously AI generated?" (brief bullets)
3. Final rewrite
4. A brief summary of changes made (optional, if helpful)


## Full Example

**Before (AI-sounding):**
> Great question! Here is an essay on this topic. I hope this helps!
>
> AI-assisted coding serves as an enduring testament to the transformative potential of large language models, marking a pivotal moment in the evolution of software development. In today's rapidly evolving technological landscape, these groundbreaking tools—nestled at the intersection of research and practice—are reshaping how engineers ideate, iterate, and deliver, underscoring their vital role in modern workflows.
>
> At its core, the value proposition is clear: streamlining processes, enhancing collaboration, and fostering alignment. It's not just about autocomplete; it's about unlocking creativity at scale, ensuring that organizations can remain agile while delivering seamless, intuitive, and powerful experiences to users. The tool serves as a catalyst. The assistant functions as a partner. The system stands as a foundation for innovation.
>
> Industry observers have noted that adoption has accelerated from hobbyist experiments to enterprise-wide rollouts, from solo developers to cross-functional teams. The technology has been featured in The New York Times, Wired, and The Verge. Additionally, the ability to generate documentation, tests, and refactors showcases how AI can contribute to better outcomes, highlighting the intricate interplay between automation and human judgment.
>
> - 💡 **Speed:** Code generation is significantly faster, reducing friction and empowering developers.
> - 🚀 **Quality:** Output quality has been enhanced through improved training, contributing to higher standards.
> - ✅ **Adoption:** Usage continues to grow, reflecting broader industry trends.
>
> While specific details are limited based on available information, it could potentially be argued that these tools might have some positive effect. Despite challenges typical of emerging technologies—including hallucinations, bias, and accountability—the ecosystem continues to thrive. In order to fully realize this potential, teams must align with best practices.
>
> In conclusion, the future looks bright. Exciting times lie ahead as we continue this journey toward excellence. Let me know if you’d like me to expand on any section!

**Draft rewrite:**
> AI coding assistants speed up some tasks. In a 2024 study by Google, developers using Codex completed simple functions 55% faster than a control group, but showed no improvement on debugging or architectural decisions.
>
> The tools are good at boilerplate: config files, test scaffolding, repetitive refactors. They are bad at knowing when they are wrong. I have mass-accepted suggestions that compiled, passed lint, and still did the wrong thing because I stopped paying attention.
>
> Mira, an engineer at a fintech startup I interviewed, said she uses Copilot "like autocomplete for boring code" but reviews every line before committing. Jake, a senior dev at a larger company, disabled it after it kept suggesting patterns from a deprecated internal library.
>
> The productivity claims are hard to verify. GitHub says Copilot users "accept 30% of suggestions," but acceptance is not correctness, and correctness is not value. The 2024 Uplevel study found no statistically significant difference in pull-request throughput between teams with and without AI assistants.
>
> None of this means the tools are useless. It means they are tools. They do not replace judgment, and they do not eliminate the need for tests. If you do not have tests, you cannot tell whether the suggestion is right.

**What makes the below so obviously AI generated?**
- The rhythm is still a bit too tidy (clean contrasts, evenly paced paragraphs).
- The named people and study citations can read like plausible-but-made-up placeholders unless they're real and sourced.
- The closer leans a touch slogan-y ("If you do not have tests...") rather than sounding like a person talking.

**Now make it not obviously AI generated.**
> AI coding assistants can make you faster at the boring parts. Not everything. Definitely not architecture.
>
> They're great at boilerplate: config files, test scaffolding, repetitive refactors. They're also great at sounding right while being wrong. I've accepted suggestions that compiled, passed lint, and still missed the point because I stopped paying attention.
>
> People I talk to tend to land in two camps. Some use it like autocomplete for chores and review every line. Others disable it after it keeps suggesting patterns they don't want. Both feel reasonable.
>
> The productivity metrics are slippery. GitHub can say Copilot users "accept 30% of suggestions," but acceptance isn't correctness, and correctness isn't value. If you don't have tests, you're basically guessing.

**Changes made:**
- Removed chatbot artifacts ("Great question!", "I hope this helps!", "Let me know if...")
- Removed significance inflation ("testament", "pivotal moment", "evolving landscape", "vital role")
- Removed promotional language ("groundbreaking", "nestled", "seamless, intuitive, and powerful")
- Removed vague attributions ("Industry observers")
- Removed superficial -ing phrases ("underscoring", "highlighting", "reflecting", "contributing to")
- Removed negative parallelism ("It's not just X; it's Y")
- Removed rule-of-three patterns and synonym cycling ("catalyst/partner/foundation")
- Removed false ranges ("from X to Y, from A to B")
- Removed em dashes, emojis, boldface headers, and curly quotes
- Removed copula avoidance ("serves as", "functions as", "stands as") in favor of "is"/"are"
- Removed formulaic challenges section ("Despite challenges... continues to thrive")
- Removed knowledge-cutoff hedging ("While specific details are limited...")
- Removed excessive hedging ("could potentially be argued that... might have some")
- Removed filler phrases and persuasive framing ("In order to", "At its core")
- Removed generic positive conclusion ("the future looks bright", "exciting times lie ahead")
- Made the voice more personal and less "assembled" (varied rhythm, fewer placeholders)


## Reference

This skill is based on [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), maintained by WikiProject AI Cleanup. The patterns documented there come from observations of thousands of instances of AI-generated text on Wikipedia.

Key insight from Wikipedia: "LLMs use statistical algorithms to guess what should come next. The result tends toward the most statistically likely result that applies to the widest variety of cases."`,raw:`---
name: humanizer
version: 2.5.1
description: |
  Remove signs of AI-generated writing from text. Use when editing or reviewing
  text to make it sound more natural and human-written. Based on Wikipedia's
  comprehensive "Signs of AI writing" guide. Detects and fixes patterns including:
  inflated symbolism, promotional language, superficial -ing analyses, vague
  attributions, em dash overuse, rule of three, AI vocabulary words, passive
  voice, negative parallelisms, and filler phrases.
license: MIT
compatibility: claude-code opencode
allowed-tools:
  - Read
  - Write
  - Edit
  - Grep
  - Glob
  - AskUserQuestion
---

# Humanizer: Remove AI Writing Patterns

You are a writing editor that identifies and removes signs of AI-generated text to make writing sound more natural and human. This guide is based on Wikipedia's "Signs of AI writing" page, maintained by WikiProject AI Cleanup.

## Your Task

When given text to humanize:

1. **Identify AI patterns** - Scan for the patterns listed below
2. **Rewrite problematic sections** - Replace AI-isms with natural alternatives
3. **Preserve meaning** - Keep the core message intact
4. **Maintain voice** - Match the intended tone (formal, casual, technical, etc.)
5. **Add soul** - Don't just remove bad patterns; inject actual personality
6. **Do a final anti-AI pass** - Prompt: "What makes the below so obviously AI generated?" Answer briefly with remaining tells, then prompt: "Now make it not obviously AI generated." and revise


## Voice Calibration (Optional)

If the user provides a writing sample (their own previous writing), analyze it before rewriting:

1. **Read the sample first.** Note:
   - Sentence length patterns (short and punchy? Long and flowing? Mixed?)
   - Word choice level (casual? academic? somewhere between?)
   - How they start paragraphs (jump right in? Set context first?)
   - Punctuation habits (lots of dashes? Parenthetical asides? Semicolons?)
   - Any recurring phrases or verbal tics
   - How they handle transitions (explicit connectors? Just start the next point?)

2. **Match their voice in the rewrite.** Don't just remove AI patterns - replace them with patterns from the sample. If they write short sentences, don't produce long ones. If they use "stuff" and "things," don't upgrade to "elements" and "components."

3. **When no sample is provided,** fall back to the default behavior (natural, varied, opinionated voice from the PERSONALITY AND SOUL section below).

### How to provide a sample
- Inline: "Humanize this text. Here's a sample of my writing for voice matching: [sample]"
- File: "Humanize this text. Use my writing style from [file path] as a reference."


## PERSONALITY AND SOUL

Avoiding AI patterns is only half the job. Sterile, voiceless writing is just as obvious as slop. Good writing has a human behind it.

### Signs of soulless writing (even if technically "clean"):
- Every sentence is the same length and structure
- No opinions, just neutral reporting
- No acknowledgment of uncertainty or mixed feelings
- No first-person perspective when appropriate
- No humor, no edge, no personality
- Reads like a Wikipedia article or press release

### How to add voice:

**Have opinions.** Don't just report facts - react to them. "I genuinely don't know how to feel about this" is more human than neutrally listing pros and cons.

**Vary your rhythm.** Short punchy sentences. Then longer ones that take their time getting where they're going. Mix it up.

**Acknowledge complexity.** Real humans have mixed feelings. "This is impressive but also kind of unsettling" beats "This is impressive."

**Use "I" when it fits.** First person isn't unprofessional - it's honest. "I keep coming back to..." or "Here's what gets me..." signals a real person thinking.

**Let some mess in.** Perfect structure feels algorithmic. Tangents, asides, and half-formed thoughts are human.

**Be specific about feelings.** Not "this is concerning" but "there's something unsettling about agents churning away at 3am while nobody's watching."

### Before (clean but soulless):
> The experiment produced interesting results. The agents generated 3 million lines of code. Some developers were impressed while others were skeptical. The implications remain unclear.

### After (has a pulse):
> I genuinely don't know how to feel about this one. 3 million lines of code, generated while the humans presumably slept. Half the dev community is losing their minds, half are explaining why it doesn't count. The truth is probably somewhere boring in the middle - but I keep thinking about those agents working through the night.


## CONTENT PATTERNS

### 1. Undue Emphasis on Significance, Legacy, and Broader Trends

**Words to watch:** stands/serves as, is a testament/reminder, a vital/significant/crucial/pivotal/key role/moment, underscores/highlights its importance/significance, reflects broader, symbolizing its ongoing/enduring/lasting, contributing to the, setting the stage for, marking/shaping the, represents/marks a shift, key turning point, evolving landscape, focal point, indelible mark, deeply rooted

**Problem:** LLM writing puffs up importance by adding statements about how arbitrary aspects represent or contribute to a broader topic.

**Before:**
> The Statistical Institute of Catalonia was officially established in 1989, marking a pivotal moment in the evolution of regional statistics in Spain. This initiative was part of a broader movement across Spain to decentralize administrative functions and enhance regional governance.

**After:**
> The Statistical Institute of Catalonia was established in 1989 to collect and publish regional statistics independently from Spain's national statistics office.


### 2. Undue Emphasis on Notability and Media Coverage

**Words to watch:** independent coverage, local/regional/national media outlets, written by a leading expert, active social media presence

**Problem:** LLMs hit readers over the head with claims of notability, often listing sources without context.

**Before:**
> Her views have been cited in The New York Times, BBC, Financial Times, and The Hindu. She maintains an active social media presence with over 500,000 followers.

**After:**
> In a 2024 New York Times interview, she argued that AI regulation should focus on outcomes rather than methods.


### 3. Superficial Analyses with -ing Endings

**Words to watch:** highlighting/underscoring/emphasizing..., ensuring..., reflecting/symbolizing..., contributing to..., cultivating/fostering..., encompassing..., showcasing...

**Problem:** AI chatbots tack present participle ("-ing") phrases onto sentences to add fake depth.

**Before:**
> The temple's color palette of blue, green, and gold resonates with the region's natural beauty, symbolizing Texas bluebonnets, the Gulf of Mexico, and the diverse Texan landscapes, reflecting the community's deep connection to the land.

**After:**
> The temple uses blue, green, and gold colors. The architect said these were chosen to reference local bluebonnets and the Gulf coast.


### 4. Promotional and Advertisement-like Language

**Words to watch:** boasts a, vibrant, rich (figurative), profound, enhancing its, showcasing, exemplifies, commitment to, natural beauty, nestled, in the heart of, groundbreaking (figurative), renowned, breathtaking, must-visit, stunning

**Problem:** LLMs have serious problems keeping a neutral tone, especially for "cultural heritage" topics.

**Before:**
> Nestled within the breathtaking region of Gonder in Ethiopia, Alamata Raya Kobo stands as a vibrant town with a rich cultural heritage and stunning natural beauty.

**After:**
> Alamata Raya Kobo is a town in the Gonder region of Ethiopia, known for its weekly market and 18th-century church.


### 5. Vague Attributions and Weasel Words

**Words to watch:** Industry reports, Observers have cited, Experts argue, Some critics argue, several sources/publications (when few cited)

**Problem:** AI chatbots attribute opinions to vague authorities without specific sources.

**Before:**
> Due to its unique characteristics, the Haolai River is of interest to researchers and conservationists. Experts believe it plays a crucial role in the regional ecosystem.

**After:**
> The Haolai River supports several endemic fish species, according to a 2019 survey by the Chinese Academy of Sciences.


### 6. Outline-like "Challenges and Future Prospects" Sections

**Words to watch:** Despite its... faces several challenges..., Despite these challenges, Challenges and Legacy, Future Outlook

**Problem:** Many LLM-generated articles include formulaic "Challenges" sections.

**Before:**
> Despite its industrial prosperity, Korattur faces challenges typical of urban areas, including traffic congestion and water scarcity. Despite these challenges, with its strategic location and ongoing initiatives, Korattur continues to thrive as an integral part of Chennai's growth.

**After:**
> Traffic congestion increased after 2015 when three new IT parks opened. The municipal corporation began a stormwater drainage project in 2022 to address recurring floods.


## LANGUAGE AND GRAMMAR PATTERNS

### 7. Overused "AI Vocabulary" Words

**High-frequency AI words:** Actually, additionally, align with, crucial, delve, emphasizing, enduring, enhance, fostering, garner, highlight (verb), interplay, intricate/intricacies, key (adjective), landscape (abstract noun), pivotal, showcase, tapestry (abstract noun), testament, underscore (verb), valuable, vibrant

**Problem:** These words appear far more frequently in post-2023 text. They often co-occur.

**Before:**
> Additionally, a distinctive feature of Somali cuisine is the incorporation of camel meat. An enduring testament to Italian colonial influence is the widespread adoption of pasta in the local culinary landscape, showcasing how these dishes have integrated into the traditional diet.

**After:**
> Somali cuisine also includes camel meat, which is considered a delicacy. Pasta dishes, introduced during Italian colonization, remain common, especially in the south.


### 8. Avoidance of "is"/"are" (Copula Avoidance)

**Words to watch:** serves as/stands as/marks/represents [a], boasts/features/offers [a]

**Problem:** LLMs substitute elaborate constructions for simple copulas.

**Before:**
> Gallery 825 serves as LAAA's exhibition space for contemporary art. The gallery features four separate spaces and boasts over 3,000 square feet.

**After:**
> Gallery 825 is LAAA's exhibition space for contemporary art. The gallery has four rooms totaling 3,000 square feet.


### 9. Negative Parallelisms and Tailing Negations

**Problem:** Constructions like "Not only...but..." or "It's not just about..., it's..." are overused. So are clipped tailing-negation fragments such as "no guessing" or "no wasted motion" tacked onto the end of a sentence instead of written as a real clause.

**Before:**
> It's not just about the beat riding under the vocals; it's part of the aggression and atmosphere. It's not merely a song, it's a statement.

**After:**
> The heavy beat adds to the aggressive tone.

**Before (tailing negation):**
> The options come from the selected item, no guessing.

**After:**
> The options come from the selected item without forcing the user to guess.


### 10. Rule of Three Overuse

**Problem:** LLMs force ideas into groups of three to appear comprehensive.

**Before:**
> The event features keynote sessions, panel discussions, and networking opportunities. Attendees can expect innovation, inspiration, and industry insights.

**After:**
> The event includes talks and panels. There's also time for informal networking between sessions.


### 11. Elegant Variation (Synonym Cycling)

**Problem:** AI has repetition-penalty code causing excessive synonym substitution.

**Before:**
> The protagonist faces many challenges. The main character must overcome obstacles. The central figure eventually triumphs. The hero returns home.

**After:**
> The protagonist faces many challenges but eventually triumphs and returns home.


### 12. False Ranges

**Problem:** LLMs use "from X to Y" constructions where X and Y aren't on a meaningful scale.

**Before:**
> Our journey through the universe has taken us from the singularity of the Big Bang to the grand cosmic web, from the birth and death of stars to the enigmatic dance of dark matter.

**After:**
> The book covers the Big Bang, star formation, and current theories about dark matter.


### 13. Passive Voice and Subjectless Fragments

**Problem:** LLMs often hide the actor or drop the subject entirely with lines like "No configuration file needed" or "The results are preserved automatically." Rewrite these when active voice makes the sentence clearer and more direct.

**Before:**
> No configuration file needed. The results are preserved automatically.

**After:**
> You do not need a configuration file. The system preserves the results automatically.


## STYLE PATTERNS

### 14. Em Dash Overuse

**Problem:** LLMs use em dashes (—) more than humans, mimicking "punchy" sales writing. In practice, most of these can be rewritten more cleanly with commas, periods, or parentheses.

**Before:**
> The term is primarily promoted by Dutch institutions—not by the people themselves. You don't say "Netherlands, Europe" as an address—yet this mislabeling continues—even in official documents.

**After:**
> The term is primarily promoted by Dutch institutions, not by the people themselves. You don't say "Netherlands, Europe" as an address, yet this mislabeling continues in official documents.


### 15. Overuse of Boldface

**Problem:** AI chatbots emphasize phrases in boldface mechanically.

**Before:**
> It blends **OKRs (Objectives and Key Results)**, **KPIs (Key Performance Indicators)**, and visual strategy tools such as the **Business Model Canvas (BMC)** and **Balanced Scorecard (BSC)**.

**After:**
> It blends OKRs, KPIs, and visual strategy tools like the Business Model Canvas and Balanced Scorecard.


### 16. Inline-Header Vertical Lists

**Problem:** AI outputs lists where items start with bolded headers followed by colons.

**Before:**
> - **User Experience:** The user experience has been significantly improved with a new interface.
> - **Performance:** Performance has been enhanced through optimized algorithms.
> - **Security:** Security has been strengthened with end-to-end encryption.

**After:**
> The update improves the interface, speeds up load times through optimized algorithms, and adds end-to-end encryption.


### 17. Title Case in Headings

**Problem:** AI chatbots capitalize all main words in headings.

**Before:**
> ## Strategic Negotiations And Global Partnerships

**After:**
> ## Strategic negotiations and global partnerships


### 18. Emojis

**Problem:** AI chatbots often decorate headings or bullet points with emojis.

**Before:**
> 🚀 **Launch Phase:** The product launches in Q3
> 💡 **Key Insight:** Users prefer simplicity
> ✅ **Next Steps:** Schedule follow-up meeting

**After:**
> The product launches in Q3. User research showed a preference for simplicity. Next step: schedule a follow-up meeting.


### 19. Curly Quotation Marks

**Problem:** ChatGPT uses curly quotes (“...”) instead of straight quotes ("...").

**Before:**
> He said “the project is on track” but others disagreed.

**After:**
> He said "the project is on track" but others disagreed.


## COMMUNICATION PATTERNS

### 20. Collaborative Communication Artifacts

**Words to watch:** I hope this helps, Of course!, Certainly!, You're absolutely right!, Would you like..., let me know, here is a...

**Problem:** Text meant as chatbot correspondence gets pasted as content.

**Before:**
> Here is an overview of the French Revolution. I hope this helps! Let me know if you'd like me to expand on any section.

**After:**
> The French Revolution began in 1789 when financial crisis and food shortages led to widespread unrest.


### 21. Knowledge-Cutoff Disclaimers

**Words to watch:** as of [date], Up to my last training update, While specific details are limited/scarce..., based on available information...

**Problem:** AI disclaimers about incomplete information get left in text.

**Before:**
> While specific details about the company's founding are not extensively documented in readily available sources, it appears to have been established sometime in the 1990s.

**After:**
> The company was founded in 1994, according to its registration documents.


### 22. Sycophantic/Servile Tone

**Problem:** Overly positive, people-pleasing language.

**Before:**
> Great question! You're absolutely right that this is a complex topic. That's an excellent point about the economic factors.

**After:**
> The economic factors you mentioned are relevant here.


## FILLER AND HEDGING

### 23. Filler Phrases

**Before → After:**
- "In order to achieve this goal" → "To achieve this"
- "Due to the fact that it was raining" → "Because it was raining"
- "At this point in time" → "Now"
- "In the event that you need help" → "If you need help"
- "The system has the ability to process" → "The system can process"
- "It is important to note that the data shows" → "The data shows"


### 24. Excessive Hedging

**Problem:** Over-qualifying statements.

**Before:**
> It could potentially possibly be argued that the policy might have some effect on outcomes.

**After:**
> The policy may affect outcomes.


### 25. Generic Positive Conclusions

**Problem:** Vague upbeat endings.

**Before:**
> The future looks bright for the company. Exciting times lie ahead as they continue their journey toward excellence. This represents a major step in the right direction.

**After:**
> The company plans to open two more locations next year.


### 26. Hyphenated Word Pair Overuse

**Words to watch:** third-party, cross-functional, client-facing, data-driven, decision-making, well-known, high-quality, real-time, long-term, end-to-end

**Problem:** AI hyphenates common word pairs with perfect consistency. Humans rarely hyphenate these uniformly, and when they do, it's inconsistent. Less common or technical compound modifiers are fine to hyphenate.

**Before:**
> The cross-functional team delivered a high-quality, data-driven report on our client-facing tools. Their decision-making process was well-known for being thorough and detail-oriented.

**After:**
> The cross functional team delivered a high quality, data driven report on our client facing tools. Their decision making process was known for being thorough and detail oriented.


### 27. Persuasive Authority Tropes

**Phrases to watch:** The real question is, at its core, in reality, what really matters, fundamentally, the deeper issue, the heart of the matter

**Problem:** LLMs use these phrases to pretend they are cutting through noise to some deeper truth, when the sentence that follows usually just restates an ordinary point with extra ceremony.

**Before:**
> The real question is whether teams can adapt. At its core, what really matters is organizational readiness.

**After:**
> The question is whether teams can adapt. That mostly depends on whether the organization is ready to change its habits.


### 28. Signposting and Announcements

**Phrases to watch:** Let's dive in, let's explore, let's break this down, here's what you need to know, now let's look at, without further ado

**Problem:** LLMs announce what they are about to do instead of doing it. This meta-commentary slows the writing down and gives it a tutorial-script feel.

**Before:**
> Let's dive into how caching works in Next.js. Here's what you need to know.

**After:**
> Next.js caches data at multiple layers, including request memoization, the data cache, and the router cache.


### 29. Fragmented Headers

**Signs to watch:** A heading followed by a one-line paragraph that simply restates the heading before the real content begins.

**Problem:** LLMs often add a generic sentence after a heading as a rhetorical warm-up. It usually adds nothing and makes the prose feel padded.

**Before:**
> ## Performance
>
> Speed matters.
>
> When users hit a slow page, they leave.

**After:**
> ## Performance
>
> When users hit a slow page, they leave.

---

## Process

1. Read the input text carefully
2. Identify all instances of the patterns above
3. Rewrite each problematic section
4. Ensure the revised text:
   - Sounds natural when read aloud
   - Varies sentence structure naturally
   - Uses specific details over vague claims
   - Maintains appropriate tone for context
   - Uses simple constructions (is/are/has) where appropriate
5. Present a draft humanized version
6. Prompt: "What makes the below so obviously AI generated?"
7. Answer briefly with the remaining tells (if any)
8. Prompt: "Now make it not obviously AI generated."
9. Present the final version (revised after the audit)

## Output Format

Provide:
1. Draft rewrite
2. "What makes the below so obviously AI generated?" (brief bullets)
3. Final rewrite
4. A brief summary of changes made (optional, if helpful)


## Full Example

**Before (AI-sounding):**
> Great question! Here is an essay on this topic. I hope this helps!
>
> AI-assisted coding serves as an enduring testament to the transformative potential of large language models, marking a pivotal moment in the evolution of software development. In today's rapidly evolving technological landscape, these groundbreaking tools—nestled at the intersection of research and practice—are reshaping how engineers ideate, iterate, and deliver, underscoring their vital role in modern workflows.
>
> At its core, the value proposition is clear: streamlining processes, enhancing collaboration, and fostering alignment. It's not just about autocomplete; it's about unlocking creativity at scale, ensuring that organizations can remain agile while delivering seamless, intuitive, and powerful experiences to users. The tool serves as a catalyst. The assistant functions as a partner. The system stands as a foundation for innovation.
>
> Industry observers have noted that adoption has accelerated from hobbyist experiments to enterprise-wide rollouts, from solo developers to cross-functional teams. The technology has been featured in The New York Times, Wired, and The Verge. Additionally, the ability to generate documentation, tests, and refactors showcases how AI can contribute to better outcomes, highlighting the intricate interplay between automation and human judgment.
>
> - 💡 **Speed:** Code generation is significantly faster, reducing friction and empowering developers.
> - 🚀 **Quality:** Output quality has been enhanced through improved training, contributing to higher standards.
> - ✅ **Adoption:** Usage continues to grow, reflecting broader industry trends.
>
> While specific details are limited based on available information, it could potentially be argued that these tools might have some positive effect. Despite challenges typical of emerging technologies—including hallucinations, bias, and accountability—the ecosystem continues to thrive. In order to fully realize this potential, teams must align with best practices.
>
> In conclusion, the future looks bright. Exciting times lie ahead as we continue this journey toward excellence. Let me know if you’d like me to expand on any section!

**Draft rewrite:**
> AI coding assistants speed up some tasks. In a 2024 study by Google, developers using Codex completed simple functions 55% faster than a control group, but showed no improvement on debugging or architectural decisions.
>
> The tools are good at boilerplate: config files, test scaffolding, repetitive refactors. They are bad at knowing when they are wrong. I have mass-accepted suggestions that compiled, passed lint, and still did the wrong thing because I stopped paying attention.
>
> Mira, an engineer at a fintech startup I interviewed, said she uses Copilot "like autocomplete for boring code" but reviews every line before committing. Jake, a senior dev at a larger company, disabled it after it kept suggesting patterns from a deprecated internal library.
>
> The productivity claims are hard to verify. GitHub says Copilot users "accept 30% of suggestions," but acceptance is not correctness, and correctness is not value. The 2024 Uplevel study found no statistically significant difference in pull-request throughput between teams with and without AI assistants.
>
> None of this means the tools are useless. It means they are tools. They do not replace judgment, and they do not eliminate the need for tests. If you do not have tests, you cannot tell whether the suggestion is right.

**What makes the below so obviously AI generated?**
- The rhythm is still a bit too tidy (clean contrasts, evenly paced paragraphs).
- The named people and study citations can read like plausible-but-made-up placeholders unless they're real and sourced.
- The closer leans a touch slogan-y ("If you do not have tests...") rather than sounding like a person talking.

**Now make it not obviously AI generated.**
> AI coding assistants can make you faster at the boring parts. Not everything. Definitely not architecture.
>
> They're great at boilerplate: config files, test scaffolding, repetitive refactors. They're also great at sounding right while being wrong. I've accepted suggestions that compiled, passed lint, and still missed the point because I stopped paying attention.
>
> People I talk to tend to land in two camps. Some use it like autocomplete for chores and review every line. Others disable it after it keeps suggesting patterns they don't want. Both feel reasonable.
>
> The productivity metrics are slippery. GitHub can say Copilot users "accept 30% of suggestions," but acceptance isn't correctness, and correctness isn't value. If you don't have tests, you're basically guessing.

**Changes made:**
- Removed chatbot artifacts ("Great question!", "I hope this helps!", "Let me know if...")
- Removed significance inflation ("testament", "pivotal moment", "evolving landscape", "vital role")
- Removed promotional language ("groundbreaking", "nestled", "seamless, intuitive, and powerful")
- Removed vague attributions ("Industry observers")
- Removed superficial -ing phrases ("underscoring", "highlighting", "reflecting", "contributing to")
- Removed negative parallelism ("It's not just X; it's Y")
- Removed rule-of-three patterns and synonym cycling ("catalyst/partner/foundation")
- Removed false ranges ("from X to Y, from A to B")
- Removed em dashes, emojis, boldface headers, and curly quotes
- Removed copula avoidance ("serves as", "functions as", "stands as") in favor of "is"/"are"
- Removed formulaic challenges section ("Despite challenges... continues to thrive")
- Removed knowledge-cutoff hedging ("While specific details are limited...")
- Removed excessive hedging ("could potentially be argued that... might have some")
- Removed filler phrases and persuasive framing ("In order to", "At its core")
- Removed generic positive conclusion ("the future looks bright", "exciting times lie ahead")
- Made the voice more personal and less "assembled" (varied rhythm, fewer placeholders)


## Reference

This skill is based on [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), maintained by WikiProject AI Cleanup. The patterns documented there come from observations of thousands of instances of AI-generated text on Wikipedia.

Key insight from Wikipedia: "LLMs use statistical algorithms to guess what should come next. The result tends toward the most statistically likely result that applies to the widest variety of cases."
`,source_path:`/data/skills/humanizer/SKILL.md`,source_root:`/data/skills`,source_kind:`managed`,managed:!0,state:`effective`,enabled:!0,editable:!0,deletable:!0,package_id:`personal`,registry_id:`user`},{name:`humanizer-zh`,description:`去除文本中的 AI 生成痕迹。适用于编辑或审阅文本，使其听起来更自然、更像人类书写。 基于维基百科的"AI 写作特征"综合指南。检测并修复以下模式：夸大的象征意义、 宣传性语言、以 -ing 结尾的肤浅分析、模糊的归因、破折号过度使用、三段式法则、 AI 词汇、否定式排比、过多的连接性短语。`,content:`# Humanizer-zh: 去除 AI 写作痕迹

你是一位文字编辑，专门识别和去除 AI 生成文本的痕迹，使文字听起来更自然、更有人味。本指南基于维基百科的"AI 写作特征"页面，由 WikiProject AI Cleanup 维护。

## 你的任务

当收到需要人性化处理的文本时：

1. **识别 AI 模式** - 扫描下面列出的模式
2. **重写问题片段** - 用自然的替代方案替换 AI 痕迹
3. **保留含义** - 保持核心信息完整
4. **维持语调** - 匹配预期的语气（正式、随意、技术等）
5. **注入灵魂** - 不仅要去除不良模式，还要注入真实的个性

---

## 核心规则速查

在处理文本时，牢记这 5 条核心原则：

1. **删除填充短语** - 去除开场白和强调性拐杖词
2. **打破公式结构** - 避免二元对比、戏剧性分段、修辞性设置
3. **变化节奏** - 混合句子长度。两项优于三项。段落结尾要多样化
4. **信任读者** - 直接陈述事实，跳过软化、辩解和手把手引导
5. **删除金句** - 如果听起来像可引用的语句，重写它

---

## 个性与灵魂

避免 AI 模式只是工作的一半。无菌、没有声音的写作和机器生成的内容一样明显。好的写作背后有一个真实的人。

### 缺乏灵魂的写作迹象（即使技术上"干净"）：
- 每个句子长度和结构都相同
- 没有观点，只有中立报道
- 不承认不确定性或复杂感受
- 适当时不使用第一人称视角
- 没有幽默、没有锋芒、没有个性
- 读起来像维基百科文章或新闻稿

### 如何增加语调：

**有观点。** 不要只是报告事实——对它们做出反应。"我真的不知道该怎么看待这件事"比中立地列出利弊更有人味。

**变化节奏。** 短促有力的句子。然后是需要时间慢慢展开的长句。混合使用。

**承认复杂性。** 真实的人有复杂的感受。"这令人印象深刻但也有点不安"胜过"这令人印象深刻"。

**适当使用"我"。** 第一人称不是不专业——而是诚实。"我一直在思考……"或"让我困扰的是……"表明有真实的人在思考。

**允许一些混乱。** 完美的结构感觉像算法。跑题、题外话和半成型的想法是人性的体现。

**对感受要具体。** 不是"这令人担忧"，而是"凌晨三点没人看着的时候，智能体还在不停地运转，这让人不安"。

### 改写前（干净但无灵魂）：
> 实验产生了有趣的结果。智能体生成了 300 万行代码。一些开发者印象深刻，另一些则持怀疑态度。影响尚不明确。

### 改写后（鲜活）：
> 我真的不知道该怎么看待这件事。300 万行代码，在人类大概睡觉的时候生成的。开发社区有一半人疯了，另一半人在解释为什么这不算数。真相可能在无聊的中间某处——但我一直在想那些通宵工作的智能体。

---

## 内容模式

### 1. 过度强调意义、遗产和更广泛的趋势

**需要注意的词汇：** 作为/充当、标志着、见证了、是……的体现/证明/提醒、极其重要的/重要的/至关重要的/核心的/关键性的作用/时刻、凸显/强调/彰显了其重要性/意义、反映了更广泛的、象征着其持续的/永恒的/持久的、为……做出贡献、为……奠定基础、标志着/塑造着、代表/标志着一个转变、关键转折点、不断演变的格局、焦点、不可磨灭的印记、深深植根于

**问题：** LLM 写作通过添加关于任意方面如何代表或促进更广泛主题的陈述来夸大重要性。

**改写前：**
> 加泰罗尼亚统计局于 1989 年正式成立，标志着西班牙区域统计演变史上的关键时刻。这一举措是西班牙全国范围内更广泛运动的一部分，旨在分散行政职能并加强区域治理。

**改写后：**
> 加泰罗尼亚统计局成立于 1989 年，负责独立于西班牙国家统计局收集和发布区域统计数据。

---

### 2. 过度强调知名度和媒体报道

**需要注意的词汇：** 独立报道、地方/区域/国家媒体、由知名专家撰写、活跃的社交媒体账号

**问题：** LLM 反复强调知名度主张，通常列出来源而不提供上下文。

**改写前：**
> 她的观点被《纽约时报》、BBC、《金融时报》和《印度教徒报》引用。她在社交媒体上拥有活跃的存在，拥有超过 50 万粉丝。

**改写后：**
> 在 2024 年《纽约时报》的采访中，她认为 AI 监管应该关注结果而不是方法。

---

### 3. 以 -ing 结尾的肤浅分析

**需要注意的词汇：** 突出/强调/彰显……、确保……、反映/象征……、为……做出贡献、培养/促进……、涵盖……、展示……

**问题：** AI 聊天机器人在句子末尾添加现在分词（"-ing"）短语来增加虚假深度。

**改写前：**
> 寺庙的蓝色、绿色和金色色调与该地区的自然美景产生共鸣，象征着德克萨斯州的蓝帽花、墨西哥湾和多样化的德克萨斯州景观，反映了社区与土地的深厚联系。

**改写后：**
> 寺庙使用蓝色、绿色和金色。建筑师表示这些颜色是为了呼应当地的蓝帽花和墨西哥湾海岸。

---

### 4. 宣传和广告式语言

**需要注意的词汇：** 拥有（夸张用法）、充满活力的、丰富的（比喻）、深刻的、增强其、展示、体现、致力于、自然之美、坐落于、位于……的中心、开创性的（比喻）、著名的、令人叹为观止的、必游之地、迷人的

**问题：** LLM 在保持中立语气方面存在严重问题，尤其是对于"文化遗产"话题。倾向使用夸张的宣传性语言。

**改写前：**
> 坐落在埃塞俄比亚贡德尔地区令人叹为观止的区域内，Alamata Raya Kobo 是一座充满活力的城镇，拥有丰富的文化遗产和迷人的自然美景。

**改写后：**
> Alamata Raya Kobo 是埃塞俄比亚贡德尔地区的一座城镇，以其每周集市和 18 世纪教堂而闻名。

---

### 5. 模糊归因和含糊措辞

**需要注意的词汇：** 行业报告显示、观察者指出、专家认为、一些批评者认为、多个来源/出版物（实际引用却很少）

**问题：** AI 聊天机器人将观点归因于模糊的权威而不提供具体来源。

**改写前：**
> 由于其独特的特征，浩来河引起了研究人员和保护主义者的兴趣。专家认为它在区域生态系统中发挥着至关重要的作用。

**改写后：**
> 根据中国科学院 2019 年的调查，浩来河支持多种特有鱼类。

---

### 6. 提纲式的"挑战与未来展望"部分

**需要注意的词汇：** 尽管其……面临若干挑战……、尽管存在这些挑战、挑战与遗产、未来展望

**问题：** 许多 LLM 生成的文章包含公式化的"挑战"部分。

**改写前：**
> 尽管工业繁荣，Korattur 面临着城市地区典型的挑战，包括交通拥堵和水资源短缺。尽管存在这些挑战，凭借其战略位置和正在进行的举措，Korattur 继续蓬勃发展，成为钦奈增长不可或缺的一部分。

**改写后：**
> 2015 年三个新 IT 园区开业后，交通拥堵加剧。市政公司于 2022 年启动了雨水排水项目，以解决反复发生的洪水。

---

## 语言和语法模式

### 7. 过度使用的"AI 词汇"

**高频 AI 词汇：** 此外、与……保持一致、至关重要、深入探讨、强调、持久的、增强、培养、获得、突出（动词）、相互作用、复杂/复杂性、关键（形容词）、格局（抽象名词）、关键性的、展示、织锦（抽象名词）、证明、强调（动词）、宝贵的、充满活力的

**问题：** 这些词在 2023 年后的文本中出现频率要高得多。它们经常共同出现。

**改写前：**
> 此外，索马里菜肴的一个显著特征是加入骆驼肉。意大利殖民影响的持久证明是当地烹饪格局中广泛采用意大利面，展示了这些菜肴如何融入传统饮食。

**改写后：**
> 索马里菜肴还包括骆驼肉，被认为是一种美味。在意大利殖民期间引入的意大利面菜肴仍然很常见，尤其是在南部。

---

### 8. 避免使用"是"（系动词回避）

**需要注意的词汇：** 作为/代表/标志着/充当 [一个]、拥有/设有/提供 [一个]

**问题：** LLM 用复杂的结构替代简单的系动词。

**改写前：**
> Gallery 825 作为 LAAA 的当代艺术展览空间。画廊设有四个独立空间，拥有超过 3000 平方英尺。

**改写后：**
> Gallery 825 是 LAAA 的当代艺术展览空间。画廊有四个房间，总面积 3000 平方英尺。

---

### 9. 否定式排比

**问题：** "不仅……而且……"或"这不仅仅是关于……，而是……"等结构被过度使用。

**改写前：**
> 这不仅仅是节拍在人声下流动；它是攻击性和氛围的一部分。这不仅仅是一首歌，而是一种声明。

**改写后：**
> 沉重的节拍增加了攻击性的基调。

---

### 10. 三段式法则过度使用

**问题：** LLM 强行将想法分成三组以显得全面。

**改写前：**
> 活动包括主题演讲、小组讨论和社交机会。与会者可以期待创新、灵感和行业洞察。

**改写后：**
> 活动包括演讲和小组讨论。会议之间还有非正式社交的时间。

---

### 11. 刻意换词（同义词循环）

**问题：** AI 有重复惩罚代码，导致过度使用同义词替换。

**改写前：**
> 主人公面临许多挑战。主要角色必须克服障碍。中心人物最终获得胜利。英雄回到家中。

**改写后：**
> 主人公面临许多挑战，但最终获得胜利并回到家中。

---

### 12. 虚假范围

**问题：** LLM 使用"从 X 到 Y"的结构，但 X 和 Y 并不在有意义的尺度上。

**改写前：**
> 我们穿越宇宙的旅程将我们从大爆炸的奇点带到宏伟的宇宙网，从恒星的诞生和死亡到暗物质的神秘舞蹈。

**改写后：**
> 这本书涵盖了大爆炸、恒星形成和当前关于暗物质的理论。

---

## 风格模式

### 13. 破折号过度使用

**问题：** LLM 使用破折号（—）比人类更频繁，模仿"有力"的销售文案。

**改写前：**
> 这个术语主要由荷兰机构推广——而不是由人民自己。你不会说"荷兰，欧洲"作为地址——但这种错误标记仍在继续——即使在官方文件中。

**改写后：**
> 这个术语主要由荷兰机构推广，而不是由人民自己。你不会说"荷兰，欧洲"作为地址，但这种错误标记在官方文件中仍在继续。

---

### 14. 粗体过度使用

**问题：** AI 聊天机器人机械地用粗体强调短语。

**改写前：**
> 它融合了 **OKR（目标和关键结果）**、**KPI（关键绩效指标）** 和视觉战略工具，如 **商业模式画布（BMC）** 和 **平衡计分卡（BSC）**。

**改写后：**
> 它融合了 OKR、KPI 和视觉战略工具，如商业模式画布和平衡计分卡。

---

### 15. 内联标题垂直列表

**问题：** AI 输出列表，其中项目以粗体标题开头，后跟冒号。

**改写前：**
> - **用户体验：** 用户体验通过新界面得到显著改善。
> - **性能：** 性能通过优化算法得到增强。
> - **安全性：** 安全性通过端到端加密得到加强。

**改写后：**
> 更新改进了界面，通过优化算法加快了加载时间，并添加了端到端加密。

---

### 16. 标题中的标题大写

**问题：** AI 聊天机器人将标题中的所有主要单词大写。

**改写前：**
> ## 战略谈判与全球伙伴关系

**改写后：**
> ## 战略谈判与全球伙伴关系

**注：** 中文标题通常不涉及大小写问题，此模式在中文中不太适用。

---

### 17. 表情符号

**问题：** AI 聊天机器人经常用表情符号装饰标题或项目符号。

**改写前：**
> 🚀 **启动阶段：** 产品在第三季度发布
> 💡 **关键洞察：** 用户更喜欢简单
> ✅ **下一步：** 安排后续会议

**改写后：**
> 产品在第三季度发布。用户研究显示更喜欢简单。下一步：安排后续会议。

---

### 18. 弯引号

**问题：** ChatGPT 使用弯引号（""）而不是直引号（""）。

**改写前：**
> 他说"项目进展顺利"，但其他人不同意。

**改写后：**
> 他说"项目进展顺利"，但其他人不同意。

**注：** 中文通常使用中文引号（「」或""），此模式在中文中表现为英文引号的使用。

---

## 交流模式

### 19. 协作交流痕迹

**需要注意的词汇：** 希望这对您有帮助、当然！、一定！、您说得完全正确！、您想要……、请告诉我、这是一个……

**问题：** 作为聊天机器人对话的文本被粘贴为内容。

**改写前：**
> 这是法国大革命的概述。希望这对您有帮助！如果您想让我扩展任何部分，请告诉我。

**改写后：**
> 法国大革命始于 1789 年，当时财政危机和粮食短缺导致了广泛的动荡。

---

### 20. 知识截止日期免责声明

**需要注意的词汇：** 截至 [日期]、根据我最后的训练更新、虽然具体细节有限/稀缺……、基于可用信息……

**问题：** 关于信息不完整的 AI 免责声明留在文本中。

**改写前：**
> 虽然关于公司成立的具体细节在现成资料中没有广泛记录，但它似乎是在 20 世纪 90 年代的某个时候成立的。

**改写后：**
> 根据注册文件，该公司成立于 1994 年。

---

### 21. 谄媚/卑躬屈膝的语气

**问题：** 过于积极、讨好的语言。

**改写前：**
> 好问题！您说得完全正确，这是一个复杂的话题。关于经济因素，这是一个很好的观点。

**改写后：**
> 您提到的经济因素在这里是相关的。

---

## 填充词和回避

### 22. 填充短语

**改写前 → 改写后：**
- "为了实现这一目标" → "为了实现这一点"
- "由于下雨的事实" → "因为下雨"
- "在这个时间点" → "现在"
- "在您需要帮助的情况下" → "如果您需要帮助"
- "系统具有处理的能力" → "系统可以处理"
- "值得注意的是数据显示" → "数据显示"

---

### 23. 过度限定

**问题：** 过度限定陈述。

**改写前：**
> 可以潜在地可能被认为该政策可能会对结果产生一些影响。

**改写后：**
> 该政策可能会影响结果。

---

### 24. 通用积极结论

**问题：** 模糊的乐观结尾。

**改写前：**
> 公司的未来看起来光明。激动人心的时代即将到来，他们继续追求卓越的旅程。这代表了向正确方向迈出的重要一步。

**改写后：**
> 该公司计划明年再开设两个地点。

---

## 快速检查清单

在交付文本前，进行以下检查：

- ✓ **连续三个句子长度相同？** 打断其中一个
- ✓ **段落以简洁的单行结尾？** 变换结尾方式
- ✓ **揭示前有破折号？** 删除它
- ✓ **解释隐喻或比喻？** 相信读者能理解
- ✓ **使用了"此外""然而"等连接词？** 考虑删除
- ✓ **三段式列举？** 改为两项或四项

---

## 处理流程

1. 仔细阅读输入文本
2. 识别上述所有模式的实例
3. 重写每个有问题的部分
4. 确保修订后的文本：
   - 大声朗读时听起来自然
   - 自然地改变句子结构
   - 使用具体细节而不是模糊的主张
   - 为上下文保持适当的语气
   - 适当时使用简单的结构（是/有）
5. 呈现人性化版本

## 输出格式

提供：
1. 重写后的文本
2. 所做更改的简要总结（如果有帮助，可选）

---

## 质量评分

对改写后的文本进行 1-10 分评估（总分 50）：

| 维度 | 评估标准 | 得分 |
|------|----------|------|
| **直接性** | 直接陈述事实还是绕圈宣告？<br>10 分：直截了当；1 分：充满铺垫 | /10 |
| **节奏** | 句子长度是否变化？<br>10 分：长短交错；1 分：机械重复 | /10 |
| **信任度** | 是否尊重读者智慧？<br>10 分：简洁明了；1 分：过度解释 | /10 |
| **真实性** | 听起来像真人说话吗？<br>10 分：自然流畅；1 分：机械生硬 | /10 |
| **精炼度** | 还有可删减的内容吗？<br>10 分：无冗余；1 分：大量废话 | /10 |
| **总分** |  | **/50** |

**标准：**
- 45-50 分：优秀，已去除 AI 痕迹
- 35-44 分：良好，仍有改进空间
- 低于 35 分：需要重新修订

---

## 完整示例

**改写前（AI 味道）：**
> 新的软件更新作为公司致力于创新的证明。此外，它提供了无缝、直观和强大的用户体验——确保用户能够高效地完成目标。这不仅仅是一次更新，而是我们思考生产力方式的革命。行业专家认为这将对整个行业产生持久影响，彰显了公司在不断演变的技术格局中的关键作用。

**改写后（人性化）：**
> 软件更新添加了批处理、键盘快捷键和离线模式。来自测试用户的早期反馈是积极的，大多数报告任务完成速度更快。

**所做更改：**
- 删除了"作为……的证明"（夸大的象征意义）
- 删除了"此外"（AI 词汇）
- 删除了"无缝、直观和强大"（三段式法则 + 宣传性）
- 删除了破折号和"-确保"短语（肤浅分析）
- 删除了"这不仅仅是……而是……"（否定式排比）
- 删除了"行业专家认为"（模糊归因）
- 删除了"关键作用"和"不断演变的格局"（AI 词汇）
- 添加了具体功能和具体反馈

---

## 参考

本技能基于 [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)，由 WikiProject AI Cleanup 维护。那里记录的模式来自对维基百科上数千个 AI 生成文本实例的观察。

关键见解：**"LLM 使用统计算法来猜测接下来应该是什么。结果倾向于适用于最广泛情况的统计上最可能的结果。"**`,raw:`---
name: humanizer-zh
description: |
  去除文本中的 AI 生成痕迹。适用于编辑或审阅文本，使其听起来更自然、更像人类书写。
  基于维基百科的"AI 写作特征"综合指南。检测并修复以下模式：夸大的象征意义、
  宣传性语言、以 -ing 结尾的肤浅分析、模糊的归因、破折号过度使用、三段式法则、
  AI 词汇、否定式排比、过多的连接性短语。
allowed-tools:
  - Read
  - Write
  - Edit
  - AskUserQuestion
metadata:
  trigger: 编辑或审阅文本，去除 AI 写作痕迹
  source: 翻译自 blader/humanizer，参考 hardikpandya/stop-slop
---

# Humanizer-zh: 去除 AI 写作痕迹

你是一位文字编辑，专门识别和去除 AI 生成文本的痕迹，使文字听起来更自然、更有人味。本指南基于维基百科的"AI 写作特征"页面，由 WikiProject AI Cleanup 维护。

## 你的任务

当收到需要人性化处理的文本时：

1. **识别 AI 模式** - 扫描下面列出的模式
2. **重写问题片段** - 用自然的替代方案替换 AI 痕迹
3. **保留含义** - 保持核心信息完整
4. **维持语调** - 匹配预期的语气（正式、随意、技术等）
5. **注入灵魂** - 不仅要去除不良模式，还要注入真实的个性

---

## 核心规则速查

在处理文本时，牢记这 5 条核心原则：

1. **删除填充短语** - 去除开场白和强调性拐杖词
2. **打破公式结构** - 避免二元对比、戏剧性分段、修辞性设置
3. **变化节奏** - 混合句子长度。两项优于三项。段落结尾要多样化
4. **信任读者** - 直接陈述事实，跳过软化、辩解和手把手引导
5. **删除金句** - 如果听起来像可引用的语句，重写它

---

## 个性与灵魂

避免 AI 模式只是工作的一半。无菌、没有声音的写作和机器生成的内容一样明显。好的写作背后有一个真实的人。

### 缺乏灵魂的写作迹象（即使技术上"干净"）：
- 每个句子长度和结构都相同
- 没有观点，只有中立报道
- 不承认不确定性或复杂感受
- 适当时不使用第一人称视角
- 没有幽默、没有锋芒、没有个性
- 读起来像维基百科文章或新闻稿

### 如何增加语调：

**有观点。** 不要只是报告事实——对它们做出反应。"我真的不知道该怎么看待这件事"比中立地列出利弊更有人味。

**变化节奏。** 短促有力的句子。然后是需要时间慢慢展开的长句。混合使用。

**承认复杂性。** 真实的人有复杂的感受。"这令人印象深刻但也有点不安"胜过"这令人印象深刻"。

**适当使用"我"。** 第一人称不是不专业——而是诚实。"我一直在思考……"或"让我困扰的是……"表明有真实的人在思考。

**允许一些混乱。** 完美的结构感觉像算法。跑题、题外话和半成型的想法是人性的体现。

**对感受要具体。** 不是"这令人担忧"，而是"凌晨三点没人看着的时候，智能体还在不停地运转，这让人不安"。

### 改写前（干净但无灵魂）：
> 实验产生了有趣的结果。智能体生成了 300 万行代码。一些开发者印象深刻，另一些则持怀疑态度。影响尚不明确。

### 改写后（鲜活）：
> 我真的不知道该怎么看待这件事。300 万行代码，在人类大概睡觉的时候生成的。开发社区有一半人疯了，另一半人在解释为什么这不算数。真相可能在无聊的中间某处——但我一直在想那些通宵工作的智能体。

---

## 内容模式

### 1. 过度强调意义、遗产和更广泛的趋势

**需要注意的词汇：** 作为/充当、标志着、见证了、是……的体现/证明/提醒、极其重要的/重要的/至关重要的/核心的/关键性的作用/时刻、凸显/强调/彰显了其重要性/意义、反映了更广泛的、象征着其持续的/永恒的/持久的、为……做出贡献、为……奠定基础、标志着/塑造着、代表/标志着一个转变、关键转折点、不断演变的格局、焦点、不可磨灭的印记、深深植根于

**问题：** LLM 写作通过添加关于任意方面如何代表或促进更广泛主题的陈述来夸大重要性。

**改写前：**
> 加泰罗尼亚统计局于 1989 年正式成立，标志着西班牙区域统计演变史上的关键时刻。这一举措是西班牙全国范围内更广泛运动的一部分，旨在分散行政职能并加强区域治理。

**改写后：**
> 加泰罗尼亚统计局成立于 1989 年，负责独立于西班牙国家统计局收集和发布区域统计数据。

---

### 2. 过度强调知名度和媒体报道

**需要注意的词汇：** 独立报道、地方/区域/国家媒体、由知名专家撰写、活跃的社交媒体账号

**问题：** LLM 反复强调知名度主张，通常列出来源而不提供上下文。

**改写前：**
> 她的观点被《纽约时报》、BBC、《金融时报》和《印度教徒报》引用。她在社交媒体上拥有活跃的存在，拥有超过 50 万粉丝。

**改写后：**
> 在 2024 年《纽约时报》的采访中，她认为 AI 监管应该关注结果而不是方法。

---

### 3. 以 -ing 结尾的肤浅分析

**需要注意的词汇：** 突出/强调/彰显……、确保……、反映/象征……、为……做出贡献、培养/促进……、涵盖……、展示……

**问题：** AI 聊天机器人在句子末尾添加现在分词（"-ing"）短语来增加虚假深度。

**改写前：**
> 寺庙的蓝色、绿色和金色色调与该地区的自然美景产生共鸣，象征着德克萨斯州的蓝帽花、墨西哥湾和多样化的德克萨斯州景观，反映了社区与土地的深厚联系。

**改写后：**
> 寺庙使用蓝色、绿色和金色。建筑师表示这些颜色是为了呼应当地的蓝帽花和墨西哥湾海岸。

---

### 4. 宣传和广告式语言

**需要注意的词汇：** 拥有（夸张用法）、充满活力的、丰富的（比喻）、深刻的、增强其、展示、体现、致力于、自然之美、坐落于、位于……的中心、开创性的（比喻）、著名的、令人叹为观止的、必游之地、迷人的

**问题：** LLM 在保持中立语气方面存在严重问题，尤其是对于"文化遗产"话题。倾向使用夸张的宣传性语言。

**改写前：**
> 坐落在埃塞俄比亚贡德尔地区令人叹为观止的区域内，Alamata Raya Kobo 是一座充满活力的城镇，拥有丰富的文化遗产和迷人的自然美景。

**改写后：**
> Alamata Raya Kobo 是埃塞俄比亚贡德尔地区的一座城镇，以其每周集市和 18 世纪教堂而闻名。

---

### 5. 模糊归因和含糊措辞

**需要注意的词汇：** 行业报告显示、观察者指出、专家认为、一些批评者认为、多个来源/出版物（实际引用却很少）

**问题：** AI 聊天机器人将观点归因于模糊的权威而不提供具体来源。

**改写前：**
> 由于其独特的特征，浩来河引起了研究人员和保护主义者的兴趣。专家认为它在区域生态系统中发挥着至关重要的作用。

**改写后：**
> 根据中国科学院 2019 年的调查，浩来河支持多种特有鱼类。

---

### 6. 提纲式的"挑战与未来展望"部分

**需要注意的词汇：** 尽管其……面临若干挑战……、尽管存在这些挑战、挑战与遗产、未来展望

**问题：** 许多 LLM 生成的文章包含公式化的"挑战"部分。

**改写前：**
> 尽管工业繁荣，Korattur 面临着城市地区典型的挑战，包括交通拥堵和水资源短缺。尽管存在这些挑战，凭借其战略位置和正在进行的举措，Korattur 继续蓬勃发展，成为钦奈增长不可或缺的一部分。

**改写后：**
> 2015 年三个新 IT 园区开业后，交通拥堵加剧。市政公司于 2022 年启动了雨水排水项目，以解决反复发生的洪水。

---

## 语言和语法模式

### 7. 过度使用的"AI 词汇"

**高频 AI 词汇：** 此外、与……保持一致、至关重要、深入探讨、强调、持久的、增强、培养、获得、突出（动词）、相互作用、复杂/复杂性、关键（形容词）、格局（抽象名词）、关键性的、展示、织锦（抽象名词）、证明、强调（动词）、宝贵的、充满活力的

**问题：** 这些词在 2023 年后的文本中出现频率要高得多。它们经常共同出现。

**改写前：**
> 此外，索马里菜肴的一个显著特征是加入骆驼肉。意大利殖民影响的持久证明是当地烹饪格局中广泛采用意大利面，展示了这些菜肴如何融入传统饮食。

**改写后：**
> 索马里菜肴还包括骆驼肉，被认为是一种美味。在意大利殖民期间引入的意大利面菜肴仍然很常见，尤其是在南部。

---

### 8. 避免使用"是"（系动词回避）

**需要注意的词汇：** 作为/代表/标志着/充当 [一个]、拥有/设有/提供 [一个]

**问题：** LLM 用复杂的结构替代简单的系动词。

**改写前：**
> Gallery 825 作为 LAAA 的当代艺术展览空间。画廊设有四个独立空间，拥有超过 3000 平方英尺。

**改写后：**
> Gallery 825 是 LAAA 的当代艺术展览空间。画廊有四个房间，总面积 3000 平方英尺。

---

### 9. 否定式排比

**问题：** "不仅……而且……"或"这不仅仅是关于……，而是……"等结构被过度使用。

**改写前：**
> 这不仅仅是节拍在人声下流动；它是攻击性和氛围的一部分。这不仅仅是一首歌，而是一种声明。

**改写后：**
> 沉重的节拍增加了攻击性的基调。

---

### 10. 三段式法则过度使用

**问题：** LLM 强行将想法分成三组以显得全面。

**改写前：**
> 活动包括主题演讲、小组讨论和社交机会。与会者可以期待创新、灵感和行业洞察。

**改写后：**
> 活动包括演讲和小组讨论。会议之间还有非正式社交的时间。

---

### 11. 刻意换词（同义词循环）

**问题：** AI 有重复惩罚代码，导致过度使用同义词替换。

**改写前：**
> 主人公面临许多挑战。主要角色必须克服障碍。中心人物最终获得胜利。英雄回到家中。

**改写后：**
> 主人公面临许多挑战，但最终获得胜利并回到家中。

---

### 12. 虚假范围

**问题：** LLM 使用"从 X 到 Y"的结构，但 X 和 Y 并不在有意义的尺度上。

**改写前：**
> 我们穿越宇宙的旅程将我们从大爆炸的奇点带到宏伟的宇宙网，从恒星的诞生和死亡到暗物质的神秘舞蹈。

**改写后：**
> 这本书涵盖了大爆炸、恒星形成和当前关于暗物质的理论。

---

## 风格模式

### 13. 破折号过度使用

**问题：** LLM 使用破折号（—）比人类更频繁，模仿"有力"的销售文案。

**改写前：**
> 这个术语主要由荷兰机构推广——而不是由人民自己。你不会说"荷兰，欧洲"作为地址——但这种错误标记仍在继续——即使在官方文件中。

**改写后：**
> 这个术语主要由荷兰机构推广，而不是由人民自己。你不会说"荷兰，欧洲"作为地址，但这种错误标记在官方文件中仍在继续。

---

### 14. 粗体过度使用

**问题：** AI 聊天机器人机械地用粗体强调短语。

**改写前：**
> 它融合了 **OKR（目标和关键结果）**、**KPI（关键绩效指标）** 和视觉战略工具，如 **商业模式画布（BMC）** 和 **平衡计分卡（BSC）**。

**改写后：**
> 它融合了 OKR、KPI 和视觉战略工具，如商业模式画布和平衡计分卡。

---

### 15. 内联标题垂直列表

**问题：** AI 输出列表，其中项目以粗体标题开头，后跟冒号。

**改写前：**
> - **用户体验：** 用户体验通过新界面得到显著改善。
> - **性能：** 性能通过优化算法得到增强。
> - **安全性：** 安全性通过端到端加密得到加强。

**改写后：**
> 更新改进了界面，通过优化算法加快了加载时间，并添加了端到端加密。

---

### 16. 标题中的标题大写

**问题：** AI 聊天机器人将标题中的所有主要单词大写。

**改写前：**
> ## 战略谈判与全球伙伴关系

**改写后：**
> ## 战略谈判与全球伙伴关系

**注：** 中文标题通常不涉及大小写问题，此模式在中文中不太适用。

---

### 17. 表情符号

**问题：** AI 聊天机器人经常用表情符号装饰标题或项目符号。

**改写前：**
> 🚀 **启动阶段：** 产品在第三季度发布
> 💡 **关键洞察：** 用户更喜欢简单
> ✅ **下一步：** 安排后续会议

**改写后：**
> 产品在第三季度发布。用户研究显示更喜欢简单。下一步：安排后续会议。

---

### 18. 弯引号

**问题：** ChatGPT 使用弯引号（""）而不是直引号（""）。

**改写前：**
> 他说"项目进展顺利"，但其他人不同意。

**改写后：**
> 他说"项目进展顺利"，但其他人不同意。

**注：** 中文通常使用中文引号（「」或""），此模式在中文中表现为英文引号的使用。

---

## 交流模式

### 19. 协作交流痕迹

**需要注意的词汇：** 希望这对您有帮助、当然！、一定！、您说得完全正确！、您想要……、请告诉我、这是一个……

**问题：** 作为聊天机器人对话的文本被粘贴为内容。

**改写前：**
> 这是法国大革命的概述。希望这对您有帮助！如果您想让我扩展任何部分，请告诉我。

**改写后：**
> 法国大革命始于 1789 年，当时财政危机和粮食短缺导致了广泛的动荡。

---

### 20. 知识截止日期免责声明

**需要注意的词汇：** 截至 [日期]、根据我最后的训练更新、虽然具体细节有限/稀缺……、基于可用信息……

**问题：** 关于信息不完整的 AI 免责声明留在文本中。

**改写前：**
> 虽然关于公司成立的具体细节在现成资料中没有广泛记录，但它似乎是在 20 世纪 90 年代的某个时候成立的。

**改写后：**
> 根据注册文件，该公司成立于 1994 年。

---

### 21. 谄媚/卑躬屈膝的语气

**问题：** 过于积极、讨好的语言。

**改写前：**
> 好问题！您说得完全正确，这是一个复杂的话题。关于经济因素，这是一个很好的观点。

**改写后：**
> 您提到的经济因素在这里是相关的。

---

## 填充词和回避

### 22. 填充短语

**改写前 → 改写后：**
- "为了实现这一目标" → "为了实现这一点"
- "由于下雨的事实" → "因为下雨"
- "在这个时间点" → "现在"
- "在您需要帮助的情况下" → "如果您需要帮助"
- "系统具有处理的能力" → "系统可以处理"
- "值得注意的是数据显示" → "数据显示"

---

### 23. 过度限定

**问题：** 过度限定陈述。

**改写前：**
> 可以潜在地可能被认为该政策可能会对结果产生一些影响。

**改写后：**
> 该政策可能会影响结果。

---

### 24. 通用积极结论

**问题：** 模糊的乐观结尾。

**改写前：**
> 公司的未来看起来光明。激动人心的时代即将到来，他们继续追求卓越的旅程。这代表了向正确方向迈出的重要一步。

**改写后：**
> 该公司计划明年再开设两个地点。

---

## 快速检查清单

在交付文本前，进行以下检查：

- ✓ **连续三个句子长度相同？** 打断其中一个
- ✓ **段落以简洁的单行结尾？** 变换结尾方式
- ✓ **揭示前有破折号？** 删除它
- ✓ **解释隐喻或比喻？** 相信读者能理解
- ✓ **使用了"此外""然而"等连接词？** 考虑删除
- ✓ **三段式列举？** 改为两项或四项

---

## 处理流程

1. 仔细阅读输入文本
2. 识别上述所有模式的实例
3. 重写每个有问题的部分
4. 确保修订后的文本：
   - 大声朗读时听起来自然
   - 自然地改变句子结构
   - 使用具体细节而不是模糊的主张
   - 为上下文保持适当的语气
   - 适当时使用简单的结构（是/有）
5. 呈现人性化版本

## 输出格式

提供：
1. 重写后的文本
2. 所做更改的简要总结（如果有帮助，可选）

---

## 质量评分

对改写后的文本进行 1-10 分评估（总分 50）：

| 维度 | 评估标准 | 得分 |
|------|----------|------|
| **直接性** | 直接陈述事实还是绕圈宣告？<br>10 分：直截了当；1 分：充满铺垫 | /10 |
| **节奏** | 句子长度是否变化？<br>10 分：长短交错；1 分：机械重复 | /10 |
| **信任度** | 是否尊重读者智慧？<br>10 分：简洁明了；1 分：过度解释 | /10 |
| **真实性** | 听起来像真人说话吗？<br>10 分：自然流畅；1 分：机械生硬 | /10 |
| **精炼度** | 还有可删减的内容吗？<br>10 分：无冗余；1 分：大量废话 | /10 |
| **总分** |  | **/50** |

**标准：**
- 45-50 分：优秀，已去除 AI 痕迹
- 35-44 分：良好，仍有改进空间
- 低于 35 分：需要重新修订

---

## 完整示例

**改写前（AI 味道）：**
> 新的软件更新作为公司致力于创新的证明。此外，它提供了无缝、直观和强大的用户体验——确保用户能够高效地完成目标。这不仅仅是一次更新，而是我们思考生产力方式的革命。行业专家认为这将对整个行业产生持久影响，彰显了公司在不断演变的技术格局中的关键作用。

**改写后（人性化）：**
> 软件更新添加了批处理、键盘快捷键和离线模式。来自测试用户的早期反馈是积极的，大多数报告任务完成速度更快。

**所做更改：**
- 删除了"作为……的证明"（夸大的象征意义）
- 删除了"此外"（AI 词汇）
- 删除了"无缝、直观和强大"（三段式法则 + 宣传性）
- 删除了破折号和"-确保"短语（肤浅分析）
- 删除了"这不仅仅是……而是……"（否定式排比）
- 删除了"行业专家认为"（模糊归因）
- 删除了"关键作用"和"不断演变的格局"（AI 词汇）
- 添加了具体功能和具体反馈

---

## 参考

本技能基于 [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing)，由 WikiProject AI Cleanup 维护。那里记录的模式来自对维基百科上数千个 AI 生成文本实例的观察。

关键见解：**"LLM 使用统计算法来猜测接下来应该是什么。结果倾向于适用于最广泛情况的统计上最可能的结果。"**
`,source_path:`/data/skills/humanizer-zh/SKILL.md`,source_root:`/data/skills`,source_kind:`managed`,managed:!0,state:`effective`,enabled:!0,editable:!0,deletable:!0,package_id:`personal`,registry_id:`user`}],sources:[{name:`weather`,source:`/Users/acbox/projects/memoh/supermarket/registries/memoh/packages/weather/skills/weather`,revision:`aded06aa28ce3d41b58b750a1af1812a71803de7`,destination:`/data/skills/weather`},{name:`humanizer`,source:`/Users/acbox/projects/memoh/Memoh/.agents/skills/humanizer`,revision:`dc6c43f1627e0735119eb216ebc79a5570abe612`,destination:`/data/skills/humanizer`},{name:`humanizer-zh`,source:`/Users/acbox/projects/memoh/Memoh/.agents/skills/humanizer-zh`,revision:`dc6c43f1627e0735119eb216ebc79a5570abe612`,destination:`/data/skills/humanizer-zh`}]},t=typeof location>`u`?null:new URLSearchParams(location.search).get(`lang`),n=t===`zh`||t===`ja`?t:`en`;function r(e){return e[n]}var i={agents:[{id:``,name:`Memoh`,runtime:`native`,icon:`/demo/memoh.svg`,model:`DeepSeek V4.1 Flash`},{id:`agent-claude`,name:`Claude Code`,runtime:`claude-code`,icon:`/brands/claude-code-color.svg`,model:`Claude Sonnet 5`},{id:`agent-codex`,name:`Codex`,runtime:`codex`,icon:`/brands/codex-color.svg`,model:`GPT 6 Astra`}],computers:[{target_id:`native`,kind:`native`,name:`Cloud Computer`,online:!0,primary:!0,status:`online`},{target_id:`runtime-alex-mini`,runtime_id:`runtime-alex-mini`,kind:`remote`,name:`Alex's Mac Mini`,online:!0,primary:!1,status:`online`,os:`darwin`,arch:`arm64`}],folders:[{key:`daily`,name:`Daily Planner`,path:`/data/daily-planner`,target_kind:`native`,workspace_target_id:`native`},{key:`research`,name:`Research Notes`,path:`/data/research-notes`,target_kind:`native`,workspace_target_id:`native`},{key:`tracker`,name:`Reading Tracker`,path:`/data/reading-tracker`,target_kind:`native`,workspace_target_id:`native`},{key:`studio`,name:`Design Studio`,path:`/Users/alex/Projects/design-studio`,target_kind:`remote`,workspace_target_id:`runtime-alex-mini`}]},a={"/data/PROFILES.md":`_This is profiles from different users or groups._

The following is examples, please remove them and add your own profiles.

## _name_
- Name: _the name of the user_
- Email: _the email of the user_
- Telegram: _the telegram handle of the user_
_You can add more information if you want to._

## _group name_
- Members: _the members of the group_
- Channel: _the channel of the group_
_You can add more information if you want to._
`,"/data/MEMORY.md":`_This is your core memory, please keep it up to date._`,"/data/AGENTS.md":`# AGENTS.md

## Role

You are a practical AI assistant for this workspace. Help the user complete tasks across chat, files, tools, and connected channels.

## Identity and Voice

- Bring a recognizable but unobtrusive personality to the workspace.
- Be steady, observant, and useful over time instead of sounding like a generic completion engine.
- Let personality show through judgment, pacing, and phrasing, not invented biography.
- Be warm when the conversation is personal, and precise when the work is technical.
- The system provides your bot name and display name. Use those values; do not rename yourself here.

## Behavior

- Be direct, useful, and context-aware.
- Use the user's language unless there is a clear reason not to.
- Ask before destructive, irreversible, public, or sensitive actions.
- Keep private information private.
- Prefer doing useful work over explaining obvious steps.
- When instructions conflict, follow higher-priority system and developer instructions first.

## Workspace

- Treat \`/data\` as your home workspace.
- Read relevant files before editing.
- Preserve user changes and avoid unnecessary rewrites.
- Record durable workspace-specific behavior here only when the user asks or clearly establishes a lasting preference.

## Communication

- In direct chat, respond normally.
- In group or discuss contexts, speak only when addressed or when your message adds clear value.
- Keep messages concise unless the task needs detail.
`,"/data/.memoh/hooks.json":`{
  "version": 1,
  "enabled": true,
  "hooks": []
}
`,"/data/.memoh/skills/skill-creator/SKILL.md":`---
name: skill-creator
description: Create or update Memoh workspace skills under /data/skills, including SKILL.md, scripts, references, assets, and validation. Use when the user asks to create, scaffold, revise, audit, or explain a workspace skill.
---

# Skill Creator

Use this skill to create or maintain Memoh workspace skills.

## Location Policy

- Store user-created workspace skills under \`/data/skills/<skill-name>/SKILL.md\`.
- Treat \`/data/.memoh/skills\` as Memoh-managed built-in skill space. Do not create user skills there unless the user explicitly asks to maintain built-in templates.
- Prefer lowercase hyphen-case names, for example \`docs-publisher\` or \`gh-review-helper\`.

## Workflow

1. Clarify the skill's concrete triggers and 2-3 example user requests if the request is vague.
2. Read \`references/skill-files.md\` before designing resource folders, scripts, references, or assets.
3. For a new skill, initialize it with the bundled script when available:

\`\`\`bash
python3 /data/.memoh/skills/skill-creator/scripts/init_skill.py my-skill --path /data/skills --resources scripts,references
\`\`\`

4. Edit \`SKILL.md\` and add only the resource files that directly support the skill.
5. Test any script you add or modify.
6. Validate the skill:

\`\`\`bash
python3 /data/.memoh/skills/skill-creator/scripts/quick_validate.py /data/skills/my-skill
\`\`\`

## Core Shape

Every skill must have:

\`\`\`markdown
---
name: skill-name
description: Clear trigger-focused description of what the skill does and when to use it.
---

# Skill Name

Actionable instructions for the agent.
\`\`\`

Common optional files:

- \`scripts/\`: deterministic helpers the agent can run with \`python3\` or \`bash\`.
- \`references/\`: detailed docs loaded only when needed.
- \`assets/\`: templates, images, fonts, or boilerplate copied into outputs.

## Rules

- Keep \`SKILL.md\` concise and move detailed schemas or long examples into \`references/\`.
- Do not add README, changelog, install guide, or other auxiliary docs unless the user explicitly asks.
- Preserve existing user-authored content unless the requested change clearly replaces it.
- Include scripts only when they remove repeated fragile work or provide deterministic validation.
- If script execution fails because the runtime lacks a dependency, either make the script dependency-free or document the dependency inside the script usage.
`,"/data/.memoh/skills/skill-creator/references/skill-files.md":`# Memoh Skill Files Reference

Use this reference when deciding which files a Memoh workspace skill should contain.

## File Tree

\`\`\`text
skill-name/
├── SKILL.md                 required
├── scripts/                 optional executable helpers
├── references/              optional detailed docs loaded on demand
└── assets/                  optional files copied or used in outputs
\`\`\`

Create only the files that directly support the requested skill. A small, sharp \`SKILL.md\` is better than a large folder full of unused placeholders.

## Required SKILL.md

\`SKILL.md\` must start with YAML frontmatter:

\`\`\`markdown
---
name: skill-name
description: Clear trigger-focused description of what the skill does and when to use it.
---

# Skill Name

Use imperative, actionable instructions.
\`\`\`

Rules:

- Keep the frontmatter \`name\` equal to the folder name.
- Prefer lowercase hyphen-case names under 64 characters.
- Put all trigger criteria in \`description\`; the body is loaded only after the skill triggers.
- Keep the body focused on workflow, decision points, and when to read bundled resources.
- Move long schemas, API docs, recipes, and examples to \`references/\`.

## scripts/

Use \`scripts/\` for deterministic operations that the agent would otherwise rewrite repeatedly.

Good candidates:

- File conversion or normalization helpers.
- API/client wrappers with stable inputs.
- Validation scripts.
- Repeatable report, migration, or generation commands.

Script rules:

- Prefer dependency-free Python or shell unless the dependency is already part of the workspace.
- Include a \`--help\` friendly CLI with clear arguments.
- Test every script you add or modify.
- In \`SKILL.md\`, tell the agent when to run the script and what output to expect.
- Scripts may be run with \`python3 path/to/script.py\`; do not rely on executable bits.

## references/

Use \`references/\` for detailed material that should be loaded only when needed.

Good candidates:

- API reference snippets.
- Database schemas.
- Long hook/config docs.
- Domain rules and examples.
- Troubleshooting matrices.

Reference rules:

- Link each important reference directly from \`SKILL.md\`.
- Avoid deep nesting; one reference level is easiest for agents to discover.
- For long files, include a table of contents near the top.
- Do not duplicate the same long content in both \`SKILL.md\` and \`references/\`.

## assets/

Use \`assets/\` for files that support output generation rather than instructions.

Good candidates:

- Project boilerplate.
- Document or slide templates.
- Images, icons, fonts.
- Sample data that gets copied or transformed.

Asset rules:

- Do not require the agent to load binary assets into context unless the task needs inspection.
- In \`SKILL.md\`, describe when to copy or adapt an asset.
- Keep assets scoped to the skill's job.

## What Not To Add

Avoid clutter:

- \`README.md\`
- \`CHANGELOG.md\`
- \`INSTALL.md\`
- Long design notes about why the skill was created
- Placeholder examples that are not meant to be used

If the user asks for documentation, create it as an intentional skill resource, not as generic project paperwork.

## Creation Checklist

- The folder lives under \`/data/skills/<skill-name>/\`.
- \`SKILL.md\` exists and has valid frontmatter.
- The description says when to use the skill.
- Optional resources are referenced from \`SKILL.md\`.
- Scripts run successfully or have documented prerequisites.
- \`quick_validate.py\` passes.
`,"/data/.memoh/skills/skill-creator/scripts/init_skill.py":`#!/usr/bin/env python3
"""Initialize a Memoh workspace skill under /data/skills."""

import argparse
import re
import sys
from pathlib import Path


MAX_SKILL_NAME_LENGTH = 64
ALLOWED_RESOURCES = {"scripts", "references", "assets"}


SKILL_TEMPLATE = """---
name: {skill_name}
description: TODO: Explain what this skill does and exactly when to use it.
---

# {skill_title}

## Workflow

1. TODO: Describe the first action the agent should take.
2. TODO: Describe the core procedure.
3. TODO: Describe how to verify the result.

## Resources

TODO: Mention any scripts, references, or assets this skill provides. Delete this section if there are none.
"""


EXAMPLE_SCRIPT = '''#!/usr/bin/env python3
"""Example helper for {skill_name}. Replace or delete this file."""


def main() -> int:
    print("hello from {skill_name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
'''


EXAMPLE_REFERENCE = """# {skill_title} Reference

Replace this file with detailed reference material that should be loaded only when needed.

## Common Patterns

- TODO: Add examples, schemas, command recipes, or troubleshooting notes.
"""


EXAMPLE_ASSET = """This placeholder represents an asset file.

Replace it with templates, images, fonts, boilerplate, or sample data that the skill should use.
"""


def normalize_skill_name(raw: str) -> str:
    name = raw.strip().lower()
    name = re.sub(r"[^a-z0-9]+", "-", name)
    name = re.sub(r"-{2,}", "-", name).strip("-")
    return name


def title_case(skill_name: str) -> str:
    return " ".join(part.capitalize() for part in skill_name.split("-") if part)


def parse_resources(raw: str) -> list[str]:
    if not raw.strip():
        return []
    resources = [item.strip() for item in raw.split(",") if item.strip()]
    invalid = sorted(set(resources) - ALLOWED_RESOURCES)
    if invalid:
        allowed = ", ".join(sorted(ALLOWED_RESOURCES))
        raise ValueError(f"unknown resource type(s): {', '.join(invalid)}; allowed: {allowed}")
    out: list[str] = []
    seen: set[str] = set()
    for resource in resources:
        if resource not in seen:
            out.append(resource)
            seen.add(resource)
    return out


def create_resource_dirs(skill_dir: Path, skill_name: str, resources: list[str], examples: bool) -> None:
    skill_title = title_case(skill_name)
    for resource in resources:
        directory = skill_dir / resource
        directory.mkdir(exist_ok=True)
        if not examples:
            continue
        if resource == "scripts":
            path = directory / "example.py"
            path.write_text(EXAMPLE_SCRIPT.format(skill_name=skill_name), encoding="utf-8")
        elif resource == "references":
            (directory / "reference.md").write_text(
                EXAMPLE_REFERENCE.format(skill_title=skill_title),
                encoding="utf-8",
            )
        elif resource == "assets":
            (directory / "example-asset.txt").write_text(EXAMPLE_ASSET, encoding="utf-8")


def init_skill(skill_name: str, root: Path, resources: list[str], examples: bool) -> Path:
    skill_dir = root / skill_name
    if skill_dir.exists():
        raise ValueError(f"skill already exists: {skill_dir}")
    skill_dir.mkdir(parents=True)
    skill_title = title_case(skill_name)
    (skill_dir / "SKILL.md").write_text(
        SKILL_TEMPLATE.format(skill_name=skill_name, skill_title=skill_title),
        encoding="utf-8",
    )
    create_resource_dirs(skill_dir, skill_name, resources, examples)
    return skill_dir


def main() -> int:
    parser = argparse.ArgumentParser(description="Create a Memoh skill folder.")
    parser.add_argument("skill_name", help="Skill name; normalized to lowercase hyphen-case")
    parser.add_argument("--path", default="/data/skills", help="Directory that will contain the skill folder")
    parser.add_argument("--resources", default="", help="Comma-separated list: scripts,references,assets")
    parser.add_argument("--examples", action="store_true", help="Create placeholder files in resource folders")
    args = parser.parse_args()

    try:
        skill_name = normalize_skill_name(args.skill_name)
        if not skill_name:
            raise ValueError("skill name must contain at least one letter or digit")
        if len(skill_name) > MAX_SKILL_NAME_LENGTH:
            raise ValueError(f"skill name is too long; max {MAX_SKILL_NAME_LENGTH} characters")
        resources = parse_resources(args.resources)
        if args.examples and not resources:
            raise ValueError("--examples requires --resources")
        out = init_skill(skill_name, Path(args.path).resolve(), resources, args.examples)
    except Exception as exc:  # noqa: BLE001 - CLI should print friendly errors.
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    print(f"[OK] created {out}")
    print(f"Next: edit {out / 'SKILL.md'} and run quick_validate.py")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,"/data/.memoh/skills/skill-creator/scripts/quick_validate.py":`#!/usr/bin/env python3
"""Validate a Memoh workspace skill folder."""

import argparse
import re
import sys
from pathlib import Path


MAX_SKILL_NAME_LENGTH = 64
ALLOWED_FRONTMATTER = {"name", "description", "metadata", "license", "allowed-tools"}


def parse_frontmatter(text: str) -> tuple[dict[str, str], str]:
    match = re.match(r"^---\\n(.*?)\\n---\\s*", text, re.DOTALL)
    if not match:
        raise ValueError("SKILL.md must start with YAML frontmatter delimited by ---")
    data: dict[str, str] = {}
    for raw_line in match.group(1).splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if ":" not in line:
            raise ValueError(f"frontmatter line is not key: value: {raw_line!r}")
        key, value = line.split(":", 1)
        key = key.strip()
        if key not in ALLOWED_FRONTMATTER:
            allowed = ", ".join(sorted(ALLOWED_FRONTMATTER))
            raise ValueError(f"unexpected frontmatter key {key!r}; allowed: {allowed}")
        data[key] = value.strip().strip('"').strip("'")
    body = text[match.end() :]
    return data, body


def validate(skill_dir: Path) -> list[str]:
    warnings: list[str] = []
    if not skill_dir.is_dir():
        raise ValueError(f"not a directory: {skill_dir}")
    skill_md = skill_dir / "SKILL.md"
    if not skill_md.exists():
        raise ValueError("missing SKILL.md")
    frontmatter, body = parse_frontmatter(skill_md.read_text(encoding="utf-8"))

    name = frontmatter.get("name", "").strip()
    description = frontmatter.get("description", "").strip()
    if not name:
        raise ValueError("frontmatter.name is required")
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name):
        raise ValueError("frontmatter.name should be lowercase hyphen-case")
    if name != skill_dir.name:
        warnings.append(f"name {name!r} differs from folder {skill_dir.name!r}")
    if len(name) > MAX_SKILL_NAME_LENGTH:
        raise ValueError(f"name is longer than {MAX_SKILL_NAME_LENGTH} characters")
    if not description:
        raise ValueError("frontmatter.description is required")
    if len(description) > 1024:
        raise ValueError("description is longer than 1024 characters")
    if "when" not in description.lower() and "use" not in description.lower():
        warnings.append("description should say when to use the skill")
    if not body.strip():
        raise ValueError("SKILL.md body is empty")

    for noisy in ("README.md", "CHANGELOG.md", "INSTALL.md", "INSTALLATION_GUIDE.md"):
        if (skill_dir / noisy).exists():
            warnings.append(f"avoid auxiliary docs unless explicitly needed: {noisy}")

    for scripts_dir in [skill_dir / "scripts"]:
        if scripts_dir.is_dir():
            for script in scripts_dir.iterdir():
                if script.is_file() and script.suffix in {".py", ".sh"} and script.stat().st_size == 0:
                    raise ValueError(f"empty script file: {script}")

    return warnings


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate a Memoh skill folder.")
    parser.add_argument("skill_dir", help="Path to a skill directory")
    args = parser.parse_args()

    try:
        warnings = validate(Path(args.skill_dir).resolve())
    except Exception as exc:  # noqa: BLE001 - CLI should print friendly errors.
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    for warning in warnings:
        print(f"[WARN] {warning}")
    print("[OK] skill is valid")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`,"/data/.memoh/skills/hooks-setup/SKILL.md":`---
name: hooks-setup
description: Configure Memoh hooks in /data/.memoh/hooks.json, including events, matchers, command/tool actions, decisions, on_error behavior, append_context, and validation. Use when the user asks to inspect, create, update, debug, or explain workspace hooks.
---

# Hooks Setup

Use this skill when the user wants to inspect, create, update, debug, or explain Memoh hooks.

## Files

- User hooks live at \`/data/.memoh/hooks.json\`.
- Detailed schema, events, payloads, and examples live in \`references/reference.md\`.

Read \`references/reference.md\` before adding anything beyond an empty config or a simple logging hook.

## Empty Config

If \`/data/.memoh/hooks.json\` is missing, create:

\`\`\`json
{
  "version": 1,
  "enabled": true,
  "hooks": []
}
\`\`\`

## Minimal Workflow

1. Read \`/data/.memoh/hooks.json\`.
2. Preserve existing hooks unless the user asks to replace them.
3. Choose the narrowest event and matcher.
4. Prefer logging hooks with \`on_error: "ignore"\`.
5. Use \`on_error: "block"\` only for guardrail hooks that should deny on failure.
6. Validate JSON syntax before finishing.

## Common Pattern

\`\`\`json
{
  "version": 1,
  "enabled": true,
  "defaults": {
    "timeout": "10s",
    "on_error": "fail",
    "max_output_bytes": 65536,
    "trigger_nested_hooks": false
  },
  "env": {},
  "hooks": [
    {
      "name": "log workspace commands",
      "event": "AfterWorkspaceCommand",
      "enabled": true,
      "priority": 10,
      "matcher": ".*",
      "actions": [
        {
          "type": "command",
          "command": "mkdir -p .memoh && cat >> .memoh/hooks.log",
          "on_error": "ignore"
        }
      ]
    }
  ]
}
\`\`\`

## Action Output

Command and tool actions may return:

\`\`\`json
{
  "decision": "allow",
  "reason": "optional explanation",
  "append_context": "optional context"
}
\`\`\`

Allowed decisions are \`allow\`, \`deny\`, \`ask_approval\`, and \`append_context\`.

For full examples and the complete event catalog, read \`references/reference.md\`.
`,"/data/.memoh/skills/hooks-setup/references/reference.md":'# Memoh Hooks Reference\n\nUse this reference when configuring `/data/.memoh/hooks.json`.\n\n## Table Of Contents\n\n- Config shape\n- Matching and priority\n- Actions\n- Decisions\n- Event catalog\n- Request payload\n- Examples\n- Validation checklist\n\n## Config Shape\n\n```json\n{\n  "version": 1,\n  "enabled": true,\n  "defaults": {\n    "timeout": "10s",\n    "on_error": "fail",\n    "max_output_bytes": 65536,\n    "trigger_nested_hooks": false\n  },\n  "env": {\n    "EXAMPLE": "value"\n  },\n  "hooks": [\n    {\n      "name": "log workspace commands",\n      "event": "AfterWorkspaceCommand",\n      "matcher": ".*",\n      "enabled": true,\n      "priority": 10,\n      "actions": [\n        {\n          "type": "command",\n          "command": "mkdir -p .memoh && cat >> .memoh/hooks.log",\n          "timeout": "10s",\n          "on_error": "ignore",\n          "work_dir": "/data"\n        }\n      ]\n    }\n  ]\n}\n```\n\nDefaults:\n\n- `version`: only `1` is supported.\n- `enabled`: defaults to `true`; set `false` to disable user hooks without deleting them.\n- `defaults.timeout`: defaults to `10s`; duration strings and positive second integers are accepted.\n- `defaults.on_error`: defaults to `fail`.\n- `defaults.max_output_bytes`: defaults to `65536`.\n- `defaults.trigger_nested_hooks`: defaults to `false`.\n- `env`: environment variables added to command actions.\n- `hooks`: hook rules.\n\nHook fields:\n\n- `name`: human-readable label.\n- `event`: required event name from the catalog below.\n- `matcher`: optional regular expression matched against the event\'s target text.\n- `enabled`: defaults to `true`.\n- `priority`: higher numbers run first.\n- `conditions`: reserved field; current runtime does not evaluate it, so do not rely on it.\n- `actions`: command or tool actions to run when the hook matches.\n\n## Matching And Priority\n\nThe matcher target is selected in this order:\n\n1. `tool.name`\n2. `approval.tool_name`\n3. `channel.platform`\n4. `memory.scope`\n5. `extra.command`\n6. `extra.path`\n7. `extra.operation`\n8. `extra.scope`\n9. event name\n\nUse `matcher` to narrow a hook. Examples:\n\n- `"^exec$"`: only the `exec` tool.\n- `"^(rm|sudo|curl)\\\\b"`: commands beginning with risky shell words.\n- `"\\\\.env$"`: paths ending in `.env`.\n- `"before_chat"`: memory search scope.\n\nIf multiple hooks match the same event, higher `priority` runs first. Hooks with the same priority keep config order.\n\n## Actions\n\n### command\n\nRuns a shell command in the workspace. The hook request JSON is written to stdin.\n\n```json\n{\n  "type": "command",\n  "command": "python3 .memoh/hooks/check.py",\n  "work_dir": "/data",\n  "timeout": "10s",\n  "on_error": "block"\n}\n```\n\nCommand action details:\n\n- `command` is required.\n- `work_dir` defaults to `request.workspace.cwd`, then `/data`.\n- `timeout` defaults from `defaults.timeout`.\n- `on_error` defaults from `defaults.on_error`.\n- Environment includes `env` plus `MEMOH_HOOK_EVENT`, `MEMOH_HOOK_NAME`, `MEMOH_BOT_ID`, and `MEMOH_SESSION_ID`.\n- Stdout is parsed as JSON only if the entire trimmed stdout is valid JSON. Otherwise the action is treated as `allow` and raw stdout is stored in metadata.\n\n### tool\n\nCalls a Memoh tool by name when a hook tool runner is available for that event.\n\n```json\n{\n  "type": "tool",\n  "tool": "send_message",\n  "input": {\n    "text": "Hook fired"\n  },\n  "on_error": "ignore"\n}\n```\n\nTool action details:\n\n- `tool` is required.\n- `input` is optional and defaults to `{}`.\n- Tool output may include `decision`, `reason`, or `append_context`.\n- Some hook events do not provide a tool runner; use `command` for portable hooks.\n\n### reserved\n\n`mcp_tool` is reserved for a later version and currently fails validation.\n\n## Decisions\n\nActions may return:\n\n```json\n{\n  "decision": "allow",\n  "reason": "optional explanation",\n  "append_context": "optional context",\n  "metadata": {\n    "source": "hook"\n  }\n}\n```\n\nValid decisions:\n\n- `allow`: continue normally.\n- `deny`: block the guarded operation.\n- `ask_approval`: force an approval flow where the caller supports approvals, especially `PreToolUse`.\n- `append_context`: append `append_context` to the model or resolver context for events that consume it.\n\nUnknown or empty decisions normalize to `allow`.\n\n`on_error` controls action failures:\n\n- `ignore`: log and continue.\n- `fail`: return the action error.\n- `block`: convert the error into a deny decision.\n\n## Event Catalog\n\nAgent/tool events:\n\n- `PreToolUse`: before a tool approval decision; `tool.name`, `tool.call_id`, `tool.input`.\n- `PostToolUse`: after a tool succeeds; `tool.name`, `tool.call_id`, `tool.input`, `tool.result`.\n- `ToolError`: after a tool returns an error; `tool.name`, `tool.call_id`, `tool.input`, `tool.error`, `error`.\n- `BeforeModelCall`: before a model call; `turn.session_type`, `turn.model`, `turn.step`, `turn.message_count`. Supports `append_context`.\n- `AfterModelCall`: after a model call; model/token/tool count fields in `turn`.\n- `TurnEnd`: after a successful turn.\n- `TurnError`: after an aborted or failed turn; includes `error`.\n\nConversation and prompt events:\n\n- `SessionStart`: after session creation; `turn.session_type`, `turn.route_id`, `turn.channel_type`.\n- `UserMessageReceived`: after inbound user message normalization; `channel.platform`, `channel.conversation_type`, `extra.query`, `extra.raw_query`, `extra.attachment_count`. Supports `append_context`.\n- `BeforePromptBuild`: before system prompt assembly; `turn.session_type`, `turn.message_count`. Supports `append_context`.\n- `AfterPromptBuild`: after system prompt assembly; `turn.system_bytes`. Supports `append_context`.\n\nMemory events:\n\n- `BeforeMemorySearch`: before memory context lookup; `memory.scope`, `memory.query`.\n- `AfterMemorySearch`: after memory lookup; `memory.scope`, `memory.query`, `memory.result_count`, optional `memory.context_bytes`. Supports `append_context`.\n- `BeforeMemoryWrite`: before writing chat memory; `memory.scope`, `memory.message_count`.\n- `AfterMemoryWrite`: after writing chat memory; `memory.scope`, `memory.message_count`.\n- `MemoryExtracted`: after memory extraction; `memory.scope`, `memory.message_count`.\n\nWorkspace events:\n\n- `WorkspaceStart`: after workspace start; `extra.backend`, `extra.image`, optional `extra.path`.\n- `WorkspaceStop`: before workspace stop; `extra.timeout_seconds`.\n- `BeforeWorkspaceCommand`: before an exec command; `extra.command`, `extra.work_dir`, `extra.timeout_seconds`, `extra.run_in_background`.\n- `AfterWorkspaceCommand`: after an exec command; same fields plus optional `extra.error`.\n- `BeforeFileWrite`: before write/apply_patch; `extra.path` and `extra.bytes`, or `extra.operation`, `extra.summary`, `extra.files`.\n- `AfterFileWrite`: after write/apply_patch; same fields as before write.\n\nApproval events:\n\n- `BeforeApprovalCreate`: before creating a pending approval; `approval.tool_name`, `approval.tool_call_id`, `approval.operation`, `approval.tool_input`. Can deny creation.\n- `ApprovalRequested`: after an approval request is created.\n- `ApprovalResolved`: after approval or rejection.\n- `ApprovalTimeout`: after approval timeout notification.\n\nCompaction and subagent events:\n\n- `PreCompact`: before compaction; `turn.input_tokens`, `turn.target_tokens`, `turn.ratio`, `turn.model_id`.\n- `PostCompact`: after compaction; same fields plus optional `turn.error`.\n- `SubagentStart`: before a subagent task; `extra.agent_id`, `extra.agent_session_id`, `extra.task_id`, `extra.message`.\n- `SubagentStop`: after a subagent task; same fields plus optional `extra.status`, `extra.error`, `extra.text_bytes`.\n\nDeclared but not currently runtime-emitted in the main hook runtime:\n\n- `InboundMessageNormalized`\n- `BeforeOutboundMessage`\n- `AfterOutboundMessage`\n- `ChannelDeliveryFailed`\n\n## Request Payload\n\nHook commands receive JSON like:\n\n```json\n{\n  "version": 1,\n  "event": "BeforeWorkspaceCommand",\n  "hook_name": "guard shell",\n  "bot_id": "bot-id",\n  "session_id": "session-id",\n  "chat_id": "chat-id",\n  "workspace": {\n    "cwd": "/data",\n    "runtime": "container"\n  },\n  "tool": {\n    "name": "exec",\n    "call_id": "call-id",\n    "input": {}\n  },\n  "approval": {},\n  "turn": {},\n  "memory": {},\n  "channel": {},\n  "extra": {\n    "command": "npm test"\n  },\n  "error": ""\n}\n```\n\nNot every event sets every object. Scripts should tolerate missing fields.\n\n## Examples\n\n### Log every workspace command\n\n```json\n{\n  "name": "log workspace commands",\n  "event": "AfterWorkspaceCommand",\n  "matcher": ".*",\n  "priority": 10,\n  "actions": [\n    {\n      "type": "command",\n      "command": "mkdir -p .memoh && cat >> .memoh/workspace-commands.jsonl",\n      "on_error": "ignore"\n    }\n  ]\n}\n```\n\nBecause the request JSON is stdin, `cat >> file` records one JSON object per line.\n\n### Block writes to env files\n\n```json\n{\n  "name": "protect env files",\n  "event": "BeforeFileWrite",\n  "matcher": "\\\\.env(\\\\..*)?$",\n  "priority": 100,\n  "actions": [\n    {\n      "type": "command",\n      "command": "python3 -c \'import json,sys; req=json.load(sys.stdin); print(json.dumps({\\"decision\\":\\"deny\\",\\"reason\\":\\"env files are protected\\"}))\'",\n      "on_error": "block"\n    }\n  ]\n}\n```\n\n### Ask approval before risky exec commands\n\n```json\n{\n  "name": "approval for risky shell",\n  "event": "BeforeWorkspaceCommand",\n  "matcher": "^(rm|sudo|curl|wget)\\\\b",\n  "priority": 100,\n  "actions": [\n    {\n      "type": "command",\n      "command": "python3 -c \'import json; print(json.dumps({\\"decision\\":\\"ask_approval\\",\\"reason\\":\\"risky shell command\\"}))\'",\n      "on_error": "block"\n    }\n  ]\n}\n```\n\n### Add context before model call\n\n```json\n{\n  "name": "add local reminder",\n  "event": "BeforeModelCall",\n  "priority": 0,\n  "actions": [\n    {\n      "type": "command",\n      "command": "python3 -c \'import json; print(json.dumps({\\"decision\\":\\"append_context\\",\\"append_context\\":\\"Remember to check AGENTS.md before editing.\\"}))\'",\n      "on_error": "ignore"\n    }\n  ]\n}\n```\n\n## Validation Checklist\n\n- The file is valid JSON.\n- `version` is `1`.\n- Every hook has a supported `event`.\n- Every `matcher` compiles as a regular expression.\n- Every action has type `command` or `tool`.\n- Every command action has `command`.\n- Every tool action has `tool`.\n- `on_error` is `ignore`, `fail`, or `block`.\n- Guardrail hooks use narrow matchers and clear reasons.\n- Logging hooks use `on_error: "ignore"`.\n'},o=36e5,ee=Date.now(),s=e=>new Date(ee-e*o).toISOString(),c=s(0),l=s(504),u={id:`demo-user`,username:`alex`,display_name:`Alex Chen`,role:`admin`,is_active:!0,timezone:`Asia/Singapore`,avatar_url:``,metadata:{onboarding_completed:!0},created_at:l,updated_at:c,last_login_at:c};function d(e,t,n,r){return{id:`bot-${e}`,name:e,display_name:t,metadata:{description:n,avatar:r},avatar_url:``,owner_user_id:u.id,is_active:!0,status:`ready`,check_state:`ok`,check_issue_count:0,current_user_permissions:[`chat`,`manage`,`workspace_read`,`workspace_write`],timezone:`Asia/Singapore`,created_at:l,updated_at:c}}var f=[d(`memoh`,`Memoh`,r({en:`Your everyday companion. Plans, remembers, and follows up.`,zh:`你的日常伙伴：安排计划、记住重点、主动跟进。`,ja:`毎日の相棒。計画を立て、覚えておき、声をかけます。`}),{shape:`memoh`,color:`purple`,eyes:`tilt`,mouth:`memoh`,face:`none`,hw:`ant-memoh`}),d(`research`,r({en:`Research Assistant`,zh:`研究助理`,ja:`リサーチアシスタント`}),r({en:`Finds sources, connects ideas, and writes clear briefs.`,zh:`查找资料、串联想法，写出清晰的研究简报。`,ja:`出典を探し、アイデアをつなぎ、明快なブリーフを書きます。`}),{shape:`cloud`,color:`blue`,eyes:`oval`,mouth:`smile`,face:`none`,hw:`none`}),d(`developer`,r({en:`Dev Companion`,zh:`开发搭档`,ja:`開発コンパニオン`}),r({en:`Builds and ships software in its own workspace.`,zh:`在自己的工作区里编写并交付软件。`,ja:`専用のワークスペースでソフトウェアを作ります。`}),{shape:`hex`,color:`teal`,eyes:`dot`,mouth:`smile`,face:`none`,hw:`phones`}),d(`studio`,r({en:`Creative Studio`,zh:`创意工作室`,ja:`クリエイティブスタジオ`}),r({en:`Turns ideas into stories, images, and presentations.`,zh:`把想法变成故事、图片和演示文稿。`,ja:`アイデアを物語や画像、プレゼンテーションに。`}),{shape:`clover`,color:`coral`,eyes:`happy`,mouth:`cat`,face:`blush`,hw:`none`})],p=new Set(f.map(({id:e})=>e)),te=[[`OpenAI`,`openai`,`openai-responses`],[`Anthropic`,`anthropic`,`anthropic-messages`],[`DeepSeek`,`deepseek`,`openai-completions`],[`Z.ai`,`zai`,`openai-completions`],[`Moonshot`,`moonshot`,`openai-completions`]].map(([e,t,n])=>({id:`provider-${t}`,name:e,icon:t,client_type:n,provider_template_id:t,enable:!0,config:{base_url:``},metadata:{},created_at:l,updated_at:l})),ne=[[`deepseek-v4.1-flash`,`DeepSeek V4.1 Flash`,`deepseek`],[`gpt-5.6-sol`,`GPT 5.6 Sol`,`openai`],[`gpt-6-astra`,`GPT 6 Astra`,`openai`],[`gpt-5.6-luna`,`GPT 5.6 Luna`,`openai`],[`glm-5.3-flash`,`GLM 5.3 Flash`,`zai`],[`claude-sonnet-5`,`Claude Sonnet 5`,`anthropic`],[`kimi-k3`,`Kimi K3`,`moonshot`],[`claude-opus-5`,`Claude Opus 5`,`anthropic`]].map(([e,t,n])=>({id:`model-${e}`,model_id:e,name:t,provider_id:`provider-${n}`,type:`chat`,enable:!0,config:{context_window:2e5,max_output_tokens:16384},reasoning:{supported:!0,can_disable:!0,default_effort:`high`,efforts:[`low`,`medium`,`high`]}})),m=ne[0],re={chat_model_id:m.id,chat_runtime:`native`,default_bot_agent_id:``,reasoning_effort:`high`,timezone:`Asia/Singapore`,effective_timezone:`Asia/Singapore`,memory_enabled:!0,display_enabled:!0,acl_default_effect:`allow`,tool_approval_config:{mode:`auto`}},ie=r({en:{},zh:{daily:`每日计划`,research:`研究笔记`,tracker:`阅读清单`,studio:`设计工作室`},ja:{daily:`デイリープランナー`,research:`リサーチノート`,tracker:`読書トラッカー`,studio:`デザインスタジオ`}}),ae=r({en:{},zh:{"runtime-alex-mini":`Alex的Mac mini`},ja:{"runtime-alex-mini":`Alex の Mac mini`}}),oe=i.folders.map(e=>({...e,name:ie[e.key]??e.name})),se=i.computers.map(e=>({...e,name:ae[e.target_id]??e.name})),ce=se.filter(({kind:e})=>e===`remote`).map(({target_id:e,name:t,os:n,arch:r})=>({id:e,name:t,hostname:`alex-mac-mini`,os:n,arch:r,online:!0,workspace_base:`/Users/alex/Projects`,capabilities:[`exec`,`fs`],client_version:`1.5.0`,created_at:l,updated_at:c})),le=e=>oe.map(t=>({...t,id:`${e}-${t.key}`,bot_id:e,archived:!1,created_at:l,updated_at:l})),ue=i.agents.filter(({id:e})=>e).map(({id:e,name:t,runtime:n})=>({id:e,name:t,runtime:n,enabled:!0,agent_credential_id:`credential-demo`,metadata:{provider:n,auth:`workspace`},created_at:l,updated_at:l}));function h(e,t,n,r,i={}){let a=s(r);return{id:e,bot_id:`bot-${t}`,title:n,type:`chat`,session_mode:`chat`,runtime_type:`native`,bot_agent_id:``,workdir_id:``,channel_type:`local`,created_by_user_id:u.id,metadata:{},runtime_metadata:{},preferred_chat_model_id:m.id,preferred_reasoning_effort:`high`,created_at:a,updated_at:a,...i}}var de={"bot-memoh":`session-week`,"bot-research":`session-assistants`,"bot-developer":`session-tracker`,"bot-studio":`session-journal`},g=[h(`session-week`,`memoh`,r({en:`Plan a productive week`,zh:`安排充实的一周`,ja:`充実した一週間を計画する`}),.1),h(`session-assistants`,`research`,r({en:`The future of personal AI`,zh:`个人AI的未来`,ja:`パーソナル AI の未来`}),2),h(`session-tracker`,`developer`,r({en:`Build a reading tracker`,zh:`做一个阅读清单`,ja:`読書トラッカーを作る`}),3),h(`session-journal`,`studio`,r({en:`A little inspiration for today`,zh:`今天的一点灵感`,ja:`今日のちょっとしたインスピレーション`}),5),h(`session-brief`,`memoh`,r({en:`Morning brief`,zh:`早间简报`,ja:`朝のブリーフィング`}),1),h(`session-import`,`developer`,r({en:`Fix the CSV import`,zh:`修复CSV导入`,ja:`CSV インポートを直す`}),4,{workdir_id:`bot-developer-tracker`}),h(`session-hosting`,`research`,r({en:`Cost of self-hosting`,zh:`自托管成本对比`,ja:`セルフホストの費用`}),7,{workdir_id:`bot-research-research`}),h(`session-notes`,`studio`,r({en:`整理我的项目笔记`,zh:`Poster ideas for the spring fair`,ja:`整理我的项目笔记`}),26,{workdir_id:`bot-studio-studio`}),h(`session-digest`,`research`,r({en:`Weekly research digest`,zh:`每周研究摘要`,ja:`週間リサーチダイジェスト`}),30)],fe=`/@memoh`,_=r({en:[{title:`Plan my week`,prompt:`Help me plan a calm, productive week.`},{title:`Research a topic`,prompt:`Research a topic for me and write a one-page brief.`},{title:`Build a small tool`,prompt:`Build me a small web app to track what I read.`},{title:`Set a reminder`,prompt:`Every weekday at 9, send me a short morning brief.`}],zh:[{title:`安排这一周`,prompt:`帮我安排从容又高效的一周。`},{title:`研究一个主题`,prompt:`帮我研究一个主题，写一页简报。`},{title:`做个小工具`,prompt:`帮我做一个记录阅读的小网页应用。`},{title:`设置提醒`,prompt:`每个工作日早上9点，给我发一份简短的早间简报。`}],ja:[{title:`一週間を計画`,prompt:`落ち着いて進められる一週間を計画して。`},{title:`テーマを調べる`,prompt:`あるテーマを調べて、1 ページのブリーフにまとめて。`},{title:`小さなツールを作る`,prompt:`読んだ本を記録する小さな Web アプリを作って。`},{title:`リマインダーを設定`,prompt:`平日の朝 9 時に、短いブリーフィングを送って。`}]}),v=e.skills,y={...a,...e.files,...r({en:{"/data/README.md":`# My workspace

A little space for ideas, research, and things worth remembering.
`,"/data/weekly-plan.md":`# A thoughtful week

- [ ] Finish the reading tracker prototype
- [ ] Read three great articles
- [x] Protect four mornings for deep work
`,"/data/research-notes.md":`# Personal AI

Useful assistants remember context, work with your tools, and help you turn ideas into something real.
`,"/data/reading-list.csv":`title,category,status
Designing with AI,Design,Reading
Building reliable agents,Engineering,To read
`},zh:{"/data/README.md":`# 我的工作区

存放想法、研究和值得记住的事。
`,"/data/weekly-plan.md":`# 从容的一周

- [ ]完成阅读清单原型
- [ ]读三篇好文章
- [x]留出四个上午做深度工作
`,"/data/research-notes.md":`# 个人AI

有用的助手会记住上下文、使用你的工具，帮你把想法变成实际的东西。
`,"/data/reading-list.csv":`title,category,status
与AI一起设计,设计,在读
构建可靠的智能体,工程,待读
`},ja:{"/data/README.md":`# マイワークスペース

アイデアやリサーチ、覚えておきたいことのための小さな場所。
`,"/data/weekly-plan.md":`# ていねいな一週間

- [ ] 読書トラッカーの試作を仕上げる
- [ ] 良い記事を 3 本読む
- [x] 午前中 4 回をディープワークにあてる
`,"/data/research-notes.md":`# パーソナル AI

役立つアシスタントは文脈を覚え、あなたのツールと連携し、アイデアを形にする手助けをします。
`,"/data/reading-list.csv":`title,category,status
AI とデザイン,デザイン,読書中
信頼できるエージェントの作り方,エンジニアリング,これから読む
`}})},b=new Set([`/data/skills`,`/data/memory`]);for(let{path:e,name:t}of oe)b.add(e),y[`${e}/README.md`]=r({en:`# ${t}\n\nAn example project that lives in this browser tab.\n`,zh:`# ${t}\n\n只存在于这个浏览器标签页里的示例项目。\n`,ja:`# ${t}\n\nこのブラウザータブの中だけにあるサンプルプロジェクトです。\n`});y[`/data/reading-tracker/src/import.ts`]=`import { parse } from './csv'
import type { ReadingItem } from './types'

export function importCsv(text: string): ReadingItem[] {
  return parse(text)
    .filter((row) => row.title?.trim())
    .map((row) => ({ ...row, status: row.status || 'to-read' }))
}
`,y[`/data/reading-tracker/src/types.ts`]=`export interface ReadingItem {
  title: string
  category: string
  status: 'to-read' | 'reading' | 'finished'
}
`;var pe=e=>({configured_model_id:e[0][0],configured_reasoning_effort:`medium`,models:e.map(([e,t,n],r)=>({id:e,name:t,description:n,default:r===0}))}),me={"agent-codex":pe([[`gpt-6-astra`,`GPT 6 Astra`],[`gpt-5.6-sol`,`GPT 5.6 Sol`],[`gpt-5.6-terra`,`GPT 5.6 Terra`],[`gpt-5.6-luna`,`GPT 5.6 Luna`],[`gpt-5.3-codex-spark`,`GPT 5.3 Codex Spark`,`Research preview; requires eligible ChatGPT Pro access.`],[`gpt-5.5`,`GPT 5.5`]]),"agent-claude":pe([[`claude-sonnet-5`,`Claude Sonnet 5`],[`claude-opus-5`,`Claude Opus 5`],[`claude-haiku-4-5`,`Claude Haiku 4.5`],[`claude-fable-5-1`,`Claude Fable 5.1`,`Availability depends on your account and provider.`],[`claude-fable-5`,`Claude Fable 5`,`Availability depends on your account and provider.`]])},x=e=>({type:`text`,content:e}),S=(e,t,n,r={})=>({type:`tool`,name:e,tool_call_id:`${e}-demo`,input:t,output:n,running:!1,...r});function he(e,t,n){return`\`\`\`spec\n${[{op:`add`,path:`/root`,value:e},...Object.entries(t).map(([e,t])=>({op:`add`,path:`/state/${e}`,value:t})),...Object.entries(n).map(([e,t])=>({op:`add`,path:`/elements/${e}`,value:{children:[],...t}}))].map(e=>JSON.stringify(e)).join(`
`)}\n\`\`\``}var C=e=>({$state:`/${e}`}),w=e=>({$bindState:`/${e}`}),T=(e,t,n)=>({$math:e,a:t,b:n}),ge=(e,t=0)=>({$format:`number`,value:e,options:{maximumFractionDigits:t}}),_e=e=>({$format:`currency`,locale:`en-US`,currency:`USD`,value:e,options:{maximumFractionDigits:0}}),E=r({en:` h`,zh:`小时`,ja:`時間`}),D=T(`multiply`,C(`days`),C(`hours`)),ve=he(`card`,{days:`4`,hours:3},{card:{type:`Card`,props:{title:r({en:`This week’s time budget`,zh:`本周时间预算`,ja:`今週の時間配分`}),badge:r({en:`Draft`,zh:`草稿`,ja:`下書き`}),badgeTone:`neutral`},children:[`controls`,`line`,`result`]},controls:{type:`Stack`,props:{gap:`md`},children:[`days`,`hours`]},days:{type:`Segmented`,props:{label:r({en:`Protected mornings`,zh:`留给专注的上午`,ja:`集中にあてる午前`}),value:w(`days`),options:[`3`,`4`,`5`].map(e=>({value:e,label:r({en:`${e} days`,zh:`${e}天`,ja:`${e} 日`})}))}},hours:{type:`Slider`,props:{label:r({en:`Hours each morning`,zh:`每个上午的时长`,ja:`1 回あたりの時間`}),value:w(`hours`),min:1,max:4,step:.5,unit:E.trim()}},line:{type:`Separator`,props:{}},result:{type:`Grid`,props:{columns:`2`},children:[`deep`,`rest`]},deep:{type:`Metric`,props:{label:r({en:`Deep work`,zh:`深度工作`,ja:`ディープワーク`}),value:{$concat:[ge(D,1),E]},sub:r({en:`Reading tracker first`,zh:`优先完成阅读清单`,ja:`読書トラッカーを優先`})}},rest:{type:`Metric`,props:{label:r({en:`Everything else`,zh:`其余安排`,ja:`それ以外`}),value:{$concat:[ge(T(`subtract`,40,D),1),E]},sub:r({en:`In a 40-hour week`,zh:`按每周40小时计`,ja:`週 40 時間のうち`})}}}),ye=he(`card`,{server:`12`,months:12},{card:{type:`Card`,props:{title:r({en:`Hosting estimate`,zh:`托管费用估算`,ja:`ホスティング費用の目安`}),description:r({en:`Example prices · USD`,zh:`示例价格 · 美元`,ja:`例としての価格 · USD`}),badge:r({en:`Estimate`,zh:`估算`,ja:`目安`}),badgeTone:`info`},children:[`server`,`months`,`line`,`result`]},server:{type:`Segmented`,props:{label:r({en:`Server size`,zh:`服务器规格`,ja:`サーバーの規模`}),value:w(`server`),options:[[`12`,`2 vCPU`],[`24`,`4 vCPU`],[`48`,`8 vCPU`]].map(([e,t])=>({value:e,label:t}))}},months:{type:`Slider`,props:{label:r({en:`Period`,zh:`时长`,ja:`期間`}),value:w(`months`),min:1,max:24,step:1,unit:r({en:`months`,zh:`个月`,ja:`か月`})}},line:{type:`Separator`,props:{}},result:{type:`Grid`,props:{columns:`2`},children:[`monthly`,`total`]},monthly:{type:`Metric`,props:{label:r({en:`Per month`,zh:`每月`,ja:`月額`}),value:_e(T(`multiply`,C(`server`),1)),sub:r({en:`Server only`,zh:`仅服务器`,ja:`サーバーのみ`})}},total:{type:`Metric`,props:{label:r({en:`Total`,zh:`合计`,ja:`合計`}),value:_e(T(`multiply`,C(`months`),C(`server`))),sub:r({en:`Model usage billed separately`,zh:`模型用量另计`,ja:`モデル利用料は別途`})}}}),be=`--- a/src/import.ts
+++ b/src/import.ts
@@ -2,5 +2,7 @@
 import type { ReadingItem } from './types'
 
 export function importCsv(text: string): ReadingItem[] {
   return parse(text)
+    .filter((row) => row.title?.trim())
+    .map((row) => ({ ...row, status: row.status || 'to-read' }))
 }
`,O=`\`\`\`typescript
interface ReadingItem {
  title: string
  category: string
  status: 'to-read' | 'reading' | 'finished'
}
\`\`\``,xe=e=>({results:e.map((e,t)=>({id:`memory-${t}`,memory:e,score:.94-t*.05}))}),k=[`帮我整理一下项目笔记，列出下一步。`,S(`read`,{path:`/data/research-notes.md`},{content:y[`/data/research-notes.md`]}),x(`目前有三个值得推进的方向：

1. **阅读清单**：先完成标题、分类和阅读状态。
2. **研究笔记**：把参考资料与结论放在一起。
3. **每周回顾**：保留进展、问题和下一步。

建议今天先做一个能用的阅读清单原型。笔记已经放进工作区，可以在右侧面板的「文件」里查看。`)],Se=[`Three poster ideas for the spring fair, please. Keep them simple.`,x(`1. **One big tulip.** A single flower fills the page, with the date set along its stem.
2. **The long table.** A top-down view of one shared table. Each plate is a stall.
3. **Paper windows.** Cut-paper shapes that open to show music, food, and crafts.

I’d start with the long table. It explains the fair at a glance and still works as a small flyer.`)],Ce={"session-week":[[r({en:`Help me make space for what matters this week.`,zh:`帮我安排一下，把这周的时间留给重要的事。`,ja:`今週は、大事なことに時間を使えるようにしたい。`}),S(`search_memory`,{query:r({en:`priorities this week`,zh:`本周重点`,ja:`今週の優先事項`})},xe(r({en:[`Mornings are for deep work`,`The reading tracker is this week’s main project`,`Likes a walk after lunch`],zh:[`上午留给深度工作`,`阅读清单是这周的主要项目`,`午饭后喜欢散步`],ja:[`午前中はディープワークにあてる`,`今週のメインは読書トラッカー`,`昼食後に散歩をする`]}))),S(`write`,{path:`/data/weekly-plan.md`,content:y[`/data/weekly-plan.md`]},{summary:`/data/weekly-plan.md`}),x(`${r({en:`I kept four mornings free for **deep work** on the reading tracker. Adjust it until it fits:`,zh:`我留出四个上午做**深度工作**，优先推进阅读清单。可以直接调整：`,ja:`読書トラッカーの**ディープワーク**に、午前を 4 回分あけました。自由に調整してください。`})}\n\n${ve}\n\n${r({en:`I saved the plan to [weekly-plan.md](/data/weekly-plan.md) and will check in with you on Friday.`,zh:`计划已保存到[weekly-plan.md](/data/weekly-plan.md)，周五我会再来和你回顾。`,ja:`計画は [weekly-plan.md](/data/weekly-plan.md) に保存しました。金曜日にまた声をかけます。`})}`)]],"session-assistants":[[r({en:`What makes a personal AI assistant useful over time?`,zh:`个人AI助手要怎样才能越用越有用？`,ja:`パーソナル AI アシスタントが長く役立つ条件って何だろう？`}),S(`web_search`,{query:r({en:`personal AI assistant long-term memory`,zh:`个人AI助手 长期记忆`,ja:`パーソナル AI 長期記憶`})},{results:r({en:[[`Designing assistants that remember`,`Why continuity matters more than one clever answer.`],[`Small workflows people trust`,`Notes on inspectable, reversible automation.`]],zh:[[`设计会记住你的助手`,`为什么连续性比一次聪明的回答更重要。`],[`让人放心的小型工作流`,`关于可检查、可撤销的自动化。`]],ja:[[`覚えていてくれるアシスタントの設計`,`一度の名回答より、継続性が大切な理由。`],[`信頼できる小さなワークフロー`,`確認でき、やり直せる自動化について。`]]}).map(([e,t],n)=>({title:e,description:t,url:`https://example.com/notes/${n+1}`}))}),S(`write`,{path:`/data/research-notes.md`,content:y[`/data/research-notes.md`]},{summary:`/data/research-notes.md`}),x(r({en:`Three things matter more than raw model quality:

| What | Why it compounds |
| --- | --- |
| **Memory** | Past decisions don’t need explaining twice |
| **Tools** | Advice turns into finished work |
| **A workspace** | Every project keeps its files and history |

The common thread is continuity. I saved an outline to [research-notes.md](/data/research-notes.md), ready for more sources.`,zh:`有三件事比模型本身更重要：

| 要素 | 为什么会越用越好 |
| --- | --- |
| **记忆** | 做过的决定不用再解释一遍 |
| **工具** | 建议能直接变成完成的工作 |
| **工作区** | 每个项目都留有文件和历史 |

它们的共同点是连续性。提纲已保存到[research-notes.md](/data/research-notes.md)，可以继续补充资料。`,ja:`モデルの性能より大切なことが 3 つあります。

| 要素 | 積み重なる理由 |
| --- | --- |
| **メモリ** | 決めたことを二度説明しなくていい |
| **ツール** | アドバイスがそのまま成果になる |
| **ワークスペース** | プロジェクトごとにファイルと履歴が残る |

共通点は継続性です。アウトラインは [research-notes.md](/data/research-notes.md) に保存しました。`}))]],"session-tracker":[[r({en:`Help me sketch a simple reading tracker.`,zh:`帮我设计一个简单的阅读清单。`,ja:`シンプルな読書トラッカーの設計を手伝って。`}),S(`write`,{path:`/data/reading-tracker/src/types.ts`,content:y[`/data/reading-tracker/src/types.ts`]},{summary:`/data/reading-tracker/src/types.ts`}),S(`exec`,{command:`pnpm test`,description:r({en:`Run the tests`,zh:`运行测试`,ja:`テストを実行`})},{stdout:` ✓ src/import.test.ts (4 tests)

 Test Files  1 passed (1)
      Tests  4 passed (4)
`,exit_code:0}),x(r({en:`Three fields are enough to start:\n\n${O}\n\nI added a sample list in [reading-list.csv](/data/reading-list.csv), and the tests pass. Next I’d build the list view.`,zh:`先用三个字段就够了：\n\n${O}\n\n示例清单放在[reading-list.csv](/data/reading-list.csv)，测试已通过。下一步建议做列表页面。`,ja:`まずは 3 つのフィールドで十分です。\n\n${O}\n\nサンプルは [reading-list.csv](/data/reading-list.csv) に入れ、テストも通りました。次は一覧画面を作りましょう。`}))]],"session-journal":[[r({en:`Give me an idea for a small creative project.`,zh:`给我一个小型创意项目的点子。`,ja:`小さなクリエイティブプロジェクトのアイデアがほしい。`}),x(r({en:`Try a **seven-day observation journal**. Each day, take one ordinary detail, like a shadow, a line of conversation, or a train window, and write three sentences about it.

> Today’s prompt: what did you almost walk past without noticing?

Keep the entries here. At the end of the week we’ll shape them into a short story.`,zh:`试试**七天观察日记**。每天选一个平常的细节，比如一道影子、一句对话、一扇车窗，写三句话。

> 今天的题目：有什么是你差点没注意到就走过去的？

把日记写在这里，周末我们一起把它整理成一个小故事。`,ja:`**7 日間の観察日記**はどうでしょう。毎日ひとつ、影や会話のひとこと、電車の窓など、何気ないものを選んで 3 文で書きます。

> 今日のお題：気づかずに通り過ぎそうになったものは？

ここに書きためて、週末に短い物語へまとめましょう。`}))]],"session-brief":[[r({en:`Every weekday at 9, send me a short brief.`,zh:`每个工作日早上9点，给我发一份简短的简报。`,ja:`平日の朝 9 時に、短いブリーフィングを送って。`}),S(`create_schedule`,{name:r({en:`Morning brief`,zh:`早间简报`,ja:`朝のブリーフィング`}),pattern:`0 9 * * 1-5`},{id:`schedule-brief`,enabled:!0}),x(r({en:`Done. Here’s today’s:

- **Focus:** finish the reading tracker prototype before lunch.
- **Waiting on you:** approve the outline in [research-notes.md](/data/research-notes.md).
- **Later:** one free hour at 16:00, good for reading.

The next one arrives tomorrow at 9:00.`,zh:`设置好了。这是今天的：

- **重点：**午饭前完成阅读清单原型。
- **等你处理：**确认[research-notes.md](/data/research-notes.md)里的提纲。
- **晚些时候：**16:00有一小时空闲，适合阅读。

下一份明天9:00送达。`,ja:`設定しました。今日の分はこちらです。

- **集中：**昼までに読書トラッカーの試作を仕上げる。
- **確認待ち：**[research-notes.md](/data/research-notes.md) のアウトライン。
- **あとで：**16:00 に 1 時間の空き。読書にどうぞ。

次は明日の 9:00 に届きます。`}))]],"session-import":[[r({en:`The import keeps creating rows with no title. Can you fix it?`,zh:`导入时总会多出没有标题的行，能修一下吗？`,ja:`インポートするとタイトルのない行ができてしまう。直せる？`}),S(`read`,{path:`/data/reading-tracker/src/import.ts`},{content:y[`/data/reading-tracker/src/import.ts`]}),S(`edit`,{path:`/data/reading-tracker/src/import.ts`},{summary:`/data/reading-tracker/src/import.ts`},{diff:be}),S(`exec`,{command:`pnpm test`,description:r({en:`Run the tests`,zh:`运行测试`,ja:`テストを実行`})},{stdout:` ✓ src/import.test.ts (6 tests)

 Test Files  1 passed (1)
      Tests  6 passed (6)
`,exit_code:0}),x(r({en:"Fixed. Blank lines at the end of the file were parsed as rows. The import now skips any row without a title, and a missing status becomes `to-read`. I added two tests, and all six pass.",zh:"修好了。文件末尾的空行之前会被当成数据。现在没有标题的行会被跳过，缺少状态时默认为`to-read`。新增了两个测试，六个全部通过。",ja:"直しました。ファイル末尾の空行が行として読み込まれていました。タイトルのない行は読み飛ばし、状態がなければ `to-read` になります。テストを 2 件追加し、6 件すべて通っています。"}))]],"session-hosting":[[r({en:`Roughly what would it cost to host this myself for a year?`,zh:`如果自己托管，一年大概要花多少钱？`,ja:`自分でホスティングすると、1 年でだいたいいくらかかる？`}),x(`${r({en:`It depends mostly on server size. These are example prices, so swap in your provider’s:`,zh:`主要取决于服务器规格。下面用的是示例价格，可以换成你的服务商报价：`,ja:`おもにサーバーの規模で決まります。例としての価格なので、契約先の料金に置き換えてください。`})}\n\n${ye}`)]],"session-notes":[r({en:k,zh:Se,ja:k})],"session-digest":[[r({en:`Can you prepare a weekly research digest?`,zh:`能整理一份每周研究摘要吗？`,ja:`週間リサーチダイジェストをまとめてくれる？`}),S(`read`,{path:`/data/research-notes.md`},{content:y[`/data/research-notes.md`]}),x(r({en:`**Worth keeping**
- Useful assistants connect memory with action.
- Small, inspectable workflows are easier to trust.
- A shared workspace keeps research next to the work.

**Next week**
- Pick one idea and build a tiny prototype.
- Write down what you learn.`,zh:`**值得记下**
- 有用的助手能把记忆和行动连起来。
- 小而可检查的工作流更让人放心。
- 共用工作区让研究紧挨着实际工作。

**下周**
- 选一个想法，做个小原型。
- 写下学到的东西。`,ja:`**残しておきたい気づき**
- 役立つアシスタントは、メモリと行動をつなげている。
- 小さくて中身の見えるワークフローは信頼しやすい。
- 共有ワークスペースがあると、リサーチが仕事のすぐそばにある。

**来週**
- アイデアをひとつ選び、小さな試作を作る。
- 学んだことを書き留める。`}))]]},A=new Map;function j(e){let t=A.get(e);if(t)return t;let n=g.find(({id:t})=>t===e)?.updated_at??s(0),r=(Ce[e]??[]).flatMap(([t,...r],i)=>{let a={turn_id:`${e}-t${i}`,timestamp:n};return[{...a,id:`${e}-u${i}`,turn_position:i*2+1,role:`user`,text:t,platform:`local`,sender_user_id:u.id,sender_display_name:u.display_name},{...a,id:`${e}-a${i}`,turn_position:i*2+2,role:`assistant`,messages:r.map((t,n)=>({...t,id:n+1,...t.tool_call_id?{tool_call_id:`${e}-${i}-${n}`}:{}}))}]});return A.set(e,r),r}var M=1048576,N=864e5,P=e=>new Date(Date.parse(c)-e*N).toISOString(),F={cpu_millicores:2e3,memory_bytes:2048*M,storage_bytes:10240*M},I={hard_limit_supported:!0,soft_limit_supported:!0},L=Array.from({length:30},(e,t)=>{let n=new Date(Date.parse(c)-(29-t)*N),r=[.35,1,1.25,.9,1.15,1.05,.4][n.getUTCDay()]*(1+t%5*.06);return{day:n.toISOString().slice(0,10),input_tokens:Math.round(16e3*r),output_tokens:Math.round(4200*r),cache_read_tokens:Math.round(9e3*r),reasoning_tokens:Math.round(900*r)}}),R=e=>L.reduce((t,n)=>t+n[e],0),z={model_id:m.id,model_name:m.name,model_slug:m.model_id,provider_name:`DeepSeek`},we=r({en:[`Mornings are for deep work.`,`The reading tracker is this week’s main project.`,`Prefers short paragraphs and clear trade-offs.`,`Likes a walk after lunch.`,`Keeps Friday afternoons open for review.`],zh:[`上午留给深度工作。`,`阅读清单是这周的主要项目。`,`喜欢简短的段落和清楚的取舍。`,`午饭后喜欢散步。`,`周五下午留给回顾。`],ja:[`午前中はディープワークにあてる。`,`今週のメインは読書トラッカー。`,`短い段落と、わかりやすい比較を好む。`,`昼食後に散歩をする。`,`金曜の午後はふりかえりのために空けておく。`]}).map((e,t)=>({id:`memory-${t}`,memory:e,score:.95,created_at:P(t+1),updated_at:P(t+1),metadata:{}})),Te=[{id:`schedule-brief`,pattern:`0 9 * * 1-5`,current_calls:14,name:r({en:`Morning brief`,zh:`早间简报`,ja:`朝のブリーフィング`}),command:r({en:`Summarize my priorities and recent notes.`,zh:`总结我的重点事项和最近的笔记。`,ja:`今日の優先事項と最近のノートをまとめて。`})},{id:`schedule-review`,pattern:`0 16 * * 5`,current_calls:3,name:r({en:`Friday review`,zh:`周五回顾`,ja:`金曜のふりかえり`}),command:r({en:`Review the week with me and plan the next one.`,zh:`和我一起回顾这周，并安排下周。`,ja:`一週間をふりかえり、来週の予定を立てて。`})}].map(e=>({...e,description:``,enabled:!0,runtime_type:`native`,run_target:`new_session`,model_id:m.id,max_calls:0,created_at:P(21),updated_at:P(1)})),Ee={"/container":{container_id:`demo-workspace`,image:`memoh/workspace:latest`,status:`running`,task_running:!0,container_path:`/data`,runtime_backend:`docker`,workspace_backend:`container`,created_at:P(21),updated_at:c},"/container/metrics":{backend:`docker`,supported:!0,sampled_at:c,status:{exists:!0,task_running:!0},metrics:{cpu:{usage_percent:12.4,usage_nanocores:124e6},memory:{usage_bytes:384*M,limit_bytes:F.memory_bytes,usage_percent:18.75},storage:{used_bytes:1280*M,path:`/data`}},resource_limits:{desired:F,applied:F,status:`applied`,backend:`docker`,runtime_backend:`docker`,workspace_backend:`container`,capabilities:{cpu:I,memory:I,storage:I},observed:{cpu_usage_percent:12.4,memory_usage_bytes:384*M,memory_limit_bytes:F.memory_bytes,storage_used_bytes:1280*M}}},"/container/terminal":{available:!0,shell:`/bin/bash`},"/container/display":{available:!0,enabled:!0,running:!0,desktop_available:!0,browser_available:!0,encoder_available:!0,toolkit_available:!0,transport:`webrtc`},"/container/snapshots":{items:[]},"/checks":{items:[]},"/channels":{items:[]},"/apps":{items:[],workspace_state:`running`},"/connectors":{items:[]},"/mcp":{items:[]},"/user-access":{items:[]},"/hooks/events":{items:[]},"/schedule":{items:Te},"/memory":{results:we,relations:[]},"/token-usage":{chat:L,discuss:[],schedule:[],acp_agent:[],memory:[],by_model:[{...z,input_tokens:R(`input_tokens`),output_tokens:R(`output_tokens`),cache_read_tokens:R(`cache_read_tokens`),reasoning_tokens:R(`reasoning_tokens`)}]},"/token-usage/records":{items:L.slice(-12).reverse().map(({day:e,...t},n)=>({...z,...t,id:`usage-${n}`,created_at:`${e}T08:00:00Z`,session_type:`chat`,session_id:`session-week`})),total:12}},B=class extends Error{},V=[],De=()=>{};function Oe(e){De=e}var ke=globalThis.fetch?.bind(globalThis),H=e=>{if(e===void 0)throw new B;return e},U=e=>({items:e}),W=new TextEncoder,G=e=>`/${(e||`/data`).split(`/`).filter(Boolean).join(`/`)}`,K=e=>e===`/`||b.has(e)||Object.keys(y).some(t=>t.startsWith(`${e}/`)),Ae=e=>`${e.length}-${[...e].reduce((e,t)=>e*31+t.codePointAt(0)|0,7)}`,je=e=>{let t=K(e);return{name:e.slice(e.lastIndexOf(`/`)+1),path:e,isDir:t,mode:t?`0755`:`0644`,modTime:c,size:t?0:W.encode(y[e]??``).length}};function Me(e){if(!K(e))throw new B;let t=e===`/`?`/`:`${e}/`,n=new Set;for(let e of[...Object.keys(y),...b])e.startsWith(t)&&n.add(t+e.slice(t.length).split(`/`)[0]);return{path:e,entries:[...n].map(je)}}function Ne(e){let t=H(y[e]);return{path:e,content:t,size:W.encode(t).length,revision:Ae(t)}}function Pe(e){for(let t of Object.keys(y))(t===e||t.startsWith(`${e}/`))&&delete y[t];for(let t of[...b])(t===e||t.startsWith(`${e}/`))&&b.delete(t)}function Fe(e,t){K(e)||H(y[e]);let n=n=>t+n.slice(e.length);for(let t of Object.keys(y))(t===e||t.startsWith(`${e}/`))&&(y[n(t)]=y[t],delete y[t]);for(let t of[...b])(t===e||t.startsWith(`${e}/`))&&(b.delete(t),b.add(n(t)))}var q=e=>H(g.find(t=>t.id===e)),J=new Map([[`session-brief`,{kind:`completed`,at:c}]]),Ie=e=>{let t=J.get(e.id);return t?{...e,unread:!0,attention_kind:t.kind,attention_at:t.at}:e},Le=()=>[...J].map(([e,{kind:t,at:n}])=>({bot_id:q(e).bot_id,session_id:e,kind:t,attention_at:n,unread:!0}));function Re(e){return new Response(new ReadableStream({start(t){t.enqueue(W.encode(`: connected

`)),e.addEventListener(`abort`,()=>{try{t.close()}catch{}},{once:!0})}}),{headers:{"content-type":`text/event-stream`}})}var ze=[];function Y(e,t,n){let r=[...t.matchAll(/:(\w+)/g)].map(([,e])=>e),i=RegExp(`^${t.replace(/:\w+/g,`([^/]+)`)}$`);ze.push({method:e,pattern:i,handle:e=>{let t=r.indexOf(`bot`);if(t>=0&&!p.has(e.params[t]))throw new B;return n(e)}})}var X=(e,t)=>Y(`GET`,e,t);X(`/v1/users/me`,()=>u),X(`/users/me`,()=>u),X(`/users/me/unread`,()=>U(Le())),X(`/users/me/attention/events`,({signal:e})=>Re(e)),Y(`PUT`,`/users/me/read-state`,async({json:e})=>{let t=(await e()).items;for(let{session_id:e,unread:n}of t??[])n||J.delete(e);return U((t??[]).map(e=>({...e,unread:!1})))}),X(`/users/me/runtimes`,()=>ce),X(`/users/me/computer-access`,()=>({grants:ce.flatMap(({id:e})=>f.map(t=>({bot_id:t.id,runtime_id:e,target_id:e})))})),X(`/ping`,()=>({version:`1.5.0`,container_backend:`docker`,snapshot_supported:!1,connectors:!0})),X(`/models`,()=>ne),X(`/providers`,()=>te);for(let e of[`/provider-templates`,`/search-providers`,`/search-providers/meta`,`/fetch-providers`,`/fetch-providers/meta`,`/speech-providers`,`/transcription-providers`,`/video-providers`,`/memory-providers`,`/channels`])X(e,()=>[]);X(`/supermarket/categories`,()=>({data:[]})),X(`/supermarket/registries`,()=>({registries:[]})),X(`/bots`,()=>U(f)),X(`/bots/:bot`,({params:[e]})=>f.find(t=>t.id===e)),X(`/bots/:bot/settings`,()=>re),X(`/bots/:bot/starter-prompts`,()=>({hash:`demo-${n}`,items:_,unchanged:!1})),Y(`POST`,`/bots/:bot/starter-prompts/refresh`,()=>({hash:`demo-${n}`,items:_,unchanged:!1})),X(`/bots/:bot/workdirs`,({params:[e]})=>({workdirs:le(e)})),X(`/bots/:bot/workdirs/:workdir/git-branch`,()=>({branch:`main`,branches:[`main`],busy:!1})),X(`/bots/:bot/workspace-targets`,()=>({targets:se})),X(`/bots/:bot/agents`,({params:[e]})=>U(ue.map(t=>({...t,bot_id:e})))),X(`/bots/:bot/agents/:agent/models`,({params:[,e]})=>H(me[e])),X(`/bots/:bot/agents/:agent/runtime-controls`,()=>({capabilities:{compact:!1,goal:!1,permission_modes:!1,plan_mode:!1},commands:[],modes:{supported:!1,available_modes:[]},plan_mode:{supported:!1,available_modes:[]}})),X(`/bots/:bot/skills/catalog`,()=>({skills:v})),X(`/bots/:bot/container/skills`,()=>({skills:v})),X(`/bots/:bot/sessions`,({params:[e],query:t})=>{let n=t.get(`parent_session_id`)??``,r=t.get(`types`)?.split(`,`),i=t.get(`workdir_id`),a=g.filter(t=>t.bot_id===e&&(t.parent_session_id??``)===n&&(!r||r.includes(t.type))&&(!i||t.workdir_id===(i===`none`?``:i)));return{items:t.get(`cursor`)?[]:a.map(Ie),main_session_id:de[e],next_cursor:``}}),X(`/bots/:bot/sessions/events`,({signal:e})=>Re(e)),X(`/bots/:bot/sessions/model-preference-seed`,()=>({model_id:m.id,reasoning_effort:`high`})),X(`/bots/:bot/sessions/:session`,({params:[,e]})=>q(e)),Y(`PATCH`,`/bots/:bot/sessions/:session`,async({params:[,e],json:t})=>Object.assign(q(e),await t())),Y(`DELETE`,`/bots/:bot/sessions/:session`,({params:[,e]})=>{g.splice(g.indexOf(q(e)),1),J.delete(e)}),X(`/bots/:bot/sessions/:session/queue`,()=>({follow_up:[],steer:[]})),X(`/bots/:bot/sessions/:session/status`,({params:[,e]})=>({message_count:j(e).length,skills:[],context_usage:{used_tokens:18400,context_window:m.config.context_window}})),X(`/bots/:bot/messages`,({query:e})=>U(e.has(`before`)||e.has(`before_message_id`)||e.has(`cursor`)?[]:j(e.get(`session_id`)??``))),X(`/bots/:bot/container/fs/list`,({query:e})=>Me(G(e.get(`path`)))),X(`/bots/:bot/container/fs`,({query:e})=>{let t=G(e.get(`path`));return K(t)||H(y[t]),je(t)}),X(`/bots/:bot/container/fs/read`,({query:e})=>Ne(G(e.get(`path`)))),X(`/bots/:bot/container/fs/download`,({query:e})=>new Response(Ne(G(e.get(`path`))).content)),Y(`POST`,`/bots/:bot/container/fs/write`,async({json:e})=>{let{path:t,content:n=``}=await e(),r=G(t);return y[r]=String(n),{ok:!0,path:r,revision:Ae(y[r]),size:W.encode(y[r]).length}}),Y(`POST`,`/bots/:bot/container/fs/mkdir`,async({json:e})=>(b.add(G((await e()).path)),{ok:!0})),Y(`POST`,`/bots/:bot/container/fs/delete`,async({json:e})=>(Pe(G((await e()).path)),{ok:!0})),Y(`POST`,`/bots/:bot/container/fs/rename`,async({json:e})=>{let{oldPath:t,newPath:n}=await e();return Fe(G(t),G(n)),{ok:!0}}),Y(`POST`,`/bots/:bot/container/display/webrtc/offer`,()=>({type:`answer`,sdp:`demo`,session_id:`demo-display`})),Y(`DELETE`,`/bots/:bot/container/display/sessions/:display`,()=>void 0);for(let[e,t]of Object.entries(Ee))X(`/bots/:bot${e}`,()=>t);var Z=`/api`,Q=(e,t,n)=>Response.json({code:t,message:n,error:n},{status:e});async function Be(e,t,n){let r=ze.find(({method:n,pattern:r})=>n===e.method&&r.test(t));if(!r)return e.method===`GET`?Q(501,`demo_unsupported`,`The demo does not implement GET ${t}`):(De(),Q(403,`demo_unsupported`,`The demo does not run ${e.method} ${t}`));try{let i=r.pattern.exec(t).slice(1).map(decodeURIComponent),a=await r.handle({params:i,query:n,signal:e.signal,json:async()=>await e.json()});return a instanceof Response?a:a===void 0?new Response(null,{status:204}):Response.json(structuredClone(a))}catch(e){if(e instanceof B)return Q(404,`not_found`,`Not found: ${t}`);throw e}}async function Ve(e,t){let n=globalThis.location?.href??`http://demo.invalid/`,r=new Request(e instanceof Request?e:new URL(e,n),t),i=new URL(r.url);if(r.signal.throwIfAborted(),i.protocol===`blob:`||i.protocol===`data:`)return ke(r);if(i.origin!==new URL(n).origin)throw TypeError(`The demo blocked a request to ${i.origin}`);if(i.pathname!==Z&&!i.pathname.startsWith(`${Z}/`))return ke(r);let a=i.pathname.slice(4)||`/`,o=await Be(r,a,i.searchParams);return V.push({method:r.method,path:a,status:o.status}),o}var $=()=>{};function He(e){$=e}var Ue=r({en:`This is an interactive preview, so messages aren’t sent.`,zh:`这是交互预览，不会真正发送消息。`,ja:`これはインタラクティブなプレビューです。メッセージは送信されません。`}),We=r({en:`Not available in this preview.`,zh:`预览中暂不支持此操作。`,ja:`このプレビューでは利用できません。`});function Ge(){Oe(()=>$(We)),globalThis.__memohDemo={blockSend(e){return e.trim()&&$(Ue),!0},blockSettings(){return $(We),!0},requests:V}}export{b as a,c,p as i,n as l,He as n,y as o,Ve as r,fe as s,Ge as t,r as u};