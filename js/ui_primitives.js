/**
 * 🎨 UI Primitives - 统一绘制工具
 * 所有按钮、面板、徽章都走这套系统
 */
const { screenWidth, screenHeight, ctx } = require('./env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('./ui_theme.js');
const { drawText, drawSafe } = require('./utils.js');

/**
 * 绘制面板（弹窗背景）
 * @param {number} x - X坐标
 * @param {number} y - Y坐标
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {Object} style - 样式选项 { title, showClose }
 */
function drawPanel(x, y, w, h, style = {}) {
    ctx.save();
    
    // 遮罩背景
    ctx.fillStyle = UI_COLORS.uiBg;
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    
    // 阴影
    const shadow = UI_SHADOWS.shadowSoft;
    ctx.fillStyle = shadow.color;
    ctx.beginPath();
    ctx.roundRect(x + shadow.offsetX, y + shadow.offsetY, w, h, UI_RADIUS.R_PANEL);
    ctx.fill();
    
    // 面板渐变
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, UI_COLORS.uiPanel);
    grad.addColorStop(1, UI_COLORS.uiPanelDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, UI_RADIUS.R_PANEL);
    ctx.fill();
    
    // 顶部高光带
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, Math.max(10, Math.floor(h * 0.10)), UI_RADIUS.R_PANEL - 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    
    // 底缘暗边
    ctx.strokeStyle = UI_COLORS.uiStrokeDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, w - 2, h - 2, UI_RADIUS.R_PANEL);
    ctx.stroke();
    
    // 描边
    ctx.strokeStyle = UI_COLORS.uiStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 标题
    if (style.title) {
        drawText(style.title, x + w / 2, y + 42, UI_FONTS.fontTitle, UI_COLORS.uiText, {
            stroke: true,
            strokeColor: UI_COLORS.uiTextDark,
            strokeWidth: 4
        });
    }
    
    // 关闭按钮
    if (style.showClose !== false) {
        drawIconButton(x + w - 44, y + 10, 34, null, 'close', 'normal');
    }
    
    ctx.restore();
}

/**
 * 绘制按钮
 * @param {number} x - X坐标
 * @param {number} y - Y坐标
 * @param {number} w - 宽度
 * @param {number} h - 高度
 * @param {string} state - 状态: 'normal' | 'pressed' | 'disabled'
 * @param {string} variant - 变体: 'primary' | 'secondary' | 'danger'
 * @param {Object} options - 选项 { text, icon, scale }
 */
function drawButton(x, y, w, h, state = 'normal', variant = 'primary', options = {}) {
    const { text, icon, scale = 1 } = options;
    
    ctx.save();
    
    // 根据状态和变体选择颜色
    let colorScheme;
    if (state === 'disabled') {
        colorScheme = UI_COLORS.btnDisabled;
    } else if (variant === 'danger') {
        colorScheme = UI_COLORS.btnDanger;
    } else if (variant === 'secondary') {
        colorScheme = UI_COLORS.btnSecondary;
    } else {
        colorScheme = UI_COLORS.btnPrimary;
    }
    
    // 按下状态：缩放 + 明度变化
    let actualScale = state === 'pressed' ? 0.98 : scale;
    let actualW = w * actualScale;
    let actualH = h * actualScale;
    let actualX = x + (w - actualW) / 2;
    let actualY = y + (h - actualH) / 2;
    
    // 圆角
    const r = Math.min(UI_RADIUS.R_BTN, actualH / 2);
    
    // 阴影
    const shadow = UI_SHADOWS.shadowHeavy;
    ctx.fillStyle = shadow.color;
    ctx.beginPath();
    ctx.roundRect(actualX + shadow.offsetX, actualY + shadow.offsetY, actualW, actualH, r);
    ctx.fill();
    
    // 主体渐变
    const grad = ctx.createLinearGradient(actualX, actualY, actualX, actualY + actualH);
    grad.addColorStop(0, colorScheme.gradTop);
    grad.addColorStop(0.5, colorScheme.gradMid);
    grad.addColorStop(1, colorScheme.gradBot);
    ctx.fillStyle = grad;
    
    // 按下状态：降低明度
    if (state === 'pressed') {
        ctx.globalAlpha = 0.85;
    }
    
    ctx.beginPath();
    ctx.roundRect(actualX, actualY, actualW, actualH, r);
    ctx.fill();
    ctx.globalAlpha = 1;
    
    // 顶部高光
    ctx.fillStyle = colorScheme.highlight;
    ctx.beginPath();
    ctx.roundRect(actualX + 6, actualY + 3, actualW - 12, actualH * 0.35, [r - 4, r - 4, 4, 4]);
    ctx.fill();
    
    // 底缘暗边
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(actualX + 1, actualY + 1, actualW - 2, actualH - 2, r);
    ctx.stroke();
    ctx.globalAlpha = 1;
    
    // 内容布局
    const hasIcon = icon && icon.complete;
    const iconSize = hasIcon ? Math.min(32, Math.floor(actualH * 0.56)) : 0;
    const iconX = actualX + 18;
    const textX = hasIcon ? iconX + iconSize + 12 : actualX + actualW / 2;
    const textY = actualY + actualH / 2;
    
    // 图标
    if (hasIcon) {
        drawSafe(icon, iconX, textY - iconSize / 2, iconSize, iconSize);
    }
    
    // 文字
    if (text) {
        ctx.textAlign = hasIcon ? 'left' : 'center';
        ctx.textBaseline = 'middle';
        // 🟢 [Screen Router] 字体大小根据 scale 缩放
        const fontSize = UI_FONTS.fontBody * scale;
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.fillStyle = colorScheme.text;
        ctx.strokeStyle = UI_COLORS.uiTextDark;
        ctx.lineWidth = 3 * scale;
        ctx.strokeText(text, textX, textY);
        ctx.fillText(text, textX, textY);
    }
    
    ctx.restore();
}

/**
 * 绘制图标按钮
 * @param {number} x - X坐标
 * @param {number} y - Y坐标
 * @param {number} size - 尺寸
 * @param {Image} icon - 图标图片
 * @param {string} type - 类型: 'close' | 'custom'
 * @param {string} state - 状态: 'normal' | 'pressed' | 'disabled'
 */
function drawIconButton(x, y, size, icon, type = 'custom', state = 'normal') {
    ctx.save();
    
    const cx = x + size / 2;
    const cy = y + size / 2;
    const radius = size / 2;
    
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(cx + 1, cy + 2, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // 背景（玻璃效果）
    const bg = ctx.createLinearGradient(x, y, x, y + size);
    bg.addColorStop(0, 'rgba(255,255,255,0.18)');
    bg.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    
    // 按下状态
    if (state === 'pressed') {
        ctx.globalAlpha = 0.85;
    }
    
    // 上缘高光
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = 'rgba(255,255,255,0.24)';
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.18, radius * 0.82, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    
    // 边框
    ctx.strokeStyle = UI_COLORS.uiStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 图标
    if (type === 'close' && require('./resources.js').IMG.icon_close) {
        const closeIcon = require('./resources.js').IMG.icon_close;
        if (closeIcon && closeIcon.complete) {
            const iconSize = Math.floor(size * 0.56);
            drawSafe(closeIcon, cx - iconSize / 2, cy - iconSize / 2, iconSize, iconSize);
        }
    } else if (icon && icon.complete) {
        const iconSize = Math.floor(size * 0.56);
        drawSafe(icon, cx - iconSize / 2, cy - iconSize / 2, iconSize, iconSize);
    }
    
    ctx.restore();
}

/**
 * 绘制徽章
 * @param {number} x - X坐标
 * @param {number} y - Y坐标
 * @param {string} text - 文字
 * @param {string} color - 颜色: 'accent' | 'danger' | 'warning' | 'info'
 */
function drawBadge(x, y, text, color = 'accent') {
    ctx.save();
    
    ctx.font = `bold ${UI_FONTS.fontSmall}px Arial`;
    const textWidth = ctx.measureText(text).width;
    const badgeW = textWidth + 16;
    const badgeH = 20;
    const r = UI_RADIUS.R_BADGE;
    
    // 颜色
    let bgColor, textColor;
    switch (color) {
        case 'danger':
            bgColor = '#E53935';
            textColor = '#FFFFFF';
            break;
        case 'warning':
            bgColor = '#FF9800';
            textColor = '#FFFFFF';
            break;
        case 'info':
            bgColor = '#2196F3';
            textColor = '#FFFFFF';
            break;
        default: // accent
            bgColor = '#FFD54F';
            textColor = '#3E2723';
            break;
    }
    
    // 渐变背景
    const grad = ctx.createLinearGradient(x, y, x, y + badgeH);
    if (color === 'accent') {
        grad.addColorStop(0, '#FFD54F');
        grad.addColorStop(1, '#FF8F00');
    } else {
        grad.addColorStop(0, bgColor);
        grad.addColorStop(1, bgColor);
    }
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, badgeW, badgeH, r);
    ctx.fill();
    
    // 边框
    ctx.strokeStyle = color === 'accent' ? '#E65100' : 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    
    // 文字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.fillText(text, x + badgeW / 2, y + badgeH / 2);
    
    ctx.restore();
}

module.exports = {
    drawPanel,
    drawButton,
    drawIconButton,
    drawBadge
};

