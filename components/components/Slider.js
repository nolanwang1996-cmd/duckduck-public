/**
 * 🎨 Slider Component - 滑块组件（增强版）
 * 用于数值选择和调节
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * 绘制滑块组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 滑块高度（默认8，滑块总高度会更大）
 * @param {number} options.value - 当前值（0-100）
 * @param {string} options.label - 标签文字
 * @param {boolean} options.showValue - 是否显示数值
 * @param {string} options.unit - 单位（如 '%', 'px' 等）
 * @param {string} options.state - 状态: 'normal' | 'hover' | 'dragging' | 'disabled'
 * @param {string} options.color - 滑块颜色
 * @returns {Object} 滑块区域 { x, y, w, h, trackRect, thumbRect }
 */
function drawSlider(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 200,
    h = 8,
    value = 50,
    label = '',
    showValue = true,
    unit = '%',
    state = 'normal',
    color = UI_COLORS.uiAccent
  } = options;

  ctx.save();

  let currentY = y;

  // 绘制标签
  if (label) {
    ctx.font = `${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x, currentY);
    currentY += 20;
  }

  const trackY = currentY + 12; // 给滑块留出空间
  const trackHeight = h;
  const thumbSize = 20;
  const thumbRadius = thumbSize / 2;

  // 确保value在0-100范围内
  const clampedValue = Math.max(0, Math.min(100, value));
  const thumbX = x + (w * clampedValue) / 100;

  // 轨道矩形
  const trackRect = {
    x,
    y: trackY,
    w,
    h: trackHeight
  };

  // 滑块矩形
  const thumbRect = {
    x: thumbX - thumbRadius,
    y: trackY - (thumbSize - trackHeight) / 2,
    w: thumbSize,
    h: thumbSize
  };

  const disabled = state === 'disabled';

  // 绘制轨道背景
  ctx.fillStyle = disabled ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(x, trackY, w, trackHeight, trackHeight / 2);
  ctx.fill();

  // 绘制轨道边框
  ctx.strokeStyle = disabled ? 'rgba(255, 255, 255, 0.05)' : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 绘制已填充部分
  if (clampedValue > 0) {
    const filledWidth = (w * clampedValue) / 100;
    const grad = ctx.createLinearGradient(x, trackY, x + filledWidth, trackY);
    grad.addColorStop(0, disabled ? 'rgba(76, 175, 80, 0.3)' : color);
    grad.addColorStop(1, disabled ? 'rgba(76, 175, 80, 0.3)' : adjustBrightness(color, -20));
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, trackY, Math.max(trackHeight, filledWidth), trackHeight, trackHeight / 2);
    ctx.fill();
  }

  // 绘制滑块
  const thumbColor = disabled ? 'rgba(255, 255, 255, 0.3)' : '#FFFFFF';
  const thumbScale = state === 'dragging' ? 1.15 : (state === 'hover' ? 1.1 : 1);
  const actualThumbSize = thumbSize * thumbScale;
  const actualThumbRadius = actualThumbSize / 2;

  // 滑块阴影
  if (!disabled) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = state === 'dragging' ? 8 : 4;
    ctx.shadowOffsetY = 2;
  }

  ctx.fillStyle = thumbColor;
  ctx.beginPath();
  ctx.arc(
    thumbX,
    trackY + trackHeight / 2,
    actualThumbRadius,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 重置阴影
  ctx.shadowColor = 'transparent';

  // 滑块边框
  if (!disabled) {
    ctx.strokeStyle = state === 'dragging' ? color : 'rgba(0, 0, 0, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 绘制数值
  if (showValue) {
    const valueText = `${Math.round(clampedValue)}${unit}`;
    ctx.font = `bold ${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = disabled ? UI_COLORS.uiTextMuted : UI_COLORS.uiText;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    
    // 如果有标签，显示在标签右侧；否则显示在滑块右侧
    const valueX = label ? x + w : x + w;
    const valueY = label ? y : currentY;
    
    ctx.fillText(valueText, valueX, valueY);
  }

  ctx.restore();

  return {
    x,
    y,
    w,
    h: thumbRect.y + thumbRect.h - y,
    trackRect,
    thumbRect
  };
}

/**
 * 检测点是否在滑块上
 * @param {number} px - 点击X坐标
 * @param {number} py - 点击Y坐标
 * @param {Object} sliderInfo - 滑块信息
 * @returns {boolean}
 */
function isPointOnSlider(px, py, sliderInfo) {
  const { trackRect } = sliderInfo;
  // 扩大点击区域，方便触摸
  const expandedY = trackRect.y - 10;
  const expandedH = trackRect.h + 20;
  
  return (
    px >= trackRect.x &&
    px <= trackRect.x + trackRect.w &&
    py >= expandedY &&
    py <= expandedY + expandedH
  );
}

/**
 * 根据点击位置计算滑块值
 * @param {number} px - 点击X坐标
 * @param {Object} sliderInfo - 滑块信息
 * @returns {number} 值（0-100）
 */
function getSliderValueFromPosition(px, sliderInfo) {
  const { trackRect } = sliderInfo;
  const relativeX = px - trackRect.x;
  const percentage = (relativeX / trackRect.w) * 100;
  return Math.max(0, Math.min(100, percentage));
}

/**
 * 调整颜色亮度
 */
function adjustBrightness(color, amount) {
  if (color.startsWith('rgba') || color.startsWith('rgb')) {
    return color; // 简化处理
  }
  
  const hex = color.replace('#', '');
  const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
  const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
  const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

module.exports = {
  drawSlider,
  isPointOnSlider,
  getSliderValueFromPosition
};
