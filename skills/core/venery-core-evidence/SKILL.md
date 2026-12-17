---
name: venery-core-evidence
description: 证据链、资产登记与 Task 提交规范
whenToUse: 需要登记资产、关联关系或提交 Task 证据时
roles: recon,vuln,exploit,reverse,privesc,lateral
priority: 80
keywords: evidence,submit,asset,commandId,证据,资产,提交
---

# 证据与资产规范

- 每个命令保留 commandId；完整输出在 blob 中，提交关键片段与路径；
- 资产用 venery_asset_upsert 登记，关系用 venery_asset_link；
- 不登记猜测值；命令失败/输出为空时明确说明；
- 只提交当前 Task 的证据，不越权替其他角色执行；
- 完成时用 venery_task_submit；无法继续用 venery_task_block。
