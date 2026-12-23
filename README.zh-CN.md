# CCF — Claude Context First

[English](./README.md) · [Tiếng Việt](./README.vi.md) · **简体中文**

一个 [Claude Code](https://code.claude.com) 插件，让你的 AI 编程助手守规矩：先做计划、规格常新、对照规格验收，整个 backlog 写完后只构建和测试一次，而不是每改一点就跑一遍。

## 为什么用它

原生 Claude Code 是个聪明但健忘的助手。会话一长，它就忘记你的项目规则，规划做到一半滑成改文件，也从不提醒你更新文档。CCF 加了三个很牢的习惯：

- **先规划，后写代码。** `/ccf:plan` 只能在 plan mode 下运行，规划阶段只读、可审查，不会误改文件。
- **规格常新。** Hook（随会话事件自动触发的小脚本）在代码变化时提醒你更新规格。本次学到的教训写进系统 memory，同样的错不再犯第二遍。
- **验收通过才算完。** `/ccf:check` 用两个独立审查者对照规格检查成品。没通过检查的任务，不算 done。

## 安装

在 Claude Code 里：

```
/plugin marketplace add naniiluja/ccf
/plugin install ccf@ccf
```

或一步到位：`npx @naniiluja/ccf`

然后在你的项目目录打开 Claude Code，运行 `/ccf:init`。

## 5 个命令

| 命令 | 大白话 |
|---|---|
| `/ccf:init` | 给项目接入 CCF。问你几个问题，然后写出项目规格（`CLAUDE.md`）。已有项目会先读真实代码，再按实际结构写规格。 |
| `/ccf:plan` | 把一个功能切成有序的小切片（数据库、服务、界面逐层），每个切片自带测试。一条消息就能写完的小改动会直接给出具体修改供你批准。需要 plan mode（Shift+Tab）。 |
| `/ccf:cook` | 在你的会话里依次写完所有未完成切片的代码，最后统一构建并跑一次全部测试。进度文件在压缩对话后依然保留，所有切片写完之前由 hook 拒绝任何构建或测试命令，替你做的决定会在评审前列出。不会自动提交。 |
| `/ccf:check` | 对照规格审查成品。任务标 done 之前唯一必须过的关。 |
| `/ccf:updatespec` | 把本次会话的经验写回规格和系统 memory。 |

常用流程：`/ccf:init` → `/ccf:plan` → `/ccf:cook` → `/ccf:check` → `/ccf:updatespec`。

## 引擎盖下面

不用看这节也能用 CCF。写给好奇的人。

- **Hook 是最确定的一层。** 命令和 agent 只是提示词，模型可以选择无视。Hook 是随会话事件运行的脚本，每次必触发：在 plan mode 之外挡住 `/ccf:plan`，代码变了就提醒更新规格，compact 之后自动载入未完成的任务。
- **Agent 是 7 个只读帮手**：读代码库切片、查官方最佳实践、起草规格、两个做审查，一个在你动手前尝试反驳每个阻断性发现，还有一个追查疑难故障的根本原因。它们都不写代码，所有代码都在主会话里写。
- **脚本是 10 个命令行工具**，只在你（或某个命令先征得你同意后）启动时才运行，因为它们会改文件或调用外部 API。其中 `plan-lint.mjs` 在运行前检查任务文件并打印编码顺序，`prune-archive.mjs` 清理已结束的旧 iteration 的任务文件（archive 和 git 历史仍保留记录），`memory-audit.mjs` 在系统 memory 增长到需要整理时提醒 `/ccf:updatespec`，`spec-budget.mjs` 测量每个 session 都要加载的 spec 字节数，`eval-changelog.mjs` 把每个版本的 eval 分数（或未运行的原因）写进 `CHANGELOG.md`。
- **文档查询内置。** 插件自带 Context7、Microsoft Learn 和只读的 GitHub（MCP 服务器；GitHub 需要 `GITHUB_PERSONAL_ACCESS_TOKEN`），设计建议引用真实文档，而不是模型的记忆。

完整内部文档：[plugins/ccf/README.md](./plugins/ccf/README.md)。Hook 需要 Node ≥ 18。

## 许可证

MIT

## 致谢

本项目首发于 [LINUX DO](https://linux.do/) 社区，感谢大家的支持与反馈。
