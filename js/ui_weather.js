/**
 * 🌦️ 事件/天气可感知化系统
 * 让玩家能清楚感知天气变化和事件触发
 */
const { screenWidth, screenHeight, topOffset, ctx } = require('./env.js');
const { state } = require('./model.js');
const { IMG } = require('./resources.js');
const { drawText, drawSafe } = require('./utils.js');
const { drawBadge } = require('./ui_primitives.js');
const { UI_COLORS, UI_FONTS, UI_RADIUS } = require('./ui_theme.js');

// 环境状态提示
let envNotification = null;
let envNotificationTimer = 0;

// 事件卡
let eventCard = null;
let eventCardTimer = 0;

/**
 * 更新环境状态提示
 */
function updateEnvNotification() {
    const env = state.env || {};
    const prevEnv = state._prevEnv || {};
    
    // 检测环境变化
    let changed = false;
    let newEnvText = '';
    let newEnvIcon = null;
    
    if (env.timeOfDay !== prevEnv.timeOfDay) {
        changed = true;
        newEnvText = env.timeOfDay === 'night' ? '夜晚' : '白天';
        newEnvIcon = env.timeOfDay === 'night' ? IMG.icon_night : IMG.icon_day;
    } else if (env.weather !== prevEnv.weather || env.pondState !== prevEnv.pondState) {
        changed = true;
        const pondState = env.pondState || env.weather;
        if (pondState === 'cold' || pondState === 'frozen') {
            newEnvText = '极寒';
            newEnvIcon = IMG.icon_cold;
        } else if (pondState === 'heat' || pondState === 'drought') {
            newEnvText = '炎热';
            newEnvIcon = IMG.icon_heat;
        } else if (pondState === 'fog' || pondState === 'Smog') {
            newEnvText = '大雾';
            newEnvIcon = IMG.icon_fog;
        } else if (pondState === 'Flooded') {
            newEnvText = '洪水';
            newEnvIcon = IMG.icon_warning;
        } else if (pondState === 'Heatwave') {
            newEnvText = '热浪';
            newEnvIcon = IMG.icon_heat;
        } else if (pondState === 'Autumn') {
            newEnvText = '秋天';
            newEnvIcon = IMG.icon_day;
        } else if (pondState === 'Breeding') {
            newEnvText = '繁殖期';
            newEnvIcon = IMG.icon_day;
        } else {
            newEnvText = '晴天';
            newEnvIcon = IMG.icon_day;
        }
    } else if (env.water !== prevEnv.water && env.water === 'polluted') {
        changed = true;
        newEnvText = '污染';
        newEnvIcon = IMG.icon_polluted;
    }
    
    if (changed) {
        envNotification = {
            text: `天气变化：${newEnvText}`,
            icon: newEnvIcon,
            timer: 60 // 1秒显示时间
        };
        envNotificationTimer = 60;
    }
    
    // 更新上一帧环境状态
    state._prevEnv = {
        timeOfDay: env.timeOfDay,
        weather: env.weather,
        water: env.water,
        pondState: env.pondState
    };
    
    // 更新提示计时器
    if (envNotificationTimer > 0) {
        envNotificationTimer--;
        if (envNotificationTimer <= 0) {
            envNotification = null;
        }
    }
}

/**
 * 触发事件卡
 * @param {string} eventType - 事件类型
 * @param {string} description - 事件描述
 */
function triggerEventCard(eventType, description) {
    eventCard = {
        type: eventType,
        description: description,
        timer: 120 // 2秒显示时间
    };
    eventCardTimer = 120;
}

/**
 * 更新事件卡
 */
function updateEventCard() {
    if (eventCardTimer > 0) {
        eventCardTimer--;
        if (eventCardTimer <= 0) {
            eventCard = null;
        }
    }
}

/**
 * 绘制环境状态胶囊（HUD顶部）
 * 🟢 [需求] 天气图标已移至关卡名后面，此函数保留为空（兼容旧代码）
 */
function drawEnvCapsule() {
    const { getTopHudLayout } = require('./ui_layout.js');
    const { CONF } = require('./config.js');
    const { computeDuckEffectiveMultipliers } = require('./model.js');

    const hud = getTopHudLayout();
    
    // 🟢 [UI优化] 倍率信息放在顶部HUD区域内，底部留边距
    // 位置：在顶部HUD区域的底部，与行情信息对齐
    const topX = 20;
    const topY = hud.topBar.y + 5; // 🟢 [UI调整] 顶部HUD内边距5px
    const subY = topY + 58; // 与render.js中的subY保持一致（Lv.1的位置）
    const x = topX + 18; // 与关卡名左对齐
    // 🟢 [UI调整] 倍率信息上移，和进度条对齐，下移以留出和关卡名字的距离
    // render.js中：row2Y = topY + 5 + 58 + 8 = topY + 71
    // 进度条位置：py = row2Y + 15 = topY + 71 + 15 = topY + 86
    // 倍率信息文字中心对齐进度条中心（进度条高度6px，中心在py + 3 = topY + 89）
    const y = topY + 86 + 3; // 和进度条中心对齐（topY + 89）

    // 兜底 env
    const env = state.env || {
        timeOfDay: state.isNight ? 'night' : 'day',
        weather: 'normal',
        water: 'normal',
        intensity: 1.0
    };

    // 基准：普通鸭在当前环境下的倍率（让玩家理解"环境本身在干嘛"）
    const baseCfg = (CONF && CONF.DUCK_TYPES && (CONF.DUCK_TYPES.normal || CONF.DUCK_TYPES.duck_normal)) || (CONF && CONF.DUCK_TYPES && CONF.DUCK_TYPES[Object.keys(CONF.DUCK_TYPES)[0]]);
    const base = computeDuckEffectiveMultipliers(baseCfg, env);
    
    // 🟢 [UI优化] 颜色和行情信息一致：'rgba(255,255,255,0.70)'
    const txt1 = `吃 x${base.eatSpeed.toFixed(2)}  蛋 x${base.income.toFixed(2)}  成本 x${base.hungerCost.toFixed(2)}`;
    
    ctx.save();
    drawText(txt1, x, y, 11, 'rgba(255,255,255,0.70)', {
        align: 'left',
        stroke: true,
        strokeColor: 'rgba(0,0,0,0.18)',
        strokeWidth: 2
    });
    ctx.restore();
}

/**
 * 🟢 [UI优化] 统一顶部提示框样式：毛玻璃效果，宽度根据内容自动调整
 * @param {string} text - 提示文字
 * @param {Image} icon - 图标（可选）
 * @param {number} y - Y坐标
 * @param {number} alpha - 透明度
 * @param {boolean} centerText - 是否居中文字（默认false，左对齐）
 */
function drawUnifiedTopToast(text, icon, y, alpha = 1.0, centerText = false) {
    ctx.save();
    ctx.globalAlpha = alpha;
    
    // 计算文字宽度
    ctx.font = "500 15px Arial";
    ctx.textAlign = centerText ? 'center' : 'left';
    const textMetrics = ctx.measureText(text);
    const textWidth = textMetrics.width;
    
    // 根据内容计算宽度：文字宽度 + 图标宽度 + 内边距
    const iconSize = icon ? 20 : 0;
    const paddingX = 20; // 左右内边距
    const iconGap = icon ? 12 : 0; // 图标和文字间距
    const minWidth = 200; // 最小宽度
    const toastW = Math.max(minWidth, Math.min(textWidth + iconSize + iconGap + paddingX * 2, screenWidth - 40)); // 最大不超过屏幕宽度-40
    const toastH = 36;
    const toastX = (screenWidth - toastW) / 2;
    const toastY = y;
    const toastR = 18;
    
    // 背景：毛玻璃效果（与drawNotifications一致）
    const glassGradient = ctx.createLinearGradient(toastX, toastY, toastX, toastY + toastH);
    glassGradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    glassGradient.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
    ctx.fillStyle = glassGradient;
    ctx.beginPath();
    ctx.roundRect(toastX, toastY, toastW, toastH, toastR);
    ctx.fill();
    
    // 边框：淡灰色细边框
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 阴影：轻微阴影增加层次感
    ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.roundRect(toastX, toastY, toastW, toastH, toastR);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    
    // 图标（如果有）
    if (icon && icon.complete) {
        if (centerText) {
            // 居中模式：图标在文字左侧
            const iconX = screenWidth / 2 - textWidth / 2 - iconGap - iconSize;
            drawSafe(icon, iconX, toastY + (toastH - iconSize) / 2, iconSize, iconSize);
        } else {
            // 左对齐模式：图标在左侧
            drawSafe(icon, toastX + paddingX, toastY + (toastH - iconSize) / 2, iconSize, iconSize);
        }
    }
    
    // 文字：深灰色，更易读
    ctx.fillStyle = '#333333';
    ctx.font = "500 15px Arial";
    ctx.textAlign = centerText ? 'center' : 'left';
    ctx.textBaseline = 'middle';
    if (centerText) {
        ctx.fillText(text, screenWidth / 2, toastY + toastH / 2);
    } else {
        ctx.fillText(text, toastX + paddingX + iconSize + iconGap, toastY + toastH / 2);
    }
    
    ctx.restore();
}

/**
 * 绘制环境变化提示（从上滑入淡出）
 */
function drawEnvNotification() {
    if (!envNotification || envNotificationTimer <= 0) return;
    
    const progress = envNotificationTimer / 60; // 0..1
    const alpha = progress < 0.3 ? progress / 0.3 : 1; // 淡入
    const slideY = topOffset + 100 - (1 - progress) * 50; // 从上滑入
    
    // 🟢 [UI优化] 使用统一的提示框样式
    drawUnifiedTopToast(envNotification.text, envNotification.icon, slideY, alpha);
}

/**
 * 绘制事件卡（顶部居中显示，统一样式）
 */
function drawEventCard() {
    if (!eventCard || eventCardTimer <= 0) return;
    
    const progress = eventCardTimer / 120; // 0..1
    const alpha = progress < 0.2 ? progress / 0.2 : (progress > 0.8 ? (1 - progress) / 0.2 : 1);
    const slideY = topOffset + 100 - (1 - progress) * 50; // 从上滑入（与环境提示一致）
    
    // 事件图标（使用对应的天气图标）
    let eventIcon = null;
    if (eventCard.type === 'coldSnap') eventIcon = IMG.icon_cold;
    else if (eventCard.type === 'heatWave') eventIcon = IMG.icon_heat;
    else if (eventCard.type === 'trashStorm') eventIcon = IMG.icon_warning;
    else if (eventCard.type === 'marketBoom') eventIcon = IMG.icon_market_up;
    
    // 🟢 [UI优化] 使用统一的提示框样式
    drawUnifiedTopToast(eventCard.description, eventIcon, slideY, alpha);
}

/**
 * 绘制夜晚全屏遮罩
 */
function drawNightOverlay() {
    const env = state.env || {};
    if (env.timeOfDay !== 'night') return;
    
    ctx.save();
    ctx.globalAlpha = 0.10; // 夜晚暗度（0.08-0.12）
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.restore();
}

/**
 * 更新所有天气/事件UI
 */
function updateWeatherUI() {
    updateEnvNotification();
    updateEventCard();
}

/**
 * 绘制所有天气/事件UI
 */
function drawWeatherUI() {
    drawEnvCapsule();
    drawEnvNotification();
    drawEventCard();
    drawNightOverlay();
}

module.exports = {
    updateWeatherUI,
    drawWeatherUI,
    triggerEventCard,
    drawNightOverlay,
    drawEnvCapsule,  // 🟢 [事件/天气可感知化] 导出环境胶囊绘制函数
    drawUnifiedTopToast  // 🟢 [UI优化] 导出统一的顶部提示框函数
};

