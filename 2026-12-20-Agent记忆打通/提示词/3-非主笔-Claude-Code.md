# 非主笔：Claude Code

第三步。主笔是别家、Claude Code 也要在这个项目里干活时用；要等主笔那一段做完再发。

```text
先读根目录 `AGENTS.md` 里的共享记忆规则。你在本项目不是主笔：正式记忆和索引只读，只能在记忆库的 `inbox_claude.md` 末尾追加。请执行：
1. 关掉原生记忆：在 `.claude/settings.local.json` 里把 `autoMemoryEnabled` 设为 `false`，这个文件加入 `.gitignore`。
2. 还有 `CLAUDE.md` 或 `GEMINI.md`，或 `AGENTS.md` 超过 24,000 字节，就先提醒我，别自己删。
3. 确认能读到索引 `MEMORY.md` 和 `inbox_claude.md`；缺了让我找主笔建，别改正式记忆。
4. 汇报结果，提醒我新开会话，用 `/memory` 确认已关闭。
```
