const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    // 1. 删除排行榜记录
    await db.collection('leaderboard').where({
      _openid: openid
    }).remove()
    
    return { success: true }
  } catch (e) {
    return { success: false, err: e }
  }
}
