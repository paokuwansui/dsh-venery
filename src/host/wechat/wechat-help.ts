export const WECHAT_HELP_VERSION = 3
export const WECHAT_HELP = [
  '狩猎微信指令',
  '/help：查看指令',
  '',
  '【项目】',
  '/query 或 /project：列出项目与授权范围',
  '/create 项目名 授权范围：创建项目并设为微信当前项目',
  '/project 序号 或 /project 项目名：切换微信当前项目',
  '/current：查看微信当前项目',
  '',
  '【对话】',
  '/chat 序号 内容：临时发给指定项目总指挥',
  '直接发送文本：发给微信当前项目的总指挥',
  '',
  '提示：项目名不区分大小写；项目名有空格时建议用序号。',
].join('\n')
