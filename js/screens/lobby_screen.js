/**
 * 🏠 大厅（主菜单）屏幕
 * 游戏入口：继续挑战/关卡选择 + 系统入口
 * 使用 750×1334 逻辑尺寸，按 s = screenW/750 缩放
 */
const { screenWidth, screenHeight, topOffset, ctx } = require('../env.js');
const { state } = require('../model.js');
const { CONF } = require('../config.js');
const { IMG } = require('../resources.js');
const { drawText, drawSafe } = require('../utils.js');
const { drawPanel, drawButton, drawIconButton } = require('../ui_primitives.js');
const { UI_COLORS, UI_FONTS } = require('../ui_theme.js');
const modalManager = require('../ui/modal_manager.js'); // 🟢 [指令8.4] 使用新的 ModalManager
const { getLevelsFresh } = require('../levels_config.js');
const { gotoScreen } = require('../screen_router.js');
const { enterLevel } = require('../logic.js');
const { AUDIO } = require('../resources.js');
const { drawLevelSelectModal } = require('../ui/level_select_modal.js'); // 🟢 [指令8.3] 使用新的关卡选择弹窗
const { drawSupplyModal } = require('../ui/supply_modal.js'); // 🟢 [需求6] 补给系统

// 逻辑尺寸（设计稿尺寸）
const LOGIC_WIDTH = 750;
const LOGIC_HEIGHT = 1626; // 🟢 [需求1] 调整到 750*1626

// 缩放比例
const scale = screenWidth / LOGIC_WIDTH;

/**
 * 将逻辑坐标转换为屏幕坐标
 */
function toScreen(logicValue) {
    return logicValue * scale;
}

/**
 * 绘制大厅屏幕
 */
function drawLobbyScreen() {
    // 🟢 [修复黑屏] 确保画布被清除
    ctx.clearRect(0, 0, screenWidth, screenHeight);
    
    // 背景
    if (IMG.bg_lobby && IMG.bg_lobby.complete) {
        ctx.drawImage(IMG.bg_lobby, 0, 0, screenWidth, screenHeight);
    } else {
        ctx.fillStyle = '#87CEEB';
        ctx.fillRect(0, 0, screenWidth, screenHeight);
    }
    
    // 顶部：Logo + 玩家钱包
    drawTopSection();
    
    // 主按钮：继续挑战
    drawContinueButton();
    
    // 次按钮：关卡选择
    drawLevelSelectButton();
    
    // 下方：2×2 卡片入口
    drawEntryCards();
    
    // 绘制打开的弹窗
    drawModals();
}

/**
 * 绘制顶部区域（Logo + 玩家钱包）
 */
function drawTopSection() {
    // Logo 区域（逻辑坐标：375, 50）- 🟢 上移更多
    // 🟢 [指令8.3] Logo宽度放大到屏幕宽度的100%
    const logoLogicY = 50; // 改为50
    const logoLogicH = 200;
    
    if (IMG.logo_duck && IMG.logo_duck.complete) {
        // 🟢 [需求2] Logo 等比拉伸，不变形
        const logoAspectRatio = IMG.logo_duck.width / IMG.logo_duck.height;
        const logoW = screenWidth; // 100% 屏幕宽度
        const logoH = logoW / logoAspectRatio; // 按原始宽高比计算高度
        const logoX = 0;
        const logoY = topOffset + toScreen(logoLogicY);
        drawSafe(IMG.logo_duck, logoX, logoY, logoW, logoH);
    }
    
    // 玩家钱包（逻辑坐标：375, 360）
    const walletLogicY = 360;
    const walletY = topOffset + toScreen(walletLogicY);
    
    // 金币
    const coinText = `¥${Math.floor(state.money || 0)}`;
    const coinIconSize = toScreen(32);
    const coinX = screenWidth / 2 - toScreen(100);
    
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    if (IMG.icon_coin && IMG.icon_coin.complete) {
        drawSafe(IMG.icon_coin, coinX - coinIconSize / 2, walletY - coinIconSize / 2, coinIconSize, coinIconSize);
    }
    
    ctx.font = `${toScreen(28)}px Arial`;
    ctx.fillStyle = UI_COLORS.uiText;
    ctx.fillText(coinText, coinX + toScreen(40), walletY);
    
    // 钻石（如果有）
    const diamondText = `💎${state.warehouse?.swan_egg || 0}`;
    const diamondX = screenWidth / 2 + toScreen(100);
    ctx.fillText(diamondText, diamondX, walletY);
    
    ctx.restore();
}

/**
 * 绘制主按钮：继续挑战
 */
function drawContinueButton() {
    // 🟢 按钮高度160px（增加60%），宽度自适应
    const btnLogicY = 480;
    const btnLogicH = 160; // 高度160px（逻辑坐标，原100px增加60%）
    
    // 确定按钮文本
    let btnText = '开始挑战';
    const hasProgress = (state.levelIndex !== undefined && state.levelIndex >= 0) || 
                       (state.money > CONF.INIT_MONEY);
    if (hasProgress) {
        const LEVELS_FRESH = getLevelsFresh();
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            const currentLevel = state.levelIndex !== undefined ? state.levelIndex : 0;
            const levelConfig = LEVELS_FRESH[currentLevel];
            if (levelConfig) {
                btnText = `继续挑战 - ${levelConfig.name || `关卡 ${levelConfig.id}`}`;
            } else {
                btnText = '继续挑战';
            }
        } else {
            btnText = '继续挑战';
        }
    }
    
    // 🟢 宽度自适应：根据文字长度计算
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics = ctx.measureText(btnText);
    const textWidth = textMetrics.width;
    ctx.restore();
    
    const btnPadding = toScreen(40); // 左右内边距
    const btnW = textWidth + btnPadding * 2;
    const btnH = toScreen(btnLogicH);
    const btnX = (screenWidth - btnW) / 2;
    const btnY = topOffset + toScreen(btnLogicY);
    
    drawButton(btnX, btnY, btnW, btnH, 'normal', 'primary', {
        text: btnText,
        scale: scale
    });
}

/**
 * 绘制次按钮：关卡选择
 */
function drawLevelSelectButton() {
    // 🟢 按钮高度160px（增加60%），宽度自适应
    const btnLogicY = 620;
    const btnLogicH = 160; // 高度160px（逻辑坐标，原100px增加60%）
    const btnText = '关卡选择';
    
    // 🟢 宽度自适应：根据文字长度计算
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics = ctx.measureText(btnText);
    const textWidth = textMetrics.width;
    ctx.restore();
    
    const btnPadding = toScreen(40); // 左右内边距
    const btnW = textWidth + btnPadding * 2;
    const btnH = toScreen(btnLogicH);
    const btnX = (screenWidth - btnW) / 2;
    const btnY = topOffset + toScreen(btnLogicY);
    
    drawButton(btnX, btnY, btnW, btnH, 'normal', 'secondary', {
        text: btnText,
        scale: scale
    });
}

/**
 * 绘制入口卡片（2×2）
 * 卡片顺序：鸭棚/图鉴、生鲜仓库、补给(商店+背包+装备)、设置
 */
function drawEntryCards() {
    // 逻辑坐标：起始 Y = 750，卡片尺寸：340×140，间距：20
    const cardStartLogicY = 750;
    const cardLogicW = 340;
    const cardLogicH = 140;
    const cardLogicGap = 20;
    const cardMargin = (LOGIC_WIDTH - cardLogicW * 2 - cardLogicGap) / 2; // 左右边距
    
    const cards = [
        { type: 'barn', title: '鸭棚', icon: IMG.icon_barn, subTitle: '图鉴' },
        { type: 'warehouse', title: '生鲜仓库', icon: IMG.icon_shop }, // 🟢 [指令8.3] 使用 icon_shop
        { type: 'supply', title: '补给', icon: IMG.icon_shop, subTitle: '商店·背包·装备' }, // 🟢 [指令8.3] 使用 icon_shop
        { type: 'settings', title: '设置', icon: IMG.icon_settings }
    ];
    
    cards.forEach((card, idx) => {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        
        const cardLogicX = cardMargin + col * (cardLogicW + cardLogicGap);
        const cardLogicY = cardStartLogicY + row * (cardLogicH + cardLogicGap);
        
        const cardX = toScreen(cardLogicX);
        const cardY = topOffset + toScreen(cardLogicY);
        const cardW = toScreen(cardLogicW);
        const cardH = toScreen(cardLogicH);
        
        // 卡片背景
        ctx.save();
        ctx.fillStyle = UI_COLORS.uiPanel;
        ctx.beginPath();
        ctx.roundRect(cardX, cardY, cardW, cardH, toScreen(22));
        ctx.fill();
        
        // 边框
        ctx.strokeStyle = UI_COLORS.uiStroke;
        ctx.lineWidth = 2 * scale;
        ctx.stroke();
        
        // 标题
        const titleY = cardY + toScreen(30);
        drawText(card.title, cardX + cardW / 2, titleY, toScreen(UI_FONTS.fontBody), UI_COLORS.uiText, {
            stroke: true,
            strokeColor: UI_COLORS.uiTextDark,
            strokeWidth: 3 * scale
        });
        
        // 副标题（如果有）
        if (card.subTitle) {
            const subTitleY = cardY + toScreen(55);
            drawText(card.subTitle, cardX + cardW / 2, subTitleY, toScreen(UI_FONTS.fontSmall), UI_COLORS.uiTextMuted, {
                stroke: false
            });
        }
        
        // 图标 - 🟢 改成64*64px
        if (card.icon && card.icon.complete) {
            const iconSize = toScreen(64); // 改为64
            const iconY = cardY + toScreen(85);
            drawSafe(card.icon, cardX + cardW / 2 - iconSize / 2, iconY, iconSize, iconSize);
        }
        
        ctx.restore();
    });
}

/**
 * 绘制弹窗
 */
function drawModals() {
    const modal = state.modal;
    if (!modal || !modal.type) return;
    
    // 🟢 [指令8.3] 使用新的关卡选择弹窗
    // 🟢 [需求6] 使用新的补给系统弹窗
    switch (modal.type) {
        case 'levelSelect':
            drawLevelSelectModal();
            break;
        case 'supply':
            drawSupplyModal();
            break;
        case 'barn':
        case 'warehouse':
        case 'settings':
            // 这些弹窗由其他模块绘制
            break;
    }
}

// 🟢 [指令8.3] 旧的关卡选择弹窗已移除，使用新的 level_select_modal.js

/**
 * 处理大厅点击事件
 * @param {number} x - 点击X坐标（屏幕坐标）
 * @param {number} y - 点击Y坐标（屏幕坐标）
 * @returns {boolean} 是否处理了点击
 */
function handleLobbyClick(x, y) {
    // 主按钮：继续挑战 - 🟢 高度160px（增加60%），宽度自适应
    const btnLogicY = 480;
    const btnLogicH = 160; // 原100px增加60%
    
    // 计算文字宽度
    let btnText = '开始挑战';
    const hasProgress = (state.levelIndex !== undefined && state.levelIndex >= 0) || 
                       (state.money > CONF.INIT_MONEY);
    if (hasProgress) {
        const LEVELS_FRESH = getLevelsFresh();
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            const currentLevel = state.levelIndex !== undefined ? state.levelIndex : 0;
            const levelConfig = LEVELS_FRESH[currentLevel];
            if (levelConfig) {
                btnText = `继续挑战 - ${levelConfig.name || `关卡 ${levelConfig.id}`}`;
            } else {
                btnText = '继续挑战';
            }
        } else {
            btnText = '继续挑战';
        }
    }
    
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics = ctx.measureText(btnText);
    const textWidth = textMetrics.width;
    ctx.restore();
    
    const btnPadding = toScreen(40);
    const btnW = textWidth + btnPadding * 2;
    const btnH = toScreen(btnLogicH);
    const btnX = (screenWidth - btnW) / 2;
    const btnY = topOffset + toScreen(btnLogicY);
    
    if (x >= btnX && x <= btnX + btnW && y >= btnY && y <= btnY + btnH) {
        // 继续挑战：进入当前关卡或最高解锁关卡
        AUDIO.play('btn');
        const LEVELS_FRESH = getLevelsFresh();
        if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) {
            return true;
        }
        
        // 确定要进入的关卡索引
        let targetLevelIndex = state.levelIndex;
        if (targetLevelIndex === undefined || targetLevelIndex < 0) {
            targetLevelIndex = 0;
        }
        
        // 确保不超过最高解锁关卡
        const highestUnlocked = state.levelIndex !== undefined ? state.levelIndex : 0;
        targetLevelIndex = Math.min(targetLevelIndex, highestUnlocked);
        
        // 进入关卡
        enterLevel(targetLevelIndex, true);
        gotoScreen('game');
        return true;
    }
    
    // 次按钮：关卡选择 - 🟢 高度160px（增加60%），宽度自适应
    const btn2LogicY = 620;
    const btn2LogicH = 100;
    const btn2Text = '关卡选择';
    
    ctx.save();
    ctx.font = `${toScreen(28)}px Arial`;
    const textMetrics2 = ctx.measureText(btn2Text);
    const textWidth2 = textMetrics2.width;
    ctx.restore();
    
    const btn2Padding = toScreen(40);
    const btn2W = textWidth2 + btn2Padding * 2;
    const btn2H = toScreen(btn2LogicH);
    const btn2X = (screenWidth - btn2W) / 2;
    const btn2Y = topOffset + toScreen(btn2LogicY);
    
    if (x >= btn2X && x <= btn2X + btn2W && y >= btn2Y && y <= btn2Y + btn2H) {
        // 打开关卡选择弹窗
        AUDIO.play('btn');
        modalManager.push('levelSelect');
        return true;
    }
    
    // 入口卡片
    const cardStartLogicY = 750;
    const cardLogicW = 340;
    const cardLogicH = 140;
    const cardLogicGap = 20;
    const cardMargin = (LOGIC_WIDTH - cardLogicW * 2 - cardLogicGap) / 2;
    
    const cards = [
        { type: 'barn' },
        { type: 'warehouse' },
        { type: 'supply' },
        { type: 'settings' }
    ];
    
    for (let idx = 0; idx < cards.length; idx++) {
        const row = Math.floor(idx / 2);
        const col = idx % 2;
        
        const cardLogicX = cardMargin + col * (cardLogicW + cardLogicGap);
        const cardLogicY = cardStartLogicY + row * (cardLogicH + cardLogicGap);
        
        const cardX = toScreen(cardLogicX);
        const cardY = topOffset + toScreen(cardLogicY);
        const cardW = toScreen(cardLogicW);
        const cardH = toScreen(cardLogicH);
        
        if (x >= cardX && x <= cardX + cardW && y >= cardY && y <= cardY + cardH) {
            AUDIO.play('btn');
            modalManager.push(cards[idx].type);
            return true;
        }
    }
    
    // 🟢 [指令8.3] 关卡选择弹窗点击处理
    const modal = state.modal;
    if (modal && modal.type === 'levelSelect') {
        const { handleLevelSelectClick } = require('../ui/level_select_modal.js');
        if (handleLevelSelectClick(x, y)) {
            return true;
        }
    }
    
    return false;
}

module.exports = {
    drawLobbyScreen,
    handleLobbyClick
};
