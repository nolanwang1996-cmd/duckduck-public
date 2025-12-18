/**
 * 🎮 游戏屏幕
 * 处理游戏主循环的更新和渲染逻辑
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { CONF } = require('../config.js');
const { IMG, AUDIO, getPondBackgroundImage: getPondBg } = require('../resources.js');
const { drawText, drawBackgroundCover } = require('../utils.js');
const { state, spawnParticle, spawnFloatText, showMsg, Plant, Drifter, computeDuckEffectiveMultipliers } = require('../model.js');
const { 
    saveGame, updateEcosystem, checkEmergency, checkEcologicalCrisis, 
    updateDecaySystem, updateMarketSystem, checkLevelComplete,
    updateQuestProgress, updateEventSystem, processEventEffects,
    updateCutscene, applyPondStateEffects
} = require('../logic.js');
const { 
    drawUI, drawTutorial, drawShop, drawTrail, drawNotifications, 
    drawGameOver, drawLevelUp, drawPause, drawStoryPopup,
    drawWarehousePopup, drawLivestockPopup, drawBagPopup, drawDogPopupEnhanced,
    drawDuckTypeSelectPopup, drawResearchPopup, drawDebugPanel,
    drawDexPopup, drawQuestsPopup, drawLeaderboardPopup,
    drawCutscene, drawDogBowl
} = require('../render.js');
const { updateWeatherUI, drawWeatherUI, drawNightOverlay } = require('../ui_weather.js');
const { updateClickableCandidates } = require('../input_handler.js');
const { updateParticles, drawParticles } = require('../particles.js');
const { updateAnimations } = require('../ui_motion.js');
const { drawSupplyModal } = require('../ui/supply_modal.js'); // 🟢 [需求6] 补给系统
const { drawLevelSelectModal } = require('../ui/level_select_modal.js');
const { updateEffects, drawEffectsUnder, drawEffectsOver } = require('../effects.js');
const { updateTipsMarquee } = require('../ui_tips.js'); // 🟢 [跑马灯提示] 游戏提示系统

/**
 * 获取池塘背景图片（使用统一的云端背景函数）
 */
function getPondBackgroundImage() {
    const env = state.env || {};
    const bg = getPondBg(env);
    return bg || IMG.bg;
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
    let alpha = 0.30;
    if (env.weather === 'rain') alpha = 0.35;
    if (env.weather === 'cold') alpha = 0.32;
    if (env.weather === 'fog') alpha = 0.45;
    if (env.weather === 'heat') alpha = 0.22;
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
 * 🟢 [供需缺口扣款] 更新饥饿成本系统：计算供需缺口并扣款
 */
function updateHungerCostSystem() {
    // 只在游戏运行中计算
    if (state.scene !== 'playing' || state.isPausedForAd) return;
    
    // 每秒（60帧）计算一次
    if (state.frameCount % 60 !== 0) return;
    
    // 1. 计算需求：所有在场鸭子的总饥饿成本（每秒）
    // 🟢 [性能优化] 使用for循环替代filter
    const ducks = state.ducks || [];
    let totalDemand = 0;
    
    for (let i = 0; i < ducks.length; i++) {
        const duck = ducks[i];
        if (!duck || !duck.onField) continue;
        // 每只鸭子的基础饥饿成本
        let duckHungerCost = duck.hungerCost || 1.0;
        
        // 成长过老惩罚：growth > 80 的鸭 hungerCost * 1.15
        if (duck.growth > 80) {
            duckHungerCost *= 1.15;
        }
        
        // 环境倍率
        const duckTypeCfg = CONF.DUCK_TYPES[duck.duckType || 'normal'];
        const effective = computeDuckEffectiveMultipliers(
            duckTypeCfg,
            state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 },
            duck
        );
        duckHungerCost *= effective.hungerCost;
        
        totalDemand += duckHungerCost;
    }
    
    // 2. 计算供给：当前浮萍数量（作为"可用饲料"）
    const supply = Math.max(0, state.plants.length);
    
    // 🟢 [修复] 只有当浮萍完全耗尽时才扣费
    // 如果屏幕上有浮萍，鸭子应该去吃浮萍，不应该消耗饲料
    // 3. 计算缺口：只有在没有浮萍时才计算缺口
    const deficit = supply === 0 ? totalDemand : 0;
    
    // 4. 关卡倍率：从 levelConfig 读取 hungerCostRate（如果存在）
    const hungerCostRate = state.levelConfig?.hungerCostRate ?? 1.0;
    
    // 5. 单位缺口的饲料价格：从 levelConfig 或常量
    const FEED_UNIT_PRICE = state.levelConfig?.feedUnitPrice ?? 1.2;
    
    // 6. 物品/装备减免（救急饲料等）
    let hungerMul = 1.0;
    
    // 救急饲料：如果生态崩溃且还有救急饲料，暂时减免
    if (state.plants.length === 0 && state.overflowPlants <= 0 && 
        state.inventory && state.inventory.fodder_sos > 0 && 
        state.emergencyTimer > 0) {
        // 救急饲料生效期间，饥饿成本降低 80%
        hungerMul *= 0.2;
    }
    
    // 7. 计算最终扣款：缺口越大扣越多
    const hungerCost = deficit * FEED_UNIT_PRICE * hungerCostRate * hungerMul;
    
    // 8. 记录到 state（方便 HUD/趋势箭头/复盘）
    state.lastHungerCost = hungerCost;
    state.hungerDemand = totalDemand;
    state.hungerSupply = supply;
    state.hungerDeficit = deficit;
    
    // 9. 扣款（如果缺口 > 0）
    if (hungerCost > 0) {
        state.money = Math.max(-999999, state.money - hungerCost);
        
        // 显示扣费提示（每5秒显示一次，避免刷屏）
        if (state.frameCount % 300 === 0 && Math.random() < 0.3) {
            const { spawnFloatText } = require('../model.js');
            spawnFloatText(`饲料 -${hungerCost.toFixed(1)}`, screenWidth/2, screenHeight/2 - 100, 20, '#F44336');
        }
    }
}

/**
 * 更新浮萍增长和水质污染罚款系统
 */
function updateDuckweedSystem() {
    // 🟢 [池塘状态效果] 应用环境状态效果
    const effects = applyPondStateEffects();
    
    if (!state.duckweedGrowthAcc) state.duckweedGrowthAcc = 0;
    // 应用浮萍生长倍率
    let baseGrowthPerSec = state.levelDuckweedGrowthPerSec || 0;
    let adjustedGrowthPerSec = baseGrowthPerSec * (effects.duckweedGrowthMul || 1.0);
    let growthPerFrame = adjustedGrowthPerSec / 60;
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
                if (fine > 0) {
                    const { spend } = require('../economy.js');
                    if (spend(fine, 'overflow_fine')) {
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
    
    // ✅ [弹窗暂停] 如果 UI 弹窗打开（如买鸭弹窗），暂停时间流逝
    if (state.isPausedByUI) {
        return;
    }
    
    state.frameCount++;
    // 🟢 [修复套利] 更新本局运行时间（秒）
    state.runTime = (state.frameCount || 0) / 60;
    if (state.emergencyTimer > 0) state.emergencyTimer--;
    
    if (state.frameCount % 1800 === 0) saveGame();
    
    if (state.frameCount % 30 === 0) { AUDIO.checkBGM(state); }
    
    // 更新系统
    updateDuckweedSystem();
    updateDayNight();
    updateWeatherUI(); // 🟢 [性能优化] 移除重复调用
    updateQuestProgress();
    updateEventSystem();
    processEventEffects();
    updateTipsMarquee(); // 🟢 [跑马灯提示] 更新跑马灯状态
    
    // 🟢 [供需缺口扣款] 更新饥饿成本系统
    updateHungerCostSystem();
    
    // 🟢 [修复套利] Fail-fast失败判定：在本帧所有扣款/结算之后检查
    const { checkFail } = require('../logic.js');
    if (checkFail()) {
        // 走失败收口逻辑：设置phase=fail + 停止计时
        state.isGameOver = true;
        state.scene = 'gameover';
        const { saveGame } = require('../logic.js');
        saveGame();
        // 关键：fail一旦成立，本帧后续逻辑必须停止，避免出现"钱负了但又被下一行产出拉正"
        return;
    }
    
    // 🟢 [性能优化] 缓存密度计算（每帧只计算一次，draw时复用）
    // 降低计算频率：每3帧计算一次（约20次/秒，足够流畅）
    if (state.frameCount % 3 === 0 || !state._cachedDensity) {
        let normalCount = 0; let lotusCount = 0;
        // 🟢 [性能优化] 使用for循环替代forEach（更快）
        const plants = state.plants;
        for (let i = 0; i < plants.length; i++) {
            if (plants[i].isLotus) lotusCount++; else normalCount++;
        }
        
        const densityCap = (state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 1000)
                                             : (CONF.DENSITY_CAP || 1000));
        const LOTUS_WEIGHT = CONF.LOTUS_WEIGHT || 5;
        
        let effectiveOverflow = Math.min(state.overflowPlants, 2000);
        let visualWeightedCount = (normalCount + effectiveOverflow) + (lotusCount * LOTUS_WEIGHT);
        let visualDensity = visualWeightedCount / densityCap;
        let penaltyDensity = (visualWeightedCount + Math.min(state.overflowPlants, 5000)) / densityCap;
        if (!isFinite(visualDensity)) visualDensity = 0;
        if (!isFinite(penaltyDensity)) penaltyDensity = 0;
        
        // 缓存结果
        state._cachedDensity = {
            visualDensity,
            penaltyDensity,
            normalCount,
            lotusCount
        };
    }
    
    const { visualDensity, penaltyDensity, normalCount, lotusCount } = state._cachedDensity;
    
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
    
    // 🟢 [3分钟节奏] 90-150s 卖鸭窗口提示（只在前30关且只提示一次）
    if (state.levelConfig && state.levelConfig.id <= 30) {
        const levelStartFrame = state.levelStartFrame || 0;
        const framesInLevel = state.frameCount - levelStartFrame;
        const secondsInLevel = framesInLevel / 60;
        
        // 90-150s 窗口（5400-9000帧）
        if (framesInLevel >= 5400 && framesInLevel <= 9000) {
            // 检查是否已经提示过本关的卖鸭窗口
            const sellHintKey = `_sellHintShown_${state.levelConfig.id}`;
            if (!state[sellHintKey]) {
                // 只对包含 tutorial_basic 或 tutorial_restriction 的关卡提示
                const features = Array.isArray(state.levelFeatures)
                    ? state.levelFeatures
                    : (Array.isArray(state.levelConfig?.features) ? state.levelConfig.features : []);
                if (features.includes('tutorial_basic') || features.includes('tutorial_restriction')) {
                    // 检查是否有可卖的鸭子（使用唯一真理函数：只能卖鸭棚中的，且成长在40-80%）
                    const { canSellDuck } = require('../logic.js');
                    const hasSellableDuck = state.ducks.some(d => d && !d.onField && canSellDuck(d));
                    
                    if (hasSellableDuck) {
                        state[sellHintKey] = true;
                        const { showMsg } = require('../model.js');
                        showMsg('💡 卖鸭窗口：幼鸭卖出亏损；40-80% 黄金出栏最值钱！');
                    }
                }
            }
        }
    }
    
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
    if (state.levelConfig?.featureFlags?.trash && state.frameCount % 150 === 0) {
        state.drifters.push(new Drifter('trash'));
    }
    if (state.levelConfig?.featureFlags?.chest && state.frameCount % 1200 === 0) {
        state.drifters.push(new Drifter('chest'));
    }
    
    // 🟢 [性能优化] 更新漂流物：使用for循环
    const drifters = state.drifters;
    for (let i = 0; i < drifters.length; i++) {
        const d = drifters[i];
        d.update();
        if (state.hasBarrier && d.type === 'trash' && !d.isDead) {
            if (d.y > 50 && d.y < 60 && Math.random() < 0.6) {
                d.isDead = true;
                spawnParticle(d.x, d.y, '#9E9E9E');
            }
        }
    }
    
    // 🟢 [性能优化] 碰撞检测优化：降低检测频率 + 使用for循环
    if (state.drifters.length > 0 && state.ducks.length > 0 && state.frameCount % 3 === 0) {
        // 每3帧检测一次（约20次/秒，足够流畅）
        const drifters = state.drifters;
        const ducks = state.ducks;
        let trashCount = 0;
        let duckCount = 0;
        
        // 🟢 [性能优化] 预筛选，避免多次filter
        for (let i = 0; i < drifters.length && trashCount < 10; i++) {
            const d = drifters[i];
            if (!d.isDead && d.type === 'trash') {
                for (let j = 0; j < ducks.length && duckCount < 20; j++) {
                    const duck = ducks[j];
                    if (duck && duck.onField && !duck.isSick) {
                        const dx = d.x - duck.x;
                        const dy = d.y - duck.y;
                        // 🟢 [性能优化] 使用距离平方比较，避免Math.hypot的开方计算
                        if (dx * dx + dy * dy < 1600) { // 40^2 = 1600
                            duck.isSick = true;
                            d.isDead = true;
                            spawnFloatText("生病了!", duck.x, duck.y, 20, 'red');
                            const { vibrate } = require('../utils.js');
                            vibrate('medium');
                            break; // 一个垃圾只能让一只鸭子生病
                        }
                        duckCount++;
                    }
                }
                trashCount++;
                duckCount = 0; // 重置计数器
            }
        }
    }
    
    // 🟢 [性能优化] 移除死掉的漂流物：使用反向遍历避免索引问题
    for (let i = drifters.length - 1; i >= 0; i--) {
        if (drifters[i].isDead) {
            drifters.splice(i, 1);
        }
    }
    
    // 🟢 [性能优化] 更新植物：使用for循环替代forEach
    let plantGrowthSpeed = isPitchBlack ? 0 : 0.01 + ((state.sunlight/100) * 0.1);
    const shouldGrow = visualDensity > 0.2 && visualDensity < 0.8;
    const plants = state.plants;
    for (let i = 0; i < plants.length; i++) {
        plants[i].update(plantGrowthSpeed, shouldGrow, visualDensity);
    }
    
    // 🟢 [修复套利] 再次检查失败（在checkLevelComplete之后，确保所有逻辑都检查过）
    if (checkFail()) {
        state.isGameOver = true;
        state.scene = 'gameover';
        const { saveGame } = require('../logic.js');
        saveGame();
        return; // 停止后续更新
    }
    
    checkLevelComplete();
    state.levelTimer++;
    
    // 🟢 [性能优化] 更新鸭子：使用for循环，预计算条件
    let isFlooded = penaltyDensity >= 1.0;
    let isExtinct = (state.plants.length === 0 && (state.overflowPlants || 0) <= 0);
    const isBinge = visualDensity > 0.6;
    const ducks = state.ducks;
    for (let i = 0; i < ducks.length; i++) {
        const d = ducks[i];
        if (d && d.onField) d.update(isFlooded, isExtinct, isBinge);
    }
    // 更新主界面特效（对象池）
    updateEffects();
    // 🟢 [性能优化] 更新粒子：使用for循环
    const particles = state.particles;
    for (let i = 0; i < particles.length; i++) {
        particles[i].update();
    }
    // 🟢 [性能优化] 移除死掉的植物：使用反向遍历
    for (let i = plants.length - 1; i >= 0; i--) {
        if (plants[i].isDead) {
            plants.splice(i, 1);
        }
    }
    if (state.ducks.length === 0) { AUDIO.stop('quack'); }
    
    // 🟢 [性能优化] 更新粒子、文本、通知：使用for循环 + 反向遍历移除
    // 移除死掉的粒子
    for (let i = particles.length - 1; i >= 0; i--) {
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
        }
    }
    // 更新浮字
    const floatTexts = state.floatTexts;
    for (let i = 0; i < floatTexts.length; i++) {
        const t = floatTexts[i];
        t.y--; t.life--;
    }
    // 移除死掉的浮字
    for (let i = floatTexts.length - 1; i >= 0; i--) {
        if (floatTexts[i].life <= 0) {
            floatTexts.splice(i, 1);
        }
    }
    // 🟢 [性能优化] 更新通知：使用for循环 + 反向遍历移除
    const notifications = state.notifications;
    for (let i = notifications.length - 1; i >= 0; i--) {
        notifications[i].life--;
        if (notifications[i].life <= 0) {
            notifications.splice(i, 1);
        }
    }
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
    
    // 🟢 [性能优化] 复用缓存的密度计算结果（避免重复计算）
    const { visualDensity, penaltyDensity } = state._cachedDensity || { visualDensity: 0, penaltyDensity: 0 };
    
    // 绘制夜晚遮罩
    drawNightOverlay();
    
    // 绘制游戏世界（仅在非 start 场景）
    if (state.scene !== 'start') {
        // 🟢 [性能优化] 植物绘制优化：使用for循环 + 视口剔除
        const plants = state.plants;
        const plantCount = plants.length;
        const shouldOptimize = plantCount > 600; // 降低阈值，更早启用优化
        const drawRatio = shouldOptimize ? 0.65 : 1.0; // 优化时只绘制65%
        
        if (shouldOptimize) {
            // 分帧绘制：每帧绘制不同的子集
            const drawCount = Math.floor(plantCount * drawRatio);
            const drawOffset = Math.floor((state.frameCount % 5) * (plantCount / 5)); // 5帧循环
            
            for (let i = 0; i < drawCount; i++) {
                const idx = (drawOffset + i) % plantCount;
                const p = plants[idx];
                if (p && !p.isDead) {
                    // 🟢 [性能优化] 视口剔除：只绘制屏幕内的植物
                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                        if (!p.isLotus) p.draw(visualDensity);
                    }
                }
            }
            // 荷花始终绘制（数量少）
            for (let i = 0; i < plants.length; i++) {
                const p = plants[i];
                if (p && p.isLotus && !p.isDead) {
                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                        p.draw(visualDensity);
                    }
                }
            }
        } else {
            // 正常绘制：使用for循环
            for (let i = 0; i < plants.length; i++) {
                const p = plants[i];
                if (p && !p.isDead) {
                    // 🟢 [性能优化] 视口剔除
                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                        if (!p.isLotus) p.draw(visualDensity);
                    }
                }
            }
            for (let i = 0; i < plants.length; i++) {
                const p = plants[i];
                if (p && p.isLotus && !p.isDead) {
                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                        p.draw(visualDensity);
                    }
                }
            }
        }

        // 🟢 主界面水面特效（底层：水波/航迹）
        drawEffectsUnder();
        
        // 🟢 [性能优化] 绘制实体：使用for循环
        const ducks = state.ducks;
        for (let i = 0; i < ducks.length; i++) {
            const d = ducks[i];
            if (d && d.onField) d.draw();
        }
        const drifters = state.drifters;
        for (let i = 0; i < drifters.length; i++) {
            drifters[i].draw();
        }
        if (state.dog) state.dog.draw();
        drawDogBowl();

        // 🟢 主界面水面特效（上层：泡泡/溅水）
        drawEffectsOver();
        // 🟢 [性能优化] 绘制粒子：使用for循环
        const particles = state.particles;
        for (let i = 0; i < particles.length; i++) {
            particles[i].draw();
        }
        updateParticles();
        drawParticles();
        // 🟢 [性能优化] 绘制浮字：使用for循环
        const floatTexts = state.floatTexts;
        for (let i = 0; i < floatTexts.length; i++) {
            const t = floatTexts[i];
            drawText(t.text, t.x, t.y, t.size, t.color, { stroke: true, strokeWidth: 3, strokeColor: '#000' });
        }
        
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
        
        // 🛑 [修复] 检查鸭棚是否打开 - 如果打开，优先绘制鸭棚，不绘制其他弹窗
        const isBarnActive = (modal && modal.type === 'barn') || 
                             (state.modal && state.modal.type === 'barn') || 
                             state.showBarn;
        
        if (modal) {
            switch (modal.type) {
                case 'levelWin':
                    // 🛑 [修复] 如果鸭棚打开，不绘制 levelWin，防止重叠
                    if (!isBarnActive) {
                        // 🟢 关键：levelWin 由 render.js 的 drawLevelUp 绘制（否则会出现"弹窗存在但不显示"，输入被吞导致卡死）
                        drawLevelUp();
                        return;
                    }
                    break;
                case 'barn':
                    // ✅ [使用新版本] 使用重写后的 barn_modal.js 版本，避免点击穿透bug
                    const { drawBarnModal } = require('../ui/barn_modal.js');
                    drawBarnModal();
                    return; // 🛑 [修复] 鸭棚绘制后立即返回，防止继续绘制其他弹窗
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
        
        // 🛑 [修复] 如果鸭棚打开，不绘制其他弹窗，防止重叠
        if (isBarnActive) {
            return;
        }
        
        // ✅ [战术卡牌买鸭系统] 优先绘制战术卡面板
        if (state.shopUI && state.shopUI.open) {
            if (state.shopUI.step === 'tactics') {
                const { drawShopTacticsPanel } = require('../render.js');
                if (drawShopTacticsPanel()) return; // UI覆盖在最上层
            } else if (state.shopUI.step === 'ducks') {
                const { drawShopDucksPanel } = require('../render.js');
                if (drawShopDucksPanel()) return; // UI覆盖在最上层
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
        // 🛑 [修复] 如果鸭棚打开，不绘制 levelWin，防止重叠
        if (state.showLevelUp && !isBarnActive) {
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
