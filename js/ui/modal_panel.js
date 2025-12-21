/**
 * 🎨 Modal Panel - 通用弹窗骨架
 * 指令 8.4：统一弹窗视觉（遮罩/标题/关闭/内容区/按钮区）
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('../ui_theme.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawIconButton } = require('../ui_primitives.js');
const { getModalTransform } = require('../ui_motion.js');

/**
 * 绘制通用弹窗面板
 * @param {CanvasRenderingContext2D} ctx - 画布上下文
 * @param {Object} rect - 位置和尺寸 { x, y, w, h }
 * @param {string} title - 标题
 * @param {Object} options - 选项
 * @param {boolean} options.showClose - 是否显示关闭按钮（默认 true）
 * @param {boolean} options.showMask - 是否显示遮罩（默认 true）
 * @param {string} options.modalId - 弹窗ID（用于动画，可选）
 * @param {Array} options.buttons - 底部按钮列表 [{ text, onClick, variant }]（可选）
 * @returns {Object} 内容区域 { x, y, w, h } 和按钮区域 { x, y, w, h }
 */
function drawModalPanel(rect, title, options = {}) {
    const {
        showClose = true,
        showMask = true,
        modalId = null,
        buttons = []
    } = options;
    
    // 动画变换
    let transform = { y: 0, alpha: 1 };
    if (modalId) {
        transform = getModalTransform(modalId);
    }
    
    ctx.save();
    ctx.globalAlpha = transform.alpha;
    
    // 遮罩（🟢 再提升30%透明度）
    if (showMask) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.46475)';  // 0.3575 * 1.3 = 0.46475
        ctx.fillRect(0, 0, screenWidth, screenHeight);
    }
    
    // 应用Y偏移动画
    const actualY = rect.y + transform.y;
    
    // 阴影
    const shadow = UI_SHADOWS.shadowSoft;
    ctx.fillStyle = shadow.color;
    ctx.beginPath();
    ctx.roundRect(rect.x + shadow.offsetX, actualY + shadow.offsetY, rect.w, rect.h, UI_RADIUS.R_PANEL);
    ctx.fill();
    
    // 面板渐变
    const grad = ctx.createLinearGradient(rect.x, actualY, rect.x, actualY + rect.h);
    grad.addColorStop(0, UI_COLORS.uiPanel);
    grad.addColorStop(1, UI_COLORS.uiPanelDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(rect.x, actualY, rect.w, rect.h, UI_RADIUS.R_PANEL);
    ctx.fill();
    
    // 顶部高光带（🟢 再提升30%透明度）
    ctx.globalAlpha = 0.1859 * transform.alpha;  // 0.143 * 1.3 = 0.1859
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2028)';  // 0.156 * 1.3 = 0.2028
    ctx.beginPath();
    ctx.roundRect(rect.x + 2, actualY + 2, rect.w - 4, Math.max(10, Math.floor(rect.h * 0.10)), UI_RADIUS.R_PANEL - 2);
    ctx.fill();
    ctx.globalAlpha = transform.alpha;
    
    // 底缘暗边
    ctx.strokeStyle = UI_COLORS.uiStrokeDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(rect.x + 1, actualY + 1, rect.w - 2, rect.h - 2, UI_RADIUS.R_PANEL);
    ctx.stroke();
    
    // 描边
    ctx.strokeStyle = UI_COLORS.uiStroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    
    // 标题
    if (title) {
        drawText(title, rect.x + rect.w / 2, actualY + 42, UI_FONTS.fontTitle, UI_COLORS.uiText, {
            stroke: true,
            strokeColor: UI_COLORS.uiTextDark,
            strokeWidth: 4
        });
    }
    
    // 关闭按钮（右上）
    if (showClose) {
        const closeSize = 34;
        const closeX = rect.x + rect.w - closeSize - 10;
        const closeY = actualY + 10;
        drawIconButton(closeX, closeY, closeSize, null, 'close', 'normal');
    }
    
    // 计算内容区域（标题下方，按钮上方）
    const titleHeight = title ? 60 : 20; // 无标题时减少顶部空间
    const buttonHeight = buttons.length > 0 ? 80 : 0;
    const contentY = actualY + titleHeight;
    const contentH = rect.h - titleHeight - buttonHeight;
    
    const contentRect = {
        x: rect.x + 20,
        y: contentY,
        w: rect.w - 40,
        h: contentH
    };
    
    // 按钮区域
    const buttonRect = buttons.length > 0 ? {
        x: rect.x + 20,
        y: actualY + rect.h - buttonHeight + 10,
        w: rect.w - 40,
        h: buttonHeight - 20
    } : null;
    
    // 绘制按钮
    if (buttonRect && buttons.length > 0) {
        const buttonW = (buttonRect.w - (buttons.length - 1) * 15) / buttons.length;
        buttons.forEach((btn, idx) => {
            const btnX = buttonRect.x + idx * (buttonW + 15);
            const { drawButton } = require('../ui_primitives.js');
            drawButton(btnX, buttonRect.y, buttonW, 50, 'normal', btn.variant || 'primary', {
                text: btn.text
            });
        });
    }
    
    ctx.restore();
    
    return {
        content: contentRect,
        buttons: buttonRect
    };
}

module.exports = {
    drawModalPanel
};
