const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  // 🟢 [修改] 接收 userInfo
  const { content, gameInfo, userInfo } = event

  if (!content) return { success: false, msg: "内容为空" }

  try {
    await db.collection('feedback').add({
      data: {
        openid: openid,
        content: content,
        // 🟢 [新增] 存储玩家头像和昵称
        player: userInfo || { name: '匿名', avatar: '' },
        gameInfo: gameInfo,
        createTime: db.serverDate()
      }
    })
    return { success: true, msg: "反馈成功" }
  } catch (e) {
    return { success: false, err: e }
  }
}
