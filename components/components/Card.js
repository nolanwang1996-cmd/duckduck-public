/**
 * 🎨 Card Component - 卡片组件
 * 用于展示内容的容器卡片
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * 绘制卡片组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度
 * @param {string} options.title - 标题
 * @param {string} options.subtitle - 副标题
 * @param {Image} options.image - 头部图片
 * @param {number} options.imageHeight - 图片高度
 * @param {boolean} options.hoverable - 是否可悬停
 * @param {string} options.state - 状态: 'normal' | 'hover' | 'selected'
 * @param {boolean} options.showShadow - 是否显示阴影
 * @returns {Object} 卡片区域 { x, y, w, h, contentRect }
 */
function drawCard(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 200,
    h = 150,
    title = '',
    subtitle = '',
    image = null,
    imageHeight = 100,
    hoverable = false,
    state = 'normal',
    showShadow = true
  } = options;

  ctx.save();

  const radius = UI_RADIUS.R_PANEL;

  // 悬停状态：轻微提升
  const offsetY = state === 'hover' && hoverable ? -2 : 0;
  const actualY = y + offsetY;

  // 阴影
  if (showShadow) {
    const shadow = state === 'hover' ? UI_SHADOWS.shadowHeavy : UI_SHADOWS.shadowSoft;
    ctx.fillStyle = shadow.color;
    ctx.beginPath();
    ctx.roundRect(
      x + shadow.offsetX,
      actualY + shadow.offsetY,
      w,
      h,
      radius
    );
    ctx.fill();
  }

  // 卡片背景
  const grad = ctx.createLinearGradient(x, actualY, x, actualY + h);
  if (state === 'selected') {
    grad.addColorStop(0, 'rgba(76, 175, 80, 0.2)');
    grad.addColorStop(1, 'rgba(76, 175, 80, 0.05)');
  } else {
    grad.addColorStop(0, UI_COLORS.uiPanel);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
  }
  
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, actualY, w, h, radius);
  ctx.fill();

  // 边框
  ctx.strokeStyle = state === 'selected' ? UI_COLORS.uiAccent : UI_COLORS.uiStroke;
  ctx.lineWidth = state === 'selected' ? 2 : 1;
  ctx.stroke();

  // 顶部高光
  ctx.globalAlpha = 0.15;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.roundRect(x + 2, actualY + 2, w - 4, Math.floor(h * 0.08), radius - 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  let contentY = actualY + 12;

  // 绘制图片
  if (image && image.complete) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 2, actualY + 2, w - 4, imageHeight, radius - 2);
    ctx.clip();
    ctx.drawImage(image, x + 2, actualY + 2, w - 4, imageHeight);
    ctx.restore();
    contentY = actualY + imageHeight + 12;
  }

  // 内容区域
  const contentRect = {
    x: x + 12,
    y: contentY,
    w: w - 24,
    h: h - (contentY - actualY) - 12
  };

  // 绘制标题
  if (title) {
    ctx.font = `bold ${UI_FONTS.fontBody}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    // 文字裁剪
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentRect.x, contentRect.y, contentRect.w, contentRect.h);
    ctx.clip();
    ctx.fillText(title, contentRect.x, contentRect.y);
    ctx.restore();
  }

  // 绘制副标题
  if (subtitle) {
    ctx.font = `${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = UI_COLORS.uiTextMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    const subtitleY = contentRect.y + (title ? 24 : 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentRect.x, subtitleY, contentRect.w, contentRect.h);
    ctx.clip();
    ctx.fillText(subtitle, contentRect.x, subtitleY);
    ctx.restore();
  }

  ctx.restore();

  return {
    x,
    y: actualY,
    w,
    h,
    contentRect
  };
}

module.exports = {
  drawCard
};
