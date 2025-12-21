/**
 * 🟢 Barn Modal (闭环版)
 * 目标：彻底避免"首次进入鸭棚点收回回大厅"的点击穿透/路由误触
 * 原则：barn 打开时，所有点击只在这里处理并 return true
 * 🎨 使用新的 Modal 组件系统重构
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state, showMsg } = require('../model.js');
const { CONF } = require('../config.js');
const { AUDIO, IMG } = require('../resources.js');
const { drawSafe } = require('../utils.js');
const modalManager = require('./modal_manager.js');
const { drawModal } = require('../../components/components/Modal.js');
const { drawTabs } = require('../../components/components/Tabs.js');
const { drawButton: drawButtonComponent } = require('../../components/components/Button.js');
const { setModalOpen } = require('../ui_motion.js');
// 🟢 引入所需的逻辑函数
const { 
  moveDuckToBarn, moveDuckToField, upgradeBarn, sellDuck, getBarnUpgradeInfo, 
  saveGame, getDuckPrice, calculateBarnMaintenanceCost, getBarnCapacity, 
  getBarnDuckCount, restAllTiredDucks, deployHealthyDucks 
} = require('../logic.js');
const CONFIG = require('./barn_modal_config.js');

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function getRect() {
  const w = Math.floor(screenWidth * 0.86);
  const h = Math.floor(screenHeight * 0.80);
  const x = Math.floor((screenWidth - w) / 2);
  const y = Math.floor(screenHeight * 0.10);
  return { x, y, w, h };
}

// 统一从 Modal payload 取状态（不要再用 state.barnPage 等全局脏状态）
function getPayload() {
  const top = modalManager.top();
  const payload = (top && top.payload) ? top.payload : {};
  if (payload.tab == null) payload.tab = 'manage';
  if (payload.pageField == null) payload.pageField = 0;
  if (payload.pageBarn == null) payload.pageBarn = 0;
  if (payload.sort == null) payload.sort = 'value';
  return payload;
}
function setPayload(patch) {
  const top = modalManager.top();
  if (!top) return;
  modalManager.replace(top.type, Object.assign({}, top.payload || {}, patch));
}

// 计算鸭子的估计卖价（不执行卖出，只计算）
// ✅ 必须与 logic.js 中的 sellDuck() 逻辑完全一致
function calculateSellPrice(duck) {
  const { getDuckPrice } = require('../logic.js');
  
  let buyPrice = Number(duck.buyPrice);
  if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
    buyPrice = getDuckPrice(duck.duckType || duck.type || 'normal');
  }
  
  // 🟢 [卖价行情] 卖价加入行情影响：行情好时更偏向行情价
  const duckType = duck.duckType || duck.type || 'normal';
  const marketNow = getDuckPrice(duckType); // 已包含 market.multiplier 和波动
  const marketBias = (state.market?.trend === 'boom') ? 0.45 : (state.market?.trend === 'slump' ? 0.20 : 0.30);
  // base：既尊重买入成本，也允许行情驱动卖价
  const base = Math.max(0, buyPrice * (1 - marketBias) + marketNow * marketBias);
  
  const growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
  // 🟢 使用统一的倍率计算函数
  const { getGrowthPriceMultiplier } = require('../logic.js');
  let multiplier = getGrowthPriceMultiplier(growth);
  
  // 🟢 [批次18] U5: 卖鸭溢价（只对 prime 段：50-70%）
  if (growth >= 50 && growth <= 70) {
    const premiumBonus = (state.meta?.upgrades?.sellPremium || 0) * 0.1;
    multiplier += premiumBonus;
  }
  
  // 🟢 [公鸭补偿] 公鸭不下蛋就要"肉价更好"（只对黄金段：50-70%）
  if (duck.type === 'male' && growth >= 50 && growth <= 70) {
    multiplier += 0.20;
  }
  
  const price = base * multiplier;
  const SELL_TAX_RATE = 0.05;
  // ✅ 以"分"为单位向上取整，避免 5% 变成动不动 1 元
  const tax = Math.ceil(price * SELL_TAX_RATE * 100) / 100;
  const net = Math.max(0, price - tax);
  
  return { price, tax, net, buyPrice, growth };
}

function getDuckLabel(d) {
  const cfg = (CONF.DUCK_TYPES && CONF.DUCK_TYPES[d.duckType]) ? CONF.DUCK_TYPES[d.duckType] : null;
  const name = cfg && cfg.name ? cfg.name : (d.duckType || 'duck');
  const g = (d.growth != null) ? d.growth : (d.age || 0);
  
  // 显示公母
  const typeText = d.type === 'goose' ? '天鹅' : (d.type === 'male' ? '公' : '母');
  
  // 计算估计价值
  const sellInfo = calculateSellPrice(d);
  
  return `${typeText}${name}  ¥${sellInfo.net.toFixed(0)}  成长:${Math.floor(g)}%`;
}

// 🟢 [新增] 绘制经理工位 (Manager Slot)
function drawManagerSlot(x, y, w, h) {
  // 确保 state.barn 数据存在
  if (!state.barn) state.barn = { managerId: null, isAutoSwapOn: false };

  // 背景框
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // 标题
  ctx.fillStyle = '#666';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('轮班经理', x + 8, y + 6);

  // 经理头像区域
  const slotSize = h - 12;
  const slotX = x + w - slotSize - 6;
  const slotY = y + 6;
  
  // 绘制虚线框或头像背景
  ctx.fillStyle = '#FFF';
  ctx.beginPath();
  ctx.roundRect(slotX, slotY, slotSize, slotSize, 6);
  ctx.fill();

  const managerId = state.barn.managerId;
  const managerDuck = managerId ? state.ducks.find(d => d.id === managerId) : null;

  if (managerDuck) {
    // 绘制经理头像
    const sprite = IMG.duckSprites && IMG.duckSprites[managerDuck.duckType] ? IMG.duckSprites[managerDuck.duckType] : IMG.duck;
    if (sprite && sprite.complete) {
      drawSafe(sprite, slotX + 2, slotY + 2, slotSize - 4, slotSize - 4);
    }
    // 绘制 "工作中" 标记
    ctx.fillStyle = '#4CAF50';
    ctx.beginPath();
    ctx.arc(slotX + slotSize, slotY + slotSize, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 空缺状态
    ctx.fillStyle = '#DDD';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '20px Arial';
    ctx.fillText('+', slotX + slotSize/2, slotY + slotSize/2);
    
    // 提示文字
    ctx.fillStyle = '#999';
    ctx.font = '10px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('需Elder', x + 8, y + 24);
  }

  // 绘制开关 (Toggle Switch) - 只有有经理时才亮起
  const switchW = 36;
  const switchH = 18;
  const switchX = x + 60; // 放在标题右侧
  const switchY = y + 6;
  
  const isOn = state.barn.isAutoSwapOn;
  const isActive = !!managerDuck; // 有经理才能开

  ctx.fillStyle = isActive ? (isOn ? '#4CAF50' : '#CCC') : '#EEE';
  ctx.beginPath();
  ctx.roundRect(switchX, switchY, switchW, switchH, switchH/2);
  ctx.fill();

  // 开关圆钮
  const knobSize = switchH - 4;
  const knobX = isOn ? (switchX + switchW - knobSize - 2) : (switchX + 2);
  const knobY = switchY + switchH / 2;
  ctx.fillStyle = '#FFF';
  ctx.beginPath();
  ctx.arc(knobX + knobSize/2, knobY, knobSize/2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 返回点击区域
  return {
    slotRect: { x: slotX, y: slotY, w: slotSize, h: slotSize }, // 点击头像换人
    switchRect: { x: switchX, y: switchY, w: switchW, h: switchH }, // 点击开关
    fullRect: { x, y, w, h } // 整个区域
  };
}

function drawButton(r, text, enabled = true, colorType = 'green') {
  // 使用新的 Button 组件
  let variant = 'primary';
  if (colorType === 'red') variant = 'danger';
  else if (colorType === 'yellow') variant = 'secondary'; // 黄色使用 secondary（警告色）
  else if (colorType === 'blue') variant = 'primary';
  // 'green' 默认为 'primary'
  
  drawButtonComponent({
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    text: text,
    variant: variant,
    state: enabled ? 'normal' : 'disabled',
    fontSize: screenWidth * CONFIG.item.buttonFontSize  // 使用配置的字号（相对于 screenWidth）
  });
}

function drawTag(x, y, text) {
  ctx.save();
  ctx.font = 'bold 14px Arial';
  ctx.fillStyle = '#333333';  // 🟢 修改为深色，适配白色背景
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

function buildLayout(rect, tab) {
  const transform = getModalTransform('barn_v3');
  const panelY = rect.y + (transform ? (transform.y || 0) : 0);

  const closeSize = 34;
  const closeRect = { x: rect.x + rect.w - closeSize - 10, y: panelY + 10, w: closeSize, h: closeSize };

  const content = {
    x: rect.x + 20,
    y: panelY + 60,
    w: rect.w - 40,
    h: rect.h - 60 - 20
  };

  // Tab 区域
  const tabY = panelY + 50;
  const tabH = 36;
  const tabW = (content.w - 40) / 2;
  const tabX1 = content.x;
  const tabX2 = tabX1 + tabW + 10;

  // 管理面板内容区域
  const manageContentY = tabY + tabH + 10;
  const manageContentH = content.h - (manageContentY - content.y);
  
  // 🟢 推荐配对/一键配队暂时下线
  const showAutoTeam = false;
  const autoSectionH = showAutoTeam ? 42 : 0;
  
  const listStartY = manageContentY + autoSectionH;
  const listH = manageContentH - autoSectionH;
  const gap = 14;
  const halfH = Math.floor((listH - gap) / 2);

  const fieldBox = { x: content.x, y: listStartY, w: content.w, h: halfH };
  const barnBox  = { x: content.x, y: listStartY + halfH + gap, w: content.w, h: halfH };

  return { 
    panelY, closeRect, content, 
    tab: { y: tabY, h: tabH, x1: tabX1, x2: tabX2, w: tabW },
    autoTeam: showAutoTeam ? { x: content.x, y: manageContentY, w: 120, h: 35 } : null,
    fieldBox, barnBox 
  };
}

function drawList(box, title, ducks, pageKey, isField) {
  const payload = getPayload();
  const page = payload[pageKey] || 0;

  // 使用配置参数
  const headH = screenWidth * CONFIG.list.headerHeight;
  const itemH = screenWidth * CONFIG.list.itemHeight;
  const btnW = screenWidth * CONFIG.item.buttonWidth;
  const btnH = screenWidth * CONFIG.item.buttonHeight;
  const btnGap = screenWidth * CONFIG.item.buttonGap;
  const pad = screenWidth * CONFIG.list.padding;
  const itemGap = screenWidth * CONFIG.list.itemGap;

  const usableH = box.h - headH - screenWidth * CONFIG.list.padding;
  const perPage = Math.max(1, Math.floor(usableH / (itemH + itemGap)));
  const totalPages = Math.max(1, Math.ceil(ducks.length / perPage));
  const curPage = clamp(page, 0, totalPages - 1);
  if (curPage !== page) setPayload({ [pageKey]: curPage });

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';  // 🟢 修改为白色90%透明度
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, screenWidth * CONFIG.list.radius);
  ctx.fill();
  ctx.strokeStyle = CONFIG.list.borderColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 标题标签
  const tagY = box.y + headH / 2;
  drawTag(box.x + pad, tagY, `${title}（${ducks.length}只）`);

  // 分页按钮
  const pagBtnW = screenWidth * CONFIG.pagination.buttonWidth;
  const pagBtnH = screenWidth * CONFIG.pagination.buttonHeight;
  const pagOffsetX = screenWidth * CONFIG.pagination.offsetX;
  const pagOffsetY = screenWidth * CONFIG.pagination.offsetY;
  const prevR = { x: box.x + box.w - pagOffsetX - pagBtnW * 2 - 10, y: box.y + pagOffsetY, w: pagBtnW, h: pagBtnH };
  const nextR = { x: box.x + box.w - pagOffsetX - pagBtnW, y: box.y + pagOffsetY, w: pagBtnW, h: pagBtnH };
  drawButton(prevR, '◀', curPage > 0, 'blue');
  drawButton(nextR, '▶', curPage < totalPages - 1, 'blue');

  // 页码文字
  ctx.font = `${screenWidth * CONFIG.pagination.fontSize}px Arial`;
  ctx.fillStyle = CONFIG.pagination.fontColor;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${curPage + 1}/${totalPages}`, prevR.x - 10, box.y + headH / 2);
  ctx.restore();

  const start = curPage * perPage;
  const end = Math.min(ducks.length, start + perPage);
  const hit = [];

  for (let i = start; i < end; i++) {
    const row = i - start;
    const y = box.y + headH + itemGap + row * (itemH + itemGap);
    const itemRect = { x: box.x + pad, y, w: box.w - pad * 2, h: itemH };

    ctx.save();
    // 根据设计图：水面列表项是浅蓝色，鸭棚列表项是浅绿色
    ctx.fillStyle = isField ? CONFIG.item.bgColorField : CONFIG.item.bgColorBarn;
    ctx.beginPath();
    ctx.roundRect(itemRect.x, itemRect.y, itemRect.w, itemRect.h, screenWidth * CONFIG.item.radius);
    ctx.fill();
    ctx.strokeStyle = CONFIG.item.borderColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    const d = ducks[i];
    const cfg = (CONF.DUCK_TYPES && CONF.DUCK_TYPES[d.duckType]) ? CONF.DUCK_TYPES[d.duckType] : null;
    const name = cfg && cfg.name ? cfg.name : (d.duckType || 'duck');
    const g = (d.growth != null) ? d.growth : (d.age || 0);
    const typeText = d.type === 'goose' ? '天鹅' : (d.type === 'male' ? '公' : '母');
    const sellInfo = calculateSellPrice(d);
    
    // 🟢 绘制鸭子图片（在列表项前面）
    const iconSize = screenWidth * 0.08; // 图标尺寸（约为列表项高度的60%）
    const iconX = itemRect.x + screenWidth * CONFIG.list.padding;
    const iconY = itemRect.y + (itemRect.h - iconSize) / 2;
    
    // 获取鸭子sprite
    const duckId = d.duckType || 'normal';
    const duckSprite = IMG.duckSprites && IMG.duckSprites[duckId] ? IMG.duckSprites[duckId] : null;
    
    if (duckSprite && duckSprite.complete) {
      drawSafe(duckSprite, iconX, iconY, iconSize, iconSize);
    } else {
      // 如果没有sprite，使用默认图标
      ctx.font = `${iconSize}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🦆', iconX + iconSize / 2, iconY + iconSize / 2);
    }
    
    // 🛑 [UI调整] 图片和文本间距缩小到0
    const textOffsetX = screenWidth * CONFIG.list.padding + iconSize; // 图标宽度，间距为0
    ctx.font = `bold ${screenWidth * CONFIG.item.nameFontSize}px Arial`;
    ctx.fillStyle = CONFIG.item.nameColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${typeText}${name}  ¥${sellInfo.net.toFixed(0)}`, itemRect.x + textOffsetX, itemRect.y + screenWidth * CONFIG.item.nameOffsetY);
    
    // 第二行：成长百分比 + 能量（调整X偏移，与名称对齐）
    ctx.font = `${screenWidth * CONFIG.item.priceFontSize}px Arial`;
    ctx.fillStyle = CONFIG.item.priceColor;
    ctx.textBaseline = 'top';
    const energy = Math.floor((d.energy !== undefined ? d.energy : 100));
    const energyColor = energy > 60 ? '#4CAF50' : (energy > 30 ? '#FFC107' : '#F44336');
    ctx.fillText(`成长: ${Math.floor(g)}%  能量: ${energy}%`, itemRect.x + textOffsetX, itemRect.y + screenWidth * CONFIG.item.priceOffsetY);
    
    // 🛑 [能量显示] 在成长百分比后面添加能量值，使用颜色区分
    const energyTextX = itemRect.x + textOffsetX + ctx.measureText(`成长: ${Math.floor(g)}%  能量: `).width;
    ctx.fillStyle = energyColor;
    ctx.fillText(`${energy}%`, energyTextX, itemRect.y + screenWidth * CONFIG.item.priceOffsetY);
    
    // 进度条（根据设计图：水面蓝色，鸭棚绿色，调整X偏移）
    const progressBarH = screenWidth * (CONFIG.item.progressBarHeight || 0.016);
    const progressBarOffsetY = screenWidth * (CONFIG.item.progressBarOffsetY || 0.0213);
    const progressBarRadius = screenWidth * (CONFIG.item.progressBarRadius || 0.008);
    const progressBarY = itemRect.y + screenWidth * CONFIG.item.priceOffsetY + progressBarOffsetY;
    // 🛑 [UI调整] 按钮往右移，减少 buttonOffsetX
    const progressBarW = itemRect.w - textOffsetX - screenWidth * (CONFIG.item.buttonOffsetX || 0.02) * 0.5 - btnW * 2 - btnGap;
    const progressValue = Math.min(100, Math.max(0, g));
    
    // 进度条背景（🟢 修改为深色，适配白色背景）
    ctx.fillStyle = 'rgba(0,0,0,0.1)';  // 浅灰色背景
    ctx.beginPath();
    ctx.roundRect(itemRect.x + textOffsetX, progressBarY, progressBarW, progressBarH, progressBarRadius);
    ctx.fill();
    
    // 进度条填充（水面蓝色，鸭棚绿色）
    ctx.fillStyle = isField ? '#2196F3' : '#4CAF50';
    ctx.beginPath();
    ctx.roundRect(itemRect.x + textOffsetX, progressBarY, progressBarW * (progressValue / 100), progressBarH, progressBarRadius);
    ctx.fill();
    
    ctx.restore();

    // 🟢 [水面紧急出售] 水面列表有2个按钮：收回 + 急售，鸭棚列表有2个按钮：放出 + 卖出
    const btnY = itemRect.y + (itemRect.h - btnH) / 2;
    
    if (isField) {
      // 🛑 [UI调整] 按钮往右移，减少 buttonOffsetX
      const buttonOffsetX = screenWidth * (CONFIG.item.buttonOffsetX || 0.02) * 0.5; // 减少到原来的一半
      const actionBtnX = itemRect.x + itemRect.w - btnW * 2 - btnGap - buttonOffsetX;
      const emergencyBtnX = itemRect.x + itemRect.w - btnW - buttonOffsetX;
      
      const actionBtnRect = { x: actionBtnX, y: btnY, w: btnW, h: btnH };
      // 🛑 [急售按钮条件] 急售按钮始终显示，但只在鸭棚满时可点击
      const barnCapacity = getBarnCapacity();
      const barnDuckCount = getBarnDuckCount();
      const isBarnFull = barnDuckCount >= barnCapacity;
      const emergencyBtnRect = { x: emergencyBtnX, y: btnY, w: btnW, h: btnH };
      
      drawButton(actionBtnRect, '收回', true, 'blue');
      // 🛑 [急售按钮状态] 鸭棚满时可点击（红色），否则灰色不可点击
      drawButton(emergencyBtnRect, '急售', isBarnFull, isBarnFull ? 'red' : 'gray'); // 红色表示紧急/危险操作，灰色表示不可点击
      
      hit.push({ 
        duckIndex: d.__idx, 
        action: '收回', 
        actionBtnRect, 
        emergencyBtnRect, // 始终有值，但点击检测时会检查 isBarnFull
        isBarnFull, // 存储状态，用于点击检测
        pageKey 
      });
    } else {
      // 鸭棚列表：放出 + 卖出
      // 🛑 [UI调整] 按钮往右移，减少 buttonOffsetX
      const buttonOffsetX = screenWidth * (CONFIG.item.buttonOffsetX || 0.02) * 0.5; // 减少到原来的一半
      const actionBtnX = itemRect.x + itemRect.w - btnW * 2 - btnGap - buttonOffsetX;
      const sellBtnX = itemRect.x + itemRect.w - btnW - buttonOffsetX;
      
      const actionBtnRect = { x: actionBtnX, y: btnY, w: btnW, h: btnH };
      const sellBtnRect = { x: sellBtnX, y: btnY, w: btnW, h: btnH };
      
      drawButton(actionBtnRect, '放出', true, 'blue');
      drawButton(sellBtnRect, '卖出', true, 'red');
      
      hit.push({ 
        duckIndex: d.__idx, 
        action: '放出', 
        actionBtnRect, 
        sellBtnRect,
        pageKey 
      });
    }
  }

  return { perPage, totalPages, page: curPage, prevR, nextR, hit, pageKey };  // 🟢 修复：返回 pageKey，确保翻页按钮控制正确的列表
}

function drawUpgradePanel(contentRect, layout) {
  const info = getBarnUpgradeInfo();
  const y0 = layout.tab.y + layout.tab.h + 20;

  ctx.save();
  ctx.font = "bold 18px Arial";
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`鸭棚等级 Lv${info.level}`, contentRect.x + contentRect.w / 2, y0 + 10);
  ctx.font = "14px Arial";
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`出池上限：${state.maxActiveDucks || (info.current?.maxActiveDucks || 6)}`, contentRect.x + contentRect.w / 2, y0 + 40);

  let nextText = info.next ? `下一等级 Lv${info.next.level}：上限 ${info.next.maxActiveDucks}` : '已满级';
  ctx.fillText(nextText, contentRect.x + contentRect.w / 2, y0 + 70);
  if (info.next && info.next.effects && info.next.effects.length) {
    const eff = info.next.effects.map(e => {
      if (e === 'autoEgg') return '自动收蛋(占位)';
      if (e === 'overflowFineMinus10') return '水质污染罚款 -10%';
      if (e === 'pollutionPenaltyMinus10') return '污染惩罚 -10%';
      return e;
    }).join(' / ');
    ctx.font = "12px Arial";
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`效果：${eff}`, contentRect.x + contentRect.w / 2, y0 + 95);
  }
  ctx.restore();

  const btn = { x: contentRect.x + contentRect.w / 2 - 90, y: contentRect.y + contentRect.h - 78, w: 180, h: 48 };
  const canUpgrade = !!info.next && state.money >= (Number(info.next.price) || 0);
  const btnText = info.next ? `扩建 ¥${Number(info.next.price).toFixed(0)}` : '满级';
  drawButton(btn, btnText, canUpgrade, 'green');

  return { upgradeBtn: btn };
}

function drawBarnModal() {
  const top = modalManager.top();
  if (top && top.type === 'barn') {
    setModalOpen('barn_v3', true);
  } else {
    setModalOpen('barn_v3', false);
  }

  const payload = getPayload();
  const tab = payload.tab || 'manage';

  // 🟢 初始化滚动位置
  if (state._barnScrollY === undefined) {
    state._barnScrollY = 0;
  }

  // 🟢 [UI信息显性化] 在标题中显示床位容量
  const barnCapacity = getBarnCapacity();
  const barnDuckCount = getBarnDuckCount();
  const capacityText = ` (${barnDuckCount}/${barnCapacity})`;
  const titleText = `鸭棚管理${capacityText}`;
  
  // 使用新的 Modal 组件
  const modalInfo = drawModal({
    id: 'barn_v3',
    title: titleText,
    width: screenWidth * CONFIG.modal.width,
    height: screenHeight * CONFIG.modal.height,
    minMarginX: screenWidth * CONFIG.modal.minMarginX,
    minMarginY: screenWidth * CONFIG.modal.minMarginY,
    showClose: true,
    showMask: true,
    animationProgress: 1,
    theme: 'blue', // 使用蓝色主题
    scrollY: state._barnScrollY, // 🟢 传递滚动位置
    renderContent: (contentRect) => {
      // 🟢 计算固定区域（标题和Tab）的高度
      const tabY = contentRect.y + screenWidth * CONFIG.tabs.padding;
      const tabH = screenWidth * CONFIG.tabs.height;
      const fixedAreaHeight = tabY - contentRect.y + tabH + screenWidth * CONFIG.tabs.gap;
      
      // 🟢 计算可滚动内容区域的起始位置（不受scrollY影响）
      // 添加底部边距
      const bottomPadding = screenWidth * 0.04; // 底部边距
      const scrollableStartY = contentRect.y + fixedAreaHeight;
      const scrollableHeight = contentRect.h - fixedAreaHeight - bottomPadding;
      
      // Tab 按钮（使用配置参数，固定位置）
      const tabW = contentRect.w;
      const tabs = [
        { label: '管理', value: 'manage' },
        { label: '扩建', value: 'upgrade' }
      ];
      
      // 使用新的 Tabs 组件（使用黄色主题，根据设计图）
      const tabsResult = drawTabs({
        x: contentRect.x,
        y: tabY,
        w: tabW,
        h: tabH,
        tabs: tabs,
        activeTab: tab,
        variant: 'pills',
        fontSize: screenWidth * CONFIG.tabs.fontSize,
        gap: screenWidth * CONFIG.tabs.gap,
        activeColorTop: '#FFD54F',    // 黄色（根据设计图）
        activeColorBottom: '#FFB300', // 深黄色
        activeTextColor: '#3E2723',   // 深色文字（根据设计图）
        inactiveTextColor: '#333333'   // 🟢 [修复] 未选中状态使用深色字体，提高可见性
      });
      
      // 存储 Tab 点击区域（Tab是固定的，不受scrollY影响）
      state._barnTabRects = tabsResult.tabRects.map(({ tab: tabItem, rect }) => ({
        id: tabItem.value,
        x: rect.x,
        y: rect.y, // Tab位置不受滚动影响
        w: rect.w,
        h: rect.h
      }));

      // 扩建面板
      if (tab === 'upgrade') {
        const upgradeHit = drawUpgradePanel(contentRect, { tab: { y: tabY, h: tabH } });
        state._barnModalHit = { tab, upgradeHit, modalInfo };
        return;
      }

      // 🟢 管理面板：计算实际内容高度（用于滚动限制）
      const all = (state.ducks || []).map((d, idx) => {
        if (!d) return null;
        const copy = Object.assign({}, d);
        copy.__idx = idx;
        return copy;
      }).filter(Boolean);

      const field = all.filter(d => d.onField === true);
      const barn  = all.filter(d => d.onField !== true);

      // 🟢 [一键管理] 绘制一键操作按钮
      // 🟢 [布局优化] 增加高度以容纳"经理工位"
      const buttonH = 32;
      const managerSlotH = 44; // 经理工位高度
      const infoAreaH = 20;
      // 总固定区域高度：按钮(32) + 间距(6) + 经理区(44) + 间距(6) + 信息(20)
      const topSectionTotalH = buttonH + 6 + managerSlotH + 6 + infoAreaH;
      
      const buttonGap = 10;
      const buttonW = (contentRect.w - buttonGap) / 2;
      const buttonY = scrollableStartY;
      const restBtnRect = { x: contentRect.x, y: buttonY, w: buttonW, h: buttonH };
      const deployBtnRect = { x: contentRect.x + buttonW + buttonGap, y: buttonY, w: buttonW, h: buttonH };
      
      drawButton(restBtnRect, '一键休息', true, 'yellow');
      drawButton(deployBtnRect, '一键出战', true, 'green');
      
      // 🟢 [绘制经理工位] 在一键按钮下方
      const managerY = buttonY + buttonH + 6;
      // 经理工位只占一半宽度，右边留给其他信息或者留白
      // 暂时让它占 60% 宽度，显得精致一点
      const managerSlotW = contentRect.w * 0.6;
      const managerHit = drawManagerSlot(contentRect.x, managerY, managerSlotW, managerSlotH);

      // 🟢 [维护费 & 容量] 放在经理工位右侧或者下方
      // 这里选择放在经理工位右侧，充分利用空间
      const infoX = contentRect.x + managerSlotW + 10;
      const infoW = contentRect.w - managerSlotW - 10;
      const infoCenterY = managerY + managerSlotH / 2;

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      
      // 维护费
      const maintenanceCost = calculateBarnMaintenanceCost();
      ctx.font = `bold ${screenWidth * 0.028}px Arial`;
      ctx.fillStyle = maintenanceCost > 0 ? '#FF6B35' : '#999';
      const costText = maintenanceCost > 0 ? `-¥${maintenanceCost.toFixed(1)}/s` : '无费用';
      ctx.fillText(costText, infoX, infoCenterY - 8);

      // 容量
      ctx.fillStyle = barnDuckCount >= barnCapacity ? '#F44336' : '#666';
      const capText = `床位: ${barnDuckCount}/${barnCapacity}`;
      ctx.fillText(capText, infoX, infoCenterY + 8);
      ctx.restore();

      // 存储点击区域
      if (!state._barnModalHit) state._barnModalHit = {};
      state._barnModalHit.restBtnRect = restBtnRect;
      state._barnModalHit.deployBtnRect = deployBtnRect;
      state._barnModalHit.managerHit = managerHit; // 🟢 存储经理区域
      state._barnModalHit.tab = tab;

      // 提示信息
      const frameCount = state.frameCount || 0;
      let noticeAreaHeight = 0;
      if (state._barnModalNotice && frameCount <= state._barnModalNotice.expires) {
        noticeAreaHeight = 25;
        const noticeY = managerY + managerSlotH + 6;
        ctx.save();
        ctx.font = `bold ${screenWidth * 0.028}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        let noticeColor = '#333';
        if (state._barnModalNotice.type === 'success') noticeColor = '#4CAF50';
        else if (state._barnModalNotice.type === 'warning') noticeColor = '#FF6B35';
        else if (state._barnModalNotice.type === 'info') noticeColor = '#2196F3';
        
        ctx.fillStyle = noticeColor;
        ctx.fillText(state._barnModalNotice.text, contentRect.x + contentRect.w / 2, noticeY + 12);
        ctx.restore();
      }

      // 计算列表区域
      const listAreaStartY = buttonY + topSectionTotalH + (noticeAreaHeight > 0 ? noticeAreaHeight + 6 : 2);
      const gap = screenWidth * CONFIG.list.gap;
      const headerH = screenWidth * CONFIG.list.headerHeight;
      const itemH = screenWidth * CONFIG.item.itemHeight;
      const itemGap = screenWidth * CONFIG.list.itemGap;
      const perPage = 2; // 每页显示2个
      
      const fieldPages = Math.ceil(field.length / perPage);
      const barnPages = Math.ceil(barn.length / perPage);
      
      const fieldContentH = fieldPages > 0 ? headerH + fieldPages * (itemH + itemGap) - itemGap : 0;
      const barnContentH = barnPages > 0 ? headerH + barnPages * (itemH + itemGap) - itemGap : 0;
      // 总内容高度 = 固定头部 + 列表内容
      // 注意：fixedAreaHeight 已经是 Modal 组件处理的 title+tabs
      // 这里 totalContentH 指的是 scrollable 区域内的"虚拟内容总高度"
      const totalContentH = (listAreaStartY - scrollableStartY) + fieldContentH + gap + barnContentH;
      
      // 列表内容高度
      const listContentH = fieldContentH + gap + barnContentH;
      const listVisibleH = scrollableHeight - (listAreaStartY - scrollableStartY);
      
      const maxScroll = Math.max(0, listContentH - listVisibleH);
      if (state._barnScrollY > 0) state._barnScrollY = 0;
      if (state._barnScrollY < -maxScroll) state._barnScrollY = -maxScroll;

      // 绘制列表
      const listStartY = listAreaStartY + (contentRect.scrollY || 0);
      // 列表可见高度 = 剩余空间
      const listH = Math.max(0, listVisibleH); // 确保不为负
      const halfH = Math.floor((listH - gap) / 2);

      // 只有当高度足够时才绘制
      if (halfH > 20) {
        const fieldBox = { x: contentRect.x, y: listStartY, w: contentRect.w, h: halfH };
        const barnBox  = { x: contentRect.x, y: listStartY + halfH + gap, w: contentRect.w, h: halfH };

        const listHit = {
          tab,
          fieldMeta: drawList(fieldBox, '水面', field, 'pageField', true),
          barnMeta:  drawList(barnBox,  '鸭棚', barn,  'pageBarn', false),
          modalInfo,
          scrollableArea: {
            y: scrollableStartY,
            h: scrollableHeight,
            contentH: totalContentH
          }
        };
        state._barnModalHit = Object.assign({}, state._barnModalHit || {}, listHit);
      }
      
      // 🟢 绘制滚动条指示（如果内容超出可视区域）
      if (totalContentH > scrollableHeight && maxScroll > 0) {
        const scrollbarW = screenWidth * 0.006; // 滚动条宽度
        const scrollbarX = contentRect.x + contentRect.w - scrollbarW - screenWidth * 0.01;
        const scrollbarY = scrollableStartY;
        const scrollbarH = scrollableHeight;
        const scrollbarTrackH = scrollbarH;
        
        // 滚动条轨道
        ctx.fillStyle = 'rgba(0,0,0,0.1)';
        ctx.beginPath();
        ctx.roundRect(scrollbarX, scrollbarY, scrollbarW, scrollbarTrackH, scrollbarW / 2);
        ctx.fill();
        
        // 滚动条滑块
        const scrollRatio = Math.abs(state._barnScrollY) / maxScroll;
        const thumbH = Math.max(scrollbarH * (scrollableHeight / totalContentH), scrollbarW * 2);
        const thumbY = scrollbarY + scrollRatio * (scrollbarTrackH - thumbH);
        
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.roundRect(scrollbarX, thumbY, scrollbarW, thumbH, scrollbarW / 2);
        ctx.fill();
      }
    },
    buttons: []
  });
  
  state._barnModalInfo = modalInfo;
}

function handleBarnModalClick(x, y) {
  const top = modalManager.top();
  if (!top || top.type !== 'barn') {
    setModalOpen('barn_v3', false);
    return false;
  }

  const hit = state._barnModalHit;
  if (!hit) return true; // 还没有渲染，吞掉点击

  const modalInfo = state._barnModalInfo || hit.modalInfo;
  if (!modalInfo) return true;

  const payload = getPayload();
  const tab = payload.tab || 'manage';

  // 点击遮罩：关闭
  if (modalInfo.rect) {
    const { x: modalX, y: modalY, w: modalW, h: modalH } = modalInfo.rect;
    if (!inRect(x, y, { x: modalX, y: modalY, w: modalW, h: modalH })) {
      setModalOpen('barn_v3', false);
      modalManager.close();
      AUDIO.play('btn');
      return true;
    }
  }

  // 关闭按钮
  if (modalInfo.closeButtonRect && inRect(x, y, modalInfo.closeButtonRect)) {
    setModalOpen('barn_v3', false);
    modalManager.close();
    AUDIO.play('btn');
    return true;
  }

  // Tab 切换
  const tabRects = state._barnTabRects || [];
  for (const tabRect of tabRects) {
    if (inRect(x, y, tabRect)) {
      setPayload({ tab: tabRect.id });
      AUDIO.play('btn');
      return true;
    }
  }

  // 扩建面板
  if (tab === 'upgrade' && hit.upgradeHit) {
    if (hit.upgradeHit.upgradeBtn && inRect(x, y, hit.upgradeHit.upgradeBtn)) {
      if (upgradeBarn()) {
        AUDIO.play('coin');
        saveGame();
      }
      return true;
    }
    return true; // 扩建面板内其他区域
  }

      // 管理面板（⚡ 一键配队已下线）

  // 🟢 [经理工位点击逻辑]
  if (tab === 'manage' && hit.managerHit) {
    // 1. 点击开关
    if (inRect(x, y, hit.managerHit.switchRect)) {
      if (!state.barn.managerId) {
        const frameCount = state.frameCount || 0;
        state._barnModalNotice = { text: "❌ 请先任命一位经理！", type: 'warning', expires: frameCount + 120 };
        AUDIO.play('btn');
        return true;
      }
      state.barn.isAutoSwapOn = !state.barn.isAutoSwapOn;
      const status = state.barn.isAutoSwapOn ? "开启" : "关闭";
      const frameCount = state.frameCount || 0;
      state._barnModalNotice = { text: `自动轮班已${status}`, type: 'info', expires: frameCount + 120 };
      AUDIO.play('btn');
      saveGame();
      return true;
    }

    // 2. 点击头像区域（任命/解雇）
    if (inRect(x, y, hit.managerHit.slotRect) || inRect(x, y, hit.managerHit.fullRect)) {
      if (state.barn.managerId) {
        // 已有经理 -> 解雇
        // 弹窗确认
        if (typeof wx !== 'undefined' && wx.showModal) {
          wx.showModal({
            title: '解雇经理',
            content: '确定要解雇当前经理吗？自动轮班将停止。',
            success: (res) => {
              if (res.confirm) {
                state.barn.managerId = null;
                state.barn.isAutoSwapOn = false;
                const frameCount = state.frameCount || 0;
                state._barnModalNotice = { text: '❌ 已解雇经理', type: 'info', expires: frameCount + 120 };
                AUDIO.play('btn');
                saveGame();
              }
            }
          });
        } else {
          state.barn.managerId = null;
          state.barn.isAutoSwapOn = false;
          const frameCount = state.frameCount || 0;
          state._barnModalNotice = { text: '❌ 已解雇经理', type: 'info', expires: frameCount + 120 };
          AUDIO.play('btn');
          saveGame();
        }
      } else {
        // 无经理 -> 招聘
        // 扫描符合条件的鸭子
        const candidates = state.ducks.filter(d => 
          !d.onField && // 必须在鸭棚里
          ['elder', 'saver'].includes(d.duckType) // 必须是 Elder 或 Saver
        );

        if (candidates.length === 0) {
          const frameCount = state.frameCount || 0;
          state._barnModalNotice = { text: "⚠️ 鸭棚里没有适合当经理的鸭子 (Elder/Saver)", type: 'warning', expires: frameCount + 120 };
          AUDIO.play('btn');
        } else {
          // 自动选择第一个
          // 进阶：如果要做得更好，可以弹出一个微型列表让选。这里先简便处理。
          const newManager = candidates[0];
          state.barn.managerId = newManager.id;
          state.barn.isAutoSwapOn = true; // 自动开启
          
          const cfg = (CONF.DUCK_TYPES && CONF.DUCK_TYPES[newManager.duckType]) ? CONF.DUCK_TYPES[newManager.duckType] : null;
          const duckName = cfg && cfg.name ? cfg.name : (newManager.duckType || '鸭子');
          const frameCount = state.frameCount || 0;
          state._barnModalNotice = { text: `✅ 已任命 ${duckName} 为经理！`, type: 'success', expires: frameCount + 120 };
          AUDIO.play('achievement');
          saveGame();
        }
      }
      return true;
    }
  }

  // 一键按钮逻辑
  if (hit.restBtnRect && inRect(x, y, hit.restBtnRect)) {
    const count = restAllTiredDucks();
    const frameCount = state.frameCount || 0;
    if (count > 0) {
      state._barnModalNotice = { text: `${count}只鸭子已回棚休息`, type: 'success', expires: frameCount + 120 };
      AUDIO.play('btn');
      state._barnModalHit = null;
    } else if (count === -1) {
      state._barnModalNotice = { text: '🏠 鸭棚床位已满，无法休息！', type: 'warning', expires: frameCount + 120 };
      AUDIO.play('btn');
    } else {
      state._barnModalNotice = { text: '没有需要休息的鸭子（能量≥50且健康）', type: 'info', expires: frameCount + 120 };
      AUDIO.play('btn');
    }
    return true;
  }
  
  if (hit.deployBtnRect && inRect(x, y, hit.deployBtnRect)) {
    const count = deployHealthyDucks();
    const frameCount = state.frameCount || 0;
    if (count > 0) {
      state._barnModalNotice = { text: `${count}只鸭子已出战`, type: 'success', expires: frameCount + 120 };
      AUDIO.play('btn');
    } else {
      state._barnModalNotice = { text: '没有可出战的健康鸭子或水面已满', type: 'info', expires: frameCount + 120 };
      AUDIO.play('btn');
    }
    return true;
  }

      // 列表点击（需要补偿滚动偏移）
  const fieldMeta = hit.fieldMeta;
  const barnMeta = hit.barnMeta;
  const scrollY = state._barnScrollY || 0;

  const metas = [fieldMeta, barnMeta].filter(Boolean);
  for (const m of metas) {
    // 分页按钮（需要补偿滚动偏移）
    if (m && inRect(x, y, { ...m.prevR, y: m.prevR.y - scrollY })) {
      setPayload({ [m.pageKey || 'pageField']: Math.max(0, (getPayload()[m.pageKey] || 0) - 1) });
      AUDIO.play('btn');
      return true;
    }
    if (m && inRect(x, y, { ...m.nextR, y: m.nextR.y - scrollY })) {
      setPayload({ [m.pageKey || 'pageField']: (getPayload()[m.pageKey] || 0) + 1 });
      AUDIO.play('btn');
      return true;
    }
    
    // 列表项按钮（需要补偿滚动偏移）
    if (!m.hit) continue;
    for (const row of m.hit) {
      // 操作按钮（收回/放出）
      if (inRect(x, y, { ...row.actionBtnRect, y: row.actionBtnRect.y - scrollY })) {
        const ok = (row.action === '收回') ? moveDuckToBarn(row.duckIndex) : moveDuckToField(row.duckIndex);
        const frameCount = state.frameCount || 0;
        if (!ok) {
          // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
          state._barnModalNotice = { text: '⚠️ 操作失败（可能水面已满）', type: 'warning', expires: frameCount + 120 };
        } else {
          AUDIO.play('btn');
        }
        saveGame();
        return true;
      }
      
      // 🟢 [水面紧急出售] 处理水面列表的"急售"按钮
      if (row.emergencyBtnRect && inRect(x, y, { ...row.emergencyBtnRect, y: row.emergencyBtnRect.y - scrollY })) {
        // 🛑 [急售按钮状态] 检查是否可点击（鸭棚必须满）
        if (!row.isBarnFull) {
          const frameCount = state.frameCount || 0;
          state._barnModalNotice = { text: '🏠 鸭棚未满，请先收回鸭子！', type: 'warning', expires: frameCount + 120 };
          AUDIO.play('btn');
          return true;
        }
        
        // 获取鸭子对象
        const duck = state.ducks[row.duckIndex];
        if (!duck) {
          return true;
        }
        
        // 显示确认对话框
        const content = `水面直接出售只有 **50%** 收益，建议先收回鸭棚。确定要急售吗？`;
        if (typeof wx !== 'undefined' && wx.showModal) {
          wx.showModal({
            title: '⚠️ 紧急出售',
            content: content,
            confirmText: '急售（5折）',
            cancelText: '取消',
            confirmColor: '#F44336',
            success: (res) => {
              if (res.confirm) {
                const { sellDuck } = require('../logic.js');
                if (sellDuck(row.duckIndex, true)) { // fromField = true
                  AUDIO.play('coin');
                  saveGame();
                }
              }
            }
          });
        } else {
          // 非微信环境，直接确认
          const { sellDuck } = require('../logic.js');
          if (sellDuck(row.duckIndex, true)) { // fromField = true
            AUDIO.play('coin');
            saveGame();
          }
        }
        return true;
      }
      
      // 卖出按钮（需要补偿滚动偏移）- 仅用于鸭棚列表
      if (row.sellBtnRect && inRect(x, y, { ...row.sellBtnRect, y: row.sellBtnRect.y - scrollY })) {
        // 获取鸭子对象并计算卖价信息
        const duck = state.ducks[row.duckIndex];
        if (!duck) {
          return true;
        }
        
        // 检查是否可以卖出（必须在鸭棚中）
        if (duck.onField === true) {
          // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
          const frameCount = state.frameCount || 0;
          state._barnModalNotice = { text: '⚠️ 只能卖出鸭棚中的鸭子！', type: 'warning', expires: frameCount + 120 };
          AUDIO.play('btn');
          return true;
        }
        
        const sellInfo = calculateSellPrice(duck);
        const growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
        let stageText = '';
        // 🟢 根据成长值设置阶段文本（与价格梯度对应）
        if (growth < 40) {
          stageText = '嫩鸭（亏损）';
        } else if (growth >= 40 && growth < 50) {
          stageText = '初成（一般）';
        } else if (growth >= 50 && growth < 55) {
          stageText = '⭐黄金（优秀）';
        } else if (growth >= 55 && growth < 60) {
          stageText = '⭐黄金（最佳）';
        } else if (growth >= 60 && growth < 70) {
          stageText = '⭐黄金（优秀）';
        } else if (growth >= 70 && growth <= 80) {
          stageText = '成熟（普通）';
        } else {
          stageText = '老鸭（贬值）';
        }
        
        // 构建详细信息内容
        const content = `确定要出售这只鸭子吗？\n\n` +
          `成长阶段：${stageText}\n` +
          `卖价：¥${sellInfo.price.toFixed(2)}\n` +
          `手续费（5%）：¥${sellInfo.tax.toFixed(2)}\n` +
          `预计到账：¥${sellInfo.net.toFixed(2)}`;
        
        if (typeof wx !== 'undefined' && wx.showModal) {
          wx.showModal({
            title: '确认出售',
            content: content,
            confirmText: '出售',
            cancelText: '取消',
            confirmColor: '#F44336',
            success: (res) => {
              if (res.confirm && sellDuck(row.duckIndex)) {
                AUDIO.play('coin');
                saveGame();
              }
            }
          });
        } else {
          // 非微信环境，直接确认
          if (sellDuck(row.duckIndex)) {
            AUDIO.play('coin');
            saveGame();
          }
        }
        return true;
      }
    }
  }

  // 面板内其它区域点击：吞掉，避免穿透
  return true;
}

module.exports = {
  drawBarnModal,
  handleBarnModalClick
};
