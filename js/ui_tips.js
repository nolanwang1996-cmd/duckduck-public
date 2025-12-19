/**
 * 🎯 游戏提示系统（跑马灯）
 * 根据游戏状态动态显示有用的提示
 */
const { screenWidth, screenHeight, ctx } = require('./env.js');
const { state } = require('./model.js');
const { CONF } = require('./config.js');
const { drawText } = require('./utils.js');

// 提示文本池
const TIPS_POOL = [
    // 性别相关
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField && (d.type === 'male' || d.type === 'female'));
        if (fieldDucks.length === 0) return false;
        const maleCount = fieldDucks.filter(d => d.type === 'male').length;
        const maleRatio = maleCount / fieldDucks.length;
        return maleRatio > 0.7; // 公鸭子超过70%
    }, text: '💡 提示：买到的鸭子性别是随机的哦！公鸭子长得快，母鸭子会下蛋' },
    
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField && (d.type === 'male' || d.type === 'female'));
        if (fieldDucks.length === 0) return false;
        const femaleCount = fieldDucks.filter(d => d.type === 'female').length;
        const femaleRatio = femaleCount / fieldDucks.length;
        return femaleRatio > 0.7; // 母鸭子超过70%
    }, text: '💡 提示：母鸭子会下蛋，可以在仓库出售获得收益' },
    
    // 浮萍相关
    { condition: (s) => {
        const density = (s.plants?.length || 0) / (CONF.MAX_VISIBLE_COUNT || 1200);
        return density > 0.8;
    }, text: '⚠️ 警告：浮萍过多会影响水质，及时清理或让鸭子多吃点' },
    
    { condition: (s) => {
        const plantCount = s.plants?.length || 0;
        return plantCount < 10 && plantCount > 0;
    }, text: '💡 提示：浮萍是鸭子的主要食物，保持适量可以让鸭子持续成长' },
    
    // 金币相关
    { condition: (s) => s.money < 20 && s.money > 0, text: '💰 提示：可以通过收割浮萍、卖鸭蛋、完成订单等方式赚钱' },
    
    { condition: (s) => s.money < 5, text: '💰 提示：资金紧张？试试手动收割浮萍，每次都有收益' },
    
    // 鸭子数量相关
    { condition: (s) => {
        const fieldCount = s.ducks.filter(d => d && d.onField).length;
        return fieldCount < 3 && fieldCount > 0;
    }, text: '🦆 提示：可以购买更多鸭子，提高清理效率' },
    
    { condition: (s) => {
        const fieldCount = s.ducks.filter(d => d && d.onField).length;
        const maxField = s.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10;
        return fieldCount >= maxField;
    }, text: '🦆 提示：水面已满，新买的鸭子会自动进入鸭棚' },
    
    // 成长阶段相关
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField);
        if (fieldDucks.length === 0) return false;
        const youngCount = fieldDucks.filter(d => {
            const growth = d.growth !== undefined ? d.growth : (d.age || 0);
            return growth < 40;
        }).length;
        return youngCount > fieldDucks.length * 0.5;
    }, text: '🌱 提示：年轻鸭子成长快，但收益较低，耐心等待它们成长' },
    
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField);
        if (fieldDucks.length === 0) return false;
        const primeCount = fieldDucks.filter(d => {
            const growth = d.growth !== undefined ? d.growth : (d.age || 0);
            return growth >= 50 && growth <= 70; // 🟢 黄金段改为50-70%
        }).length;
        return primeCount > fieldDucks.length * 0.5;
    }, text: '⭐ 提示：成长值50-70%的鸭子最值钱！超过80%就会贬值，记得及时出售' },
    
    // 夜晚相关
    { condition: (s) => s.isNight === true, text: '🌙 提示：夜晚鸭子效率降低，可以使用萤火虫或看广告跳过' },
    
    // 天气相关
    { condition: (s) => {
        const env = s.env || {};
        return env.weather === 'cold';
    }, text: '❄️ 提示：寒冷天气会影响鸭子效率，耐寒鸭子不受影响' },
    
    // 订单相关
    { condition: (s) => {
        const orders = s.orders || [];
        return orders.length > 0;
    }, text: '📦 提示：完成订单可以获得额外奖励，记得及时交付' },
    
    // 仓库相关
    { condition: (s) => {
        const warehouse = s.warehouse || {};
        const totalItems = (warehouse.egg || 0) + (warehouse.swan_egg || 0) + (warehouse.roast || 0);
        return totalItems > 50;
    }, text: '📦 提示：仓库快满了，及时出售产品可以获得收益' },
    
    // 阳光相关
    { condition: (s) => (s.sunlight || 0) < 30, text: '☀️ 提示：阳光不足会影响浮萍生长，可以拖动阳光条调整' },
    
    { condition: (s) => (s.sunlight || 0) > 80, text: '☀️ 提示：阳光充足时浮萍生长更快，但要注意控制密度' },
    
    // 连击相关
    { condition: (s) => (s.combo || 0) > 5, text: '🔥 提示：连续收割浮萍可以获得连击奖励，保持节奏！' },
    
    // 生态密度相关
    { condition: (s) => {
        const density = (s.plants?.length || 0) / (CONF.MAX_VISIBLE_COUNT || 1200);
        return density > 0.9;
    }, text: '⚠️ 警告：生态密度过高！建议使用除草剂或让更多鸭子清理' },
    
    // 鸭棚相关
    { condition: (s) => {
        const barnDucks = s.ducks.filter(d => d && !d.onField);
        return barnDucks.length > 5;
    }, text: '🏠 提示：鸭棚里有鸭子可以上场，合理调配可以提高效率' },
    
    // 天鹅相关
    { condition: (s) => {
        const gooseCount = s.ducks.filter(d => d && d.onField && d.type === 'goose').length;
        return gooseCount > 0;
    }, text: '🦢 提示：天鹅只吃开花的荷花，但产出的钻石价值很高' },
    
    // 🟢 前5关特殊提示：关卡记录的通关目标
    { condition: (s) => {
        const currentLevel = (s.levelIndex ?? 0) + 1;
        return currentLevel <= 5 && currentLevel > 0;
    }, text: '📊 提示：关卡记录的通关目标是以当关的净利润来统计的' },
    
    // 🟢 鸭子成长值价格提示
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField);
        if (fieldDucks.length === 0) return false;
        // 检查是否有成长值在50-70%之间的鸭子（最值钱区间）
        const primeDucks = fieldDucks.filter(d => {
            const growth = d.growth !== undefined ? d.growth : (d.age || 0);
            return growth >= 50 && growth <= 70;
        });
        return primeDucks.length > 0;
    }, text: '⭐ 提示：成长值50-70%的鸭子最值钱！一旦超过80%就会贬值，记得及时出售' },
    
    { condition: (s) => {
        const fieldDucks = s.ducks.filter(d => d && d.onField);
        if (fieldDucks.length === 0) return false;
        // 检查是否有成长值超过80%的鸭子（已贬值）
        const oldDucks = fieldDucks.filter(d => {
            const growth = d.growth !== undefined ? d.growth : (d.age || 0);
            return growth > 80;
        });
        return oldDucks.length > 0;
    }, text: '⚠️ 提示：成长值超过80%的鸭子已经贬值，价格会大幅下降，建议尽快出售' },
    
    // 默认提示（当没有其他条件满足时）
    { condition: () => true, text: '💡 提示：合理搭配公母鸭子，平衡成长速度和产蛋收益' }
];

/**
 * 获取当前应该显示的提示
 */
function getCurrentTip() {
    // 按优先级检查每个提示条件
    for (const tip of TIPS_POOL) {
        try {
            if (tip.condition(state)) {
                return tip.text;
            }
        } catch (e) {
            console.warn('[TIPS] Error checking tip condition:', e);
        }
    }
    // 如果所有条件都不满足，返回默认提示
    return TIPS_POOL[TIPS_POOL.length - 1].text;
}

/**
 * 更新跑马灯状态
 */
function updateTipsMarquee() {
    if (!state._tipsMarquee) {
        state._tipsMarquee = {
            currentText: '',
            scrollX: 0,
            lastUpdate: 0,
            changeInterval: 300 // 每5秒（300帧）更换一次提示
        };
    }
    
    const marquee = state._tipsMarquee;
    const frame = state.frameCount || 0;
    
    // 初始化时设置第一个提示
    if (!marquee.currentText) {
        marquee.currentText = getCurrentTip();
        marquee.scrollX = screenWidth + 50; // 从右边开始
    }
    
    // 定期更换提示文本
    if (frame - marquee.lastUpdate >= marquee.changeInterval) {
        marquee.currentText = getCurrentTip();
        marquee.lastUpdate = frame;
        marquee.scrollX = screenWidth + 50; // 重置滚动位置（从右边开始）
    }
    
    // 更新滚动位置
    marquee.scrollX -= 1.5; // 滚动速度
    
    // ✅ [文字滚动] 文字在跑马灯内部滚动，需要重新计算重置位置
    ctx.save();
    ctx.font = "12px Arial";
    const textWidth = ctx.measureText(marquee.currentText).width;
    ctx.restore();
    
    const marqueeW = screenWidth - 40; // 跑马灯宽度
    const padding = 12; // 左右内边距
    const totalScroll = marqueeW - padding * 2 + textWidth; // 需要滚动的总距离
    
    // ✅ [循环滚动] 如果文字完全滚出跑马灯左侧，重置到右侧，实现无缝循环
    if (marquee.scrollX < -textWidth - padding) {
        marquee.scrollX = marqueeW - padding; // 从右侧开始，无缝循环
    }
}

/**
 * 绘制跑马灯提示
 */
function drawTipsMarquee() {
    if (!state._tipsMarquee || !state._tipsMarquee.currentText) {
        return;
    }
    
    const marquee = state._tipsMarquee;
    const text = marquee.currentText;
    
    // 测量文字宽度
    ctx.save();
    ctx.font = "14px Arial";
    const textWidth = ctx.measureText(text).width;
    ctx.restore();
    
    // ✅ [固定显示] 跑马灯固定显示，不消失，循环滚动
    
    // 绘制位置：顶部HUD下方
    const { topOffset } = require('./env.js');
    const { getTopHudLayout } = require('./ui_layout.js');
    const hud = getTopHudLayout();
    const y = topOffset + hud.topHeight + 15; // HUD下方15px间距
    
    // ✅ [样式优化] 跑马灯背景和顶部HUD统一样式
    ctx.save();
    const bgX = 20;
    const bgW = screenWidth - 40;
    const bgH = 24; // 稍微小一点
    const bgY = y - bgH / 2;
    
    // 阴影（和HUD一致）
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.roundRect(bgX + 2, bgY + 2, bgW, bgH, 12);
    ctx.fill();
    
    // 玻璃渐变背景（和HUD一致）
    const bg = ctx.createLinearGradient(bgX, bgY, bgX, bgY + bgH);
    bg.addColorStop(0, 'rgba(255,255,255,0.10)');
    bg.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(bgX, bgY, bgW, bgH, 12);
    ctx.fill();
    
    // 高光已移除（用户要求）
    
    // 边框（和HUD一致）
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // ✅ [文字滚动] 文字只能在跑马灯内部滚动，字号小一点
    ctx.font = "12px Arial"; // 从14px改为12px
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.shadowColor = 'rgba(0,0,0,0.30)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    
    // 裁剪区域：只在跑马灯内部显示
    ctx.beginPath();
    ctx.roundRect(bgX, bgY, bgW, bgH, 12);
    ctx.clip();
    
    // 文字滚动：从右边进入，在跑马灯内部滚动
    const padding = 12; // 左右内边距
    const textX = bgX + padding + marquee.scrollX;
    ctx.fillText(text, textX, y);
    
    ctx.restore();
}

module.exports = {
    getCurrentTip,
    updateTipsMarquee,
    drawTipsMarquee
};

