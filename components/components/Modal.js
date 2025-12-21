/**
 * 🎨 Modal Component - 模态框组件（增强版）
 * 基于现有modal_panel.js的增强版本
 */
const { ctx, screenWidth, screenHeight } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('../../js/ui_theme.js');
const { drawSafe } = require('../../js/utils.js');

/**
 * 模态框管理器
 */
class ModalManager {
  constructor() {
    this.modals = [];
    this.animationProgress = {};
  }

  /**
   * 打开模态框
   * @param {string} id - 模态框ID
   * @param {Object} config - 配置
   */
  open(id, config = {}) {
    if (this.find(id)) {
      return; // 已存在
    }

    this.modals.push({
      id,
      config,
      openTime: Date.now()
    });

    this.animationProgress[id] = 0;
  }

  /**
   * 关闭模态框
   * @param {string} id - 模态框ID
   */
  close(id) {
    this.modals = this.modals.filter(m => m.id !== id);
    delete this.animationProgress[id];
  }

  /**
   * 查找模态框
   * @param {string} id - 模态框ID
   */
  find(id) {
    return this.modals.find(m => m.id === id);
  }

  /**
   * 获取最顶层模态框
   */
  getTop() {
    return this.modals[this.modals.length - 1];
  }

  /**
   * 更新动画进度
   */
  updateAnimation() {
    this.modals.forEach(modal => {
      const elapsed = Date.now() - modal.openTime;
      const duration = 300; // 动画持续时间
      this.animationProgress[modal.id] = Math.min(1, elapsed / duration);
    });
  }

  /**
   * 绘制所有模态框
   */
  draw() {
    this.updateAnimation();
    
    this.modals.forEach((modal, index) => {
      const progress = this.animationProgress[modal.id] || 0;
      const isTop = index === this.modals.length - 1;
      
      drawModal({
        ...modal.config,
        id: modal.id,
        animationProgress: progress,
        isTopMost: isTop
      });
    });
  }
}

/**
 * 绘制模态框
 * @param {Object} options - 配置
 * @param {string} options.id - 模态框ID
 * @param {string} options.title - 标题
 * @param {number} options.width - 宽度（可选，默认86%屏宽）
 * @param {number} options.height - 高度（可选，默认80%屏高）
 * @param {Function} options.renderContent - 内容渲染函数
 * @param {Array} options.buttons - 按钮列表
 * @param {boolean} options.showClose - 是否显示关闭按钮
 * @param {boolean} options.showMask - 是否显示遮罩
 * @param {number} options.animationProgress - 动画进度 (0-1)
 * @param {boolean} options.isTopMost - 是否为最顶层
 * @returns {Object} 模态框信息 { rect, contentRect, closeButtonRect, buttonRects }
 */
function drawModal(options = {}) {
  const {
    id = 'modal',
    title = '',
    width = null,
    height = null,
    renderContent = null,
    buttons = [],
    showClose = true,
    showMask = true,
    animationProgress = 1,
    isTopMost = true,
    theme = 'cream', // 'cream' | 'blue'
    minMarginX = undefined, // 最小左右边距
    minMarginY = undefined, // 最小上下边距
    titleOffsetY = 0,  // 🟢 新增：标题Y轴偏移（像素值，正值向下）
    scrollY = 0  // 🟢 新增：内容区域滚动偏移
  } = options;

  const w = width || Math.floor(screenWidth * 0.86);
  const h = height || Math.floor(screenHeight * 0.80);
  
  // 居中计算（水平和垂直都居中）
  let x = Math.floor((screenWidth - w) / 2);
  let y = Math.floor((screenHeight - h) / 2);
  
  // 如果传入了边距配置，确保满足最小边距要求
  if (minMarginX !== undefined) {
    x = Math.max(minMarginX, x);
    x = Math.min(x, screenWidth - w - minMarginX);
  }
  if (minMarginY !== undefined) {
    y = Math.max(minMarginY, y);
    y = Math.min(y, screenHeight - h - minMarginY);
  }

  ctx.save();

  // 动画效果：淡入 + 向上滑动
  const alpha = animationProgress;
  const offsetY = (1 - animationProgress) * 50;

  ctx.globalAlpha = alpha;

  // 绘制遮罩（🟢 再提升30%透明度）
  if (showMask) {
    ctx.globalAlpha = alpha * 0.676;  // 0.52 * 1.3 = 0.676
    if (theme === 'blue') {
      // 蓝色主题使用深蓝遮罩（再提升30%透明度）
      const overlay = ctx.createLinearGradient(0, 0, 0, screenHeight);
      overlay.addColorStop(0, 'rgba(13, 71, 161, 0.29575)');  // 0.2275 * 1.3 = 0.29575
      overlay.addColorStop(1, 'rgba(13, 71, 161, 0.29575)');
      ctx.fillStyle = overlay;
    } else {
      ctx.fillStyle = UI_COLORS.uiBg;
    }
    ctx.fillRect(0, 0, screenWidth, screenHeight);
    ctx.globalAlpha = alpha;
  }

  const actualY = y + offsetY;
  // 根据设计规范，弹窗圆角应该是 48px
  const radius = theme === 'blue' ? 48 : UI_RADIUS.R_PANEL;

  // 阴影
  const shadow = UI_SHADOWS.shadowSoft;
  ctx.fillStyle = shadow.color;
  ctx.beginPath();
  ctx.roundRect(x + shadow.offsetX, actualY + shadow.offsetY, w, h, radius);
  ctx.fill();

  // 面板渐变背景（🟢 再提升30%透明度）
  const grad = ctx.createLinearGradient(x, actualY, x, actualY + h);
  if (theme === 'blue') {
    // 蓝色主题：浅蓝到深蓝（再提升30%透明度）
    grad.addColorStop(0, 'rgba(179, 229, 252, 0.7774)');  // 0.598 * 1.3 = 0.7774
    grad.addColorStop(1, 'rgba(179, 229, 252, 0.7436)');  // 0.572 * 1.3 = 0.7436
  } else {
    // 奶白主题（使用 ui_theme.js 中已更新的值）
    grad.addColorStop(0, UI_COLORS.uiPanel);
    grad.addColorStop(1, UI_COLORS.uiPanelDark);
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, actualY, w, h, radius);
  ctx.fill();

  // 顶部高光带（🟢 再提升30%透明度）
  ctx.globalAlpha = 0.1859 * alpha;  // 0.143 * 1.3 = 0.1859
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2028)';  // 0.156 * 1.3 = 0.2028
  ctx.beginPath();
  ctx.roundRect(x + 2, actualY + 2, w - 4, Math.max(10, Math.floor(h * 0.10)), radius - 2);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // 边框（🟢 再提升30%透明度）
  if (theme === 'blue') {
    ctx.strokeStyle = 'rgba(79, 195, 247, 0.4225)';  // 0.325 * 1.3 = 0.4225
  } else {
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.4225)';  // 0.325 * 1.3 = 0.4225
  }
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x, actualY, w, h, radius);
  ctx.stroke();
  
  // 内侧描边（🟢 再提升30%透明度）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.54925)';  // 0.4225 * 1.3 = 0.54925
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, actualY + 0.5, w - 1, h - 1, radius);
  ctx.stroke();

  // 绘制标题
  if (title) {
    ctx.font = `bold ${UI_FONTS.fontTitle}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // 🟢 支持标题Y轴偏移
    const titleY = actualY + 42 + titleOffsetY;
    
    // 文字描边
    ctx.strokeStyle = UI_COLORS.uiTextDark;
    ctx.lineWidth = 4;
    ctx.strokeText(title, x + w / 2, titleY);
    ctx.fillText(title, x + w / 2, titleY);
  }

  // 关闭按钮
  let closeButtonRect = null;
  if (showClose) {
    const closeSize = 34;
    const closeX = x + w - closeSize - 10;
    const closeY = actualY + 10;
    
    drawCloseButton(closeX, closeY, closeSize);
    closeButtonRect = { x: closeX, y: closeY, w: closeSize, h: closeSize };
  }

  // 计算内容区域
  const titleHeight = title ? 60 : 20;
  const buttonHeight = buttons.length > 0 ? 80 : 0;
  const contentRect = {
    x: x + 20,
    y: actualY + titleHeight,
    w: w - 40,
    h: h - titleHeight - buttonHeight
  };

  // 🟢 支持内容区域滚动
  const scrollableContentRect = scrollY !== 0 ? {
    ...contentRect,
    scrollY: scrollY
  } : contentRect;

  // 渲染自定义内容
  if (renderContent) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(contentRect.x, contentRect.y, contentRect.w, contentRect.h);
    ctx.clip();
    // 🟢 应用滚动偏移
    if (scrollY !== 0) {
      ctx.translate(0, scrollY);
    }
    renderContent(scrollableContentRect);
    ctx.restore();
  }

  // 绘制底部按钮
  const buttonRects = [];
  if (buttons.length > 0) {
    const buttonY = actualY + h - buttonHeight + 10;
    const buttonGap = 15;
    const buttonW = (w - 40 - (buttons.length - 1) * buttonGap) / buttons.length;
    const buttonH = 50;

    buttons.forEach((button, index) => {
      const btnX = x + 20 + index * (buttonW + buttonGap);
      
      // 使用Button组件绘制
      const { drawButton } = require('./Button.js');
      drawButton({
        x: btnX,
        y: buttonY,
        w: buttonW,
        h: buttonH,
        text: button.text || 'Button',
        variant: button.variant || 'primary',
        state: button.state || 'normal'
      });

      buttonRects.push({
        button,
        rect: { x: btnX, y: buttonY, w: buttonW, h: buttonH }
      });
    });
  }

  ctx.restore();

  return {
    rect: { x, y: actualY, w, h },
    contentRect,
    closeButtonRect,
    buttonRects
  };
}

/**
 * 绘制关闭按钮
 */
function drawCloseButton(x, y, size) {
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

  // 边框
  ctx.strokeStyle = UI_COLORS.uiStroke;
  ctx.lineWidth = 1;
  ctx.stroke();

  // X图标
  ctx.strokeStyle = UI_COLORS.uiText;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const iconSize = size * 0.4;
  ctx.beginPath();
  ctx.moveTo(cx - iconSize / 2, cy - iconSize / 2);
  ctx.lineTo(cx + iconSize / 2, cy + iconSize / 2);
  ctx.moveTo(cx + iconSize / 2, cy - iconSize / 2);
  ctx.lineTo(cx - iconSize / 2, cy + iconSize / 2);
  ctx.stroke();

  ctx.restore();
}

// 创建全局模态框管理器实例
const modalManager = new ModalManager();

module.exports = {
  drawModal,
  ModalManager,
  modalManager
};
