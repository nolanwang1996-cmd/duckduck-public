/**
 * 🎮 游戏屏幕
 * 处理游戏主循环的更新和渲染逻辑
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { CONF } = require('../config.js');
const { IMG, AUDIO } = require('../resources.js');
const { drawText, drawBackgroundCover } = require('../utils.js');
const { state, spawnParticle, spawnFloatText, showMsg, Plant, Drifter } = require('../model.js');
const { 
    saveGame, updateEcosystem, checkEmergency, checkEcologicalCrisis, 
    updateDecaySystem, updateMarketSystem, checkLevelComplete,
    updateQuestProgress, updateEventSystem, processEventEffects,
    updateCutscene
} = require('../logic.js');
const { 
    drawUI, drawTutorial, drawShop, drawTrail, drawNotifications, 
    drawGameOver, drawLevelUp, drawPause, drawStoryPopup,
    drawWarehousePopup, drawLivestockPopup, drawBagPopup, drawDogPopupEnhanced,
    drawBarnPopup, drawDuckTypeSelectPopup, drawResearchPopup, drawDebugPanel,
    drawDexPopup, drawQuestsPopup, drawLeaderboardPopup,
    drawCutscene, drawDogBowl
} = require('../render.js');
const { updateWeatherUI, drawWeatherUI, drawNightOverlay } = require('../ui_weather.js');
const { updateClickableCandidates } = require('../input_handler.js');
const { updateParticles, drawParticles } = require('../particles.js');
const { updateAnimations } = require('../ui_motion.js');
const { drawSupplyModal } = require('../ui/supply_modal.js'); // 🟢 [需求6] 补给系统
const { drawLevelSelectModal } = require('../ui/level_select_modal.js');

/**
 * 获取池塘背景图片
 */
function getPondBackgroundImage() {
    const env = state.env || {};
    if (env.water === 'polluted' && IMG.pond_polluted && IMG.pond_polluted.complete) return IMG.pond_polluted;
    if (env.weather === 'cold' && IMG.pond_frozen && IMG.pond_frozen.complete) return IMG.pond_frozen;
    if (env.weather === 'heat' && IMG.pond_drought && IMG.pond_drought.complete) return IMG.pond_drought;
    if (IMG.pond_normal && IMG.pond_normal.complete) return IMG.pond_normal;
    return IMG.bg;
}

/**
 * 绘制天气叠加层
 */
function drawWeatherOverlay() {
    const env = state.env || {};
    let overlay = null;
    if (env.weather === 'rain') overlay = IMG.overlay_rain;
    else if (env.weather === 'cold') overlay = IMG.overlay_snow;
    else if (env.weather === 'fog') overlay = IMG.overlay_fog;
    else if (env.weather === 'heat') overlay = IMG.overlay_heat;
    if (!overlay || !overlay.complete) return;

    ctx.save();
    let alpha = 0.25;
    if (env.weather === 'fog') alpha = 0.35;
    else if (env.weather === 'heat') alpha = 0.18;
    ctx.globalAlpha = alpha;

    const w = screenWidth;
    const h = screenHeight;
    const speed = (env.weather === 'rain') ? 3 : (env.weather === 'cold') ? 1 : 0.6;
    const offY = Math.floor((state.frameCount * speed) % h);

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
 * 更新浮萍增长和水质污染罚款系统
 */
function updateDuckweedSystem() {
    if (!state.duckweedGrowthAcc) state.duckweedGrowthAcc = 0;
    let growthPerFrame = (state.levelDuckweedGrowthPerSec || 0) / 60;
    state.duckweedGrowthAcc += growthPerFrame;
    let k = Math.floor(state.duckweedGrowthAcc);
    const MAX_SPAWN_PER_FRAME = 20;
    const MAX_ACCUMULATOR = 100;
    if (state.duckweedGrowthAcc > MAX_ACCUMULATOR) {
        state.duckweedGrowthAcc = MAX_ACCUMULATOR;
    }
    if (k > 0) {
        let actualSpawn = Math.min(k, MAX_SPAWN_PER_FRAME);
        const { spawnPlants } = require('../model.js');
        spawnPlants(actualSpawn);
        state.duckweedGrowthAcc -= actualSpawn;
    }
    
    if (state.frameCount % 60 === 0) {
        let cap = state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 200)
                                    : (CONF.DENSITY_CAP || 200);
        let count = state.plants.length;
        state.overflowPlants = Math.max(0, count - cap);
        
        const density = count / cap;
        
        if (density > 0.8) {
            if (!state.dangerState) {
                state.dangerState = {
                    active: true,
                    startTime: state.frameCount,
                    warningShown: false
                };
                showMsg("⚠️ 危险！浮萍密度超过80%！");
                const { vibrate } = require('../utils.js');
                vibrate('heavy');
            }
            
            const dangerDuration = (state.frameCount - state.dangerState.startTime) / 60;
            
            if (dangerDuration >= 5 && state.frameCount % 60 === 0) {
                let fine = state.levelOverflowFinePerSec || 0;
                if (fine > 0 && state.money >= fine) {
                    state.money -= fine;
                    if (state.levelStats) {
                        state.levelStats.overflowFines = (state.levelStats.overflowFines || 0) + 1;
                    }
                    const { vibrate } = require('../utils.js');
                    vibrate('medium');
                    spawnFloatText(`水质污染 -${fine.toFixed(2)}`, screenWidth/2, screenHeight/2 - 50, 30, '#F44336');
                    if (!state.dangerState.warningShown) {
                        showMsg("⚠️ 持续水质污染！正在罚款！");
                        state.dangerState.warningShown = true;
                    }
                }
            }
            
            if (dangerDuration >= 10) {
                if (!state.dangerState.critical) {
                    state.dangerState.critical = true;
                    showMsg("🚨 严重水质污染！请立即清理！");
                    const { vibrate } = require('../utils.js');
                    vibrate('heavy');
                }
            }
        } else {
            if (state.dangerState) {
                state.dangerState = null;
                showMsg("✅ 危险解除！");
            }
        }
    }
}

/**
 * 更新昼夜循环
 */
function updateDayNight() {
    if (state.levelClimate && state.levelClimate.nightCycle) {
        state.nightCycleTimer++;
        let cycle = state.nightCycleDuration || 3600;
        let ratio = state.levelClimate.nightRatio || 0.35;
        let pos = state.nightCycleTimer % cycle;
        let newIsNight = pos >= cycle * (1 - ratio);
        if (newIsNight !== state.isNight) {
            state.isNight = newIsNight;
            if (state.env) {
                state.env.timeOfDay = newIsNight ? 'night' : 'day';
            }
        }
    } else {
        state.isNight = false;
        state.wasNight = false;
        if (state.env) {
            state.env.timeOfDay = 'day';
        }
    }
}

/**
 * 更新游戏逻辑
 */
function updateGameScreen() {
    // 只在 playing 场景且未暂停时更新
    if (state.scene !== 'playing' || state.isPausedForAd) {
        return;
    }
    
    state.frameCount++;
    if (state.emergencyTimer > 0) state.emergencyTimer--;
    
    if (state.frameCount % 1800 === 0) saveGame();
    
    if (state.frameCount % 30 === 0) { AUDIO.checkBGM(state); }
    
    // 更新系统
    updateDuckweedSystem();
    updateDayNight();
    updateWeatherUI();
    updateQuestProgress();
    updateEventSystem();
    processEventEffects();
    updateWeatherUI(); // 再次更新以检测环境变化
    
    // 计算密度
    let normalCount = 0; let lotusCount = 0;
    state.plants.forEach(p => { if (p.isLotus) lotusCount++; else normalCount++; });
    
    const densityCap = (state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 1000)
                                         : (CONF.DENSITY_CAP || 1000));
    const LOTUS_WEIGHT = CONF.LOTUS_WEIGHT || 5;
    
    let effectiveOverflow = Math.min(state.overflowPlants, 2000);
    let visualWeightedCount = (normalCount + effectiveOverflow) + (lotusCount * LOTUS_WEIGHT);
    let visualDensity = visualWeightedCount / densityCap;
    let penaltyDensity = (visualWeightedCount + Math.min(state.overflowPlants, 5000)) / densityCap;
    if (!isFinite(visualDensity)) visualDensity = 0;
    if (!isFinite(penaltyDensity)) penaltyDensity = 0;
    
    // 记录密度历史
    if (!state.densityHistory) state.densityHistory = [];
    if (state.frameCount % 60 === 0) {
        state.densityHistory.push({ density: penaltyDensity, frameCount: state.frameCount });
        let cutoffFrame = state.frameCount - 1800;
        state.densityHistory = state.densityHistory.filter(h => h.frameCount > cutoffFrame);
    }
    
    updateEcosystem(visualDensity);
    checkEmergency();
    checkEcologicalCrisis(penaltyDensity);
    updateDecaySystem();
    updateMarketSystem();
    
    if (state.dog) state.dog.update();
    
    // 浮萍自然繁殖（仅在未使用关卡系统时）
    let isPitchBlack = false;
    if (state.scene === 'playing' && state.levelClimate && state.levelClimate.nightCycle) {
        let cycle = state.nightCycleDuration || 3600;
        let ratio = state.levelClimate.nightRatio || 0.35;
        let pos = state.nightCycleTimer % cycle;
        let isNightNow = pos >= cycle * (1 - ratio);
        if (isNightNow && !state.hasFirefly) isPitchBlack = true;
    }
    
    if (!isPitchBlack && !state.levelConfig) {
        let populationBase = Math.min(800, normalCount);
        let reproductionRate = CONF.REPRODUCTION_RATE || 0.0035;
        let sunPower = CONF.SUN_REPRODUCTION_POWER || 4.0;
        let sunMultiplier = 1 + ((state.sunlight/100) * sunPower);
        let explosionFactor = (visualDensity > 0.8) ? 0.5 : 1.0;
        let finalChance = populationBase * reproductionRate * sunMultiplier * explosionFactor;
        let spawnCount = 0;
        if (finalChance > 1) { 
            spawnCount = Math.floor(finalChance); 
            if (Math.random() < (finalChance - spawnCount)) spawnCount++; 
        } else { 
            if (Math.random() < finalChance) spawnCount = 1; 
        }
        let allowLotus = (CONF.LOTUS_CHANCE > 0);
        for (let k=0; k < Math.min(spawnCount, 5); k++) {
            if (state.plants.length < (CONF.MAX_VISIBLE_COUNT || 1200)) {
                let p = new Plant();
                if (!allowLotus) p.isLotus = false;
                state.plants.push(p);
            } else {
                state.overflowPlants++;
            }
        }
    }
    
    // 漂流物生成
    if (state.levelConfig?.features?.trash && state.frameCount % 150 === 0) {
        state.drifters.push(new Drifter('trash'));
    }
    if (state.levelConfig?.features?.chest && state.frameCount % 1200 === 0) {
        state.drifters.push(new Drifter('chest'));
    }
    
    // 更新漂流物
    state.drifters.forEach(d => {
        d.update();
        if (state.hasBarrier && d.type === 'trash' && !d.isDead) {
            if (d.y > 50 && d.y < 60 && Math.random() < 0.6) {
                d.isDead = true;
                spawnParticle(d.x, d.y, '#9E9E9E');
            }
        }
    });
    
    // 碰撞检测
    if (state.drifters.length > 0 && state.ducks.length > 0) {
        let trashItems = state.drifters.filter(d => !d.isDead && d.type === 'trash').slice(0, 10);
        let fieldDucksForCollision = state.ducks.filter(duck => duck && duck.onField && !duck.isSick).slice(0, 20);
        
        trashItems.forEach(d => {
            fieldDucksForCollision.forEach(duck => {
                if (!d.isDead && Math.hypot(d.x - duck.x, d.y - duck.y) < 40) {
                    duck.isSick = true;
                    d.isDead = true;
                    spawnFloatText("生病了!", duck.x, duck.y, 20, 'red');
                    const { vibrate } = require('../utils.js');
                    vibrate('medium');
                }
            });
        });
    }
    
    state.drifters = state.drifters.filter(d => !d.isDead);
    
    // 更新植物
    let plantGrowthSpeed = isPitchBlack ? 0 : 0.01 + ((state.sunlight/100) * 0.1);
    state.plants.forEach(p => p.update(plantGrowthSpeed, visualDensity > 0.2 && visualDensity < 0.8, visualDensity));
    
    checkLevelComplete();
    state.levelTimer++;
    
    // 更新鸭子
    let isFlooded = penaltyDensity >= 1.0;
    let isExtinct = (state.plants.length === 0 && (state.overflowPlants || 0) <= 0);
    state.ducks.forEach(d => { if (d.onField) d.update(isFlooded, isExtinct, visualDensity > 0.6); });
    state.particles.forEach(p => p.update());
    state.plants = state.plants.filter(p => !p.isDead);
    if (state.ducks.length === 0) { AUDIO.stop('quack'); }
    
    // 更新粒子、文本、通知
    state.particles = state.particles.filter(p => p.life > 0);
    state.floatTexts = state.floatTexts.filter(t => { t.y--; t.life--; return t.life>0; });
    state.notifications = state.notifications.filter(n => { n.life--; return n.life>0; });
    if(state.comboTimer>0) state.comboTimer--; else state.combo=0;
}

/**
 * 绘制游戏屏幕
 */
function drawGameScreen() {
    // 更新动画
    updateAnimations();
    
    // 特殊场景处理（这些场景应该在 game screen 中）
    if (state.scene === 'shop') {
        drawBackgroundCover(getPondBackgroundImage());
        state.plants.forEach(p => { if(p.isLotus) p.draw(true); });
        state.ducks.forEach(d => { if (d.onField) d.draw(); });
        drawShop();
        drawWeatherOverlay();
        return;
    }
    
    // 背景（start 场景不应该在 game screen，但保留作为兼容）
    if (state.scene === 'start') {
        // start 场景应该由 lobby screen 处理，这里不应该到达
        drawBackgroundCover(IMG.bg_lobby);
        return;
    }
    
    drawBackgroundCover(getPondBackgroundImage());
    
    // 计算密度（用于绘制）
    let normalCount = 0; let lotusCount = 0;
    state.plants.forEach(p => { if (p.isLotus) lotusCount++; else normalCount++; });
    
    const densityCap = (state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 1000)
                                         : (CONF.DENSITY_CAP || 1000));
    const LOTUS_WEIGHT = CONF.LOTUS_WEIGHT || 5;
    
    let effectiveOverflow = Math.min(state.overflowPlants, 2000);
    let visualWeightedCount = (normalCount + effectiveOverflow) + (lotusCount * LOTUS_WEIGHT);
    let visualDensity = visualWeightedCount / densityCap;
    let penaltyDensity = (visualWeightedCount + Math.min(state.overflowPlants, 5000)) / densityCap;
    if (!isFinite(visualDensity)) visualDensity = 0;
    if (!isFinite(penaltyDensity)) penaltyDensity = 0;
    
    // 绘制夜晚遮罩
    drawNightOverlay();
    
    // 绘制游戏世界（仅在非 start 场景）
    if (state.scene !== 'start') {
        // 植物绘制优化
        let plantCount = state.plants.length;
        let shouldOptimize = plantCount > 800;
        let drawRatio = shouldOptimize ? 0.7 : 1.0;
        let drawOffset = shouldOptimize ? Math.floor((state.frameCount % 10) * (plantCount / 10)) : 0;
        
        if (shouldOptimize) {
            let drawCount = Math.floor(plantCount * drawRatio);
            let startIdx = drawOffset;
            for (let i = 0; i < drawCount; i++) {
                let idx = (startIdx + i) % plantCount;
                let p = state.plants[idx];
                if (p && !p.isDead) {
                    if (!p.isLotus) p.draw(visualDensity);
                }
            }
            state.plants.forEach(p => { if (p.isLotus && !p.isDead) p.draw(visualDensity); });
        } else {
            state.plants.forEach(p => { if (!p.isLotus && !p.isDead) p.draw(visualDensity); });
            state.plants.forEach(p => { if (p.isLotus && !p.isDead) p.draw(visualDensity); });
        }
        
        // 绘制实体
        state.ducks.forEach(d => { if (d.onField) d.draw(); });
        state.drifters.forEach(d => d.draw());
        if (state.dog) state.dog.draw();
        drawDogBowl();
        state.particles.forEach(p => p.draw());
        updateParticles();
        drawParticles();
        state.floatTexts.forEach(t => { 
            drawText(t.text, t.x, t.y, t.size, t.color, { stroke: true, strokeWidth: 3, strokeColor: '#000' }); 
        });
        
        drawTrail();
        drawWeatherOverlay();
        
        // 昼夜效果
        let isPitchBlack = false;
        if (state.scene === 'playing' && state.levelClimate && state.levelClimate.nightCycle) {
            let cycle = state.nightCycleDuration || 3600;
            let ratio = state.levelClimate.nightRatio || 0.35;
            let pos = state.nightCycleTimer % cycle;
            let isNightNow = pos >= cycle * (1 - ratio);
            
            if (isNightNow && !state.wasNight) {
                state.wasNight = true;
                if (state.level === 4 && state.subGoalType === 'night') {
                    state.nightCount = (state.nightCount || 0) + 1;
                    state.subGoalProgress = state.nightCount;
                }
                if (!state.hasFirefly) {
                    let liveDucks = state.ducks.filter(d => d && d.onField);
                    let panicCount = Math.floor(liveDucks.length / 2);
                    for (let i = 0; i < panicCount && i < liveDucks.length; i++) {
                        let j = i + Math.floor(Math.random() * (liveDucks.length - i));
                        [liveDucks[i], liveDucks[j]] = [liveDucks[j], liveDucks[i]];
                    }
                    liveDucks.forEach((d, i) => {
                        d.isPanicked = (i < panicCount);
                    });
                    if (panicCount > 0) {
                        const { vibrate } = require('../utils.js');
                        vibrate('medium');
                        showMsg(`🌑 一半鸭子被吓疯了！(${panicCount}只)`);
                    }
                }
            } else if (!isNightNow && state.wasNight) {
                state.wasNight = false;
                state.ducks.forEach(d => { if (d && d.onField) d.isPanicked = false; });
            }
            
            if (isNightNow) {
                if (!state.hasFirefly) isPitchBlack = true;
                ctx.save();
                ctx.fillStyle = state.hasFirefly ? 'rgba(0, 20, 60, 0.6)' : 'rgba(0, 0, 0, 0.85)';
                ctx.fillRect(0, 0, screenWidth, screenHeight);
                ctx.restore();
            }
        } else {
            state.wasNight = false;
        }
        
        // 更新可点击候选
        updateClickableCandidates();
        
        // 绘制 UI
        drawUI(penaltyDensity);
        drawWeatherUI();
        
        if (state.flyItems) {
            state.flyItems.forEach(c => c.draw());
            if (!state.isPausedForAd) {
                state.flyItems.forEach(c => c.update());
                state.flyItems = state.flyItems.filter(c => c.life > 0);
            }
        }
        
        drawNotifications();
        
        // 🟢 [需求6] 绘制弹窗（使用 ModalManager）
        drawModals();
        
        // 🟢 [弹窗系统重构] 使用 ModalManager 统一处理弹窗
        const modalManager = require('../ui/modal_manager.js');
        const modal = modalManager.top();
        if (modal) {
            switch (modal.type) {
                case 'barn':
                    drawBarnPopup();
                    break;
                case 'warehouse':
                    drawWarehousePopup();
                    break;
                case 'quests':
                    drawQuestsPopup();
                    break;
                case 'pause':
                    drawPause();
                    break;
                case 'settings':
                    drawPause(); // 设置弹窗暂时使用暂停弹窗
                    break;
            }
        }
        
        // 游戏内弹窗（兼容旧系统）
        if (state.tutorialStep > 0) drawTutorial();
        if (state.showLivestock) drawLivestockPopup();
        if (state.showBag) drawBagPopup();
        if (state.showDogMenu) drawDogPopupEnhanced();
        if (state.showDuckTypeSelect) drawDuckTypeSelectPopup();
        if (state.showDex) drawDexPopup();
        if (state.showLeaderboard) drawLeaderboardPopup();
        
        // 特殊状态弹窗
        if (state.showLevelUp) {
            drawLevelUp();
            return;
        }
        if (state.showStory) {
            drawUI(0);
            drawStoryPopup(state.levelInfo.storyTitle || "提示", state.levelInfo.story);
            return;
        }
        if (state.showDebug && CONF.DEBUG) {
            drawUI(0);
            drawDebugPanel();
            return;
        }
    }
    
    // 其他场景（这些场景在 game screen 中处理）
    if (state.scene === 'gameover') {
        drawGameOver();
        return;
    }
    if (state.scene === 'cutscene') {
        updateCutscene();
        drawCutscene();
        return;
    }
    if (state.scene === 'paused') {
        drawPause();
        if (state.showResearch) drawResearchPopup();
        return;
    }
}

/**
 * 绘制所有弹窗（根据 state.modal）
 */
function drawModals() {
    const modal = state.modal;
    if (!modal || !modal.type) return;
    
    switch (modal.type) {
        case 'supply':
            drawSupplyModal();
            break;
        case 'levelSelect':
            drawLevelSelectModal();
            break;
        // 其他弹窗由 render.js 或其他模块处理
        case 'barn':
        case 'warehouse':
        case 'settings':
        case 'quests':
        case 'pause':
            // 这些弹窗由 render.js 处理
            break;
    }
}

module.exports = {
    updateGameScreen,
    drawGameScreen
};
