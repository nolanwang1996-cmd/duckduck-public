/**
 * 🎨 Badge Component - 徽章组件（增强版）
 * 用于标记和计数
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * 绘制徽章组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {string} options.text - 徽章文字
 * @param {string} options.variant - 样式: 'default' | 'success' | 'danger' | 'warning' | 'info'
 * @param {string} options.size - 尺寸: 'small' | 'medium' | 'large'
 * @param {boolean} options.dot - 是否仅显示圆点
 * @returns {Object} 徽章区域 { x, y, w, h }
 */
function drawBadge(options = {}) {
  const {
    x = 0,
    y = 0,
    text = '1',
    variant = 'default',
    size = 'medium',
    dot = false
  } = options;

  ctx.save();

  // 尺寸预设
  const sizeMap = {
    small: { fontSize: 10, height: 16, padding: 6 },
    medium: { fontSize: 12, height: 20, padding: 8 },
    large: { fontSize: 14, height: 24, padding: 10 }
  };

  const sizeConfig = sizeMap[size] || sizeMap.medium;

  // 颜色方案
  let bgColor, textColor;
  switch (variant) {
    case 'success':
      bgColor = '#4CAF50';
      textColor = '#FFFFFF';
      break;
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
    default:
      bgColor = '#FFD54F';
      textColor = '#3E2723';
  }

  // 仅圆点模式
  if (dot) {
    const dotRadius = sizeConfig.height / 2;
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.arc(x + dotRadius, y + dotRadius, dotRadius, 0, Math.PI * 2);
    ctx.fill();
    
    // 边框
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
    return { x, y, w: dotRadius * 2, h: dotRadius * 2 };
  }

  // 计算尺寸
  ctx.font = `bold ${sizeConfig.fontSize}px Arial`;
  const textWidth = ctx.measureText(text).width;
  const badgeW = Math.max(sizeConfig.height, textWidth + sizeConfig.padding);
  const badgeH = sizeConfig.height;
  const radius = badgeH / 2;

  // 渐变背景
  const grad = ctx.createLinearGradient(x, y, x, y + badgeH);
  grad.addColorStop(0, bgColor);
  grad.addColorStop(1, adjustBrightness(bgColor, -20));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, badgeW, badgeH, radius);
  ctx.fill();

  // 边框
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 文字
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(text, x + badgeW / 2, y + badgeH / 2);

  ctx.restore();

  return { x, y, w: badgeW, h: badgeH };
}

/**
 * 绘制带徽章的组件（如图标+徽章）
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.size - 主元素尺寸
 * @param {Function} options.drawContent - 绘制主内容的函数
 * @param {Object} options.badge - 徽章配置
 * @param {string} options.badgePosition - 徽章位置: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
 */
function drawWithBadge(options = {}) {
  const {
    x = 0,
    y = 0,
    size = 48,
    drawContent = null,
    badge = {},
    badgePosition = 'top-right'
  } = options;

  ctx.save();

  // 绘制主内容
  if (drawContent) {
    drawContent(x, y, size);
  }

  // 计算徽章位置
  let badgeX, badgeY;
  const badgeOffset = badge.dot ? 4 : 8;

  switch (badgePosition) {
    case 'top-left':
      badgeX = x - badgeOffset;
      badgeY = y - badgeOffset;
      break;
    case 'bottom-right':
      badgeX = x + size - badgeOffset;
      badgeY = y + size - badgeOffset;
      break;
    case 'bottom-left':
      badgeX = x - badgeOffset;
      badgeY = y + size - badgeOffset;
      break;
    default: // top-right
      badgeX = x + size - badgeOffset;
      badgeY = y - badgeOffset;
  }

  // 绘制徽章
  drawBadge({
    ...badge,
    x: badgeX,
    y: badgeY
  });

  ctx.restore();
}

/**
 * 调整颜色亮度
 */
function adjustBrightness(color, amount) {
  // 简化版本，仅处理十六进制颜色
  const hex = color.replace('#', '');
  const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

module.exports = {
  drawBadge,
  drawWithBadge
};
