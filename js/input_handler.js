/**
 * 🎮 输入处理系统 (v1.0)
 * 分离触摸事件处理，优化点击检测性能
 */
const { screenWidth, screenHeight, topOffset } = require('./env.js');
const { CONF, isDuckUnlocked } = require('./config.js');
const { AUDIO } = require('./resources.js');
const { vibrate } = require('./utils.js');
const { state, spawnParticle, spawnFloatText, showMsg } = require('./model.js');
const { 
    loadSave, saveGame, resetGame, hardReset, uploadScore, fetchRank, checkLevelUp, 
    buyItem, checkCut, sellAllProducts, doLogin, syncToGlobalRank, updateEcosystem, 
    openFeedback, openGameClub, sellItem, initLevel, useItem, checkEmergency, 
    triggerMonsterDrop, showNightSkipAd,
    interactWithDog, dismissDog
} = require('./logic.js');
const { 
    getTopHudLayout, getRightIconLayout, getBottomControlsLayout, 
    getPopupLayout, getBagGridLayout, getShopLayout, getRankLayout, 
    getPausedLayout, getDogPopupLayout, getWarehouseLayout, 
    getStartLayout, getLevelUpLayout, getStoryLayout, getGuideLayout, 
    getGameOverLayout 
} = require('./ui_layout.js');

function checkBtn(tx, ty, bx, by, bw, bh) { 
    return tx > bx && tx < bx + bw && ty > by && ty < by + bh; 
}

/**
 * 🟢 [批次5-2] 可点击实体候选列表
 * 每帧更新少量候选（狗/漂流物/黄鼠狼/生病鸭/恐慌鸭等）
 */
let clickableCandidates = [];

function updateClickableCandidates() {
    if (state.scene !== 'playing') {
        clickableCandidates = [];
        return;
    }
    
    clickableCandidates = [];
    
    // 狗狗（如果有）
    // 🟢 [前置清理] 注意：这里检查的是 dog，不是 duck
    if (state.dog && !state.dog.isDead) {
        clickableCandidates.push({
            type: 'dog',
            x: state.dog.x,
            y: state.dog.y,
            radius: 50,
            entity: state.dog
        });
    }
    
    // 遗弃的狗盆
    if (state.dogBowl && state.dogBowl.exists) {
        clickableCandidates.push({
            type: 'dogBowl',
            x: state.dogBowl.x,
            y: state.dogBowl.y,
            radius: 40,
            entity: state.dogBowl
        });
    }
    
    // 漂流物（垃圾/宝箱）- 只取前10个
    // 🟢 [前置清理] 注意：这里过滤的是 drifters，不是 ducks
    let drifterCandidates = state.drifters
        .filter(d => !d.isDead)
        .slice(0, 10)
        .map(d => ({
            type: 'drifter',
            x: d.x,
            y: d.y,
            radius: d.size/2 + 10,
            entity: d
        }));
    clickableCandidates.push(...drifterCandidates);
    
    // 黄鼠狼 - 只取前5个
    let weaselCandidates = state.weasels
        .filter(w => !w.isDead)
        .slice(0, 5)
        .map(w => ({
            type: 'weasel',
            x: w.x,
            y: w.y,
            radius: 80,
            entity: w
        }));
    clickableCandidates.push(...weaselCandidates);
    
    // 生病的鸭子 - 只取前5个
    // 🟢 [前置清理] 移除死亡过滤
    let sickDuckCandidates = state.ducks
        .filter(d => d.isSick)
        .slice(0, 5)
        .map(d => ({
            type: 'sickDuck',
            x: d.x,
            y: d.y,
            radius: 40,
            entity: d
        }));
    clickableCandidates.push(...sickDuckCandidates);
    
    // 恐慌的鸭子 - 只取前5个
    // 🟢 [前置清理] 移除死亡过滤
    let panickedDuckCandidates = state.ducks
        .filter(d => d.isPanicked)
        .slice(0, 5)
        .map(d => ({
            type: 'panickedDuck',
            x: d.x,
            y: d.y,
            radius: 70,
            entity: d
        }));
    clickableCandidates.push(...panickedDuckCandidates);
}

/**
 * 处理触摸开始事件
 */
function handleTouchStart(e) {
    let x = e.touches[0].clientX, y = e.touches[0].clientY;
    
    // 🟢 [修复] 在函数顶部统一声明 modalManager 和 modal，避免重复声明和作用域问题
    const modalManager = require('./ui/modal_manager.js');
    const modal = modalManager.isOpen() ? modalManager.top() : null;
    
    // 🟢 [状态预判] 当前是否处于鸭棚界面 - 用于后续互斥检查
    const isBarnActive = (modal && modal.type === 'barn') || 
                         (state.modal && state.modal.type === 'barn') || 
                         state.showBarn;
    
    // 🟢 [大厅重做] 处理大厅点击 - 只以 screen 为准，避免 scene=start 误路由
    if (state.screen === 'lobby') {
        const { handleLobbyClick } = require('./screens/lobby_screen.js');
        if (handleLobbyClick(x, y)) {
            return;
        }
    }
    
    // 🟢 [重写] barn 弹窗交互闭环：打开时只允许 barn 处理点击，禁止穿透
    if (isBarnActive) {
        const { handleBarnModalClick } = require('./ui/barn_modal.js');
        if (handleBarnModalClick(x, y)) return;
        // 理论上 handleBarnModalClick 永远会吞掉点击；保险起见：
        return;
    }

    if (state.scene === 'gameover') {
        const gameOver = getGameOverLayout();
        const restartBtn = gameOver.restartButton;
        if(checkBtn(x, y, restartBtn.x - 10, restartBtn.y - 10, restartBtn.w + 20, restartBtn.h + 20)) { 
            resetGame(); 
            state.scene = 'playing';
            AUDIO.play('btn'); 
        }
        return;
    }
    
    // 3. 通用弹窗 (Supply/LevelSelect/Pause/Warehouse)
    // 🟢 [修复] 只有当鸭棚未打开时才处理这些
    if (modal && !isBarnActive) {
        // 🟢 [修复] 处理暂停弹窗按钮点击
        if (modal.type === 'pause' || modal.type === 'settings') {
            const { getPausedLayout } = require('./ui_layout.js');
            const paused = getPausedLayout();
            const popup = paused.popup;
            
            // 音乐按钮
            if (checkBtn(x, y, paused.musicButton.x, paused.musicButton.y, paused.musicButton.w, paused.musicButton.h)) {
                state.settings.bgm = !state.settings.bgm;
                AUDIO.play('btn');
                AUDIO.checkBGM(state);
                saveGame();
                return;
            }
            
            // 音效按钮
            if (checkBtn(x, y, paused.audioButton.x, paused.audioButton.y, paused.audioButton.w, paused.audioButton.h)) {
                state.settings.audio = !state.settings.audio;
                AUDIO.play('btn');
                saveGame();
                return;
            }
            
            // 关闭按钮
            if (checkBtn(x, y, paused.closeButton.x, paused.closeButton.y, paused.closeButton.w, paused.closeButton.h)) {
                state.scene = 'playing';
                modalManager.pop();
                AUDIO.play('btn');
                return;
            }
            
            // 回到游戏按钮
            if (checkBtn(x, y, paused.resumeButton.x, paused.resumeButton.y, paused.resumeButton.w, paused.resumeButton.h)) {
                state.scene = 'playing';
                modalManager.pop();
                AUDIO.play('btn');
                return;
            }
            
            // 🟢 [修复] 保存并退出按钮
            if (checkBtn(x, y, paused.saveExitButton.x, paused.saveExitButton.y, paused.saveExitButton.w, paused.saveExitButton.h)) {
                try {
                    // 🟢 [修复] 先保存游戏，确保数据持久化
                    saveGame();
                    // 等待保存完成（异步保存需要时间）
                    setTimeout(() => {
                        try {
                            uploadScore();
                            state.scene = 'start';
                            const { gotoScreen } = require('./screen_router.js');
                            gotoScreen('lobby');
                            modalManager.clear();
                            AUDIO.play('btn');
                        } catch (e) {
                            console.error('[保存并退出] 切换屏幕失败:', e);
                            // 即使失败也尝试切换
                            state.scene = 'start';
                            const { gotoScreen } = require('./screen_router.js');
                            gotoScreen('lobby');
                        }
                    }, 100); // 给保存操作100ms时间
                } catch (e) {
                    console.error('[保存并退出] 保存失败:', e);
                    // 即使保存失败也尝试退出
                    state.scene = 'start';
                    const { gotoScreen } = require('./screen_router.js');
                    gotoScreen('lobby');
                    modalManager.clear();
                }
                AUDIO.play('btn');
                return;
            }
            
            // 重置进度按钮
            if (checkBtn(x, y, paused.resetButton.x, paused.resetButton.y, paused.resetButton.w, paused.resetButton.h)) {
                wx.showModal({
                    title: '重置进度',
                    content: '确定要清空所有金币和鸭子，重新开始吗？',
                    confirmColor: '#00BCD4',
                    success: (res) => {
                        if (res.confirm) {
                            resetGame();
                            AUDIO.play('btn');
                        }
                    }
                });
                return;
            }
            
            // 模式切换按钮
            if (checkBtn(x, y, paused.modeSwitchButton.x, paused.modeSwitchButton.y, paused.modeSwitchButton.w, paused.modeSwitchButton.h)) {
                const modes = ['campaign', 'endless', 'daily'];
                const currentIdx = modes.indexOf(state.gameMode || 'campaign');
                state.gameMode = modes[(currentIdx + 1) % modes.length];
                saveGame();
                AUDIO.play('btn');
                return;
            }
            
            // 分享码按钮
            if (checkBtn(x, y, paused.shareCodeButton.x, paused.shareCodeButton.y, paused.shareCodeButton.w, paused.shareCodeButton.h)) {
                // 分享码功能
                AUDIO.play('btn');
                return;
            }
            
            // 🟢 [批次17] 关卡码功能已隐藏 - 粘贴按钮点击已禁用
            // if (checkBtn(x, y, paused.pasteCodeButton.x, paused.pasteCodeButton.y, paused.pasteCodeButton.w, paused.pasteCodeButton.h)) {
            //     state.showPasteCode = true;
            //     AUDIO.play('btn');
            //     return;
            // }
            
            // 重置账号按钮
            if (checkBtn(x, y, paused.hardResetButton.x, paused.hardResetButton.y, paused.hardResetButton.w, paused.hardResetButton.h)) {
                wx.showModal({
                    title: '⚠️ 重置账号',
                    content: '确定要清空所有数据吗？此操作不可恢复！',
                    confirmColor: '#F44336',
                    success: (res) => {
                        if (res.confirm) {
                            hardReset();
                            AUDIO.play('btn');
                        }
                    }
                });
                return;
            }
            
            // 🟢 [批次18] 研究面板按钮
            const researchBtn = { x: paused.pasteCodeButton.x, y: paused.pasteCodeButton.y + 55, w: paused.pasteCodeButton.w, h: 42 };
            if (checkBtn(x, y, researchBtn.x, researchBtn.y, researchBtn.w, researchBtn.h)) {
                state.showResearch = true;
                AUDIO.play('btn');
                return;
            }
            
            // 点击弹窗外部不关闭（暂停弹窗不允许点击遮罩关闭）
            return;
        }
        
        if (modal.type === 'warehouse') {
            const { getWarehouseLayout } = require('./ui_layout.js');
            const warehouse = getWarehouseLayout();
            const popup = warehouse.popup;
            // 🟢 [指令9.2] Tab切换
            const currentTab = state.warehouseTab || 'inventory';
            const tabY = popup.py + 60;
            const tabH = 36;
            const tabW = (popup.w - 40) / 2;
            const tabX0 = popup.px + 20;
            const tabs = ['inventory', 'orders'];
            
            for (let idx = 0; idx < tabs.length; idx++) {
                const tabX = tabX0 + idx * (tabW + 10);
                if (checkBtn(x, y, tabX, tabY, tabW, tabH)) {
                    state.warehouseTab = tabs[idx];
                    AUDIO.play('btn');
                    return;
                }
            }
            
            // 🟢 [指令9.2] 订单Tab：交付按钮
            if (currentTab === 'orders') {
                const orders = state.orders || [];
                const { canDeliverOrder, deliverOrder } = require('./orders.js');
                const { earn } = require('./economy.js');
                const { spawnCoin, spawnSpark } = require('./particles.js');
                const { getCoinUIAnchor } = require('./ui_layout.js');
                const { getRightIconLayout } = require('./ui_layout.js');
                
                const orderH = 120;
                const gapY = 10;
                const startX = popup.px + 20;
                const orderW = popup.w - 40;
                const startY = tabY + tabH + 15;
                
                orders.forEach((order, idx) => {
                    const orderY = startY + idx * (orderH + gapY);
                    const canDeliver = canDeliverOrder(order, state.warehouse);
                    
                    if (canDeliver) {
                        const btnX = startX + orderW - 100;
                        const btnY = orderY + 20;
                        const btnW = 80;
                        const btnH = 35;
                        
                        if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                            const result = deliverOrder(order, state.warehouse);
                            if (result.success) {
                                const anchor = getCoinUIAnchor();
                                const right = getRightIconLayout();
                                const warehouseX = right.warehouse.x + right.warehouse.w / 2;
                                const warehouseY = right.warehouse.y + right.warehouse.h / 2;
                                
                                // 金币飞入动画
                                const coinCount = Math.min(5, Math.floor(result.reward / 10) + 1);
                                for (let i = 0; i < coinCount; i++) {
                                    setTimeout(() => {
                                        spawnCoin(warehouseX, warehouseY, anchor.x, anchor.y, Math.floor(result.reward / coinCount));
                                    }, i * 50);
                                }
                                
                                setTimeout(() => {
                                    spawnFloatText(`+¥${result.reward.toFixed(2)}`, screenWidth/2, screenHeight/2, 48, '#FFD700');
                                    spawnSpark(screenWidth/2, screenHeight/2, '#FFD700', 15);
                                }, 300);
                                
                                setTimeout(() => {
                                    earn(result.reward, 'deliver_order', { x: warehouseX, y: warehouseY }, true);
                                    AUDIO.play('coin');
                                    saveGame();
                                    checkLevelUp();
                                }, 800);
                                
                                // 移除已交付的订单
                                state.orders.splice(idx, 1);
                                showMsg(`✅ 订单交付成功！+¥${result.reward.toFixed(2)}`);
                                vibrate('heavy');
                                return;
                            }
                        }
                    }
                });
            }
            
            // 🟢 [指令9.2] 仓库Tab：一键交付/出售按钮
            if (currentTab === 'inventory') {
                const sellBtn = warehouse.sellButton;
                if (checkBtn(x, y, sellBtn.x, sellBtn.y, sellBtn.w, sellBtn.h)) {
                    // 优先尝试交付订单
                    const { canDeliverOrder, deliverOrder } = require('./orders.js');
                    const orders = state.orders || [];
                    let delivered = false;
                    
                    for (let i = 0; i < orders.length; i++) {
                        if (canDeliverOrder(orders[i], state.warehouse)) {
                            const result = deliverOrder(orders[i], state.warehouse);
                            if (result.success) {
                                const { earn } = require('./economy.js');
                                const { spawnCoin, spawnSpark } = require('./particles.js');
                                const { getCoinUIAnchor } = require('./ui_layout.js');
                                const { getRightIconLayout } = require('./ui_layout.js');
                                
                                const anchor = getCoinUIAnchor();
                                const right = getRightIconLayout();
                                const warehouseX = right.warehouse.x + right.warehouse.w / 2;
                                const warehouseY = right.warehouse.y + right.warehouse.h / 2;
                                
                                const coinCount = Math.min(5, Math.floor(result.reward / 10) + 1);
                                for (let j = 0; j < coinCount; j++) {
                                    setTimeout(() => {
                                        spawnCoin(warehouseX, warehouseY, anchor.x, anchor.y, Math.floor(result.reward / coinCount));
                                    }, j * 50);
                                }
                                
                                setTimeout(() => {
                                    spawnFloatText(`+¥${result.reward.toFixed(2)}`, screenWidth/2, screenHeight/2, 48, '#FFD700');
                                    spawnSpark(screenWidth/2, screenHeight/2, '#FFD700', 15);
                                }, 300);
                                
                                setTimeout(() => {
                                    earn(result.reward, 'deliver_order', { x: warehouseX, y: warehouseY }, true);
                                    AUDIO.play('coin');
                                    saveGame();
                                    checkLevelUp();
                                }, 800);
                                
                                state.orders.splice(i, 1);
                                showMsg(`✅ 订单交付成功！+¥${result.reward.toFixed(2)}`);
                                delivered = true;
                                break;
                            }
                        }
                    }
                    
                    // 如果没有可交付的订单，执行普通出售
                    if (!delivered) {
                        sellAllProducts();
                    }
                    AUDIO.play('coin');
                    return;
                }
            }
            
            // 🟢 [修复] 点击外部区域或关闭按钮关闭弹窗
            const closeRect = popup.closeRect;
            if (checkBtn(x, y, closeRect.x, closeRect.y, closeRect.w, closeRect.h) || 
                (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h)) {
                modalManager.pop();
                AUDIO.play('btn');
                return;
            }
            return;
        }
        
        if (modal.type === 'supply') {
            const { handleSupplyClick } = require('./ui/supply_modal.js');
            if (handleSupplyClick(x, y)) {
                return;
            }
            // 兜底：即便没有命中按钮，也阻断冒泡
            return;
        }
        
        // 通用遮罩关闭
        if (modal.type !== 'levelWin') {
            const { screenWidth, screenHeight } = require('./env.js');
            const modalW = screenWidth * 0.9;
            const modalH = screenHeight * 0.72;
            const modalX = (screenWidth - modalW) / 2;
            const modalY = (screenHeight - modalH) / 2;
            const closeX = modalX + modalW - 44;
            const closeY = modalY + 10;
            
            // 关闭按钮
            if (checkBtn(x, y, closeX, closeY, 34, 34)) {
                modalManager.pop();
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭（关键弹窗可禁用）
            const allowCloseOnMask = modal.type !== 'pause'; // 暂停弹窗不允许点击遮罩关闭
            if (allowCloseOnMask && (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH)) {
                modalManager.pop();
                AUDIO.play('btn');
                return;
            }
        }
    }
    
    // 4. LevelWin 弹窗 (最底层的潜在危险)
    // 🟢 [修复] 增加严格互斥锁
    if (!isBarnActive && (modalManager.isOpen('levelWin') || state.showLevelUp)) {
        const levelUp = getLevelUpLayout();
        const isStack = (state.isLevelClear || modalManager.isOpen('levelWin') || (state.modal && state.modal.type === 'levelWin'));
        const continueBtn = isStack ? levelUp.continueButtonStackTop : levelUp.continueButton;
        
        // 下一关按钮
        if (checkBtn(x, y, continueBtn.x, continueBtn.y, continueBtn.w, continueBtn.h)) {
            AUDIO.play('btn');
            const { enterLevel } = require('./logic.js');
            const modal = modalManager.top();
            const currentLevel = modal?.payload?.level ?? state.levelIndex ?? 0;
            
            if (state.isLevelClear || modal?.type === 'levelWin') {
                // ✅ [战术成就系统] 清理解锁标记
                state._justUnlockedTacticAchievement = null;
                // 下一关
                const nextIndex = currentLevel + 1;
                modalManager.pop();
                enterLevel(nextIndex, true);
            } else {
                // 普通升级弹窗
                state.showLevelUp = false;
                const { initLevel } = require('./logic.js');
                initLevel();
            }
            return;
        }
        
        // 🟢 [任务⑨] 重试按钮（在继续按钮下方）
        const retryBtn = {
            x: continueBtn.x,
            y: continueBtn.y + continueBtn.h + (levelUp.gap || 15),
            w: continueBtn.w,
            h: continueBtn.h
        };
        if ((state.isLevelClear || modal?.type === 'levelWin') && 
            checkBtn(x, y, retryBtn.x, retryBtn.y, retryBtn.w, retryBtn.h)) {
            AUDIO.play('btn');
            const { enterLevel } = require('./logic.js');
            const currentLevel = modal?.payload?.level ?? state.levelIndex ?? 0;
            modalManager.pop();
            // ✅ [战术成就系统] 清理解锁标记
            state._justUnlockedTacticAchievement = null;
            enterLevel(currentLevel, false); // 重试：不保留资产
            return;
        }
        
        // 🟢 [任务⑨] 返回大厅按钮（在重试按钮下方）
        const lobbyBtn = {
            x: continueBtn.x,
            y: retryBtn.y + retryBtn.h + (levelUp.gap || 15),
            w: continueBtn.w,
            h: continueBtn.h
        };
        if ((state.isLevelClear || modal?.type === 'levelWin') && 
            checkBtn(x, y, lobbyBtn.x, lobbyBtn.y, lobbyBtn.w, lobbyBtn.h)) {
            // ✅ [战术成就系统] 清理解锁标记
            state._justUnlockedTacticAchievement = null;
            AUDIO.play('btn');
            modalManager.pop();
            const { gotoScreen } = require('./screen_router.js');
            gotoScreen('lobby');
            return;
        }

        // 🟢 防卡死兜底：如果弹窗在但点不到按钮（不同机型/缩放），允许点遮罩关闭并提示
        // 注意：这不会影响“正常流程”，只用于避免“什么都点不了”的极端情况
        try {
            const { screenWidth, screenHeight } = require('./env.js');
            const modalW = screenWidth * 0.9;
            const modalH = screenHeight * 0.72;
            const modalX = (screenWidth - modalW) / 2;
            const modalY = (screenHeight - modalH) / 2;
            const isOnMask = (x < modalX || x > modalX + modalW || y < modalY || y > modalY + modalH);
            if (isOnMask) {
                showMsg("⚠️ 请点击【下一关】按钮继续");
                // 不关闭，只提示（避免误关）
            }
        } catch (e) {}

        return;
    }
    
    if (state.showStory) {
        const story = getStoryLayout();
        const confirmBtn = story.confirmButton;
        if (checkBtn(x, y, confirmBtn.x, confirmBtn.y, confirmBtn.w, confirmBtn.h)) { 
            state.showStory = false; 
            AUDIO.play('btn'); 
            return; 
        }
        const closeBtn = story.closeButton;
        if (checkBtn(x, y, closeBtn.x - 12, closeBtn.y - 12, closeBtn.w + 24, closeBtn.h + 24)) { 
            state.showStory = false; 
            AUDIO.play('btn'); 
            return; 
        }
        const popup = story.popup;
        if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) { 
            state.showStory = false; 
            AUDIO.play('btn'); 
            return; 
        }
        return;
    }

    if (state.scene === 'playing' && state.level === 4 && state.isNight) {
        const nightSkip = getRightIconLayout().nightSkip;
        if (checkBtn(x, y, nightSkip.x, nightSkip.y, nightSkip.w, nightSkip.h)) {
            showNightSkipAd();
            return;
        }
    }

    if (state.scene === 'playing' || state.scene === 'start') {
        // 🟢 旧弹窗系统兼容：这里只处理 legacy 弹窗
        // 🛑 [修复] 确保鸭棚逻辑不会被这里干扰：如果鸭棚已打开，直接返回
        if ((modal && modal.type === 'barn') || (state.modal && state.modal.type === 'barn') || state.showBarn) {
            return;
        }
        // 注意：`duckTypeSelect`/`barn` 已有专用交互分支（且 barn 主要走 ModalManager），不要在这里提前 return 吞掉点击。
        let isPopupOpen = state.showRank || state.showGuide || state.showWarehouse || state.showLivestock || state.showSupply || state.showBag || state.showDogMenu;
        if (isPopupOpen) {
            let popupType = 'bag';
            if (state.showGuide) popupType = 'guide';
            else if (state.showRank) popupType = 'rank';
            else if (state.showWarehouse) popupType = 'warehouse';
            else if (state.showDogMenu) popupType = 'dog';
            else if (state.showSupply) popupType = 'shop';
            else if (state.showBag) popupType = 'bag';
            else if (state.showLivestock) popupType = 'livestock';
            
            const popup = getPopupLayout(popupType);
            let px = popup.px; let py = popup.py; let w = popup.w; let h = popup.h;
            
            // 🟢 [批次D] 补给面板交互（Tab / buy / use / equip）
            if (state.showSupply) {
                const { buyItem, useItem, toggleEquip } = require('./logic.js');
                const tapFx = (key) => {
                    state.btnScales = state.btnScales || {};
                    state.btnScales[key] = 0.98;
                    setTimeout(() => {
                        if (state.btnScales) state.btnScales[key] = 1;
                    }, 90);
                    AUDIO.play('btn');
                };
                const tabY = popup.py + 58;
                const tabH = 36;
                const tabW = (popup.w - 60) / 3;
                const tabX0 = popup.px + 20;
                if (checkBtn(x, y, tabX0, tabY, tabW, tabH)) { tapFx('tab_shop'); state.supplyTab = 'shop'; return; }
                if (checkBtn(x, y, tabX0 + tabW + 10, tabY, tabW, tabH)) { tapFx('tab_bag'); state.supplyTab = 'bag'; return; }
                if (checkBtn(x, y, tabX0 + (tabW + 10) * 2, tabY, tabW, tabH)) { tapFx('tab_gear'); state.supplyTab = 'gear'; return; }

                const tab = state.supplyTab || 'shop';
                if (tab === 'shop' && state._supplyShopVisible) {
                    for (let it of state._supplyShopVisible) {
                        if (it && it._buyRect && checkBtn(x, y, it._buyRect.x, it._buyRect.y, it._buyRect.w, it._buyRect.h)) {
                            buyItem(it.id);
                            AUDIO.play('coin');
                            return;
                        }
                    }
                }
                if (tab === 'bag' && state._supplyBagVisible) {
                    for (let it of state._supplyBagVisible) {
                        if (it && it._useRect && checkBtn(x, y, it._useRect.x, it._useRect.y, it._useRect.w, it._useRect.h)) {
                            useItem(it.id);
                            AUDIO.play('btn');
                            return;
                        }
                    }
                }
                if (tab === 'gear' && state._supplyGearVisible && state._supplyGearVisible.durables) {
                    for (let it of state._supplyGearVisible.durables) {
                        if (it && it._equipRect && checkBtn(x, y, it._equipRect.x, it._equipRect.y, it._equipRect.w, it._equipRect.h)) {
                            toggleEquip(it.id);
                            AUDIO.play('btn');
                            return;
                        }
                    }
                }
            }

            if (state.showBag) {
                const grid = getBagGridLayout();
                let inv = state.inventory || {}; 
                let netCount = (state.hasNet ? 1 : 0) + (inv.net > 1 ? inv.net - 1 : 0);
                
                let allItems = [ 
                    { id: 'net', count: netCount, price: CONF.RECYCLE_NET, type: 'tool' }, 
                    { id: 'seed', count: inv.seed, price: 1, type: 'consume' },
                    { id: 'firefly', count: inv.firefly, price: CONF.FIREFLY_COST * CONF.RECYCLE_ITEM_RATIO, type: 'consume' }, 
                    { id: 'potion', count: inv.potion, price: 10 * CONF.RECYCLE_ITEM_RATIO, type: 'consume' }, 
                    { id: 'nuke', count: inv.nuke, price: 100 * CONF.RECYCLE_ITEM_RATIO, type: 'consume' },
                    { id: 'fodder_sos', count: inv.fodder_sos, price: 0, type: 'passive' } 
                ];
                let visibleItems = allItems.filter(i => i.count > 0);
                
                const pageSize = grid.cols * grid.rows;
                const totalPages = Math.ceil(visibleItems.length / pageSize);

                if (totalPages > 1) {
                    if (state.bagPage > 0 && checkBtn(x, y, grid.leftArrow.x, grid.leftArrow.y, grid.leftArrow.w, grid.leftArrow.h)) {
                        state.bagPage--; AUDIO.play('btn'); return;
                    }
                    if (state.bagPage < totalPages - 1 && checkBtn(x, y, grid.rightArrow.x, grid.rightArrow.y, grid.rightArrow.w, grid.rightArrow.h)) {
                        state.bagPage++; AUDIO.play('btn'); return;
                    }
                }

                let startIdx = state.bagPage * pageSize;
                let pageItems = visibleItems.slice(startIdx, startIdx + pageSize);

                for(let i=0; i<pageItems.length; i++) {
                    let row = Math.floor(i / grid.cols); let col = i % grid.cols;
                    let slotX = grid.startX + col * (grid.slotSize + grid.gap);
                    let slotY = grid.startY + row * (grid.slotSize + grid.gap);
                    if (checkBtn(x, y, slotX, slotY, grid.slotSize, grid.slotSize)) {
                        state.selectedBagId = pageItems[i].id;
                        AUDIO.play('btn');
                        return;
                    }
                }

                let selectedItem = visibleItems.find(it => it.id === state.selectedBagId);
                if (selectedItem) {
                    let bottomY = grid.bottomY; 
                    
                    let btnH = grid.useButton.h; let btnW = grid.useButton.w;
                    let btnY = bottomY + 10;
                    let rightX = px + w - 20;
                    
                    if (selectedItem.type === 'consume' && selectedItem.count > 0) {
                        let btnX = rightX - btnW;
                        if (checkBtn(x, y, btnX, btnY, btnW, btnH)) { useItem(state.selectedBagId); return; }
                        rightX -= (btnW + 10);
                    }

                    if (selectedItem.price > 0 && selectedItem.count > 0) {
                        let btnX = rightX - btnW;
                        if (checkBtn(x, y, btnX, btnY, btnW, btnH)) { sellItem(state.selectedBagId, selectedItem.price); return; }
                    }
                }
            }

            const closeRect = popup.closeRect;
            if (checkBtn(x, y, closeRect.x, closeRect.y, closeRect.w, closeRect.h) || (x < px || x > px + w || y < py || y > py + h)) {
                state.showRank = false; state.showGuide = false;
                state.showWarehouse = false; state.showLivestock = false; state.showSupply = false; state.showBag = false; state.showDogMenu = false;
                // 🛑 [修复] 不再在这里设置 state.showBarn = false，因为鸭棚已经由 ModalManager 管理
                state.selectedBagId = null; 
                AUDIO.play('btn');
                return;
            }
        }
    }

    if (state.scene === 'gameover') { 
        const gameOver = getGameOverLayout();
        const restartBtn = gameOver.restartButton;
        if(checkBtn(x, y, restartBtn.x - 10, restartBtn.y - 10, restartBtn.w + 20, restartBtn.h + 20)) { 
            resetGame(); 
            AUDIO.play('btn'); 
        } 
        return; 
    }
    
    if (state.scene === 'paused') { 
        const paused = getPausedLayout();
        const popup = paused.popup;
        if (checkBtn(x, y, paused.musicButton.x, paused.musicButton.y, paused.musicButton.w, paused.musicButton.h)) { 
            state.settings.bgm = !state.settings.bgm; 
            AUDIO.play('btn'); 
            AUDIO.checkBGM(state); 
            saveGame(); 
            return; 
        }
        if (checkBtn(x, y, paused.audioButton.x, paused.audioButton.y, paused.audioButton.w, paused.audioButton.h)) { 
            state.settings.audio = !state.settings.audio; 
            AUDIO.play('btn'); 
            saveGame(); 
            return; 
        }
        // 🟢 [弹窗系统重构] 使用 Modal Manager（已在函数顶部声明）
        
        if (checkBtn(x, y, paused.closeButton.x, paused.closeButton.y, paused.closeButton.w, paused.closeButton.h)) { 
            state.scene = 'playing';
            modalManager.pop();
            AUDIO.play('btn'); 
            return; 
        } 
        if(checkBtn(x,y,paused.resumeButton.x, paused.resumeButton.y, paused.resumeButton.w, paused.resumeButton.h)) { 
            state.scene = 'playing';
            modalManager.pop();
            AUDIO.play('btn'); 
            return; 
        } 
        if(checkBtn(x,y,paused.saveExitButton.x, paused.saveExitButton.y, paused.saveExitButton.w, paused.saveExitButton.h)) { 
            saveGame(); 
            uploadScore();
            // 🟢 [Screen Router] 返回大厅
            state.scene = 'start';
            const { gotoScreen } = require('./screen_router.js');
            gotoScreen('lobby');
            modalManager.clear();
            AUDIO.play('btn'); 
            return; 
        } 
        if(checkBtn(x,y,paused.resetButton.x, paused.resetButton.y, paused.resetButton.w, paused.resetButton.h)) { 
            wx.showModal({ 
                title: '重置进度', 
                content: '确定要清空所有金币和鸭子，重新开始吗？', 
                confirmColor: '#00BCD4', 
                success: (res) => { 
                    if(res.confirm) { 
                        resetGame(); 
                        AUDIO.play('btn'); 
                    } 
                } 
            }); 
            return; 
        } 
        if(checkBtn(x,y,paused.hardResetButton.x, paused.hardResetButton.y, paused.hardResetButton.w, paused.hardResetButton.h)) { 
            hardReset(); 
            return; 
        }
        
        // 🟢 [批次15/17] 模式切换和关卡分享码按钮
        if (paused.modeSwitchButton && checkBtn(x, y, paused.modeSwitchButton.x, paused.modeSwitchButton.y, paused.modeSwitchButton.w, paused.modeSwitchButton.h)) {
            // 循环切换模式：campaign -> endless -> daily -> campaign
            if (state.gameMode === 'campaign') {
                state.gameMode = 'endless';
            } else if (state.gameMode === 'endless') {
                state.gameMode = 'daily';
            } else {
                state.gameMode = 'campaign';
            }
            const { showMsg } = require('./model.js');
            showMsg(`切换到${state.gameMode === 'campaign' ? '闯关' : (state.gameMode === 'endless' ? '无尽' : '每日')}模式`);
            AUDIO.play('btn');
            saveGame();
            return;
        }
        
        // 🟢 [批次17] 关卡码功能已隐藏 - 点击处理已禁用
        // if (paused.shareCodeButton && checkBtn(x, y, paused.shareCodeButton.x, paused.shareCodeButton.y, paused.shareCodeButton.w, paused.shareCodeButton.h)) {
        //     // 复制关卡码功能已禁用
        //     return;
        // }
        
        // if (paused.pasteCodeButton && checkBtn(x, y, paused.pasteCodeButton.x, paused.pasteCodeButton.y, paused.pasteCodeButton.w, paused.pasteCodeButton.h)) {
        //     // 粘贴关卡码功能已禁用
        //     return;
        // }
        
        // 🟢 [批次18] 研究面板按钮
        const researchBtn = { x: paused.pasteCodeButton.x, y: paused.pasteCodeButton.y + 55, w: paused.pasteCodeButton.w, h: 42 };
        if (checkBtn(x, y, researchBtn.x, researchBtn.y, researchBtn.w, researchBtn.h)) {
            state.showResearch = !state.showResearch;
            AUDIO.play('btn');
            return;
        }
        
        // 🟢 [批次18] 研究面板内交互
        if (state.showResearch) {
            const { getPopupLayout } = require('./ui_layout.js');
            const popup = getPopupLayout('research');
            // 关闭按钮：与 drawPopupPanel 中的绘制位置保持一致
            const closeSize = 34;
            const closeX = popup.px + popup.w - closeSize - 10;
            const closeY = popup.py + 10;
            const closeBtn = { x: closeX - 12, y: closeY - 12, w: closeSize + 24, h: closeSize + 24 };
            if (checkBtn(x, y, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h)) {
                state.showResearch = false;
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭
            if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) {
                state.showResearch = false;
                AUDIO.play('btn');
                return;
            }
            
            // 升级按钮点击
            const upgrades = [
                { id: 'startMoney', y: popup.py + 100 },
                { id: 'duckweedCap', y: popup.py + 150 },
                { id: 'overflowFine', y: popup.py + 200 },
                { id: 'barnCapacity', y: popup.py + 250 },
                { id: 'sellPremium', y: popup.py + 300 },
                { id: 'shopRefresh', y: popup.py + 350 }
            ];
            
            upgrades.forEach(upgrade => {
                const btnX = popup.px + popup.w - 120;
                const btnY = upgrade.y - 10;
                const btnW = 100;
                const btnH = 35;
                if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                    const { buyResearchUpgrade } = require('./logic.js');
                    buyResearchUpgrade(upgrade.id);
                    AUDIO.play('btn');
                    return;
                }
            });
        }
        
        // 🟢 [批次17] 处理粘贴输入框
        if (state.showPasteCode) {
            // 🟢 [批次17] 关卡码功能已隐藏 - 粘贴输入框处理已禁用
            // 确定按钮、取消按钮、输入框点击处理已禁用
            return;
        }
        
        return; 
    }
    
    if (state.scene === 'shop') {
        const shop = getShopLayout();
        const popup = shop.popup;
        const closeRect = popup.closeRect;
        if (checkBtn(x, y, closeRect.x, closeRect.y, closeRect.w, closeRect.h) || (x < popup.px || x > popup.px+popup.w || y < popup.py || y > popup.py+popup.h)) { 
            state.scene = 'playing'; 
            state.selectedShopItem = null; 
            AUDIO.play('btn'); 
            return; 
        }
        if (y > shop.arrowY && y < shop.arrowY + shop.arrowSize) { 
            let totalPages = Math.ceil(CONF.SHOP_ITEMS.length / shop.PAGE_SIZE); 
            if (checkBtn(x, y, shop.leftArrow.x, shop.leftArrow.y, shop.arrowSize, shop.arrowSize) && state.shopPage > 0) { 
                state.shopPage--; 
                AUDIO.play('btn'); 
                return; 
            } 
            if (checkBtn(x, y, shop.rightArrow.x, shop.rightArrow.y, shop.arrowSize, shop.arrowSize) && state.shopPage < totalPages - 1) { 
                state.shopPage++; 
                AUDIO.play('btn'); 
                return; 
            } 
        }
        let startY = shop.startY; 
        let startIdx = state.shopPage * shop.PAGE_SIZE;
        for (let i=0; i<shop.PAGE_SIZE; i++) { 
            let realIdx = startIdx + i; 
            if (realIdx >= CONF.SHOP_ITEMS.length) break; 
            let row = Math.floor(i / 2), col = i % 2; 
            let ix = popup.px + 20 + col * (shop.itemW + 20), iy = startY + row * (shop.itemH + 20); 
            if (checkBtn(x, y, ix, iy, shop.itemW, shop.itemH)) { 
                state.selectedShopItem = realIdx; 
                AUDIO.play('btn'); 
                return; 
            } 
        }
        if (state.selectedShopItem !== null) { 
            const buyBtn = shop.buyButton; 
            if (checkBtn(x, y, buyBtn.x, buyBtn.y, buyBtn.w, buyBtn.h)) { 
                let item = CONF.SHOP_ITEMS[state.selectedShopItem]; 
                if (state.level >= item.level) buyItem(item); 
            } 
        }
        return;
    }

    if (state.scene === 'start') {
        if (state.showRank || state.showGuide) {
            if (state.showRank) {
                const rank = getRankLayout();
                const popup = rank.popup;
                
                const closeBtn = rank.closeButton;
                if (checkBtn(x, y, closeBtn.x - 12, closeBtn.y - 12, closeBtn.w + 24, closeBtn.h + 24)) { 
                    state.showRank = false; 
                    AUDIO.play('btn'); 
                    return; 
                }
                
                if (checkBtn(x, y, rank.tab1X, rank.tabY, rank.tabW, rank.tabH)) { 
                    state.rankTab = 'friend'; 
                    state.rankScroll = 0; 
                    fetchRank(); 
                    AUDIO.play('btn'); 
                    return; 
                }
                if (checkBtn(x, y, rank.tab2X, rank.tabY, rank.tabW, rank.tabH)) { 
                    state.rankTab = 'global'; 
                    state.rankScroll = 0; 
                    fetchRank(); 
                    AUDIO.play('btn'); 
                    return; 
                }
                
                if (state.rankTab !== 'friend') {
                    const syncBtn = rank.syncButton;
                    if (checkBtn(x, y, syncBtn.x, syncBtn.y, syncBtn.w, syncBtn.h)) { 
                        syncToGlobalRank(); 
                        AUDIO.play('btn'); 
                        return; 
                    }
                }
                
                if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) { 
                    state.showRank = false; 
                    AUDIO.play('btn'); 
                    return; 
                }
                return;
            }
            if (state.showGuide) { 
                const guide = getGuideLayout();
                const okBtn = guide.okButton;
                if (checkBtn(x, y, okBtn.x, okBtn.y, okBtn.w, okBtn.h)) { 
                    state.showGuide = false; 
                    state.tutorialStep = 1; 
                    state.scene = 'playing'; 
                    const { spawnPlants } = require('./model.js');
                    spawnPlants(20); 
                    AUDIO.play('btn'); 
                    return; 
                }
                const popup = guide.popup;
                if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) { 
                    state.showGuide = false; 
                    AUDIO.play('btn'); 
                    return; 
                }
            }
            return;
        }
        const start = getStartLayout();
        // 🟢 [批次15] 模式选择按钮
        const modeButtons = start.modeButtons;
        if (checkBtn(x, y, modeButtons.campaign.x, modeButtons.campaign.y, modeButtons.campaign.w, modeButtons.campaign.h)) {
            state.gameMode = 'campaign';
            AUDIO.play('btn');
            return;
        }
        if (checkBtn(x, y, modeButtons.endless.x, modeButtons.endless.y, modeButtons.endless.w, modeButtons.endless.h)) {
            state.gameMode = 'endless';
            AUDIO.play('btn');
            return;
        }
        if (checkBtn(x, y, modeButtons.daily.x, modeButtons.daily.y, modeButtons.daily.w, modeButtons.daily.h)) {
            state.gameMode = 'daily';
            AUDIO.play('btn');
            return;
        }
        if (checkBtn(x, y, start.startButton.x, start.startButton.y, start.startButton.w, start.startButton.h)) { 
            AUDIO.play('btn'); 
            state.scene = 'playing'; 
            loadSave(); 
            return; 
        }
        if (checkBtn(x, y, start.icons.rank.x, start.icons.rank.y, start.icons.rank.w, start.icons.rank.h)) { 
            state.showRank = true; 
            fetchRank(); 
            AUDIO.play('btn'); 
            return; 
        }
        if (checkBtn(x, y, start.icons.gameClub.x, start.icons.gameClub.y, start.icons.gameClub.w, start.icons.gameClub.h)) { 
            openGameClub(); 
            AUDIO.play('btn'); 
            return; 
        }
        if (checkBtn(x, y, start.icons.guide.x, start.icons.guide.y, start.icons.guide.w, start.icons.guide.h)) { 
            state.showGuide = true; 
            state.guideScroll = 0; 
            AUDIO.play('btn'); 
            return; 
        }
        if (checkBtn(x, y, start.icons.mail.x, start.icons.mail.y, start.icons.mail.w, start.icons.mail.h)) { 
            openFeedback(); 
            AUDIO.play('btn'); 
            return; 
        }
        return;
    }
  
    if (state.tutorialStep > 0) { 
        AUDIO.play('btn'); 
        state.tutorialStep++; 
        if (state.tutorialStep > 5) state.tutorialStep = 0; 
        return; 
    }
  
    // 5. 游戏内交互
    if (state.scene === 'playing' && !modal && !isBarnActive) {
        // 🟢 [修复] 如果有其他弹窗打开，直接返回，防止点击穿透
        // ✅ 注意：不要在这里 return 掉 showDuckTypeSelect（否则买鸭弹窗点击永远不生效）
        // 检查所有 show* 状态
        if (state.showRank || state.showGuide || 
            state.showWarehouse || state.showLivestock || state.showSupply || state.showBag || state.showDogMenu) {
            return;
        }
        
        // 🟢 [批次23] 图鉴和任务按钮点击
        const { getRightIconLayout } = require('./ui_layout.js');
        // 🟢 [弹窗系统重构] 使用 Modal Manager（已在函数顶部声明）
        
        // C3：右侧按钮：barn / supply / warehouse / quest / settings
        const icons = getRightIconLayout();
        const tapFx = (key) => {
            state.btnScales = state.btnScales || {};
            state.btnScales[key] = 0.98;
            setTimeout(() => {
                if (state.btnScales) state.btnScales[key] = 1;
            }, 90);
            AUDIO.play('btn'); // "咚"音效（复用现有 btn）
        };
        
        if (icons.barn && checkBtn(x, y, icons.barn.x, icons.barn.y, icons.barn.w, icons.barn.h)) {
            // 🛑 [修复] 打开鸭棚时，确保关闭 levelWin modal，防止重叠
            if (modalManager.isOpen('levelWin')) {
                modalManager.pop();
            }
            // 🛑 [修复] 清理 levelWin 相关状态，防止残留
            state.showLevelUp = false;
            state.isLevelClear = false;
            modalManager.push('barn', { pageField: 0, pageBarn: 0 });
            tapFx('right_barn');
            return;
        }
        if (icons.supply && checkBtn(x, y, icons.supply.x, icons.supply.y, icons.supply.w, icons.supply.h)) {
            const currentTab = state.supplyTab || 'shop';
            modalManager.push('supply', { tab: currentTab });
            state.selectedShopItem = null;
            tapFx('right_supply');
            return;
        }
        if (icons.warehouse && checkBtn(x, y, icons.warehouse.x, icons.warehouse.y, icons.warehouse.w, icons.warehouse.h)) {
            modalManager.push('warehouse');
            tapFx('right_warehouse');
            return;
        }
        if (icons.quest && checkBtn(x, y, icons.quest.x, icons.quest.y, icons.quest.w, icons.quest.h)) {
            modalManager.push('quests');
            tapFx('right_quest');
            return;
        }
        if (icons.settings && checkBtn(x, y, icons.settings.x, icons.settings.y, icons.settings.w, icons.settings.h)) {
            // 🟢 [需求3] 修复：设置图标应该打开设置弹窗，不是暂停弹窗
            modalManager.push('settings');
            tapFx('right_settings');
            return;
        }
        
        // 🟢 [批次23] 图鉴面板交互
        if (state.showDex) {
            const { getPopupLayout } = require('./ui_layout.js');
            const popup = getPopupLayout('dex');
            // 关闭按钮：与 drawPopupPanel 中的绘制位置保持一致
            const closeSize = 34;
            const closeX = popup.px + popup.w - closeSize - 10;
            const closeY = popup.py + 10;
            const closeBtn = { x: closeX - 12, y: closeY - 12, w: closeSize + 24, h: closeSize + 24 };
            if (checkBtn(x, y, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h)) {
                state.showDex = false;
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭
            if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) {
                state.showDex = false;
                AUDIO.play('btn');
                return;
            }
        }
        
        // 🟢 [批次23] 任务面板交互
        if (state.showQuests) {
            const { getPopupLayout } = require('./ui_layout.js');
            const popup = getPopupLayout('quests');
            // 关闭按钮：与 drawPopupPanel 中的绘制位置保持一致
            const closeSize = 34;
            const closeX = popup.px + popup.w - closeSize - 10;
            const closeY = popup.py + 10;
            const closeBtn = { x: closeX - 12, y: closeY - 12, w: closeSize + 24, h: closeSize + 24 };
            if (checkBtn(x, y, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h)) {
                state.showQuests = false;
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭
            if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) {
                state.showQuests = false;
                AUDIO.play('btn');
                return;
            }
            
            // 领取按钮
            if (state.quests && state.quests.daily) {
                let y = popup.py + 60;
                state.quests.daily.forEach((quest, idx) => {
                    const progress = state.quests.progress[quest.id] || 0;
                    const completed = progress >= quest.target;
                    const claimed = state.quests.claimed[quest.id] || false;
                    if (completed && !claimed) {
                        const claimBtn = { x: popup.px + popup.w - 100, y: y + 40, w: 70, h: 28 };
                        if (checkBtn(x, y, claimBtn.x, claimBtn.y, claimBtn.w, claimBtn.h)) {
                            const { buyResearchUpgrade } = require('./logic.js');
                            // 领取奖励（研究点）
                            const reward = quest.reward || 1;
                            if (!state.meta) state.meta = { researchPoints: 0, upgrades: {} };
                            state.meta.researchPoints = (state.meta.researchPoints || 0) + reward;
                            state.quests.claimed[quest.id] = true;
                            showMsg(`✅ 领取奖励: +${reward} 研究点`);
                            saveGame();
                            AUDIO.play('coin');
                            return;
                        }
                    }
                    y += 80;
                });
            }
        }
        
        // 🟢 [批次24] 榜单面板交互
        if (state.showLeaderboard) {
            const { getPopupLayout } = require('./ui_layout.js');
            const popup = getPopupLayout('leaderboard');
            // 关闭按钮：与 drawPopupPanel 中的绘制位置保持一致
            const closeSize = 34;
            const closeX = popup.px + popup.w - closeSize - 10;
            const closeY = popup.py + 10;
            const closeBtn = { x: closeX - 12, y: closeY - 12, w: closeSize + 24, h: closeSize + 24 };
            if (checkBtn(x, y, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h)) {
                state.showLeaderboard = false;
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭
            if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) {
                state.showLeaderboard = false;
                AUDIO.play('btn');
                return;
            }
            
            // 领取按钮
            if (state.quests && state.quests.daily) {
                let y = popup.py + 60;
                state.quests.daily.forEach((quest, idx) => {
                    const progress = state.quests.progress[quest.id] || 0;
                    const completed = progress >= quest.target;
                    const claimed = state.quests.claimed[quest.id] || false;
                    
                    if (completed && !claimed) {
                        const claimBtn = { x: popup.px + popup.w - 100, y: y + 10, w: 70, h: 30 };
                        if (checkBtn(x, y, claimBtn.x, claimBtn.y, claimBtn.w, claimBtn.h)) {
                            // 领取奖励
                            if (!state.meta) {
                                state.meta = {
                                    researchPoints: 0,
                                    upgrades: {
                                        startMoney: 0, duckweedCap: 0, overflowFine: 0,
                                        barnCapacity: 0, sellPremium: 0, shopRefresh: 0
                                    }
                                };
                            }
                            state.meta.researchPoints += quest.reward || 1;
                            state.quests.claimed[quest.id] = true;
                            showMsg(`✅ 获得 ${quest.reward} 研究点`);
                            saveGame();
                            AUDIO.play('coin');
                            return;
                        }
                    }
                    y += 80;
                });
            }
        }
        
        // 🟢 [批次21] 引导系统输入处理（暂时注释，等UI调整完后再启用）
        // if (state.tutorial && state.tutorial.enabled && !state.tutorial.completed) {
        //     const step = state.tutorial.step || 0;
        //     
        //     // 跳过按钮
        //     const tipW = 300;
        //     const tipH = 120;
        //     const tipX = screenWidth / 2 - tipW / 2;
        //     let tipY = screenHeight / 2 - tipH / 2;
        //     const skipBtn = { x: tipX + tipW - 80, y: tipY + tipH - 30, w: 70, h: 25 };
        //     if (checkBtn(x, y, skipBtn.x, skipBtn.y, skipBtn.w, skipBtn.h)) {
        //         state.tutorial.completed = true;
        //         state.tutorial.enabled = false;
        //         showMsg("已跳过引导");
        //         saveGame();
        //         AUDIO.play('btn');
        //         return;
        //     }
        //     
        //     // 根据步骤检查允许的操作
        //     if (step === 0) {
        //         // Step 0: 只允许点击商店按钮
        //         const bottom = getBottomControlsLayout();
        //         const shopBtn = bottom.shop;
        //         if (checkBtn(x, y, shopBtn.x, shopBtn.y, shopBtn.w, shopBtn.h)) {
        //             // 允许打开商店
        //             state.scene = 'shop';
        //             state.shopPage = 0;
        //             AUDIO.play('btn');
        //             return;
        //         }
        //         // 其他按钮都禁止
        //         showMsg("请先购买一只鸭子！");
        //         return;
        //     } else if (step === 1) {
        //         // Step 1: 允许打开鸭棚和点击上场按钮
        //         const right = getRightIconLayout();
        //         if (checkBtn(x, y, right.barn.x, right.barn.y, right.barn.w, right.barn.h)) {
        //             state.showBarn = true;
        //             AUDIO.play('btn');
        //             return;
        //         }
        //         // 如果鸭棚已打开，允许点击上场按钮
        //         if (state.showBarn) {
        //             const { getBarnPopupLayout } = require('./ui_layout.js');
        //             const layout = getBarnPopupLayout();
        //             const barnDucks = state.ducks.filter(d => d && !d.onField);
        //             if (barnDucks.length > 0) {
        //                 // 检查是否点击了上场按钮（简化处理）
        //                 const { moveDuckToField } = require('./logic.js');
        //                 const firstBarnDuck = barnDucks[0];
        //                 const duckId = state.ducks.indexOf(firstBarnDuck);
        //                 if (duckId >= 0) {
        //                     const itemX = layout.popup.px + 20;
        //                     const itemY = layout.popup.py + 200;
        //                     const deployBtnX = itemX + 5;
        //                     const deployBtnY = itemY + layout.itemH - layout.btnH - 5;
        //                     if (checkBtn(x, y, deployBtnX, deployBtnY, layout.btnW, layout.btnH)) {
        //                         if (moveDuckToField(duckId)) {
        //                             // 步骤1完成，进入步骤2
        //                             state.tutorial.step = 2;
        //                             showMsg("✅ 鸭子已上场！现在等待它成长到黄金阶段（40-80%）");
        //                             saveGame();
        //                             AUDIO.play('btn');
        //                             return;
        //                         }
        //                     }
        //                 }
        //             }
        //         }
        //         // 其他操作提示
        //         if (!state.showBarn) {
        //             showMsg("请先打开鸭棚！");
        //         }
        //         return;
        //     } else if (step === 2) {
        //         // Step 2: 允许打开鸭棚、收回和出售
        //         const right = getRightIconLayout();
        //         if (checkBtn(x, y, right.barn.x, right.barn.y, right.barn.w, right.barn.h)) {
        //             state.showBarn = true;
        //             AUDIO.play('btn');
        //             return;
        //         }
        //         // 如果鸭棚已打开，允许收回和出售操作（在鸭棚弹窗处理中）
        //         // 步骤2的完成检查在 sellDuck() 中
        //     }
        // }
        
        // 🟢 [批次20] DEBUG 按钮点击
        if (CONF.DEBUG) {
            const { screenWidth, topOffset } = require('./env.js');
            const debugBtn = { x: screenWidth - 100, y: topOffset + 10 + 100, w: 80, h: 30 };
            if (checkBtn(x, y, debugBtn.x, debugBtn.y, debugBtn.w, debugBtn.h)) {
                state.showDebug = !state.showDebug;
                AUDIO.play('btn');
                return;
            }
        }
        
        // 🟢 [批次20] DEBUG 面板内交互
        if (state.showDebug && CONF.DEBUG) {
            const { getPopupLayout } = require('./ui_layout.js');
            const popup = getPopupLayout('debug');
            const closeBtn = { x: popup.px + popup.w - 45, y: popup.py + 12, w: 30, h: 30 };
            if (checkBtn(x, y, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h)) {
                state.showDebug = false;
                AUDIO.play('btn');
                return;
            }
            
            // 快捷按钮
            const btnW = 120;
            const btnH = 35;
            const btnGap = 10;
            let btnX = popup.px + 20;
            let btnY = popup.py + 280;
            
            // 🟢 [修复套利] 调试按钮：+100 金币（仅DEBUG模式）
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                // 只在DEBUG模式下允许调试加钱
                if (CONF.DEBUG || state.showDebug) {
                    const { earn } = require('./economy.js');
                    earn(100, 'debug_add_money', null, false); // 调试加钱不计入关卡收入
                    showMsg("+100 金币（调试）");
                    AUDIO.play('coin');
                } else {
                    showMsg("调试功能已禁用");
                }
                return;
            }
            btnX += btnW + btnGap;
            // -100 金币
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                state.money = Math.max(0, state.money - 100);
                showMsg("-100 金币");
                AUDIO.play('btn');
                return;
            }
            btnX = popup.px + 20;
            btnY += btnH + btnGap;
            // +50 浮萍
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                const { spawnPlants } = require('./model.js');
                spawnPlants(50);
                showMsg("+50 浮萍");
                AUDIO.play('btn');
                return;
            }
            btnX += btnW + btnGap;
            // 清空浮萍
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                state.plants = [];
                state.overflowPlants = 0;
                showMsg("浮萍已清空");
                AUDIO.play('btn');
                return;
            }
            btnX = popup.px + 20;
            btnY += btnH + btnGap;
            // 立即通关
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                if (state.levelConfig) {
                    state.money = state.levelConfig.moneyTarget || 1000;
                    showMsg("已设置通关");
                    AUDIO.play('btn');
                }
                return;
            }
            btnX += btnW + btnGap;
            // 下一关
            if (checkBtn(x, y, btnX, btnY, btnW, btnH)) {
                const { gotoNextLevel } = require('./logic.js');
                gotoNextLevel();
                state.showDebug = false;
                AUDIO.play('btn');
                return;
            }
        }
        
        // 🟢 [兼容] 兼容旧的 state.showWarehouse 开关：自动迁移到 ModalManager（否则会导致点击事件被吞掉，无法关闭）
        if (state.showWarehouse && (!modal || modal.type !== 'warehouse')) {
            modalManager.open('warehouse');
            return;
        }
        if (state.showLivestock) return;
        
        // ✅ [战术卡牌买鸭系统] 优先处理战术卡面板点击
        if (state.shopUI && state.shopUI.open) {
            const hit = hitTestShop(x, y);
            if (hit) {
                if (hit.type === 'close') {
                    state.shopUI.open = false;
                    state.isPausedByUI = false;
                    AUDIO.play('btn');
                    return;
                }
                if (hit.type === 'back' && state.shopUI.step === 'ducks') {
                    state.shopUI.step = 'tactics';
                    state.shopUI.selectedTacticId = null;
                    AUDIO.play('btn');
                    return;
                }
                
                // 🟢 [分页系统] 处理分页按钮点击
                if ((hit.type === 'prevPage' || hit.type === 'nextPage') && state.shopUI.step === 'ducks') {
                    const pageKey = hit.pageKey;
                    if (pageKey) {
                        if (hit.type === 'prevPage' && state[pageKey] > 0) {
                            state[pageKey]--;
                            AUDIO.play('btn');
                        } else if (hit.type === 'nextPage') {
                            state[pageKey]++;
                            AUDIO.play('btn');
                        }
                    }
                    return;
                }
                
                if (hit.type === 'tactic' && state.shopUI.step === 'tactics') {
                    state.shopUI.selectedTacticId = hit.id;
                    state.shopUI.step = 'ducks';
                    // ✅ [战术统计系统] 记录当前战术
                    if (!state.tacticStats) {
                        state.tacticStats = {
                            selected: null,
                            main: null,
                            used: {},
                            lastSwitchAt: 0
                        };
                    }
                    state.tacticStats.selected = hit.id;
                    if (!state.tacticStats.used[hit.id]) {
                        state.tacticStats.used[hit.id] = {
                            income: 0,
                            expense: 0,
                            actions: 0
                        };
                    }
                    state.tacticStats.lastSwitchAt = state.time || Date.now();
                    AUDIO.play('btn');
                    return;
                }
                if (hit.type === 'buy' && state.shopUI.step === 'ducks') {
                    const { getDuckPrice, buyDuck } = require('./logic.js');
                    const duckId = hit.duckId;
                    const duckConfig = CONF.DUCK_TYPES[duckId];
                    if (duckConfig) {
                        const price = getDuckPrice(duckId, duckConfig);
                        if (state.money >= price) {
                            if (buyDuck(duckId)) {
                                // 🟢 [购买成功提示优化] 记录成功购买，支持连续购买计数
                                const currentFrame = state.frameCount || 0;
                                const lastBuy = state._lastBuySuccess;
                                
                                // 如果是同一只鸭子且距离上次购买很近（30帧内），增加计数
                                if (lastBuy && 
                                    lastBuy.duckId === duckId && 
                                    (currentFrame - lastBuy.timestamp) < 30) {
                                    lastBuy.count = (lastBuy.count || 1) + 1;
                                    lastBuy.timestamp = currentFrame;
                                    // 每次购买都生成新的随机偏移
                                    lastBuy.offsetX = Math.random() * 20 - 10;
                                    lastBuy.offsetY = Math.random() * 10 - 5;
                                } else {
                                    // 新的购买或不同鸭子，重置计数
                                    state._lastBuySuccess = {
                                        duckId: duckId,
                                        timestamp: currentFrame,
                                        count: 1,
                                        offsetX: Math.random() * 20 - 10,  // 随机偏移X
                                        offsetY: Math.random() * 10 - 5    // 随机偏移Y
                                    };
                                }
                                AUDIO.play('buy');
                            } else {
                                AUDIO.play('error');
                            }
                            // 购买后保持弹窗不关，让玩家可连买
                        } else {
                            AUDIO.play('error');
                            // TODO: 显示"钱不够"提示
                        }
                    }
                    return;
                }
            }
            // ✅ 弹窗打开时吞掉底层点击
            return;
        }
        
        // 🟢 [批次10] 鸭子类型选择弹窗交互
        if (state.showDuckTypeSelect) {
            const { getDuckTypeSelectLayout } = require('./ui_layout.js');
            const layout = getDuckTypeSelectLayout();
            const popup = layout.popup;
            
            // 关闭按钮：与 drawPopupPanel 中的绘制位置保持一致
            const closeSize = 34;
            const closeX = popup.px + popup.w - closeSize - 10;
            const closeY = popup.py + 10;
            // 扩大热区，便于点击
            const closeRect = {
                x: closeX - 12,
                y: closeY - 12,
                w: closeSize + 24,
                h: closeSize + 24
            };
            if (checkBtn(x, y, closeRect.x, closeRect.y, closeRect.w, closeRect.h)) {
                state.showDuckTypeSelect = false;
                state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
                AUDIO.play('btn');
                return;
            }
            
            // 点击遮罩关闭（点击弹窗外部）
            if (x < popup.px || x > popup.px + popup.w || y < popup.py || y > popup.py + popup.h) {
                state.showDuckTypeSelect = false;
                state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
                state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
                AUDIO.play('btn');
                return;
            }
            
            // ✅ [推荐鸭] 点击"查看全部鸭子"按钮
            if (state._showAllDucksBtn && checkBtn(x, y, state._showAllDucksBtn.x, state._showAllDucksBtn.y, state._showAllDucksBtn.w, state._showAllDucksBtn.h)) {
                state.showAllDucksInShop = true;
                state.duckTypePage = 0; // 重置到第一页
                AUDIO.play('btn');
                return;
            }
            
            // 🟢 [批次3] 可购买鸭子列表：只按 ducks.json unlock 判断
            const allTypes = Object.keys(CONF.DUCK_TYPES || {});
            let availableTypes = allTypes
                .filter(typeId => isDuckUnlocked(typeId, state, CONF.DUCK_TYPES))
                .sort((a, b) => {
                    const ua = CONF.DUCK_TYPES[a]?.unlock || {};
                    const ub = CONF.DUCK_TYPES[b]?.unlock || {};
                    const ta = ua.type || '';
                    const tb = ub.type || '';
                    if (ta !== tb) return ta.localeCompare(tb);
                    const va = Number(ua.value || 0);
                    const vb = Number(ub.value || 0);
                    if (va !== vb) return va - vb;
                    return String(a).localeCompare(String(b));
                });
            
            // ✅ [推荐鸭过滤] 如果关卡配置了推荐鸭，且未显示全部，则只显示推荐鸭
            const levelConf = state.levelConfig;
            const showAllDucks = state.showAllDucksInShop || false;
            if (levelConf && Array.isArray(levelConf.duckShopRecommend) && levelConf.duckShopRecommend.length > 0 && !showAllDucks) {
                availableTypes = availableTypes.filter(typeId => 
                    levelConf.duckShopRecommend.includes(typeId)
                );
            }

            // 分页
            if (!Number.isFinite(state.duckTypePage)) state.duckTypePage = 0;
            const perPage = layout.perPage || 9;
            const totalPages = Math.max(1, Math.ceil(availableTypes.length / perPage));
            state.duckTypePage = Math.max(0, Math.min(totalPages - 1, state.duckTypePage));

            // 点击分页按钮
            if (totalPages > 1) {
                if (state.duckTypePage > 0 && checkBtn(x, y, layout.prevButton.x, layout.prevButton.y, layout.prevButton.w, layout.prevButton.h)) {
                    state.duckTypePage--;
                    AUDIO.play('btn');
                    return;
                }
                if (state.duckTypePage < totalPages - 1 && checkBtn(x, y, layout.nextButton.x, layout.nextButton.y, layout.nextButton.w, layout.nextButton.h)) {
                    state.duckTypePage++;
                    AUDIO.play('btn');
                    return;
                }
            }

            // 🟢 [宫格布局] 点击卡片检测
            if (state._duckTypeCards && state._duckTypeCards.length > 0) {
                for (let card of state._duckTypeCards) {
                    if (checkBtn(x, y, card.rect.x, card.rect.y, card.rect.w, card.rect.h)) {
                        // 🟢 [价格系统] 使用动态价格计算
                        const { getDuckPrice } = require('./logic.js');
                        const typeConfig = CONF.DUCK_TYPES[card.type];
                        let cost = getDuckPrice(card.type, typeConfig);
                        if (!Number.isFinite(cost) || cost <= 0) cost = Number(CONF.DUCK_COST) || 5;
                        
                        const { spend } = require('./economy.js');
                        if (spend(cost, `buy_duck_card_${card.type}`)) {
                            const { Duck } = require('./model.js');
                            let newDuck = new Duck(null, { type: card.type });
                            
                            // 🟢 [鸭子资产持久化] 设置唯一ID并加入资产池
                            if (!newDuck.id) {
                                newDuck.id = Date.now() + Math.random() * 1000; // 唯一ID
                            }
                            newDuck.buyPrice = cost;
                            // 🟢 [修复套利] 记录买入时间和卖出冷却
                            const runTime = state.runTime || (state.frameCount || 0) / 60; // 秒
                            newDuck.boughtAt = runTime;
                            newDuck.lastSellAllowedAt = runTime + 6; // 6秒卖出冷却（防秒卖套利）
                            
                            // 初始化资产池（如果不存在）
                            if (!state.ownedDucks) state.ownedDucks = [];
                            if (!state.fieldDuckIds) state.fieldDuckIds = [];
                            
                            // 将鸭子加入资产池
                            state.ownedDucks.push({
                                id: newDuck.id,
                                duckType: card.type,
                                buyPrice: cost,
                                growth: 0,
                                ageStage: 'young'
                            });
                            
                            // 若水面未满，自动上场；否则进鸭棚
                            const maxField = (state.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10);
                            const onFieldCount = state.ducks.filter(d => d && d.onField).length;
                            
                            if (onFieldCount < maxField) {
                                newDuck.onField = true;
                                // 加入上场列表
                                if (!state.fieldDuckIds.includes(newDuck.id)) {
                                    state.fieldDuckIds.push(newDuck.id);
                                }
                                const name = CONF.DUCK_TYPES[card.type]?.name || card.type;
                                showMsg(`🦆 解锁出战：${name}`);
                            } else {
                                newDuck.onField = false;
                                const name = CONF.DUCK_TYPES[card.type]?.name || card.type;
                                showMsg(`🦆 已购入：${name}（水面已满，进鸭棚）`);
                            }
                            
                            state.ducks.push(newDuck);
                            state.showDuckTypeSelect = false;
                            state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
                            AUDIO.checkBGM(state);
                            spawnFloatText(`-${cost.toFixed(2)}`, popup.px + popup.w/2, popup.py + popup.h/2, 24, '#F44336');
                            saveGame();
                            return;
                        } else {
                            showMsg("💰 资金不足");
                            AUDIO.play('btn');
                            return;
                        }
                    }
                }
                return;
            }
            return;
        }
        
        // 🟢 [批次7] 鸭棚弹窗交互 - 已移至弹窗处理逻辑顶部（156行之后），旧代码已删除
        
        if (state.showDogMenu) { 
            const dog = getDogPopupLayout();
            if (checkBtn(x, y, dog.petButton.x, dog.petButton.y, dog.petButton.w, dog.petButton.h)) { 
                interactWithDog(); 
                AUDIO.play('btn');
                return; 
            }
            if (checkBtn(x, y, dog.dismissButton.x, dog.dismissButton.y, dog.dismissButton.w, dog.dismissButton.h)) { 
                dismissDog(); 
                return; 
            }
            return; 
        }

        // 🟢 [UI v3] 顶部不再以“头像”为暂停入口，暂停只走右侧菜单按钮
        
        // 🟢 [主页布局v2] 右侧按钮逻辑已在上方处理（不再使用旧的 仓库/档案/背包 入口）

        // C3：底部交互：复合条（阳光可拖动）+ 两按钮（buyBtn / barnBtn）
        const bottom = getBottomControlsLayout();
        const bar = bottom.combinedBar;
        if (bar && y >= bar.y - 10 && y <= bar.y + bar.h + 10 && x >= bar.x && x <= bar.splitX) {
            // 阳光拖动（按下即更新，支持拖动）
            state.isSlidingSun = true;
            const leftW = bar.splitX - bar.x;
            const trackX = bar.x + Math.max(90, Math.floor(leftW * 0.45));
            const trackW = Math.max(40, Math.floor(leftW - (trackX - bar.x) - 10));
            const percent = (x - trackX) / Math.max(20, trackW);
            state.sunlight = Math.max(0, Math.min(100, percent * 100));
            return;
        }

        // 🟢 [一键购买推荐] 检查推荐按钮点击（在普通购买按钮之前）
        if (state._quickBuyButton && state._recommendedDuckType) {
            const quickBtn = state._quickBuyButton;
            const dx = x - quickBtn.x;
            const dy = y - quickBtn.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < quickBtn.r * quickBtn.r) {
                // 点击了推荐按钮
                const recommendedType = state._recommendedDuckType;
                const recCost = Number(state.duckPrice ?? CONF.DUCK_COST ?? 5);
                
                const { spend } = require('./economy.js');
                if (spend(recCost, `buy_duck_recommended_${recommendedType}`)) {
                    // 购买推荐鸭子
                    const { Duck } = require('./model.js');
                    const { saveGame } = require('./logic.js');
                    
                    const newDuck = new Duck(null, { type: recommendedType });
                    newDuck.buyPrice = recCost;
                    // 🟢 [修复套利] 记录买入时间和卖出冷却
                    const runTime = state.runTime || (state.frameCount || 0) / 60; // 秒
                    newDuck.boughtAt = runTime;
                    newDuck.lastSellAllowedAt = runTime + 6; // 6秒卖出冷却（防秒卖套利）
                    
                    // 🟢 [批次23] 更新图鉴
            if (!state.dex) state.dex = { discoveredTypes: ['normal'] };
                    if (!state.dex.discoveredTypes.includes(recommendedType)) {
                        state.dex.discoveredTypes.push(recommendedType);
                    }
                    
                    // 若水面未满，自动上场；否则进鸭棚
                    const maxField = (state.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10);
                    const onFieldCount = state.ducks.filter(d => d && d.onField).length;
                    
                    if (onFieldCount < maxField) {
                        newDuck.onField = true;
                        const duckName = CONF.DUCK_TYPES[recommendedType]?.name || recommendedType;
                        showMsg(`🦆 推荐购买：${duckName} 已上场！`);
                    } else {
                        newDuck.onField = false;
                        const duckName = CONF.DUCK_TYPES[recommendedType]?.name || recommendedType;
                        showMsg(`🦆 推荐购买：${duckName}（水面已满，进鸭棚）`);
                    }
                    
                    state.ducks.push(newDuck);
                    spawnFloatText(`-${recCost.toFixed(2)}`, quickBtn.x, quickBtn.y, 24, '#F44336');
                    AUDIO.play('btn');
                    saveGame();
                    return;
                } else {
                    showMsg("💰 资金不足，无法购买");
                    AUDIO.play('btn');
                    return;
                }
            }
        }
        
        const buyBtn = bottom.buyBtn;
        const barnBtn = bottom.barnBtn;
        if (buyBtn && checkBtn(x, y, buyBtn.x, buyBtn.y, buyBtn.w, buyBtn.h)) {
            // 🟢 [任务⑮] 破产警告期间禁止购买
            if (state.bankruptWarning && state.bankruptWarning.active) {
                showMsg("⚠️ 资金告急！无法购买新鸭！");
                AUDIO.play('error');
                return;
            }
            tapFx('buy_main');
            // ✅ [战术卡牌买鸭系统] 改为打开战术卡面板
            const levelConf = state.levelConfig || {};
            const hasTactics = Array.isArray(levelConf.shopTactics) && levelConf.shopTactics.length > 0;
            
            if (hasTactics) {
                // 使用新的战术卡系统
                state.shopUI.open = true;
                state.shopUI.step = 'tactics';
                state.shopUI.selectedTacticId = null;
                state.shopUI.selectedDuckId = null;
                state.isPausedByUI = true; // ✅ 暂停世界
            } else {
                // ✅ [保底方案] 前3关没有战术卡配置，直接显示保底鸭子选择面板
                state.shopUI.open = true;
                state.shopUI.step = 'ducks'; // 直接进入鸭子选择
                state.shopUI.selectedTacticId = 'default'; // 使用默认战术ID
                state.shopUI.selectedDuckId = null;
                state.isPausedByUI = true; // ✅ 暂停世界
            }
            return;
        }
        
        // 🟢 [任务⑮] 救场按钮点击处理
        if (state.dangerState && state.dangerState.active && state.dangerState.critical) {
            const right = getRightIconLayout();
            const rescueBtn = {
                x: right.rightX - 60,
                y: right.firstIconY + (right.iconSize + right.iconGap) * 5,
                w: 120,
                h: 40
            };
            if (checkBtn(x, y, rescueBtn.x, rescueBtn.y, rescueBtn.w, rescueBtn.h)) {
                // 检查可用道具
                if (state.inventory && state.inventory.nuke && state.inventory.nuke > 0) {
                    const { useItem } = require('./logic.js');
                    useItem('nuke');
                    showMsg("💥 紧急清理！浮萍已清除！");
                    state.dangerState = null; // 解除危险状态
                    AUDIO.play('btn');
                    return;
                } else if (state.inventory && state.inventory.fodder_sos && state.inventory.fodder_sos > 0) {
                    const { useItem } = require('./logic.js');
                    useItem('fodder_sos');
                    showMsg("🍞 紧急饲料！鸭子加速清理！");
                    AUDIO.play('btn');
                    return;
                } else {
                    showMsg("⚠️ 没有可用道具！");
                    AUDIO.play('error');
                    return;
                }
            }
        }
        if (barnBtn && checkBtn(x, y, barnBtn.x, barnBtn.y, barnBtn.w, barnBtn.h)) {
            tapFx('barn_main');
            // 🛑 [修复] 打开鸭棚时，确保关闭 levelWin modal，防止重叠
            if (modalManager.isOpen('levelWin')) {
                modalManager.pop();
            }
            // 🛑 [修复] 清理 levelWin 相关状态，防止残留
            state.showLevelUp = false;
            state.isLevelClear = false;
            // 🟢 统一弹窗：鸭棚走 ModalManager（渲染侧只认 modal.type === 'barn'）
            modalManager.push('barn', { pageField: 0, pageBarn: 0 });
            state.barnPage = 0;
            return;
        }
        
        // 🟢 [批次5-2] 使用候选列表进行点击检测
        let clickedThing = false;
        
        for (let candidate of clickableCandidates) {
            let dist = Math.hypot(x - candidate.x, y - candidate.y);
            if (dist < candidate.radius) {
                clickedThing = true;
                
                switch(candidate.type) {
                    case 'dog':
                        if (candidate.entity.energy < 60) {
                            interactWithDog();
                        } else {
                            state.showDogMenu = true;
                        }
                        break;
                    case 'dogBowl':
                        wx.showModal({
                            title: '🥣 破旧的狗盆',
                            content: '您的狗狗已被解雇，目前不知道流浪到哪里了...',
                            showCancel: false,
                            confirmText: '唉...'
                        });
                        break;
                    case 'drifter':
                        candidate.entity.isDead = true;
                        if (candidate.entity.type === 'chest') {
                            let reward = CONF.CHEST_REWARD + Math.random()*10;
                            // 🟢 [任务⑭] 使用新的金币粒子系统
                            try {
                                const { getCoinUIAnchor } = require('./ui_layout.js');
                                const { spawnCoin, spawnSpark } = require('./particles.js');
                                const { earn } = require('./economy.js');
                                const anchor = getCoinUIAnchor();
                                spawnCoin(candidate.x, candidate.y, anchor.x, anchor.y, reward);
                                spawnSpark(candidate.x, candidate.y, '#FFD700', 8); // 宝箱爆点特效
                                earn(reward, 'chest_reward', { x: candidate.x, y: candidate.y }, true); // 宝箱奖励计入关卡收入
                            } catch(e) {}
                            spawnFloatText(`💰+${reward.toFixed(2)}`, candidate.x, candidate.y, 40, 'gold');
                            AUDIO.play('coin');
                            if (state.level === 3 && state.subGoalType === 'chest') {
                                state.chestCount = (state.chestCount || 0) + 1;
                                state.subGoalProgress = state.chestCount;
                            }
                            saveGame();
                        } else {
                            spawnParticle(candidate.x, candidate.y, '#5D4037');
                            AUDIO.play('cut');
                            vibrate('light');
                        }
                        break;
                    case 'weasel':
                        candidate.entity.isDead = true;
                        vibrate('heavy');
                        triggerMonsterDrop(candidate.x, candidate.y);
                        break;
                    case 'sickDuck':
                        {
                            const { spend } = require('./economy.js');
                            if (spend(0.50, 'cure_sick_duck')) {
                                candidate.entity.isSick = false;
                                spawnFloatText("治愈❤️", candidate.x, candidate.y, 24, '#E91E63');
                            } else {
                                showMsg("💰 资金不足，无法治疗");
                                AUDIO.play('error');
                            }
                        }
                        break;
                    case 'panickedDuck':
                        candidate.entity.isPanicked = false;
                        spawnFloatText("乖~摸摸头", candidate.x, candidate.y - 50, 22, '#4CAF50');
                        spawnParticle(candidate.x, candidate.y, '#E91E63');
                        AUDIO.play('coin');
                        // 🟢 [修复套利] 显式游戏机制：抚摸恐慌鸭子奖励（设计上的奖励，非隐性补贴）
                        const { earn } = require('./economy.js');
                        earn(2.00, 'pet_panicked_duck', { x: candidate.x, y: candidate.y }, false);
                        vibrate('light');
                        break;
                }
                break;
            }
        }
        
        if (clickedThing) return;

        state.isCutting = true; 
        state.fingerX = x; 
        state.fingerY = y; 
        state.trail = [{x, y}]; 
        checkCut(x, y);
    }
}

/**
 * 处理触摸移动事件
 */
function handleTouchMove(e) {
    let x = e.touches[0].clientX, y = e.touches[0].clientY;
    
    if (state.scene === 'start' && state.showRank) { 
        if (!state.lastY) state.lastY = y; 
        let delta = y - state.lastY; 
        state.rankScroll += delta; 
        if (state.rankTab === 'friend') { 
            wx.getOpenDataContext().postMessage({ type: 'updateScroll', dy: state.rankScroll }); 
        } 
        let contentH = (state.rankTab === 'friend' ? 20 : state.rankData.length) * 60; 
        let viewH = screenHeight * 0.6 - 190; 
        if (state.rankScroll > 0) state.rankScroll = 0; 
        if (state.rankScroll < -(contentH - viewH)) state.rankScroll = -(contentH - viewH); 
        state.lastY = y; 
        return; 
    }
    
    if (state.scene === 'start' && state.showGuide) { 
        if (!state.lastY) state.lastY = y; 
        let delta = y - state.lastY; 
        state.guideScroll += delta; 
        if (state.guideScroll > 0) state.guideScroll = 0; 
        if (state.guideScroll < -300) state.guideScroll = -300; 
        state.lastY = y; 
        return; 
    }
    
    if(state.scene !== 'playing') return;
    
    if (state.showStory) { 
        if (!state.lastY) state.lastY = y; 
        let delta = y - state.lastY; 
        state.storyScroll += delta; 
        if (state.storyScroll > 0) state.storyScroll = 0; 
        if (state.storyScroll < -200) state.storyScroll = -200; 
        state.lastY = y; 
        return; 
    }
    
    if(state.isSlidingSun) {
        const bottom = getBottomControlsLayout();
        const bar = bottom.combinedBar;
        if (bar) {
            const leftW = bar.splitX - bar.x;
            const trackX = bar.x + Math.max(90, Math.floor(leftW * 0.45));
            const trackW = Math.max(40, Math.floor(leftW - (trackX - bar.x) - 10));
            const percent = (x - trackX) / Math.max(20, trackW);
            state.sunlight = Math.max(0, Math.min(100, percent * 100));
        }
        return;
    }
    
    // 🟢 [性能优化] 添加节流机制：减少 checkCut 调用频率
    if(state.isCutting) { 
        state.trail.push({x, y}); 
        if(state.trail.length > 8) state.trail.shift();
        
        // 🟢 [性能优化] 进一步优化节流：每 3 帧调用一次 checkCut，并增加移动距离阈值
        // 同时检查移动距离，如果移动距离很小，跳过检测
        if (!state._lastCutPos) {
            state._lastCutPos = { x, y };
        }
        const moveDist = Math.hypot(x - state._lastCutPos.x, y - state._lastCutPos.y);
        const frameSinceLastCut = state.frameCount - (state._lastCutFrame || 0);
        
        // 如果移动距离超过阈值（从5增加到8），或者距离上次检测超过 3 帧（从2增加到3），才执行检测
        if (moveDist > 8 || frameSinceLastCut >= 3) {
            checkCut(x, y);
            state._lastCutPos = { x, y };
            state._lastCutFrame = state.frameCount;
        }
    }
}

/**
 * 处理触摸结束事件
 */
function handleTouchEnd() {
    state.isCutting = false;
    state.isSlidingSun = false;
    state.trail = [];
    state.lastY = null;
    // 🟢 [性能优化] 清理节流相关状态
    state._lastCutPos = null;
    state._lastCutFrame = null;
}

/**
 * 初始化输入处理系统
 */
function initInputHandler() {
    wx.onTouchStart(handleTouchStart);
    wx.onTouchMove(handleTouchMove);
    wx.onTouchEnd(handleTouchEnd);
}

// ✅ [战术卡牌买鸭系统] 点击检测辅助函数
function hitTestShop(x, y) {
    if (!state._shopHitAreas || state._shopHitAreas.length === 0) return null;
    for (const area of state._shopHitAreas) {
        if (x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h) {
            return area;
        }
    }
    return null;
}

module.exports = {
    initInputHandler,
    updateClickableCandidates,
    handleTouchStart,  // 🐵 导出给 Monkey Test 使用
    checkBtn
};
