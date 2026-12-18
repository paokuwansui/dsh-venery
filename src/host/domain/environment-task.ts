/** The dedicated environment first-task template. */

export const ENVIRONMENT_TASK_TITLE = '环境初始化：探测本机、DSH、Docker 与技能工具'
export const ENVIRONMENT_TASK_GOAL = '在派发任何目标任务前探测当前执行环境：宿主/DSH、Docker/沙箱、已装工具、技能来源与能力缺口，生成全局环境清单并写入记忆。'
export const ENVIRONMENT_TASK_ACCEPTANCE = '调用 venery_environment_probe 和 venery_environment_declare，提交有效的全局环境清单（执行后端、沙箱、工具、技能、能力、安装策略、缺口）和 memoryId/commandId；不得扫描目标。'
export const ENVIRONMENT_TASK_PROMPT = `## 环境初始化首任务

你是本轮 Mission 的**环境专员**，第一个任务必须在任何目标侦察之前完成。

1. 调用 venery_environment_probe，获取并保存当前环境清单。
2. 检查执行后端（host / dsh-sandbox / docker）、Docker 可用性、沙箱状态、工具、技能、能力和安装策略。
3. 如果清单提示 Docker 后端但沙箱尚未就绪，按允许的策略准备任务沙箱；不要扫描目标。
4. 如果环境能力缺失且允许安装/生成，优先安装或生成所需工具；宿主系统级安装需遵守 allowHostInstall 和审批策略。
5. 再次 probe 刷新清单，然后调用 venery_environment_declare 写入全局声明和记忆。
6. 用 venery_task_submit 提交环境清单版本、memoryId 和探测 commandId。
7. 不登记漏洞、不执行目标扫描、不越出安装策略。`
