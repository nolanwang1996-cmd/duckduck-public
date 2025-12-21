/**
 * 🎨 Toast Component - Toast提示组件
 * 显示临时消息提示
 */
const { ctx } = require('../../js/env.js');
const { UI_COLORS, UI_RADIUS, UI_SHADOWS, UI_FONTS } = require('../../js/ui_theme.js');

/**
 * Toast管理器
 */
class ToastManager {
  constructor() {
    this.toasts = [];
  }

  /**
   * 显示Toast
   * @param {string} message - 消息文字
   * @param {string} type - 类型: 'success' | 'error' | 'warning' | 'info'
   * @param {number} duration - 持续时间（毫秒）
   */
  show(message, type = 'info', duration = 3000) {
    const toast = {
      id: Date.now(),
      message,
      type,
      duration,
      startTime: Date.now(),
      alpha: 0
    };
    this.toasts.push(toast);
    
    // 自动移除
    setTimeout(() => {
      this.remove(toast.id);
    }, duration);
  }

  remove(id) {
    this.toasts = this.toasts.filter(t => t.id !== id);
  }

  /**
   * 更新并绘制所有Toast
   * @param {number} screenWidth - 屏幕宽度
   * @param {number} screenHeight - 屏幕高度
   */
  draw(screenWidth, screenHeight) {
    const now = Date.now();
    const toastHeight = 50;
    const toastWidth = Math.min(300, screenWidth - 40);
    const spacing = 10;

    ctx.save();

    this.toasts.forEach((toast, index) => {
      const elapsed = now - toast.startTime;
      const remaining = toast.duration - elapsed;

      // 淡入淡出动画
      if (elapsed < 300) {
        toast.alpha = elapsed / 300;
      } else if (remaining < 300) {
        toast.alpha = remaining / 300;
      } else {
        toast.alpha = 1;
      }

      // 位置计算（从顶部堆叠）
      const y = 60 + index * (toastHeight + spacing);
      const x = (screenWidth - toastWidth) / 2;

      drawToast({
        x,
        y,
        w: toastWidth,
        h: toastHeight,
        message: toast.message,
        type: toast.type,
        alpha: toast.alpha
      });
    });

    ctx.restore();
  }
}

/**
 * 绘制Toast组件
 * @param {Object} options - 配置
 * @param {number} options.x - X坐标
 * @param {number} options.y - Y坐标
 * @param {number} options.w - 宽度
 * @param {number} options.h - 高度
 * @param {string} options.message - 消息文字
 * @param {string} options.type - 类型: 'success' | 'error' | 'warning' | 'info'
 * @param {number} options.alpha - 透明度
 */
function drawToast(options = {}) {
  const {
    x = 0,
    y = 0,
    w = 300,
    h = 50,
    message = '',
    type = 'info',
    alpha = 1
  } = options;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 根据类型选择颜色
  let bgColor, iconColor;
  switch (type) {
    case 'success':
      bgColor = 'rgba(76, 175, 80, 0.95)';
      iconColor = '#FFFFFF';
      break;
    case 'error':
      bgColor = 'rgba(229, 57, 53, 0.95)';
      iconColor = '#FFFFFF';
      break;
    case 'warning':
      bgColor = 'rgba(255, 152, 0, 0.95)';
      iconColor = '#FFFFFF';
      break;
    default:
      bgColor = 'rgba(33, 150, 243, 0.95)';
      iconColor = '#FFFFFF';
  }

  const radius = UI_RADIUS.R_PANEL / 2;

  // 阴影
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;

  // 背景
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();

  // 重置阴影
  ctx.shadowColor = 'transparent';

  // 边框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 绘制图标
  const iconSize = 24;
  const iconX = x + 16;
  const iconY = y + (h - iconSize) / 2;

  ctx.fillStyle = iconColor;
  ctx.font = `bold ${iconSize}px Arial`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let icon = '';
  switch (type) {
    case 'success':
      icon = '✓';
      break;
    case 'error':
      icon = '✕';
      break;
    case 'warning':
      icon = '⚠';
      break;
    default:
      icon = 'ℹ';
  }
  ctx.fillText(icon, iconX, iconY + iconSize / 2);

  // 绘制消息文字
  ctx.font = `${UI_FONTS.fontBody}px Arial`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // 文字裁剪
  ctx.save();
  ctx.beginPath();
  ctx.rect(iconX + iconSize + 12, y, w - iconX - iconSize - 28, h);
  ctx.clip();
  ctx.fillText(message, iconX + iconSize + 12, y + h / 2);
  ctx.restore();

  ctx.restore();
}

// 创建全局Toast管理器实例
const toastManager = new ToastManager();

module.exports = {
  drawToast,
  ToastManager,
  toastManager
};
