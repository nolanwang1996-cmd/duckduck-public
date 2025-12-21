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
    } else {
        // 🟢 [修复天气提示] 优先使用 weatherOverlay（独立配置的天气覆盖层）来检测天气变化
        const currentWeather = env.weatherOverlay !== undefined && env.weatherOverlay !== null ? env.weatherOverlay : env.weather;
        const prevWeather = prevEnv.weatherOverlay !== undefined && prevEnv.weatherOverlay !== null ? prevEnv.weatherOverlay : prevEnv.weather;
        
        if (currentWeather !== prevWeather || env.pondState !== prevEnv.pondState) {
            changed = true;
            // 🟢 [修复] 使用 weatherOverlay 或 weather 来判断天气类型
            const weatherState = currentWeather || env.pondState;
            if (weatherState === 'cold' || weatherState === 'snow' || weatherState === 'frozen') {
                newEnvText = weatherState === 'snow' ? '下雪' : '极寒';
                newEnvIcon = IMG.icon_cold;
            } else if (weatherState === 'heat' || weatherState === 'drought') {
                newEnvText = '炎热';
                newEnvIcon = IMG.icon_heat;
            } else if (weatherState === 'fog' || weatherState === 'Smog') {
                newEnvText = '大雾';
                newEnvIcon = IMG.icon_fog;
            } else if (weatherState === 'rain') {
                newEnvText = '下雨';
                newEnvIcon = IMG.icon_rain || IMG.icon_fog;
            } else if (weatherState === 'Flooded') {
                newEnvText = '洪水';
                newEnvIcon = IMG.icon_warning;
            } else if (weatherState === 'Heatwave') {
                newEnvText = '热浪';
                newEnvIcon = IMG.icon_heat;
            } else if (weatherState === 'Autumn') {
                newEnvText = '秋天';
                newEnvIcon = IMG.icon_day;
            } else if (weatherState === 'Breeding') {
                newEnvText = '繁殖期';
                newEnvIcon = IMG.icon_day;
            } else if (weatherState && weatherState !== 'normal') {
                // 如果有其他天气类型，显示为天气类型
                newEnvText = weatherState;
                newEnvIcon = IMG.icon_day;
            } else {
                newEnvText = '晴天';
                newEnvIcon = IMG.icon_day;
            }
        }
        
        // 检查水质变化
        if (env.water !== prevEnv.water && env.water === 'polluted') {
            changed = true;
            newEnvText = '污染';
            newEnvIcon = IMG.icon_polluted;
        }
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
        weatherOverlay: env.weatherOverlay,  // 🟢 [修复] 保存 weatherOverlay 状态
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
 * 🟢 [需求] 显示关卡参数：气候、浮萍生长速度、行情波动
 */
function drawEnvCapsule() {
    const { getTopHudLayout } = require('./ui_layout.js');
    const { state } = require('./model.js');

    const hud = getTopHudLayout();
    
    // 🟢 [UI优化] 倍率信息放在顶部HUD区域内，底部留边距
    // 位置：在顶部HUD区域的底部，与行情信息对齐
    const topX = 20;
    const topY = hud.topBar.y + 5; // 🟢 [UI调整] 顶部HUD内边距5px
    const subY = topY + 52; // 🟢 上移3px：从55改为52
    const x = topX + 18; // 与关卡名左对齐
    // 🟢 [UI调整] 倍率信息上移，和进度条对齐，下移以留出和关卡名字的距离
    // render.js中：row2Y = topY + 5 + 52 + 8 = topY + 65（上移3px）
    // 进度条位置：py = row2Y + 15 = topY + 65 + 15 = topY + 80（上移3px）
    // 倍率信息文字中心对齐进度条中心（进度条高度6px，中心在py + 3 = topY + 83）
    // 🟢 浮萍生长速度和行情波动情况往下3px：从83改为86
    const y = topY + 80 + 3 + 3; // 🟢 下移3px：从83改为86

    // 🟢 [关卡参数显示] 获取关卡配置信息
    // 1. 浮萍生长速度（用文字描述）
    const growthRate = state.levelDuckweedGrowthBasePerSec || 0;
    let growthText = '停滞';
    if (growthRate >= 6) {
        growthText = '极快';
    } else if (growthRate >= 4) {
        growthText = '较快';
    } else if (growthRate >= 2) {
        growthText = '正常';
    } else if (growthRate >= 1) {
        growthText = '极慢';
    }
    
    // 2. 行情描述（根据 marketVolatility 和当前 market 状态）
    const marketVolatility = state.levelConfig?.economy?.marketVolatility || 0;
    const market = state.market || { trend: 'normal', multiplier: 1.0 };
    const trend = market.trend || 'normal';
    const multiplier = market.multiplier || 1.0;
    
    // 判断波动大小
    const isHighVolatility = marketVolatility >= 0.15;
    const isLowVolatility = marketVolatility < 0.05;
    
    // 判断行情描述
    let marketText = '行情较平稳';
    
    // 如果 multiplier 接近 1.0（0.9-1.1），无论趋势如何都显示"行情较平稳"
    if (multiplier >= 0.9 && multiplier <= 1.1) {
        marketText = '行情较平稳';
    } else if (trend === 'boom') {
        // 上涨（multiplier > 1.5）
        if (isHighVolatility) {
            marketText = '波动大，上涨多';
        } else if (isLowVolatility) {
            marketText = '波动小，上涨多';
        } else {
            marketText = '波动较小，上涨多';
        }
    } else if (trend === 'slump') {
        // 下跌（multiplier < 0.8）
        if (isHighVolatility) {
            marketText = '波动大，下跌多';
        } else if (isLowVolatility) {
            marketText = '波动小，下跌多';
        } else {
            marketText = '波动较小，下跌多';
        }
    } else {
        // normal 趋势（0.8 <= multiplier <= 1.5）
        // 如果波动很大，即使趋势是 normal，也可能有较大变化
        if (isHighVolatility && (multiplier < 0.9 || multiplier > 1.1)) {
            // 波动大但倍数偏离1.0较多，说明有变化但不够极端
            if (multiplier > 1.1) {
                marketText = '波动大，上涨多';
            } else {
                marketText = '波动大，下跌多';
            }
        } else {
            marketText = '行情较平稳';
        }
    }
    
    // 🟢 [UI优化] 颜色和行情信息一致：'rgba(255,255,255,0.70)'
    const txt1 = `生长:${growthText}  行情:${marketText}`;
    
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

