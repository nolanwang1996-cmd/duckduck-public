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
        // 🟢 [修复] overflowPlants 作为“不可见浮萍计数”，不应在这里用 cap 覆盖
        let count = state.plants.length + (state.overflowPlants || 0);
        
        // 计算密度百分比
        const density = count / cap;
        
        // 🟢 [任务⑮] 进入危险区（>=100%）：触发 DangerState
        if (density >= 1.0) { // 🟢 罚款阈值改为100%：从0.8改为1.0
            if (!state.dangerState) {
                state.dangerState = {
                    active: true,
                    startTime: state.frameCount,
                    warningShown: false
                };
                showMsg("⚠️ 危险！浮萍密度达到100%！");
                vibrate('heavy');
            }
            
            const dangerDuration = (state.frameCount - state.dangerState.startTime) / 60; // 秒
            
            // 持续 5 秒仍 >=100% 才罚款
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
            
            // 持续 10 秒仍 >=100% 才判失败（或进入更重惩罚）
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
            // 密度降回100%以下，解除危险状态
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

// ✅ 启动时不再强制创建 createUserInfoButton（它会触发微信底层 insertTextView/parent not found 崩溃）
// 需要登录时再从大厅入口触发 doLogin
state.scene = 'start';
gotoScreen('lobby');
loadSave();
initAds(); // 🟢 初始化广告
if (state.plants.length < 5) for(let i=0; i<CONF.INIT_PLANTS; i++) state.plants.push(new Plant());
// 🟢 [鸭棚系统] 初始化时创建鸭子，默认放入水面（游戏开始时需要）
if (state.ducks.length === 0) {
    let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS);
    for(let i=0; i<initCount; i++) {
        let duck = new Duck(null, { type: 'normal' });
        duck.onField = true; // 初始化时的鸭子放入水面
        duck.buyPrice = CONF.DUCK_COST || 5;
        state.ducks.push(duck);
    }
}

function loop() {
    if (!ctx) return;
    
    // 🧪 [自动化测试] 测试循环（内嵌版本，无需 require）
    // 从全局存储中获取 testLoop
    try {
        const globalStore = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : (typeof globalThis !== 'undefined' ? globalThis : {}));
        if (globalStore._testFunctions && globalStore._testFunctions.testLoop) {
            globalStore._testFunctions.testLoop();
        }
    } catch (e) {
        // 忽略错误
    }
    
    try {
        // 🟢 [Screen Router] 根据 state.screen 路由到对应的屏幕模块
        switch (state.screen) {
            case 'lobby':
                // 大厅屏幕：只绘制，不更新游戏逻辑
                try {
                    drawLobbyScreen();
                } catch (e) {
                    handleViewError(e, 'drawLobbyScreen');
                }
                requestAnimationFrame(loop);
                return;
                
            case 'game':
                // 游戏屏幕：更新和绘制游戏逻辑
                try {
                    updateGameScreen();
                } catch (e) {
                    handleViewError(e, 'updateGameScreen');
                }
                try {
                    drawGameScreen();
                } catch (e) {
                    handleViewError(e, 'drawGameScreen');
                }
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
                try {
                    updateCollectionScreen();
                    drawCollectionScreen();
                } catch (e) {
                    handleViewError(e, 'collectionScreen');
                }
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
                        // 🟢 [修复] 如果正在游戏中（有进度），不要因为 scene=start 就退回大厅
                        // 检查是否有游戏进度（levelIndex 或 money）
                        const hasProgress = (state.levelIndex !== undefined && state.levelIndex >= 0) || 
                                          (state.money !== undefined && state.money > 0);
                        if (hasProgress && state.screen === 'game') {
                            // 有进度且 screen=game，说明是继续游戏，修复 scene 而不是退回大厅
                            console.warn(`[Screen Router] 检测到游戏进度但 scene=start，修复 scene 为 playing`);
                            state.scene = 'playing';
                            requestAnimationFrame(loop);
                            return;
                        }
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
        handleViewError(error, 'loop');
        // 继续游戏循环
        requestAnimationFrame(loop);
    }
}

// 🟢 [修复视图错误] 统一的视图错误处理函数
function handleViewError(error, context) {
    // 微信小程序的视图错误通常是异步的，不影响游戏逻辑
    const errorMsg = error?.errMsg || error?.message || String(error) || '';
    const errorStr = errorMsg.toLowerCase();
    
    // 检查是否是视图节点相关的错误
    const isViewError = errorStr.includes('not found') || 
                       errorStr.includes('parent') || 
                       errorStr.includes('inserttextview') ||
                       errorStr.includes('updatetextview') ||
                       errorStr.includes('insertimageview') ||
                       errorStr.includes('updateimageview') ||
                       errorStr.includes('systemerror') ||
                       errorStr.includes('appservicesdkscripterror');
    
    if (isViewError) {
        // 忽略视图节点相关的错误，这些是微信小程序底层的问题
        // 只在第一次或每10秒输出一次警告，避免刷屏
        if (!handleViewError._lastLogTime || Date.now() - handleViewError._lastLogTime > 10000) {
            handleViewError._lastLogTime = Date.now();
            // 静默处理，不输出到控制台，避免干扰
            // console.warn(`[Game Loop] 视图节点错误（已忽略）[${context}]:`, errorMsg.substring(0, 100));
        }
        // 返回 true 表示错误已被处理
        return true;
    } else {
        // 其他错误需要记录
        console.error(`[Game Loop] 错误 [${context}]:`, error);
        return false;
    }
}

// 🧪 [自动化测试] 直接在 game.js 中实现，避免 require 问题
(function() {
    // 测试配置
    // 提示：如果控制台无法调用 enableTestMode，可以在这里直接设置 enabled: true 来启用测试
    const TEST_CONFIG = {
        enabled: false,  // true = 启用测试模式，false = 禁用测试模式（已注释，用于真人测试）
        crashDetection: true,
        stateCheckpoints: true,
        logErrors: true,
        maxFrames: 10000,
        checkInterval: 60,
        autoRecover: true,
        // 🐵 Monkey Test 配置
        monkeyTest: {
            enabled: false,  // true = 启用自动点击，false = 禁用（已注释，用于真人测试）
            clickInterval: 30,  // 每30帧点击一次（约0.5秒）
            clickCount: 0,  // 已点击次数
            maxClicks: 1000,  // 最大点击次数（0 = 无限制）
            smartClick: true,  // true = 智能点击（优先点击按钮和可交互元素），false = 完全随机
            avoidEdges: true,  // true = 避免点击屏幕边缘，false = 可以点击边缘
        }
    };
    
    // 测试状态
    let testState = {
        frameCount: 0,
        crashCount: 0,
        lastCheckpoint: null,
        errorLog: [],
        stateHistory: [],
        crashHistory: [],
        // 🐵 Monkey Test 状态
        monkeyTest: {
            lastClickFrame: 0,
            clickHistory: [],
            smartClickAreas: []  // 智能点击区域（按钮、可交互元素等）
        }
    };
    
    // 创建检查点
    function createCheckpoint(name) {
        if (!TEST_CONFIG.stateCheckpoints) return;
        const checkpoint = {
            name,
            frame: state.frameCount || 0,
            timestamp: Date.now(),
            state: {
                screen: state.screen,
                scene: state.scene,
                levelIndex: state.levelIndex,
                money: state.money,
                ducksCount: state.ducks ? state.ducks.length : 0,
                plantsCount: state.plants ? state.plants.length : 0,
            }
        };
        testState.lastCheckpoint = checkpoint;
        testState.stateHistory.push(checkpoint);
        if (testState.stateHistory.length > 100) testState.stateHistory.shift();
    }
    
    // 检测崩溃
    function detectCrash() {
        if (!TEST_CONFIG.crashDetection) return false;
        const issues = [];
        
        if (state.scene === 'playing' && state.screen !== 'game') {
            issues.push(`状态不匹配: scene=playing 但 screen=${state.screen}`);
        }
        if (state.money !== undefined && (isNaN(state.money) || !isFinite(state.money))) {
            issues.push(`money 异常: ${state.money}`);
        }
        if (state.ducks && !Array.isArray(state.ducks)) {
            issues.push(`ducks 不是数组`);
        }
        if (state.plants && !Array.isArray(state.plants)) {
            issues.push(`plants 不是数组`);
        }
        if (state.scene === 'playing' && !state.levelConfig) {
            issues.push(`游戏进行中但 levelConfig 不存在`);
        }
        if (testState.lastCheckpoint) {
            const lastScreen = testState.lastCheckpoint.state.screen;
            const lastScene = testState.lastCheckpoint.state.scene;
            if (lastScreen === 'game' && lastScene === 'playing' && 
                (state.screen !== 'game' || state.scene !== 'playing')) {
                issues.push(`意外的屏幕切换: ${lastScreen}/${lastScene} -> ${state.screen}/${state.scene}`);
            }
        }
        
        if (issues.length > 0) {
            const crashInfo = {
                frame: state.frameCount || 0,
                timestamp: Date.now(),
                issues,
                state: {
                    screen: state.screen,
                    scene: state.scene,
                    levelIndex: state.levelIndex,
                    money: state.money,
                },
                lastCheckpoint: testState.lastCheckpoint
            };
            testState.crashCount++;
            testState.crashHistory.push(crashInfo);
            if (testState.crashHistory.length > 50) testState.crashHistory.shift();
            
            console.error(`[崩溃检测] ❌ 检测到 ${issues.length} 个问题:`, issues);
            console.error(`[崩溃检测] 崩溃信息:`, crashInfo);
            return true;
        }
        return false;
    }
    
    // 自动恢复
    function autoRecover() {
        if (!TEST_CONFIG.autoRecover) return false;
        if (testState.lastCheckpoint) {
            if (state.scene === 'playing' && state.screen !== 'game') {
                console.warn(`[自动恢复] 修复 screen: ${state.screen} -> game`);
                state.screen = 'game';
                return true;
            }
            if (state.screen === 'game' && state.scene !== 'playing' && testState.lastCheckpoint.state.scene === 'playing') {
                console.warn(`[自动恢复] 修复 scene: ${state.scene} -> playing`);
                state.scene = 'playing';
                return true;
            }
        }
        return false;
    }
    
    // 记录错误
    function logError(error, context) {
        if (!TEST_CONFIG.logErrors) return;
        const errorInfo = {
            frame: state.frameCount || 0,
            timestamp: Date.now(),
            error: error.message || String(error),
            stack: error.stack,
            context,
            state: {
                screen: state.screen,
                scene: state.scene,
                levelIndex: state.levelIndex
            }
        };
        testState.errorLog.push(errorInfo);
        if (testState.errorLog.length > 200) testState.errorLog.shift();
        console.error(`[错误日志] ${context}:`, errorInfo);
    }
    
    // 🐵 Monkey Test: 执行自动点击
    function performMonkeyClick() {
        if (!TEST_CONFIG.monkeyTest.enabled) return;
        if (TEST_CONFIG.monkeyTest.maxClicks > 0 && 
            TEST_CONFIG.monkeyTest.clickCount >= TEST_CONFIG.monkeyTest.maxClicks) {
            console.log(`[Monkey Test] ✅ 达到最大点击次数 ${TEST_CONFIG.monkeyTest.maxClicks}，停止点击`);
            TEST_CONFIG.monkeyTest.enabled = false;
            return;
        }
        
        const { screenWidth, screenHeight } = require('./js/env.js');
        let x, y;
        
        // 智能点击：优先点击按钮和可交互元素
        if (TEST_CONFIG.monkeyTest.smartClick && testState.monkeyTest.smartClickAreas.length > 0) {
            // 80% 概率点击智能区域，20% 概率随机点击
            if (Math.random() < 0.8) {
                const area = testState.monkeyTest.smartClickAreas[
                    Math.floor(Math.random() * testState.monkeyTest.smartClickAreas.length)
                ];
                // 在区域内随机点击
                x = area.x + Math.random() * area.w;
                y = area.y + Math.random() * area.h;
            } else {
                // 随机点击
                const margin = TEST_CONFIG.monkeyTest.avoidEdges ? 50 : 0;
                x = margin + Math.random() * (screenWidth - margin * 2);
                y = margin + Math.random() * (screenHeight - margin * 2);
            }
        } else {
            // 完全随机点击
            const margin = TEST_CONFIG.monkeyTest.avoidEdges ? 50 : 0;
            x = margin + Math.random() * (screenWidth - margin * 2);
            y = margin + Math.random() * (screenHeight - margin * 2);
        }
        
        // 模拟触摸事件
        try {
            const inputHandler = require('./js/input_handler.js');
            const handleTouchStart = inputHandler.handleTouchStart;
            
            if (handleTouchStart && typeof handleTouchStart === 'function') {
                // 创建模拟触摸事件
                const mockEvent = {
                    touches: [{
                        clientX: x,
                        clientY: y
                    }]
                };
                
                handleTouchStart(mockEvent);
                
                // 记录点击
                TEST_CONFIG.monkeyTest.clickCount++;
                testState.monkeyTest.lastClickFrame = testState.frameCount;
                testState.monkeyTest.clickHistory.push({
                    frame: testState.frameCount,
                    x: Math.round(x),
                    y: Math.round(y),
                    timestamp: Date.now()
                });
                
                // 限制历史记录长度
                if (testState.monkeyTest.clickHistory.length > 100) {
                    testState.monkeyTest.clickHistory.shift();
                }
                
                if (TEST_CONFIG.monkeyTest.clickCount % 50 === 0) {
                    console.log(`[Monkey Test] 🐵 已点击 ${TEST_CONFIG.monkeyTest.clickCount} 次`);
                }
            } else {
                // 只在第一次失败时警告，避免刷屏
                if (TEST_CONFIG.monkeyTest.clickCount === 0) {
                    console.warn('[Monkey Test] ⚠️ 无法获取 handleTouchStart 函数，请检查 input_handler.js 是否已导出');
                }
            }
        } catch (e) {
            logError(e, 'monkey click');
        }
    }
    
    // 🐵 Monkey Test: 更新智能点击区域
    function updateSmartClickAreas() {
        if (!TEST_CONFIG.monkeyTest.smartClick) return;
        
        testState.monkeyTest.smartClickAreas = [];
        
        try {
            const { getRightIconLayout, getBottomControlsLayout, getTopHudLayout } = require('./js/ui_layout.js');
            
            // 右侧按钮
            if (state.screen === 'game' && state.scene === 'playing') {
                const icons = getRightIconLayout();
                if (icons.barn) testState.monkeyTest.smartClickAreas.push(icons.barn);
                if (icons.shop) testState.monkeyTest.smartClickAreas.push(icons.shop);
                if (icons.quest) testState.monkeyTest.smartClickAreas.push(icons.quest);
                if (icons.settings) testState.monkeyTest.smartClickAreas.push(icons.settings);
                
                // 底部控制栏
                const bottom = getBottomControlsLayout();
                if (bottom.combinedBar) {
                    testState.monkeyTest.smartClickAreas.push({
                        x: bottom.combinedBar.x,
                        y: bottom.combinedBar.y,
                        w: bottom.combinedBar.w,
                        h: bottom.combinedBar.h
                    });
                }
            }
            
            // 大厅按钮
            if (state.screen === 'lobby') {
                const { getStartLayout } = require('./js/ui_layout.js');
                const start = getStartLayout();
                if (start.startButton) {
                    testState.monkeyTest.smartClickAreas.push(start.startButton);
                }
            }
        } catch (e) {
            // 忽略错误
        }
    }
    
    // 测试主循环
    function testLoop() {
        if (!TEST_CONFIG.enabled) return;
        testState.frameCount++;
        
        // 🐵 Monkey Test: 执行自动点击
        if (testState.frameCount - testState.monkeyTest.lastClickFrame >= TEST_CONFIG.monkeyTest.clickInterval) {
            performMonkeyClick();
        }
        
        // 🐵 Monkey Test: 更新智能点击区域（每10帧更新一次）
        if (testState.frameCount % 10 === 0) {
            updateSmartClickAreas();
        }
        
        if (testState.frameCount % TEST_CONFIG.checkInterval === 0) {
            createCheckpoint(`frame_${testState.frameCount}`);
            if (detectCrash()) {
                if (autoRecover()) {
                    console.log(`[自动恢复] ✅ 已尝试恢复，继续测试`);
                }
            }
        }
        
        if (testState.frameCount >= TEST_CONFIG.maxFrames) {
            console.log(`[测试完成] 达到最大帧数 ${TEST_CONFIG.maxFrames}`);
            TEST_CONFIG.enabled = false;
        }
    }
    
    // 生成报告
    function generateTestReport() {
        const report = {
            totalFrames: testState.frameCount,
            crashCount: testState.crashCount,
            errorCount: testState.errorLog.length,
            crashes: testState.crashHistory.slice(-10),
            errors: testState.errorLog.slice(-20),
            checkpoints: testState.stateHistory.slice(-20),
            // 🐵 Monkey Test 报告
            monkeyTest: {
                enabled: TEST_CONFIG.monkeyTest.enabled,
                clickCount: TEST_CONFIG.monkeyTest.clickCount,
                lastClickFrame: testState.monkeyTest.lastClickFrame,
                recentClicks: testState.monkeyTest.clickHistory.slice(-20)
            }
        };
        
        // 格式化输出测试报告
        console.log('\n═══════════════════════════════════════════════════════');
        console.log('📊 测试报告');
        console.log('═══════════════════════════════════════════════════════');
        console.log(`运行帧数: ${report.totalFrames}`);
        console.log(`崩溃次数: ${report.crashCount}`);
        console.log(`错误数量: ${report.errorCount}`);
        console.log(`最后检查点: ${testState.lastCheckpoint ? JSON.stringify(testState.lastCheckpoint) : '无'}`);
        console.log('\n🐵 Monkey Test:');
        console.log(`  启用状态: ${report.monkeyTest.enabled ? '✅' : '❌'}`);
        console.log(`  点击次数: ${report.monkeyTest.clickCount}`);
        console.log(`  最后点击帧: ${report.monkeyTest.lastClickFrame || '无'}`);
        
        if (report.errors.length > 0) {
            console.log('\n最近错误 (前10条):');
            report.errors.slice(0, 10).forEach((err, i) => {
                console.log(`  ${i + 1}. ${err.message || err.error || JSON.stringify(err)}`);
            });
        }
        
        if (report.crashes.length > 0) {
            console.log('\n最近崩溃 (前5条):');
            report.crashes.slice(0, 5).forEach((crash, i) => {
                console.log(`  ${i + 1}. 帧 ${crash.frame || '?'}: ${crash.reason || crash.message || '未知原因'}`);
            });
        }
        
        console.log('═══════════════════════════════════════════════════════\n');
        
        return report;
    }
    
    // 重置测试
    function resetTest() {
        testState = {
            frameCount: 0,
            crashCount: 0,
            lastCheckpoint: null,
            errorLog: [],
            stateHistory: [],
            crashHistory: [],
        };
        console.log(`[测试] ✅ 测试状态已重置`);
    }
    
    // 启用测试模式
    function enableTestMode(config) {
        Object.assign(TEST_CONFIG, config || {});
        TEST_CONFIG.enabled = true;
        resetTest();
        console.log(`[测试] ✅ 已启用测试模式`, TEST_CONFIG);
        console.log(`[测试] 功能：自动检测崩溃、记录错误、创建检查点`);
    }
    
    // 禁用测试模式
    function disableTestMode() {
        TEST_CONFIG.enabled = false;
        TEST_CONFIG.monkeyTest.enabled = false;
        const report = generateTestReport();
        console.log(`[测试] ✅ 已禁用测试模式`, report);
    }
    
    // 🐵 Monkey Test: 启用/禁用自动点击
    function setMonkeyTest(enabled, config) {
        TEST_CONFIG.monkeyTest.enabled = enabled;
        if (config) {
            Object.assign(TEST_CONFIG.monkeyTest, config);
        }
        if (enabled) {
            console.log(`[Monkey Test] 🐵 已启用自动点击`, TEST_CONFIG.monkeyTest);
        } else {
            console.log(`[Monkey Test] 🐵 已禁用自动点击`);
        }
    }
    
    // 直接导出到 wx 对象（微信小程序环境）
    if (typeof wx !== 'undefined') {
        wx.enableTestMode = enableTestMode;
        wx.disableTestMode = disableTestMode;
        wx.generateTestReport = generateTestReport;
        wx.resetTest = resetTest;
        wx.testLoop = testLoop;
        wx.setMonkeyTest = setMonkeyTest;  // 🐵 Monkey Test 控制
        console.log('[测试] ✅ 已直接导出到 wx 对象（包含 Monkey Test）');
    }
    
    // 也保存到全局对象作为备用
    try {
        const globalStore = typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : (typeof globalThis !== 'undefined' ? globalThis : {}));
        if (globalStore) {
            globalStore._testFunctions = {
                enableTestMode,
                disableTestMode,
                generateTestReport,
                resetTest,
                testLoop,
                setMonkeyTest  // 🐵 Monkey Test 控制
            };
            
            // 也直接导出到全局作用域（方便控制台访问）
            if (typeof window !== 'undefined') {
                window.generateTestReport = generateTestReport;
                window.enableTestMode = enableTestMode;
                window.disableTestMode = disableTestMode;
                window.resetTest = resetTest;
                window.setMonkeyTest = setMonkeyTest;
            }
            if (typeof globalThis !== 'undefined') {
                globalThis.generateTestReport = generateTestReport;
                globalThis.enableTestMode = enableTestMode;
                globalThis.disableTestMode = disableTestMode;
                globalThis.resetTest = resetTest;
                globalThis.setMonkeyTest = setMonkeyTest;
            }
        }
    } catch (e) {
        console.error('[测试] 导出失败:', e);
    }
    
    console.log('[测试] ✅ 测试系统已初始化（内嵌版本，无需 require）');
    console.log('[测试] 🐵 Monkey Test 已启用，将自动随机点击屏幕');
    console.log('[测试] 📊 查看报告：在控制台输入以下任一命令：');
    console.log('[测试]   - wx.generateTestReport()');
    console.log('[测试]   - window.generateTestReport()');
    console.log('[测试]   - window._testFunctions.generateTestReport()');
    
    // 自动在测试结束时输出报告（如果达到最大帧数）
    const originalTestLoop = testLoop;
    testLoop = function() {
        originalTestLoop();
        // 如果达到最大帧数，自动输出报告
        if (TEST_CONFIG.maxFrames > 0 && testState.frameCount >= TEST_CONFIG.maxFrames) {
            if (!testState._reportGenerated) {
                testState._reportGenerated = true;
                console.log('\n[测试] ⏰ 测试达到最大帧数，自动生成报告：');
                generateTestReport();
            }
        }
    };
    
    // 🟢 延迟导出，确保所有全局对象都已准备好
    setTimeout(function() {
        // 再次尝试导出到所有可能的全局对象
        const functions = {
            enableTestMode,
            disableTestMode,
            generateTestReport,
            resetTest,
            testLoop,
            setMonkeyTest
        };
        
        // 导出到 wx
        if (typeof wx !== 'undefined') {
            Object.assign(wx, functions);
        }
        
        // 导出到 window
        if (typeof window !== 'undefined') {
            Object.assign(window, functions);
            window._testFunctions = functions;
        }
        
        // 导出到 globalThis
        if (typeof globalThis !== 'undefined') {
            Object.assign(globalThis, functions);
            globalThis._testFunctions = functions;
        }
        
        // 导出到 global
        if (typeof global !== 'undefined') {
            Object.assign(global, functions);
            global._testFunctions = functions;
        }
        
        console.log('[测试] ✅ 延迟导出完成，函数已确保可访问');
    }, 500);
})();

// 🧪 [自动化测试] 导出函数到全局（必须在顶层，不能放在 IIFE 中）
// 使用轮询方式确保函数被正确导出（微信小程序控制台作用域特殊）
(function exportTestFunctions() {
    function tryExport() {
        // 尝试从多个位置获取测试函数
        const sources = [];
        if (typeof window !== 'undefined' && window._testFunctions) {
            sources.push(window._testFunctions);
        }
        if (typeof globalThis !== 'undefined' && globalThis._testFunctions) {
            sources.push(globalThis._testFunctions);
        }
        if (typeof global !== 'undefined' && global._testFunctions) {
            sources.push(global._testFunctions);
        }
        
        if (sources.length > 0) {
            const testFunctions = sources[0]; // 使用第一个可用的源
            
            // 导出到 wx 对象
            if (typeof wx !== 'undefined') {
                wx.enableTestMode = testFunctions.enableTestMode;
                wx.disableTestMode = testFunctions.disableTestMode;
                wx.generateTestReport = testFunctions.generateTestReport;
                wx.resetTest = testFunctions.resetTest;
                wx.testLoop = testFunctions.testLoop;
                wx.setMonkeyTest = testFunctions.setMonkeyTest;
            }
            
            // 也导出到全局作用域（尝试多种方式）
            try {
                if (typeof window !== 'undefined') {
                    window.generateTestReport = testFunctions.generateTestReport;
                    window.enableTestMode = testFunctions.enableTestMode;
                    window.disableTestMode = testFunctions.disableTestMode;
                    window.resetTest = testFunctions.resetTest;
                    window.setMonkeyTest = testFunctions.setMonkeyTest;
                }
            } catch (e) {
                console.warn('[测试] window 导出失败:', e);
            }
            
            try {
                if (typeof globalThis !== 'undefined') {
                    globalThis.generateTestReport = testFunctions.generateTestReport;
                    globalThis.enableTestMode = testFunctions.enableTestMode;
                    globalThis.disableTestMode = testFunctions.disableTestMode;
                    globalThis.resetTest = testFunctions.resetTest;
                    globalThis.setMonkeyTest = testFunctions.setMonkeyTest;
                }
            } catch (e) {
                console.warn('[测试] globalThis 导出失败:', e);
            }
            
            try {
                if (typeof global !== 'undefined') {
                    global.generateTestReport = testFunctions.generateTestReport;
                    global.enableTestMode = testFunctions.enableTestMode;
                    global.disableTestMode = testFunctions.disableTestMode;
                    global.resetTest = testFunctions.resetTest;
                    global.setMonkeyTest = testFunctions.setMonkeyTest;
                }
            } catch (e) {
                console.warn('[测试] global 导出失败:', e);
            }
            
            console.log('[测试] ✅ 测试函数已导出到全局作用域');
            console.log('[测试] 📊 查看报告：wx.generateTestReport() 或 window.generateTestReport()');
            return true;
        }
        return false;
    }
    
    // 立即尝试一次
    if (tryExport()) {
        return;
    }
    
    // 如果失败，延迟重试（最多重试20次，每次间隔100ms）
    let retryCount = 0;
    const maxRetries = 20;
    const retryInterval = 100;
    
    const retry = function() {
        if (tryExport()) {
            return; // 成功，停止重试
        }
        
        retryCount++;
        if (retryCount < maxRetries) {
            setTimeout(retry, retryInterval);
        } else {
            console.warn('[测试] ⚠️ 测试函数导出失败，请刷新页面重试');
            console.warn('[测试] 💡 如果问题持续，请检查控制台是否有错误信息');
        }
    };
    
    setTimeout(retry, retryInterval);
})();

// 🟢 [批次5-1] 触摸事件处理已移至 js/input_handler.js
// 所有触摸事件处理逻辑都在 input_handler.js 中实现

// 启动游戏循环
requestAnimationFrame(loop);
