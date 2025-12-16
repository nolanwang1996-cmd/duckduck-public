/**
 * 🔗 开放数据域 - 好友排行榜 (v68.0 手机高清修复版)
 */
const sharedCanvas = wx.getSharedCanvas();
const context = sharedCanvas.getContext('2d');

const PAGE_SIZE = 50; 
const ROW_HEIGHT = 60; 

let currentData = [];
let scrollY = 0; 

const sysInfo = wx.getSystemInfoSync();
// 🟢 关键：获取像素比，手机通常是 3
const ratio = sysInfo.pixelRatio || 1;

// 🟢 关键：放大画笔，让绘制的内容适配高清屏
context.scale(ratio, ratio);

wx.onMessage(data => {
  if (data.type === 'updateFriendRank') {
    fetchFriendData();
  } else if (data.type === 'updateScroll') {
    scrollY = data.dy || 0;
    drawRankList(currentData);
  }
});

function fetchFriendData() {
  wx.getFriendCloudStorage({
    keyList: ['score'],
    success: res => {
      let data = res.data;
      data.sort((a, b) => getScore(b) - getScore(a));
      currentData = data;
      drawRankList(currentData);
    },
    fail: err => {
      console.error("好友排行获取失败", err);
    }
  });
}

function getScore(item) {
  if (!item.KVDataList) return 0;
  let scoreItem = item.KVDataList.find(i => i.key === 'score');
  return scoreItem ? parseInt(scoreItem.value) : 0;
}

function drawRankList(data) {
  // 逻辑宽高 = 物理宽高 / 像素比
  const logicalW = sharedCanvas.width / ratio;
  const logicalH = sharedCanvas.height / ratio;
  
  // 清空画布 (使用逻辑坐标)
  context.clearRect(0, 0, logicalW, logicalH);
  
  let startY = scrollY;

  data.forEach((item, index) => {
    let y = startY + index * ROW_HEIGHT;
    
    // 裁剪不可见区域，提升性能
    if (y < -ROW_HEIGHT || y > logicalH) return;

    let centerY = y + ROW_HEIGHT / 2;
    
    // 1. 条目背景
    if (index % 2 === 0) {
        context.fillStyle = 'rgba(0, 0, 0, 0.03)';
        context.fillRect(0, y, logicalW, ROW_HEIGHT);
    }

    // 2. 排名
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = 'bold 24px Arial'; 
    
    let rankText = String(index + 1);
    let rankColor = '#795548';
    if (index === 0) rankColor = '#FFD700'; 
    else if (index === 1) rankColor = '#C0C0C0'; 
    else if (index === 2) rankColor = '#CD7F32'; 
    
    context.fillStyle = rankColor;
    context.fillText(rankText, 40, centerY);

    // 3. 头像
    let avatarSize = 40;
    let avatarX = 80; 
    let avatarY = centerY - avatarSize/2;
    
    if (item.avatarUrl) {
      let img = wx.createImage();
      img.src = item.avatarUrl;
      img.onload = () => {
        context.save();
        context.beginPath();
        context.arc(avatarX + avatarSize/2, centerY, avatarSize/2, 0, 2 * Math.PI);
        context.clip();
        context.drawImage(img, avatarX, avatarY, avatarSize, avatarSize);
        context.restore();
      };
    } else {
        context.fillStyle = '#DDD';
        context.beginPath();
        context.arc(avatarX + avatarSize/2, centerY, avatarSize/2, 0, 2 * Math.PI);
        context.fill();
    }

    // 4. 昵称
    context.fillStyle = '#333';
    context.font = 'bold 20px Arial'; 
    context.textAlign = 'left';
    let nickname = item.nickname || "无名氏";
    if (nickname.length > 5) nickname = nickname.substring(0, 5) + '..';
    context.fillText(nickname, 140, centerY);

    // 5. 分数
    let score = getScore(item);
    context.fillStyle = '#D32F2F'; 
    context.font = 'bold 22px Arial'; 
    context.textAlign = 'right';
    context.fillText("¥" + score, logicalW - 20, centerY);
    
    // 分割线
    context.fillStyle = '#EEE';
    context.fillRect(20, y + ROW_HEIGHT - 1, logicalW - 40, 1);
  });
}
