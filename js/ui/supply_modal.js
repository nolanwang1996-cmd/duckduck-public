/**
 * 📦 补给系统弹窗
 * 🟢 [需求6] 统一商店/背包/装备为 SupplyModal，3个Tab
 * 🎨 使用新的 Modal 组件系统重构
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state } = require('../model.js');
const { IMG } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawPrettyButton } = require('../render.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');
const { drawModal } = require('../../components/components/Modal.js');
const { drawTabs } = require('../../components/components/Tabs.js');
const { drawButton } = require('../../components/components/Button.js');
const { getItemConfig, getAllItems, getItemsByType } = require('../config_items.js');
const { useItem, saveGame } = require('../logic.js');
const { AUDIO } = require('../resources.js');
// 🛑 [弹窗内提示] 已移除 showMsg，统一使用 setSupplyNotice 避免被弹窗遮住
const CONFIG = require('./supply_modal_config.js');

/**
 * 绘制补给系统弹窗
 */
function drawSupplyModal() {
    const modal = state.modal;
    if (!modal || modal.type !== 'supply') return;
    
    // 当前Tab（从 payload 或 state 读取）
    const currentTab = modal.payload?.tab || state.supplyTab || 'shop';
    
    // 使用新的 Modal 组件
    const modalInfo = drawModal({
        id: 'supply',
        title: '补给商店',  // 添加标题
        width: screenWidth * CONFIG.modal.width,
        height: screenHeight * CONFIG.modal.height,
        minMarginX: screenWidth * CONFIG.modal.minMarginX,
        minMarginY: screenWidth * CONFIG.modal.minMarginY,
        showClose: true,
        showMask: true,
        animationProgress: 1,
        theme: 'blue', // 使用蓝色主题，与编辑器预览一致
        renderContent: (contentRect) => {
            // Tab 按钮（在内容区域上方）
            const tabY = contentRect.y + screenWidth * CONFIG.tabs.padding;
            const tabH = screenWidth * CONFIG.tabs.height;
            const tabW = contentRect.w;
            const tabs = [
                { label: '商店', value: 'shop' },
                { label: '背包', value: 'bag' },
                { label: '装备', value: 'gear' }
            ];
            
            // 使用新的 Tabs 组件
            const tabsResult = drawTabs({
                x: contentRect.x,
                y: tabY,
                w: tabW,
                h: tabH,
                tabs: tabs,
                activeTab: currentTab,
                variant: 'pills',
                fontSize: screenWidth * CONFIG.tabs.fontSize,
                gap: screenWidth * CONFIG.tabs.gap
            });
            
            // 存储 Tab 点击区域
            state._supplyTabRects = tabsResult.tabRects.map(({ tab, rect }) => ({
                id: tab.value,
                x: rect.x,
                y: rect.y,
                w: rect.w,
                h: rect.h
            }));
            
            // 内容区域（Tab 下方）
            const listY = tabY + tabH + screenWidth * CONFIG.tabs.gap;
            const listW = contentRect.w;
            const rowH = screenWidth * CONFIG.item.rowHeight;
            
            switch (currentTab) {
                case 'shop':
                    drawShopTab(contentRect, listY, listW, rowH);
                    break;
                case 'bag':
                    drawBagTab(contentRect, listY, listW, rowH);
                    break;
                case 'gear':
                    drawGearTab(contentRect, listY, listW, rowH);
                    break;
            }
        },
        buttons: []
    });
    
    // 存储模态框信息用于点击检测
    state._supplyModalInfo = modalInfo;
}

const SHOP_PAGE_SIZE = 4; // 2x2网格，每页4个商品
const NOTICE_DURATION = 180;

function setSupplyNotice(text, type = 'info') {
    state.supplyNotice = {
        text: text || '',
        type,
        expires: (state.frameCount || 0) + NOTICE_DURATION
    };
}

/**
 * 绘制商店Tab（2x2网格布局）
 */
function drawShopTab(content, listY, listW, rowH) {
    const allItems = getAllItems().filter(item => item.showInShop !== false);
    const currentLevel = (state.levelIndex ?? 0) + 1;
    const GRID_COLUMNS = 2;
    const GRID_ROWS = 2;
    const ITEMS_PER_PAGE = GRID_COLUMNS * GRID_ROWS;
    const pageCount = Math.max(1, Math.ceil(allItems.length / ITEMS_PER_PAGE));
    let currentPage = state.supplyShopPage || 0;
    if (currentPage >= pageCount) currentPage = pageCount - 1;
    if (currentPage < 0) currentPage = 0;
    state.supplyShopPage = currentPage;

    const startIdx = currentPage * ITEMS_PER_PAGE;
    const visibleItems = allItems.slice(startIdx, startIdx + ITEMS_PER_PAGE);
    
    // 网格布局参数
    const cardGap = screenWidth * (CONFIG.item.gap || 0.0267);
    const cardW = (listW - cardGap) / GRID_COLUMNS;
    const cardH = screenWidth * (CONFIG.item.cardHeight || 0.3733);
    const cardRadius = screenWidth * (CONFIG.item.cardRadius || 0.0267);
    
    visibleItems.forEach((item, index) => {
        const locked = currentLevel < (item.level || 1);
        item._locked = locked;
        
        const col = index % GRID_COLUMNS;
        const row = Math.floor(index / GRID_COLUMNS);
        const cardX = content.x + col * (cardW + cardGap);
        const cardY = listY + row * (cardH + cardGap);

        ctx.save();
        
        // 卡片背景
        ctx.fillStyle = CONFIG.item.cardBgColor || '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, cardRadius);
        ctx.fill();
        
        // 卡片边框
        ctx.strokeStyle = CONFIG.item.cardBorderColor || 'rgba(224, 224, 224, 0.5)';
        ctx.lineWidth = screenWidth * (CONFIG.item.cardBorderWidth || 0.0027);
        ctx.stroke();

        // 图标（居中）
        const iconSize = screenWidth * (CONFIG.item.cardIconSize || 0.0853);
        const iconX = cardX + cardW / 2;
        const iconY = cardY + screenWidth * (CONFIG.item.cardIconOffsetY || 0.08);
        if (item.icon && item.icon.complete) {
            ctx.save();
            ctx.globalAlpha = locked ? 0.4 : 1;
            drawSafe(item.icon, iconX - iconSize / 2, iconY - iconSize / 2, iconSize, iconSize);
            ctx.globalAlpha = 1;
            ctx.restore();
        }

        // 商品名称（居中）
        const nameY = cardY + screenWidth * (CONFIG.item.cardNameOffsetY || 0.24);
        drawText(item.name, iconX, nameY, screenWidth * (CONFIG.item.cardNameFontSize || 0.0347), 
            CONFIG.item.cardNameColor || '#5D4037', {
            align: 'center',
            stroke: false
        });

        // 解锁状态按钮（药丸形状）
        const unlockLevel = item.level || 1;
        const unlockBtnH = screenWidth * (CONFIG.item.unlockBtnHeight || 0.048);
        const unlockBtnY = cardY + screenWidth * (CONFIG.item.unlockBtnOffsetY || 0.18);
        const unlockBtnW = screenWidth * (CONFIG.item.unlockBtnWidth || 0.16);
        const unlockBtnX = iconX - unlockBtnW / 2;
        const unlockBtnRadius = unlockBtnH / 2;
        
        // 解锁按钮背景（已解锁用绿色，未解锁用蓝色）
        const unlockBtnGradient = ctx.createLinearGradient(unlockBtnX, unlockBtnY, unlockBtnX, unlockBtnY + unlockBtnH);
        if (!locked) {
            unlockBtnGradient.addColorStop(0, CONFIG.item.unlockBtnColorTop || '#66BB6A');
            unlockBtnGradient.addColorStop(1, CONFIG.item.unlockBtnColorBottom || '#4CAF50');
        } else {
            unlockBtnGradient.addColorStop(0, CONFIG.item.unlockBtnColorLockedTop || '#4FC3F7');
            unlockBtnGradient.addColorStop(1, CONFIG.item.unlockBtnColorLockedBottom || '#0288D1');
        }
        ctx.fillStyle = unlockBtnGradient;
        ctx.beginPath();
        ctx.roundRect(unlockBtnX, unlockBtnY, unlockBtnW, unlockBtnH, unlockBtnRadius);
        ctx.fill();
        
        // 解锁按钮文字
        const unlockText = locked ? `Lv.${unlockLevel}` : `Lv.${unlockLevel}解锁`;
        ctx.fillStyle = CONFIG.item.unlockBtnTextColor || '#FFFFFF';
        ctx.font = `bold ${screenWidth * (CONFIG.item.unlockBtnFontSize || 0.024)}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(unlockText, iconX, unlockBtnY + unlockBtnH / 2);

        // 购买按钮（底部）
        const buyBtnH = screenWidth * (CONFIG.item.buyBtnHeight || 0.08);
        const buyBtnW = cardW - screenWidth * (CONFIG.item.buyBtnMarginX || 0.0533) * 2;
        const buyBtnX = cardX + screenWidth * (CONFIG.item.buyBtnMarginX || 0.0533);
        const buyBtnY = cardY + cardH - buyBtnH - screenWidth * (CONFIG.item.buyBtnMarginY || 0.027);
        const buyBtnRadius = screenWidth * (CONFIG.item.buyBtnRadius || 0.0213);
        
        const buyBtn = { x: buyBtnX, y: buyBtnY, w: buyBtnW, h: buyBtnH };
        
        if (locked) {
            // 未解锁按钮（灰色）
            drawButton({
                x: buyBtn.x,
                y: buyBtn.y,
                w: buyBtn.w,
                h: buyBtn.h,
                text: '未解锁',
                variant: 'secondary',
                state: 'disabled',
                fontSize: screenWidth * (CONFIG.item.buyBtnFontSize || 0.032)
            });
        } else {
            // 购买按钮（金黄色，白色文字）
            const itemPrice = Number(item.priceBuy || 0).toFixed(0);
            drawButton({
                x: buyBtn.x,
                y: buyBtn.y,
                w: buyBtn.w,
                h: buyBtn.h,
                text: `购买 ¥${itemPrice}`,
                variant: 'danger',  // 使用 danger variant（金黄色）
                state: 'normal',
                fontSize: screenWidth * (CONFIG.item.buyBtnFontSize || 0.032)
            });
        }

        item._buyRect = buyBtn;
        ctx.restore();
    });

    const noticeHeight = screenWidth * CONFIG.notice.height;
    const noticeMargin = screenWidth * CONFIG.notice.margin;
    const noticeY = content.y + content.h - noticeHeight - noticeMargin;
    const controlY = noticeY - screenWidth * CONFIG.pagination.offsetY;
    const arrowSize = screenWidth * CONFIG.pagination.arrowSize;
    const arrowGap = screenWidth * CONFIG.pagination.arrowGap;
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
    ctx.fillStyle = CONFIG.pagination.arrowBgColor || 'rgba(255,255,255,0.3)';
    ctx.fillRect(upRect.x, upRect.y, upRect.w, upRect.h);
    ctx.fillRect(downRect.x, downRect.y, downRect.w, downRect.h);
    ctx.fillStyle = CONFIG.pagination.arrowColor || '#1E88E5';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 箭头字体大小使用箭头尺寸的 70% 作为参考
    ctx.font = `bold ${arrowSize * 0.7}px Arial`;
    ctx.fillText('↑', upRect.x + upRect.w / 2, upRect.y + upRect.h / 2);
    ctx.fillText('↓', downRect.x + downRect.w / 2, downRect.y + downRect.h / 2);
    ctx.font = `${screenWidth * CONFIG.pagination.fontSize}px Arial`;
    ctx.fillStyle = CONFIG.pagination.fontColor || '#1E88E5';
    ctx.fillText(`${currentPage + 1}/${pageCount}`, controlX, controlY - screenWidth * CONFIG.pagination.fontSize);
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
    const margin = screenWidth * CONFIG.notice.margin;
    const width = content.w - margin * 2;
    const x = content.x + margin;

    ctx.save();
    ctx.fillStyle = notice.type === 'error' ? (CONFIG.notice.bgColorError || 'rgba(244,67,54,0.32)') : (CONFIG.notice.bgColorInfo || 'rgba(0,0,0,0.32)');
    ctx.beginPath();
    ctx.roundRect(x, noticeY, width, height, screenWidth * CONFIG.notice.radius);
    ctx.fill();

    ctx.fillStyle = CONFIG.notice.fontColor || '#FFFFFF';
    ctx.font = `${screenWidth * CONFIG.notice.fontSize}px Arial`;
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
        drawButton({
            x: btn.x,
            y: btn.y,
            w: btn.w,
            h: btn.h,
            text: '使用',
            variant: 'primary',
            state: 'normal'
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
            drawButton({
                x: btn.x,
                y: btn.y,
                w: btn.w,
                h: btn.h,
                text: e?.equipped ? '卸下' : '装备',
                variant: e?.equipped ? 'secondary' : 'primary',
                state: 'normal'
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
    
    const modalInfo = state._supplyModalInfo;
    if (!modalInfo) return false;
    
    // 关闭按钮
    if (modalInfo.closeButtonRect) {
        const { x: closeX, y: closeY, w: closeW, h: closeH } = modalInfo.closeButtonRect;
        if (x >= closeX && x <= closeX + closeW && y >= closeY && y <= closeY + closeH) {
            AUDIO.play('btn');
            const modalManager = require('./modal_manager.js');
            modalManager.close();
            return true;
        }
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
    }
    
    // 点击遮罩关闭
    if (modalInfo.rect) {
        const { x: modalX, y: modalY, w: modalW, h: modalH } = modalInfo.rect;
        if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
            AUDIO.play('btn');
            const modalManager = require('./modal_manager.js');
            modalManager.close();
            return true;
        }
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
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice('道具不存在', 'error');
        return;
    }
    
    if (state.money < item.priceBuy) {
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice('💰 金币不足', 'error');
        return;
    }
    const currentLevel = (state.levelIndex ?? 0) + 1;
    const requiredLevel = item.level || 1;
    if (currentLevel < requiredLevel) {
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice(`⚠️ Lv.${requiredLevel} 解锁后可购买`, 'warning');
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
            // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
            setSupplyNotice('⚠️ 已拥有该永久道具', 'warning');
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
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice('只能使用消耗品', 'warning');
        return;
    }
    
    const qty = state.inventory[itemId] || 0;
    if (qty <= 0) {
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice('数量不足', 'error');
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
        // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
        setSupplyNotice('道具不存在', 'error');
        return;
    }
    
    // 切换装备状态
    eq.equipped = !eq.equipped;
    // 🛑 [弹窗内提示] 使用弹窗内提示，避免被遮住
    setSupplyNotice(eq.equipped ? `✅ 装备 ${item.name}` : `卸下 ${item.name}`, 'info');
    
    const { saveGame } = require('../logic.js');
    saveGame();
}

module.exports = {
    drawSupplyModal,
    handleSupplyClick
};
