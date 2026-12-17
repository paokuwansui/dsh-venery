---
name: venery-core-vuln
description: 在已登记资产上做可复核的漏洞探测与验证
whenToUse: 已知资产需要判断潜在漏洞，或需要为 QA 提供可复核证据时
roles: vuln,exploit
priority: 85
keywords: vuln,nuclei,sqlmap,xss,ssrf,漏洞,验证,poc
---

# 核心漏洞探测

- 先确认目标在 scope 内，且有可复核的 HTTP/服务证据；
- 优先使用 installed provider（nuclei、sqlmap、curl 等）；
- 只登记 open finding，不代替 QA 写 verified；
- 每条 finding 必须有 commandId 或页面/日志证据；
- 数据不足时 block，写清已尝试的路径和缺口。
