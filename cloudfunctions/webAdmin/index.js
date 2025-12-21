const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 🛡️ 管理员密码 - 从环境变量或配置文件读取
// 优先使用云开发环境变量 ADMIN_PWD，否则使用默认值（⚠️ 公开版本：请修改默认密码）
const ADMIN_PWD = process.env.ADMIN_PWD || 'YOUR_ADMIN_PASSWORD_HERE'; 

exports.main = async (event, context) => {
  // 1. 处理 API 请求 (POST)
  if (event.httpMethod === 'POST') {
    const body = JSON.parse(event.body);
    const { action, password, data } = body;

    // 鉴权
    if (password !== ADMIN_PWD) return { statusCode: 200, body: JSON.stringify({ code: -1, msg: '密码错误' }) };

    // 📋 获取反馈列表
    if (action === 'getList') {
      try {
        const res = await db.collection('feedback')
          .orderBy('createTime', 'desc')
          .limit(50)
          .get();
        return { statusCode: 200, body: JSON.stringify({ code: 0, data: res.data }) };
      } catch (e) { return { statusCode: 200, body: JSON.stringify({ code: -1, msg: e.message }) }; }
    }

    // 🎁 发送礼物
    if (action === 'sendGift') {
      try {
        await db.collection('gifts').add({
          data: {
            to_openid: data.openid,
            amount: Number(data.amount),
            claimed: false,
            createTime: db.serverDate(),
            reason: '反馈奖励'
          }
        });
        return { statusCode: 200, body: JSON.stringify({ code: 0, msg: '发送成功' }) };
      } catch (e) { return { statusCode: 200, body: JSON.stringify({ code: -1, msg: e.message }) }; }
    }
  }

  // 2. 返回 Web 页面 (GET)
  const html = `
<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>🦆 塘主控制台</title>
  <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
  <link href="https://unpkg.com/element-plus/dist/index.css" rel="stylesheet">
  <script src="https://unpkg.com/element-plus"></script>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; background: #f5f7fa; padding: 20px; }
    .container { max-width: 800px; margin: 0 auto; }
    .card { background: #fff; border-radius: 12px; padding: 20px; margin-bottom: 20px; box-shadow: 0 2px 12px 0 rgba(0,0,0,0.05); }
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
    .user-info { display: flex; align-items: center; gap: 10px; }
    .avatar { width: 40px; height: 40px; border-radius: 50%; border: 2px solid #eee; }
    .content { background: #f9f9f9; padding: 10px; border-radius: 8px; margin-top: 10px; font-size: 15px; color: #333; }
    .meta { font-size: 12px; color: #999; margin-top: 8px; display: flex; justify-content: space-between; }
    .login-box { max-width: 400px; margin: 100px auto; text-align: center; }
    .actions { margin-top: 10px; text-align: right; }
  </style>
</head>
<body>
  <div id="app">
    <div v-if="!isLogin" class="login-box card">
      <h2>🦆 鸭鸭控制台</h2>
      <el-input v-model="password" type="password" placeholder="请输入管理员密码" style="margin-bottom: 15px"></el-input>
      <el-button type="primary" @click="login" style="width: 100%">进入</el-button>
    </div>

    <div v-else class="container">
      <div class="header">
        <h3>📋 玩家反馈 ({{list.length}})</h3>
        <el-button @click="fetchList" circle>🔄</el-button>
      </div>

      <div v-for="item in list" :key="item._id" class="card">
        <div class="user-info">
          <img class="avatar" :src="item.player.avatar || 'https://mmbiz.qpic.cn/mmbiz/icTdbqWNOwBHdRxhps58SIav7v70Xf5d5E96Wd5d5d5d5d5d5d5d5d5d5d5d5d5d5.jpg'" />
          <div>
            <div style="font-weight:bold">{{item.player.name || '匿名玩家'}}</div>
            <div style="font-size:12px;color:#aaa">{{item.openid}}</div>
          </div>
        </div>
        <div class="content">{{item.content}}</div>
        <div class="meta">
          <span>Lv.{{item.gameInfo?.level || 1}} | 💰{{item.gameInfo?.money || 0}}</span>
          <span>{{formatDate(item.createTime)}}</span>
        </div>
        <div class="actions">
          <el-button type="success" size="small" @click="openGiftDialog(item)">💰 打赏金币</el-button>
        </div>
      </div>
    </div>

    <el-dialog v-model="giftVisible" title="🎁 发放奖励" width="300px">
      <div style="text-align:center; margin-bottom:15px">
        给 <b>{{targetUser?.player?.name}}</b> 发送：
      </div>
      <el-input v-model="giftAmount" type="number" placeholder="输入金额"></el-input>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="giftVisible = false">取消</el-button>
          <el-button type="primary" @click="sendGift">确认发送</el-button>
        </span>
      </template>
    </el-dialog>
  </div>

  <script>
    const { createApp, ref, onMounted } = Vue;
    createApp({
      setup() {
        const password = ref(localStorage.getItem('duck_admin_pwd') || '');
        const isLogin = ref(false);
        const list = ref([]);
        const giftVisible = ref(false);
        const targetUser = ref(null);
        const giftAmount = ref(10000);

        const api = async (action, data = {}) => {
          const res = await fetch(window.location.href, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, password: password.value, data })
          });
          return await res.json();
        };

        const login = async () => {
          const res = await api('getList');
          if (res.code === 0) {
            isLogin.value = true;
            list.value = res.data;
            localStorage.setItem('duck_admin_pwd', password.value);
          } else {
            ElementPlus.ElMessage.error(res.msg);
          }
        };

        const fetchList = login;

        const openGiftDialog = (item) => {
          targetUser.value = item;
          giftVisible.value = true;
        };

        const sendGift = async () => {
          if(!giftAmount.value) return;
          const res = await api('sendGift', { 
            openid: targetUser.value.openid, 
            amount: giftAmount.value 
          });
          if(res.code === 0) {
            ElementPlus.ElMessage.success('发送成功！');
            giftVisible.value = false;
          } else {
            ElementPlus.ElMessage.error(res.msg);
          }
        };

        const formatDate = (str) => {
            if(!str) return '';
            return new Date(str).toLocaleString();
        }

        if(password.value) login();

        return { password, isLogin, list, login, fetchList, openGiftDialog, giftVisible, targetUser, giftAmount, sendGift, formatDate };
      }
    }).use(ElementPlus).mount('#app');
  </script>
</body>
</html>
  `
  
  return {
    statusCode: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
    body: html
  }
}
