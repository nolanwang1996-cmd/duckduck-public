/**
 * 🎮 关卡选择弹窗
 * 指令 8.3：锁定态/解锁态/奖励预览，网格展示，每屏12个，支持翻页
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { state } = require('../model.js');
const { IMG } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawButton } = require('../ui_primitives.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');
const { drawModalPanel } = require('./modal_panel.js');
const { getLevelsFresh } = require('../levels_config.js');
const { enterLevel, saveGame } = require('../logic.js');
const { gotoScreen } = require('../screen_router.js');
const { AUDIO } = require('../resources.js');

// 每屏显示12个关卡（3列×4行）
const LEVELS_PER_PAGE = 12;
const COLUMNS = 3;
const ROWS = 4;

/**
 * 获取关卡的环境图标列表
 */
function getLevelEnvIcons(levelConfig) {
    const icons = [];
    const climate = levelConfig.climate || {};
    
    // 夜晚
    if (climate.nightCycle) {
        icons.push({ icon: IMG.icon_night, label: '夜晚' });
    }
    
    // 寒冷
    if (climate.cold) {
        icons.push({ icon: IMG.icon_cold, label: '寒冷' });
    }
    
    // 污染（从 featureFlags 或 climate 读取）
    if (levelConfig.featureFlags?.polluted || climate.polluted) {
        icons.push({ icon: IMG.icon_polluted, label: '污染' });
    }
    
    // 大雾（从 events 或 climate 读取）
    if (levelConfig.events?.pool?.includes('fog') || climate.fog) {
        icons.push({ icon: IMG.icon_fog, label: '大雾' });
    }
    
    // 炎热（从 events 读取）
    if (levelConfig.events?.pool?.includes('heatWave') || climate.heat) {
        icons.push({ icon: IMG.icon_heat, label: '炎热' });
    }
    
    return icons;
}

/**
 * 绘制关卡选择弹窗
 */
function drawLevelSelectModal() {
    const modal = state.modal;
    if (!modal || modal.type !== 'levelSelect') return;
    
    const modalW = screenWidth * 0.9;
    const modalH = screenHeight * 0.75;
    const modalX = (screenWidth - modalW) / 2;
    const modalY = (screenHeight - modalH) / 2;
    
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) return;
    
    // 当前页码（从 payload 读取，默认为0）
    const currentPage = modal.payload?.page || 0;
    const totalPages = Math.ceil(LEVELS_FRESH.length / LEVELS_PER_PAGE);
    
    // 绘制通用面板 - 🟢 不在这里绘制翻页按钮，后面自己绘制
    const { content, buttons } = drawModalPanel(
        { x: modalX, y: modalY, w: modalW, h: modalH },
        null,
        {
            showClose: true,
            showMask: true,
            modalId: 'levelSelect',
            buttons: [] // 🟢 不在这里绘制，后面自己绘制
        }
    );
    
    // 计算当前页的关卡范围
    const startIdx = currentPage * LEVELS_PER_PAGE;
    const endIdx = Math.min(startIdx + LEVELS_PER_PAGE, LEVELS_FRESH.length);
    const levelsOnPage = LEVELS_FRESH.slice(startIdx, endIdx);
    
    // 关卡卡片尺寸
    const cardGap = 12;
    const cardW = (content.w - cardGap * (COLUMNS - 1)) / COLUMNS;
    const cardH = (content.h - 60 - cardGap * (ROWS - 1)) / ROWS; // 60 为页码区域高度
    
    // 绘制关卡卡片
    levelsOnPage.forEach((level, idx) => {
        const globalIdx = startIdx + idx;
        const row = Math.floor(idx / COLUMNS);
        const col = idx % COLUMNS;
        
        const cardX = content.x + col * (cardW + cardGap);
        const cardY = content.y + row * (cardH + cardGap);
        
        drawLevelCard(cardX, cardY, cardW, cardH, level, globalIdx);
    });
    
    // 绘制页码和翻页按钮 - 🟢 如果没有上一页，就不显示
    if (totalPages > 1) {
        const pageText = `${currentPage + 1} / ${totalPages}`;
        const pageY = content.y + content.h + 20;
        drawText(pageText, modalX + modalW / 2, pageY, 
                 UI_FONTS.fontSmall, UI_COLORS.uiTextMuted);
        
        // 🟢 翻页按钮：如果没有上一页，就不显示
        const buttonY = modalY + modalH - 70;
        const buttonW = (modalW - 40 - 15) / 2;
        const buttonH = 50;
        
        // 上一页按钮（只在有上一页时显示）
        if (currentPage > 0) {
            const prevBtnX = modalX + 20;
            drawButton(prevBtnX, buttonY, buttonW, buttonH, 'normal', 'secondary', {
                text: '上一页',
                scale: 1.0
            });
        }
        
        // 下一页按钮
        if (currentPage < totalPages - 1) {
            // 🟢 如果没有上一页，下一页按钮居中显示
            const nextBtnX = currentPage > 0 ? (modalX + 20 + buttonW + 15) : (modalX + (modalW - buttonW) / 2);
            drawButton(nextBtnX, buttonY, buttonW, buttonH, 'normal', 'secondary', {
                text: '下一页',
                scale: 1.0
            });
        }
    }
}

/**
 * 绘制单个关卡卡片
 */
function drawLevelCard(x, y, w, h, levelConfig, levelIndex) {
    // 检查是否解锁
    const highestUnlocked = state.levelIndex !== undefined ? state.levelIndex : 0;
    const isUnlocked = levelIndex <= highestUnlocked || levelIndex === 0;
    const isCurrent = levelIndex === state.levelIndex;
    
    ctx.save();
    
    // 卡片背景
    if (isUnlocked) {
        // 解锁态：高亮
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        if (isCurrent) {
            grad.addColorStop(0, '#4CAF50');
            grad.addColorStop(1, '#2E7D32');
        } else {
            grad.addColorStop(0, UI_COLORS.uiPanel);
            grad.addColorStop(1, UI_COLORS.uiPanelDark);
        }
        ctx.fillStyle = grad;
    } else {
        // 锁定态：灰色
        ctx.fillStyle = 'rgba(100, 100, 100, 0.3)';
    }
    
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    
    // 边框
    if (isCurrent) {
        ctx.strokeStyle = UI_COLORS.uiAccent;
        ctx.lineWidth = 3;
        ctx.stroke();
    } else {
        ctx.strokeStyle = UI_COLORS.uiStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    
    // 🟢 重新布局：关卡编号、目标金额（带icon）、环境图标、按钮
    // 关卡编号
    const levelIdY = y + 15;
    ctx.save();
    ctx.font = 'bold 14px Arial'; // 14px bold
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isUnlocked ? UI_COLORS.uiText : 'rgba(255,255,255,0.5)';
    ctx.strokeStyle = UI_COLORS.uiTextDark;
    ctx.lineWidth = 2;
    ctx.strokeText(`关卡 ${levelConfig.id}`, x + w / 2, levelIdY);
    ctx.fillText(`关卡 ${levelConfig.id}`, x + w / 2, levelIdY);
    ctx.restore();
    
    // 目标金额（使用icon_target代替"目标"文字，金额取整）
    const targetY = y + 35;
    const targetValue = Math.floor(levelConfig.moneyTarget || 50);
    const targetText = `¥${targetValue}`;
    
    ctx.save();
    ctx.font = '10px Arial'; // 10px
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isUnlocked ? UI_COLORS.uiTextMuted : 'rgba(255,255,255,0.3)';
    
    // 计算文字宽度
    const textWidth = ctx.measureText(targetText).width;
    const iconSize = 14;
    const gap = 8; // 🟢 增加间距从4改为8
    const totalWidth = iconSize + gap + textWidth;
    
    // 绘制icon_target
    const iconX = x + w / 2 - totalWidth / 2;
    const iconY = targetY;
    if (IMG.icon_target && IMG.icon_target.complete) {
        drawSafe(IMG.icon_target, iconX, iconY - iconSize / 2, iconSize, iconSize);
    }
    
    // 绘制金额文字
    ctx.fillText(targetText, iconX + iconSize + gap, targetY);
    ctx.restore();
    
    // 环境图标（调整位置）
    const envIcons = getLevelEnvIcons(levelConfig);
    if (envIcons.length > 0 && isUnlocked) {
        const iconSize = 18;
        const iconStartX = x + w / 2 - (envIcons.length * (iconSize + 4)) / 2;
        const iconY = y + 55;
        
        envIcons.forEach((env, idx) => {
            const iconX = iconStartX + idx * (iconSize + 4);
            if (env.icon && env.icon.complete) {
                drawSafe(env.icon, iconX, iconY, iconSize, iconSize);
            }
        });
    }
    
    // 锁定态：显示解锁条件
    if (!isUnlocked) {
        const unlockText = `通关第${levelIndex}关解锁`;
        ctx.save();
        ctx.font = '8px Arial'; // 8px
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillText(unlockText, x + w / 2, y + h - 25);
        ctx.font = '18px Arial'; // 锁图标
        ctx.fillText('🔒', x + w / 2, y + h - 45);
        ctx.restore();
    } else {
        // 可玩态：显示"进入"按钮（字号12px）
        const btnY = y + h - 32;
        const btnH = 26;
        const btnW = w - 20;
        const btnX = x + 10;
        
        // 🟢 使用自定义绘制，字号12px
        ctx.save();
        ctx.fillStyle = isCurrent ? '#4CAF50' : UI_COLORS.uiPanel;
        ctx.beginPath();
        ctx.roundRect(btnX, btnY, btnW, btnH, 6);
        ctx.fill();
        ctx.strokeStyle = isCurrent ? '#2E7D32' : UI_COLORS.uiStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.font = '12px Arial'; // 12px
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFF';
        ctx.fillText(isCurrent ? '继续' : '进入', btnX + btnW / 2, btnY + btnH / 2);
        ctx.restore();
    }
    
    // 奖励预览（解锁奖励）
    if (isUnlocked && levelConfig.unlockReward && levelConfig.unlockReward.length > 0) {
        const rewardY = y + 75;
        const rewardText = `奖励: ${levelConfig.unlockReward.join(', ')}`;
        ctx.save();
        ctx.font = '8px Arial'; // 8px
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD700';
        ctx.fillText(rewardText, x + w / 2, rewardY);
        ctx.restore();
    }
    
    ctx.restore();
}

/**
 * 处理关卡选择弹窗点击
 */
function handleLevelSelectClick(x, y) {
    const modal = state.modal;
    if (!modal || modal.type !== 'levelSelect') return false;
    
    const modalW = screenWidth * 0.9;
    const modalH = screenHeight * 0.75;
    const modalX = (screenWidth - modalW) / 2;
    const modalY = (screenHeight - modalH) / 2;
    
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) return false;
    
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
    
    // 点击遮罩关闭
    if (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH) {
        AUDIO.play('btn');
        const modalManager = require('./modal_manager.js');
        modalManager.close();
        return true;
    }
    
    // 翻页按钮 - 🟢 如果没有上一页，就不显示
    const currentPage = modal.payload?.page || 0;
    const totalPages = Math.ceil(LEVELS_FRESH.length / LEVELS_PER_PAGE);
    const contentY = modalY + 60;
    const contentH = modalH - 60 - (totalPages > 1 ? 80 : 0);
    
    if (totalPages > 1) {
        const buttonY = modalY + modalH - 70;
        const buttonW = (modalW - 40 - 15) / 2;
        
        // 上一页 - 🟢 只在有上一页时显示
        if (currentPage > 0) {
            const prevBtnX = modalX + 20;
            if (x >= prevBtnX && x <= prevBtnX + buttonW && y >= buttonY && y <= buttonY + 50) {
                AUDIO.play('btn');
                modal.payload.page = currentPage - 1;
                return true;
            }
        }
        
        // 下一页
        if (currentPage < totalPages - 1) {
            // 🟢 如果没有上一页，下一页按钮居中显示
            const nextBtnX = currentPage > 0 ? (modalX + 20 + buttonW + 15) : (modalX + (modalW - buttonW) / 2);
            if (x >= nextBtnX && x <= nextBtnX + buttonW && y >= buttonY && y <= buttonY + 50) {
                AUDIO.play('btn');
                modal.payload.page = currentPage + 1;
                return true;
            }
        }
    }
    
    // 关卡卡片点击
    const startIdx = currentPage * LEVELS_PER_PAGE;
    const endIdx = Math.min(startIdx + LEVELS_PER_PAGE, LEVELS_FRESH.length);
    const levelsOnPage = LEVELS_FRESH.slice(startIdx, endIdx);
    
    const contentX = modalX + 20;
    const cardGap = 12;
    const cardW = ((modalW - 40) - cardGap * (COLUMNS - 1)) / COLUMNS;
    const cardH = (contentH - cardGap * (ROWS - 1)) / ROWS;
    
    for (let idx = 0; idx < levelsOnPage.length; idx++) {
        const globalIdx = startIdx + idx;
        const level = levelsOnPage[idx];
        const row = Math.floor(idx / COLUMNS);
        const col = idx % COLUMNS;
        
        const cardX = contentX + col * (cardW + cardGap);
        const cardY = contentY + row * (cardH + cardGap);
        
        // 检查是否点击了卡片
        if (x >= cardX && x <= cardX + cardW && y >= cardY && y <= cardY + cardH) {
            const highestUnlocked = state.levelIndex !== undefined ? state.levelIndex : 0;
            const isUnlocked = globalIdx <= highestUnlocked || globalIdx === 0;
            
            if (isUnlocked) {
                // 检查是否点击了"进入"按钮
                const btnY = cardY + cardH - 35;
                const btnH = 28;
                if (y >= btnY && y <= btnY + btnH) {
                    AUDIO.play('btn');
                    const modalManager = require('./modal_manager.js');
                    modalManager.close();
                    
                    // 进入关卡
                    enterLevel(globalIdx, true);
                    
                    // 🟢 [指令8.3] 写入 state.progress.currentLevel 持久化
                    if (!state.progress) state.progress = {};
                    state.progress.currentLevel = globalIdx;
                    saveGame();
                    
                    gotoScreen('game');
                    return true;
                }
            }
            break;
        }
    }
    
    return false;
}

module.exports = {
    drawLevelSelectModal,
    handleLevelSelectClick
};

