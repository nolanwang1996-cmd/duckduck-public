# 📦 Canvas UI组件库 - 快速部署指南

本指南帮助你快速将Canvas UI组件库集成到"鸭鸭浮萍大作战"项目中。

## 🚀 快速部署步骤

### 步骤1：复制组件文件到项目

将以下文件复制到你的GitHub项目中：

```bash
# 在你的项目根目录执行

# 创建目录（如果不存在）
mkdir -p js/ui/components

# 复制组件文件
cp canvas-ui-library/components/*.js js/ui/components/

# 复制主入口文件
cp canvas-ui-library/UIComponents.js js/ui/

# 复制文档
cp canvas-ui-library/README.md docs/UI_COMPONENTS.md
cp canvas-ui-library/DEPLOY_GUIDE.md docs/
```

### 步骤2：验证依赖文件

确保以下文件在你的项目中存在：

```
js/
  env.js          ✓ (导出 ctx, screenWidth, screenHeight)
  ui_theme.js     ✓ (UI设计常量)
  utils.js        ✓ (drawSafe等工具函数)
```

### 步骤3：在代码中引入组件

#### 方式A：引入整个组件库

```javascript
// 在你的渲染文件或主文件中
const UI = require('./ui/UIComponents.js');

console.log('UI组件库版本:', UI.VERSION);

// 使用组件
UI.drawButton({ x: 100, y: 100, w: 160, h: 48, text: '测试按钮' });
```

#### 方式B：按需引入单个组件

```javascript
// 只引入需要的组件
const { drawButton, isPointInButton } = require('./ui/components/Button.js');
const { drawCard } = require('./ui/components/Card.js');
const { toastManager } = require('./ui/components/Toast.js');
```

### 步骤4：添加Toast到游戏循环

Toast组件需要在游戏循环中持续绘制：

```javascript
// 在 render.js 或主渲染函数中

const { toastManager } = require('./ui/components/Toast.js');

function drawFrame() {
  // ... 现有的绘制代码
  
  // 在最后绘制Toast（确保在最上层）
  toastManager.draw(screenWidth, screenHeight);
  
  // ... 继续其他逻辑
}
```

### 步骤5：测试组件

创建一个测试页面验证组件是否正常工作：

```javascript
// test_ui_components.js

const UI = require('./ui/UIComponents.js');
const { screenWidth, screenHeight, ctx } = require('./env.js');

function testComponents() {
  ctx.clearRect(0, 0, screenWidth, screenHeight);
  
  // 测试按钮
  UI.drawButton({
    x: 50,
    y: 50,
    w: 160,
    h: 48,
    text: '主按钮',
    variant: 'primary'
  });
  
  // 测试卡片
  UI.drawCard({
    x: 50,
    y: 120,
    w: 200,
    h: 150,
    title: '测试卡片',
    subtitle: '这是一个测试'
  });
  
  // 测试Toast
  UI.toastManager.show('组件测试成功！', 'success', 3000);
  
  console.log('✓ UI组件库测试完成');
}

module.exports = { testComponents };
```

---

## 🔄 替换现有UI组件

如果你想用新组件替换现有的UI代码：

### 替换按钮

**旧代码（render.js）：**
```javascript
drawPrettyButton({ 
  x: btnX, 
  y: btnY, 
  w: btnW, 
  h: btnH, 
  text: '确认',
  colorType: 'green'
});
```

**新代码：**
```javascript
const { drawButton } = require('./ui/components/Button.js');

drawButton({
  x: btnX,
  y: btnY,
  w: btnW,
  h: btnH,
  text: '确认',
  variant: 'primary',
  state: 'normal'
});
```

### 替换弹窗面板

**旧代码（modal_panel.js）：**
```javascript
const { drawModalPanel } = require('./ui/modal_panel.js');

drawModalPanel(rect, '标题', { showClose: true });
```

**新代码：**
```javascript
const { drawModal } = require('./ui/components/Modal.js');

drawModal({
  title: '标题',
  width: rect.w,
  height: rect.h,
  showClose: true,
  renderContent: (contentRect) => {
    // 绘制内容
  }
});
```

---

## 📝 集成到现有弹窗

### 示例：升级 barn_modal.js

```javascript
// barn_modal.js

const { drawModal } = require('./components/Modal.js');
const { drawButton } = require('./components/Button.js');
const { drawTabs } = require('./components/Tabs.js');
const { drawListItem } = require('./components/List.js');

function drawBarnModal() {
  const modalInfo = drawModal({
    id: 'barn',
    title: '鸭棚',
    renderContent: (contentRect) => {
      // 绘制标签页
      const tabsResult = drawTabs({
        x: contentRect.x,
        y: contentRect.y,
        w: contentRect.w,
        h: 40,
        tabs: [
          { label: '管理', value: 'manage' },
          { label: '扩建', value: 'upgrade' }
        ],
        activeTab: state.barnTab,
        variant: 'pills'
      });
      
      // 根据当前标签绘制内容
      if (state.barnTab === 'manage') {
        // 绘制鸭子列表
        state.ducks.forEach((duck, index) => {
          drawListItem({
            x: contentRect.x,
            y: contentRect.y + 60 + index * 60,
            w: contentRect.w,
            h: 60,
            title: duck.name,
            subtitle: `成长: ${duck.growth}%`,
            state: duck.selected ? 'selected' : 'normal'
          });
        });
      }
    },
    buttons: [
      { text: '关闭', variant: 'secondary' }
    ]
  });
  
  // 保存信息用于点击检测
  state._barnModalInfo = modalInfo;
}
```

---

## 🎯 常见使用场景

### 场景1：显示提示消息

```javascript
const { toastManager } = require('./ui/components/Toast.js');

// 成功提示
toastManager.show('保存成功！', 'success');

// 错误提示
toastManager.show('操作失败，请重试', 'error');

// 警告提示
toastManager.show('请先完成上一关', 'warning');

// 信息提示
toastManager.show('新功能已解锁', 'info');
```

### 场景2：创建设置面板

```javascript
const { drawModal } = require('./ui/components/Modal.js');
const { drawSwitch } = require('./ui/components/Switch.js');
const { drawButton } = require('./ui/components/Button.js');

function drawSettingsModal() {
  drawModal({
    title: '设置',
    renderContent: (contentRect) => {
      let currentY = contentRect.y + 20;
      
      // 音效开关
      drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: state.settings.soundEnabled,
        label: '音效'
      });
      currentY += 40;
      
      // 音乐开关
      drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: state.settings.musicEnabled,
        label: '音乐'
      });
      currentY += 40;
      
      // 震动开关
      drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: state.settings.vibrationEnabled,
        label: '震动反馈'
      });
    },
    buttons: [
      { text: '取消', variant: 'secondary' },
      { text: '保存', variant: 'primary' }
    ]
  });
}
```

### 场景3：创建商店列表

```javascript
const { drawCard } = require('./ui/components/Card.js');
const { drawButton } = require('./ui/components/Button.js');
const { drawBadge } = require('./ui/components/Badge.js');

function drawShopItems() {
  const items = [
    { name: '普通鸭', price: 100, icon: imgDuck },
    { name: '黄金鸭', price: 500, icon: imgGoldenDuck },
    { name: '彩虹鸭', price: 1000, icon: imgRainbowDuck }
  ];
  
  items.forEach((item, index) => {
    const cardX = 50;
    const cardY = 100 + index * 180;
    
    // 绘制商品卡片
    const cardInfo = drawCard({
      x: cardX,
      y: cardY,
      w: 650,
      h: 150,
      image: item.icon,
      imageHeight: 100,
      title: item.name,
      subtitle: `价格: ¥${item.price}`,
      hoverable: true,
      state: state.selectedItem === index ? 'selected' : 'normal'
    });
    
    // 绘制购买按钮
    drawButton({
      x: cardX + 650 - 120 - 12,
      y: cardY + 150 - 48 - 12,
      w: 120,
      h: 38,
      text: '购买',
      variant: 'primary',
      size: 'small'
    });
    
    // 如果有折扣，显示徽章
    if (item.discount) {
      drawBadge({
        x: cardX + 10,
        y: cardY + 10,
        text: `-${item.discount}%`,
        variant: 'danger',
        size: 'small'
      });
    }
  });
}
```

---

## 🐛 故障排除

### 问题1：组件不显示

**可能原因：**
- require路径不正确
- 依赖文件缺失

**解决方案：**
```javascript
// 检查路径
console.log('当前文件:', __filename);

// 验证依赖
const { ctx } = require('./env.js');
console.log('ctx存在:', !!ctx);

const { UI_COLORS } = require('./ui_theme.js');
console.log('UI_COLORS存在:', !!UI_COLORS);
```

### 问题2：Toast不显示

**可能原因：**
- 没有在游戏循环中调用 `toastManager.draw()`

**解决方案：**
```javascript
// 在主渲染函数的最后添加
const { toastManager } = require('./ui/components/Toast.js');

function render() {
  // ... 所有其他绘制代码
  
  // 最后绘制Toast
  toastManager.draw(screenWidth, screenHeight);
}
```

### 问题3：按钮点击无响应

**可能原因：**
- 没有保存按钮的区域信息
- 点击检测逻辑缺失

**解决方案：**
```javascript
// 绘制时保存区域
state.ui.myButton = drawButton({ ... });

// 点击检测
function handleTouch(x, y) {
  if (isPointInButton(x, y, state.ui.myButton)) {
    console.log('按钮被点击');
    // 执行操作
  }
}
```

---

## 📊 性能优化建议

### 1. 减少重绘

```javascript
// 使用脏标记
let needsRedraw = true;

function setState(newState) {
  state = { ...state, ...newState };
  needsRedraw = true;
}

function render() {
  if (!needsRedraw) return;
  
  // 绘制UI
  drawAllComponents();
  
  needsRedraw = false;
}
```

### 2. 缓存复杂计算

```javascript
// 缓存按钮区域
if (!state._cached_buttonRects) {
  state._cached_buttonRects = calculateButtonPositions();
}

// 使用缓存的值
state._cached_buttonRects.forEach(rect => {
  drawButton(rect);
});
```

### 3. 按需加载组件

```javascript
// 只在需要时引入组件
function openSettingsModal() {
  const { drawModal } = require('./ui/components/Modal.js');
  drawModal({ ... });
}
```

---

## ✅ 部署检查清单

部署完成后，请验证以下项目：

- [ ] 所有组件文件已复制到 `js/ui/components/`
- [ ] UIComponents.js 已复制到 `js/ui/`
- [ ] 依赖文件（env.js, ui_theme.js, utils.js）存在且正常
- [ ] Toast已添加到游戏循环
- [ ] 创建了测试页面并验证组件可用
- [ ] 更新了至少一个现有UI使用新组件
- [ ] 文档已复制到 `docs/` 目录

---

## 🔗 相关资源

- [组件使用文档](./README.md)
- [设计规范](../FIGMA_AI_DESIGN_BRIEF.md)
- [现有UI主题](../js/ui_theme.js)

---

## 💬 获取帮助

如果遇到问题：

1. 检查控制台错误信息
2. 验证依赖文件路径
3. 参考示例代码
4. 查看故障排除章节

---

**部署完成后，你将拥有一个完整、现代、易用的Canvas UI组件库！**

Happy Coding! 🦆
