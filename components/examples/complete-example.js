/**
 * 🎨 Canvas UI组件库 - 完整使用示例
 * 
 * 这个文件展示了如何使用所有组件创建一个完整的游戏UI界面
 */

// 引入组件库
const UI = require('../UIComponents.js');
const { ctx, screenWidth, screenHeight } = require('../../env.js');

// 游戏状态
const gameState = {
  // UI状态
  currentScreen: 'home', // 'home' | 'game' | 'settings' | 'shop'
  
  // 按钮区域（用于点击检测）
  buttons: {},
  
  // 设置
  settings: {
    soundEnabled: true,
    musicEnabled: true,
    vibrationEnabled: false,
    volume: 75
  },
  
  // 游戏数据
  player: {
    level: 5,
    coins: 1250,
    experience: 65
  },
  
  // 商店数据
  shopItems: [
    { id: 1, name: '普通鸭', price: 100, owned: 5 },
    { id: 2, name: '黄金鸭', price: 500, owned: 2 },
    { id: 3, name: '彩虹鸭', price: 1000, owned: 0 }
  ],
  
  // Toast和Modal状态
  sliderDragging: false,
  sliderValue: 75
};

/**
 * 绘制主页面
 */
function drawHomeScreen() {
  ctx.fillStyle = '#87CEEB';
  ctx.fillRect(0, 0, screenWidth, screenHeight);
  
  // 标题
  ctx.font = 'bold 36px Arial';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 6;
  ctx.strokeText('鸭鸭浮萍大作战', screenWidth / 2, 150);
  ctx.fillText('鸭鸭浮萍大作战', screenWidth / 2, 150);
  
  // 玩家信息卡片
  const cardInfo = UI.drawCard({
    x: (screenWidth - 600) / 2,
    y: 200,
    w: 600,
    h: 120,
    title: `Lv.${gameState.player.level} 玩家`,
    subtitle: `金币: ${gameState.player.coins} | 经验: ${gameState.player.experience}%`
  });
  
  // 经验进度条
  UI.drawProgress({
    x: cardInfo.contentRect.x,
    y: cardInfo.contentRect.y + 60,
    w: cardInfo.contentRect.w,
    h: 10,
    value: gameState.player.experience,
    variant: 'success',
    showLabel: false
  });
  
  // 主要按钮
  const centerX = screenWidth / 2;
  
  gameState.buttons.startGame = UI.drawButton({
    x: centerX - 150,
    y: 400,
    w: 300,
    h: 60,
    text: '开始游戏',
    variant: 'primary',
    size: 'large'
  });
  
  gameState.buttons.goToShop = UI.drawButton({
    x: centerX - 150,
    y: 480,
    w: 300,
    h: 60,
    text: '商店',
    variant: 'secondary',
    size: 'large'
  });
  
  gameState.buttons.settings = UI.drawButton({
    x: centerX - 150,
    y: 560,
    w: 300,
    h: 60,
    text: '设置',
    variant: 'ghost',
    size: 'large'
  });
  
  // 版本信息
  ctx.font = '12px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.textAlign = 'center';
  ctx.fillText(`UI组件库版本: ${UI.VERSION}`, screenWidth / 2, screenHeight - 20);
}

/**
 * 绘制游戏界面
 */
function drawGameScreen() {
  // 游戏背景
  ctx.fillStyle = '#4EC5A5';
  ctx.fillRect(0, 0, screenWidth, screenHeight);
  
  // 顶部HUD
  drawGameHUD();
  
  // 中央游戏区域
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(50, 150, screenWidth - 100, screenHeight - 300);
  
  // 游戏提示
  ctx.font = '20px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('游戏区域...', screenWidth / 2, screenHeight / 2);
  
  // 返回按钮
  gameState.buttons.backToHome = UI.drawButton({
    x: 50,
    y: screenHeight - 100,
    w: 120,
    h: 48,
    text: '返回',
    variant: 'secondary'
  });
}

/**
 * 绘制游戏HUD
 */
function drawGameHUD() {
  const hudY = 20;
  const hudH = 80;
  
  // 金币卡片
  UI.drawCard({
    x: 50,
    y: hudY,
    w: 200,
    h: hudH,
    title: '💰 金币',
    subtitle: gameState.player.coins.toString()
  });
  
  // 等级卡片
  UI.drawCard({
    x: 270,
    y: hudY,
    w: 200,
    h: hudH,
    title: '⭐ 等级',
    subtitle: `Lv.${gameState.player.level}`
  });
  
  // 进度卡片
  const progressCard = UI.drawCard({
    x: 490,
    y: hudY,
    w: 250,
    h: hudH,
    title: '经验值',
    subtitle: ''
  });
  
  // 在卡片中绘制进度条
  UI.drawProgress({
    x: progressCard.contentRect.x,
    y: progressCard.contentRect.y + 20,
    w: progressCard.contentRect.w,
    h: 8,
    value: gameState.player.experience,
    variant: 'success',
    showLabel: true
  });
}

/**
 * 绘制设置界面
 */
function drawSettingsScreen() {
  // 背景
  ctx.fillStyle = '#5D4E6D';
  ctx.fillRect(0, 0, screenWidth, screenHeight);
  
  // 使用Modal组件
  const modalInfo = UI.drawModal({
    id: 'settings',
    title: '设置',
    width: 650,
    height: 800,
    renderContent: (contentRect) => {
      let currentY = contentRect.y + 20;
      
      // 标签页
      const tabsResult = UI.drawTabs({
        x: contentRect.x,
        y: currentY,
        w: contentRect.w,
        h: 40,
        tabs: [
          { label: '音频', value: 'audio' },
          { label: '游戏', value: 'game' },
          { label: '关于', value: 'about' }
        ],
        activeTab: 'audio',
        variant: 'pills'
      });
      
      currentY += 60;
      
      // 音效开关
      UI.drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: gameState.settings.soundEnabled,
        label: '音效'
      });
      currentY += 50;
      
      // 音乐开关
      UI.drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: gameState.settings.musicEnabled,
        label: '音乐'
      });
      currentY += 50;
      
      // 震动开关
      UI.drawSwitch({
        x: contentRect.x + 20,
        y: currentY,
        checked: gameState.settings.vibrationEnabled,
        label: '震动反馈'
      });
      currentY += 60;
      
      // 音量滑块
      const sliderInfo = UI.drawSlider({
        x: contentRect.x + 20,
        y: currentY,
        w: contentRect.w - 40,
        value: gameState.sliderValue,
        label: '音量',
        showValue: true,
        state: gameState.sliderDragging ? 'dragging' : 'normal'
      });
      
      // 保存滑块信息用于交互
      gameState.volumeSlider = sliderInfo;
    },
    buttons: [
      { text: '取消', variant: 'secondary' },
      { text: '保存', variant: 'primary' }
    ]
  });
  
  gameState.settingsModal = modalInfo;
}

/**
 * 绘制商店界面
 */
function drawShopScreen() {
  // 背景
  ctx.fillStyle = '#7B68A6';
  ctx.fillRect(0, 0, screenWidth, screenHeight);
  
  // 标题
  ctx.font = 'bold 28px Arial';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 5;
  ctx.strokeText('商店', screenWidth / 2, 60);
  ctx.fillText('商店', screenWidth / 2, 60);
  
  // 商品列表
  const listItems = gameState.shopItems.map(item => ({
    title: item.name,
    subtitle: `价格: ¥${item.price}`,
    rightText: `已拥有: ${item.owned}`,
    _data: item
  }));
  
  const listResult = UI.drawScrollList({
    x: 50,
    y: 100,
    w: 650,
    h: 900,
    items: listItems,
    itemHeight: 80,
    scrollOffset: 0,
    renderItem: (item, index, x, y, w, h) => {
      // 自定义渲染商品项
      UI.drawListItem({
        x, y, w, h,
        title: item.title,
        subtitle: item.subtitle,
        rightText: item.rightText,
        showDivider: index < listItems.length - 1
      });
      
      // 购买按钮
      UI.drawButton({
        x: x + w - 120 - 12,
        y: y + h - 38 - 6,
        w: 120,
        h: 38,
        text: '购买',
        variant: 'primary',
        size: 'small'
      });
      
      // 如果是新品，显示徽章
      if (item._data.id === 3) {
        UI.drawBadge({
          x: x + 12,
          y: y + 12,
          text: 'NEW',
          variant: 'danger',
          size: 'small'
        });
      }
    }
  });
  
  // 返回按钮
  gameState.buttons.backFromShop = UI.drawButton({
    x: 50,
    y: screenHeight - 100,
    w: 120,
    h: 48,
    text: '返回',
    variant: 'secondary'
  });
  
  // 金币显示
  UI.drawCard({
    x: 200,
    y: screenHeight - 100,
    w: 250,
    h: 48,
    title: `💰 ${gameState.player.coins}`
  });
}

/**
 * 主渲染函数
 */
function render() {
  // 清空画布
  ctx.clearRect(0, 0, screenWidth, screenHeight);
  
  // 根据当前屏幕渲染
  switch (gameState.currentScreen) {
    case 'home':
      drawHomeScreen();
      break;
    case 'game':
      drawGameScreen();
      break;
    case 'settings':
      drawSettingsScreen();
      break;
    case 'shop':
      drawShopScreen();
      break;
  }
  
  // 始终绘制Toast（在最上层）
  UI.toastManager.draw(screenWidth, screenHeight);
}

/**
 * 点击事件处理
 */
function handleClick(x, y) {
  // 主页按钮
  if (gameState.currentScreen === 'home') {
    if (UI.isPointInButton(x, y, gameState.buttons.startGame)) {
      gameState.currentScreen = 'game';
      UI.toastManager.show('游戏开始！', 'success');
    } else if (UI.isPointInButton(x, y, gameState.buttons.goToShop)) {
      gameState.currentScreen = 'shop';
      UI.toastManager.show('欢迎来到商店', 'info');
    } else if (UI.isPointInButton(x, y, gameState.buttons.settings)) {
      gameState.currentScreen = 'settings';
    }
  }
  
  // 游戏界面按钮
  else if (gameState.currentScreen === 'game') {
    if (UI.isPointInButton(x, y, gameState.buttons.backToHome)) {
      gameState.currentScreen = 'home';
      UI.toastManager.show('已返回主页', 'info');
    }
  }
  
  // 商店界面按钮
  else if (gameState.currentScreen === 'shop') {
    if (UI.isPointInButton(x, y, gameState.buttons.backFromShop)) {
      gameState.currentScreen = 'home';
    }
  }
  
  // 设置界面
  else if (gameState.currentScreen === 'settings') {
    const modalInfo = gameState.settingsModal;
    if (modalInfo) {
      // 检查关闭按钮
      if (modalInfo.closeButtonRect) {
        const btn = modalInfo.closeButtonRect;
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          gameState.currentScreen = 'home';
          UI.toastManager.show('设置已关闭', 'info');
          return;
        }
      }
      
      // 检查底部按钮
      modalInfo.buttonRects.forEach(({ button, rect }) => {
        if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
          if (button.text === '保存') {
            UI.toastManager.show('设置已保存', 'success');
            gameState.currentScreen = 'home';
          } else {
            gameState.currentScreen = 'home';
          }
        }
      });
    }
  }
  
  render();
}

/**
 * 滑块拖动处理
 */
function handleSliderDrag(x, y) {
  if (gameState.volumeSlider) {
    const { isPointOnSlider, getSliderValueFromPosition } = UI.components.Slider;
    
    if (isPointOnSlider(x, y, gameState.volumeSlider)) {
      gameState.sliderDragging = true;
      gameState.sliderValue = getSliderValueFromPosition(x, gameState.volumeSlider);
      render();
    }
  }
}

function handleSliderRelease() {
  if (gameState.sliderDragging) {
    gameState.sliderDragging = false;
    gameState.settings.volume = Math.round(gameState.sliderValue);
    UI.toastManager.show(`音量已设置为 ${gameState.settings.volume}%`, 'info');
    render();
  }
}

/**
 * 导出示例模块
 */
module.exports = {
  render,
  handleClick,
  handleSliderDrag,
  handleSliderRelease,
  gameState
};
