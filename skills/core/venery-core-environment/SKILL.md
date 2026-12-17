---
name: venery-core-environment
description: 环境初始化：探测宿主、DSH、Docker 沙箱、已装工具和技能，生成全局环境声明
whenToUse: Mission 第一次派发任务时，必须首先执行环境初始化
roles: recon
priority: 100
keywords: environment,docker,sandbox,工具,环境,安装,沙箱
---

# 环境初始化

## 目标
在派发任何目标侦察任务前，确定执行环境能做什么、不能做什么，并把结果写入全局环境清单和记忆。

## 步骤
1. 调用 `venery_environment_probe`，获取/刷新当前环境清单。
2. 查看清单中的：
   - 执行后端：host / dsh-sandbox / docker
   - 已装工具和缺失工具
   - 技能来源（内置、DSH、用户、dsh-purge）
   - 可用能力和缺口
   - 安装策略
3. 如果存在 Docker 但没有可用任务沙箱，按策略调用 `venery_environment_prepare` 创建沙箱。
4. 如果安装策略允许且目标能力缺失，使用原生工具或包管理器在允许的范围安装；宿主系统级安装需要人类确认。
5. 再次调用 `venery_environment_probe` 刷新清单，确认结果。
6. 调用 `venery_environment_declare` 写入全局声明/记忆。
7. 用 `venery_task_submit` 提交 manifest 版本和探测 commandId。

## 安装与生成策略
- `allowToolInstall=false`：只用已有工具；缺能力时以 `capability_unavailable` 阻塞，不静默用 Python 重写扫描器。
- 宿主：可下载静态二进制到任务工作目录；宿主系统级安装（apt/yum 等）默认不自动，需 `allowHostInstall` 明确开启。
- Docker 后端：所有任务命令在沙箱内执行，工具只安装进沙箱；宿主系统级安装禁止。
- 复杂、需要复用的 Python 工具必须用 `venery_tool_register` 登记、测试并写入全局清单；一次性小脚本不强制登记。
- 登记时写清来源、版本、路径、满足的能力和测试方式；其他 Agent 通过 `venery_environment_get` 复用。

## 禁止
- 不扫描目标、不登记漏洞。
- 不绕过 scope。
- 不默认在宿主安装系统包；Docker-only 只安装进沙箱。
- 不把缺失能力伪装成已具备能力。
