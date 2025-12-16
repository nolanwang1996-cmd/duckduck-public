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
    } else if (env.weather !== prevEnv.weather) {
        changed = true;
        if (env.weather === 'cold') {
            newEnvText = '极寒';
            newEnvIcon = IMG.icon_cold;
        } else if (env.weather === 'heat') {
            newEnvText = '炎热';
            newEnvIcon = IMG.icon_heat;
        } else if (env.weather === 'fog') {
            newEnvText = '大雾';
            newEnvIcon = IMG.icon_fog;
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
        water: env.water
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
    // 天气图标现在在 render.js 中直接绘制在关卡名后面
    // 此函数保留为空以兼容旧代码调用
}

/**
 * 绘制环境变化提示（从上滑入淡出）
 */
function drawEnvNotification() {
    if (!envNotification || envNotificationTimer <= 0) return;
    
    const progress = envNotificationTimer / 60; // 0..1
    const alpha = progress < 0.3 ? progress / 0.3 : 1; // 淡入
    const slideY = topOffset + 100 - (1 - progress) * 50; // 从上滑入
    
    ctx.save();
    ctx.globalAlpha = alpha;
    
    // 提示条背景
    const barW = 300;
    const barH = 50;
    const barX = (screenWidth - barW) / 2;
    const barY = slideY;
    
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 25);
    ctx.fill();
    
    // 边框
    ctx.strokeStyle = UI_COLORS.uiAccent;
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 图标
    if (envNotification.icon && envNotification.icon.complete) {
        const iconSize = 32;
        drawSafe(envNotification.icon, barX + 15, barY + (barH - iconSize) / 2, iconSize, iconSize);
    }
    
    // 文字
    drawText(envNotification.text, barX + 60, barY + barH / 2, UI_FONTS.fontBody, UI_COLORS.uiText, {
        align: 'left',
        stroke: true,
        strokeColor: UI_COLORS.uiTextDark,
        strokeWidth: 3
    });
    
    ctx.restore();
}

/**
 * 绘制事件卡（右上角飞入）
 */
function drawEventCard() {
    if (!eventCard || eventCardTimer <= 0) return;
    
    const progress = eventCardTimer / 120; // 0..1
    const alpha = progress < 0.2 ? progress / 0.2 : (progress > 0.8 ? (1 - progress) / 0.2 : 1);
    const slideX = screenWidth - (1 - progress) * 350; // 从右飞入
    
    ctx.save();
    ctx.globalAlpha = alpha;
    
    // 事件卡背景
    const cardW = 320;
    const cardH = 100;
    const cardX = slideX - cardW;
    const cardY = topOffset + 80;
    
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    
    // 边框（根据事件类型变色）
    let borderColor = UI_COLORS.uiInfo;
    if (eventCard.type === 'coldSnap') borderColor = '#64B5F6';
    else if (eventCard.type === 'heatWave') borderColor = '#FF6B6B';
    else if (eventCard.type === 'trashStorm') borderColor = '#9E9E9E';
    else if (eventCard.type === 'marketBoom') borderColor = '#FFD54F';
    
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    
    // 事件图标（使用对应的天气图标）
    let eventIcon = null;
    if (eventCard.type === 'coldSnap') eventIcon = IMG.icon_cold;
    else if (eventCard.type === 'heatWave') eventIcon = IMG.icon_heat;
    else if (eventCard.type === 'trashStorm') eventIcon = IMG.icon_warning;
    else if (eventCard.type === 'marketBoom') eventIcon = IMG.icon_market_up;
    
    if (eventIcon && eventIcon.complete) {
        const iconSize = 40;
        drawSafe(eventIcon, cardX + 15, cardY + (cardH - iconSize) / 2, iconSize, iconSize);
    }
    
    // 事件描述
    drawText(eventCard.description, cardX + 70, cardY + cardH / 2, UI_FONTS.fontBody, UI_COLORS.uiText, {
        align: 'left',
        stroke: true,
        strokeColor: UI_COLORS.uiTextDark,
        strokeWidth: 3
    });
    
    ctx.restore();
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
    drawEnvCapsule  // 🟢 [事件/天气可感知化] 导出环境胶囊绘制函数
};

