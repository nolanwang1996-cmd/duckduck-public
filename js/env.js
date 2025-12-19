/**
 * 🌍 环境初始化 (Canvas, Cloud, Screen)
 * v86.2 修复版：强制覆盖 roundRect 以兼容新版开发者工具
 */
const sysInfo = wx.getSystemInfoSync();
const canvas = wx.createCanvas();
const ctx = canvas.getContext('2d');

const pixelRatio = sysInfo.pixelRatio; 
canvas.width = sysInfo.screenWidth * pixelRatio;
canvas.height = sysInfo.screenHeight * pixelRatio;
ctx.scale(pixelRatio, pixelRatio); 

const screenWidth = sysInfo.screenWidth;
const screenHeight = sysInfo.screenHeight;
const topOffset = (sysInfo.safeArea ? sysInfo.safeArea.top : 20) + 10;

// 🟢 [关键修复] 移除 if (!ctx.roundRect) 判断
// 强制定义 ctx.roundRect，避免使用系统新版内核的原生方法导致不兼容
ctx.roundRect = function(x, y, w, h, r) {
    if (w < 2 * r) r = w / 2; 
    if (h < 2 * r) r = h / 2;
    if (r < 0) r = 0;
    ctx.beginPath(); 
    ctx.moveTo(x + r, y); 
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); 
    ctx.arcTo(x, y + h, x, y, r); 
    ctx.arcTo(x, y, x + w, y, r); 
    ctx.closePath();
};

// 🟢 [修复] 云开发初始化增加 try-catch 保护
let db = null;

// 定义一个伪造的 DB 对象，用于离线模式，防止代码报错
const mockPromise = () => Promise.resolve({ data: [] });
const mockChain = () => ({
    where: mockChain, orderBy: mockChain, limit: mockChain, 
    get: mockPromise, add: mockPromise, update: mockPromise, remove: mockPromise,
    count: mockPromise, skip: mockChain, field: mockChain, doc: mockChain
});
const mockDB = {
    collection: mockChain,
    serverDate: () => new Date(),
    command: { 
        exists: () => {}, gte: () => {}, lte: () => {}, 
        inc: () => {}, push: () => {}, pop: () => {} 
    }
};

// 🟢 [修复] 云开发初始化增加更完善的错误处理
try {
    if (typeof wx !== 'undefined' && wx.cloud) {
        wx.cloud.init({ env: 'cloud1-9gwwux576acc9ba0', traceUser: true });
        db = wx.cloud.database();
        console.log("✅ 云开发初始化成功");
    } else {
        console.warn("⚠️ wx.cloud 不可用，使用离线模式");
        db = mockDB;
    }
} catch (e) {
    console.error("⚠️ 云开发初始化失败 (可能是 AccessToken 过期)，已切换为离线模式，不影响游戏运行。", e);
    db = mockDB; // 切换到伪造数据库，保证游戏逻辑不崩溃
}

// 二次检查，防止 init 没报错但 db 依然不可用的情况
if (!db) {
    db = mockDB;
}

module.exports = {
    sysInfo, canvas, ctx, screenWidth, screenHeight, topOffset, db
};