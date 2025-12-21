/**
 * 🎨 Button Component - 增强版按钮组件
 * 提供多种样式和状态的按钮组件
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('../../js/ui_theme.js');
const { drawSafe } = require('../../js/utils.js');

/**
 * 绘制按钮组件
 * @param {Object} options - 按钮配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度
 * @param {string} options.text - 按钮文字
 * @param {string} options.variant - 变体: 'primary' | 'secondary' | 'danger' | 'ghost' | 'text'
 * @param {string} options.state - 状态: 'normal' | 'hover' | 'pressed' | 'disabled'
 * @param {Image} options.icon - 可选图标
 * @param {string} options.iconPosition - 图标位置: 'left' | 'right'
 * @param {number} options.radius - 自定义圆角
 * @param {string} options.size - 尺寸: 'small' | 'medium' | 'large'
 * @returns {Object} 按钮区域信息 { x, y, w, h }
 */
function drawButton(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 120,
    h = 44,
    text = 'Button',
    variant = 'primary',
    state = 'normal',
    icon = null,
    iconPosition = 'left',
    radius = null,
    size = 'medium',
    fontSize = null,  // 自定义字号（如果提供则覆盖 size 预设）
    bgColorTop = null,    // 🟢 新增：自定义背景顶部颜色
    bgColorBottom = null, // 🟢 新增：自定义背景底部颜色
    textColor = null      // 🟢 新增：自定义文字颜色
  } = options;

  // 尺寸预设
  const sizeMap = {
    small: { h: 32, fontSize: UI_FONTS.fontSmall, padding: 12 },
    medium: { h: 44, fontSize: UI_FONTS.fontBody, padding: 16 },
    large: { h: 56, fontSize: UI_FONTS.fontTitle, padding: 20 }
  };
  
  const sizeConfig = sizeMap[size] || sizeMap.medium;
  const actualH = h || sizeConfig.h;
  const actualFontSize = fontSize !== null ? fontSize : sizeConfig.fontSize;

  ctx.save();

  // 根据状态和变体选择颜色方案
  let colorScheme;
  if (state === 'disabled') {
    colorScheme = UI_COLORS.btnDisabled;
  } else {
    switch (variant) {
      case 'danger':
        colorScheme = UI_COLORS.btnDanger;
        break;
      case 'secondary':
        colorScheme = UI_COLORS.btnSecondary;
        break;
      case 'ghost':
      case 'text':
        colorScheme = {
          gradTop: 'transparent',
          gradMid: 'transparent',
          gradBot: 'transparent',
          text: UI_COLORS.uiText
        };
        break;
      default:
        colorScheme = UI_COLORS.btnPrimary;
    }
  }

  // 按下状态：轻微缩放
  const scale = state === 'pressed' ? 0.96 : 1;
  const actualW = w * scale;
  const actualX = x + (w - actualW) / 2;
  const actualY = y + (actualH * (1 - scale)) / 2;
  const actualRadius = radius !== null ? radius : Math.min(UI_RADIUS.R_BTN, actualH / 2);

  // 绘制阴影（非ghost/text样式）
  if (variant !== 'ghost' && variant !== 'text' && state !== 'disabled') {
    const shadow = UI_SHADOWS.shadowHeavy;
    ctx.fillStyle = shadow.color;
    ctx.beginPath();
    ctx.roundRect(
      actualX + shadow.offsetX,
      actualY + shadow.offsetY,
      actualW,
      actualH,
      actualRadius
    );
    ctx.fill();
  }

  // 绘制按钮主体
  if (variant !== 'ghost' && variant !== 'text') {
    const grad = ctx.createLinearGradient(actualX, actualY, actualX, actualY + actualH);
    // 🟢 支持自定义颜色
    if (bgColorTop && bgColorBottom) {
      grad.addColorStop(0, bgColorTop);
      grad.addColorStop(0.5, bgColorTop); // 中间使用顶部颜色
      grad.addColorStop(1, bgColorBottom);
    } else {
      grad.addColorStop(0, colorScheme.gradTop);
      grad.addColorStop(0.5, colorScheme.gradMid);
      grad.addColorStop(1, colorScheme.gradBot);
    }
    ctx.fillStyle = grad;

    if (state === 'pressed') {
      ctx.globalAlpha = 0.85;
    } else if (state === 'hover') {
      ctx.globalAlpha = 1.1;
    }

    ctx.beginPath();
    ctx.roundRect(actualX, actualY, actualW, actualH, actualRadius);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 底缘暗边
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(actualX + 1, actualY + 1, actualW - 2, actualH - 2, actualRadius);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (variant === 'ghost') {
    // Ghost 样式：仅边框
    ctx.strokeStyle = state === 'hover' ? UI_COLORS.uiAccent : UI_COLORS.uiStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(actualX, actualY, actualW, actualH, actualRadius);
    ctx.stroke();
  }

  // 绘制内容（图标 + 文字）
  const hasIcon = icon && icon.complete;
  const iconSize = hasIcon ? Math.min(24, Math.floor(actualH * 0.5)) : 0;
  const contentY = actualY + actualH / 2;
  
  let textX;
  if (hasIcon) {
    ctx.font = `bold ${actualFontSize}px Arial`;
    const textWidth = text ? ctx.measureText(text).width : 0;
    const totalContentWidth = iconSize + (text ? 8 : 0) + textWidth;
    const startX = actualX + (actualW - totalContentWidth) / 2;
    
    if (iconPosition === 'left') {
      // 图标在左
      drawSafe(icon, startX, contentY - iconSize / 2, iconSize, iconSize);
      textX = startX + iconSize + 8;
    } else {
      // 图标在右
      textX = startX;
      drawSafe(icon, startX + textWidth + 8, contentY - iconSize / 2, iconSize, iconSize);
    }
  } else {
    textX = actualX + actualW / 2;
  }

  // 绘制文字
  if (text) {
    ctx.textAlign = hasIcon && iconPosition === 'left' ? 'left' : 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${actualFontSize}px Arial`;
    // 🟢 支持自定义文字颜色
    ctx.fillStyle = textColor || colorScheme.text || UI_COLORS.uiText;
    
    // 文字描边（增强可读性）- danger variant 不使用描边
    if (variant !== 'text' && variant !== 'danger') {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 3;
      ctx.strokeText(text, textX, contentY);
    }
    
    ctx.fillText(text, textX, contentY);
  }

  ctx.restore();

  return { x: actualX, y: actualY, w: actualW, h: actualH };
}

/**
 * 检测点是否在按钮内
 * @param {number} px - 点击X坐标
 * @param {number} py - 点击Y坐标
 * @param {Object} buttonRect - 按钮区域
 * @returns {boolean}
 */
function isPointInButton(px, py, buttonRect) {
  return (
    px >= buttonRect.x &&
    px <= buttonRect.x + buttonRect.w &&
    py >= buttonRect.y &&
    py <= buttonRect.y + buttonRect.h
  );
}

module.exports = {
  drawButton,
  isPointInButton
};
