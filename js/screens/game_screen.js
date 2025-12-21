/**
 * 🎮 游戏屏幕
 * 处理游戏主循环的更新和渲染逻辑
 */
const { screenWidth, screenHeight, ctx } = require('../env.js');
const { CONF } = require('../config.js');
const { IMG, AUDIO, getPondBackgroundImage: getPondBg } = require('../resources.js');
const { drawText, drawBackgroundCover } = require('../utils.js');
const { state, spawnPlants, spawnParticle, spawnFloatText, showMsg, Plant, Drifter, computeDuckEffectiveMultipliers } = require('../model.js');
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
    drawDuckTypeSelectPopup, drawDebugPanel,
    drawDexPopup, drawQuestsPopup, drawLeaderboardPopup,
    drawCutscene, drawDogBowl
} = require('../render.js');
const { updateWeatherUI, drawWeatherUI, drawNightOverlay } = require('../ui_weather.js');
const { updateClickableCandidates } = require('../input_handler.js');
const { updateParticles, drawParticles } = require('../particles.js');
const { updateAnimations } = require('../ui_motion.js');
const { updateWeatherEffects, drawWeatherEffects } = require('../weather_effects.js');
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
 * 🌦️ [天气效果升级] 使用程序化天气效果替代静态遮罩
 */
function drawWeatherOverlay() {
    const env = state.env || {};
    let weatherType = null;
    
    // 🟢 [天气系统] 优先使用独立配置的 weatherOverlay
    if (env.weatherOverlay !== undefined && env.weatherOverlay !== null) {
        weatherType = env.weatherOverlay;
        // 🟢 [调试] 输出天气配置
        if (!env._weatherLogged) {
            console.log(`[天气覆盖层] 使用独立配置 weatherOverlay = "${weatherType}"`);
            env._weatherLogged = true;
        }
    } else {
        // 从 weather 推导天气覆盖层（向后兼容）
        const weatherMap = {
            'cold': 'snow',
            'drought': 'heat',
            'Flooded': 'rain',
            'Heatwave': 'heat',
            'Smog': 'fog',
            'polluted': 'fog'
        };
        weatherType = weatherMap[env.weather] || null;
    }
    
    // 🌦️ [天气效果升级] 使用程序化天气效果
    if (weatherType && weatherType !== 'normal') {
        drawWeatherEffects(weatherType);
    }
    
    // 保留静态遮罩作为后备方案（如果程序化效果不可用）
    // 注释掉静态遮罩代码，优先使用程序化效果
    /*
    let overlay = null;
    if (weatherType === 'rain') overlay = IMG.overlay_rain;
    else if (weatherType === 'cold') overlay = IMG.overlay_snow;
    else if (weatherType === 'fog') overlay = IMG.overlay_fog;
    else if (weatherType === 'heat') overlay = IMG.overlay_heat;
    
    if (!overlay || !overlay.complete) return;

    ctx.save();
    let alpha = 0.30;
    if (weatherType === 'rain') alpha = 0.35;
    if (weatherType === 'cold') alpha = 0.32;
    if (weatherType === 'fog') alpha = 0.45;
    if (weatherType === 'heat') alpha = 0.22;
    ctx.globalAlpha = alpha;

    const w = screenWidth;
    const h = screenHeight;
    const speed = (weatherType === 'rain') ? 3 : (weatherType === 'cold') ? 1 : 0.6;
    const offY = Math.floor((state.frameCount * speed) % h);

    try {
        ctx.drawImage(overlay, 0, -offY, w, h);
        ctx.drawImage(overlay, 0, h - offY, w, h);
    } catch (e) {
        // 忽略绘制异常
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    */
}

/**
 * 🟢 [供需缺口扣款] 更新饥饿成本系统：计算供需缺口并扣款
 * 🟢 [保命机制] 浮萍 < 10 持续5秒后，自动买饲料保命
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
    
    // 🟢 [保命机制] 初始化保命计时器
    if (state.emergencyFeedTimer === undefined) {
        state.emergencyFeedTimer = 0;
    }
    if (state.isEmergencyFeedMode === undefined) {
        state.isEmergencyFeedMode = false;
    }
    
    // 🟢 [保命机制] 检测浮萍 < 10 持续5秒后，自动买饲料保命
    const EMERGENCY_FEED_THRESHOLD = 10; // 浮萍数量阈值
    const EMERGENCY_FEED_DELAY_SECONDS = 5; // 持续5秒后触发
    
    if (supply < EMERGENCY_FEED_THRESHOLD) {
        state.emergencyFeedTimer++;
        
        // 持续5秒后，自动买饲料保命
        if (state.emergencyFeedTimer >= EMERGENCY_FEED_DELAY_SECONDS && !state.isEmergencyFeedMode) {
            state.isEmergencyFeedMode = true;
            const { pushTicker } = require('../logic.js');
            pushTicker(`⚠️ 浮萍严重不足！自动购买保命饲料...`, 'critical');
            
            // 尝试自动买种子
            const SEED_PRICE = 2.00; // 种子价格
            const { spend, earn } = require('../economy.js');
            const { liquidateWarehouseForMaintenance, liquidateDucksForMaintenance } = require('../logic.js');
            
            // 如果余额不足，先尝试抵债
            if (state.money < SEED_PRICE) {
                const shortage = SEED_PRICE - state.money;
                liquidateWarehouseForMaintenance(shortage);
                
                if (state.money < SEED_PRICE) {
                    const remainingShortage = SEED_PRICE - state.money;
                    liquidateDucksForMaintenance(remainingShortage);
                }
            }
            
            // 如果现在有钱了，买种子
            if (state.money >= SEED_PRICE) {
                if (spend(SEED_PRICE, 'emergency_feed_seed', false)) {
                    const { spawnPlants } = require('../model.js');
                    spawnPlants(30); // 生成30个浮萍
                    pushTicker(`🌱 已自动购买保命饲料 +30浮萍（仅保命，停止产蛋）`, 'critical');
                }
            } else {
                // 没钱买种子，直接进入保命模式（持续扣钱）
                pushTicker(`💀 资金不足无法购买饲料！进入保命模式（停止产蛋）`, 'critical');
            }
        }
    } else {
        // 浮萍 >= 10，重置保命计时器和模式
        if (state.emergencyFeedTimer > 0) {
            state.emergencyFeedTimer = 0;
        }
        if (state.isEmergencyFeedMode && supply >= EMERGENCY_FEED_THRESHOLD) {
            state.isEmergencyFeedMode = false;
            const { pushTicker } = require('../logic.js');
            pushTicker(`✅ 浮萍恢复，退出保命模式`, 'info');
        }
    }
    
    // 🟢 [饥饿缓冲] 初始化饥饿计时器
    if (state.starvationTimer === undefined) {
        state.starvationTimer = 0;
    }
    
    // 🟢 [饥饿缓冲] 更新饥饿计时器：给玩家3秒缓冲期
    if (supply > 0) {
        // 有浮萍时，重置计时器
        state.starvationTimer = 0;
    } else {
        // 浮萍耗尽时，计时器开始累加（每秒+1）
        state.starvationTimer++;
    }
    
    // 🟢 [修复] 只有当浮萍完全耗尽且持续3秒后才扣费
    // 这样给玩家3秒反应时间（比如购买新鸭子或使用道具）
    const STARVATION_BUFFER_SECONDS = 3; // 3秒缓冲期
    const deficit = (supply === 0 && state.starvationTimer >= STARVATION_BUFFER_SECONDS) ? totalDemand : 0;
    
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
    // 🟢 [保命机制] 保命模式下，即使有浮萍也要扣保命费（只保命，不生产）
    let hungerCost = 0;
    if (state.isEmergencyFeedMode) {
        // 保命模式：持续扣保命费（即使有浮萍）
        hungerCost = totalDemand * FEED_UNIT_PRICE * hungerCostRate;
    } else {
        // 正常模式：只有缺口时才扣费
        hungerCost = deficit * FEED_UNIT_PRICE * hungerCostRate * hungerMul;
    }
    
    // 8. 记录到 state（方便 HUD/趋势箭头/复盘）
    state.lastHungerCost = hungerCost;
    state.hungerDemand = totalDemand;
    state.hungerSupply = supply;
    state.hungerDeficit = deficit;
    
    // 9. 扣款（如果缺口 > 0 或保命模式）
    if (hungerCost > 0) {
        // 🟢 [保命机制] 保命模式下，尝试扣款，如果余额不足则抵债
        const { spend } = require('../economy.js');
        const { liquidateWarehouseForMaintenance, liquidateDucksForMaintenance, checkFail } = require('../logic.js');
        
        let paymentSuccess = spend(hungerCost, 'barn_feed', false);
        
        // 如果余额不足，尝试抵债
        if (!paymentSuccess && hungerCost > 0) {
            const currentMoney = state.money || 0;
            const shortage = hungerCost - currentMoney;
            
            if (shortage > 0) {
                // 先尝试用仓库资产抵债
                liquidateWarehouseForMaintenance(shortage);
                
                // 如果还不够，尝试用鸭子抵债
                if (state.money < hungerCost) {
                    const remainingShortage = hungerCost - state.money;
                    liquidateDucksForMaintenance(remainingShortage);
                }
                
                // 再次尝试扣费
                paymentSuccess = spend(hungerCost, 'barn_feed', false);
            }
        }
        
        // 🟢 [保命机制] 如果还是不够，检查是否破产
        if (!paymentSuccess && state.money < hungerCost) {
            // 记录待扣款，让 checkFail 处理
            state._pendingCost = hungerCost;
            if (checkFail && checkFail()) {
                // 破产了，游戏结束
                return;
            }
        }
        
        // 🟢 [饥饿缓冲] 显示扣费提示
        const STARVATION_BUFFER_SECONDS = 3;
        if (state.isEmergencyFeedMode) {
            // 保命模式提示
            if (state.frameCount % 300 === 0) {
                const { pushTicker } = require('../logic.js');
                pushTicker(`💀 保命饲料费 -¥${hungerCost.toFixed(1)}/s（停止产蛋）`, 'critical');
            }
        } else if (state.starvationTimer === STARVATION_BUFFER_SECONDS) {
            // 首次开始扣款时显示警告
            const { spawnFloatText } = require('../model.js');
            spawnFloatText(`⚠️ 浮萍耗尽！开始扣饲料费`, screenWidth/2, screenHeight/2 - 100, 24, '#FF6B35');
        } else if (state.frameCount % 300 === 0 && Math.random() < 0.3) {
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
    
    // 🟢 [阳光系统] 根据玩家调整的阳光值实时计算浮萍生长速率
    let baseGrowthPerSec = state.levelDuckweedGrowthPerSec || 0;
    
    // 如果有关卡配置的阳光基准值，根据玩家当前调整的阳光值实时计算
    if (state.levelSunlightConfigValue !== undefined && state.levelDuckweedGrowthBasePerSec !== undefined) {
        const configSunlight = state.levelSunlightConfigValue;  // 配置的阳光值（基准）
        const currentSunlight = Math.max(0, Math.min(100, state.sunlight || configSunlight));  // 玩家当前调整的阳光值
        const baseGrowthRate = state.levelDuckweedGrowthBasePerSec;  // 基于配置阳光值计算的基准生长速率
        
        // 🟢 [阳光系统] 使用相对倍率：当前生长速率 = 基准生长速率 * (当前阳光值 / 配置阳光值)
        // 这样配置值作为基准，玩家调整是相对变化
        // 例如：配置75，基准0.015；玩家调到80，实际 = 0.015 * (80/75) = 0.016
        if (configSunlight > 0) {
            const sunlightRatio = currentSunlight / configSunlight;
            baseGrowthPerSec = baseGrowthRate * sunlightRatio;
        } else {
            // 如果配置值为0，使用绝对计算方式
            const sunlightSensitivity = state.levelSunlightSensitivity || 1.0;
            const sunlightFactor = (currentSunlight / 100) * sunlightSensitivity;
            const absoluteBaseGrowthRate = 0.02;  // 基础生长速率
            baseGrowthPerSec = absoluteBaseGrowthRate * sunlightFactor;
        }
    }
    
    // 应用浮萍生长倍率（环境效果等）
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
        spawnPlants(actualSpawn);
        state.duckweedGrowthAcc -= actualSpawn;
    }
    
    if (state.frameCount % 60 === 0) {
        let cap = state.levelConfig ? (state.levelDuckweedCap || CONF.DENSITY_CAP || 200)
                                    : (CONF.DENSITY_CAP || 200);
        // 🟢 [修复] overflowPlants 用作“不可见浮萍计数”，不要在这里用 cap 覆盖它
        // 爆仓/污染判断应基于总量（可见 + overflow）
        let count = state.plants.length + (state.overflowPlants || 0);
        
        const density = count / cap;
        
        if (density >= 1.0) { // 🟢 罚款阈值改为100%：从0.8改为1.0
            if (!state.dangerState) {
                state.dangerState = {
                    active: true,
                    startTime: state.frameCount,
                    warningShown: false
                };
                showMsg("⚠️ 危险！浮萍密度达到100%！");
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
/**
 * 🌸 [生态共鸣] 更新生态共鸣系统
 * 检测浮萍密度是否在40%-60%之间，满足条件时生成金荷花
 */
function updateHarmonySystem(visualDensity) {
    // 检查当前是否有金荷花存在
    const hasHarmonyLotus = state.plants.some(p => p && !p.isDead && p.type === 'lotus_harmony');
    state.isHarmonyActive = hasHarmonyLotus;
    
    // 如果已经有金荷花，不继续计时
    if (hasHarmonyLotus) {
        return;
    }
    
    // 检测密度是否在40%-60%之间
    const minDensity = 0.4;
    const maxDensity = 0.6;
    
    if (visualDensity >= minDensity && visualDensity <= maxDensity) {
        // 密度在完美区间，计时器增加
        state.harmonyTimer = (state.harmonyTimer || 0) + 1;
        
        // 达到阈值时生成金荷花
        if (state.harmonyTimer >= CONF.HARMONY_DURATION) {
            spawnHarmonyLotus();
            state.harmonyTimer = 0; // 重置计时器
        }
    } else {
        // 密度超出区间，重置计时器
        state.harmonyTimer = 0;
    }
}

/**
 * 🌸 [生态共鸣] 绘制金色光晕效果
 */
function drawHarmonyGlow() {
    const harmonyTimer = state.harmonyTimer || 0;
    const isActive = state.isHarmonyActive || false;
    const threshold = CONF.HARMONY_DURATION || 900;
    
    // 当harmonyTimer接近阈值（80%以上）或isHarmonyActive为true时显示光晕
    const shouldShow = isActive || (harmonyTimer > threshold * 0.8);
    
    if (shouldShow) {
        const t = (state.frameCount || 0) * 0.05;
        const glowIntensity = 0.15 + 0.05 * Math.sin(t); // 呼吸效果
        
        ctx.save();
        ctx.fillStyle = `rgba(255, 215, 0, ${glowIntensity})`;
        ctx.fillRect(0, 0, screenWidth, screenHeight);
        ctx.restore();
    }
}

/**
 * 🌸 [生态共鸣] 生成金荷花
 */
function spawnHarmonyLotus() {
    const { Plant } = require('../model.js');
    const { screenWidth, screenHeight, topOffset } = require('../env.js');
    
    // 在池塘随机位置生成
    const minX = 40;
    const maxX = screenWidth - 40;
    const minY = topOffset + 120 + 10;
    const maxY = screenHeight - 300 - 10;
    
    let attempts = 0;
    let plant = null;
    
    do {
        const x = minX + Math.random() * (maxX - minX);
        const y = minY + Math.random() * (maxY - minY);
        
        plant = new Plant();
        plant.x = x;
        plant.y = y;
        plant.type = 'lotus_harmony'; // 标记为金荷花
        plant.isLotus = false; // 不是普通荷花，但可以吃
        plant.targetSize = 50; // 设置大小
        plant.size = 50;
        plant.isDead = false;
        
        // 确保不在保护区域内
        const { isInLotusProtectionZone } = require('../model.js');
        if (!isInLotusProtectionZone(x, y, plant.size / 2)) {
            break;
        }
        
        attempts++;
        if (attempts > 20) break; // 避免无限循环
    } while (true);
    
    if (plant) {
        state.plants.push(plant);
        spawnFloatText("✨ 生态共鸣！", plant.x, plant.y - 30, 20, '#FFD700');
        const { vibrate } = require('../utils.js');
        vibrate('medium');
    }
}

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
            // 🎨 [深度UI优化] 触发环境变化情报
            const { pushTicker } = require('../logic.js');
            if (newIsNight) {
                pushTicker('🌙 夜幕降临，鸭子效率下降', 'env');
            } else {
                pushTicker('☀️ 天亮了，鸭子恢复活力', 'env');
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
    // 🧪 [自动化测试] 创建检查点
    try {
        const { createCheckpoint } = require('../test_automation.js');
        if (state.frameCount && state.frameCount % 300 === 0) {  // 每5秒一次
            createCheckpoint(`update_${state.frameCount}`);
        }
    } catch (e) {
        // 忽略测试系统错误
    }
    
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
    // 🎨 [深度UI优化] 更新情报系统
    const { updateTicker } = require('../logic.js');
    updateTicker();
    
    // 📱 [智能急单系统] 检查并触发急单（每帧检查，但函数内部会做条件判断）
    const { checkFlashOrderTrigger } = require('../logic.js');
    checkFlashOrderTrigger();
    
    // 🟢 [生命值系统] 鸭棚后勤逻辑（每60帧，即每秒调用一次）
    if (state.frameCount % 60 === 0) {
        const { updateBarnLogic, updateBarnManager } = require('../logic.js');
        updateBarnLogic();
        // 🏠 [鸭棚管理员] 更新管理员自动化系统
        updateBarnManager();
        // 🎨 [深度UI优化] 更新现金流速
        const { updateCashFlow } = require('../economy.js');
        updateCashFlow();
    }
    
    // 🟢 [生命值系统] 医生鸭治疗逻辑（每帧调用）
    const { updateMedicLogic } = require('../logic.js');
    updateMedicLogic();
    
    // 🌦️ [天气效果] 更新程序化天气效果
    const env = state.env || {};
    // 🟢 [修复天气效果] 优先使用 weatherOverlay（独立配置的天气覆盖层）
    let weatherType = null;
    if (env.weatherOverlay !== undefined && env.weatherOverlay !== null) {
        weatherType = env.weatherOverlay;
    } else {
        weatherType = env.weather || 'normal';
    }
    updateWeatherEffects(weatherType);
    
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
    
    // 🌸 [生态共鸣] 检测完美生态密度（40%-60%）
    updateHarmonySystem(visualDensity);
    
    // 🌿 [生态平衡系统] 每秒更新一次生态状态
    if (state.frameCount % 60 === 0) {
        const { getEcologicalStatus, pushTicker } = require('../logic.js');
        const ecoStatus = getEcologicalStatus();
        
        // 检测状态变化并推送警告
        if (!state._lastEcoStatus) state._lastEcoStatus = 'balanced';
        
        if (ecoStatus.status === 'scarcity' && state._lastEcoStatus !== 'scarcity') {
            pushTicker("⚠️ 浮萍严重不足，鸭群停止生产！请补充植物！", 'critical');
        } else if (ecoStatus.status === 'polluted' && state._lastEcoStatus !== 'polluted') {
            pushTicker("🌊 水质开始恶化，产出效率下降...", 'env');
        }
        
        state._lastEcoStatus = ecoStatus.status;
    }
    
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
    try {
        // 🟢 [错误处理] 确保即使出错也能显示背景
        let bgImg = null;
        try {
            bgImg = getPondBackgroundImage();
        } catch (e) {
            console.error('[drawGameScreen] 获取背景图片失败:', e);
            bgImg = IMG.bg_lobby || IMG.bg;
        }
        
        // 更新动画
        try {
            updateAnimations();
        } catch (e) {
            console.error('[drawGameScreen] updateAnimations 失败:', e);
        }
        
        // 特殊场景处理（这些场景应该在 game screen 中）
        if (state.scene === 'shop') {
            drawBackgroundCover(bgImg);
            try {
                if (state.plants && Array.isArray(state.plants)) {
                    state.plants.forEach(p => { 
                        try {
                            if(p && p.isLotus) p.draw(true); 
                        } catch (e) {
                            console.error('[drawGameScreen] 绘制植物失败:', e);
                        }
                    });
                }
                if (state.ducks && Array.isArray(state.ducks)) {
                    state.ducks.forEach(d => { 
                        try {
                            if (d && d.onField) d.draw(); 
                        } catch (e) {
                            console.error('[drawGameScreen] 绘制鸭子失败:', e);
                        }
                    });
                }
                drawShop();
                drawWeatherOverlay();
            } catch (e) {
                console.error('[drawGameScreen] shop场景绘制失败:', e);
            }
            return;
        }
        
        // 背景（start 场景不应该在 game screen，但保留作为兼容）
        if (state.scene === 'start') {
            // start 场景应该由 lobby screen 处理，这里不应该到达
            drawBackgroundCover(IMG.bg_lobby || IMG.bg);
            return;
        }
        
        drawBackgroundCover(bgImg);
        
        // 🟢 [性能优化] 复用缓存的密度计算结果（避免重复计算）
        const { visualDensity, penaltyDensity } = state._cachedDensity || { visualDensity: 0, penaltyDensity: 0 };
        
        // 绘制夜晚遮罩
        try {
            drawNightOverlay();
        } catch (e) {
            console.error('[drawGameScreen] drawNightOverlay 失败:', e);
        }
        
        // 绘制游戏世界（仅在非 start 场景）
        if (state.scene !== 'start') {
            try {
                // 🟢 [性能优化] 植物绘制优化：使用for循环 + 视口剔除
                const plants = state.plants;
                if (!plants || !Array.isArray(plants)) {
                    console.warn('[drawGameScreen] state.plants 不是数组，跳过绘制');
                } else {
                    const plantCount = plants.length;
                    const shouldOptimize = plantCount > 600; // 降低阈值，更早启用优化
                    const drawRatio = shouldOptimize ? 0.65 : 1.0; // 优化时只绘制65%
                    
                    if (shouldOptimize) {
                        // 分帧绘制：每帧绘制不同的子集
                        const drawCount = Math.floor(plantCount * drawRatio);
                        const drawOffset = Math.floor((state.frameCount || 0) % 5) * (plantCount / 5); // 5帧循环
                        
                        for (let i = 0; i < drawCount; i++) {
                            try {
                                const idx = (drawOffset + i) % plantCount;
                                const p = plants[idx];
                                if (p && !p.isDead) {
                                    // 🟢 [性能优化] 视口剔除：只绘制屏幕内的植物
                                    // 🌸 [生态共鸣] 排除金荷花（会在后面单独绘制）
                                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                                        if (!p.isLotus && p.type !== 'lotus_harmony') p.draw(visualDensity);
                                    }
                                }
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制植物 ${i} 失败:`, e);
                            }
                        }
                        // 荷花始终绘制（数量少）
                        for (let i = 0; i < plants.length; i++) {
                            try {
                                const p = plants[i];
                                // 🌸 [生态共鸣] 金荷花也需要绘制
                                if (p && (p.isLotus || p.type === 'lotus_harmony') && !p.isDead) {
                                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                                        p.draw(visualDensity);
                                    }
                                }
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制荷花 ${i} 失败:`, e);
                            }
                        }
                    } else {
                        // 正常绘制：使用for循环
                        for (let i = 0; i < plants.length; i++) {
                            try {
                                const p = plants[i];
                                if (p && !p.isDead) {
                                    // 🟢 [性能优化] 视口剔除
                                    // 🌸 [生态共鸣] 排除金荷花（会在后面单独绘制）
                                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                                        if (!p.isLotus && p.type !== 'lotus_harmony') p.draw(visualDensity);
                                    }
                                }
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制植物 ${i} 失败:`, e);
                            }
                        }
                        for (let i = 0; i < plants.length; i++) {
                            try {
                                const p = plants[i];
                                // 🌸 [生态共鸣] 金荷花也需要绘制
                                if (p && (p.isLotus || p.type === 'lotus_harmony') && !p.isDead) {
                                    if (p.x >= -50 && p.x <= screenWidth + 50 && p.y >= -50 && p.y <= screenHeight + 50) {
                                        p.draw(visualDensity);
                                    }
                                }
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制荷花 ${i} 失败:`, e);
                            }
                        }
                    }
                }
                
                // 🌸 [生态共鸣] 绘制金色光晕效果（当harmonyTimer接近阈值或isHarmonyActive时）
                try {
                    drawHarmonyGlow();
                } catch (e) {
                    console.error('[drawGameScreen] drawHarmonyGlow 失败:', e);
                }
                
                // 🟢 主界面水面特效（底层：水波/航迹）
                try {
                    drawEffectsUnder();
                } catch (e) {
                    console.error('[drawGameScreen] drawEffectsUnder 失败:', e);
                }
                
                // 🟢 [性能优化] 绘制实体：使用for循环
                try {
                    const ducks = state.ducks;
                    if (ducks && Array.isArray(ducks)) {
                        for (let i = 0; i < ducks.length; i++) {
                            try {
                                const d = ducks[i];
                                if (d && d.onField) d.draw();
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制鸭子 ${i} 失败:`, e);
                            }
                        }
                    }
                    const drifters = state.drifters;
                    if (drifters && Array.isArray(drifters)) {
                        for (let i = 0; i < drifters.length; i++) {
                            try {
                                drifters[i].draw();
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制漂流物 ${i} 失败:`, e);
                            }
                        }
                    }
                    if (state.dog) {
                        try {
                            state.dog.draw();
                        } catch (e) {
                            console.error('[drawGameScreen] 绘制狗失败:', e);
                        }
                    }
                    try {
                        drawDogBowl();
                    } catch (e) {
                        console.error('[drawGameScreen] drawDogBowl 失败:', e);
                    }
                } catch (e) {
                    console.error('[drawGameScreen] 绘制实体失败:', e);
                }

                // 🟢 主界面水面特效（上层：泡泡/溅水）
                try {
                    drawEffectsOver();
                } catch (e) {
                    console.error('[drawGameScreen] drawEffectsOver 失败:', e);
                }
                
                // 🟢 [性能优化] 绘制粒子：使用for循环
                try {
                    const particles = state.particles;
                    if (particles && Array.isArray(particles)) {
                        for (let i = 0; i < particles.length; i++) {
                            try {
                                particles[i].draw();
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制粒子 ${i} 失败:`, e);
                            }
                        }
                    }
                    try {
                        updateParticles();
                        drawParticles();
                    } catch (e) {
                        console.error('[drawGameScreen] 更新/绘制粒子失败:', e);
                    }
                    
                    // 🟢 [性能优化] 绘制浮字：使用for循环
                    const floatTexts = state.floatTexts;
                    if (floatTexts && Array.isArray(floatTexts)) {
                        for (let i = 0; i < floatTexts.length; i++) {
                            try {
                                const t = floatTexts[i];
                                if (t) {
                                    drawText(t.text, t.x, t.y, t.size, t.color, { stroke: true, strokeWidth: 3, strokeColor: '#000' });
                                }
                            } catch (e) {
                                console.error(`[drawGameScreen] 绘制浮字 ${i} 失败:`, e);
                            }
                        }
                    }
                } catch (e) {
                    console.error('[drawGameScreen] 绘制特效失败:', e);
                }
                
                try {
                    drawTrail();
                    drawWeatherOverlay();
                } catch (e) {
                    console.error('[drawGameScreen] drawTrail/drawWeatherOverlay 失败:', e);
                }
                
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
                try {
                    updateClickableCandidates();
                } catch (e) {
                    console.error('[drawGameScreen] updateClickableCandidates 失败:', e);
                }
                
                // 绘制 UI
                try {
                    drawUI(penaltyDensity);
                    drawWeatherUI();
                } catch (e) {
                    console.error('[drawGameScreen] 绘制UI失败:', e);
                }
                
                try {
                    if (state.flyItems && Array.isArray(state.flyItems)) {
                        state.flyItems.forEach(c => {
                            try {
                                if (c) c.draw();
                            } catch (e) {
                                console.error('[drawGameScreen] 绘制飞行物品失败:', e);
                            }
                        });
                        if (!state.isPausedForAd) {
                            state.flyItems.forEach(c => {
                                try {
                                    if (c) c.update();
                                } catch (e) {
                                    console.error('[drawGameScreen] 更新飞行物品失败:', e);
                                }
                            });
                            state.flyItems = state.flyItems.filter(c => c && c.life > 0);
                        }
                    }
                } catch (e) {
                    console.error('[drawGameScreen] 处理飞行物品失败:', e);
                }
                
                try {
                    drawNotifications();
                } catch (e) {
                    console.error('[drawGameScreen] drawNotifications 失败:', e);
                }
                
                // 🟢 [需求6] 绘制弹窗（使用 ModalManager）
                try {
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
                                try {
                                    const { drawWarehouseModal } = require('../ui/warehouse_modal.js');
                                    drawWarehouseModal();
                                } catch (e) {
                                    console.error('[game] drawWarehouseModal error:', e);
                                    drawWarehousePopup(); // 回退到旧版本
                                }
                                break;
                            case 'quests':
                                drawQuestsPopup();
                                break;
                            case 'pause':
                                drawPause();
                                break;
                            case 'settings':
                                const { drawSettingsModal } = require('../ui/settings_modal.js');
                                drawSettingsModal();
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
                } catch (e) {
                    // 🟢 [错误处理] 使用统一的错误处理函数
                    try {
                        // 尝试从 game.js 获取 handleViewError
                        const gameModule = require('../../game.js');
                        if (gameModule && typeof gameModule.handleViewError === 'function') {
                            gameModule.handleViewError(e, 'drawGameScreen弹窗');
                        } else {
                            // 如果无法获取，使用本地处理
                            const errorMsg = e?.errMsg || e?.message || String(e) || '';
                            if (errorMsg.toLowerCase().includes('systemerror') || 
                                errorMsg.toLowerCase().includes('not found')) {
                                // 静默忽略视图节点错误
                            } else {
                                console.error('[drawGameScreen] 绘制弹窗失败:', e);
                            }
                        }
                    } catch (requireError) {
                        // require 失败时的降级处理
                        const errorMsg = e?.errMsg || e?.message || String(e) || '';
                        if (!errorMsg.toLowerCase().includes('systemerror') && 
                            !errorMsg.toLowerCase().includes('not found')) {
                            console.error('[drawGameScreen] 绘制弹窗失败:', e);
                        }
                    }
                }
            } catch (e) {
                // 🟢 [错误处理] 静默处理视图节点错误
                const errorMsg = e?.errMsg || e?.message || String(e) || '';
                const errorStr = errorMsg.toLowerCase();
                if (errorStr.includes('systemerror') || errorStr.includes('not found') || 
                    errorStr.includes('parent') || errorStr.includes('textview') || 
                    errorStr.includes('imageview')) {
                    // 静默忽略视图节点错误
                } else {
                    console.error('[drawGameScreen] 绘制游戏世界失败:', e);
                }
            }
        }
        
        // 其他场景（这些场景在 game screen 中处理）
        try {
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
                // 🟢 [已删除] 研究面板已移除
                return;
            }
        } catch (e) {
            // 🟢 [错误处理] 静默处理视图节点错误
            const errorMsg = e?.errMsg || e?.message || String(e) || '';
            const errorStr = errorMsg.toLowerCase();
            if (errorStr.includes('systemerror') || errorStr.includes('not found') || 
                errorStr.includes('parent') || errorStr.includes('textview') || 
                errorStr.includes('imageview')) {
                // 静默忽略视图节点错误
            } else {
                console.error('[drawGameScreen] 绘制其他场景失败:', e);
            }
        }
    } catch (e) {
        // 🟢 [错误处理] 最外层错误捕获，确保即使出错也能显示背景
        const errorMsg = e?.errMsg || e?.message || String(e) || '';
        const errorStr = errorMsg.toLowerCase();
        if (!errorStr.includes('systemerror') && !errorStr.includes('not found') && 
            !errorStr.includes('parent') && !errorStr.includes('textview') && 
            !errorStr.includes('imageview')) {
            console.error('[drawGameScreen] 严重错误:', e);
        }
        // 至少显示背景
        try {
            drawBackgroundCover(IMG.bg_lobby || IMG.bg);
        } catch (bgError) {
            // 背景绘制失败也静默处理视图节点错误
            const bgErrorMsg = bgError?.errMsg || bgError?.message || String(bgError) || '';
            const bgErrorStr = bgErrorMsg.toLowerCase();
            if (!bgErrorStr.includes('systemerror') && !bgErrorStr.includes('not found')) {
                console.error('[drawGameScreen] 连背景都无法绘制:', bgError);
            }
        }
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
