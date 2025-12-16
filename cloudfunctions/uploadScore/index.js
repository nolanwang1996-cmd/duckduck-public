const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { score } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  try {
    const res = await db.collection('leaderboard').where({
      _openid: openid
    }).get()

    if (res.data.length > 0) {
      // 🔴 [关键] 只有新分比旧分高才更新
      let oldScore = res.data[0].score;
      if (score > oldScore) {
        await db.collection('leaderboard').doc(res.data[0]._id).update({
          data: { score: score, updateTime: db.serverDate() }
        })
        return { success: true, msg: "Updated" }
      } else {
        return { success: true, msg: "Kept Higher Score" }
      }
    } else {
      const randomName = "塘主" + Math.floor(Math.random()*1000)
      await db.collection('leaderboard').add({
        data: {
          _openid: openid,
          name: randomName,
          score: score,
          updateTime: db.serverDate()
        }
      })
      return { success: true, msg: "Created" }
    }
  } catch (e) {
    return { success: false, error: e }
  }
}
