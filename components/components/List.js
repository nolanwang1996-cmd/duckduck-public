/**
 * 🎨 List Component - 列表组件
 * 滚动列表和列表项
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_FONTS } = require('../../js/ui_theme.js');
const { drawSafe } = require('../../js/utils.js');

/**
 * 绘制列表项
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度（默认60）
 * @param {string} options.title - 标题
 * @param {string} options.subtitle - 副标题
 * @param {Image} options.icon - 图标
 * @param {string} options.rightText - 右侧文字
 * @param {string} options.state - 状态: 'normal' | 'hover' | 'selected'
 * @param {boolean} options.showDivider - 是否显示分割线
 * @returns {Object} 列表项区域 { x, y, w, h }
 */
function drawListItem(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 300,
    h = 60,
    title = '',
    subtitle = '',
    icon = null,
    rightText = '',
    state = 'normal',
    showDivider = true
  } = options;

  ctx.save();

  // 背景
  if (state === 'hover') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, w, h);
  } else if (state === 'selected') {
    ctx.fillStyle = 'rgba(76, 175, 80, 0.15)';
    ctx.fillRect(x, y, w, h);
  }

  const padding = 12;
  const iconSize = 36;
  let currentX = x + padding;

  // 绘制图标
  if (icon && icon.complete) {
    const iconY = y + (h - iconSize) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(currentX + iconSize / 2, iconY + iconSize / 2, iconSize / 2, 0, Math.PI * 2);
    ctx.clip();
    drawSafe(icon, currentX, iconY, iconSize, iconSize);
    ctx.restore();
    currentX += iconSize + 12;
  }

  // 文字区域宽度
  const textWidth = w - (currentX - x) - padding - (rightText ? 60 : 0);

  // 绘制标题
  if (title) {
    ctx.font = `${UI_FONTS.fontBody}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.textAlign = 'left';
    ctx.textBaseline = subtitle ? 'bottom' : 'middle';
    
    const titleY = subtitle ? y + h / 2 - 2 : y + h / 2;
    
    ctx.save();
    ctx.beginPath();
    ctx.rect(currentX, y, textWidth, h);
    ctx.clip();
    ctx.fillText(title, currentX, titleY);
    ctx.restore();
  }

  // 绘制副标题
  if (subtitle) {
    ctx.font = `${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = UI_COLORS.uiTextMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    ctx.save();
    ctx.beginPath();
    ctx.rect(currentX, y, textWidth, h);
    ctx.clip();
    ctx.fillText(subtitle, currentX, y + h / 2 + 2);
    ctx.restore();
  }

  // 绘制右侧文字
  if (rightText) {
    ctx.font = `${UI_FONTS.fontSmall}px Arial`;
    ctx.fillStyle = UI_COLORS.uiTextMuted;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(rightText, x + w - padding, y + h / 2);
  }

  // 绘制分割线
  if (showDivider) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + padding, y + h);
    ctx.lineTo(x + w - padding, y + h);
    ctx.stroke();
  }

  ctx.restore();

  return { x, y, w, h };
}

/**
 * 绘制滚动列表容器
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度
 * @param {Array} options.items - 列表项数据
 * @param {number} options.itemHeight - 单项高度
 * @param {number} options.scrollOffset - 滚动偏移量
 * @param {Function} options.renderItem - 渲染函数 (item, index, x, y, w, h) => void
 * @returns {Object} 列表区域 { x, y, w, h, visibleItems }
 */
function drawScrollList(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 300,
    h = 400,
    items = [],
    itemHeight = 60,
    scrollOffset = 0,
    renderItem = null
  } = options;

  ctx.save();

  // 绘制容器背景
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, UI_RADIUS.R_PANEL / 2);
  ctx.fill();

  // 边框
  ctx.strokeStyle = UI_COLORS.uiStroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 裁剪区域（只显示容器内的内容）
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, UI_RADIUS.R_PANEL / 2);
  ctx.clip();

  // 计算可见范围
  const totalHeight = items.length * itemHeight;
  const clampedScrollOffset = Math.max(0, Math.min(totalHeight - h, scrollOffset));
  const startIndex = Math.floor(clampedScrollOffset / itemHeight);
  const endIndex = Math.min(items.length, Math.ceil((clampedScrollOffset + h) / itemHeight) + 1);

  const visibleItems = [];

  // 绘制可见的列表项
  for (let i = startIndex; i < endIndex; i++) {
    const item = items[i];
    const itemY = y + i * itemHeight - clampedScrollOffset;
    
    if (renderItem) {
      renderItem(item, i, x, itemY, w, itemHeight);
    } else {
      // 默认渲染
      drawListItem({
        x,
        y: itemY,
        w,
        h: itemHeight,
        title: item.title || '',
        subtitle: item.subtitle || '',
        icon: item.icon || null,
        rightText: item.rightText || '',
        state: item.state || 'normal',
        showDivider: i < items.length - 1
      });
    }

    visibleItems.push({
      item,
      index: i,
      rect: { x, y: itemY, w, h: itemHeight }
    });
  }

  ctx.restore();

  // 绘制滚动条（如果需要）
  if (totalHeight > h) {
    const scrollbarWidth = 4;
    const scrollbarHeight = Math.max(20, (h / totalHeight) * h);
    const scrollbarY = y + (clampedScrollOffset / totalHeight) * h;
    const scrollbarX = x + w - scrollbarWidth - 2;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.roundRect(scrollbarX, scrollbarY, scrollbarWidth, scrollbarHeight, scrollbarWidth / 2);
    ctx.fill();
  }

  ctx.restore();

  return {
    x,
    y,
    w,
    h,
    visibleItems,
    scrollOffset: clampedScrollOffset,
    maxScroll: Math.max(0, totalHeight - h)
  };
}

module.exports = {
  drawListItem,
  drawScrollList
};
