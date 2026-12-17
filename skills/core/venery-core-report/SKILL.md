---
name: venery-core-report
description: 只读汇总任务、资产、漏洞和证据，产出结构化中文报告
whenToUse: 需要最终报告或汇总交付时
roles: report
priority: 80
keywords: report,summary,交付,报告,汇总
---

# 核心报告

- 只读汇总现有 Task、资产、漏洞、命令和 QA 结论；
- 报告包含：范围、方法、发现、证据、影响、修复建议；
- 每个结论引用已有 commandId/资产/漏洞/trace；
- 不执行命令，不修改资产或漏洞，不伪造证据。
