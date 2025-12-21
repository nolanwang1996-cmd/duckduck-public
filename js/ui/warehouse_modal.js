/**
 * 📦 生鲜仓库弹窗
 * 🎨 使用新的 Modal 组件系统重构
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state } = require('../model.js');
const { IMG } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawModal } = require('../../components/components/Modal.js');
const { drawTabs } = require('../../components/components/Tabs.js');
const { drawButton } = require('../../components/components/Button.js');
const { AUDIO } = require('../resources.js');
const { showMsg } = require('../model.js');
const CONFIG = require('./warehouse_modal_config.js');

/**
 * 绘制生鲜仓库弹窗
 */
function drawWarehouseModal() {
    const modal = state.modal;
    if (!modal || modal.type !== 'warehouse') return;
    
    // 当前Tab（从 payload 或 state 读取）
    const currentTab = modal.payload?.tab || state.warehouseTab || 'inventory';
    
    // 使用新的 Modal 组件
    const modalInfo = drawModal({
        id: 'warehouse',
        title: '生鲜仓库',
        width: screenWidth * CONFIG.modal.width,
        height: screenHeight * CONFIG.modal.height,
        minMarginX: screenWidth * CONFIG.modal.minMarginX,
        minMarginY: screenWidth * CONFIG.modal.minMarginY,
        showClose: true,
        showMask: true,
        animationProgress: 1,
        theme: 'blue', // 使用蓝色主题
        // 🟢 新增：标题Y轴偏移
        titleOffsetY: CONFIG.title?.offsetY !== undefined ? screenWidth * CONFIG.title.offsetY : 0,
        renderContent: (contentRect) => {
            // 绘制提示条（支持Y轴偏移和换行）
            const actualTipH = drawWarehouseTip(contentRect);
            
            // Tab 按钮（在提示条下方，使用实际提示条高度）
            const tipOffsetY = CONFIG.tip?.offsetY !== undefined ? screenWidth * CONFIG.tip.offsetY : 0;
            const tabY = contentRect.y + tipOffsetY + actualTipH + screenWidth * CONFIG.tip.margin * 2 + screenWidth * CONFIG.tabs.padding;
            const tabH = screenWidth * CONFIG.tabs.height;
            const tabW = contentRect.w;
            const tabs = [
                { label: '仓库', value: 'inventory', icon: '📦' },
                { label: '订单', value: 'orders', icon: '📋' }
            ];
            
            const tabInfo = drawTabs({
                x: contentRect.x,
                y: tabY,
                w: tabW,
                h: tabH,
                tabs: tabs,
                activeTab: currentTab,
                variant: 'pills',
                fontSize: screenWidth * CONFIG.tabs.fontSize,
                gap: screenWidth * CONFIG.tabs.gap,
                activeColorTop: CONFIG.tabs.activeColorTop,
                activeColorBottom: CONFIG.tabs.activeColorBottom,
                activeTextColor: CONFIG.tabs.activeTextColor,
            });
            
            // 内容区域（Tab下方）
            const contentStartY = tabY + tabH + screenWidth * CONFIG.tabs.gap;
            const contentH = contentRect.y + contentRect.h - contentStartY - screenWidth * CONFIG.button.height - screenWidth * CONFIG.button.margin * 2;
            
            if (currentTab === 'inventory') {
                drawWarehouseInventoryTab(contentRect.x, contentStartY, contentRect.w, contentH);
            } else {
                drawWarehouseOrdersTab(contentRect.x, contentStartY, contentRect.w, contentH);
            }
            
            // 底部按钮
            const buttonY = contentRect.y + contentRect.h - screenWidth * CONFIG.button.height - screenWidth * CONFIG.button.margin;
            const buttonW = contentRect.w - screenWidth * CONFIG.button.margin * 2;
            const buttonH = screenWidth * CONFIG.button.height;
            const buttonX = contentRect.x + screenWidth * CONFIG.button.margin;
            
            drawWarehouseButton(buttonX, buttonY, buttonW, buttonH);
            
            // 保存按钮区域供点击检测使用
            state._warehouseButtonRect = { x: buttonX, y: buttonY, w: buttonW, h: buttonH };
            
            // 🟢 修复：保存 tabRects 供点击检测使用
            state._warehouseTabRects = tabInfo.tabRects || [];
            
            return { tabRects: tabInfo.tabRects || [], buttonRect: state._warehouseButtonRect };
        }
    });
    
    // 🟢 修复：保存 modalInfo 供点击检测使用
    state._warehouseModalInfo = modalInfo;
    
    return modalInfo;
}

/**
 * 绘制提示条
 */
function drawWarehouseTip(contentRect) {
    // 🟢 支持Y轴偏移
    const tipOffsetY = CONFIG.tip?.offsetY !== undefined ? screenWidth * CONFIG.tip.offsetY : 0;
    const tipX = contentRect.x + screenWidth * CONFIG.tip.margin;
    const tipY = contentRect.y + tipOffsetY + screenWidth * CONFIG.tip.margin;
    const tipW = contentRect.w - screenWidth * CONFIG.tip.margin * 2;
    const tipRadius = screenWidth * CONFIG.tip.radius;
    
    // 提示文字（先计算需要的行数和高度）
    const tipText = '请注意当前市场行情哦，成交价受行情影响，可以选择按订单出售或者一键出售。';
    ctx.save();
    ctx.font = `${screenWidth * CONFIG.tip.fontSize}px Arial`;
    const textX = tipX + screenWidth * CONFIG.tip.textOffsetX;
    const maxWidth = tipW - (textX - tipX) - screenWidth * CONFIG.tip.margin;
    
    // 🟢 计算文字换行和所需高度
    const words = tipText.split('');
    let line = '';
    const lines = [];
    for (let i = 0; i < words.length; i++) {
        const testLine = line + words[i];
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && line.length > 0) {
            lines.push(line);
            line = words[i];
        } else {
            line = testLine;
        }
    }
    if (line.length > 0) {
        lines.push(line);
    }
    
    const lineHeight = screenWidth * CONFIG.tip.fontSize * 1.3;
    const iconSize = screenWidth * CONFIG.tip.iconSize;
    const padding = screenWidth * CONFIG.tip.margin;
    const actualTipH = Math.max(screenWidth * CONFIG.tip.height, lines.length * lineHeight + padding * 2);
    const iconY = tipY + actualTipH / 2;
    ctx.restore();
    
    // 背景
    ctx.fillStyle = CONFIG.tip.bgColor;
    ctx.beginPath();
    ctx.roundRect(tipX, tipY, tipW, actualTipH, tipRadius);
    ctx.fill();
    
    // 🟢 新增：边框（如果配置了）
    if (CONFIG.tip.borderWidth && CONFIG.tip.borderColor) {
        ctx.strokeStyle = CONFIG.tip.borderColor;
        ctx.lineWidth = screenWidth * CONFIG.tip.borderWidth;
        ctx.beginPath();
        ctx.roundRect(tipX, tipY, tipW, actualTipH, tipRadius);
        ctx.stroke();
    }
    
    // 灯泡图标
    const iconX = tipX + screenWidth * CONFIG.tip.iconOffsetX;
    ctx.font = `${iconSize}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('💡', iconX, iconY);
    
    // 绘制提示文字（多行）
    ctx.font = `${screenWidth * CONFIG.tip.fontSize}px Arial`;
    ctx.fillStyle = CONFIG.tip.fontColor;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let lineY = tipY + padding;
    lines.forEach((lineText) => {
        ctx.fillText(lineText, textX, lineY);
        lineY += lineHeight;
    });
    
    // 🟢 返回实际高度，供外部调整其他元素位置
    return actualTipH;
}

/**
 * 绘制仓库Tab（库存展示）
 */
function drawWarehouseInventoryTab(x, y, w, h) {
    const wh = state.warehouse || {};
    
    // 商品列表
    const items = [
        { 
            name: "普通鸭蛋", 
            count: wh.egg_normal || 0, 
            icon: IMG.icon_egg,
            price: (require('../config.js').PRICE_EGG || 0.4),
            color: '#4CAF50'
        },
        { 
            name: "黄金鸭蛋", 
            count: wh.egg_golden || 0, 
            icon: IMG.icon_g_egg,
            price: (require('../config.js').PRICE_SWAN_EGG || 2.0),
            color: '#FFD700'
        }
    ];
    
    const cardW = screenWidth * CONFIG.card.width;
    const cardH = screenWidth * CONFIG.card.height;
    const gap = screenWidth * CONFIG.card.gap;
    const padding = screenWidth * CONFIG.tip.margin;
    
    // 计算起始位置（居中）
    const totalWidth = cardW * CONFIG.card.columns + gap * (CONFIG.card.columns - 1);
    const startX = x + (w - totalWidth) / 2;
    
    items.forEach((item, i) => {
        const col = i % CONFIG.card.columns;
        const row = Math.floor(i / CONFIG.card.columns);
        const cardX = startX + col * (cardW + gap);
        const cardY = y + row * (cardH + gap);
        
        drawWarehouseCard(cardX, cardY, cardW, cardH, item);
    });
}

/**
 * 绘制商品卡片
 */
function drawWarehouseCard(x, y, w, h, item) {
    const hasStock = item.count > 0;
    const radius = screenWidth * CONFIG.card.radius;
    
    // 背景
    ctx.fillStyle = CONFIG.card.bgColor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    
    // 边框
    ctx.strokeStyle = hasStock ? CONFIG.card.borderColorActive : CONFIG.card.borderColorInactive;
    ctx.lineWidth = screenWidth * CONFIG.card.borderWidth;
    ctx.stroke();
    
    // 数量徽章（优化样式：放大20%，下移到左上角）
    if (hasStock) {
        // 🟢 徽章位置：左上角（整体放大20%，下移一些）
        const badgeScale = 1.2; // 整体放大20%
        const badgeX = x + screenWidth * 0.02; // 左上角X位置
        const badgeY = y + screenWidth * 0.04; // 左上角Y位置（下移）
        
        // 🟢 先测量文字宽度，再根据文字大小确定背景尺寸（放大20%）
        ctx.save();
        const fontSize = screenWidth * CONFIG.card.badgeFontSize * 1.2 * badgeScale; // 增大文字20%，再整体放大20%
        ctx.font = `bold ${fontSize}px Arial`;
        const textWidth = ctx.measureText(item.count.toString()).width;
        const textHeight = fontSize * 1.2; // 文字高度
        ctx.restore();
        
        // 🟢 背景尺寸：根据文字大小紧凑设计（整体放大20%）
        const paddingX = screenWidth * 0.012 * badgeScale; // 左右内边距（放大20%）
        const paddingY = screenWidth * 0.008 * badgeScale; // 上下内边距（放大20%）
        const actualBadgeW = textWidth + paddingX * 2;
        const actualBadgeH = textHeight + paddingY * 2;
        const badgeRadius = actualBadgeH / 2;
        
        // 阴影（放大20%）
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.roundRect(badgeX + 0.5, badgeY + 1, actualBadgeW, actualBadgeH, badgeRadius);
        ctx.fill();
        
        // 🟢 支持徽章渐变背景
        if (CONFIG.card.badgeBgColorTop && CONFIG.card.badgeBgColorBottom) {
            const badgeGradient = ctx.createLinearGradient(badgeX, badgeY, badgeX + actualBadgeW, badgeY + actualBadgeH);
            badgeGradient.addColorStop(0, CONFIG.card.badgeBgColorTop);
            badgeGradient.addColorStop(1, CONFIG.card.badgeBgColorBottom);
            ctx.fillStyle = badgeGradient;
        } else {
            ctx.fillStyle = item.color;
        }
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, actualBadgeW, actualBadgeH, badgeRadius);
        ctx.fill();
        
        // 边框（放大20%）
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1 * badgeScale;
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, actualBadgeW, actualBadgeH, badgeRadius);
        ctx.stroke();
        
        // 文字（增大字号，放大20%）
        ctx.fillStyle = CONFIG.card.badgeTextColor || '#FFFFFF';
        ctx.font = `bold ${fontSize}px Arial`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.count.toString(), badgeX + actualBadgeW / 2 - textWidth / 2, badgeY + actualBadgeH / 2);
    }
    
    // 图标（使用圆角描边，统一背景）
    const iconSize = screenWidth * CONFIG.card.iconSize;
    const iconX = x + w / 2;
    const iconY = y + screenWidth * CONFIG.card.iconOffsetY;
    const iconRadius = screenWidth * 0.02; // 图标圆角
    
    // 🟢 统一图标背景（圆角矩形）
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; // 统一白色背景
    ctx.beginPath();
    ctx.roundRect(iconX - iconSize / 2 - screenWidth * 0.01, iconY - iconSize / 2 - screenWidth * 0.01, 
                  iconSize + screenWidth * 0.02, iconSize + screenWidth * 0.02, iconRadius);
    ctx.fill();
    
    // 图标描边
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(iconX - iconSize / 2 - screenWidth * 0.01, iconY - iconSize / 2 - screenWidth * 0.01, 
                  iconSize + screenWidth * 0.02, iconSize + screenWidth * 0.02, iconRadius);
    ctx.stroke();
    
    // 使用裁剪区域绘制图标（圆角）
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(iconX - iconSize / 2, iconY - iconSize / 2, iconSize, iconSize, iconRadius);
    ctx.clip();
    
    if (item.icon && item.icon.complete) {
        drawSafe(item.icon, iconX - iconSize / 2, iconY - iconSize / 2, iconSize, iconSize);
    } else {
        // 回退到emoji
        ctx.font = `${iconSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.icon === IMG.icon_egg ? "🥚" : "💎", iconX, iconY);
    }
    ctx.restore();
    
    // 名称
    ctx.font = `bold ${screenWidth * CONFIG.card.nameFontSize}px Arial`;
    ctx.fillStyle = CONFIG.card.nameColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(item.name, x + w / 2, y + screenWidth * CONFIG.card.nameOffsetY);
    
    // 价格
    const totalValue = item.count * item.price;
    ctx.font = `${screenWidth * CONFIG.card.priceFontSize}px Arial`;
    ctx.fillStyle = hasStock ? CONFIG.card.priceColor : CONFIG.card.priceColorEmpty;
    ctx.textBaseline = 'top';
    ctx.fillText(`¥${totalValue.toFixed(1)}`, x + w / 2, y + screenWidth * CONFIG.card.priceOffsetY);
}

/**
 * 绘制订单Tab
 */
function drawWarehouseOrdersTab(x, y, w, h) {
    let orders = state.orders || [];
    const wh = state.warehouse || {};
    const { canDeliverOrder } = require('../orders.js');
    
    // 📱 [智能急单系统] 过滤过期订单并排序（急单置顶）
    // 注意：只有在游戏未暂停时才检查过期（避免暂停时误移除）
    const isPaused = state.isPausedForAd || state.isPausedByUI || state.scene !== 'playing';
    const currentFrame = isPaused ? (state._lastFrameCount || state.frameCount || 0) : (state.frameCount || 0);
    if (!isPaused) {
        state._lastFrameCount = currentFrame; // 保存最后一帧，用于暂停时显示
    }
    orders = orders.filter(order => {
        if (order.isFlash && order.expiresAt) {
            // 如果游戏暂停，不检查过期（保持显示）
            if (isPaused) return true;
            return currentFrame < order.expiresAt; // 未过期
        }
        return true; // 普通订单不过期
    });
    // 更新state.orders，移除过期订单（只在未暂停时）
    if (!isPaused) {
        state.orders = orders;
    }
    
    // 排序：急单在前
    orders.sort((a, b) => {
        if (a.isFlash && !b.isFlash) return -1;
        if (!a.isFlash && b.isFlash) return 1;
        return 0;
    });
    
    // 保存订单按钮位置供点击检测使用
    state._warehouseOrderButtons = [];
    
    if (orders.length === 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#9E9E9E';
        ctx.font = `${screenWidth * 0.035}px Arial`;
        ctx.textBaseline = 'middle';
        ctx.fillText('暂无订单', x + w / 2, y + h / 2);
        return;
    }
    
    const orderH = screenWidth * 0.24;  // 订单卡片高度
    const gapY = screenWidth * 0.02;    // 订单间距
    const paddingX = screenWidth * 0.04; // 左右边距
    const startX = x + paddingX;
    const orderW = w - paddingX * 2;
    
    // 计算可显示的最大订单数（考虑滚动）
    const maxVisible = Math.floor((h - gapY) / (orderH + gapY));
    const visibleOrders = orders.slice(0, maxVisible);
    
    visibleOrders.forEach((order, idx) => {
        const orderY = y + idx * (orderH + gapY);
        const canDeliver = canDeliverOrder(order, wh);
        const isFlash = order.isFlash || false;
        
        // 📱 [智能急单系统] 急单使用不同的背景色
        ctx.fillStyle = isFlash 
            ? (canDeliver ? '#FFF3E0' : '#FFEBEE')  // 急单：橙色/红色系
            : (canDeliver ? '#E8F5E9' : '#F5F5F5'); // 普通订单：绿色/灰色系
        ctx.beginPath();
        ctx.roundRect(startX, orderY, orderW, orderH, screenWidth * 0.024);
        ctx.fill();
        
        // 📱 [智能急单系统] 急单使用红色边框，普通订单使用绿色/灰色边框
        ctx.lineWidth = isFlash ? 3 : 2; // 急单边框更粗
        ctx.strokeStyle = isFlash 
            ? '#FF6B35'  // 急单：橙红色
            : (canDeliver ? '#4CAF50' : '#E0E0E0'); // 普通订单：绿色/灰色
        ctx.beginPath();
        ctx.roundRect(startX, orderY, orderW, orderH, screenWidth * 0.024);
        ctx.stroke();
        
        // 📱 [智能急单系统] 急单显示特殊标识
        const orderTitle = isFlash 
            ? `📱 急单 #${idx + 1}` 
            : `订单 #${idx + 1}`;
        ctx.font = `bold ${screenWidth * 0.028}px Arial`;
        ctx.textAlign = 'left';
        ctx.fillStyle = isFlash ? '#FF6B35' : '#5D4037';
        ctx.textBaseline = 'top';
        ctx.fillText(orderTitle, startX + screenWidth * 0.03, orderY + screenWidth * 0.05);
        
        // 📱 [智能急单系统] 急单显示倒计时进度条
        if (isFlash && order.expiresAt) {
            const totalDuration = require('../config.js').CONF.FLASH_ORDER_DURATION || 1800;
            const remaining = Math.max(0, order.expiresAt - currentFrame);
            const progress = remaining / totalDuration;
            const timeRemaining = Math.ceil(remaining / 60); // 转换为秒
            
            // 倒计时文字
            ctx.font = `bold ${screenWidth * 0.022}px Arial`;
            ctx.fillStyle = '#FF6B35';
            ctx.textAlign = 'right';
            ctx.fillText(`${timeRemaining}秒`, startX + orderW - screenWidth * 0.03, orderY + screenWidth * 0.05);
            
            // 倒计时进度条
            const progressBarW = orderW - screenWidth * 0.06;
            const progressBarH = screenWidth * 0.008;
            const progressBarX = startX + screenWidth * 0.03;
            const progressBarY = orderY + screenWidth * 0.11;
            
            // 背景
            ctx.fillStyle = 'rgba(255,107,53,0.2)';
            ctx.beginPath();
            ctx.roundRect(progressBarX, progressBarY, progressBarW, progressBarH, progressBarH / 2);
            ctx.fill();
            
            // 进度
            const progressColor = progress > 0.3 ? '#FF6B35' : '#F44336'; // 剩余时间少时变红
            ctx.fillStyle = progressColor;
            ctx.beginPath();
            ctx.roundRect(progressBarX, progressBarY, progressBarW * progress, progressBarH, progressBarH / 2);
            ctx.fill();
        }
        
        const requires = order.requires || {};
        // 使用图片显示需求
        let reqX = startX + screenWidth * 0.03;
        const reqIconSize = screenWidth * 0.032;
        const reqIconY = orderY + screenWidth * 0.09;
        ctx.font = `${screenWidth * 0.024}px Arial`;
        ctx.fillStyle = '#757575';
        ctx.fillText('需求: ', reqX, reqIconY);
        reqX += screenWidth * 0.08;
        
        if (requires.egg_normal > 0) {
            if (IMG.icon_egg && IMG.icon_egg.complete) {
                drawSafe(IMG.icon_egg, reqX, reqIconY - reqIconSize / 2, reqIconSize, reqIconSize);
            } else {
                ctx.font = `${reqIconSize}px Arial`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText("🥚", reqX, reqIconY);
            }
            ctx.font = `${screenWidth * 0.024}px Arial`;
            ctx.textBaseline = 'top';
            ctx.fillText(` ${requires.egg_normal}`, reqX + reqIconSize + 2, reqIconY);
            reqX += reqIconSize + screenWidth * 0.05;
        }
        if (requires.egg_golden > 0) {
            if (requires.egg_normal > 0) {
                ctx.fillText(' + ', reqX, reqIconY);
                reqX += screenWidth * 0.04;
            }
            if (IMG.icon_g_egg && IMG.icon_g_egg.complete) {
                drawSafe(IMG.icon_g_egg, reqX, reqIconY - reqIconSize / 2, reqIconSize, reqIconSize);
            } else {
                ctx.font = `${reqIconSize}px Arial`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText("💎", reqX, reqIconY);
            }
            ctx.font = `${screenWidth * 0.024}px Arial`;
            ctx.textBaseline = 'top';
            ctx.fillText(` ${requires.egg_golden}`, reqX + reqIconSize + 2, reqIconY);
        }
        
        // 奖励
        ctx.font = `bold ${screenWidth * 0.026}px Arial`;
        ctx.fillStyle = '#FF9800';
        ctx.fillText(`奖励: ¥${order.rewardMoney.toFixed(2)}`, startX + screenWidth * 0.03, orderY + screenWidth * 0.15);
        
        // 交付按钮
        const btnW = screenWidth * 0.16;
        const btnH = screenWidth * 0.07;
        const btnX = startX + orderW - btnW - screenWidth * 0.02;
        const btnY = orderY + screenWidth * 0.04;
        
        // 保存按钮位置
        state._warehouseOrderButtons.push({
            order: order,
            orderIndex: idx,
            rect: { x: btnX, y: btnY, w: btnW, h: btnH },
            canDeliver: canDeliver
        });
        
        // 绘制按钮
        drawButton({
            x: btnX,
            y: btnY,
            w: btnW,
            h: btnH,
            text: canDeliver ? "交付" : "不足",
            variant: canDeliver ? 'primary' : 'secondary',
            state: canDeliver ? 'normal' : 'disabled',
            size: 'medium',
            fontSize: screenWidth * 0.024,
            radius: screenWidth * 0.016,
        });
        
        // 库存状态
        const hasNormal = (wh.egg_normal || 0) >= (requires.egg_normal || 0);
        const hasGolden = (wh.egg_golden || 0) >= (requires.egg_golden || 0);
        
        ctx.font = `${screenWidth * 0.022}px Arial`;
        ctx.fillStyle = hasNormal && hasGolden ? '#4CAF50' : '#F44336';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        
        if (hasNormal && hasGolden) {
            ctx.fillText("✅ 可交付", startX + screenWidth * 0.03, orderY + screenWidth * 0.19);
        } else {
            let statusX = startX + screenWidth * 0.03;
            ctx.fillText('库存: ', statusX, orderY + screenWidth * 0.19);
            statusX += screenWidth * 0.08;
            
            // 普通鸭蛋
            const statusIconSize = screenWidth * 0.028;
            const statusIconY = orderY + screenWidth * 0.176;
            if (IMG.icon_egg && IMG.icon_egg.complete) {
                drawSafe(IMG.icon_egg, statusX, statusIconY, statusIconSize, statusIconSize);
            } else {
                ctx.font = `${statusIconSize}px Arial`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText("🥚", statusX, statusIconY + statusIconSize / 2);
            }
            ctx.font = `${screenWidth * 0.022}px Arial`;
            ctx.textBaseline = 'top';
            ctx.fillText(`${wh.egg_normal || 0}/${requires.egg_normal || 0}`, statusX + statusIconSize + 2, orderY + screenWidth * 0.19);
            statusX += statusIconSize + screenWidth * 0.07;
            
            // 黄金鸭蛋
            ctx.fillText(' ', statusX, orderY + screenWidth * 0.19);
            statusX += screenWidth * 0.01;
            if (IMG.icon_g_egg && IMG.icon_g_egg.complete) {
                drawSafe(IMG.icon_g_egg, statusX, statusIconY, statusIconSize, statusIconSize);
            } else {
                ctx.font = `${statusIconSize}px Arial`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText("💎", statusX, statusIconY + statusIconSize / 2);
            }
            ctx.font = `${screenWidth * 0.022}px Arial`;
            ctx.textBaseline = 'top';
            ctx.fillText(`${wh.egg_golden || 0}/${requires.egg_golden || 0}`, statusX + statusIconSize + 2, orderY + screenWidth * 0.19);
        }
    });
}

/**
 * 绘制底部按钮
 */
function drawWarehouseButton(x, y, w, h) {
    const wh = state.warehouse || {};
    const hasStock = (wh.egg_normal || 0) + (wh.egg_golden || 0) > 0;
    
    // 检查是否可以交付订单
    let canDeliverAny = false;
    try {
        const { canDeliverOrder } = require('../orders.js');
        const orders = state.orders || [];
        canDeliverAny = orders.some(order => canDeliverOrder(order, wh));
    } catch (e) {
        // ignore
    }
    
    const buttonText = canDeliverAny ? '一键交付' : '一键出售';
    const buttonSubText = canDeliverAny ? '满足订单优先' : '全部出售';
    
    // 🟢 支持自定义按钮颜色
    const buttonConfig = {
        x: x,
        y: y,
        w: w,
        h: h,
        text: buttonText,
        variant: canDeliverAny ? 'primary' : 'secondary',
        state: hasStock ? 'normal' : 'disabled',
        size: 'large',
        fontSize: screenWidth * CONFIG.button.fontSize,
        radius: screenWidth * CONFIG.button.radius,
    };
    
    // 🟢 如果配置了自定义颜色，覆盖默认颜色
    if (CONFIG.button.bgColorTop && CONFIG.button.bgColorBottom) {
        buttonConfig.bgColorTop = CONFIG.button.bgColorTop;
        buttonConfig.bgColorBottom = CONFIG.button.bgColorBottom;
    }
    if (CONFIG.button.textColor) {
        buttonConfig.textColor = CONFIG.button.textColor;
    }
    
    drawButton(buttonConfig);
    
    // 绘制图标和副文本
    if (canDeliverAny) {
        const iconSize = screenWidth * CONFIG.button.iconSize;
        const iconX = x + screenWidth * CONFIG.button.iconOffsetX;
        ctx.font = `${iconSize}px Arial`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✅', iconX, y + h / 2);
    }
    
    // 副文本
    if (buttonSubText) {
        ctx.font = `${screenWidth * CONFIG.button.fontSize * 0.75}px Arial`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(buttonSubText, x + w / 2, y + h + 4);
    }
}

/**
 * 处理仓库弹窗点击
 */
function handleWarehouseClick(x, y) {
    const modal = state.modal;
    if (!modal || modal.type !== 'warehouse') return false;
    
    const modalInfo = state._warehouseModalInfo;
    if (!modalInfo) return true; // 还没有渲染，吞掉点击
    
    // 🟢 修复：检查是否点击关闭按钮
    if (modalInfo.closeButtonRect) {
        const { x: closeX, y: closeY, w: closeW, h: closeH } = modalInfo.closeButtonRect;
        if (x >= closeX && x <= closeX + closeW && y >= closeY && y <= closeY + closeH) {
            const modalManager = require('./modal_manager.js');
            modalManager.close();
            AUDIO.play('btn');
            return true;
        }
    }
    
    // 检查是否点击遮罩（弹窗外部）
    if (modalInfo.rect) {
        const { x: modalX, y: modalY, w: modalW, h: modalH } = modalInfo.rect;
        if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
            const modalManager = require('./modal_manager.js');
            modalManager.close();
            AUDIO.play('btn');
            return true;
        }
    }
    
    // 检查是否点击Tab（从 state 中获取 tabRects）
    const tabRects = state._warehouseTabRects || [];
    if (tabRects.length > 0) {
        for (const tabRect of tabRects) {
            const rect = tabRect.rect || tabRect;
            if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
                const currentTab = modal.payload?.tab || state.warehouseTab || 'inventory';
                const newTab = tabRect.tab?.value || tabRect.value || (tabRects.indexOf(tabRect) === 0 ? 'inventory' : 'orders');
                if (newTab !== currentTab) {
                    if (modal.payload) {
                        modal.payload.tab = newTab;
                    } else {
                        modal.payload = { tab: newTab };
                    }
                    state.warehouseTab = newTab;
                    AUDIO.play('btn');
                }
                return true;
            }
        }
    }
    
    // 检查是否点击底部按钮
    if (state._warehouseButtonRect) {
        const btn = state._warehouseButtonRect;
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
            // TODO: 实现按钮点击逻辑
            AUDIO.play('btn');
            return true;
        }
    }
    
    return true; // 点击在弹窗内，阻断冒泡
}

module.exports = {
    drawWarehouseModal,
    handleWarehouseClick,
};


