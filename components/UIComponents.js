/**
 * 🎨 Canvas UI Components Library
 * 完整的Canvas 2D UI组件库
 * 
 * 为"鸭鸭浮萍大作战"微信小游戏设计
 * 基于750×1334竖屏设计
 */

// 基础组件
const Button = require('./components/Button.js');
const Input = require('./components/Input.js');
const Checkbox = require('./components/Checkbox.js');
const Switch = require('./components/Switch.js');
const Progress = require('./components/Progress.js');
const Slider = require('./components/Slider.js');

// 反馈组件
const Toast = require('./components/Toast.js');
const Modal = require('./components/Modal.js');

// 数据展示组件
const Card = require('./components/Card.js');
const List = require('./components/List.js');
const Tabs = require('./components/Tabs.js');
const Badge = require('./components/Badge.js');

/**
 * 组件库版本
 */
const VERSION = '1.0.0';

/**
 * 组件库元信息
 */
const META = {
  name: 'DuckDuck Canvas UI Library',
  version: VERSION,
  description: '为Canvas 2D游戏设计的完整UI组件库',
  author: 'DuckDuck Game Team',
  designSpec: {
    screenWidth: 750,
    screenHeight: 1334,
    orientation: 'portrait'
  },
  components: {
    basic: ['Button', 'Input', 'Checkbox', 'Switch', 'Progress', 'Slider'],
    feedback: ['Toast', 'Modal'],
    display: ['Card', 'List', 'Tabs', 'Badge']
  }
};

/**
 * 导出所有组件
 */
module.exports = {
  // 元信息
  VERSION,
  META,

  // 基础组件
  ...Button,
  ...Input,
  ...Checkbox,
  ...Switch,
  ...Progress,
  ...Slider,

  // 反馈组件
  ...Toast,
  ...Modal,

  // 数据展示组件
  ...Card,
  ...List,
  ...Tabs,
  ...Badge,

  // 便捷访问（按组件分类）
  components: {
    Button,
    Input,
    Checkbox,
    Switch,
    Progress,
    Slider,
    Toast,
    Modal,
    Card,
    List,
    Tabs,
    Badge
  }
};
