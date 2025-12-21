/**
 * 🎨 Tabs Component - 标签页组件
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * 绘制标签页组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 总宽度
 * @param {number} options.h - 标签高度（默认40）
 * @param {Array} options.tabs - 标签数组 [{ label, value, icon }]
 * @param {string} options.activeTab - 当前激活的标签值
 * @param {string} options.variant - 样式: 'default' | 'pills' | 'underline'
 * @returns {Object} 标签页区域 { x, y, w, h, tabRects }
 */
function drawTabs(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 400,
    h = 40,
    tabs = [],
    activeTab = null,
    variant = 'default',
    fontSize = null,
    gap = 0,
    activeColorTop = null,  // 自定义选中标签顶部颜色
    activeColorBottom = null, // 自定义选中标签底部颜色
    activeTextColor = null,   // 自定义选中标签文字颜色
    inactiveTextColor = null // 🟢 [修复] 自定义未选中标签文字颜色
  } = options;

  ctx.save();

  if (tabs.length === 0) {
    ctx.restore();
    return { x, y, w, h, tabRects: [] };
  }

  // 计算标签宽度（考虑 gap）
  const totalGap = gap * (tabs.length - 1);
  const tabWidth = (w - totalGap) / tabs.length;
  const tabRects = [];

  tabs.forEach((tab, index) => {
    const tabX = x + index * (tabWidth + gap);
    const isActive = tab.value === activeTab;

    // 根据样式绘制不同的标签
    if (variant === 'pills') {
      drawPillTab(tabX, y, tabWidth, h, tab, isActive, fontSize, activeColorTop, activeColorBottom, activeTextColor, inactiveTextColor);
    } else if (variant === 'underline') {
      drawUnderlineTab(tabX, y, tabWidth, h, tab, isActive, fontSize, inactiveTextColor);
    } else {
      drawDefaultTab(tabX, y, tabWidth, h, tab, isActive, fontSize, inactiveTextColor);
    }

    tabRects.push({
      tab,
      rect: { x: tabX, y, w: tabWidth, h }
    });
  });

  ctx.restore();

  return { x, y, w, h, tabRects };
}

/**
 * 绘制默认样式标签
 */
function drawDefaultTab(x, y, w, h, tab, isActive, fontSize = null, inactiveTextColor = null) {
  ctx.save();

  const radius = UI_RADIUS.R_BTN / 2;
  const textSize = fontSize || UI_FONTS.fontBody;

  // 背景
  if (isActive) {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, UI_COLORS.btnPrimary.gradTop);
    grad.addColorStop(1, UI_COLORS.btnPrimary.gradBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, w - 4, h - 4, radius);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  }

  // 文字
  ctx.font = `${isActive ? 'bold' : 'normal'} ${textSize}px Arial`;
  // 🟢 [修复] 如果提供了自定义未选中文字颜色，使用自定义颜色
  if (!isActive && inactiveTextColor) {
    ctx.fillStyle = inactiveTextColor;
  } else {
    ctx.fillStyle = isActive ? UI_COLORS.uiText : UI_COLORS.uiTextMuted;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tab.label, x + w / 2, y + h / 2);

  ctx.restore();
}

/**
 * 绘制药丸样式标签
 */
function drawPillTab(x, y, w, h, tab, isActive, fontSize = null, activeColorTop = null, activeColorBottom = null, activeTextColor = null, inactiveTextColor = null) {
  ctx.save();

  const padding = 4;
  const pillX = x + padding;
  const pillY = y + padding;
  const pillW = w - padding * 2;
  const pillH = h - padding * 2;
  const radius = pillH / 2;
  const textSize = fontSize || UI_FONTS.fontBody;

  // 背景
  if (isActive) {
    const grad = ctx.createLinearGradient(pillX, pillY, pillX, pillY + pillH);
    // 如果提供了自定义颜色，使用自定义颜色；否则使用默认的 btnPrimary 颜色
    grad.addColorStop(0, activeColorTop || UI_COLORS.btnPrimary.gradTop);
    grad.addColorStop(1, activeColorBottom || UI_COLORS.btnPrimary.gradBot);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  }

  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, radius);
  ctx.fill();

  // 边框
  if (!isActive) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 文字
  ctx.font = `${isActive ? 'bold' : 'normal'} ${textSize}px Arial`;
  // 🟢 [修复] 如果提供了自定义文字颜色，使用自定义颜色；否则使用默认颜色
  if (isActive && activeTextColor) {
    ctx.fillStyle = activeTextColor;
  } else if (!isActive && inactiveTextColor) {
    ctx.fillStyle = inactiveTextColor; // 未选中状态使用自定义颜色
  } else {
    ctx.fillStyle = isActive ? UI_COLORS.uiText : UI_COLORS.uiTextMuted;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tab.label, x + w / 2, y + h / 2);

  ctx.restore();
}

/**
 * 绘制下划线样式标签
 */
function drawUnderlineTab(x, y, w, h, tab, isActive, fontSize = null, inactiveTextColor = null) {
  ctx.save();

  const textSize = fontSize || UI_FONTS.fontBody;

  // 文字
  ctx.font = `${isActive ? 'bold' : 'normal'} ${textSize}px Arial`;
  // 🟢 [修复] 如果提供了自定义未选中文字颜色，使用自定义颜色
  if (!isActive && inactiveTextColor) {
    ctx.fillStyle = inactiveTextColor;
  } else {
    ctx.fillStyle = isActive ? UI_COLORS.uiText : UI_COLORS.uiTextMuted;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tab.label, x + w / 2, y + h / 2);

  // 下划线
  if (isActive) {
    ctx.strokeStyle = UI_COLORS.uiAccent;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, y + h - 4);
    ctx.lineTo(x + w * 0.8, y + h - 4);
    ctx.stroke();
  }

  ctx.restore();
}

module.exports = {
  drawTabs
};
