# 🎨 Canvas UI Components Library

完整的Canvas 2D UI组件库，为"鸭鸭浮萍大作战"微信小游戏设计。

## 📦 组件列表

### 基础组件
- **Button** - 多样式按钮组件（主按钮、次按钮、危险按钮、Ghost按钮、文字按钮）
- **Input** - 输入框组件（支持文本、密码、数字类型）
- **Checkbox** - 复选框组件
- **Switch** - 开关组件
- **Progress** - 进度条组件（线性和圆形）

### 反馈组件
- **Toast** - 消息提示组件（成功、错误、警告、信息）

### 数据展示组件
- **Card** - 卡片组件
- **List** - 列表组件（滚动列表、列表项）
- **Tabs** - 标签页组件（默认、药丸、下划线样式）

## 🚀 快速开始

### 安装

将组件库文件复制到你的项目中：

```
js/
  ui/
    components/
      Button.js
      Input.js
      Checkbox.js
      Switch.js
      Progress.js
      Toast.js
      Card.js
      List.js
      Tabs.js
    UIComponents.js
```

### 引入组件

```javascript
// 引入单个组件
const { drawButton } = require('./ui/components/Button.js');

// 或引入整个组件库
const UI = require('./ui/UIComponents.js');
```

## 📖 组件使用指南

### Button - 按钮组件

#### 基本用法

```javascript
const { drawButton, isPointInButton } = require('./ui/components/Button.js');

// 绘制主按钮
const buttonRect = drawButton({
  x: 100,
  y: 100,
  w: 160,
  h: 48,
  text: '开始游戏',
  variant: 'primary',
  state: 'normal'
});

// 点击检测
function handleClick(touchX, touchY) {
  if (isPointInButton(touchX, touchY, buttonRect)) {
    console.log('按钮被点击');
  }
}
```

#### 属性说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | X坐标 |
| y | number | 0 | Y坐标 |
| w | number | 120 | 宽度 |
| h | number | 44 | 高度 |
| text | string | 'Button' | 按钮文字 |
| variant | string | 'primary' | 样式变体：'primary' \| 'secondary' \| 'danger' \| 'ghost' \| 'text' |
| state | string | 'normal' | 状态：'normal' \| 'hover' \| 'pressed' \| 'disabled' |
| icon | Image | null | 图标图片 |
| iconPosition | string | 'left' | 图标位置：'left' \| 'right' |
| size | string | 'medium' | 尺寸：'small' \| 'medium' \| 'large' |
| radius | number | null | 自定义圆角 |

#### 样式变体

```javascript
// 主按钮（绿色）
drawButton({ variant: 'primary', text: '确认' });

// 次按钮（棕色）
drawButton({ variant: 'secondary', text: '取消' });

// 危险按钮（红色）
drawButton({ variant: 'danger', text: '删除' });

// Ghost按钮（透明带边框）
drawButton({ variant: 'ghost', text: '了解更多' });

// 文字按钮（纯文字）
drawButton({ variant: 'text', text: '跳过' });
```

#### 尺寸预设

```javascript
// 小按钮
drawButton({ size: 'small', text: '小' });

// 中等按钮（默认）
drawButton({ size: 'medium', text: '中' });

// 大按钮
drawButton({ size: 'large', text: '大' });
```

---

### Input - 输入框组件

#### 基本用法

```javascript
const { drawInput } = require('./ui/components/Input.js');

// 绘制输入框
drawInput({
  x: 100,
  y: 100,
  w: 300,
  h: 44,
  value: '用户输入的内容',
  placeholder: '请输入...',
  state: 'normal',
  label: '用户名'
});
```

#### 属性说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | X坐标 |
| y | number | 0 | Y坐标 |
| w | number | 200 | 宽度 |
| h | number | 44 | 高度 |
| value | string | '' | 输入值 |
| placeholder | string | '请输入...' | 占位符 |
| state | string | 'normal' | 状态：'normal' \| 'focus' \| 'disabled' \| 'error' |
| type | string | 'text' | 类型：'text' \| 'password' \| 'number' |
| label | string | '' | 标签文字 |
| errorText | string | '' | 错误提示文字 |

#### 状态示例

```javascript
// 普通状态
drawInput({ state: 'normal' });

// 聚焦状态
drawInput({ state: 'focus' });

// 禁用状态
drawInput({ state: 'disabled' });

// 错误状态
drawInput({ 
  state: 'error', 
  errorText: '用户名不能为空' 
});
```

---

### Toast - 消息提示组件

#### 基本用法

```javascript
const { toastManager } = require('./ui/components/Toast.js');

// 显示成功提示
toastManager.show('操作成功！', 'success', 3000);

// 显示错误提示
toastManager.show('操作失败', 'error', 3000);

// 显示警告提示
toastManager.show('请注意', 'warning', 3000);

// 显示信息提示
toastManager.show('提示信息', 'info', 3000);

// 在游戏循环中绘制Toast
function gameLoop() {
  // ... 其他绘制代码
  
  toastManager.draw(screenWidth, screenHeight);
  
  // ... 继续游戏逻辑
}
```

#### API说明

| 方法 | 参数 | 说明 |
|------|------|------|
| show(message, type, duration) | message: string<br>type: 'success'\|'error'\|'warning'\|'info'<br>duration: number (毫秒) | 显示Toast消息 |
| draw(screenWidth, screenHeight) | screenWidth: number<br>screenHeight: number | 绘制所有Toast（在游戏循环中调用） |

---

### Card - 卡片组件

#### 基本用法

```javascript
const { drawCard } = require('./ui/components/Card.js');

// 绘制基础卡片
const cardRect = drawCard({
  x: 100,
  y: 100,
  w: 200,
  h: 150,
  title: '卡片标题',
  subtitle: '卡片副标题',
  state: 'normal'
});

// 带图片的卡片
drawCard({
  x: 100,
  y: 100,
  w: 200,
  h: 200,
  title: '卡片标题',
  subtitle: '卡片副标题',
  image: yourImageObject,
  imageHeight: 100,
  state: 'normal'
});
```

#### 属性说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | X坐标 |
| y | number | 0 | Y坐标 |
| w | number | 200 | 宽度 |
| h | number | 150 | 高度 |
| title | string | '' | 标题 |
| subtitle | string | '' | 副标题 |
| image | Image | null | 头部图片 |
| imageHeight | number | 100 | 图片高度 |
| state | string | 'normal' | 状态：'normal' \| 'hover' \| 'selected' |
| hoverable | boolean | false | 是否可悬停 |
| showShadow | boolean | true | 是否显示阴影 |

---

### List - 列表组件

#### 基本用法

```javascript
const { drawListItem, drawScrollList } = require('./ui/components/List.js');

// 绘制单个列表项
drawListItem({
  x: 100,
  y: 100,
  w: 300,
  h: 60,
  title: '列表项标题',
  subtitle: '列表项副标题',
  rightText: '右侧文字',
  state: 'normal'
});

// 绘制滚动列表
const items = [
  { title: '项目1', subtitle: '描述1' },
  { title: '项目2', subtitle: '描述2' },
  { title: '项目3', subtitle: '描述3' }
];

const listResult = drawScrollList({
  x: 100,
  y: 100,
  w: 300,
  h: 400,
  items: items,
  itemHeight: 60,
  scrollOffset: 0
});
```

#### 滚动列表自定义渲染

```javascript
drawScrollList({
  x: 100,
  y: 100,
  w: 300,
  h: 400,
  items: myItems,
  itemHeight: 80,
  scrollOffset: currentScrollOffset,
  renderItem: (item, index, x, y, w, h) => {
    // 自定义绘制每个列表项
    drawListItem({
      x, y, w, h,
      title: item.name,
      subtitle: item.description,
      icon: item.iconImage,
      state: item.selected ? 'selected' : 'normal'
    });
  }
});
```

---

### Tabs - 标签页组件

#### 基本用法

```javascript
const { drawTabs } = require('./ui/components/Tabs.js');

const tabs = [
  { label: '全部', value: 'all' },
  { label: '已完成', value: 'completed' },
  { label: '进行中', value: 'active' }
];

const tabsResult = drawTabs({
  x: 50,
  y: 100,
  w: 400,
  h: 40,
  tabs: tabs,
  activeTab: 'all',
  variant: 'default'
});

// 点击检测
function handleTabClick(touchX, touchY) {
  tabsResult.tabRects.forEach(({ tab, rect }) => {
    if (touchX >= rect.x && touchX <= rect.x + rect.w &&
        touchY >= rect.y && touchY <= rect.y + rect.h) {
      console.log('切换到标签:', tab.value);
    }
  });
}
```

#### 属性说明

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | X坐标 |
| y | number | 0 | Y坐标 |
| w | number | 400 | 总宽度 |
| h | number | 40 | 标签高度 |
| tabs | Array | [] | 标签数组 [{ label, value }] |
| activeTab | string | null | 当前激活的标签值 |
| variant | string | 'default' | 样式：'default' \| 'pills' \| 'underline' |

#### 样式变体

```javascript
// 默认样式
drawTabs({ variant: 'default' });

// 药丸样式
drawTabs({ variant: 'pills' });

// 下划线样式
drawTabs({ variant: 'underline' });
```

---

### Progress - 进度条组件

#### 基本用法

```javascript
const { drawProgress, drawCircularProgress } = require('./ui/components/Progress.js');

// 线性进度条
drawProgress({
  x: 100,
  y: 100,
  w: 300,
  h: 8,
  value: 65, // 0-100
  variant: 'success',
  showLabel: true
});

// 圆形进度条
drawCircularProgress({
  x: 200, // 中心点X
  y: 200, // 中心点Y
  radius: 40,
  value: 75, // 0-100
  lineWidth: 8,
  showLabel: true
});
```

#### 属性说明

**线性进度条**

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | X坐标 |
| y | number | 0 | Y坐标 |
| w | number | 200 | 宽度 |
| h | number | 8 | 高度 |
| value | number | 0 | 当前值（0-100） |
| variant | string | 'default' | 样式：'default' \| 'success' \| 'warning' \| 'danger' |
| showLabel | boolean | false | 是否显示百分比 |
| color | string | null | 自定义颜色 |

**圆形进度条**

| 属性 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| x | number | 0 | 中心点X坐标 |
| y | number | 0 | 中心点Y坐标 |
| radius | number | 40 | 半径 |
| value | number | 0 | 当前值（0-100） |
| lineWidth | number | 8 | 线宽 |
| showLabel | boolean | true | 是否显示百分比 |
| color | string | UI_COLORS.uiAccent | 进度条颜色 |

---

## 🎨 设计规范

所有组件遵循统一的设计系统（`js/ui_theme.js`）：

### 颜色系统

```javascript
// 背景色
uiBg: 'rgba(0,0,0,0.55)'              // 遮罩背景
uiPanel: 'rgba(255,255,255,0.18)'     // 面板背景（玻璃效果）

// 文字色
uiText: '#FFFFFF'                      // 主文字
uiTextMuted: 'rgba(255,255,255,0.78)' // 次要文字

// 强调色
uiAccent: '#4CAF50'                    // 绿色（主题色）
uiDanger: '#E53935'                    // 红色（危险）
uiWarning: '#FF9800'                   // 橙色（警告）
uiInfo: '#2196F3'                      // 蓝色（信息）
```

### 圆角系统

```javascript
R_PANEL: 22    // 面板圆角
R_BTN: 28      // 按钮圆角
R_BADGE: 16    // 徽章圆角
```

### 字体系统

```javascript
fontTitle: 26   // 标题
fontBody: 20    // 正文
fontSmall: 16   // 小字体
fontTiny: 14    // 极小字体
```

### 阴影系统

```javascript
// 软阴影（面板、卡片）
shadowSoft: {
  color: 'rgba(0,0,0,0.22)',
  offsetX: 3,
  offsetY: 6,
  blur: 12
}

// 重阴影（按钮）
shadowHeavy: {
  color: 'rgba(0,0,0,0.30)',
  offsetX: 2,
  offsetY: 4,
  blur: 8
}
```

---

## 💡 最佳实践

### 1. 组件状态管理

```javascript
// 在游戏状态中保存UI元素信息
state.ui = {
  buttons: {},
  scrollOffset: 0,
  activeTab: 'all'
};

// 绘制时保存返回的区域信息
state.ui.buttons.startButton = drawButton({
  x: 100, y: 100, w: 160, h: 48,
  text: '开始游戏'
});

// 点击检测
function handleTouch(x, y) {
  if (isPointInButton(x, y, state.ui.buttons.startButton)) {
    // 处理点击
  }
}
```

### 2. 响应式布局

```javascript
const { screenWidth, screenHeight } = require('./env.js');

// 居中布局
const buttonW = 160;
const buttonH = 48;
const buttonX = (screenWidth - buttonW) / 2;
const buttonY = screenHeight - 100;

drawButton({
  x: buttonX,
  y: buttonY,
  w: buttonW,
  h: buttonH,
  text: '确认'
});
```

### 3. 交互反馈

```javascript
// 记录按钮状态
let buttonState = 'normal';

function handleTouchStart(x, y) {
  if (isPointInButton(x, y, buttonRect)) {
    buttonState = 'pressed';
  }
}

function handleTouchEnd(x, y) {
  if (buttonState === 'pressed') {
    buttonState = 'normal';
    // 执行点击操作
  }
}

// 绘制时使用状态
drawButton({
  ...buttonOptions,
  state: buttonState
});
```

### 4. 性能优化

```javascript
// 只在需要时重绘
let needsRedraw = true;

function draw() {
  if (!needsRedraw) return;
  
  // 绘制所有UI组件
  drawButton(...);
  drawCard(...);
  
  needsRedraw = false;
}

// 状态改变时标记需要重绘
function handleStateChange() {
  needsRedraw = true;
}
```

---

## 📝 完整示例

### 示例1：登录界面

```javascript
const { drawInput } = require('./ui/components/Input.js');
const { drawButton, isPointInButton } = require('./ui/components/Button.js');
const { screenWidth, screenHeight } = require('./env.js');

function drawLoginScreen() {
  const centerX = screenWidth / 2;
  
  // 标题
  ctx.font = 'bold 32px Arial';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('鸭鸭浮萍大作战', centerX, 150);
  
  // 用户名输入框
  drawInput({
    x: centerX - 150,
    y: 250,
    w: 300,
    h: 44,
    label: '用户名',
    placeholder: '请输入用户名',
    value: gameState.username,
    state: gameState.usernameFocused ? 'focus' : 'normal'
  });
  
  // 密码输入框
  drawInput({
    x: centerX - 150,
    y: 350,
    w: 300,
    h: 44,
    label: '密码',
    placeholder: '请输入密码',
    value: gameState.password,
    type: 'password',
    state: gameState.passwordFocused ? 'focus' : 'normal'
  });
  
  // 登录按钮
  gameState.ui.loginButton = drawButton({
    x: centerX - 100,
    y: 450,
    w: 200,
    h: 50,
    text: '登录',
    variant: 'primary',
    size: 'large',
    state: gameState.loginButtonState
  });
  
  // 注册按钮
  gameState.ui.registerButton = drawButton({
    x: centerX - 100,
    y: 520,
    w: 200,
    h: 50,
    text: '注册',
    variant: 'secondary',
    size: 'large'
  });
}
```

### 示例2：设置面板

```javascript
const { drawTabs } = require('./ui/components/Tabs.js');
const { drawSwitch } = require('./ui/components/Switch.js');
const { drawButton } = require('./ui/components/Button.js');

function drawSettingsPanel() {
  // 标签页
  const tabsResult = drawTabs({
    x: 50,
    y: 100,
    w: 650,
    h: 40,
    tabs: [
      { label: '游戏设置', value: 'game' },
      { label: '音效设置', value: 'audio' },
      { label: '关于', value: 'about' }
    ],
    activeTab: gameState.settingsTab,
    variant: 'pills'
  });
  
  // 根据当前标签显示内容
  if (gameState.settingsTab === 'audio') {
    // 音效开关
    drawSwitch({
      x: 100,
      y: 180,
      w: 44,
      h: 24,
      checked: gameState.settings.soundEnabled,
      label: '音效'
    });
    
    // 音乐开关
    drawSwitch({
      x: 100,
      y: 230,
      w: 44,
      h: 24,
      checked: gameState.settings.musicEnabled,
      label: '音乐'
    });
  }
  
  // 保存按钮
  drawButton({
    x: 275,
    y: 1200,
    w: 200,
    h: 50,
    text: '保存设置',
    variant: 'primary'
  });
}
```

---

## 🔧 集成到现有项目

### 1. 复制组件文件

将`components`文件夹和`UIComponents.js`复制到你的项目的`js/ui/`目录下。

### 2. 确保依赖文件存在

组件库依赖以下文件（你的项目中应该已经有了）：
- `js/env.js` - 导出 ctx, screenWidth, screenHeight
- `js/ui_theme.js` - UI设计常量
- `js/utils.js` - drawSafe等工具函数

### 3. 在游戏中使用

```javascript
// 在游戏主文件或渲染文件中引入
const UI = require('./ui/UIComponents.js');

// 使用组件
function drawGameUI() {
  UI.drawButton({ ... });
  UI.drawCard({ ... });
  UI.toastManager.draw(screenWidth, screenHeight);
}
```

---

## 📄 License

MIT License - 自由使用于"鸭鸭浮萍大作战"项目

---

## 🤝 贡献

如需添加新组件或改进现有组件，请遵循以下规范：
1. 使用Canvas 2D API绘制
2. 遵循现有设计系统（ui_theme.js）
3. 提供完整的参数说明
4. 返回组件区域信息用于点击检测
5. 添加使用示例到文档

---

**版本**: 1.0.0  
**更新时间**: 2024年12月

Made with ❤️ for DuckDuck Game
