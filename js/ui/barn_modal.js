/**
 * 🟢 Barn Modal (闭环版)
 * 目标：彻底避免"首次进入鸭棚点收回回大厅"的点击穿透/路由误触
 * 原则：barn 打开时，所有点击只在这里处理并 return true
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state, showMsg } = require('../model.js');
const { CONF } = require('../config.js');
const { AUDIO } = require('../resources.js');
const modalManager = require('./modal_manager.js');
const { drawModalPanel } = require('./modal_panel.js');
const { getModalTransform, setModalOpen } = require('../ui_motion.js');
const { moveDuckToBarn, moveDuckToField, upgradeBarn, sellDuck, getBarnUpgradeInfo, saveGame, getDuckPrice } = require('../logic.js');
const { drawPrettyButton } = require('../render.js');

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

function drawButton(r, text, enabled = true, colorType = 'green') {
  ctx.save();
  const rad = 14;
  
  if (enabled) {
    drawPrettyButton({ x: r.x, y: r.y, w: r.w, h: r.h, text, colorType, r: rad });
  } else {
    drawPrettyButton({ x: r.x, y: r.y, w: r.w, h: r.h, text, colorType: 'gray', disabled: true, r: rad });
  }
  
  ctx.restore();
}

function drawTag(x, y, text) {
  ctx.save();
  ctx.font = 'bold 14px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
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

  const headH = 34;
  const itemH = 46;
  const btnW = 68; // 缩小按钮以适应两个按钮
  const btnH = 28;
  const btnGap = 6;
  const pad = 10;

  const usableH = box.h - headH - 12;
  const perPage = Math.max(1, Math.floor(usableH / itemH));
  const totalPages = Math.max(1, Math.ceil(ducks.length / perPage));
  const curPage = clamp(page, 0, totalPages - 1);
  if (curPage !== page) setPayload({ [pageKey]: curPage });

  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawTag(box.x + pad, box.y + 18, `${title}（${ducks.length}）`);

  const prevR = { x: box.x + box.w - 160, y: box.y + 6, w: 58, h: 26 };
  const nextR = { x: box.x + box.w - 94,  y: box.y + 6, w: 58, h: 26 };
  drawButton(prevR, '◀', curPage > 0, 'blue');
  drawButton(nextR, '▶', curPage < totalPages - 1, 'blue');

  ctx.font = '12px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.70)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${curPage + 1}/${totalPages}`, box.x + box.w - 170, box.y + 19);
  ctx.restore();

  const start = curPage * perPage;
  const end = Math.min(ducks.length, start + perPage);
  const hit = [];

  for (let i = start; i < end; i++) {
    const row = i - start;
    const y = box.y + headH + 6 + row * itemH;
    const itemRect = { x: box.x + 10, y, w: box.w - 20, h: itemH - 6 };

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.roundRect(itemRect.x, itemRect.y, itemRect.w, itemRect.h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const d = ducks[i];
    const cfg = (CONF.DUCK_TYPES && CONF.DUCK_TYPES[d.duckType]) ? CONF.DUCK_TYPES[d.duckType] : null;
    const name = cfg && cfg.name ? cfg.name : (d.duckType || 'duck');
    const g = (d.growth != null) ? d.growth : (d.age || 0);
    const typeText = d.type === 'goose' ? '天鹅' : (d.type === 'male' ? '公' : '母');
    const sellInfo = calculateSellPrice(d);
    
    // 第一行：公母 + 名称 + 价值
    ctx.font = 'bold 13px Arial';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${typeText}${name}  ¥${sellInfo.net.toFixed(0)}`, itemRect.x + 12, itemRect.y + 8);
    
    // 第二行：成长百分比
    ctx.font = '12px Arial';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.textBaseline = 'top';
    ctx.fillText(`成长: ${Math.floor(g)}%`, itemRect.x + 12, itemRect.y + 24);
    ctx.restore();

    // 两个按钮：操作按钮（收回/放出）+ 卖出
    const btnY = itemRect.y + (itemRect.h - btnH) / 2;
    const actionBtnX = itemRect.x + itemRect.w - btnW * 2 - btnGap - 10;
    const sellBtnX = itemRect.x + itemRect.w - btnW - 10;
    
    const action = isField ? '收回' : '放出';
    const actionBtnRect = { x: actionBtnX, y: btnY, w: btnW, h: btnH };
    const sellBtnRect = { x: sellBtnX, y: btnY, w: btnW, h: btnH };
    
    drawButton(actionBtnRect, action, true, isField ? 'orange' : 'green');
    drawButton(sellBtnRect, '卖出', true, 'red');

    hit.push({ 
      duckIndex: d.__idx, 
      action, 
      actionBtnRect, 
      sellBtnRect,
      pageKey 
    });
  }

  return { perPage, totalPages, page: curPage, prevR, nextR, hit };
}

function drawUpgradePanel(rect, layout) {
  const info = getBarnUpgradeInfo();
  const y0 = layout.tab.y + layout.tab.h + 20;

  ctx.save();
  ctx.font = "bold 18px Arial";
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(`鸭棚等级 Lv${info.level}`, rect.x + rect.w / 2, y0 + 10);
  ctx.font = "14px Arial";
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`出池上限：${state.maxActiveDucks || (info.current?.maxActiveDucks || 6)}`, rect.x + rect.w / 2, y0 + 40);

  let nextText = info.next ? `下一等级 Lv${info.next.level}：上限 ${info.next.maxActiveDucks}` : '已满级';
  ctx.fillText(nextText, rect.x + rect.w / 2, y0 + 70);
  if (info.next && info.next.effects && info.next.effects.length) {
    const eff = info.next.effects.map(e => {
      if (e === 'autoEgg') return '自动收蛋(占位)';
      if (e === 'overflowFineMinus10') return '水质污染罚款 -10%';
      if (e === 'pollutionPenaltyMinus10') return '污染惩罚 -10%';
      return e;
    }).join(' / ');
    ctx.font = "12px Arial";
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`效果：${eff}`, rect.x + rect.w / 2, y0 + 95);
  }
  ctx.restore();

  const btn = { x: rect.x + rect.w / 2 - 90, y: rect.y + rect.h - 78, w: 180, h: 48 };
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

  const rect = getRect();
  drawModalPanel(rect, '鸭棚', { showClose: true, showMask: true, modalId: 'barn_v3' });

  const payload = getPayload();
  const tab = payload.tab || 'manage';
  const layout = buildLayout(rect, tab);

  // 绘制 Tab
  drawButton({ x: layout.tab.x1, y: layout.tab.y, w: layout.tab.w, h: layout.tab.h }, '管理', true, tab === 'manage' ? 'green' : 'gray');
  drawButton({ x: layout.tab.x2, y: layout.tab.y, w: layout.tab.w, h: layout.tab.h }, '扩建', true, tab === 'upgrade' ? 'green' : 'gray');

  // 扩建面板
  if (tab === 'upgrade') {
    const upgradeHit = drawUpgradePanel(rect, layout);
    state._barnModalHit = { rect, layout, tab, upgradeHit };
    return;
  }

  // 管理面板（⚡ 一键配队已下线）

  // 数据准备
  const all = (state.ducks || []).map((d, idx) => {
    if (!d) return null;
    const copy = Object.assign({}, d);
    copy.__idx = idx;
    return copy;
  }).filter(Boolean);

  const field = all.filter(d => d.onField === true);
  const barn  = all.filter(d => d.onField !== true);

  // 绘制两块列表
  state._barnModalHit = {
    rect,
    layout,
    tab,
    autoTeam: layout.autoTeam,
    fieldMeta: drawList(layout.fieldBox, '水面', field, 'pageField', true),
    barnMeta:  drawList(layout.barnBox,  '鸭棚', barn,  'pageBarn', false)
  };
}

function handleBarnModalClick(x, y) {
  const top = modalManager.top();
  if (!top || top.type !== 'barn') {
    setModalOpen('barn_v3', false);
    return false;
  }

  const hit = state._barnModalHit;
  if (!hit) return true; // 还没有渲染，吞掉点击

  const rect = hit.rect || getRect();
  const payload = getPayload();
  const tab = payload.tab || 'manage';
  const layout = hit.layout || buildLayout(rect, tab);

  // 点击遮罩：关闭
  if (!inRect(x, y, { x: rect.x, y: layout.panelY, w: rect.w, h: rect.h })) {
    setModalOpen('barn_v3', false);
    modalManager.close();
    AUDIO.play('btn');
    return true;
  }

  // 关闭按钮
  if (inRect(x, y, layout.closeRect)) {
    setModalOpen('barn_v3', false);
    modalManager.close();
    AUDIO.play('btn');
    return true;
  }

  // Tab 切换
  if (inRect(x, y, { x: layout.tab.x1, y: layout.tab.y, w: layout.tab.w, h: layout.tab.h })) {
    setPayload({ tab: 'manage' });
    AUDIO.play('btn');
    return true;
  }
  if (inRect(x, y, { x: layout.tab.x2, y: layout.tab.y, w: layout.tab.w, h: layout.tab.h })) {
    setPayload({ tab: 'upgrade' });
    AUDIO.play('btn');
    return true;
  }

  // 扩建面板
  if (tab === 'upgrade' && hit.upgradeHit) {
    if (inRect(x, y, hit.upgradeHit.upgradeBtn)) {
      if (upgradeBarn()) {
        AUDIO.play('coin');
        saveGame();
      }
      return true;
    }
    return true; // 扩建面板内其他区域
  }

  // 管理面板（⚡ 一键配队已下线）

  // 列表点击
  const fieldMeta = hit.fieldMeta;
  const barnMeta = hit.barnMeta;

  const metas = [fieldMeta, barnMeta].filter(Boolean);
  for (const m of metas) {
    // 分页按钮
    if (m && inRect(x, y, m.prevR)) {
      setPayload({ [m.pageKey || 'pageField']: Math.max(0, (getPayload()[m.pageKey] || 0) - 1) });
      AUDIO.play('btn');
      return true;
    }
    if (m && inRect(x, y, m.nextR)) {
      setPayload({ [m.pageKey || 'pageField']: (getPayload()[m.pageKey] || 0) + 1 });
      AUDIO.play('btn');
      return true;
    }
    
    // 列表项按钮
    if (!m.hit) continue;
    for (const row of m.hit) {
      // 操作按钮（收回/放出）
      if (inRect(x, y, row.actionBtnRect)) {
        const ok = (row.action === '收回') ? moveDuckToBarn(row.duckIndex) : moveDuckToField(row.duckIndex);
        if (!ok) showMsg('⚠️ 操作失败（可能水面已满）');
        else AUDIO.play('btn');
        saveGame();
        return true;
      }
      
      // 卖出按钮
      if (inRect(x, y, row.sellBtnRect)) {
        // 获取鸭子对象并计算卖价信息
        const duck = state.ducks[row.duckIndex];
        if (!duck) {
          return true;
        }
        
        // 检查是否可以卖出（必须在鸭棚中）
        if (duck.onField === true) {
          showMsg("⚠️ 只能卖出鸭棚中的鸭子！");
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
