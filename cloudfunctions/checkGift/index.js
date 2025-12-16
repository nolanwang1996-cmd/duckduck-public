const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  
  try {
    // 1. 查找发给当前用户且未领取的礼物
    const res = await db.collection('gifts').where({
      to_openid: openid,
      claimed: false
    }).get()
    
    if (res.data.length === 0) {
      return { success: true, totalAmount: 0 }
    }
    
    let totalAmount = 0
    const tasks = []
    
    // 2. 汇总并标记为已领取
    for (let gift of res.data) {
        totalAmount += Number(gift.amount)
        const promise = db.collection('gifts').doc(gift._id).update({
            data: {
                claimed: true,
                claimTime: db.serverDate()
            }
        })
        tasks.push(promise)
    }
    
    await Promise.all(tasks)
    
    return { success: true, totalAmount: totalAmount }
    
  } catch (e) {
    return { success: false, err: e }
  }
}
