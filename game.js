/**
 * 🦆 鸭鸭浮萍大作战 - v105.0
 * 修复：背包按钮点击错位问题
 */

const { screenWidth, screenHeight, topOffset, ctx, sysInfo } = require('./js/env.js');
const { CONF } = require('./js/config.js');
const { IMG, AUDIO, getPondBackgroundImage: getPondBg } = require('./js/resources.js');
const { vibrate, drawBackgroundCover, drawText } = require('./js/utils.js');
const { state, spawnPlants, spawnParticle, spawnFloatText, showMsg, Duck, Plant, Particle, Drifter, Dog } = require('./js/model.js');
const { loadSave, saveGame, resetGame, hardReset, uploadScore, fetchRank, checkLevelUp, checkLevelComplete, buyItem, checkCut, sellRoastDucks, doLogin, syncToGlobalRank, updateEcosystem, openFeedback, openGameClub, sellAllProducts, dismissDog, sellItem, initLevel, useItem, checkEmergency, triggerMonsterDrop, initAds, showRescueAd, showNightSkipAd, checkEcologicalCrisis, updateDecaySystem, updateMarketSystem, interactWithDog, updateCutscene, moveDuckToField, moveDuckToBarn, sellDuck, applyLevelConfig, gotoNextLevel, updateQuestProgress, updateEventSystem, processEventEffects, checkWin, onLevelWin, enterLevel, saveProgress, applyPondStateEffects } = require('./js/logic.js');
const { drawUI, drawTutorial, drawShop, drawTrail, drawNotifications, drawGameOver, drawLevelUp, drawStart, drawPause, drawRankPopup, drawGuidePopup, drawRoastPopup, drawStoryPopup, drawWarehousePopup, drawLivestockPopup, drawBagPopup, drawDogPopup, drawCutscene, drawDogBowl, drawDogPopupEnhanced, drawBarnPopup, drawDuckTypeSelectPopup, drawResearchPopup, drawDebugPanel, drawTutorialTip, drawDexPopup, drawQuestsPopup, drawLeaderboardPopup, drawSupplyPanel } = require('./js/render.js');
const { drawLobbyScreen } = require('./js/screens/lobby_screen.js');
const { updateGameScreen, drawGameScreen } = require('./js/screens/game_screen.js');
const { updateCollectionScreen, drawCollectionScreen } = require('./js/screens/collection_screen.js');
const { updateWeatherUI, drawWeatherUI } = require('./js/ui_weather.js');
const { getTopHudLayout, getRightIconLayout, getBottomControlsLayout, getPopupLayout, getBagGridLayout, getShopLayout, getRankLayout, getPausedLayout, getDogPopupLayout, getWarehouseLayout, getStartLayout, getLevelUpLayout, getStoryLayout, getGuideLayout, getGameOverLayout } = require('./js/ui_layout.js');
const { initInputHandler, updateClickableCandidates } = require('./js/input_handler.js');
const { gotoScreen } = require('./js/screen_router.js');

/**
 * 🟢 [关卡系统落地] 更新浮萍增长和爆仓罚款系统
 */
function updateDuckweedSystem() {
    // 🟢 [池塘状态效果] 应用环境状态效果
    const effects = applyPondStateEffects();
    
    // 1) 浮萍增长（每帧累积 -> 生成）
    if (!state.duckweedGrowthAcc) state.duckweedGrowthAcc = 0;
    // 应用浮萍生长倍率
    let baseGrowthPerSec = state.levelDuckweedGrowthPerSec || 0;
    let adjustedGrowthPerSec = baseGrowthPerSec * (effects.duckweedGrowthMul || 1.0);
    let growthPerFrame = adjustedGrowthPerSec / 60;
    state.duckweedGrowthAcc += growthPerFrame;
    let k = Math.floor(state.duckweedGrowthAcc);
    // 🟢 [性能优化] 限制单帧最大生成数量，防止卡顿期间累积过多
    // 🟢 [修复第5关卡顿] 降低单帧最大生成数量，并限制累积器上限
    const MAX_SPAWN_PER_FRAME = 20;  // 每帧最多生成20个（从50降低），避免一次性生成太多
    const MAX_ACCUMULATOR = 100;     // 累积器上限，防止卡顿期间无限累积
    if (state.duckweedGrowthAcc > MAX_ACCUMULATOR) {
        state.duckweedGrowthAcc = MAX_ACCUMULATOR; // 限制累积器上限
    }
    if (k > 0) {
        let actualSpawn = Math.min(k, MAX_SPAWN_PER_FRAME);
        spawnPlants(actualSpawn);
        state.duckweedGrowthAcc -= actualSpawn;  // 只减去实际生成的，剩余的保留到下一帧
    }
    
    // 🟢 [任务⑮] 爆仓机制改为两段：危险区警告 + 持续罚款
    if (state.frameCount % 60 === 0) {
        // 🟢 [修复] 确保 cap 与 densityCap 一致
        let cap = state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 200)
                                    : (CONF.DENSITY_CAP || 200);
        let count = state.plants.length;
        state.overflowPlants = Math.max(0, count - cap);
        
        // 计算密度百分比
        const density = count / cap;
        
        // 🟢 [任务⑮] 进入危险区（>80%）：触发 DangerState
        if (density > 0.8) {
            if (!state.dangerState) {
                state.dangerState = {
                    active: true,
                    startTime: state.frameCount,
                    warningShown: false
                };
                showMsg("⚠️ 危险！浮萍密度超过80%！");
                vibrate('heavy');
            }
            
            const dangerDuration = (state.frameCount - state.dangerState.startTime) / 60; // 秒
            
            // 持续 5 秒仍 >80% 才罚款
            if (dangerDuration >= 5 && state.frameCount % 60 === 0) {
                let fine = state.levelOverflowFinePerSec || 0;
                if (fine > 0 && state.money >= fine) {
                    state.money -= fine;
                    // 🟢 [批次24] 统计爆仓罚款次数
                    if (state.levelStats) {
                        state.levelStats.overflowFines = (state.levelStats.overflowFines || 0) + 1;
                    }
                    vibrate('medium');
                    spawnFloatText(`爆仓 -${fine.toFixed(2)}`, screenWidth/2, screenHeight/2 - 50, 30, '#F44336');
                    if (!state.dangerState.warningShown) {
                        showMsg("⚠️ 持续爆仓！正在罚款！");
                        state.dangerState.warningShown = true;
                    }
                }
            }
            
            // 持续 10 秒仍 >80% 才判失败（或进入更重惩罚）
            if (dangerDuration >= 10) {
                // 进入严重惩罚阶段
                if (!state.dangerState.critical) {
                    state.dangerState.critical = true;
                    showMsg("🚨 严重爆仓！请立即清理！");
                    vibrate('heavy');
                }
                // 可以在这里添加更重的惩罚，比如每2秒罚款一次
            }
        } else {
            // 密度降回80%以下，解除危险状态
            if (state.dangerState) {
                state.dangerState = null;
                showMsg("✅ 危险解除！");
            }
        }
    }
}

// 🟢 [资源重构] 根据 env 选择水面底图（使用统一的云端背景函数）
function getPondBackgroundImage() {
    const env = state.env || {};
    const bg = getPondBg(env);
    return bg || IMG.bg; // 回退
}

// 🟢 [鱼塘背景&天气] 绘制天气叠加层（不影响 UI）
function drawWeatherOverlay() {
    const env = state.env || {};
    let overlay = null;
    if (env.weather === 'rain') overlay = IMG.overlay_rain;
    else if (env.weather === 'cold') overlay = IMG.overlay_snow;
    else if (env.weather === 'fog') overlay = IMG.overlay_fog;
    else if (env.weather === 'heat') overlay = IMG.overlay_heat;
    if (!overlay || !overlay.complete) return;

    ctx.save();
    // 🟢 [资源重构] 按需求设置透明度：fog 0.35, heat 0.18, 其他 0.25
    let alpha = 0.25; // 默认
    if (env.weather === 'fog') alpha = 0.35;
    else if (env.weather === 'heat') alpha = 0.18;
    ctx.globalAlpha = alpha;

    // 简单滚动，避免静态“贴图感”
    const w = screenWidth;
    const h = screenHeight;
    const speed = (env.weather === 'rain') ? 3 : (env.weather === 'cold') ? 1 : 0.6;
    const offY = Math.floor((state.frameCount * speed) % h);

    // 平铺两张
    try {
        ctx.drawImage(overlay, 0, -offY, w, h);
        ctx.drawImage(overlay, 0, h - offY, w, h);
    } catch (e) {
        // 忽略绘制异常
    }
    ctx.globalAlpha = 1;
    ctx.restore();
}

/**
 * 🟢 [关卡系统落地] 更新昼夜循环
 */
function updateDayNight() {
    if (state.levelClimate && state.levelClimate.nightCycle) {
        state.nightCycleTimer++;
        let cycle = state.nightCycleDuration || 3600;  // 60秒 = 3600帧
        let ratio = state.levelClimate.nightRatio || 0.35;
        let pos = state.nightCycleTimer % cycle;
        let newIsNight = pos >= cycle * (1 - ratio);
        // 只在切换时更新，避免频繁设置
        if (newIsNight !== state.isNight) {
            state.isNight = newIsNight;
            // 🟢 [环境系统] 同步更新 env.timeOfDay
            if (state.env) {
                state.env.timeOfDay = newIsNight ? 'night' : 'day';
            }
        }
    } else {
        state.isNight = false;
        state.wasNight = false;  // 重置切换标志
        // 🟢 [环境系统] 同步更新 env.timeOfDay
        if (state.env) {
            state.env.timeOfDay = 'day';
        }
    }
}

// 🟢 [修复窗口抖动] 只在初始化时设置一次sharedCanvas尺寸，避免每帧重新计算
let openDataContext = wx.getOpenDataContext();
let sharedCanvas = openDataContext.canvas;
const ratio = sysInfo.pixelRatio || 1;
// 只在初始化时设置，不要在主循环中重复设置
if (!sharedCanvas._initialized) {
    sharedCanvas.width = (screenWidth - 40) * ratio;
    sharedCanvas.height = (screenHeight * 0.6 - 190) * ratio;
    sharedCanvas._initialized = true;
}

function triggerBtnAnim(key) {
    if (state.btnScales) { state.btnScales[key] = 0.85; }
}

function getStartBtnRect() {
    let logoH = 160; let logoY = topOffset + 20; 
    let pW = screenWidth * 0.85; let pH = pW * 1.3; let pY = logoY + logoH + 20; 
    let btnW = 180; let btnH = 54; 
    let btnX = (screenWidth - btnW) / 2; 
    let btnY = pY + pH * 0.40;
    return { 
        left: Math.floor(btnX), 
        top: Math.floor(btnY), 
        width: Math.floor(btnW), 
        height: Math.floor(btnH), 
        backgroundColor: 'rgba(0,0,0,0)' 
    };
}

// 🟢 [批次5-1] 初始化输入处理系统
initInputHandler();

// 🟢 [弹窗系统重构] 返回键处理
if (typeof wx !== 'undefined' && wx.onBackButton) {
    wx.onBackButton(() => {
        const modalManager = require('./js/ui/modal_manager.js');
        if (modalManager.isOpen()) {
            // 有弹窗时关闭弹窗
            modalManager.pop();
            AUDIO.play('btn');
        } else if (state.screen === 'game' && state.scene === 'playing') {
            // 游戏中打开暂停菜单
            modalManager.push('pause');
            AUDIO.play('btn');
        } else if (state.screen === 'game') {
            // 其他游戏状态返回大厅
            gotoScreen('lobby');
            AUDIO.play('btn');
        }
    });
}

// 🟢 [鸭棚系统] 导出方法到全局，方便控制台测试
if (typeof wx !== 'undefined') {
    wx.moveDuckToField = moveDuckToField;
    wx.moveDuckToBarn = moveDuckToBarn;
    wx.sellDuck = sellDuck;
    console.log('[鸭棚系统] 方法已导出到全局：wx.moveDuckToField(duckId), wx.moveDuckToBarn(duckId), wx.sellDuck(duckId)');
}

// 🟢 [修复黑屏] 确保初始状态正确
state.screen = 'lobby';
state.scene = 'start';

doLogin(getStartBtnRect(), () => {
    // 🟢 [大厅重做] 默认进入大厅
    state.scene = 'start';
    gotoScreen('lobby');
    loadSave();
    initAds(); // 🟢 初始化广告
    if (state.plants.length < 5) for(let i=0; i<CONF.INIT_PLANTS; i++) state.plants.push(new Plant());
    // 🟢 [鸭棚系统] 初始化时创建鸭子，默认放入水面（游戏开始时需要）
    if (state.ducks.length === 0) {
        let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS);
        for(let i=0; i<initCount; i++) {
            let duck = new Duck(null, { type: 'cleaner' }); // 🟢 [资源重构] 默认生成新鸭（避免"看起来没换"）
            duck.onField = true; // 初始化时的鸭子放入水面
            duck.buyPrice = CONF.DUCK_COST || 5;
            state.ducks.push(duck);
        }
    }
});

// 🟢 [修复黑屏] 如果用户已登录，立即执行初始化
if (state.avatarUrl) {
    state.scene = 'start';
    gotoScreen('lobby');
    loadSave();
    initAds();
    if (state.plants.length < 5) for(let i=0; i<CONF.INIT_PLANTS; i++) state.plants.push(new Plant());
    if (state.ducks.length === 0) {
        let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS);
        for(let i=0; i<initCount; i++) {
            let duck = new Duck(null, { type: 'cleaner' });
            duck.onField = true;
            duck.buyPrice = CONF.DUCK_COST || 5;
            state.ducks.push(duck);
        }
    }
}

function loop() {
    if (!ctx) return;
    
    try {
        // 🟢 [Screen Router] 根据 state.screen 路由到对应的屏幕模块
        switch (state.screen) {
            case 'lobby':
                // 大厅屏幕：只绘制，不更新游戏逻辑
                drawLobbyScreen();
                requestAnimationFrame(loop);
                return;
                
            case 'game':
                // 游戏屏幕：更新和绘制游戏逻辑
                updateGameScreen();
                drawGameScreen();
                // 检查游戏结束
                if (state.money < 0 && state.scene !== 'gameover') {
                    state.scene = 'gameover';
                    uploadScore();
                    vibrate('heavy');
                }
                requestAnimationFrame(loop);
                return;
                
            case 'collection':
                // 图鉴屏幕：更新和绘制图鉴
                updateCollectionScreen();
                drawCollectionScreen();
                requestAnimationFrame(loop);
                return;
                
            default:
                // 🛑 [修复登录状态] 如果登录未完成，不要自动切换屏幕，避免误触发
                if (!state.avatarUrl && state.screen === undefined) {
                    // 登录未完成且屏幕未初始化，等待登录完成
                    console.log(`[Screen Router] 等待登录完成，当前屏幕: ${state.screen}`);
                    requestAnimationFrame(loop);
                    return;
                }
                // 🟢 [修复] 如果正在游戏中，不要因为screen异常就退回大厅，尝试修复screen状态
                if (state.scene === 'playing' && state.screen !== 'game') {
                    console.warn(`[Screen Router] 检测到游戏进行中但screen异常: ${state.screen}，尝试修复为game`);
                    state.screen = 'game';
                    requestAnimationFrame(loop);
                    return;
                }
                // 🟢 [修复] 如果 screen 是 undefined 或 null，尝试从 scene 推断
                if (!state.screen || state.screen === 'undefined' || state.screen === 'null') {
                    if (state.scene === 'playing') {
                        console.warn(`[Screen Router] screen 无效但 scene=playing，修复为 game`);
                        state.screen = 'game';
                        requestAnimationFrame(loop);
                        return;
                    } else if (state.scene === 'start' || !state.scene) {
                        console.warn(`[Screen Router] screen 无效且 scene=start，修复为 lobby`);
                        state.screen = 'lobby';
                        requestAnimationFrame(loop);
                        return;
                    }
                }
                // 默认回到大厅（只有在确实无法修复时才退回）
                console.warn(`[Screen Router] 未知的屏幕类型: ${state.screen}，scene: ${state.scene}，切换到大厅`);
                gotoScreen('lobby');
                requestAnimationFrame(loop);
                return;
        }
    } catch (error) {
        // 🟢 [修复视图错误] 捕获绘制错误，避免崩溃
        // 微信小程序的视图错误通常是异步的，不影响游戏逻辑
        if (error && error.errMsg && (error.errMsg.includes('not found') || error.errMsg.includes('parent'))) {
            // 忽略视图节点相关的错误，这些是微信小程序底层的问题
            console.warn('[Game Loop] 视图节点错误（已忽略）:', error.errMsg);
        } else {
            // 其他错误需要记录
            console.error('[Game Loop] 绘制错误:', error);
        }
        // 继续游戏循环
        requestAnimationFrame(loop);
    }
}

// 🟢 [批次5-1] 触摸事件处理已移至 js/input_handler.js
// 所有触摸事件处理逻辑都在 input_handler.js 中实现

// 启动游戏循环
requestAnimationFrame(loop);
