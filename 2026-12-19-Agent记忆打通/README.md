# 打通Agent记忆

> **发布**：2026-12-19
> **最后核对**：2026-12-19（视频制作时）
> **视频**：[抖音](https://www.douyin.com/video/7720955040281759026)
> <sub>内部编号 052</sub>

---

## 这期讲了什么

手里不止一个 Agent（Claude Code、Codex、Antigravity、DeepSeek Harness），怎么让它们共用一套记忆？做法是三句话：一份公共规则，放在项目根目录的 `AGENTS.md`；一个纯文本记忆库，放在项目里的 `memory/` 文件夹；一套单写多读的协议，只有一个主笔能改记忆，别的 Agent 只能往自己的收件箱里追加，由主笔审完再合并。下面九段提示词就是用来搭这一套的，按顺序发给对应的 Agent 就行。

---

## 可以直接用的东西

1. **统一规则。** 把[统一规则层](提示词/1-统一规则层.md)发给任意一个 Agent。
2. **定主笔。** 只挑一个 Agent，把它「当主笔」的那段发给它。
3. **其他 Agent 接入。** 剩下的每个 Agent，各发一段「不当主笔」。

| Agent | 当主笔（只选一个） | 不当主笔 |
|---|---|---|
| Claude Code | [提示词](提示词/2-主笔-Claude-Code.md) | [提示词](提示词/3-非主笔-Claude-Code.md) |
| Codex | [提示词](提示词/2-主笔-Codex.md) | [提示词](提示词/3-非主笔-Codex.md) |
| Antigravity | [提示词](提示词/2-主笔-Antigravity.md) | [提示词](提示词/3-非主笔-Antigravity.md) |
| DeepSeek Harness | [提示词](提示词/2-主笔-DeepSeek-Harness.md) | [提示词](提示词/3-非主笔-DeepSeek-Harness.md) |

每做完一步都新开一个会话，规则和设置要到新会话里才会读到。

**开始前先看这四条：**

- **先用 Git 提交一次，或者备份旧的规则文件。** 第一段提示词会在你确认之后，把 `CLAUDE.md`、`GEMINI.md` 里的内容合并进 `AGENTS.md`，再删掉它们。
- **Claude Code 升级到 2.1.277 或更高**（官方）。从这一版起它才会直接读 `AGENTS.md`。版本低又删了 `CLAUDE.md`，它就什么规则都读不到了。
- **在 Codex 里信任这个项目**（实测）。没信任之前，写在项目里的 `memories = false` 不生效；明确标成不信任的项目，连 `AGENTS.md` 都会跳过。
- **改设置时，它们可能会先请你批准**（实测）。Claude Code 写 `.claude/`、Codex 写 `.codex/` 里的文件都会遇到。内容应该就是提示词里写的那一两项，核对了再同意。

---

## 要点

### 一、四家的记忆，哪里一样，哪里不一样

- **规则层**：四家都认项目根目录的 `AGENTS.md`，所以能共用一份。
- **长期记忆层**：四家各做各的，互不相通。Claude Code 边聊边记，存成纯文本；Codex 另派一组 Agent 在后台整理；Antigravity 只会被动记到规则和 Skill 里；DeepSeek Harness 让你自己挑记忆插件。

### 二、导入不等于共享

OpenAI 官方的记忆导入功能，可以把 Claude Code 的记忆导进 Codex，但只是复制一份，之后两边各记各的。它适合从 Claude Code 换到 Codex 的人；两个一起用，还是不互通。更好的办法是让几家直接面向同一份规则、同一个记忆文件夹。

### 三、打通规则层，四步

1. **删掉别的规则文件。** 只要有 `CLAUDE.md` 或 `CLAUDE.local.md` 在，Claude Code 默认就不读 `AGENTS.md`（官方）。`GEMINI.md` 会和 `AGENTS.md` 一起进 Antigravity 的提示词（官方），同样的规则就读了两遍。
2. **压到 24,000 字节以内。** 这是 Antigravity 单个规则文件的上限，约八千个汉字，超出的部分会被截掉（官方）。
3. **不用 `@` 引用别的文件。** Claude Code 会展开，Codex 和 DeepSeek Harness 只当普通文字。写成大白话，四家都看得懂：「涉及某事时，先去读某路径的文件」。
4. **规则放在项目里，不放全局。** 四家的全局规则路径各不相同。Antigravity 从当前文件夹往上找到仓库根目录，不读下层子文件夹（官方）。

### 四、打通长期记忆层，四个原则

1. **单写多读。** 每家模型对怎么分类、摘要写多细、什么时候覆盖旧内容，理解都不一样。四家都能写，很快就会出现旧结论没删、新结论又另起一篇、索引指错地方。所以只留一个主笔。
2. **子 Agent 不读写记忆。** 它一般是全新的空白对话，看不到前面聊过什么。由主 Agent 挑两三条相关结论写进任务；子 Agent 有了新发现就写在回复里，要不要记由主 Agent 决定。
3. **非主笔只能追加，不能改删。** 每家一个收件箱文件，想记的事先写在那里。主笔开工时统一审，审完再合并进正式记忆。
4. **关掉用不到的原生记忆。** 同时读到两份不一样的记忆，既容易出错，又浪费 Token。

### 五、主笔选谁

我首选 Claude Code。四家里只有它的原生记忆（Auto Memory）同时满足四个前提：默认开启，会话中实时写入，支持把记忆搬到指定的文件夹，存下来的就是不绑数据库的纯 Markdown。

用别的 Agent 当主笔也可以，上面的表里都有对应的提示词。用 DeepSeek Harness 当主笔，建议装我开源的 [dsh-engramory](https://github.com/tinqiao-oss/engramory) 插件。

---

## 用之前值得知道的几件事

除了标「官方」的，都是 2026-12-19 在 Windows 上实测的。

- **多个 worktree 共用一份记忆。** `memory/` 在 `.gitignore` 里，新开的 worktree 里不会有，所以规则里写了去主工作区读那一份；让 Codex 在 worktree 里试过，能找到。`AGENTS.md` 要提交进 Git，worktree 里才有。
- **在 worktree 里往收件箱写，要多一步授权。** 收件箱在主工作区，不在 Codex 默认能写的范围里。可以每次批准，也可以在 `~/.codex/config.toml` 里加上这两行，路径换成你自己的：

  ```toml
  [sandbox_workspace_write]
  writable_roots = ["D:/我的项目/memory"]
  ```

- **Antigravity 的两个设置会挡住记忆库**（官方）。开着严格模式（Strict mode）时，它不读 `.gitignore` 里的文件，`memory/` 也就读不到。另外，它默认不能访问项目文件夹以外的文件，在 worktree 里用，要打开 Agent non-workspace file access。
- **别运行 `git clean -x`**（官方）。它会把不归 Git 管的 `memory/` 一起删掉。规则里已经禁止 Agent 这么做，你自己也要留意。记忆重要的话，另外备份一份。
- **DeepSeek Harness 的插件是按配置档（profile）装的。** 装和卸都要指定配置档，所以停用记忆插件，会影响用同一个配置档的所有项目。
- **以前用 Engramory 安装脚本给项目装过记忆的**（`engramory_init.py dsh --project-root`），把 `AGENTS.md` 里 `BEGIN ENGRAMORY DSH` 到 `END ENGRAMORY DSH` 那一段删掉。那一段让每个 Agent 都主动写记忆，和单写多读冲突。

**哪些整段跑过：** 统一规则层，Claude Code 和 Codex 的主笔、非主笔，Antigravity 的非主笔（只读方式跑的，没试写收件箱）。Antigravity 的主笔、DeepSeek Harness 的两段，是照官方文档和插件说明写的，还没有整段跑过。碰到问题欢迎提 Issue。

---

## 提醒

本期内容基于 2026-12-19 时的产品版本（Claude Code 2.1.299、Codex 0.169.1）。界面、设置名和上限都可能已经变化，以你当前看到的页面为准。

提示词和视频画面里的是同一份。视频发出以后再有改动，以这里的为准，改了什么记在 [CHANGELOG.md](../CHANGELOG.md)。
