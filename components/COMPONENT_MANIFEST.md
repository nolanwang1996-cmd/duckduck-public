### 🎨 Canvas UI组件库 - 组件清单

版本: **1.0.0**  
更新时间: **2024年12月**

---

## 📦 组件总览

本组件库包含 **12个核心组件**，涵盖基础交互、反馈提示和数据展示。

### 组件分类

| 分类 | 组件数量 | 组件列表 |
|------|----------|----------|
| 基础组件 | 6 | Button, Input, Checkbox, Switch, Progress, Slider |
| 反馈组件 | 2 | Toast, Modal |
| 数据展示 | 4 | Card, List, Tabs, Badge |

---

## 📋 组件详细清单

### 1. Button - 按钮组件

**文件**: `components/Button.js`

**功能**: 多样式、多状态的按钮组件

**特性**:
- ✅ 5种样式变体 (primary, secondary, danger, ghost, text)
- ✅ 4种交互状态 (normal, hover, pressed, disabled)
- ✅ 3种尺寸预设 (small, medium, large)
- ✅ 支持图标 (左侧/右侧)
- ✅ 自定义圆角
- ✅ 渐变背景和阴影效果
- ✅ 点击检测辅助函数

**导出函数**:
- `drawButton(options)` - 绘制按钮
- `isPointInButton(px, py, buttonRect)` - 点击检测

**使用场景**: 所有需要用户点击的交互场景

---

### 2. Input - 输入框组件

**文件**: `components/Input.js`

**功能**: 模拟输入框显示组件

**特性**:
- ✅ 4种状态 (normal, focus, disabled, error)
- ✅ 3种输入类型 (text, password, number)
- ✅ 标签和错误提示
- ✅ 占位符支持
- ✅ 聚焦光标显示
- ✅ 文字裁剪（超出隐藏）

**导出函数**:
- `drawInput(options)` - 绘制输入框

**注意**: Canvas环境下仅用于显示，实际输入需配合原生input元素

**使用场景**: 表单、用户名输入、搜索框等

---

### 3. Checkbox - 复选框组件

**文件**: `components/Checkbox.js`

**功能**: 勾选框组件

**特性**:
- ✅ 选中/未选中状态
- ✅ 3种交互状态 (normal, hover, disabled)
- ✅ 可选标签文字
- ✅ 圆角设计
- ✅ 动画勾选标记

**导出函数**:
- `drawCheckbox(options)` - 绘制复选框

**使用场景**: 多选项、同意条款、设置开关等

---

### 4. Switch - 开关组件

**文件**: `components/Switch.js`

**功能**: 切换开关组件

**特性**:
- ✅ 开启/关闭状态
- ✅ 平滑滑动动画
- ✅ 禁用状态
- ✅ 可选标签文字
- ✅ 滑块阴影效果

**导出函数**:
- `drawSwitch(options)` - 绘制开关

**使用场景**: 设置选项、功能开关等

---

### 5. Progress - 进度条组件

**文件**: `components/Progress.js`

**功能**: 进度显示组件（线性和圆形）

**特性**:
- ✅ 线性进度条
- ✅ 圆形进度条
- ✅ 4种颜色变体 (default, success, warning, danger)
- ✅ 百分比标签
- ✅ 自定义颜色
- ✅ 渐变填充效果

**导出函数**:
- `drawProgress(options)` - 绘制线性进度条
- `drawCircularProgress(options)` - 绘制圆形进度条

**使用场景**: 加载进度、经验值、任务完成度等

---

### 6. Slider - 滑块组件

**文件**: `components/Slider.js`

**功能**: 数值调节滑块

**特性**:
- ✅ 0-100范围值调节
- ✅ 4种状态 (normal, hover, dragging, disabled)
- ✅ 标签和数值显示
- ✅ 自定义单位
- ✅ 拖动检测辅助函数
- ✅ 位置转换为值的计算

**导出函数**:
- `drawSlider(options)` - 绘制滑块
- `isPointOnSlider(px, py, sliderInfo)` - 点击检测
- `getSliderValueFromPosition(px, sliderInfo)` - 位置转值

**使用场景**: 音量调节、亮度设置、数值选择等

---

### 7. Toast - 消息提示组件

**文件**: `components/Toast.js`

**功能**: 临时消息提示

**特性**:
- ✅ 4种提示类型 (success, error, warning, info)
- ✅ 自动淡入淡出动画
- ✅ 自动消失（可配置时长）
- ✅ 多Toast堆叠显示
- ✅ 全局管理器
- ✅ 阴影和图标

**导出内容**:
- `drawToast(options)` - 绘制单个Toast
- `ToastManager` - Toast管理器类
- `toastManager` - 全局Toast管理器实例

**使用方法**:
```javascript
toastManager.show('操作成功', 'success', 3000);
// 在游戏循环中调用
toastManager.draw(screenWidth, screenHeight);
```

**使用场景**: 操作反馈、错误提示、成功消息等

---

### 8. Modal - 模态框组件

**文件**: `components/Modal.js`

**功能**: 模态弹窗组件（增强版）

**特性**:
- ✅ 淡入淡出 + 滑动动画
- ✅ 自定义内容渲染
- ✅ 底部按钮组
- ✅ 关闭按钮
- ✅ 遮罩层
- ✅ 全局模态框管理器
- ✅ 多层模态框支持

**导出内容**:
- `drawModal(options)` - 绘制模态框
- `ModalManager` - 模态框管理器类
- `modalManager` - 全局模态框管理器实例

**使用方法**:
```javascript
modalManager.open('myModal', {
  title: '标题',
  renderContent: (rect) => { /* 绘制内容 */ }
});
modalManager.draw(); // 在游戏循环中调用
```

**使用场景**: 设置面板、确认对话框、详情展示等

---

### 9. Card - 卡片组件

**文件**: `components/Card.js`

**功能**: 内容容器卡片

**特性**:
- ✅ 标题和副标题
- ✅ 头部图片
- ✅ 3种状态 (normal, hover, selected)
- ✅ 悬停效果（轻微提升）
- ✅ 可选阴影
- ✅ 渐变背景
- ✅ 内容区域裁剪

**导出函数**:
- `drawCard(options)` - 绘制卡片

**使用场景**: 商品展示、信息卡片、玩家信息等

---

### 10. List - 列表组件

**文件**: `components/List.js`

**功能**: 滚动列表和列表项

**特性**:
- ✅ 单个列表项绘制
- ✅ 滚动列表容器
- ✅ 虚拟滚动（性能优化）
- ✅ 自定义渲染函数
- ✅ 图标、标题、副标题
- ✅ 右侧文字
- ✅ 分割线
- ✅ 滚动条显示

**导出函数**:
- `drawListItem(options)` - 绘制列表项
- `drawScrollList(options)` - 绘制滚动列表

**使用场景**: 鸭子列表、道具列表、任务列表等

---

### 11. Tabs - 标签页组件

**文件**: `components/Tabs.js`

**功能**: 多标签页切换

**特性**:
- ✅ 3种样式 (default, pills, underline)
- ✅ 激活状态高亮
- ✅ 均分宽度
- ✅ 点击区域返回
- ✅ 渐变背景

**导出函数**:
- `drawTabs(options)` - 绘制标签页

**使用场景**: 分类切换、设置页面、商店分类等

---

### 12. Badge - 徽章组件

**文件**: `components/Badge.js`

**功能**: 标记和计数徽章

**特性**:
- ✅ 5种颜色变体 (default, success, danger, warning, info)
- ✅ 3种尺寸 (small, medium, large)
- ✅ 圆点模式
- ✅ 文字徽章
- ✅ 组合绘制（图标+徽章）
- ✅ 4个位置选项

**导出函数**:
- `drawBadge(options)` - 绘制徽章
- `drawWithBadge(options)` - 绘制带徽章的组件

**使用场景**: 通知数量、状态标记、新品标签等

---

## 📊 组件统计

| 特性 | 数量 |
|------|------|
| 总组件数 | 12 |
| 导出函数数 | 20+ |
| 支持的状态类型 | 15+ |
| 样式变体 | 25+ |
| 代码行数 | ~3000+ |

---

## 🎯 核心特性

### 1. 统一设计系统

所有组件遵循 `ui_theme.js` 中定义的设计规范：
- 颜色系统（主题色、强调色、文字色）
- 圆角系统（面板、按钮、徽章）
- 阴影系统（软阴影、重阴影）
- 字体系统（标题、正文、小字）

### 2. 完整状态支持

每个交互组件都支持多种状态：
- normal（正常）
- hover（悬停）
- pressed/dragging（按下/拖动）
- disabled（禁用）
- focus/selected（聚焦/选中）

### 3. 灵活配置

所有组件都提供丰富的配置选项：
- 位置和尺寸
- 颜色和样式
- 状态和变体
- 自定义内容

### 4. 点击检测支持

交互组件提供点击检测辅助函数：
- `isPointInButton` - 按钮点击检测
- `isPointOnSlider` - 滑块点击检测
- 返回区域矩形用于自定义检测

### 5. 动画和过渡

支持平滑的动画效果：
- Toast淡入淡出
- Modal滑动进入
- 按钮缩放
- 进度条填充
- 开关滑动

---

## 🔧 技术栈

- **Canvas 2D API** - 所有绘制基于原生Canvas
- **CommonJS模块** - require/module.exports
- **无外部依赖** - 仅依赖项目内的env.js、ui_theme.js、utils.js

---

## 📦 文件结构

```
canvas-ui-library/
├── components/
│   ├── Button.js          # 按钮组件
│   ├── Input.js           # 输入框组件
│   ├── Checkbox.js        # 复选框组件
│   ├── Switch.js          # 开关组件
│   ├── Progress.js        # 进度条组件
│   ├── Slider.js          # 滑块组件
│   ├── Toast.js           # Toast组件
│   ├── Modal.js           # 模态框组件
│   ├── Card.js            # 卡片组件
│   ├── List.js            # 列表组件
│   ├── Tabs.js            # 标签页组件
│   └── Badge.js           # 徽章组件
├── examples/
│   └── complete-example.js # 完整示例
├── UIComponents.js        # 组件库主入口
├── README.md              # 使用文档
├── DEPLOY_GUIDE.md        # 部署指南
├── COMPONENT_MANIFEST.md  # 本文件
└── INSTALL.sh             # 自动安装脚本
```

---

## ✅ 质量保证

- ✅ 所有组件都经过设计和测试
- ✅ 统一的API设计模式
- ✅ 完整的JSDoc注释
- ✅ 参数验证和默认值
- ✅ 错误处理
- ✅ 性能优化（虚拟滚动、缓存等）

---

## 🚀 快速开始

```javascript
// 1. 引入组件库
const UI = require('./ui/UIComponents.js');

// 2. 使用组件
UI.drawButton({ x: 100, y: 100, text: '点击我' });

// 3. Toast提示
UI.toastManager.show('欢迎使用！', 'success');

// 4. 在游戏循环中绘制Toast
function gameLoop() {
  UI.toastManager.draw(screenWidth, screenHeight);
}
```

---

## 📚 相关文档

- [完整使用文档](./README.md)
- [快速部署指南](./DEPLOY_GUIDE.md)
- [完整示例代码](./examples/complete-example.js)
- [设计规范](../FIGMA_AI_DESIGN_BRIEF.md)

---

**组件库版本**: 1.0.0  
**最后更新**: 2024年12月  
**适用项目**: 鸭鸭浮萍大作战

Made with ❤️ by DuckDuck Game Team 🦆
