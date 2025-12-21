/**
 * 🎨 Input Component - 输入框组件
 * Canvas环境下的模拟输入框（用于展示，实际输入需要配合原生input）
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * 绘制输入框组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度（默认44）
 * @param {string} options.value - 输入值
 * @param {string} options.placeholder - 占位符
 * @param {string} options.state - 状态: 'normal' | 'focus' | 'disabled' | 'error'
 * @param {string} options.type - 类型: 'text' | 'password' | 'number'
 * @param {string} options.label - 标签文字
 * @param {string} options.errorText - 错误提示文字
 * @returns {Object} 输入框区域 { x, y, w, h }
 */
function drawInput(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 200,
    h = 44,
    value = '',
    placeholder = '请输入...',
    state = 'normal',
    type = 'text',
    label = '',
    errorText = ''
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
    currentY += 22;
  }

  const inputY = currentY;
  const radius = UI_RADIUS.R_BTN / 2;

  // 背景色
  let bgColor = 'rgba(255, 255, 255, 0.1)';
  let borderColor = UI_COLORS.uiStroke;
  let borderWidth = 2;

  if (state === 'focus') {
    bgColor = 'rgba(255, 255, 255, 0.15)';
    borderColor = UI_COLORS.uiAccent;
    borderWidth = 2;
  } else if (state === 'disabled') {
    bgColor = 'rgba(0, 0, 0, 0.1)';
    borderColor = 'rgba(255, 255, 255, 0.1)';
  } else if (state === 'error') {
    borderColor = UI_COLORS.uiDanger;
    borderWidth = 2;
  }

  // 绘制背景
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, inputY, w, h, radius);
  ctx.fill();

  // 绘制边框
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  ctx.stroke();

  // 绘制输入内容或占位符
  const padding = 16;
  const textY = inputY + h / 2;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `${UI_FONTS.fontBody}px Arial`;

  if (value) {
    ctx.fillStyle = state === 'disabled' ? UI_COLORS.uiTextMuted : UI_COLORS.uiText;
    const displayText = type === 'password' ? '•'.repeat(value.length) : value;
    // 文字裁剪（超出宽度）
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + padding, inputY, w - padding * 2, h);
    ctx.clip();
    ctx.fillText(displayText, x + padding, textY);
    ctx.restore();
  } else if (placeholder) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.fillText(placeholder, x + padding, textY);
  }

  // 绘制聚焦光标（如果处于聚焦状态）
  if (state === 'focus' && value) {
    const textWidth = ctx.measureText(value).width;
    const cursorX = x + padding + textWidth + 2;
    ctx.strokeStyle = UI_COLORS.uiText;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cursorX, textY - 10);
    ctx.lineTo(cursorX, textY + 10);
    ctx.stroke();
  }

  // 绘制错误提示
  if (state === 'error' && errorText) {
    ctx.font = `${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = UI_COLORS.uiDanger;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(errorText, x, inputY + h + 4);
  }

  ctx.restore();

  return { x, y: inputY, w, h };
}

module.exports = {
  drawInput
};
