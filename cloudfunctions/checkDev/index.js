const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

// 🟢 这里写死你的 OpenID
const DEV_OPENID = 'o4EdE17Nbpvh5M_1LbuBX1VZ9eds';

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  // 如果调用者是你，返回 true
  if (wxContext.OPENID === DEV_OPENID) {
      return { isDev: true }
  }
  return { isDev: false }
}
