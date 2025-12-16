const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    // ⚠️ 警告：这会清空整个集合！
    await db.collection('leaderboard').where({
      score: db.command.exists(true) // 匹配所有记录
    }).remove()
    return { success: true }
  } catch (e) {
    return { success: false, err: e }
  }
}
