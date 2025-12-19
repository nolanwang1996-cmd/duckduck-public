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
    const tabRects = [];
    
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
        tabRects.push({ id: tab.id, x: tabX, y: tabY, w: tabW, h: tabH });
    });
    
    // 内容区域（Tab 下方）
    state._supplyTabRects = tabRects;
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

const SHOP_PAGE_SIZE = 5;
const NOTICE_DURATION = 180;

function setSupplyNotice(text, type = 'info') {
    state.supplyNotice = {
        text: text || '',
        type,
        expires: (state.frameCount || 0) + NOTICE_DURATION
    };
}

/**
 * 绘制商店Tab
 */
function drawShopTab(content, listY, listW, rowH) {
    const allItems = getAllItems().filter(item => item.showInShop !== false);
    const currentLevel = (state.levelIndex ?? 0) + 1;
    const pageCount = Math.max(1, Math.ceil(allItems.length / SHOP_PAGE_SIZE));
    let currentPage = state.supplyShopPage || 0;
    if (currentPage >= pageCount) currentPage = pageCount - 1;
    if (currentPage < 0) currentPage = 0;
    state.supplyShopPage = currentPage;

    const startIdx = currentPage * SHOP_PAGE_SIZE;
    const visibleItems = allItems.slice(startIdx, startIdx + SHOP_PAGE_SIZE);
    const shopRowH = 70;
    let y = listY;
    visibleItems.forEach(item => {
        const locked = currentLevel < (item.level || 1);
        item._locked = locked;

        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        ctx.roundRect(content.x, y, listW, shopRowH, 14);
        ctx.fill();

        if (item.icon && item.icon.complete) {
            drawSafe(item.icon, content.x + 10, y + 10, 36, 36);
        }

        const typeTag = item.type === 'durable' ? '耐久' :
                       (item.type === 'permanent' ? '永久' : '消耗');
        drawText(item.name + ' · ' + typeTag, content.x + 56, y + 22, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });

        // 🟢 显示解锁等级和价格（即使已解锁也显示等级）
        const unlockLevel = item.level || 1;
        const itemPrice = Number(item.priceBuy || 0).toFixed(0);
        drawText(`Lv.${unlockLevel}解锁  ¥${itemPrice}`, content.x + 56, y + 44, 13, locked ? 'rgba(255,255,255,0.50)' : 'rgba(255,255,255,0.78)', {
            align: 'left'
        });

        const btn = { x: content.x + listW - 92, y: y + 10, w: 82, h: 36 };
        drawPrettyButton({
            x: btn.x,
            y: btn.y,
            w: btn.w,
            h: btn.h,
            text: locked ? '解锁中' : '购买',
            colorType: locked ? 'gray' : 'blue',
            r: 18
        });

        item._buyRect = btn;
        ctx.restore();
        y += shopRowH + 10;
    });

    const noticeHeight = 36;
    const noticeMargin = 10;
    const noticeY = content.y + content.h - noticeHeight - noticeMargin;
    const controlY = noticeY - 30;
    const arrowSize = 26;
    const arrowGap = 12;
    const controlX = content.x + content.w / 2;
    const upRect = {
        x: controlX - arrowGap - arrowSize,
        y: controlY - arrowSize / 2,
        w: arrowSize,
        h: arrowSize
    };
    const downRect = {
        x: controlX + arrowGap,
        y: controlY - arrowSize / 2,
        w: arrowSize,
        h: arrowSize
    };
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(upRect.x, upRect.y, upRect.w, upRect.h);
    ctx.fillRect(downRect.x, downRect.y, downRect.w, downRect.h);
    ctx.fillStyle = '#1E88E5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px Arial';
    ctx.fillText('↑', upRect.x + upRect.w / 2, upRect.y + upRect.h / 2);
    ctx.fillText('↓', downRect.x + downRect.w / 2, downRect.y + downRect.h / 2);
    ctx.font = '12px Arial';
    ctx.fillText(`${currentPage + 1}/${pageCount}`, controlX, controlY - 12);
    ctx.restore();

    state._supplyShopControls = { upRect, downRect, pageCount };

    // 存储可见物品供点击处理
    state._supplyShopVisible = visibleItems;
    drawSupplyNoticeArea(content, noticeY, noticeHeight);
}

function drawSupplyNoticeArea(content, noticeY, height = 36) {
    const notice = state.supplyNotice || { text: '', type: 'info', expires: 0 };
    const now = state.frameCount || 0;
    if (!notice.text || notice.expires <= now) {
        if (notice.expires <= now) {
            state.supplyNotice = { text: '', type: 'info', expires: 0 };
        }
        return;
    }
    const width = content.w - 40;
    const x = content.x + 20;

    ctx.save();
    ctx.fillStyle = notice.type === 'error' ? 'rgba(244,67,54,0.32)' : 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.roundRect(x, noticeY, width, height, 18);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(notice.text, x + width / 2, noticeY + height / 2);
    ctx.restore();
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
        drawText(`${item.name} ×${qty}`, content.x + 56, y + 24, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });
        drawText(`¥${priceValue}`, content.x + 56, y + 44, 13, 'rgba(255,255,255,0.78)', {
            align: 'left'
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
        drawText(item.name, content.x + 56, y + 22, 16, '#FFF', {
            align: 'left',
            stroke: true,
            strokeColor: 'rgba(0,0,0,0.25)',
            strokeWidth: 2
        });
        drawText(priceText, content.x + 56, y + 44, 14, 'rgba(255,255,255,0.80)', {
            align: 'left'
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
    const tabRects = state._supplyTabRects || [];
    if (tabRects.length > 0) {
        for (const tabRect of tabRects) {
            if (x >= tabRect.x && x <= tabRect.x + tabRect.w &&
                y >= tabRect.y && y <= tabRect.y + tabRect.h) {
                AUDIO.play('btn');
                modal.payload = modal.payload || {};
                modal.payload.tab = tabRect.id;
                state.supplyTab = tabRect.id;
                return true;
            }
        }
    } else {
        const tabY = modalY + 50;
        const tabH = 36;
        const tabW = (modalW - 80) / 3;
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
            if (item._locked) {
                setSupplyNotice(`⚠️ Lv.${item.level || 1} 解锁后可购买`, 'error');
                return true;
            }
                handleBuyItem(item.id);
                return true;
            }
        }
    }
    if (state._supplyShopControls && currentTab === 'shop') {
        const { upRect, downRect, pageCount } = state._supplyShopControls;
        if (upRect && x >= upRect.x && x <= upRect.x + upRect.w && y >= upRect.y && y <= upRect.y + upRect.h) {
            if (state.supplyShopPage > 0) {
                state.supplyShopPage--;
            } else {
                state.supplyShopPage = 0;
            }
            return true;
        }
        if (downRect && x >= downRect.x && x <= downRect.x + downRect.w && y >= downRect.y && y <= downRect.y + downRect.h) {
            if (state._supplyShopControls && state.supplyShopPage < pageCount - 1) {
                state.supplyShopPage++;
            }
            return true;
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
    const currentLevel = (state.levelIndex ?? 0) + 1;
    const requiredLevel = item.level || 1;
    if (currentLevel < requiredLevel) {
        showMsg(`⚠️ Lv.${requiredLevel} 解锁后可购买`);
        return;
    }
    
    // 🟢 [需求6] 根据类型处理购买逻辑
    if (item.type === 'consumable') {
        if (!state.inventory) state.inventory = {};
        const { spend } = require('../economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        state.inventory[itemId] = (state.inventory[itemId] || 0) + 1;
        setSupplyNotice(`✅ 购买 ${item.name} 成功，可在背包使用`, 'info');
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
                equipped: ['harvest_bot', 'scarecrow'].includes(itemId)
            };
        } else {
            // 如果已存在，增加数量或恢复耐久
            state.equipment[itemId].durability = durabilityMax;
        }
        const { spend } = require('../economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        setSupplyNotice(`✅ 购买 ${item.name} 成功，请前往装备页激活`, 'info');
    } else if (item.type === 'permanent') {
        // permanent → state.permanent[itemId]=true
        if (!state.permanent) state.permanent = {};
        if (state.permanent[itemId]) {
            showMsg('⚠️ 已拥有该永久道具');
            return;
        }
        const { spend } = require('../economy.js');
        if (!spend(item.priceBuy, `buy_item_${itemId}`)) {
            return;
        }
        state.permanent[itemId] = true;
        setSupplyNotice(`✅ 激活 ${item.name}`, 'info');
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
