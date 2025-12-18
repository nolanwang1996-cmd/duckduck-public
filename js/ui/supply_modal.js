/**
 * 📦 补给系统弹窗
 * 🟢 [需求6] 统一商店/背包/装备为 SupplyModal，3个Tab
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state } = require('../model.js');
const { IMG } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawButton } = require('../ui_primitives.js');
const { drawPrettyButton } = require('../render.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');
const { drawModalPanel } = require('./modal_panel.js');
const { getItemConfig, getAllItems, getItemsByType } = require('../config_items.js');
const { useItem, saveGame } = require('../logic.js');
const { AUDIO } = require('../resources.js');
const { showMsg } = require('../model.js');

/**
 * 绘制补给系统弹窗
 */
function drawSupplyModal() {
    const modal = state.modal;
    if (!modal || modal.type !== 'supply') return;
    
    const modalW = screenWidth * 0.9;
    const modalH = screenHeight * 0.75;
    const modalX = (screenWidth - modalW) / 2;
    const modalY = (screenHeight - modalH) / 2;
    
    // 当前Tab（从 payload 或 state 读取）
    const currentTab = modal.payload?.tab || state.supplyTab || 'shop';
    
    // 绘制通用面板
    const { content, buttons } = drawModalPanel(
        { x: modalX, y: modalY, w: modalW, h: modalH },
        null,
        {
            showClose: true,
            showMask: true,
            modalId: 'supply'
        }
    );
    
    // Tab 按钮（在内容区域上方）
    // 🟢 [修复遮挡] 关闭按钮高度34px，位置y+10到y+44，Tab应该在y+50之后
    const tabY = modalY + 50; // 确保不遮挡关闭按钮（关闭按钮在y+10到y+44）
    const tabH = 36;
    const tabW = (content.w - 40) / 3;
    const tabX0 = content.x;
    const tabs = [
        { id: 'shop', title: '商店' },
        { id: 'bag', title: '背包' },
        { id: 'gear', title: '装备' }
    ];
    
    tabs.forEach((tab, idx) => {
        const tabX = tabX0 + idx * (tabW + 10);
        const isActive = currentTab === tab.id;
        
        drawPrettyButton({
            x: tabX,
            y: tabY,
            w: tabW,
            h: tabH,
            text: tab.title,
            colorType: isActive ? 'green' : 'gray',
            r: 18,
            scale: (state.btnScales && state.btnScales[`tab_${tab.id}`]) || 1
        });
    });
    
    // 内容区域（Tab 下方）
    const listY = tabY + tabH + 16;
    const listW = content.w;
    const rowH = 56;
    
    switch (currentTab) {
        case 'shop':
            drawShopTab(content, listY, listW, rowH);
            break;
        case 'bag':
            drawBagTab(content, listY, listW, rowH);
            break;
        case 'gear':
            drawGearTab(content, listY, listW, rowH);
            break;
    }
}

/**
 * 绘制商店Tab
 */
function drawShopTab(content, listY, listW, rowH) {
    const items = getAllItems().filter(item => {
        // 检查关卡解锁
        if (item.level && (state.levelIndex + 1) < item.level) {
            return false;
        }
        return true;
    });
    
    let y = listY;
    const visibleItems = items.slice(0, 8); // 最多显示8个
    
    visibleItems.forEach(item => {
        // 行背景
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.roundRect(content.x, y, listW, rowH, 14);
        ctx.fill();
        
        // 图标
        if (item.icon && item.icon.complete) {
            drawSafe(item.icon, content.x + 10, y + 10, 36, 36);
        }
        
        // 名称和类型标签
        const typeTag = item.type === 'durable' ? '耐久' : 
                       (item.type === 'permanent' ? '永久' : '消耗');
        drawText(item.name + ' · ' + typeTag, content.x + 56, y + 22, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });
        
        // 价格
        const itemPrice = Number(item.priceBuy || 0).toFixed(0);
        const priceText = "¥" + itemPrice;
        drawText(priceText, content.x + 56, y + 44, 13, 'rgba(255,255,255,0.78)', {
            align: 'left'
        });
        
        // 购买按钮
        const btn = { x: content.x + listW - 92, y: y + 10, w: 82, h: 36 };
        drawPrettyButton({
            x: btn.x,
            y: btn.y,
            w: btn.w,
            h: btn.h,
            text: '购买',
            colorType: 'blue',
            r: 18
        });
        
        // 存储按钮区域供点击检测
        item._buyRect = btn;
        
        ctx.restore();
        y += rowH + 10;
    });
    
    // 存储可见物品供点击处理
    state._supplyShopVisible = visibleItems;
}

/**
 * 绘制背包Tab（消耗品）
 */
function drawBagTab(content, listY, listW, rowH) {
    const consumables = getItemsByType('consumable');
    const inv = state.inventory || {};
    
    const items = consumables.filter(item => {
        const qty = inv[item.id] || 0;
        return qty > 0;
    });
    
    let y = listY;
    
    items.forEach(item => {
        const qty = inv[item.id] || 0;
        
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.roundRect(content.x, y, listW, rowH, 14);
        ctx.fill();
        
        if (item.icon && item.icon.complete) {
            drawSafe(item.icon, content.x + 10, y + 10, 36, 36);
        }
        
        const priceValue = Number(item.priceBuy || 0).toFixed(0);
        const priceText = "¥" + priceValue;
        drawText(priceText`${item.name} ×${qty}`, content.x + 56, y + 32, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });
        
        // 使用按钮
        const btn = { x: content.x + listW - 92, y: y + 10, w: 82, h: 36 };
        drawPrettyButton({
            x: btn.x,
            y: btn.y,
            w: btn.w,
            h: btn.h,
            text: '使用',
            colorType: 'green',
            r: 18
        });
        
        item._useRect = btn;
        
        ctx.restore();
        y += rowH + 10;
    });
    
    state._supplyBagVisible = items;
}

/**
 * 绘制装备Tab（耐久品+永久品）
 */
function drawGearTab(content, listY, listW, rowH) {
    const eq = state.equipment || {};
    const perm = state.permanent || {};
    
    const durables = getItemsByType('durable').filter(item => eq[item.id]);
    const permanents = getItemsByType('permanent').filter(item => perm[item.id]);
    
    let y = listY;
    
    const drawGearRow = (item, mode) => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.roundRect(content.x, y, listW, rowH, 14);
        ctx.fill();
        
        if (item.icon && item.icon.complete) {
            drawSafe(item.icon, content.x + 10, y + 10, 36, 36);
        }
        
        const priceValue = Number(item.priceBuy || 0).toFixed(0);
        const priceText = "¥" + priceValue;
        drawText(priceTextitem.name, content.x + 56, y + 22, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });
        
        if (mode === 'durable') {
            const e = eq[item.id];
            const d = e?.durability ?? 0;
            const dm = e?.durabilityMax ?? item.durabilityMax ?? 1;
            
            // 耐久度条
            const bx = content.x + 56;
            const by = y + 38;
            const bw = listW - 56 - 110;
            
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, 8, 4);
            ctx.fill();
            
            ctx.fillStyle = 'rgba(76,175,80,0.70)';
            ctx.beginPath();
            ctx.roundRect(bx, by, Math.max(4, bw * (d / dm)), 8, 4);
            ctx.fill();
            
            // 装备/卸下按钮
            const btn = { x: content.x + listW - 92, y: y + 10, w: 82, h: 36 };
            drawPrettyButton({
                x: btn.x,
                y: btn.y,
                w: btn.w,
                h: btn.h,
                text: e?.equipped ? '卸下' : '装备',
                colorType: e?.equipped ? 'gray' : 'blue',
                r: 18
            });
            
            item._equipRect = btn;
        } else {
            // permanent
            drawText("已激活", content.x + listW - 24, y + 34, 14, 'rgba(255,255,255,0.80)', {
                align: 'right',
                stroke: true,
                strokeColor: 'rgba(0,0,0,0.25)',
                strokeWidth: 2
            });
        }
        
        ctx.restore();
        y += rowH + 10;
    };
    
    durables.forEach(item => drawGearRow(item, 'durable'));
    permanents.forEach(item => drawGearRow(item, 'permanent'));
    
    state._supplyGearVisible = { durables, permanents };
}

/**
 * 处理补给弹窗点击
 */
function handleSupplyClick(x, y) {
    const modal = state.modal;
    if (!modal || modal.type !== 'supply') return false;
    
    const modalW = screenWidth * 0.9;
    const modalH = screenHeight * 0.75;
    const modalX = (screenWidth - modalW) / 2;
    const modalY = (screenHeight - modalH) / 2;
    
    // 关闭按钮
    const closeSize = 34;
    const closeX = modalX + modalW - closeSize - 10;
    const closeY = modalY + 10;
    if (x >= closeX && x <= closeX + closeSize && y >= closeY && y <= closeY + closeSize) {
        AUDIO.play('btn');
        const modalManager = require('./modal_manager.js');
        modalManager.close();
        return true;
    }
    
    // Tab 切换
    const currentTab = modal.payload?.tab || state.supplyTab || 'shop';
    const tabY = modalY + 60;
    const tabH = 36;
    const tabW = ((modalW - 40) - 20) / 3;
    const tabX0 = modalX + 20;
    
    const tabs = ['shop', 'bag', 'gear'];
    for (let idx = 0; idx < tabs.length; idx++) {
        const tabX = tabX0 + idx * (tabW + 10);
        if (x >= tabX && x <= tabX + tabW && y >= tabY && y <= tabY + tabH) {
            AUDIO.play('btn');
            modal.payload = modal.payload || {};
            modal.payload.tab = tabs[idx];
            state.supplyTab = tabs[idx];
            return true;
        }
    }
    
    // 点击遮罩关闭
    if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
        AUDIO.play('btn');
        const modalManager = require('./modal_manager.js');
        modalManager.close();
        return true;
    }
    
    // 商店Tab：购买按钮
    if (currentTab === 'shop' && state._supplyShopVisible) {
        for (let item of state._supplyShopVisible) {
            if (item._buyRect && 
                x >= item._buyRect.x && x <= item._buyRect.x + item._buyRect.w &&
                y >= item._buyRect.y && y <= item._buyRect.y + item._buyRect.h) {
                AUDIO.play('btn');
                handleBuyItem(item.id);
                return true;
            }
        }
    }
    
    // 背包Tab：使用按钮
    if (currentTab === 'bag' && state._supplyBagVisible) {
        for (let item of state._supplyBagVisible) {
            if (item._useRect &&
                x >= item._useRect.x && x <= item._useRect.x + item._useRect.w &&
                y >= item._useRect.y && y <= item._useRect.y + item._useRect.h) {
                AUDIO.play('btn');
                handleUseItem(item.id);
                return true;
            }
        }
    }
    
    // 装备Tab：装备/卸下按钮
    if (currentTab === 'gear' && state._supplyGearVisible) {
        const { durables } = state._supplyGearVisible;
        for (let item of durables) {
            if (item._equipRect &&
                x >= item._equipRect.x && x <= item._equipRect.x + item._equipRect.w &&
                y >= item._equipRect.y && y <= item._equipRect.y + item._equipRect.h) {
                AUDIO.play('btn');
                handleEquipItem(item.id);
                return true;
            }
        }
    }
    
    return false;
}

/**
 * 🟢 [需求6] 购买道具逻辑
 */
function handleBuyItem(itemId) {
    const item = getItemConfig(itemId);
    if (!item) {
        // 兼容旧系统：尝试从 CONF.SHOP_ITEMS 获取
        const { CONF } = require('../config.js');
        const oldItem = (CONF.SHOP_ITEMS || []).find(it => it && it.id === itemId);
        if (oldItem) {
            // 使用旧的 buyItem 函数
            const { buyItem } = require('../logic.js');
            buyItem(itemId);
            return;
        }
        showMsg('道具不存在');
        return;
    }
    
    if (state.money < item.priceBuy) {
        showMsg('💰 金币不足');
        return;
    }
    
    // 🟢 [需求6] 根据类型处理购买逻辑
    if (item.type === 'consumable') {
        // consumable → state.inventory[itemId] += 1
        if (!state.inventory) state.inventory = {};
        const { spend } = require('../js/economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
        showMsg(`✅ 购买 ${item.name} x1`);
    } else if (item.type === 'durable') {
        // durable → state.equipment[itemId] = {durability, equipped:true/false}
        if (!state.equipment) state.equipment = {};
        const durabilityMax = item.durabilityMax || 1;
        
        // 特殊处理：某些物品需要调用原有的购买逻辑
        if (['dog', 'goose', 'barrier', 'new_net'].includes(itemId)) {
            const { buyItem } = require('../logic.js');
            buyItem(itemId);
            return;
        }
        
        // 通用耐久品处理
        if (!state.equipment[itemId]) {
            state.equipment[itemId] = {
                durability: durabilityMax,
                durabilityMax: durabilityMax,
                equipped: false
            };
        } else {
            // 如果已存在，增加数量或恢复耐久
            state.equipment[itemId].durability = durabilityMax;
        }
        const { spend } = require('../js/economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        showMsg(`✅ 购买 ${item.name}`);
    } else if (item.type === 'permanent') {
        // permanent → state.permanent[itemId]=true
        if (!state.permanent) state.permanent = {};
        if (state.permanent[itemId]) {
            showMsg('⚠️ 已拥有该永久道具');
            return;
        }
        const { spend } = require('../js/economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        state.permanent[itemId] = true;
        showMsg(`✅ 激活 ${item.name}`);
    }
    
    // 保存游戏
    saveGame();
}

/**
 * 使用消耗品
 */
function handleUseItem(itemId) {
    const item = getItemConfig(itemId);
    if (!item || item.type !== 'consumable') {
        showMsg('只能使用消耗品');
        return;
    }
    
    const qty = state.inventory[itemId] || 0;
    if (qty <= 0) {
        showMsg('数量不足');
        return;
    }
    
    // 调用使用逻辑
    useItem(itemId);
}

/**
 * 装备/卸下耐久品
 */
function handleEquipItem(itemId) {
    const item = getItemConfig(itemId);
    if (!item || item.type !== 'durable') {
        return;
    }
    
    const eq = state.equipment[itemId];
    if (!eq) {
        showMsg('道具不存在');
        return;
    }
    
    // 切换装备状态
    eq.equipped = !eq.equipped;
    showMsg(eq.equipped ? `✅ 装备 ${item.name}` : `卸下 ${item.name}`);
    
    const { saveGame } = require('../logic.js');
    saveGame();
}

module.exports = {
    drawSupplyModal,
    handleSupplyClick
};

