# 主笔：DeepSeek Harness

第二步。只让 DeepSeek Harness 当主笔时才用，先做完[统一规则层](1-统一规则层.md)。要先装 `dsh-engramory` 插件：插件页里搜这个名字，或者运行 `dsh plugin --profile <名字> add dsh-engramory`。搭好以后，用到的其他 Agent 各发一段：[Claude Code](3-非主笔-Claude-Code.md)、[Codex](3-非主笔-Codex.md)、[Antigravity](3-非主笔-Antigravity.md)。

```text
把本项目设为跨 Agent 共享记忆，你（DeepSeek Harness）是唯一主笔：
1. 建记忆库：用 `dsh-engramory` 插件的项目库 `.engramory-memory/`，没有就新建（我授权你建）；要有索引 `MEMORY.md` 和归档 `archive/`。Git 仓把它加入 `.gitignore`。
2. 原生记忆：只用这个项目库；有别的记忆插件或 MCP 记忆服务，就列出来让我停用。
3. 建收件箱：在记忆库里给非主笔各建一个：`inbox_claude.md`、`inbox_codex.md`、`inbox_antigravity.md`，带 frontmatter（`type: project`），注明只追加、不改删；链进 `MEMORY.md`，并在它顶部写一行：每次新会话先检查收件箱。
4. 写规则：在 `AGENTS.md` 末尾追加下面几条（不用 `@` 引用）；还有 `CLAUDE.md` 或 `GEMINI.md` 就先提醒我，别自己删。
   - 记忆库是 `.engramory-memory/`，索引是里面的 `MEMORY.md`：实质任务前先读索引，按需打开笔记；在 worktree 里也用主工作区的这一份（`git worktree list` 第一行）。
   - 只有主笔 DeepSeek Harness 能改删正式记忆和索引；阶段收尾、有值得留存的决定或踩坑时主动更新。一个事实一个文件，索引控制在 150 行、20KB 内。
   - 非主笔只能在自己的 `inbox_<名>.md` 末尾追加（日期、原话、理由），并当场告诉我；主笔每次开工先审新条目，拿不准问我，合并后移到 `archive/inbox_history.md`。
   - 子 Agent 不读写记忆：主 Agent 把相关结论写进任务，子 Agent 把发现写在回复里。
   - 记忆仅供参考，动手前核实路径、版本、数字；不写密码、API Key、Token；不运行 `git clean -x`（会删掉记忆库）。
5. 汇报改动，核对 `AGENTS.md` ≤ 24,000 字节；提醒我新开对话，在侧栏「记忆」页确认。
```
