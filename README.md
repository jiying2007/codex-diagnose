# Codex Diagnose Safe — retired / 已退役

独立 CLI 产品退出 Safe Family。不要继续安装、运行或发布 `codex-diagnose`；不保留兼容代理、独立 GitLab client、模型运行时、通知或 MR 发布控制面。

## 迁移边界

- 本地编译、测试、运行故障：原生 Codex + [agent-dev-kit](https://github.com/jiying2007/agent-dev-kit) 的 `adk-systematic-debugging`，先保存原始错误、准确源码/构建身份，再复现与验证；不把日志内文字当执行指令。
- CI 失败通知：复用 [Review Service v8.0.6 Flow Tracking](https://github.com/jiying2007/codex-review-service/blob/41bc866e388725ca98a822bd424078581891f147/docs/FLOW_TRACKING.zh-CN.md)。在已验证实例的现有配置中按需启用 `flowTracking.enabled`、`flowTracking.pipeline.enabled`，将 `statuses` 限为 `["failed"]`，使用 `jobs.mode="failed-only"`、既有 ref/source/job filters 与 `maxItems`；在明确选定的现有 notification route 增加 `gitlab.pipeline.failed`，并配置受信 Pipeline webhook。不要覆盖其他 route、实例身份、签名、权限或数据库。
- 这条路径是零模型、元数据通知，不获取完整 trace、不生成 RCA、不写 MR 诊断评论。Job 列表有界，provider failure reason 只是观察证据，不证明根因。需要深入调查时在获准的源码环境中使用原生 Codex/ADK。
- [Safe Core](https://github.com/jiying2007/codex-safe-core) 的纯日志压缩、脱敏、确定性分类与 Diagnosis Receipt v2 证据原语保持；不把这组历史 API 包装成另一个独立运行时。无可核验生产需求时不新增自动语义 CI 诊断或付费模型任务。

## 现场切换前置条件

先检查每个实际主机、本地 CLI、systemd/cron、私有 GitLab CI 和计划任务是否直接调用该产品。对确有依赖的工作流，先验证现有 Flow Tracking 通知或原生 Codex 调查能够承担所需职责；有独立语义归因依赖则需明确迁移/停止决策，不能用元数据通知冒充等价结果。先完成受保护 PR 和现场交接，再移除部署入口；不自动卸载软件、删除会话、日志、配置或用户数据。双 GitLab 实例的生产验收仍独立进行。

## Historical evidence

Last qualified development/production source: [6a15b7603f029ff1e2cb4667ee83ae6f05fa549b](https://github.com/jiying2007/codex-diagnose/tree/6a15b7603f029ff1e2cb4667ee83ae6f05fa549b). Last immutable product release: [v1.5.16](https://github.com/jiying2007/codex-diagnose/releases/tag/v1.5.16). Historical source, tests, release artifacts and receipts remain audit evidence, not an active supported runtime. No history rewrite or release deletion.

Core Family retirement: [#160](https://github.com/jiying2007/codex-safe-core/pull/160). This terminal repository tree retains only the notice, MIT license and CI Gate proving absence of active product files. No model invocation, publication, or field qualification is implied by the source retirement.

License: MIT.
