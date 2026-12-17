---
name: venery-core-recon
description: 能力导向的信息收集：DNS、子域、端口、HTTP、证书，优先使用本机原生工具
whenToUse: 需要对目标做信息收集但没有特定外部技能时
roles: recon
priority: 90
keywords: dns,subdomain,port,nmap,amass,dnsx,httpx,子域,端口,指纹
---

# 核心信息收集

## 原则
- 先查全局环境清单，使用 available capability 的原生 provider。
- 不要写 Python 重新实现已经存在的 DNS/HTTP/端口扫描器。
- 每个结果绑定 commandId，并登记资产。

## 当前能力映射
- DNS：dig / host / nslookup / dnsx
- 子域：subfinder / amass / assetfinder / ksubdomain / dnsx
- 端口：naabu / nmap / masscan / rustscan
- HTTP：pd-httpx / httpx / curl
- TLS：openssl

工具路径先用 `command -v`/`test -x` 验证；没有就换同类工具，全部缺失就以 `capability_unavailable` block，不要用解释器重新实现标准扫描器。

## 输出
- 将发现登记为资产与关系；
- 对空结果说明尝试过的工具、参数和失败原因，不写成“无资产”。
