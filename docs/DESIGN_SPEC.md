# 🦆 鸭鸭浮萍大作战 - UI设计规范文档

> **目标**：将现有Canvas 2D游戏的绿色程序员审美UI，升级为轻松、可爱、清新的商业级移动端UI
> **适配**：微信小游戏 750×1334 竖屏
> **技术栈**：Canvas 2D原生代码（ui_theme.js、ui_layout.js、ui_primitives.js等）

---

## 📋 目录
1. [设计原则](#设计原则)
2. [颜色系统](#颜色系统)
3. [组件规范](#组件规范)
4. [Canvas 2D实现代码](#canvas-2d实现代码)
5. [移动端优化要点](#移动端优化要点)
6. [具体修改清单](#具体修改清单)

---

## 🎯 设计原则

### 核心理念
- ✅ **轻松可爱**：使用柔和圆角、emoji装饰、温暖配色
- ✅ **清新明亮**：奶白色背景 + 金黄/水蓝主色，避免沉闷绿色
- ✅ **精致细节**：多层光影效果、渐变高光、微妙投影
- ✅ **移动优先**：移除hover效果、触摸反馈、合理尺寸

### 移动端特别注意
| ❌ 删除 | ✅ 保留 |
|---------|---------|
| 所有 hover 悬停效果 | active 触摸反馈（缩放/变色） |
| 右侧按钮的文字标签 | 只保留图标 |
| 需要悬停才显示的细节 | 重要细节默认显示 |
| PC端的光标交互 | 触摸点击交互 |

---

## 🎨 颜色系统

### 主色调
```javascript
const COLORS = {
  // 主色 - 金黄色（用于主要按钮、强调元素）
  primary: {
    start: '#FFD54F',  // 亮金黄
    end: '#FFB300',    // 深金黄
    glow: 'rgba(255, 193, 7, 0.25)' // 外发光
  },
  
  // 辅色 - 水蓝色（用于次要按钮、信息元素）
  secondary: {
    start: '#4FC3F7',  // 亮水蓝
    end: '#0288D1',    // 深水蓝
    glow: 'rgba(41, 182, 246, 0.25)' // 外发光
  },
  
  // 成功色 - 绿色（用于完成、确认）
  success: {
    start: '#66BB6A',  // 亮绿
    end: '#4CAF50',    // 深绿
    glow: 'rgba(76, 175, 80, 0.25)' // 外发光
  },
  
  // 警告色 - 橙红（用于删除、危险操作）
  warning: {
    start: '#FFD54F',  // 金黄（警告）
    end: '#FFB300',
    danger: '#FF5252'  // 红色（危险）
  },
  
  // 背景色系
  background: {
    game: 'linear-gradient(180deg, #87CEEB 0%, #B3E5FC 40%, #81C784 100%)', // 天空到草地
    modal: 'rgba(255, 249, 230, 0.95)',  // 奶白色（弹窗主背景）
    modalBlue: 'rgba(179, 229, 252, 0.92)', // 浅蓝（设置弹窗）
    overlay: 'rgba(13, 71, 161, 0.35)',  // 深蓝遮罩
    card: 'rgba(255, 255, 255, 0.25)',   // HUD半透明卡片
    cardSolid: 'rgba(255, 255, 255, 0.95)' // 实体卡片
  },
  
  // 文字颜色
  text: {
    primary: '#3E2723',    // 深棕（主要文字）
    secondary: '#757575',  // 灰色（次要文字）
    white: '#FFFFFF',      // 白色（深色背景用）
    blue: '#01579B',       // 深蓝（蓝色背景用）
  }
};
```

### 边框颜色
```javascript
const BORDERS = {
  modal: 'rgba(255, 213, 79, 0.5)',      // 弹窗金色边框
  modalBlue: 'rgba(79, 195, 247, 0.5)',  // 蓝色弹窗边框
  card: 'rgba(255, 255, 255, 0.35)',     // 卡片边框
  rare: 'rgba(255, 193, 7, 0.5)',        // 稀有金色
  common: 'rgba(129, 199, 132, 0.4)',    // 普通绿色
  epic: 'rgba(156, 39, 176, 0.5)',       // 史诗紫色
};
```

---

## 🧩 组件规范

### 1. 弹窗 (Modal)

#### 基础结构
```javascript
// 弹窗尺寸（750×1334设计稿）
const MODAL_CONFIG = {
  width: 680,           // 弹窗宽度
  maxHeight: 1100,      // 最大高度
  borderRadius: 48,     // 圆角半径
  borderWidth: 4,       // 边框宽度
  padding: 40,          // 内边距
  
  // 标题栏
  header: {
    height: 100,
    borderBottom: 4,
    paddingX: 48,
    paddingY: 40
  },
  
  // 关闭按钮
  closeButton: {
    size: 72,
    borderRadius: 36,
    right: 32,
    top: 50  // 相对标题栏中心
  }
};
```

#### Canvas实现代码
```javascript
/**
 * 绘制弹窗背景
 * @param {CanvasRenderingContext2D} ctx 
 * @param {number} x - 弹窗左上角X
 * @param {number} y - 弹窗左上角Y
 * @param {number} width - 弹窗宽度
 * @param {number} height - 弹窗高度
 * @param {string} theme - 主题色 'cream'(奶白) | 'blue'(蓝色)
 */
function drawModalBackground(ctx, x, y, width, height, theme = 'cream') {
  const radius = 48;
  
  // 1. 外发光
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 25;
  
  // 2. 主背景渐变
  const bgGradient = ctx.createLinearGradient(x, y, x + width, y + height);
  if (theme === 'cream') {
    bgGradient.addColorStop(0, 'rgba(255, 249, 230, 0.95)');
    bgGradient.addColorStop(1, 'rgba(255, 249, 230, 0.92)');
  } else if (theme === 'blue') {
    bgGradient.addColorStop(0, 'rgba(179, 229, 252, 0.92)');
    bgGradient.addColorStop(1, 'rgba(179, 229, 252, 0.88)');
  }
  
  ctx.fillStyle = bgGradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  ctx.restore();
  
  // 3. 边框
  ctx.strokeStyle = theme === 'cream' ? 'rgba(255, 213, 79, 0.5)' : 'rgba(79, 195, 247, 0.5)';
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, width, height, radius);
  ctx.stroke();
  
  // 4. 内侧白色高光
  const highlightGradient = ctx.createLinearGradient(x, y, x, y + height * 0.4);
  highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
  highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = highlightGradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 5. 顶部装饰条纹
  const stripeGradient = ctx.createLinearGradient(x, y, x + width, y);
  stripeGradient.addColorStop(0, 'transparent');
  stripeGradient.addColorStop(0.5, theme === 'cream' ? 'rgba(255, 193, 7, 0.6)' : 'rgba(79, 195, 247, 0.6)');
  stripeGradient.addColorStop(1, 'transparent');
  ctx.fillStyle = stripeGradient;
  ctx.fillRect(x, y, width, 2);
  
  // 6. 顶部白色细线
  const whiteStripe = ctx.createLinearGradient(x, y, x + width, y);
  whiteStripe.addColorStop(0, 'transparent');
  whiteStripe.addColorStop(0.5, 'rgba(255, 255, 255, 0.6)');
  whiteStripe.addColorStop(1, 'transparent');
  ctx.fillStyle = whiteStripe;
  ctx.fillRect(x, y + 2, width, 1);
  
  // 7. 角落装饰
  drawCornerDecoration(ctx, x, y, 32, theme);
  drawCornerDecoration(ctx, x + width, y, 32, theme, true);
}

/**
 * 绘制角落装饰
 */
function drawCornerDecoration(ctx, x, y, size, theme, flipX = false) {
  ctx.save();
  if (flipX) {
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.translate(-x, -y);
  }
  
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, theme === 'cream' ? 'rgba(255, 193, 7, 0.2)' : 'rgba(79, 195, 247, 0.25)');
  gradient.addColorStop(0.7, 'transparent');
  
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI / 2);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制圆角矩形路径
 */
function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}
```

### 2. 按钮 (Button)

#### 尺寸规范
```javascript
const BUTTON_CONFIG = {
  // 主按钮（底部购买鸭子等）
  large: {
    height: 96,
    borderRadius: 32,
    fontSize: 32,
    iconSize: 40
  },
  
  // 中等按钮（弹窗内按钮）
  medium: {
    height: 80,
    borderRadius: 32,
    fontSize: 28,
    iconSize: 36
  },
  
  // 小按钮（开关等）
  small: {
    height: 64,
    borderRadius: 24,
    fontSize: 24,
    iconSize: 28
  },
  
  // 圆形图标按钮（右侧功能栏）
  icon: {
    size: 96,
    borderRadius: 32,
    iconSize: 48
  },
  
  // 关闭按钮
  close: {
    size: 72,
    borderRadius: 36,
    iconSize: 40
  }
};
```

#### Canvas实现 - 金黄主按钮
```javascript
/**
 * 绘制金黄主按钮
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x - 按钮左上角X
 * @param {number} y - 按钮左上角Y
 * @param {number} width - 按钮宽度
 * @param {number} height - 按钮高度
 * @param {string} text - 按钮文字
 * @param {boolean} isPressed - 是否按下状态
 */
function drawPrimaryButton(ctx, x, y, width, height, text, isPressed = false) {
  const radius = 32;
  const scale = isPressed ? 0.95 : 1; // 按下时缩放
  
  ctx.save();
  
  // 应用缩放（触摸反馈）
  if (isPressed) {
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
  }
  
  // 1. 外发光
  if (!isPressed) {
    ctx.save();
    ctx.shadowColor = 'rgba(255, 193, 7, 0.25)';
    ctx.shadowBlur = 12;
    roundRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = 'rgba(255, 193, 7, 0.1)';
    ctx.fill();
    ctx.restore();
  }
  
  // 2. 主渐变背景
  const bgGradient = ctx.createLinearGradient(x, y, x + width, y + height);
  bgGradient.addColorStop(0, '#FFD54F');
  bgGradient.addColorStop(1, '#FFB300');
  ctx.fillStyle = bgGradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 3. 顶部高光
  const topHighlight = ctx.createLinearGradient(x, y, x, y + height / 2);
  topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topHighlight;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 4. 底部暗部
  const bottomShadow = ctx.createLinearGradient(x, y + height * 0.7, x, y + height);
  bottomShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomShadow.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
  ctx.fillStyle = bottomShadow;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 5. 内侧高光边缘
  ctx.save();
  ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
  ctx.shadowBlur = 2;
  ctx.shadowOffsetY = 1;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1, y + 1, width - 2, height - 2, radius - 1);
  ctx.stroke();
  ctx.restore();
  
  // 6. 绘制文字
  ctx.fillStyle = '#3E2723';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
  ctx.shadowBlur = 2;
  ctx.fillText(text, x + width / 2, y + height / 2);
  
  ctx.restore();
}
```

#### Canvas实现 - 水蓝次按钮
```javascript
/**
 * 绘制水蓝次按钮
 */
function drawSecondaryButton(ctx, x, y, width, height, text, isPressed = false) {
  const radius = 32;
  const scale = isPressed ? 0.95 : 1;
  
  ctx.save();
  
  if (isPressed) {
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
  }
  
  // 外发光
  if (!isPressed) {
    ctx.save();
    ctx.shadowColor = 'rgba(41, 182, 246, 0.25)';
    ctx.shadowBlur = 12;
    roundRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = 'rgba(41, 182, 246, 0.1)';
    ctx.fill();
    ctx.restore();
  }
  
  // 主渐变
  const bgGradient = ctx.createLinearGradient(x, y, x + width, y + height);
  bgGradient.addColorStop(0, '#4FC3F7');
  bgGradient.addColorStop(1, '#0288D1');
  ctx.fillStyle = bgGradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 顶部高光
  const topHighlight = ctx.createLinearGradient(x, y, x, y + height / 2);
  topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topHighlight;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 底部暗部
  const bottomShadow = ctx.createLinearGradient(x, y + height * 0.7, x, y + height);
  bottomShadow.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomShadow.addColorStop(1, 'rgba(0, 0, 0, 0.2)');
  ctx.fillStyle = bottomShadow;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 文字（白色）
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = 2;
  ctx.fillText(text, x + width / 2, y + height / 2);
  
  ctx.restore();
}
```

#### Canvas实现 - 圆形图标按钮
```javascript
/**
 * 绘制圆形图标按钮（右侧功能栏）
 * @param {string} emoji - emoji图标
 * @param {string} color - 按钮主题色
 */
function drawIconButton(ctx, x, y, size, emoji, color, isPressed = false) {
  const radius = size / 3;
  const scale = isPressed ? 0.9 : 1;
  
  ctx.save();
  
  if (isPressed) {
    ctx.translate(x + size / 2, y + size / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + size / 2), -(y + size / 2));
  }
  
  // 1. 外发光（默认显示）
  ctx.save();
  const glowGradient = ctx.createRadialGradient(
    x + size / 2, y + size / 2, size / 2,
    x + size / 2, y + size / 2, size / 2 + 8
  );
  glowGradient.addColorStop(0, color + '33'); // 20% opacity
  glowGradient.addColorStop(1, 'transparent');
  ctx.fillStyle = glowGradient;
  ctx.fillRect(x - 8, y - 8, size + 16, size + 16);
  ctx.restore();
  
  // 2. 主背景（白色）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  roundRect(ctx, x, y, size, size, radius);
  ctx.fill();
  
  // 3. 顶部高光
  const topHighlight = ctx.createLinearGradient(x, y, x, y + size / 2);
  topHighlight.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  topHighlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topHighlight;
  roundRect(ctx, x, y, size, size, radius);
  ctx.fill();
  
  // 4. 彩色底层（默认显示）
  ctx.fillStyle = color + '1A'; // 10% opacity
  roundRect(ctx, x + 8, y + 8, size - 16, size - 16, radius - 4);
  ctx.fill();
  
  // 5. 边框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, size, size, radius);
  ctx.stroke();
  
  // 6. 阴影
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.15)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, size, size, radius);
  ctx.stroke();
  ctx.restore();
  
  // 7. 绘制emoji（注意：Canvas原生不支持emoji，需要用图片替代）
  ctx.font = (size * 0.4) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#333';
  // 如果浏览器支持emoji，可以直接绘制，否则需要使用图片
  ctx.fillText(emoji, x + size / 2, y + size / 2);
  
  ctx.restore();
}
```

### 3. HUD卡片 (Card)

#### Canvas实现
```javascript
/**
 * 绘制HUD半透明卡片
 * @param {string} type - 卡片类型 'player' | 'coin' | 'progress'
 */
function drawHUDCard(ctx, x, y, width, height, type) {
  const radius = 999; // 完全圆角（胶囊形）
  
  // 1. 外发光（默认显示）
  ctx.save();
  ctx.shadowColor = type === 'coin' ? 'rgba(255, 193, 7, 0.2)' : 'rgba(41, 182, 246, 0.2)';
  ctx.shadowBlur = 8;
  roundRect(ctx, x - 2, y - 2, width + 4, height + 4, radius);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fill();
  ctx.restore();
  
  // 2. 主背景（毛玻璃效果）
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 3. 边框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, height, radius);
  ctx.stroke();
  
  // 4. 内侧高光
  const highlight = ctx.createLinearGradient(x, y, x, y + height / 2);
  highlight.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = highlight;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
}
```

### 4. 进度条 (Progress Bar)

#### Canvas实现
```javascript
/**
 * 绘制精致进度条
 * @param {number} progress - 进度 0-1
 * @param {string} color - 进度条颜色 'green' | 'yellow'
 */
function drawProgressBar(ctx, x, y, width, height, progress, color = 'green') {
  const radius = height / 2;
  
  // 1. 背景轨道
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 2. 进度填充
  if (progress > 0) {
    const fillWidth = width * progress;
    
    // 主渐变
    const gradient = ctx.createLinearGradient(x, y, x + fillWidth, y);
    if (color === 'green') {
      gradient.addColorStop(0, '#66BB6A');
      gradient.addColorStop(1, '#4CAF50');
    } else {
      gradient.addColorStop(0, '#FFD54F');
      gradient.addColorStop(1, '#FFC107');
    }
    ctx.fillStyle = gradient;
    roundRect(ctx, x, y, fillWidth, height, radius);
    ctx.fill();
    
    // 顶部高光
    const highlight = ctx.createLinearGradient(x, y, x, y + height / 2);
    highlight.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
    highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = highlight;
    roundRect(ctx, x, y, fillWidth, height, radius);
    ctx.fill();
    
    // 外发光
    ctx.save();
    ctx.shadowColor = color === 'green' ? 'rgba(76, 175, 80, 0.4)' : 'rgba(255, 193, 7, 0.4)';
    ctx.shadowBlur = 4;
    roundRect(ctx, x, y, fillWidth, height, radius);
    ctx.stroke();
    ctx.restore();
  }
}
```

### 5. 商品卡片 (Item Card)

#### Canvas实现
```javascript
/**
 * 绘制商品卡片
 * @param {string} rarity - 稀有度 'common' | 'rare' | 'epic'
 * @param {boolean} isAvailable - 是否可购买
 */
function drawItemCard(ctx, x, y, width, height, rarity, isAvailable = true) {
  const radius = 48;
  
  // 稀有度颜色
  const rarityColors = {
    common: 'rgba(129, 199, 132, 0.4)',
    rare: 'rgba(255, 193, 7, 0.5)',
    epic: 'rgba(156, 39, 176, 0.5)'
  };
  
  // 1. 外发光（稀有度光环）
  if (isAvailable) {
    ctx.save();
    const glowColor = rarity === 'rare' ? 'rgba(255, 193, 7, 0.2)' : 
                      rarity === 'epic' ? 'rgba(156, 39, 176, 0.2)' : 
                      'rgba(129, 199, 132, 0.15)';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = rarity === 'rare' ? 16 : rarity === 'epic' ? 20 : 12;
    roundRect(ctx, x - 4, y - 4, width + 8, height + 8, radius);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    ctx.fill();
    ctx.restore();
  }
  
  // 2. 主背景
  if (isAvailable) {
    const bgGradient = ctx.createLinearGradient(x, y, x, y + height);
    bgGradient.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    bgGradient.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
    ctx.fillStyle = bgGradient;
  } else {
    ctx.fillStyle = 'rgba(224, 224, 224, 0.4)';
  }
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 3. 边框
  ctx.strokeStyle = isAvailable ? rarityColors[rarity] : 'rgba(158, 158, 158, 0.25)';
  ctx.lineWidth = 4;
  roundRect(ctx, x, y, width, height, radius);
  ctx.stroke();
  
  // 4. 顶部高光
  if (isAvailable) {
    const highlight = ctx.createLinearGradient(x, y, x, y + height / 2);
    highlight.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = highlight;
    roundRect(ctx, x, y, width, height, radius);
    ctx.fill();
    
    // 顶部装饰线
    const topLine = ctx.createLinearGradient(x, y, x + width, y);
    topLine.addColorStop(0, 'transparent');
    topLine.addColorStop(0.5, rarityColors[rarity]);
    topLine.addColorStop(1, 'transparent');
    ctx.strokeStyle = topLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.stroke();
  }
}
```

---

## 📱 移动端优化要点

### 触摸反馈实现
```javascript
/**
 * 触摸反馈管理器
 */
class TouchFeedbackManager {
  constructor() {
    this.pressedButtons = new Map();
  }
  
  /**
   * 处理触摸开始
   */
  onTouchStart(buttonId, touchX, touchY, buttonBounds) {
    if (this.isPointInRect(touchX, touchY, buttonBounds)) {
      this.pressedButtons.set(buttonId, {
        startTime: Date.now(),
        bounds: buttonBounds
      });
      return true;
    }
    return false;
  }
  
  /**
   * 处理触摸结束
   */
  onTouchEnd(buttonId) {
    const pressed = this.pressedButtons.get(buttonId);
    if (pressed) {
      this.pressedButtons.delete(buttonId);
      return true;
    }
    return false;
  }
  
  /**
   * 检查按钮是否按下
   */
  isPressed(buttonId) {
    return this.pressedButtons.has(buttonId);
  }
  
  isPointInRect(x, y, rect) {
    return x >= rect.x && 
           x <= rect.x + rect.width && 
           y >= rect.y && 
           y <= rect.y + rect.height;
  }
}

// 使用示例
const feedbackManager = new TouchFeedbackManager();

canvas.addEventListener('touchstart', (e) => {
  const touch = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  const x = touch.clientX - rect.left;
  const y = touch.clientY - rect.top;
  
  // 检查各个按钮
  if (feedbackManager.onTouchStart('buyButton', x, y, buyButtonBounds)) {
    // 触发重绘，按钮会以按下状态绘制
    requestAnimationFrame(render);
  }
});

canvas.addEventListener('touchend', (e) => {
  if (feedbackManager.onTouchEnd('buyButton')) {
    // 执行按钮点击逻辑
    handleBuyButtonClick();
    requestAnimationFrame(render);
  }
});
```

### 尺寸适配
```javascript
/**
 * 移动端尺寸适配
 */
const MOBILE_SCALE = {
  // 设计稿基准：750×1334
  designWidth: 750,
  designHeight: 1334,
  
  // 获取当前缩放比例
  getScale() {
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    
    // 计算宽高比
    const scaleX = windowWidth / this.designWidth;
    const scaleY = windowHeight / this.designHeight;
    
    // 使用较小的缩放比例，保证完整显示
    return Math.min(scaleX, scaleY);
  },
  
  // 转换设计稿尺寸到实际像素
  px(designPx) {
    return designPx * this.getScale();
  }
};

// 使用示例
const buttonWidth = MOBILE_SCALE.px(600);   // 设计稿600px
const buttonHeight = MOBILE_SCALE.px(96);   // 设计稿96px
```

---

## ✅ 具体修改清单

### 文件：`ui_theme.js` - 颜色系统重构

**任务**：替换所有绿色系配色为金黄+水蓝系

```javascript
// ❌ 删除旧的绿色主题
const OLD_THEME = {
  primary: '#4CAF50',
  secondary: '#388E3C',
  // ...
};

// ✅ 使用新的配色系统
const NEW_THEME = {
  // 主色 - 金黄
  primary: {
    light: '#FFD54F',
    main: '#FFB300',
    dark: '#FF8F00'
  },
  
  // 辅色 - 水蓝
  secondary: {
    light: '#4FC3F7',
    main: '#0288D1',
    dark: '#01579B'
  },
  
  // 成功色 - 绿色
  success: {
    light: '#66BB6A',
    main: '#4CAF50',
    dark: '#388E3C'
  },
  
  // 背景色
  background: {
    game: 'linear-gradient(180deg, #87CEEB 0%, #B3E5FC 40%, #81C784 100%)',
    modal: 'rgba(255, 249, 230, 0.95)',
    overlay: 'rgba(13, 71, 161, 0.35)'
  },
  
  // 文字色
  text: {
    primary: '#3E2723',
    secondary: '#757575',
    white: '#FFFFFF'
  }
};
```

---

### 文件：`ui_primitives.js` - 基础组件重绘

**任务1：重写 `drawButton()` 函数**

```javascript
// ❌ 删除旧的简单按钮绘制
function drawButton(ctx, x, y, width, height, text, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = '#fff';
  ctx.fillText(text, x + width/2, y + height/2);
}

// ✅ 使用新的多层渐变按钮
function drawButton(ctx, x, y, width, height, text, type = 'primary', isPressed = false) {
  const radius = 32;
  const scale = isPressed ? 0.95 : 1;
  
  // ... 使用上面提供的 drawPrimaryButton 或 drawSecondaryButton 代码
}
```

**任务2：重写 `drawPanel()` 函数**

```javascript
// ❌ 删除旧的简单面板
function drawPanel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(200, 230, 201, 0.9)';
  ctx.fillRect(x, y, width, height);
}

// ✅ 使用新的奶白色渐变面板
function drawPanel(ctx, x, y, width, height, theme = 'cream') {
  // ... 使用上面提供的 drawModalBackground 代码
}
```

**任务3：添加 `drawProgressBar()` 函数**

```javascript
// ✅ 新增精致进度条函数
// ... 使用上面提供的 drawProgressBar 代码
```

---

### 文件：`ui_layout.js` - 布局调整

**任务1：调整弹窗尺寸**

```javascript
// ❌ 旧的弹窗布局
const MODAL_LAYOUT = {
  width: 600,
  height: 800,
  padding: 20,
  borderRadius: 10
};

// ✅ 新的精致弹窗布局
const MODAL_LAYOUT = {
  width: 680,
  maxHeight: 1100,
  padding: 40,
  borderRadius: 48,
  border: 4,
  
  header: {
    height: 100,
    paddingX: 48,
    paddingY: 40,
    borderBottom: 4
  },
  
  content: {
    paddingX: 40,
    paddingY: 32
  },
  
  footer: {
    height: 120,
    paddingX: 40,
    paddingY: 32
  }
};
```

**任务2：调整按钮间距**

```javascript
// ✅ 新的按钮布局规范
const BUTTON_LAYOUT = {
  large: {
    height: 96,
    marginBottom: 16,
    gap: 16  // 多个按钮之间的间距
  },
  
  medium: {
    height: 80,
    marginBottom: 12,
    gap: 12
  }
};
```

---

### 文件：主游戏界面相关

**任务1：顶部HUD重绘**

位置：顶部玩家信息、金币显示

```javascript
// 绘制玩家卡片
function drawPlayerCard(ctx) {
  const x = 32;
  const y = 32;
  const width = 240;
  const height = 64;
  
  // 使用 drawHUDCard
  drawHUDCard(ctx, x, y, width, height, 'player');
  
  // 绘制头像
  drawAvatar(ctx, x + 16, y + 8, 48);
  
  // 绘制昵称
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('养鸭大师', x + 72, y + 28);
  
  // 绘制等级徽章
  drawLevelBadge(ctx, x + 200, y + 16, 5);
}

// 绘制金币卡片
function drawCoinCard(ctx) {
  const x = 718 - 240 - 32; // 右对齐
  const y = 32;
  const width = 240;
  const height = 64;
  
  drawHUDCard(ctx, x, y, width, height, 'coin');
  
  // 绘制金币图标
  ctx.font = '32px sans-serif';
  ctx.fillText('💰', x + 24, y + 38);
  
  // 绘制金币数量
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('1,234', x + width - 24, y + 38);
}
```

**任务2：右侧功能按钮栏**

```javascript
// ❌ 删除文字标签
function drawFunctionButtons(ctx) {
  const buttons = [
    { icon: '🦆', color: '#FFB300', label: '鸭棚' },  // ❌ 删除label
    { icon: '🛒', color: '#29B6F6', label: '商店' },
    // ...
  ];
  
  // ...
}

// ✅ 只保留图标
function drawFunctionButtons(ctx) {
  const buttons = [
    { icon: '🦆', color: '#FFB300' },
    { icon: '🛒', color: '#29B6F6' },
    { icon: '📦', color: '#66BB6A' },
    { icon: '📋', color: '#AB47BC' },
    { icon: '⚙️', color: '#78909C' }
  ];
  
  const startY = 224;
  const gap = 16;
  const buttonSize = 96;
  
  buttons.forEach((btn, i) => {
    const x = 750 - 96 - 24;
    const y = startY + i * (buttonSize + gap);
    
    // 使用 drawIconButton
    drawIconButton(ctx, x, y, buttonSize, btn.icon, btn.color, 
                   feedbackManager.isPressed(`func_${i}`));
  });
}
```

**任务3：底部进度条**

```javascript
function drawBottomProgress(ctx) {
  // 浮萍密度进度条
  const x1 = 24;
  const y = 1334 - 200;
  const width = (750 - 48 - 16) / 2;
  const height = 12;
  
  // 绘制背景卡片
  drawHUDCard(ctx, x1 - 8, y - 24, width + 16, 60, 'progress');
  
  // 绘制图标
  ctx.font = '28px sans-serif';
  ctx.fillText('🌿', x1 + 8, y - 2);
  
  // 绘制进度条
  drawProgressBar(ctx, x1 + 48, y, width - 120, height, 0.75, 'green');
  
  // 绘制百分比
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('75%', x1 + width - 8, y + 6);
  
  // 阳光进度条（类似实现）
  const x2 = x1 + width + 16;
  // ...
}
```

**任务4：底部主按钮**

```javascript
function drawBottomButtons(ctx) {
  const y = 1334 - 120;
  const buttonHeight = 96;
  const gap = 16;
  const totalWidth = 750 - 48;
  const buttonWidth = (totalWidth - gap) / 2;
  
  // 购买鸭子按钮（金黄主色）
  drawPrimaryButton(
    ctx, 
    24, 
    y, 
    buttonWidth, 
    buttonHeight, 
    '🛒 购买鸭子',
    feedbackManager.isPressed('buyButton')
  );
  
  // 鸭棚按钮（水蓝辅色）
  drawSecondaryButton(
    ctx,
    24 + buttonWidth + gap,
    y,
    buttonWidth,
    buttonHeight,
    '🦆 鸭棚',
    feedbackManager.isPressed('barnButton')
  );
}
```

---

### 文件：鸭棚弹窗相关

**任务1：弹窗主体**

```javascript
function drawBarnModal(ctx) {
  const modalX = (750 - 680) / 2;
  const modalY = 100;
  const modalWidth = 680;
  const modalHeight = 1100;
  
  // 1. 遮罩层
  ctx.fillStyle = 'rgba(13, 71, 161, 0.35)';
  ctx.fillRect(0, 0, 750, 1334);
  
  // 2. 弹窗背景
  drawModalBackground(ctx, modalX, modalY, modalWidth, modalHeight, 'cream');
  
  // 3. 标题栏
  drawModalHeader(ctx, modalX, modalY, modalWidth, '🦆', '我的鸭棚');
  
  // 4. 关闭按钮
  drawCloseButton(ctx, modalX + modalWidth - 32 - 72, modalY + 50);
  
  // 5. Tab切换
  drawTabs(ctx, modalX + 32, modalY + 120, modalWidth - 64, ['鸭棚', '升级']);
  
  // 6. 鸭子列表
  drawDuckList(ctx, modalX + 32, modalY + 200, modalWidth - 64, 800);
}
```

**任务2：标题栏**

```javascript
function drawModalHeader(ctx, x, y, width, icon, title) {
  const headerHeight = 100;
  
  // 分隔线
  ctx.fillStyle = 'rgba(255, 213, 79, 0.4)';
  ctx.fillRect(x, y + headerHeight, width, 4);
  
  // 内侧渐变
  const gradient = ctx.createLinearGradient(x, y, x, y + headerHeight);
  gradient.addColorStop(0, 'rgba(255, 213, 79, 0.1)');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width, headerHeight);
  
  // 图标（带光环）
  const iconX = x + width / 2 - 80;
  const iconY = y + 50;
  
  // 图标光环
  const glowGradient = ctx.createRadialGradient(iconX, iconY, 0, iconX, iconY, 60);
  glowGradient.addColorStop(0, 'rgba(255, 193, 7, 0.4)');
  glowGradient.addColorStop(0.5, 'rgba(255, 193, 7, 0.2)');
  glowGradient.addColorStop(1, 'transparent');
  ctx.fillStyle = glowGradient;
  ctx.beginPath();
  ctx.arc(iconX, iconY, 60, 0, Math.PI * 2);
  ctx.fill();
  
  // 图标背景
  ctx.fillStyle = 'rgba(255, 213, 79, 0.3)';
  ctx.beginPath();
  ctx.arc(iconX, iconY, 32, 0, Math.PI * 2);
  ctx.fill();
  
  // 边框
  ctx.strokeStyle = 'rgba(255, 193, 7, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // 图标emoji
  ctx.font = '40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#333';
  ctx.fillText(icon, iconX, iconY);
  
  // 标题文字
  ctx.font = 'bold 40px sans-serif';
  ctx.fillStyle = '#3E2723';
  ctx.fillText(title, x + width / 2 + 20, iconY);
  
  // 底部装饰线
  const lineGradient = ctx.createLinearGradient(x + width / 2 - 48, 0, x + width / 2 + 48, 0);
  lineGradient.addColorStop(0, 'transparent');
  lineGradient.addColorStop(0.5, 'rgba(255, 193, 7, 0.5)');
  lineGradient.addColorStop(1, 'transparent');
  ctx.strokeStyle = lineGradient;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + width / 2 - 48, y + headerHeight - 16);
  ctx.lineTo(x + width / 2 + 48, y + headerHeight - 16);
  ctx.stroke();
}
```

**任务3：关闭按钮**

```javascript
function drawCloseButton(ctx, x, y, isPressed = false) {
  const size = 72;
  const radius = 36;
  const scale = isPressed ? 0.9 : 1;
  
  ctx.save();
  
  if (isPressed) {
    ctx.translate(x + size / 2, y);
    ctx.scale(scale, scale);
    ctx.rotate(Math.PI / 2); // 旋转90度
    ctx.translate(-(x + size / 2), -y);
  }
  
  // 外发光（默认显示）
  const glow = ctx.createRadialGradient(x + size / 2, y, size / 2, x + size / 2, y, size / 2 + 8);
  glow.addColorStop(0, 'rgba(255, 82, 82, 0.2)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 8, y - size / 2 - 8, size + 16, size + 16);
  
  // 主背景
  const bg = ctx.createLinearGradient(x, y - size / 2, x + size, y + size / 2);
  bg.addColorStop(0, 'rgba(255, 138, 128, 0.15)');
  bg.addColorStop(1, 'rgba(255, 138, 128, 0.1)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(x + size / 2, y, radius, 0, Math.PI * 2);
  ctx.fill();
  
  // 边框
  ctx.strokeStyle = 'rgba(255, 82, 82, 0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();
  
  // X符号
  ctx.strokeStyle = '#FF5252';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const crossSize = 16;
  const centerX = x + size / 2;
  const centerY = y;
  
  ctx.beginPath();
  ctx.moveTo(centerX - crossSize / 2, centerY - crossSize / 2);
  ctx.lineTo(centerX + crossSize / 2, centerY + crossSize / 2);
  ctx.moveTo(centerX + crossSize / 2, centerY - crossSize / 2);
  ctx.lineTo(centerX - crossSize / 2, centerY + crossSize / 2);
  ctx.stroke();
  
  ctx.restore();
}
```

**任务4：鸭子卡片**

```javascript
function drawDuckCard(ctx, x, y, width, height, duck) {
  // duck对象结构：{ name, icon, level, rarity, isLocked }
  
  const radius = 48;
  
  // 使用 drawItemCard
  drawItemCard(ctx, x, y, width, height, duck.rarity, !duck.isLocked);
  
  // 如果已解锁，绘制详细信息
  if (!duck.isLocked) {
    // 图标
    ctx.font = '120px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(duck.icon, x + width / 2, y + height / 2 - 40);
    
    // 名称
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#3E2723';
    ctx.fillText(duck.name, x + width / 2, y + height - 80);
    
    // 等级
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#FF8F00';
    ctx.fillText(`Lv.${duck.level}`, x + width / 2, y + height - 48);
    
    // 稀有度角标
    drawRarityBadge(ctx, x + width - 56, y + 16, duck.rarity);
  } else {
    // 锁定状态
    ctx.font = '80px sans-serif';
    ctx.fillText('🔒', x + width / 2, y + height / 2);
    
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#9E9E9E';
    ctx.fillText('未解锁', x + width / 2, y + height - 48);
  }
}
```

---

### 文件：商店弹窗相关

**任务：商品卡片（类似鸭子卡片，添加价格和购买按钮）**

```javascript
function drawShopItemCard(ctx, x, y, width, height, item) {
  // item对象：{ name, icon, price, rarity, canAfford }
  
  drawItemCard(ctx, x, y, width, height, item.rarity, item.canAfford);
  
  if (item.canAfford) {
    // 图标
    ctx.font = '100px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.icon, x + width / 2, y + 90);
    
    // 名称
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#3E2723';
    ctx.fillText(item.name, x + width / 2, y + 180);
    
    // 价格
    ctx.font = 'bold 32px sans-serif';
    ctx.fillStyle = '#FF8F00';
    ctx.fillText(`¥${item.price}`, x + width / 2, y + 220);
    
    // 购买按钮
    const btnY = y + height - 64;
    drawPrimaryButton(ctx, x + 20, btnY, width - 40, 56, '购买', 
                      feedbackManager.isPressed(`shop_${item.id}`));
  } else {
    // 灰态（买不起）
    ctx.font = '80px sans-serif';
    ctx.globalAlpha = 0.4;
    ctx.fillText(item.icon, x + width / 2, y + 90);
    ctx.globalAlpha = 1;
    
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#9E9E9E';
    ctx.fillText(item.name, x + width / 2, y + 180);
    ctx.fillText('金币不足', x + width / 2, y + 220);
  }
}
```

---

### 文件：设置弹窗

**新增文件或函数**

```javascript
function drawSettingsModal(ctx) {
  const modalX = (750 - 640) / 2;
  const modalY = 200;
  const modalWidth = 640;
  const modalHeight = 900;
  
  // 遮罩
  ctx.fillStyle = 'rgba(13, 71, 161, 0.35)';
  ctx.fillRect(0, 0, 750, 1334);
  
  // 弹窗（蓝色主题）
  drawModalBackground(ctx, modalX, modalY, modalWidth, modalHeight, 'blue');
  
  // 标题
  drawModalHeader(ctx, modalX, modalY, modalWidth, '⚙️', '设置 & 菜单');
  
  // 关闭按钮
  drawCloseButton(ctx, modalX + modalWidth - 32 - 72, modalY + 50);
  
  // 音乐/音效开关
  const switchY = modalY + 140;
  const switchWidth = (modalWidth - 96) / 2;
  
  drawToggleButton(ctx, modalX + 40, switchY, switchWidth, 64, '🎵 音乐', true);
  drawToggleButton(ctx, modalX + 40 + switchWidth + 16, switchY, switchWidth, 64, '🔊 音效', true);
  
  // 主功能按钮
  const btnStartY = switchY + 96;
  const btnGap = 20;
  
  const buttons = [
    { text: '回到游戏', color: 'secondary' },
    { text: '保存并退出', color: 'secondary' },
    { text: '🔄 重置进度', color: 'secondary' },
    { text: '⚠️ 重置账号', color: 'warning' }
  ];
  
  buttons.forEach((btn, i) => {
    const y = btnStartY + i * (80 + btnGap);
    if (btn.color === 'warning') {
      drawPrimaryButton(ctx, modalX + 40, y, modalWidth - 80, 80, btn.text);
    } else {
      drawSecondaryButton(ctx, modalX + 40, y, modalWidth - 80, 80, btn.text);
    }
  });
}

/**
 * 绘制开关按钮
 */
function drawToggleButton(ctx, x, y, width, height, text, isOn) {
  const radius = 24;
  
  // 背景
  const bgGradient = ctx.createLinearGradient(x, y, x, y + height);
  if (isOn) {
    bgGradient.addColorStop(0, '#66BB6A');
    bgGradient.addColorStop(1, '#4CAF50');
  } else {
    bgGradient.addColorStop(0, '#E0E0E0');
    bgGradient.addColorStop(1, '#BDBDBD');
  }
  ctx.fillStyle = bgGradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 高光
  const highlight = ctx.createLinearGradient(x, y, x, y + height / 2);
  highlight.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = highlight;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 文字
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + width / 2, y + height / 2);
}
```

---

### 文件：仓库弹窗

**新增文件或函数**

```javascript
function drawWarehouseModal(ctx) {
  const modalX = (750 - 640) / 2;
  const modalY = 120;
  const modalWidth = 640;
  const modalHeight = 1000;
  
  // 遮罩
  ctx.fillStyle = 'rgba(13, 71, 161, 0.35)';
  ctx.fillRect(0, 0, 750, 1334);
  
  // 弹窗（奶白主题）
  drawModalBackground(ctx, modalX, modalY, modalWidth, modalHeight, 'cream');
  
  // 顶部提示条
  drawWarehouseTip(ctx, modalX + 24, modalY + 24, modalWidth - 48);
  
  // 标题（向下偏移）
  drawModalHeader(ctx, modalX, modalY + 120, modalWidth, '📦', '生鲜仓库');
  
  // 关闭按钮
  drawCloseButton(ctx, modalX + modalWidth - 32 - 72, modalY + 170);
  
  // Tab切换
  drawTabs(ctx, modalX + 32, modalY + 240, modalWidth - 64, ['📦 仓库', '📋 订单'], 0);
  
  // 商品网格
  const items = [
    { name: '普通鸭蛋', icon: '🥚', count: 172, price: 68.8, rarity: 'common' },
    { name: '黄金鸭蛋', icon: '🥇', count: 0, price: 0, rarity: 'rare' }
  ];
  
  const gridStartY = modalY + 320;
  const cardWidth = (modalWidth - 96) / 2;
  const cardHeight = 280;
  
  items.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = modalX + 32 + col * (cardWidth + 16);
    const y = gridStartY + row * (cardHeight + 16);
    
    drawWarehouseItemCard(ctx, x, y, cardWidth, cardHeight, item);
  });
  
  // 底部按钮
  drawSuccessButton(ctx, modalX + 32, modalY + modalHeight - 120, modalWidth - 64, 96, '✅ 一键交付');
}

/**
 * 绘制仓库提示条
 */
function drawWarehouseTip(ctx, x, y, width) {
  const height = 60;
  const radius = 32;
  
  // 背景
  ctx.fillStyle = 'rgba(255, 152, 0, 0.15)';
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 边框
  ctx.strokeStyle = 'rgba(255, 152, 0, 0.3)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, width, height, radius);
  ctx.stroke();
  
  // 图标
  ctx.font = '28px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('💡', x + 20, y + height / 2);
  
  // 文字
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#E65100';
  ctx.fillText('提示：每只鸭子仓下蛋，可以在仓库收获获得收益', x + 56, y + height / 2);
}

/**
 * 绘制仓库物品卡片
 */
function drawWarehouseItemCard(ctx, x, y, width, height, item) {
  // 使用 drawItemCard
  drawItemCard(ctx, x, y, width, height, item.rarity, item.count > 0);
  
  if (item.count > 0) {
    // 库存角标
    const badgeSize = 48;
    const badgeX = x + width - badgeSize - 16;
    const badgeY = y + 16;
    
    const badgeGradient = ctx.createLinearGradient(badgeX, badgeY, badgeX, badgeY + badgeSize);
    badgeGradient.addColorStop(0, '#66BB6A');
    badgeGradient.addColorStop(1, '#4CAF50');
    ctx.fillStyle = badgeGradient;
    ctx.beginPath();
    ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, badgeSize / 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(item.count, badgeX + badgeSize / 2, badgeY + badgeSize / 2);
    
    // 图标
    ctx.font = '120px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.icon, x + width / 2, y + 100);
    
    // 名称
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#3E2723';
    ctx.fillText(item.name, x + width / 2, y + 200);
    
    // 价格
    ctx.font = 'bold 32px sans-serif';
    ctx.fillStyle = '#FF8F00';
    ctx.fillText(`¥${item.price.toFixed(1)}`, x + width / 2, y + 240);
  } else {
    // 灰态
    ctx.globalAlpha = 0.4;
    ctx.font = '120px sans-serif';
    ctx.fillText(item.icon, x + width / 2, y + 100);
    ctx.globalAlpha = 1;
    
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#9E9E9E';
    ctx.fillText(item.name, x + width / 2, y + 200);
    ctx.fillText('¥0.0', x + width / 2, y + 240);
  }
}

/**
 * 绘制成功按钮（绿色）
 */
function drawSuccessButton(ctx, x, y, width, height, text, isPressed = false) {
  const radius = 32;
  const scale = isPressed ? 0.95 : 1;
  
  ctx.save();
  
  if (isPressed) {
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    ctx.translate(centerX, centerY);
    ctx.scale(scale, scale);
    ctx.translate(-centerX, -centerY);
  }
  
  // 外发光
  if (!isPressed) {
    ctx.shadowColor = 'rgba(76, 175, 80, 0.3)';
    ctx.shadowBlur = 12;
    roundRect(ctx, x, y, width, height, radius);
    ctx.fillStyle = 'rgba(76, 175, 80, 0.1)';
    ctx.fill();
  }
  
  // 主渐变
  const gradient = ctx.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, '#66BB6A');
  gradient.addColorStop(1, '#4CAF50');
  ctx.fillStyle = gradient;
  roundRect(ctx, x, y, width, height, radius);
  ctx.fill();
  
  // 高光和暗部（同主按钮）
  // ...
  
  // 文字
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + width / 2, y + height / 2);
  
  ctx.restore();
}
```

---

### 文件：Tab切换组件

```javascript
/**
 * 绘制Tab切换
 * @param {string[]} tabs - Tab标签数组
 * @param {number} activeIndex - 当前激活的Tab索引
 */
function drawTabs(ctx, x, y, width, tabs, activeIndex = 0) {
  const tabWidth = (width - (tabs.length - 1) * 16) / tabs.length;
  const tabHeight = 64;
  const radius = 32;
  
  tabs.forEach((tab, i) => {
    const tabX = x + i * (tabWidth + 16);
    const isActive = i === activeIndex;
    
    if (isActive) {
      // 激活状态 - 金黄色
      const gradient = ctx.createLinearGradient(tabX, y, tabX, y + tabHeight);
      gradient.addColorStop(0, '#FFD54F');
      gradient.addColorStop(1, '#FFB300');
      ctx.fillStyle = gradient;
      roundRect(ctx, tabX, y, tabWidth, tabHeight, radius);
      ctx.fill();
      
      // 高光
      const highlight = ctx.createLinearGradient(tabX, y, tabX, y + tabHeight / 2);
      highlight.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
      highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = highlight;
      roundRect(ctx, tabX, y, tabWidth, tabHeight, radius);
      ctx.fill();
      
      // 文字
      ctx.fillStyle = '#3E2723';
      ctx.font = 'bold 28px sans-serif';
    } else {
      // 未激活状态 - 灰色
      ctx.fillStyle = 'rgba(224, 224, 224, 0.35)';
      roundRect(ctx, tabX, y, tabWidth, tabHeight, radius);
      ctx.fill();
      
      // 文字
      ctx.fillStyle = '#757575';
      ctx.font = 'bold 28px sans-serif';
    }
    
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tab, tabX + tabWidth / 2, y + tabHeight / 2);
  });
}
```

---

## 📝 修改步骤总结

### 第一步：更新颜色系统
1. 打开 `ui_theme.js`
2. 删除所有绿色主题定义
3. 复制上面的 `NEW_THEME` 配置

### 第二步：重写基础组件
1. 打开 `ui_primitives.js`
2. 替换 `drawButton()` 函数
3. 替换 `drawPanel()` 函数
4. 添加 `drawProgressBar()` 函数
5. 添加 `roundRect()` 辅助函数

### 第三步：更新主游戏界面
1. 找到绘制顶部HUD的代码
2. 使用 `drawPlayerCard()` 和 `drawCoinCard()`
3. 找到右侧按钮绘制代码，删除文字标签
4. 更新底部进度条
5. 更新底部主按钮

### 第四步：更新鸭棚弹窗
1. 找到鸭棚弹窗绘制函数
2. 使用 `drawModalBackground()`
3. 使用 `drawModalHeader()`
4. 使用 `drawCloseButton()`
5. 更新鸭子卡片绘制

### 第五步：更新商店弹窗
1. 类似鸭棚弹窗的修改
2. 使用 `drawShopItemCard()`

### 第六步：新增设置弹窗
1. 创建 `drawSettingsModal()` 函数
2. 实现音乐/音效开关
3. 实现功能按钮列表

### 第七步：新增仓库弹窗
1. 创建 `drawWarehouseModal()` 函数
2. 实现提示条
3. 实现Tab切换
4. 实现物品网格

### 第八步：添加触摸反馈
1. 创建 `TouchFeedbackManager` 类
2. 在所有按钮绘制时传入 `isPressed` 参数
3. 添加触摸事件监听

### 第九步：测试和调优
1. 测试所有按钮的触摸反馈
2. 检查颜色是否统一
3. 确认尺寸在750×1334下正常显示
4. 优化性能（避免过多阴影绘制）

---

## ⚠️ 注意事项

### Emoji渲染问题
Canvas原生不支持emoji，有以下解决方案：

1. **使用图片替代**（推荐）
```javascript
// 预加载emoji图片
const emojiImages = {
  '🦆': loadImage('assets/emoji/duck.png'),
  '💰': loadImage('assets/emoji/coin.png'),
  // ...
};

function drawEmoji(ctx, emoji, x, y, size) {
  const img = emojiImages[emoji];
  if (img) {
    ctx.drawImage(img, x - size/2, y - size/2, size, size);
  }
}
```

2. **使用微信小游戏API**
```javascript
// 微信小游戏支持emoji文字
ctx.font = '40px sans-serif';
ctx.fillText('🦆', x, y); // 直接绘制
```

### 性能优化
```javascript
// 1. 缓存静态元素到离屏Canvas
const offscreenCanvas = wx.createCanvas();
const offscreenCtx = offscreenCanvas.getContext('2d');

// 绘制一次弹窗背景
drawModalBackground(offscreenCtx, 0, 0, 680, 1100, 'cream');

// 使用时直接复制
ctx.drawImage(offscreenCanvas, modalX, modalY);

// 2. 减少不必要的阴影绘制
// 只在静态元素上使用阴影，动态元素用预渲染

// 3. 按需重绘
// 使用脏矩形技术，只重绘变化的区域
```

### 微信小游戏适配
```javascript
// 获取屏幕信息
const sysInfo = wx.getSystemInfoSync();
const { windowWidth, windowHeight, pixelRatio } = sysInfo;

// 设置Canvas尺寸
canvas.width = 750;
canvas.height = 1334;

// 设置显示尺寸
canvas.style.width = windowWidth + 'px';
canvas.style.height = windowHeight + 'px';

// 缩放上下文以匹配设计稿
const scale = Math.min(
  windowWidth / 750,
  windowHeight / 1334
);
ctx.scale(scale * pixelRatio, scale * pixelRatio);
```

---

## ✨ 设计亮点总结

1. **多层光影效果**：每个元素都有顶部高光、底部暗部、内侧高光边缘
2. **外发光默认显示**：重要元素的光晕不需要悬停即可看到
3. **触摸反馈**：所有可点击元素都有缩放反馈，关闭按钮还有旋转
4. **稀有度系统**：不同稀有度有不同的边框颜色和光环强度
5. **主题色区分**：金黄=主要操作，水蓝=次要操作，绿色=成功/确认
6. **圆角统一**：大圆角(48px弹窗、32px按钮)营造柔和感
7. **emoji装饰**：背景和UI都使用emoji增加趣味性

---

**文档版本**：v1.0  
**最后更新**：2024-01-09  
**适用范围**：微信小游戏 Canvas 2D / 750×1334竖屏
