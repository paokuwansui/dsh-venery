---
name: venery-core-web
description: Web 资产与接口探测：存活、标题、响应头、TLS、JS 与目录
whenToUse: 已发现域名、URL 或服务，需要确认 Web 入口和接口面时
roles: recon,vuln
priority: 85
keywords: http,https,web,header,redirect,html,js,url,指纹
---

# 核心 Web 探测

- 使用可用 provider 探测 HTTP/HTTPS（pd-httpx、httpx、curl）；
- 记录最终 URL、状态码、标题、Server、重定向链和 TLS 证书摘要；
- 对 SPA/JS 站点，先抓 HTML 与 JS 引用，再提取接口路径；
- 不把一次超时当成“不存在”，调整超时或换工具后说明；
- 证据写入 commandId，资产登记 URL/服务/技术栈。
