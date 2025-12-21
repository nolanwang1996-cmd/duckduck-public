/**
 * 🎮 游戏核心逻辑 (v105.1 紧急修复版)
 * 修复：引用路径错误导致的黑屏
 */
const { db, screenWidth, screenHeight, topOffset } = require('./env.js');
const { CONF, isDuckUnlocked, getCurrentLevelNumber } = require('./config.js');
const { AUDIO, IMG } = require('./resources.js');
const { vibrate } = require('./utils.js');
const { state, spawnPlants, spawnParticle, showMsg, spawnFloatText, Duck, Plant, Particle, Drifter, Dog, FlyItem } = require('./model.js');
// 🟢 [统一关卡系统] 移除 LevelManager 依赖，统一使用 LEVELS_FRESH
const { LEVELS, getLevelsFresh } = require('./levels_config.js');  // 🟢 [批次11] 关卡配置

// ===============================
// DEV AUTOPLAY BOT CONFIG
// ===============================
// 注意：这是 DEV 工具，默认建议关闭；需要跑压测时再开启
const DEV_AUTOPLAY = false;              // 总开关
const DEV_BOT_MAX_RUNS = 120;           // 自动跑多少局
const DEV_BOT_TICK_INTERVAL = 30;       // 每多少帧行动一次
const DEV_BOT_EXPORT_EVERY = 20;        // 每多少局落一次中间报告
const DEV_BOT_SANDBOX_NO_SAVE = true;   // Bot 运行时不写存档/不推进 meta

let userInfoBtn = null;
let lastUploadTime = 0; 
let isSaving = false; 
let pendingSave = false;
let isConfigLoading = true; 

// 🟢 [新增] 生鲜损耗 & 动态行情 常量
const DECAY_INTERVAL = 900;    // 腐烂周期：15秒 (15 * 60帧)
const DECAY_RATE = 0.10;       // 腐烂率：10%
const MARKET_INTERVAL = 1200;  // 🟢 行情刷新周期：20秒 (20 * 60帧)，缩短持续时间
const MARKET_HINT_TIME = 300;  // 🟢 预告时间：刷新前5秒
const HARVEST_BOT_INTERVAL = 60;  // 收割机器人跳刀间隔（帧）
const FERTILIZER_DURATION = 1800; // 30秒
const MARKET_CARD_DURATION = 1800; // 30秒
const ICE_PACK_DURATION = 3600;   // 60秒
const BIO_CLEANER_REFUND = 0.01;  // 每个清除的浮萍返还多少金币
const ANTIBIOTIC_ENERGY = 40;
const REJUVENATE_GROWTH = 40;

// 🟢 [解锁用途提示] 鸭子解锁时的用途说明字典
const DUCK_UNLOCK_TIPS = {
  normal: "基准鸭：各项均衡，适合打底。",
  cleaner: "磁铁鸭：不仅吃得快，还能把远处的浮萍吸过来！",
  golden: "黄金鸭：高收益，产出的金蛋更值钱。",
  diet: "节食鸭：维护成本极低，没浮萍吃也能下单。",
  cold_resistant: "耐寒鸭：寒冷环境的刚需选择。",
  night: "夜行鸭：夜晚更稳定，适合夜间关卡。",
  lantern: "灯笼鸭：照亮周围，那是夜班鸭子的守护神。",
  alchemist: "炼金鸭：可以直接把浮萍转化成金币，省去了捡蛋的麻烦。",
  medic: "医生鸭：有它在，再也不怕鸭子生病了。",
  elder: "长老鸭：光环效果，减少附近鸭子的饥饿成本和波动。",
  gambler: "赌徒鸭：高风险高收益，收益波动极大。",
  breeder: "繁殖鸭：成长极快，适合快速扩张。"
};

function toastDuckUnlocked(duckId, duckName) {
  const tip = DUCK_UNLOCK_TIPS[duckId];
  showMsg(tip ? `🔓 解锁：${duckName}｜${tip}` : `🔓 解锁：${duckName}`);
} 

// ===============================
// DEV BOT: allowed public actions
// ===============================
/**
 * 🟢 [唯一真理函数 / Bot 可用] 开始一局（run 层完整重置，不落盘）
 * @param {number} levelIndex - 关卡索引
 */
function startLevel(levelIndex = (state.levelIndex ?? 0)) {
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) {
        showMsg("没有关卡数据");
        return false;
    }
    if (!Number.isFinite(levelIndex)) levelIndex = 0;
    levelIndex = Math.max(0, Math.min(LEVELS_FRESH.length - 1, Math.floor(levelIndex)));

    // run reset（不碰 meta）
    state.plants = [];
    state.ducks = [];
    state.drifters = [];
    state.weasels = [];
    state.particles = [];
    state.floatTexts = [];
    state.notifications = [];
    state.flyItems = [];
    state.overflowPlants = 0;
    state.levelWon = false;
    state.isLevelClear = false;
    state.isGameOver = false;
    state.levelTimer = 0;
    // 🌸 [生态共鸣] 重置生态共鸣状态
    state.harmonyTimer = 0;
    state.isHarmonyActive = false;
    // 📱 [智能急单系统] 重置急单触发标志
    state.hasTriggeredFlashOrder = false;
    
    // 🟢 [性能优化] 重置空间网格
    plantGrid = null;

    // 进入关卡（keepAssets=false：完全重置本局）
    enterLevel(levelIndex, false);
    state.scene = 'playing';
    try {
        const { gotoScreen } = require('./screen_router.js');
        gotoScreen('game');
    } catch (e) {
        // ignore
    }
    return true;
}

/**
 * 🟢 [价格系统] 根据成长值计算价格倍率（每5%一个梯度）
 * @param {number} growth - 成长值（0-100）
 * @returns {number} 价格倍率
 */
function getGrowthPriceMultiplier(growth) {
    if (growth < 40) {
        return 0.5; // 幼（<40%）：0.5x
    } else if (growth >= 40 && growth < 45) {
        return 0.8; // 40-45%: 0.8x
    } else if (growth >= 45 && growth < 50) {
        return 1.0; // 45-50%: 1.0x
    } else if (growth >= 50 && growth < 55) {
        return 1.3; // 50-55%: 1.3x
    } else if (growth >= 55 && growth < 60) {
        return 1.5; // 55-60%: 1.5x（最值钱）
    } else if (growth >= 60 && growth < 65) {
        return 1.45; // 60-65%: 1.45x
    } else if (growth >= 65 && growth < 70) {
        return 1.35; // 65-70%: 1.35x
    } else if (growth >= 70 && growth < 75) {
        return 1.2; // 70-75%: 1.2x
    } else if (growth >= 75 && growth <= 80) {
        return 1.0; // 75-80%: 1.0x
    } else if (growth > 80 && growth <= 85) {
        return 0.85; // 80-85%: 0.85x
    } else if (growth > 85 && growth <= 90) {
        return 0.75; // 85-90%: 0.75x
    } else {
        return 0.65; // >90%: 0.65x（严重贬值）
    }
}

/**
 * 🟢 [价格系统] 计算鸭子动态价格（考虑市场波动）
 * @param {string} duckType - 鸭子类型ID
 * @param {Object} duckConfig - 鸭子配置（可选，如果不提供则从 CONF.DUCK_TYPES 读取）
 * @returns {number} 动态价格
 */
function getDuckPrice(duckType, duckConfig = null) {
    const types = CONF.DUCK_TYPES || {};
    const config = duckConfig || types[duckType];
    if (!config) return CONF.DUCK_COST || 5;
    
    // 基础价格：优先 ducks.json 的 price；否则回退默认鸭价
    let basePrice = Number(config.price);
    if (!Number.isFinite(basePrice) || basePrice <= 0) {
        basePrice = Number(CONF.DUCK_COST || 5);
    }
    
    // 🟢 [价格递增] 同类鸭子购买价格递增（normal 豁免）
    if (duckType !== 'normal' && state && state.ducks) {
        // 统计已拥有的同类型鸭子数量（包括在场和鸭棚的）
        let ownedCount = 0;
        state.ducks.forEach(d => {
            if (d && d.duckType === duckType) {
                ownedCount++;
            }
        });
        
        // 每多拥有一只同类鸭子，价格上涨 30%
        if (ownedCount > 0) {
            const inflationRate = 1.3; // 30% 递增
            basePrice = basePrice * Math.pow(inflationRate, ownedCount);
        }
    }
    
    // 🟢 [市场波动] 根据关卡的市场波动调整价格
    let marketVolatility = 0;
    if (state.levelConfig && state.levelConfig.economy) {
        marketVolatility = Number(state.levelConfig.economy.marketVolatility) || 0;
        // 🟢 [调试] 只在第一次或配置变化时输出市场波动值（避免刷屏）
        const volKey = `vol_${state.levelConfig.id}_${marketVolatility}`;
        if (marketVolatility > 0 && !state._loggedVolatility) {
            state._loggedVolatility = volKey;
            console.log(`[getDuckPrice] 市场波动: ${marketVolatility}, 基础价格: ${basePrice.toFixed(2)}`);
        } else if (state._loggedVolatility !== volKey) {
            // 配置变化时重新输出
            state._loggedVolatility = volKey;
            console.log(`[getDuckPrice] 市场波动已更新: ${marketVolatility}, 基础价格: ${basePrice.toFixed(2)}`);
        }
    } else {
        // 🟢 [调试] 只在第一次错误时输出警告（避免刷屏）
        const errorKey = state.levelConfig ? 'econ_missing' : 'config_missing';
        if (!state._loggedPriceError || state._loggedPriceError !== errorKey) {
            state._loggedPriceError = errorKey;
            if (state.levelConfig) {
                console.warn(`[getDuckPrice] levelConfig 存在但 economy 不存在`, state.levelConfig);
            } else {
                console.warn(`[getDuckPrice] state.levelConfig 不存在`);
            }
        }
    }
    
    // 应用市场波动（±波动率）
    if (marketVolatility > 0) {
        // 使用时间作为随机种子，确保同一关卡内价格稳定
        const timeSeed = (state.frameCount || 0) % 3600; // 每60秒一个周期
        const volatilityFactor = 1.0 + (Math.sin(timeSeed / 100) * marketVolatility);
        const finalPrice = basePrice * volatilityFactor;
        // 🟢 [调试] 大幅减少输出频率：每60秒（3600帧）输出一次，避免刷屏
        if (state.frameCount % 3600 === 0 && state.frameCount > 0) {
            console.log(`[getDuckPrice] 波动计算: timeSeed=${timeSeed}, factor=${volatilityFactor.toFixed(3)}, 价格=${basePrice.toFixed(2)} -> ${finalPrice.toFixed(2)}`);
        }
        basePrice = finalPrice;
    }
    
    // 确保价格不为负且不低于最小值
    return Math.max(0.5, basePrice);
}

/**
 * 🟢 [唯一真理函数 / Bot 可用] 买鸭（使用统一扣费入口，不直接改钱）
 * @param {string} duckType - ducks.json type id
 */
function buyDuck(duckType = 'normal') {
    const types = CONF.DUCK_TYPES || {};
    if (!duckType || !types[duckType]) return false;
    if (!isDuckUnlocked(duckType, state, types)) return false;

    // 🟢 [价格系统] 使用动态价格计算
    const price = getDuckPrice(duckType, types[duckType]);
    if (!Number.isFinite(price) || price <= 0) return false;

    const maxField = getMaxActiveDucks();
    const onFieldCount = (state.ducks || []).filter(d => d && d.onField).length;
    if (onFieldCount >= maxField && (state.ducks || []).length >= 80) {
        // run 安全阀：避免 Bot 失控堆积
        return false;
    }

    const { spend } = require('./economy.js');
    if (!spend(price, `buy_duck_${duckType}`)) return false;

    // ✅ [战术统计系统] 买鸭行为归因到当前战术
    if (state.tacticStats && state.tacticStats.selected) {
        const tid = state.tacticStats.selected;
        if (!state.tacticStats.used[tid]) {
            state.tacticStats.used[tid] = {
                income: 0,
                expense: 0,
                actions: 0
            };
        }
        state.tacticStats.used[tid].actions += 1;
    }

    const d = new Duck(null, { type: duckType });
    d.buyPrice = price;
    // 🟢 [修复套利] 记录买入时间和卖出冷却
    const runTime = state.runTime || (state.frameCount || 0) / 60; // 秒
    d.boughtAt = runTime;
    d.lastSellAllowedAt = runTime + 6; // 6秒卖出冷却（防秒卖套利）
    d.onField = onFieldCount < maxField;
    state.ducks.push(d);
    return true;
}

/**
 * 🟢 [任务⑩] 获取已解锁的鸭子ID列表
 * @param {Object} state - 游戏状态
 * @returns {Array<string>} 已解锁的鸭子ID列表
 */
function getUnlockedDuckIds(state) {
    const types = CONF.DUCK_TYPES || {};
    const unlocked = [];
    
    Object.keys(types).forEach((id) => {
        if (isDuckUnlocked(id, state, types)) {
            unlocked.push(id);
        }
    });
    
    return unlocked;
}

// 🟢 [批次3] ducks.json 解锁：同步 state.unlockedDuckTypes，并在关卡/鸭棚升级时提示
function syncUnlockedDucksAndToast(reason) {
    // 🟢 [DEV Bot] 沙盒模式：不推进 meta/unlockedDuckTypes（避免污染真实进度）
    if (DEV_AUTOPLAY && state._devBotActive && DEV_BOT_SANDBOX_NO_SAVE) {
        return;
    }
    if (!state.unlockedDuckTypes) state.unlockedDuckTypes = [];
    const types = CONF.DUCK_TYPES || {};
    const before = new Set(state.unlockedDuckTypes);

    // 同步：满足 unlock 条件的全部加入 unlockedDuckTypes（兼容旧逻辑依赖）
    Object.keys(types).forEach((id) => {
        if (isDuckUnlocked(id, state, types) && !before.has(id)) {
            state.unlockedDuckTypes.push(id);
            before.add(id);
        }
    });

    // toast：只提示"本次触发点"新增解锁的鸭（value 精确等于当前），并做去重
    state._unlockedToastShown = state._unlockedToastShown || {};
    if (reason === 'level') {
        const lvl = getCurrentLevelNumber(state);
        if (state._unlockToastLevel === lvl) return;
        state._unlockToastLevel = lvl;
        Object.keys(types).forEach((id) => {
            const u = types[id]?.unlock;
            if (u && u.type === 'level' && Number(u.value) === lvl && isDuckUnlocked(id, state, types)) {
                // 🟢 [去重] 同一鸭只提示一次
                if (!state._unlockedToastShown[id]) {
                    state._unlockedToastShown[id] = true;
                    toastDuckUnlocked(id, types[id]?.name || id);
                    // 🟢 [防刷屏] 标记重要提示，让教学提示延后
                    state._justShowImportantToast = true;
                    setTimeout(() => { state._justShowImportantToast = false; }, 2000);
                }
            }
        });
    } else if (reason === 'barn') {
        const barnLv = Math.max(1, Math.floor(Number(state.barnLevel) || 1));
        if (state._unlockToastBarn === barnLv) return;
        state._unlockToastBarn = barnLv;
        Object.keys(types).forEach((id) => {
            const u = types[id]?.unlock;
            if (u && u.type === 'barn' && Number(u.value) === barnLv && isDuckUnlocked(id, state, types)) {
                // 🟢 [去重] 同一鸭只提示一次
                if (!state._unlockedToastShown[id]) {
                    state._unlockedToastShown[id] = true;
                    toastDuckUnlocked(id, types[id]?.name || id);
                    // 🟢 [防刷屏] 标记重要提示，让教学提示延后
                    state._justShowImportantToast = true;
                    setTimeout(() => { state._justShowImportantToast = false; }, 2000);
                }
            }
        });
    }
}

// 🟢 [批次E] 鸭棚扩建效果应用（唯一显性升级点）
function applyBarnEffects() {
    const upgrades = CONF.BARN_UPGRADES || [];
    const lvl = Math.max(1, Math.min(6, Number(state.barnLevel) || 1));
    state.barnLevel = lvl;

    const cfg = upgrades.find(u => u.level === lvl) || upgrades[0] || { maxActiveDucks: 6, effects: [] };
    const cap = cfg.maxActiveDucks || 6;

    // 关卡限制（CONF.MAX_FIELD_DUCKS 可能被 applyLevelConfig 设置）
    const levelCap = CONF.MAX_FIELD_DUCKS || 10;
    state.maxActiveDucks = Math.min(levelCap, cap);

    // 罚款/污染惩罚倍率
    const hasFineMinus = (cfg.effects || []).includes('overflowFineMinus10') || lvl >= 5;
    const hasPollutionMinus = (cfg.effects || []).includes('pollutionPenaltyMinus10') || lvl >= 6;
    state.barnOverflowFineMul = hasFineMinus ? 0.90 : 1.0;
    state.barnPollutionPenaltyMul = hasPollutionMinus ? 0.90 : 1.0;

    // 自动收蛋占位
    state.barnAutoEgg = ((cfg.effects || []).includes('autoEgg') || lvl >= 4);
}

function getMaxActiveDucks() {
    return Number(state.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10) || 10;
}

/**
 * 🟢 [鸭棚容量限制] 计算鸭棚容量（床位）
 * 基础容量10，每升级+5
 * @returns {number} 鸭棚容量
 */
function getBarnCapacity() {
    const baseCapacity = 10;
    const capacityPerLevel = 5;
    const barnLevel = Math.max(1, Number(state.barnLevel) || 1);
    return baseCapacity + (barnLevel - 1) * capacityPerLevel;
}

/**
 * 🟢 [鸭棚容量限制] 获取当前鸭棚内的鸭子数量
 * @returns {number} 鸭棚内鸭子数量
 */
function getBarnDuckCount() {
    if (!state.ducks || state.ducks.length === 0) return 0;
    let count = 0;
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (d && d.onField === false) {
            count++;
        }
    }
    return count;
}

// 📺 广告实例
let videoAdRescue = null;
let videoAdNight = null;

// 📺 广告回调句柄
const rescueAdHandler = (res) => {
    if (res && res.isEnded) {
        // 🟢 [救援增强] 治愈所有鸭子（无论在场上还是鸭棚）：HP=100, energy=100, isSick=false
        if (state.ducks && state.ducks.length > 0) {
            state.ducks.forEach(d => {
                if (d) {
                    // 初始化 hp 和 maxHp（向后兼容）
                    if (d.hp === undefined) d.hp = 100;
                    if (d.maxHp === undefined) d.maxHp = 100;
                    // 完全治愈
                    d.hp = d.maxHp;
                    d.energy = 100;
                    d.isSick = false;
                }
            });
        }
        
        if (state.adContext === 'extinct') {
            spawnPlants(60);
            state.sunlight = 50;
            showMsg("✅ 生态重建完成 (60株) + 全员治愈！");
        } else if (state.adContext === 'flood') {
            state.plants = state.plants.filter(() => Math.random() > 0.6); 
            state.overflowPlants = 0;
            state.sunlight = 50;
            // 🟢 [出战限制] 只影响在水面的鸭子
            state.ducks.forEach(d => { if (d && d.onField) d.overeatVal = 0; });
            // 🟢 [鸭棚系统] 所有新获得的鸭子默认在鸭棚
            const { Duck } = require('./model.js');
            state.ducks.push(new Duck(null, { type: 'normal' })); // 🟢 [修复] 使用 normal 类型
            state.ducks.push(new Duck(null, { type: 'normal' })); // 🟢 [修复] 使用 normal 类型
            showMsg("✅ 疏通成功 (剩40%) + 🦆x2 + 全员治愈！");
        }
        saveGame();
    } else {
        showMsg("❌ 只有看完广告才能救急哦");
    }
    state.isPausedForAd = false;
    state.adContext = null;
};

const nightAdHandler = (res) => {
    if (res && res.isEnded) {
        let cycle = (CONF.DAY_DURATION + CONF.NIGHT_DURATION) || 3600;
        let currentCycle = Math.floor(state.dayNightTimer / cycle);
        state.dayNightTimer = (currentCycle + 1) * cycle; 
        state.isNight = false;
        // 🟢 [出战限制] 只影响在水面的鸭子
        state.ducks.forEach(d => { if (d.onField) d.isPanicked = false; });
        showMsg("☀️ 天亮了！");
        saveGame();
    } else {
        showMsg("❌ 只有看完广告才能跳过黑夜");
    }
    state.isPausedForAd = false;
};

function initAds() {
    if (!wx.createRewardedVideoAd) return;

    if (!videoAdRescue) {
        videoAdRescue = wx.createRewardedVideoAd({ adUnitId: 'adunit-79fed6f39eccc237' });
        videoAdRescue.onError(err => console.error('Rescue Ad Error:', err));
    }
    videoAdRescue.offClose(rescueAdHandler);
    videoAdRescue.onClose(rescueAdHandler);

    if (!videoAdNight) {
        videoAdNight = wx.createRewardedVideoAd({ adUnitId: 'adunit-c61a220fbdc6ca84' });
        videoAdNight.onError(err => console.error('Night Ad Error:', err));
    }
    videoAdNight.offClose(nightAdHandler);
    videoAdNight.onClose(nightAdHandler);
}

function showRescueAd(type) {
    if (!videoAdRescue) {
        showMsg("🚫 广告加载中...");
        return;
    }
    state.isPausedForAd = true;
    state.adContext = type;
    
    let title = type === 'extinct' ? '⚠️ 生态灭绝预警' : '⚠️ 水质污染罚款预警';
    let content = type === 'extinct' 
        ? '浮萍即将灭绝！\n观看视频：恢复60株浮萍 + 调整阳光？' 
        : '浮萍严重水质污染！\n观看视频：清理60%库存 + 调整阳光 + 送2只鸭子？';

    wx.showModal({
        title: title,
        content: content,
        confirmText: "观看救急",
        cancelText: "放弃",
        success: (res) => {
            if (res.confirm) {
                videoAdRescue.show().catch(() => {
                    videoAdRescue.load().then(() => videoAdRescue.show()).catch(err => {
                        state.isPausedForAd = false;
                        showMsg("🚫 广告暂时无法播放");
                    });
                });
            } else {
                state.isPausedForAd = false;
                state.adContext = null;
            }
        }
    });
}

function showNightSkipAd() {
    if (!videoAdNight) {
        showMsg("🚫 广告加载中...");
        return;
    }
    state.isPausedForAd = true;
    videoAdNight.show().catch(() => {
        videoAdNight.load().then(() => videoAdNight.show()).catch(err => {
            state.isPausedForAd = false;
            showMsg("🚫 广告暂时无法播放");
        });
    });
}

function checkEcologicalCrisis(density) {
    if (state.isPausedForAd) return;
    
    // 🟢 Level 2 死局监测：旧鸭换天鹅
    // 条件更严格：必须玩了至少2分钟，且真的有很多荷花
    if (state.level === 2 && !state.deadlockProtectionShown) {
        let framesInLevel = state.frameCount - (state.levelStartFrame || 0);
        
        // 至少玩了2分钟（7200帧）才检测死局
        if (framesInLevel < 7200) return;
        
        // 🟢 [出战限制] 只计算在水面的鸭子
        let normalDucks = state.ducks.filter(d => d.onField && d.type !== 'goose').length;
        let gooseCount = state.ducks.filter(d => d.onField && d.type === 'goose').length;
        let lotusCount = state.plants.filter(p => !p.isDead && p.isLotus).length;
        
        // 触发条件：钱<60 且 没有天鹅 且 荷花>=3（降低阈值）且 有普通鸭子可换
        if (state.money < 60 && gooseCount === 0 && lotusCount >= 3 && normalDucks >= 2) {
            state.deadlockProtectionShown = true;
            
            wx.showModal({
                title: '🦆 清理工小哥',
                content: `老板，池塘里有 ${lotusCount} 朵荷花了！\n普通鸭子不吃荷花，我可以帮你把 ${normalDucks} 只普通鸭子换成 1 只天鹅！\n\n（天鹅吃开花的荷花才产钻石 ¥8.00）`,
                confirmText: '换！',
                cancelText: '不用',
                success: (res) => {
                    if (res.confirm) {
                        // 🟢 [前置清理] 移除死亡过滤，只保留天鹅
                        state.ducks = state.ducks.filter(d => d.type === 'goose');
                        // 🟢 [鸭棚系统] 所有新获得的鸭子默认在鸭棚
                        let swan = new Duck('goose');
                        swan.x = screenWidth / 2;
                        swan.y = screenHeight / 2;
                        // 新天鹅默认在鸭棚（onField = false），已在构造函数中设置
                        state.ducks.push(swan);
                        
                        spawnFloatText(`🦢 +1`, screenWidth / 2, screenHeight / 2 - 50, 30, '#9C27B0');
                        showMsg(`✅ 已用 ${normalDucks} 只鸭子换取 1 只天鹅！`);
                        vibrate('heavy');
                        AUDIO.play('coin');
                        saveGame();
                    }
                }
            });
            return;
        }
    }
    
    // 原有逻辑：浮萍灭绝救援
    if (state.plants.length <= 3 && state.overflowPlants <= 0 && state.money < 20 && state.inventory.fodder_sos <= 0) {
        if (!state.lastRescueTime || state.frameCount - state.lastRescueTime > 1800) {
             state.lastRescueTime = state.frameCount;
             showRescueAd('extinct');
             return;
        }
    }

    // 原有逻辑：浮萍泛滥救援
    if (density > 0.95) {
        if (!state.lastRescueTime || state.frameCount - state.lastRescueTime > 1800) {
             state.lastRescueTime = state.frameCount;
             showRescueAd('flood');
        }
    }
}

// 🔢 强力数值清洗
function safeInt(val, defaultVal = 0) {
    if (typeof val !== 'number' || isNaN(val)) return defaultVal;
    return Math.floor(val);
}

function doLogin(btnStyle, onLoginSuccess) {
    if (state.avatarUrl) { 
        if(onLoginSuccess) onLoginSuccess(); 
        return; 
    }

    // 🟢 [稳定性] 只允许在大厅创建 UserInfoButton（避免游戏中途创建/更新导致 view parent not found 崩溃）
    if (state.screen && state.screen !== 'lobby') {
        console.warn('[doLogin] blocked createUserInfoButton outside lobby, screen=', state.screen);
        state.playerName = state.playerName || ("游客" + Math.floor(Math.random()*100));
        if(onLoginSuccess) onLoginSuccess();
        return;
    }

    if (userInfoBtn) {
        userInfoBtn.destroy();
        userInfoBtn = null;
    }

    // 兼容：btnStyle 为空时给一个安全默认值，避免访问 null.left 直接崩溃
    if (!btnStyle) {
        btnStyle = { left: 0, top: 0, width: screenWidth, height: 40, backgroundColor: 'rgba(0,0,0,0)' };
    }

    let safeStyle = {
        left: safeInt(btnStyle.left),
        top: safeInt(btnStyle.top),
        width: safeInt(btnStyle.width, screenWidth),
        height: safeInt(btnStyle.height, 40),
        backgroundColor: btnStyle.backgroundColor || 'rgba(0,0,0,0)',
        color: '#ffffff',
        textAlign: 'center',
        fontSize: 16,
        borderRadius: 4
    };

    try {
        userInfoBtn = wx.createUserInfoButton({ type: 'text', text: '', style: safeStyle });
        userInfoBtn.onTap((res) => {
            if (res.userInfo) {
                loadSave(); 
                state.playerName = res.userInfo.nickName; 
                state.avatarUrl = res.userInfo.avatarUrl;
                
                if (userInfoBtn) {
                    userInfoBtn.destroy(); 
                    userInfoBtn = null; 
                }
                
                saveGame(); 
                if(onLoginSuccess) onLoginSuccess();
            } else { 
                showMsg("需要授权才能记录排行哦~"); 
            }
        });
    } catch (e) {
        console.error("创建登录按钮失败", e);
        state.playerName = "游客" + Math.floor(Math.random()*100);
        if(onLoginSuccess) onLoginSuccess();
    }
}

function destroyLoginButton() {
    try {
        if (userInfoBtn) {
            userInfoBtn.destroy();
            userInfoBtn = null;
        }
    } catch (e) {
        userInfoBtn = null;
    }
}

function openGameClub() { if (wx.createPageManager) { const pageManager = wx.createPageManager(); const openLink = "-SSEykJvFV3pORt5kTNpS5iRPmKyWrWDilFxmabLAwwzn1JqqN1bhBh_-_LqzRUrh_8hg0I3MIOiMonTRIU7ja-2J7xDFkYmKVErLe-Wy0A9PU0vo7QJw661nTcWN-YH7tM6XLOqPW-Al3fc6DKRjDZxTb5qqBxwOYMOLSNTVvVTvPDOkLNSTT-1JAsfQS1kXPSIy4zhMSOSwlsgztO8obkoU58UWmvktVIUias-CScNxDkGnsd6u74B-668Thr1E2-83780i4zbv7nrayzE9izbqwZ45ZnucdVARAn2pD-6nXlGwUQMb7UTFx3vcXVdlOwywoQqLqAR7yq26NWcbQ"; pageManager.load({ openlink: openLink }).then((res) => { pageManager.show(); }).catch((err) => { wx.showModal({ title: '提示', content: '无法打开游戏圈', showCancel: false }); }); } else { wx.showToast({ title: '微信版本过低', icon: 'none' }); } }
function openFeedback() {
    if (!state.avatarUrl) {
        showMsg('请先在大厅完成登录后再提交反馈');
        return;
    }
    wx.showModal({
        title: '✍️ 意见反馈',
        content: '',
        editable: true,
        placeholderText: '遇到Bug或有建议？',
        confirmText: '提交',
        success: (res) => { if (res.confirm && res.content) submitFeedbackToCloud(res.content); }
    });
}
function submitFeedbackToCloud(content) { wx.showLoading({ title: '提交中...' }); wx.cloud.callFunction({ name: 'submitFeedback', data: { content: content, userInfo: { name: state.playerName, avatar: state.avatarUrl }, gameInfo: { level: state.level, money: state.money } }, success: res => { wx.hideLoading(); wx.showToast({ title: '收到！感谢反馈', icon: 'success' }); }, fail: err => { wx.hideLoading(); showMsg("❌ 提交失败"); } }); }

function initLevel() { 
    // 🟢 [统一关卡系统] 统一使用 LEVELS_FRESH，不再使用 LevelManager
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) {
        console.error('[关卡系统] LEVELS_FRESH 为空，无法初始化关卡');
        return;
    }
    
    // 确保 levelIndex 有效
    if (state.levelIndex === undefined || state.levelIndex < 0) {
        state.levelIndex = 0;
    }
    // 🟢 [修复] 只对静态关卡（前20关）进行限制，允许 levelIndex >= 20 使用动态生成
    const STATIC_LEVEL_COUNT = 20;
    if (state.levelIndex < STATIC_LEVEL_COUNT && state.levelIndex >= LEVELS_FRESH.length) {
        state.levelIndex = LEVELS_FRESH.length - 1;
    }
    
    // 🎭 [AI导演系统] 如果关卡索引 >= 20，使用动态生成
    let levelConfig;
    if (state.levelIndex >= STATIC_LEVEL_COUNT) {
        const { generateProceduralLevel } = require('./levels_config.js');
        levelConfig = generateProceduralLevel(state.levelIndex, state.playerProfile);
        console.log(`[AI导演] 生成动态关卡 Lv.${state.levelIndex + 1}，玩家风格: ${state.playerProfile?.style || 'balanced'}`);
    } else {
        // 前20关使用静态配置
        levelConfig = LEVELS_FRESH[state.levelIndex];
    }
    
    if (!levelConfig) {
        console.error(`[关卡系统] 关卡索引 ${state.levelIndex} 无效`);
        return;
    }
    
    // 应用关卡配置（会设置 state.levelConfig, state.level, state.levelInfo 等）
    applyLevelConfig(levelConfig);
    
    // 🟢 [修复] 如果 state.money 还没有被设置，则设置它（从关卡配置）
    if (state.money === undefined || state.money === null) {
        const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
        const baseMoneyStart = levelConfig.moneyStart || CONF.INIT_MONEY;
        state.money = baseMoneyStart + upgradeBonus;
    }
    
    // 🟢 [修复] 计算本关的起始金额（考虑升级加成）
    // 关键：startMoney 应该始终设置为关卡配置的起始金额，而不是当前 state.money
    // 因为从存档加载时，state.money 可能已经包含了本关挣的钱，导致计算不准确
    const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
    const baseMoneyStart = levelConfig.moneyStart || CONF.INIT_MONEY;
    const expectedStartMoney = baseMoneyStart + upgradeBonus;
    
    // 🟢 [修复] 在设置完 state.money 后，记录本关起始金额（用于关卡完成检查）
    if (!state.levelStats) {
        state.levelStats = {
            overflowFines: 0,
            sellDuckCount: 0,
            usedDuckTypes: [],
            startTime: state.frameCount || 0,
            startMoney: 0
        };
    }
    
    // 🟢 [修复] 关键修复：如果 levelStats.startMoney 已经存在且有效，说明是从存档加载，不要重新设置
    // 只有在 startMoney 未设置或为0时，才设置为关卡配置的起始金额
    // 🟢 [修复] 如果 startMoney 为0但 state.money 已经大于 expectedStartMoney，说明已经挣了钱，需要修复 startMoney
    if (state.levelStats.startMoney === undefined || state.levelStats.startMoney === null || state.levelStats.startMoney === 0) {
        // 检查是否已经挣了钱（state.money > expectedStartMoney）
        if (state.money > expectedStartMoney) {
            // 已经挣了钱，说明 startMoney 应该被设置为 expectedStartMoney，但之前没有设置
            // 这种情况可能是因为 initLevel() 在卖蛋之后才被调用
            console.warn(`[initLevel] 检测到异常：当前金额(${state.money.toFixed(2)}) > 预期起始金额(${expectedStartMoney.toFixed(2)})，但 startMoney 未设置。修复中...`);
            state.levelStats.startMoney = expectedStartMoney;
            console.log(`[initLevel] 已修复 startMoney = ${expectedStartMoney.toFixed(2)}, 当前金额: ${state.money.toFixed(2)}, 本关已挣: ${(state.money - expectedStartMoney).toFixed(2)}`);
        } else {
            // 新关卡开始，设置起始金额
            if (state.money < expectedStartMoney) {
                state.money = expectedStartMoney;
            }
            state.levelStats.startMoney = expectedStartMoney;
            console.log(`[initLevel] 新关卡开始，设置起始金额: ${expectedStartMoney.toFixed(2)}, 当前金额: ${state.money.toFixed(2)}`);
        }
    } else {
        // 从存档加载，使用已保存的 startMoney
        // 🟢 [修复] 但如果 startMoney 明显错误（比如大于当前金额），需要修复
        if (state.levelStats.startMoney > state.money) {
            console.warn(`[initLevel] 检测到异常：startMoney(${state.levelStats.startMoney.toFixed(2)}) > 当前金额(${state.money.toFixed(2)})，修复中...`);
            // 🟢 [修复视图错误] 延迟修复，避免在视图更新时触发错误
            setTimeout(() => {
                try {
                    state.levelStats.startMoney = expectedStartMoney;
                    console.log(`[initLevel] 已修复 startMoney = ${expectedStartMoney.toFixed(2)}`);
                } catch (e) {
                    console.warn('[initLevel] 修复 startMoney 时出错（已忽略）:', e);
                }
            }, 100);
        } else {
            console.log(`[initLevel] 从存档恢复，使用已保存的起始金额: ${state.levelStats.startMoney.toFixed(2)}, 当前金额: ${state.money.toFixed(2)}, 本关已挣: ${(state.money - state.levelStats.startMoney).toFixed(2)}`);
        }
    }
    state.levelStats.startTime = state.frameCount || 0; // 🟢 [修复] 确保 startTime 也被设置
    
    // 🟢 [统一关卡系统] state.levelInfo 从 levelConfig 构建
    // 🟢 [修复] 确保关卡号正确显示：优先使用 levelIndex + 1，如果没有则使用 levelConfig.id
    const displayLevelNum = Number.isFinite(state.levelIndex) ? state.levelIndex + 1 : (levelConfig.id || 1);
    state.levelInfo = {
        name: levelConfig.name || `关卡 ${displayLevelNum}`,
        title: levelConfig.name || `关卡 ${displayLevelNum}`,
        story: levelConfig.story || null,
        storyTitle: levelConfig.storyTitle || null,
        subGoal: levelConfig.subGoal || null,
        target: levelConfig.moneyTarget || 50
    };
    
    // 🟢 [指令9.3] 生成订单（每关刷新）
    const { generateOrders } = require('./orders.js');
    state.orders = generateOrders(levelConfig, { env: state.env });
    
    // 🟢 [修复] 移除这行，因为它会覆盖 applyLevelConfig 中设置的正确目标值
    // CONF.TARGET_MONEY 应该在 applyLevelConfig 中设置，不应该在这里被覆盖
    // CONF.TARGET_MONEY = Number.MAX_SAFE_INTEGER; 
    isConfigLoading = true;

    if (state.levelInfo.story) { state.showStory = true; state.storyScroll = 0; } 
    state.isNight = false; state.hasFirefly = false; state.dayNightTimer = 0; state.levelStartFrame = state.frameCount; state.emergencyTimer = 0;
    
    // 🟢 每关重置死局保护标记
    state.deadlockProtectionShown = false;
    
    // 🟢 [批次4-4] 初始化副目标（从 levelConfig 读取）
    if (levelConfig.subGoal) {
        state.subGoalType = levelConfig.subGoal.type;
        state.subGoalTarget = levelConfig.subGoal.target;
        state.subGoalProgress = 0;
    } else {
        state.subGoalType = null;
        state.subGoalTarget = 0;
        state.subGoalProgress = 0;
    }
    
    // 🟢 [统一关卡系统] 不再调用 loadCloudConfig，所有配置都在 applyLevelConfig 中处理 
    
    if (state.level === 5) { 
        // 🟢 [临时移除] 黄鼠狼初始化已暂时移除
        // state.weasels = []; 
        if (state.hasDog && !state.dog) state.dog = new Dog(); 
    }
    
    // 🟢 [切换新逻辑] 移除“养虾/变异浮萍/污染”旧系统初始化
}

function loadCloudConfig(levelId) { 
    /**
     * 🎯 本地配置加载（不再依赖云数据库）
     * 所有关卡数值在 js/level_config.js 中配置
     */
    const cfg = getLevelConfig(levelId);
    
    // === 基础数值 ===
    CONF.TARGET_MONEY = cfg.target || state.levelInfo.target || 999999;
    if (state.levelInfo) state.levelInfo.target = CONF.TARGET_MONEY;
    
    CONF.DUCK_COST = cfg.duck_cost || 5;
    state.duckPrice = CONF.DUCK_COST;
    
    CONF.PRICE_ROAST = cfg.roast_price || 8;
    CONF.HARVEST_INCOME = cfg.harvest_income || 0.02;
    CONF.PRICE_EGG = cfg.egg_price || 0.4;
    
    // === 成长系统 ===
    CONF.GROWTH_BASE = cfg.growth_base || 0;
    CONF.GROWTH_DENSITY = cfg.growth_density || 0.005;
    CONF.REPRODUCTION_RATE = cfg.reproduction_rate || 0.0035;
    CONF.SUN_POWER = cfg.sun_power || 6;
    
    // === 鸭子系统 ===
    CONF.DUCK_GROWTH_SPEED = cfg.duck_growth_speed || 1.0;
    CONF.LAY_EGG_RATE = cfg.lay_egg_rate || 100;
    
    // === 天鹅系统 ===
    if (cfg.swan_cost) CONF.SWAN_COST = cfg.swan_cost;
    if (cfg.swan_price) CONF.SELL_SWAN = cfg.swan_price;
    
    // === 荷花系统 ===
    CONF.LOTUS_CHANCE = cfg.lotus_chance || 0;
    if (cfg.lotus_explode_penalty) CONF.LOTUS_EXPLODE_PENALTY = cfg.lotus_explode_penalty;
    if (cfg.lotus_max_life) CONF.LOTUS_MAX_LIFE = cfg.lotus_max_life;
    if (cfg.swan_egg_price) CONF.PRICE_SWAN_EGG = cfg.swan_egg_price;
    
    // === 日夜系统 (Level 4+) ===
    if (cfg.day_duration) CONF.DAY_DURATION = cfg.day_duration;
    if (cfg.night_duration) CONF.NIGHT_DURATION = cfg.night_duration;
    if (cfg.firefly_cost) CONF.FIREFLY_COST = cfg.firefly_cost;
    if (cfg.panic_hunger_rate) CONF.PANIC_HUNGER_RATE = cfg.panic_hunger_rate;
    if (cfg.panic_move_speed) CONF.PANIC_MOVE_SPEED = cfg.panic_move_speed;
    
    // === 垃圾/宝箱系统 (Level 3+) ===
    if (cfg.trash_speed) CONF.TRASH_SPEED = cfg.trash_speed;
    
    // === 豪门风云系统 (Level 5) ===
    // 🟢 [移除] 暴食鸭子配置已移除
    if (cfg.dog_price) CONF.DOG_PRICE = cfg.dog_price;
    if (cfg.dog_fee) CONF.DOG_FEE = cfg.dog_fee;
    if (cfg.weasel_spawn_rate) CONF.WEASEL_SPAWN_RATE = cfg.weasel_spawn_rate;
    
    // 🟢 [切换新逻辑] 移除“养虾/变异浮萍/污染”旧系统配置
    
    // === 罚款系统 ===
    CONF.PENALTY_AMOUNT = cfg.penalty || 1;
    
    // 配置加载完成
    isConfigLoading = false;
    
    console.log(`📊 关卡 ${levelId} 配置已加载:`, {
        target: CONF.TARGET_MONEY,
        duck_cost: CONF.DUCK_COST,
        harvest_income: CONF.HARVEST_INCOME,
        egg_price: CONF.PRICE_EGG,
        growth_speed: CONF.DUCK_GROWTH_SPEED
    });
}

function checkGifts() { 
    const { earn } = require('./economy.js');
    wx.cloud.callFunction({ name: 'checkGift', success: res => { 
        if (res.result && res.result.success && res.result.totalAmount > 0) { 
            let amount = res.result.totalAmount; 
            earn(amount, 'system_gift', null, false);
            wx.showModal({ title: '🎁 系统礼物', content: `感谢你的反馈！塘主赠送了 ¥${amount.toFixed(2)} 资金！`, showCancel: false, confirmText: '收下' }); 
            vibrate('heavy'); 
            AUDIO.play('coin'); 
            saveGame(); 
        } 
    } }); 
}

function loadSave() {
    try {
        const data = wx.getStorageSync('duck_save_v46');
        if (data) {
            state.playerName = data.name || state.playerName; state.avatarUrl = data.avatar || null; 
            let loadedMoney = (data.money !== undefined) ? data.money : CONF.INIT_MONEY;
            let saveVersion = data.saveVersion || 1; // 默认旧版本为1
            let loadedLevel = data.level || 1;
            
            // 仅当 saveVersion 缺失（旧版本）才做迁移
            if (saveVersion < 2 && loadedMoney > 100000 && loadedLevel <= 5) {
                loadedMoney = loadedMoney / 100;
                // 迁移后写回存档（避免每次启动都迁移）
                data.money = loadedMoney;
                data.saveVersion = 2;
                wx.setStorageSync('duck_save_v46', data);
            }
            // 🟢 [修复] 临时保存存档资源（避免 applyLevelConfig 覆盖）
            let savedMoney = loadedMoney;
            let savedWarehouse = data.warehouse;
            let savedInventory = data.inventory;
            let savedUnlockedDuckTypes = data.unlockedDuckTypes || ['normal'];
            
            state.level = loadedLevel;
            state.maxMoney = data.maxMoney || 0;
            state.hasDog = (data.hasDog === true); state.hasBarrier = (data.hasBarrier === true);
            state.overflowPlants = data.overflow || 0;
            if (data.settings) state.settings = data.settings;
            // 🟢 [批次15] 恢复游戏模式和关卡索引
            state.gameMode = data.gameMode || 'campaign';
            // 🟢 [修复重置进度] 优先使用 levelIndex，如果不存在则从 level 计算
            // 但确保 levelIndex 和 level 保持一致
            if (data.levelIndex !== undefined && Number.isFinite(data.levelIndex)) {
                state.levelIndex = data.levelIndex;
                state.level = state.levelIndex + 1;  // 🟢 修复：确保 level 与 levelIndex 同步
            } else {
                // 兼容旧存档：从 level 计算 levelIndex
                state.levelIndex = Math.max(0, loadedLevel - 1);
                state.level = loadedLevel;
            }
            // 🟢 [修复] 恢复鸭子购买价格（兼容旧存档）
            state.duckBuyPrice = data.duckBuyPrice || {};
            // 🟢 [批次18] 恢复研究系统
            // 🟢 [已删除] 研究系统UI已移除，保留meta字段以兼容旧存档（升级效果仍生效）
            if (data.meta) {
                state.meta = data.meta;
            } else {
                state.meta = {
                    researchPoints: 0,
                    upgrades: {
                        startMoney: 0, duckweedCap: 0, overflowFine: 0,
                        barnCapacity: 0, sellPremium: 0, shopRefresh: 0
                    }
                };
            }
            // 🟢 [批次21] 恢复引导系统
            if (data.tutorial) {
                state.tutorial = data.tutorial;
            } else {
                // 新存档启用引导
                state.tutorial = {
                    enabled: true,
                    step: 0,
                    completed: false
                };
            }
            // 🟢 [批次23] 恢复图鉴系统
            if (data.dex) {
                state.dex = data.dex;
            } else {
                state.dex = { discoveredTypes: ['normal'] };
            }
            // 🟢 [批次23] 恢复任务系统
            if (data.quests) {
                state.quests = data.quests;
            } else {
                state.quests = {
                    dailySeed: null,
                    daily: [],
                    progress: {},
                    claimed: {}
                };
            }
            // 🛑 [修复关键bug] 鸭子资产数据必须在 records 判断之外恢复，否则旧存档会丢失鸭子！
            // 🟢 [鸭子资产持久化] 恢复资产池和上场列表
            state.ownedDucks = data.ownedDucks || [];
            state.fieldDuckIds = data.fieldDuckIds || [];
            state.barnDuckIds = data.barnDuckIds || []; // 🟢 [修复] 恢复鸭棚鸭子列表
            
            // 🟢 [修复] 恢复关卡统计数据（包括 startMoney）
            if (data.levelStats) {
                state.levelStats = {
                    startMoney: data.levelStats.startMoney || 0,
                    startTime: data.levelStats.startTime || 0,
                    overflowFines: data.levelStats.overflowFines || 0,
                    sellDuckCount: data.levelStats.sellDuckCount || 0,
                    usedDuckTypes: data.levelStats.usedDuckTypes || []
                };
                console.log(`[loadSave] 恢复 levelStats: startMoney=${state.levelStats.startMoney.toFixed(2)}, startTime=${state.levelStats.startTime}`);
            }
            // 🟢 [修复保存进度] 恢复本关收入和支出
            if (data.runIncome !== undefined) {
                state.runIncome = Number.isFinite(data.runIncome) ? data.runIncome : 0;
            }
            if (data.runExpense !== undefined) {
                state.runExpense = Number.isFinite(data.runExpense) ? data.runExpense : 0;
            }
            console.log(`[loadSave] 恢复进度: money=${state.money.toFixed(2)}, runIncome=${state.runIncome || 0}, runExpense=${state.runExpense || 0}`);
            console.log(`[loadSave] 恢复鸭子资产: ownedDucks=${state.ownedDucks.length}, fieldDuckIds=${state.fieldDuckIds.length}, barnDuckIds=${state.barnDuckIds.length}`);
            
            // 🛑 [修复鸭子丢失] 验证数据完整性：确保所有ID都在资产池中
            const allDuckIds = [...(state.fieldDuckIds || []), ...(state.barnDuckIds || [])];
            const missingIds = allDuckIds.filter(id => !state.ownedDucks.find(d => d.id === id));
            if (missingIds.length > 0) {
                console.warn(`[loadSave] ⚠️ 发现 ${missingIds.length} 只鸭子的ID在列表中但不在资产池中，尝试修复...`);
                // 尝试从当前场上的鸭子中恢复（如果有的话）
                const currentDucks = state.ducks || [];
                for (const missingId of missingIds) {
                    const duck = currentDucks.find(d => d && d.id === missingId);
                    if (duck) {
                        // 从当前鸭子恢复数据
                        state.ownedDucks.push({
                            id: duck.id,
                            duckType: duck.duckType || 'normal',
                            type: duck.type || (Math.random() > 0.5 ? 'male' : 'female'),
                            buyPrice: duck.buyPrice || CONF.DUCK_COST || 5,
                            growth: duck.growth !== undefined ? duck.growth : 0,
                            ageStage: duck.ageStage || 'young'
                        });
                        console.log(`[loadSave] ✅ 已修复鸭子 ${missingId} 的资产池数据`);
                    } else {
                        console.warn(`[loadSave] ❌ 无法修复鸭子 ${missingId}，该鸭子可能已丢失`);
                    }
                }
            }
            
            // 🟢 [批次24] 恢复关卡评分与本地榜单
            if (data.records) {
                state.records = data.records || {
                    weeklyKey: null,
                    byLevel: {},
                    topRuns: []
                };
                // 检查周切换
                const currentWeeklyKey = getWeeklyKey();
                if (state.records.weeklyKey !== currentWeeklyKey) {
                    state.records.weeklyKey = currentWeeklyKey;
                    state.records.topRuns = [];
                }
            } else {
                state.records = {
                    weeklyKey: getWeeklyKey(),
                    byLevel: {},
                    topRuns: []
                };
            }
            
            // ✅ [战术成就系统] 恢复战术成就
            state.tacticAchievement = data.tacticAchievement || {
                streak: 0,
                lastTactic: null,
                unlocked: {}
            };
            
            // 🟢 [净利润统计] 恢复本关收入和支出（如果存在，否则保持为0）
            if (Number.isFinite(data.runIncome)) {
                state.runIncome = data.runIncome;
            } else {
                state.runIncome = 0;
            }
            if (Number.isFinite(data.runExpense)) {
                state.runExpense = data.runExpense;
            } else {
                state.runExpense = 0;
            }

            // 🟢 [修复] 存档读取后必须 applyLevelConfig，确保关卡配置同步到 CONF 与 state
            const { getLevelsFresh } = require('./levels_config.js');
            const LEVELS_FRESH = getLevelsFresh();
            if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
                // 找到对应关卡
                let levelConfig = LEVELS_FRESH.find(l => l.id === loadedLevel);
                if (!levelConfig && loadedLevel > 0 && loadedLevel <= LEVELS_FRESH.length) {
                    // 如果找不到，尝试用索引
                    levelConfig = LEVELS_FRESH[loadedLevel - 1];
                }
                if (levelConfig) {
                    // 应用关卡配置（会同步 state.levelConfig / levelDuckweedCap / levelClimate / CONF.TARGET_MONEY）
                    applyLevelConfig(levelConfig);
                    // 恢复存档资源（不破坏玩家数据）
                    state.money = savedMoney;
                    if (savedWarehouse) state.warehouse = savedWarehouse;
                    if (savedInventory) {
                        state.inventory = savedInventory;
                        if (state.inventory.seed === undefined) state.inventory.seed = 0;
                        if (state.inventory.fodder_sos === undefined) state.inventory.fodder_sos = 0;
                    } else {
                        state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0 };
                    }
                    // 🟢 [批次D] 装备/永久物品兼容旧存档
                    state.equipment = data.equipment || state.equipment || {};
                    state.permanent = data.permanent || state.permanent || {};
                    state.showSupply = false;
                    state.supplyTab = state.supplyTab || 'shop';
                    // 恢复解锁的鸭子类型
                    state.unlockedDuckTypes = savedUnlockedDuckTypes;
                    // 🟢 [批次E] 鸭棚扩建（兼容旧存档）
                    state.barnLevel = data.barnLevel || state.barnLevel || 1;
                    applyBarnEffects();
                }
            } else {
                // 没有关卡配置，使用旧逻辑
                state.money = savedMoney;
                if (savedWarehouse) state.warehouse = savedWarehouse;
                if (savedInventory) {
                    state.inventory = savedInventory;
                    if (state.inventory.seed === undefined) state.inventory.seed = 0;
                    if (state.inventory.fodder_sos === undefined) state.inventory.fodder_sos = 0;
                } else {
                    state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0 };
                }
                // 🟢 [批次D] 装备/永久物品兼容旧存档
                state.equipment = data.equipment || state.equipment || {};
                state.permanent = data.permanent || state.permanent || {};
                state.showSupply = false;
                state.supplyTab = state.supplyTab || 'shop';
                state.unlockedDuckTypes = savedUnlockedDuckTypes;
                // 🟢 [批次E] 鸭棚扩建（兼容旧存档）
                state.barnLevel = data.barnLevel || state.barnLevel || 1;
                applyBarnEffects();
            }

            // 🟢 [新增] 兼容旧存档：迁移仓库数据结构
            migrateWarehouse();

            if (data.plantCount && state.plants.length === 0) spawnPlants(Math.min(50, data.plantCount));
            else if (state.plants.length === 0) spawnPlants(30);
            
            // 🛑 [修复鸭子丢失] 无论 state.ducks 是否为空，都要从资产池恢复所有鸭子
            // 这样可以确保即使 state.ducks 已经有数据，也能正确恢复所有资产池中的鸭子
            const { Duck } = require('./model.js');
            if (!state.ducks) state.ducks = [];
            
            // 🛑 [修复] 如果资产池中有鸭子，优先从资产池恢复
            if (state.ownedDucks && state.ownedDucks.length > 0) {
                const maxField = CONF.MAX_FIELD_DUCKS || 10;
                let restoredCount = 0;
                
                // 🛑 [修复] 先恢复上场鸭子（fieldDuckIds）
                if (state.fieldDuckIds && state.fieldDuckIds.length > 0) {
                    for (let duckId of state.fieldDuckIds) {
                        if (restoredCount >= maxField) break;
                        // 检查是否已经恢复过（避免重复）
                        const existingDuck = state.ducks.find(d => d && d.id === duckId);
                        if (existingDuck) {
                            // 如果已存在，确保属性正确
                            existingDuck.onField = true;
                            restoredCount++;
                            continue;
                        }
                        const duckData = state.ownedDucks.find(d => d.id === duckId);
                        if (duckData) {
                            // 🛑 [修复性别恢复] 恢复时同时传入品种和性别
                            const d = new Duck(duckData.type || null, { type: duckData.duckType || 'normal' }); // specialType=性别, duckTypeConfig.type=品种
                            d.id = duckData.id;
                            d.onField = true;
                            d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                            d.growth = duckData.growth !== undefined ? duckData.growth : 0;
                            d.ageStage = duckData.ageStage || 'young';
                            state.ducks.push(d);
                            restoredCount++;
                            console.log(`[loadSave] ✅ 恢复上场鸭子: id=${duckId}, type=${duckData.duckType}, gender=${duckData.type}`);
                        } else {
                            console.warn(`[loadSave] ⚠️ 上场鸭子ID ${duckId} 不在资产池中`);
                        }
                    }
                }
                
                // 🛑 [修复] 恢复鸭棚中的鸭子（barnDuckIds）
                if (state.barnDuckIds && state.barnDuckIds.length > 0) {
                    for (let duckId of state.barnDuckIds) {
                        // 检查是否已经恢复过（避免重复）
                        const existingDuck = state.ducks.find(d => d && d.id === duckId);
                        if (existingDuck) {
                            // 如果已存在，确保属性正确
                            existingDuck.onField = false;
                            continue;
                        }
                        const duckData = state.ownedDucks.find(d => d.id === duckId);
                        if (duckData) {
                            // 🛑 [修复性别恢复] 恢复时同时传入品种和性别
                            const d = new Duck(duckData.type || null, { type: duckData.duckType || 'normal' }); // specialType=性别, duckTypeConfig.type=品种
                            d.id = duckData.id;
                            d.onField = false; // 🟢 鸭棚中的鸭子
                            d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                            d.growth = duckData.growth !== undefined ? duckData.growth : 0;
                            d.ageStage = duckData.ageStage || 'young';
                            state.ducks.push(d);
                            console.log(`[loadSave] ✅ 恢复鸭棚鸭子: id=${duckId}, type=${duckData.duckType}, gender=${duckData.type}`);
                        } else {
                            console.warn(`[loadSave] ⚠️ 鸭棚鸭子ID ${duckId} 不在资产池中`);
                        }
                    }
                }
                
                // 🛑 [修复] 恢复所有其他在资产池中但不在 fieldDuckIds 或 barnDuckIds 中的鸭子（可能的数据不一致情况）
                const allListedIds = new Set([...(state.fieldDuckIds || []), ...(state.barnDuckIds || [])]);
                for (const duckData of state.ownedDucks) {
                    if (!allListedIds.has(duckData.id)) {
                        // 这个鸭子在资产池中，但不在任何列表中，可能是数据不一致
                        // 默认放到鸭棚中
                        const existingDuck = state.ducks.find(d => d && d.id === duckData.id);
                        if (!existingDuck) {
                            const d = new Duck(duckData.type || null, { type: duckData.duckType || 'normal' });
                            d.id = duckData.id;
                            d.onField = false; // 默认放到鸭棚
                            d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                            d.growth = duckData.growth !== undefined ? duckData.growth : 0;
                            d.ageStage = duckData.ageStage || 'young';
                            state.ducks.push(d);
                            // 同步到 barnDuckIds
                            if (!state.barnDuckIds) state.barnDuckIds = [];
                            if (!state.barnDuckIds.includes(duckData.id)) {
                                state.barnDuckIds.push(duckData.id);
                            }
                            console.log(`[loadSave] ✅ 恢复遗漏的鸭子（默认放鸭棚）: id=${duckData.id}, type=${duckData.duckType}, gender=${duckData.type}`);
                        }
                    }
                }
                
                console.log(`[loadSave] ✅ 恢复完成: 总鸭子数=${state.ducks.length}, ownedDucks=${state.ownedDucks.length}, fieldDuckIds=${state.fieldDuckIds.length}, barnDuckIds=${state.barnDuckIds.length}`);
                
                // ✅ 只在第一次游戏（没有存档数据）且恢复的鸭子不足时，才补充基础鸭
                // 后续关卡不再自动送鸭子，玩家需要自己购买或继承上一关的鸭子
                if (state.ducks.length === 0 && (!state.levelIndex || state.levelIndex === 0)) {
                    // ✅ 只在第一次游戏（没有存档数据）且恢复的鸭子不足时，才补充基础鸭
                    // 后续关卡不再自动送鸭子，玩家需要自己购买或继承上一关的鸭子
                    if (restoredCount === 0 && (!state.levelIndex || state.levelIndex === 0)) {
                        const needCount = Math.min(CONF.INIT_DUCKS || 2, maxField);
                        for (let i = 0; i < needCount; i++) {
                            let duck = new Duck(null, { type: 'normal' });
                            if (!duck.id) duck.id = Date.now() + Math.random() * 1000;
                            duck.onField = true;
                            duck.buyPrice = CONF.DUCK_COST || 5;
                            if (!state.ducks) state.ducks = [];
                            state.ducks.push(duck);
                            // 🟢 [修复] 同步到资产池
                            if (!state.ownedDucks) state.ownedDucks = [];
                            if (!state.fieldDuckIds) state.fieldDuckIds = [];
                            state.ownedDucks.push({
                                id: duck.id,
                                duckType: 'normal',
                                buyPrice: duck.buyPrice,
                                growth: 0,
                                ageStage: 'young'
                            });
                            if (!state.fieldDuckIds.includes(duck.id)) {
                                state.fieldDuckIds.push(duck.id);
                            }
                        }
                    }
                } else {
                    // 没有资产池数据，创建初始鸭子
                    let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS || 10);
                    if (!state.ownedDucks) state.ownedDucks = [];
                    if (!state.fieldDuckIds) state.fieldDuckIds = [];
                    for (let i = 0; i < initCount; i++) {
                        let duck = new Duck(null, { type: 'normal' });
                        if (!duck.id) duck.id = Date.now() + Math.random() * 1000;
                        duck.onField = true;
                        duck.buyPrice = CONF.DUCK_COST || 5;
                        if (!state.ducks) state.ducks = [];
                        state.ducks.push(duck);
                        // 🟢 [修复] 同步到资产池
                        state.ownedDucks.push({
                            id: duck.id,
                            duckType: 'normal',
                            buyPrice: duck.buyPrice,
                            growth: 0,
                            ageStage: 'young'
                        });
                        if (!state.fieldDuckIds.includes(duck.id)) {
                            state.fieldDuckIds.push(duck.id);
                        }
                    }
                }
            }
        } else {
            state.money = CONF.INIT_MONEY; state.level = 1; spawnPlants(40);
            // ✅ 只在第一次新游戏时创建初始鸭子（后续关卡不再自动送）
            if (!state.ducks || state.ducks.length === 0) {
                const { Duck } = require('./model.js');
                let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS || 10);
                for (let i = 0; i < initCount; i++) {
                    let duck = new Duck(null, { type: 'normal' }); // 🟢 [修复] 使用 normal 类型
                    duck.onField = true;
                    duck.buyPrice = CONF.DUCK_COST || 5;
                    if (!state.ducks) state.ducks = [];
                    state.ducks.push(duck);
                }
            }
        }
    } catch(e) { 
        state.money = CONF.INIT_MONEY; 
        spawnPlants(40);
        // ✅ 只在第一次新游戏（异常时）创建初始鸭子（后续关卡不再自动送）
        if (!state.ducks || state.ducks.length === 0) {
            const { Duck } = require('./model.js');
            let initCount = Math.min(CONF.INIT_DUCKS || 2, CONF.MAX_FIELD_DUCKS || 10);
            for (let i = 0; i < initCount; i++) {
                let duck = new Duck(null, { type: 'normal' }); // 🟢 [修复] 使用 normal 类型
                duck.onField = true;
                duck.buyPrice = CONF.DUCK_COST || 5;
                if (!state.ducks) state.ducks = [];
                state.ducks.push(duck);
            }
        }
    }
    // 🟢 [新增] 初始化市场状态
    if (!state.market) state.market = { trend: 'normal', multiplier: 1.0, nextUpdate: 2700, nextTrendHint: '', tickerOffset: 0 };
    if (!state.decayTimer) state.decayTimer = 900;
    
    initLevel();
    AUDIO.checkBGM(state); fetchRank(true); checkGifts();
    
    // 🐕 [新增] 恢复狗狗状态
    if (state.hasDog && !state.dog) {
        state.dog = new Dog();
        // 恢复狗狗体力
        const data = wx.getStorageSync('duck_save_v46');
        if (data && data.dogEnergy !== undefined) {
            state.dog.energy = data.dogEnergy;
        }
    }
    // 恢复狗盆状态
    const savedData = wx.getStorageSync('duck_save_v46');
    if (savedData && savedData.dogBowl) {
        state.dogBowl = savedData.dogBowl;
    }
    // 🟢 [切换新逻辑] 无需恢复“养虾/污染”相关状态
}

function saveGame() {
    // 🟢 [DEV Bot] 沙盒模式：不写存档/不上报
    if (DEV_AUTOPLAY && state._devBotActive && DEV_BOT_SANDBOX_NO_SAVE) return;
    if (state.money === undefined || isNaN(state.money)) return;
    
    // 队列式存档：若正在保存，设置待保存标记并返回
    if (isSaving) {
        pendingSave = true;
        return;
    }
    
    // 🛑 [修复鸭子丢失] 在保存前，先同步所有当前场上的鸭子到资产池，确保不会丢失任何鸭子
    if (!state.ownedDucks) state.ownedDucks = [];
    if (!state.fieldDuckIds) state.fieldDuckIds = [];
    if (!state.barnDuckIds) state.barnDuckIds = [];
    
    const currentDucks = state.ducks || [];
    for (let i = 0; i < currentDucks.length; i++) {
        const duck = currentDucks[i];
        if (duck && duck.id) {
            // 如果鸭子不在资产池中，添加到资产池
            const existingDuck = state.ownedDucks.find(d => d.id === duck.id);
            if (!existingDuck) {
                // 🛑 [修复性别保存] 分别保存品种（duckType）和性别（type）
                state.ownedDucks.push({
                    id: duck.id,
                    duckType: duck.duckType || 'normal', // 品种（normal, cleaner, golden等）
                    type: duck.type || (Math.random() > 0.5 ? 'male' : 'female'), // 性别（male, female, goose）
                    buyPrice: duck.buyPrice || CONF.DUCK_COST || 5,
                    growth: duck.growth !== undefined ? duck.growth : 0,
                    ageStage: duck.ageStage || 'young'
                });
            } else {
                // 🛑 [修复性别更新] 如果已存在，更新性别和品种（防止数据不一致）
                existingDuck.duckType = duck.duckType || existingDuck.duckType || 'normal';
                existingDuck.type = duck.type || existingDuck.type || (Math.random() > 0.5 ? 'male' : 'female');
                existingDuck.buyPrice = duck.buyPrice || existingDuck.buyPrice || CONF.DUCK_COST || 5;
                existingDuck.growth = duck.growth !== undefined ? duck.growth : (existingDuck.growth !== undefined ? existingDuck.growth : 0);
                existingDuck.ageStage = duck.ageStage || existingDuck.ageStage || 'young';
            }
            // 🟢 [修复] 根据鸭子的位置，分别添加到上场列表或鸭棚列表
            if (duck.onField) {
                // 鸭子在场上：添加上场列表
                if (!state.fieldDuckIds.includes(duck.id)) {
                    state.fieldDuckIds.push(duck.id);
                }
                // 如果之前在鸭棚列表中，移除它
                const barnIndex = state.barnDuckIds.indexOf(duck.id);
                if (barnIndex >= 0) {
                    state.barnDuckIds.splice(barnIndex, 1);
                }
            } else {
                // 鸭子在鸭棚：添加鸭棚列表
                if (!state.barnDuckIds.includes(duck.id)) {
                    state.barnDuckIds.push(duck.id);
                }
                // 如果之前在上场列表中，移除它
                const fieldIndex = state.fieldDuckIds.indexOf(duck.id);
                if (fieldIndex >= 0) {
                    state.fieldDuckIds.splice(fieldIndex, 1);
                }
            }
        }
    }
    console.log(`[saveGame] 同步鸭子到资产池: 当前鸭子=${currentDucks.length}, ownedDucks=${state.ownedDucks.length}, fieldDuckIds=${state.fieldDuckIds.length}, barnDuckIds=${state.barnDuckIds.length}`);
    
    state.maxMoney = Math.max(state.maxMoney, state.money);
    let now = Date.now();
    // 🛑 [修复登录状态] 只有在登录完成时才上传分数，避免在登录未完成时触发错误
    if (state.maxMoney > 0 && now - lastUploadTime > 60000 && state.avatarUrl) { 
        try {
            uploadScore(false); 
            lastUploadTime = now;
        } catch (e) {
            console.error('[saveGame] uploadScore 失败:', e);
        }
    }
    const safeSettings = state.settings ? { bgm: state.settings.bgm, audio: state.settings.audio } : { bgm: true, audio: true };
    const saveData = {
        money: Number(state.money), maxMoney: Number(state.maxMoney),
        level: Number(state.level),
        name: String(state.playerName || ''), avatar: String(state.avatarUrl || ''),
        plantCount: Number(state.plants ? state.plants.length : 0), 
        overflow: Number(state.overflowPlants || 0), 
        hasDog: Boolean(state.hasDog), hasBarrier: Boolean(state.hasBarrier),
        hasNet: Boolean(state.hasNet),
        warehouse: state.warehouse,
        inventory: state.inventory,
        settings: safeSettings,
        saveVersion: 2, // 存档版本号
        // 🐕 [新增] 狗狗系统存档
        dogBowl: state.dogBowl,
        dogEnergy: state.dog ? state.dog.energy : 100,
        // 🟢 [移除] 钓鱼系统存档已移除
        // 🟢 [批次14.4] 解锁的鸭子类型
        unlockedDuckTypes: state.unlockedDuckTypes || ['normal'],
        // 🟢 [批次15] 游戏模式
        gameMode: state.gameMode || 'campaign',
        levelIndex: state.levelIndex || 0,
        // 🟢 [修复] 鸭子购买价格（兼容旧存档）
        duckBuyPrice: state.duckBuyPrice || {},
        // 🟢 [已删除] 研究系统UI已移除，保留meta字段以兼容旧存档（升级效果仍生效）
        meta: state.meta || {
            researchPoints: 0,
            upgrades: {
                startMoney: 0, duckweedCap: 0, overflowFine: 0,
                barnCapacity: 0, sellPremium: 0, shopRefresh: 0
            }
        },
        // 🟢 [批次21] 引导系统
        tutorial: state.tutorial || {
            enabled: false,
            step: 0,
            completed: false
        },
        // 🟢 [批次23] 图鉴系统
        dex: state.dex || { discoveredTypes: ['normal'] },
        // 🟢 [批次23] 任务系统
        quests: state.quests || {
            dailySeed: null,
            daily: [],
            progress: {},
            claimed: {}
        },
        // 🟢 [批次24] 关卡评分与本地榜单
        records: state.records || {
            weeklyKey: null,
            byLevel: {},
            topRuns: []
        },
        // 🟢 [鸭子资产持久化] 保存资产池和上场列表
        ownedDucks: state.ownedDucks || [],
        fieldDuckIds: state.fieldDuckIds || [],
        barnDuckIds: state.barnDuckIds || [], // 🟢 [修复] 保存鸭棚鸭子列表
        // 🟢 [修复] 保存关卡统计数据（包括 startMoney）
        levelStats: state.levelStats ? {
            startMoney: state.levelStats.startMoney || 0,
            startTime: state.levelStats.startTime || 0,
            overflowFines: state.levelStats.overflowFines || 0,
            sellDuckCount: state.levelStats.sellDuckCount || 0,
            usedDuckTypes: state.levelStats.usedDuckTypes || []
        } : null,
        // 🟢 [净利润统计] 保存本关收入和支出（用于关卡中途保存/加载）
        runIncome: Number.isFinite(state.runIncome) ? state.runIncome : 0,
        runExpense: Number.isFinite(state.runExpense) ? state.runExpense : 0,
        // ✅ [战术成就系统] 保存战术成就
        tacticAchievement: state.tacticAchievement || {
            streak: 0,
            lastTactic: null,
            unlocked: {}
        }
    };
    isSaving = true;
    wx.setStorage({ 
        key: 'duck_save_v46', 
        data: saveData, 
        success:()=>{}, 
        complete:()=>{ 
            isSaving = false;
            // 在完成回调中检查是否有待保存的请求
            if (pendingSave) {
                pendingSave = false;
                saveGame(); // 再次执行保存
            }
        } 
    });
}

function hardReset() { wx.showModal({ title: '⚠️ 危险操作', content: '确定要删除所有存档并清空排行榜记录吗？', confirmColor: '#F44336', success: (res) => { if (res.confirm) { wx.clearStorageSync(); wx.cloud.callFunction({ name: 'resetData' }); wx.restartMiniProgram(); } } }); }

/**
 * 🟢 [批次11] 应用关卡配置
 * @param {Object} levelConfig - 关卡配置对象
 */
function applyLevelConfig(levelConfig) {
    if (!levelConfig) return;
    
    // 🟢 [批次18] 设置初始金钱（考虑升级加成）
    // 🟢 [修复] 不在 applyLevelConfig 中设置 state.money，因为 keepAssets=true 时需要继承金额
    // state.money 应该在 enterLevel 中根据 keepAssets 参数设置
    const baseMoneyStart = levelConfig.moneyStart || CONF.INIT_MONEY;
    const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10; // 每级 +10
    // state.money 的设置移到 enterLevel 中
    
    // 🟢 [批次18] 设置浮萍参数（考虑升级加成）
    state.levelDuckweedStart = levelConfig.duckweedStart || 30;
    const baseCap = levelConfig.duckweedCap || 200;
    const capUpgrade = (state.meta?.upgrades?.duckweedCap || 0) * 50; // 每级 +50 上限
    state.levelDuckweedCap = baseCap + capUpgrade;
    
    // 🟢 [环境系统] 读取并应用阳光滑条和气候对浮萍生长的影响
    let baseGrowthPerSec = levelConfig.duckweedGrowthPerSec || 0.5;
    
    // 如果关卡配置中有环境参数，使用它们动态计算生长速率
    if (levelConfig.environment) {
        const env = levelConfig.environment;
        const sunlightSliderValue = env.sunlightSliderValue || 50;
        const climate = env.climate || 'normal';
        
        // 保存阳光滑条值，供后续动态调整使用
        state.levelSunlightSliderValue = sunlightSliderValue;
        state.levelClimateType = climate;
        // 🟢 [修复] 直接设置当前阳光值，用于UI显示
        state.sunlight = sunlightSliderValue;
        
        // 🟢 [阳光系统] 保存配置的基准值，用于后续实时计算
        let sunlightSensitivity = 1.0;
        if (climate === 'cold') {
            sunlightSensitivity = 0.8;  // 冷环境阳光影响减少
        } else if (climate === 'drought') {
            sunlightSensitivity = 0.5;  // 干旱环境阳光过多会抑制生长
        }
        
        // 保存配置的基准值
        state.levelSunlightConfigValue = sunlightSliderValue;  // 配置的阳光值
        state.levelSunlightSensitivity = sunlightSensitivity;   // 气候敏感度
        
        // 如果配置中有基础生长速率，使用它（已考虑阳光和气候影响）
        if (env.duckweedGrowth && env.duckweedGrowth.basePerSec !== undefined) {
            baseGrowthPerSec = env.duckweedGrowth.basePerSec;
        } else {
            // 如果配置中没有，根据阳光滑条和气候计算生长速率
            const sunlightFactor = (sunlightSliderValue / 100) * sunlightSensitivity;
            const baseGrowthRate = 0.02;  // 基础生长速率
            baseGrowthPerSec = baseGrowthRate * sunlightFactor;
        }
        
        // 🟢 [阳光系统] 保存基准生长速率（基于配置阳光值计算的）
        // 后续会根据玩家调整的阳光值实时计算实际生长速率
        state.levelDuckweedGrowthBasePerSec = baseGrowthPerSec;
    } else {
        // 如果没有环境配置，使用传统方式
        state.levelDuckweedGrowthBasePerSec = baseGrowthPerSec;
        state.levelSunlightConfigValue = 50;  // 默认值
        state.levelSunlightSensitivity = 1.0;
    }
    
    // 🟢 [阳光系统] 兼容旧代码：保留 levelDuckweedGrowthPerSec，但实际使用时会实时计算
    state.levelDuckweedGrowthPerSec = baseGrowthPerSec;
    
    const baseFine = levelConfig.overflowFinePerSec || 0.5;
    const fineReduction = (state.meta?.upgrades?.overflowFine || 0) * 0.05; // 每级 -5%
    state.levelOverflowFinePerSec = Math.max(0, baseFine * (1 - fineReduction));
    
    // 设置气候
    if (levelConfig.climate) {
        state.levelClimate = {
            cold: levelConfig.climate.cold || false,
            nightCycle: levelConfig.climate.nightCycle || false,
            nightRatio: levelConfig.climate.nightRatio || 0
        };
        state.isNight = false;  // 初始为白天
        state.nightCycleTimer = 0;
        state.nightCycleDuration = 3600;  // 60秒 = 3600帧
    }
    
    // 🟢 [环境系统] 如果关卡配置中有气候类型，也设置到 levelClimate
    if (levelConfig.environment && levelConfig.environment.climate) {
        const climateType = levelConfig.environment.climate;
        if (!state.levelClimate) {
            state.levelClimate = {
                cold: false,
                nightCycle: false,
                nightRatio: 0
            };
        }
        // 根据气候类型设置
        if (climateType === 'cold') {
            state.levelClimate.cold = true;
        } else if (climateType === 'drought') {
            // 干旱气候可以影响其他系统
            state.levelClimate.drought = true;
        }
    }
    
    // 🟢 [环境系统] 构建统一环境状态 env
    if (!state.env) {
        state.env = {
            timeOfDay: 'day',
            weather: 'normal',
            water: 'normal',
            intensity: 1.0,
            wind: false,  // 🟢 [风系统] 添加风属性
            pondBackground: null,    // 🟢 [背景系统] 鱼塘背景（独立配置）
            weatherOverlay: null     // 🟢 [天气系统] 天气覆盖层（独立配置）
        };
    }
    
    // 从关卡配置和环境状态构建 env
    state.env.timeOfDay = state.isNight ? 'night' : 'day';
    
    // 🟢 [背景与天气系统] 优先使用独立配置，否则从 climate 推导
    const envConfig = levelConfig.environment || {};
    
    // 🟢 [调试] 输出完整的 environment 配置
    if (!state._envConfigLogged || state._envConfigLogged !== levelConfig.id) {
        console.log(`[背景配置] Level ${levelConfig.id}: environment =`, JSON.stringify(envConfig));
        console.log(`[背景配置] envConfig.pondBackground = "${envConfig.pondBackground}" (类型: ${typeof envConfig.pondBackground}, undefined?: ${envConfig.pondBackground === undefined})`);
        state._envConfigLogged = levelConfig.id;
    }
    
    // 1. 设置鱼塘背景（优先使用独立配置）
    // 🟢 [修复] 检查 pondBackground 是否存在且不为 null/空字符串
    if (envConfig.pondBackground !== undefined && envConfig.pondBackground !== null && envConfig.pondBackground !== '') {
        state.env.pondBackground = envConfig.pondBackground;
        // 🟢 [调试] 输出背景配置
        if (!state._bgConfigLogged || state._bgConfigLogged !== levelConfig.id) {
            console.log(`[背景配置] ✅ Level ${levelConfig.id}: 使用独立配置 pondBackground = "${envConfig.pondBackground}"`);
            state._bgConfigLogged = levelConfig.id;
        }
    } else {
        // 向后兼容：从 climate 推导背景
        const defaultBackgroundMap = {
            'normal': 'normal',
            'cold': 'frozen',
            'drought': 'drought',
            'Flooded': 'Flooded',
            'Heatwave': 'Heatwave',
            'Smog': 'Smog',
            'Autumn': 'Autumn',
            'Breeding': 'Breeding',
            'polluted': 'polluted'
        };
        const climateType = state.levelClimateType || 'normal';
        state.env.pondBackground = defaultBackgroundMap[climateType] || 'normal';
        // 🟢 [调试] 输出推导的背景
        if (!state._bgConfigLogged || state._bgConfigLogged !== levelConfig.id) {
            console.log(`[背景配置] Level ${levelConfig.id}: 从climate推导 pondBackground = ${state.env.pondBackground} (climate: ${climateType})`);
            state._bgConfigLogged = levelConfig.id;
        }
    }
    
    // 2. 设置天气覆盖层（优先使用独立配置）
    if (envConfig.weather !== undefined) {
        state.env.weatherOverlay = envConfig.weather; // null 表示无天气
    } else {
        // 向后兼容：从 climate 推导天气
        const defaultWeatherMap = {
            'cold': 'snow',
            'drought': 'heat',
            'normal': null,
            'Flooded': 'rain',
            'Heatwave': 'heat',
            'Smog': 'fog',
            'Autumn': null,
            'Breeding': null,
            'polluted': 'fog'
        };
        const climateType = state.levelClimateType || 'normal';
        state.env.weatherOverlay = defaultWeatherMap[climateType] || null;
    }
    
    // 3. 设置游戏逻辑天气（用于浮萍生长、鸭子表现等，保留原有逻辑）
    state.env.weather = 'normal';
    if (state.levelClimateType) {
        // 直接使用配置的气候类型
        state.env.weather = state.levelClimateType;
    } else if (state.levelClimate?.cold) {
        state.env.weather = 'cold';
    } else if (state.levelClimate?.drought) {
        state.env.weather = 'drought';
    } else if (state.event?.type === 'heat' || state.event?.type === 'heatWave') {
        state.env.weather = 'heat';
    } else {
        state.env.weather = 'normal';
    }
    
    // 🟢 [风系统] 根据天气类型设置风属性
    // 某些天气类型会伴随风：drought（干旱风）、heat（热风）、cold（寒风）
    if (state.env.weather === 'drought' || state.env.weather === 'heat' || state.env.weather === 'cold') {
        state.env.wind = true;
    } else if (state.event?.type === 'windStorm' || state.event?.type === 'storm') {
        // 事件系统也可以触发风
        state.env.wind = true;
    } else {
        state.env.wind = false;
    }
    
    // 🟢 [切换新逻辑] 不再由旧的 pollutionLevel 驱动水质
    // 由新的环境逻辑/事件系统来设置 state.env.water；这里保持默认值即可
    if (!state.env.water) state.env.water = 'normal';
    state.env.intensity = 1.0;  // 默认强度，可根据事件调整
    
    // 🟢 [批次19] 初始化事件状态
    if (!state.event) {
        state.event = {
            active: false,
            type: null,
            timer: 0,
            cooldown: 0
        };
    } else {
        // 重置事件状态
        state.event.active = false;
        state.event.type = null;
        state.event.timer = 0;
        state.event.cooldown = 0;
    }
    // 清除事件效果
    state.eventTrashSpawnTimer = null;
    state.eventTrashSpawnRate = null;
    state.eventColdMultiplier = null;
    state.eventMarketBoomMultiplier = null;
    
    // 🟢 [环境系统] 恢复 env.weather 到关卡默认值
    if (state.env) {
        // 🟢 [气候系统] 优先使用 levelClimateType（支持所有气候类型）
        if (state.levelClimateType) {
            state.env.weather = state.levelClimateType;
        } else if (state.levelClimate?.cold) {
            state.env.weather = 'cold';
        } else if (state.levelClimate?.drought) {
            state.env.weather = 'drought';
        } else {
            state.env.weather = 'normal';
        }
        
        // 🟢 [风系统] 根据天气类型恢复风属性
        if (state.env.weather === 'drought' || state.env.weather === 'heat' || state.env.weather === 'cold') {
            state.env.wind = true;
        } else {
            state.env.wind = false;
        }
        
        state.env.intensity = 1.0; // 恢复默认强度
    }
    
    // 设置限制
    if (levelConfig.restrictions) {
        CONF.MAX_FIELD_DUCKS = levelConfig.restrictions.maxFieldDucks || 10;
        state.levelSameTypePenalty = levelConfig.restrictions.sameTypePenalty || 0;
    }

    // 🟢 [批次E] 应用鸭棚扩建效果（上限/罚款/污染惩罚）
    applyBarnEffects();
    // Lv5: 水质污染罚款 -10%
    state.levelOverflowFinePerSec = Math.max(0, state.levelOverflowFinePerSec * (state.barnOverflowFineMul || 1.0));
    
    // 设置可购买鸭子类型
    state.levelUnlockDucks = levelConfig.unlockDucks || ['normal'];
    
    // 设置目标金钱（用于结算）
    // 🟢 [修复] 强制 Number 类型，确保类型一致
    let targetMoney = Number(levelConfig.moneyTarget) || 50;
    
    // 🟢 [可选] 临时降低第一关难度（调试用）
    if (levelConfig.id === 1 && CONF.DEBUG_EASY_FIRST_LEVEL && targetMoney > 500) {
        targetMoney = Math.min(500, Math.max(300, targetMoney * 0.3));
        console.log(`[调试] 第一关目标金额已临时降低: ${targetMoney}`);
    }
    
    CONF.TARGET_MONEY = targetMoney;
    
    // 🟢 [批次14.1] 统一关卡字段：state.level 只存数字 id，state.levelConfig 存对象
    state.levelConfig = levelConfig;
    // 🟢 [修复重置进度] state.level 应该基于 levelIndex + 1，而不是 levelConfig.id
    // 因为 levelConfig.id 可能是任意值，而 levelIndex 才是真正的关卡索引
    state.level = (Number.isFinite(state.levelIndex) ? state.levelIndex + 1 : (levelConfig.id || 1));  // 保持 render.js 里 state.level===4 之类逻辑仍可用
    
    // 🟢 [调试] 只在配置变化时输出市场波动配置（避免刷屏）
    const volConfigKey = `level_${levelConfig.id}_vol_${levelConfig.economy?.marketVolatility || 0}`;
    if (!state._loggedLevelVol || state._loggedLevelVol !== volConfigKey) {
        state._loggedLevelVol = volConfigKey;
        if (levelConfig.economy && levelConfig.economy.marketVolatility !== undefined) {
            console.log(`[applyLevelConfig] 关卡 ${levelConfig.id} 市场波动: ${levelConfig.economy.marketVolatility}`);
        } else {
            console.warn(`[applyLevelConfig] 关卡 ${levelConfig.id} 没有 marketVolatility 配置`, levelConfig.economy);
        }
    }
    
    // 🟢 [统一关卡系统] 确保 state.levelInfo 也从 levelConfig 构建
    // 🟢 [修复] 每次应用关卡配置时都更新 levelInfo，确保显示正确
    const displayLevelNum = Number.isFinite(state.levelIndex) ? state.levelIndex + 1 : (levelConfig.id || 1);
    state.levelInfo = {
        name: levelConfig.name || `关卡 ${displayLevelNum}`,
        title: levelConfig.name || `关卡 ${displayLevelNum}`,
        story: levelConfig.story || null,
        storyTitle: levelConfig.storyTitle || null,
        subGoal: levelConfig.subGoal || null,
        target: levelConfig.moneyTarget || 50
    };
    
    // 🟢 [修复] 天气是否生效的强校验（调试用）
    console.log("LEVEL", levelConfig.id, state.levelClimate, levelConfig.events);
    console.log(`[关卡配置] Level ${levelConfig.id}: cold=${state.levelClimate?.cold}, nightCycle=${state.levelClimate?.nightCycle}, nightRatio=${state.levelClimate?.nightRatio}, cap=${state.levelDuckweedCap}, growth=${state.levelDuckweedGrowthPerSec}, fine=${state.levelOverflowFinePerSec}, target=${CONF.TARGET_MONEY}`);
    // 🟢 [环境系统] 输出阳光滑条和气候信息
    if (state.levelSunlightSliderValue !== undefined) {
        console.log(`[环境参数] 阳光滑条值: ${state.levelSunlightSliderValue}, 气候类型: ${state.levelClimateType || 'normal'}, 浮萍生长速率: ${state.levelDuckweedGrowthPerSec}/秒`);
    }
    
    // 🟢 [调试] 输出环境状态，确认气候类型是否正确设置
    if (state.env) {
        console.log(`[环境状态] env.weather=${state.env.weather}, levelClimateType=${state.levelClimateType}`);
    }
    
    // 🟢 [批次24] 初始化本局统计数据
    if (!state.levelStats) {
        state.levelStats = {
            overflowFines: 0,
            sellDuckCount: 0,
            usedDuckTypes: [],
            startTime: 0,
            startMoney: 0
        };
    }
    state.levelStats.overflowFines = 0;
    state.levelStats.sellDuckCount = 0;
    state.levelStats.usedDuckTypes = []; // 使用数组而不是 Set（便于序列化）
    state.levelStats.startTime = state.frameCount || 0;
    // 🟢 [修复] startMoney 不在 applyLevelConfig 中设置，而是在 enterLevel 中设置
    // 因为此时 state.money 可能还是上一关的金额
    
    // 🟢 [修复套利] 初始化本局运行时间（秒）
    state.runTime = 0;
    
    // 🟢 [净利润统计] 初始化本关统计（主要初始化在 enterLevel 中，这里作为兼容性保障）
    if (state.runIncome === undefined) state.runIncome = 0;
    if (state.runExpense === undefined) state.runExpense = 0;
    if (state.runMoney === undefined) state.runMoney = 0; // 兼容旧字段
    
    // ✅ [战术统计系统] 重置战术统计
    state.tacticStats = {
        selected: null,
        main: null,
        used: {},
        lastSwitchAt: 0
    };

    // 🟢 [批次3] 进入新关卡：按 ducks.json unlock 同步并提示
    syncUnlockedDucksAndToast('level');
    
    // 🟢 [教学提示] 存储关卡特性标记（用于显示教学提示）
    state.levelFeatures = Array.isArray(levelConfig.features) ? levelConfig.features : [];
}

/**
 * 🟢 [批次11] 重置游戏（使用关卡系统）
 */
function resetGame() { 
    let oldMax = state.maxMoney;
    
    // 🟢 [批次11] 关卡系统初始化
    state.levelIndex = 0;
    state.level = 1;  // 🟢 修复：同时重置 state.level（兼容旧系统）
    state.levelTimer = 0;
    state.isLevelClear = false;
    state.isGameOver = false;
    
    // 🟢 [修复重置进度] 重置 progress 对象，确保关卡进度被清除
    if (!state.progress) {
        state.progress = {};
    }
    state.progress.currentLevel = 0;
    state.progress.highestUnlocked = 0;
    
    // 🟢 [批次15] 初始化游戏模式
    if (!state.gameMode) {
        state.gameMode = 'campaign';
    }
    
    // 🟢 [批次14.4] 初始化解锁的鸭子类型（如果不存在）
    if (!state.unlockedDuckTypes) {
        state.unlockedDuckTypes = ['normal'];
    }
    
    // 🟢 [关卡系统落地] 使用 getLevelsFresh() 获取最新关卡列表
    const LEVELS_FRESH = getLevelsFresh();
    
    // 🟢 [批次15] 根据游戏模式选择关卡
    let selectedLevel;
    if (state.gameMode === 'endless') {
        // 无尽模式：优先使用 generated 的后续关卡（索引 >= 10），或循环使用所有关卡
        if (LEVELS_FRESH && LEVELS_FRESH.length > 10) {
            // 从第10关开始（索引10）
            selectedLevel = LEVELS_FRESH[10 % LEVELS_FRESH.length];
            state.levelIndex = 10;
        } else if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            // 如果关卡数 <= 10，循环使用
            selectedLevel = LEVELS_FRESH[0];
            state.levelIndex = 0;
        }
    } else if (state.gameMode === 'daily') {
        // 🟢 [批次16] 每日挑战：使用日期 seed 选择关卡
        const dailySeed = getDailySeed();
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            // 使用 seed 作为伪随机数生成器的种子
            let rng = mulberry32(dailySeed);
            let randomIndex = Math.floor(rng() * LEVELS_FRESH.length);
            selectedLevel = LEVELS_FRESH[randomIndex];
            state.levelIndex = randomIndex;
        }
    } else {
        // 闯关模式：使用第一关
        if (LEVELS_FRESH && LEVELS_FRESH.length > 0) {
            selectedLevel = LEVELS_FRESH[0];
            state.levelIndex = 0;
            state.level = 1;  // 🟢 修复：确保 state.level 也被重置为1
        }
    }
    
    // 应用关卡配置
    if (selectedLevel) {
        applyLevelConfig(selectedLevel);
        // 🟢 [修复] 设置起始金额（从关卡配置）
        const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
        const baseMoneyStart = selectedLevel.moneyStart || CONF.INIT_MONEY;
        state.money = baseMoneyStart + upgradeBonus;
        // 🟢 修复：确保 state.level 与 levelIndex 同步
        state.level = state.levelIndex + 1;
    } else {
        // 兼容旧系统
        state.money = CONF.INIT_MONEY;
        CONF.TARGET_MONEY = 50;
        state.level = 1;  // 兼容旧 level 字段
        state.levelIndex = 0;  // 🟢 修复：确保 levelIndex 也被重置
    }
    
    // 🟢 [修复] 在设置完 state.money 后，记录本关起始金额（用于关卡完成检查）
    if (state.levelStats) {
        state.levelStats.startMoney = state.money;
    }
    state.hasDog = false; state.dog = null; state.hasBarrier = false; state.hasNet = true; state.hasFirefly = false; 
    state.maxMoney = Math.max(oldMax, state.money); 
    
    // 🟢 [指令9.2] 使用新的统一仓库结构
    state.warehouse = { egg_normal: 0, egg_golden: 0 }; 
    state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0 }; 
    // 🟢 [批次D] 补给系统：装备/永久物品
    state.equipment = {};
    state.permanent = {};
    state.showSupply = false;
    state.supplyTab = 'shop';
    // 🟢 [批次E] 鸭棚扩建
    state.barnLevel = 1;
    applyBarnEffects();
    state.plants = []; state.overflowPlants = 0; state.ducks = []; state.drifters = []; state.weasels = []; 
    // 🟢 [修复] 阳光值从关卡配置初始化，而不是固定为50
    state.sunlight = state.levelSunlightSliderValue !== undefined ? state.levelSunlightSliderValue : 50; 
    state.scene = 'playing';
    // 🟢 [Screen Router] 使用新的 screen 系统
    const { gotoScreen } = require('./screen_router.js');
    gotoScreen('game');
    // 🟢 [批次14.2] 初始化浮萍增长累积器
    state.duckweedGrowthAcc = 0;
    
    // 🟢 [批次4] 重置副目标计数
    state.harvestCount = 0;
    state.chestCount = 0;
    state.nightCount = 0;
    // 🟢 [移除] 暴食鸭子和钓鱼计数已移除
    state.subGoalProgress = 0;
    state.densityHistory = []; 
    
    CONF.DUCK_COST = 5.00; state.duckPrice = 5.00; CONF.ROAST_PRICE = 8.00; 
    
    // 🟢 重置行情和腐烂计时器
    state.market = { trend: 'normal', multiplier: 1.0, nextUpdate: 2700, nextTrendHint: '', tickerOffset: 0 };
    
    state.decayTimer = 900;
    
    // 🐕 重置狗狗系统
    state.dogBowl = { exists: false, x: 0, y: 0 };
    state.cutscene = { active: false, stage: 0, timer: 0 };
    
    // 🟢 重置死局保护
    state.deadlockProtectionShown = false;
    
    // 🟢 [批次14] 重置解锁的鸭子类型
    state.unlockedDuckTypes = ['normal'];
    // 🟢 [批次18] 重置研究系统（保留研究点和升级）
    // 注意：研究系统是永久性的，不重置
    // 🟢 [批次21] 初始化引导系统（新存档启用）
    if (!state.tutorial || !state.tutorial.hasOwnProperty('enabled')) {
        state.tutorial = {
            enabled: true,
            step: 0,
            completed: false
        };
    }
    // 🟢 [批次23] 初始化图鉴系统
    if (!state.dex) {
        state.dex = { discoveredTypes: ['normal'] };
    }
    // 🟢 [修复重置进度] 确保所有关卡相关字段都被重置
    // 重置 levelStats（关卡统计）- 注意：这里先不设置 startMoney，等 initLevel() 后再设置
    state.levelStats = {
        overflowFines: 0,
        sellDuckCount: 0,
        usedDuckTypes: [],
        startTime: state.frameCount || 0,
        startMoney: 0  // 将在 initLevel() 后设置
    };
    
    // 🟢 [修复重置进度] 注意：不在这里调用 saveGame()，等 initLevel() 后再保存
    
    // 🟢 [批次23] 初始化任务系统
    if (!state.quests) {
        state.quests = {
            dailySeed: null,
            daily: [],
            progress: {},
            claimed: {}
        };
    }
    // 🟢 [批次21] 新存档首次进入启用引导
    if (!state.tutorial) {
        state.tutorial = {
            enabled: true,
            step: 0,
            completed: false
        };
    }
    // 🟢 [批次23] 初始化图鉴（如果不存在）
    if (!state.dex) {
        state.dex = { discoveredTypes: ['normal'] };  // 默认已发现基础类型
    }
    // 🟢 [批次23] 初始化任务系统（如果不存在）
    if (!state.quests) {
        state.quests = {
            dailySeed: null,
            daily: [],
            progress: {},
            claimed: {}
        };
    }
    
    // 🟢 [重置保证场上有鸭] 重置后给玩家基础上场鸭，避免空场导致"买了看不到"
    const { Duck } = require('./model.js');
    let initCount = Math.min(2, CONF.MAX_FIELD_DUCKS || 10);
    for (let i = 0; i < initCount; i++) {
        let d = new Duck(null, { type: 'normal' });  // 🟢 [批次11] 使用 normal 类型
        d.onField = true;
        // 🟢 [批次18] 初始鸭子使用默认价格
        d.buyPrice = CONF.DUCK_COST || 5;
        state.ducks.push(d);
    }
    
    // 🟢 [批次11] 使用关卡配置的初始浮萍数量
    spawnPlants(state.levelDuckweedStart || 30); 
    
    // 🟢 [净利润统计] 重置本关统计（在启动资金和赠送鸭子之后）
    state.runIncome = 0;
    state.runExpense = 0;
    state.runMoney = 0; // 兼容旧字段
    
    // 关闭所有弹窗
    state.showWarehouse = false;
    state.showLivestock = false;
    state.showBag = false;
    state.showDogMenu = false;
    state.showBarn = false;
    state.showDuckTypeSelect = false;
    state.isPausedByUI = false; // ✅ 关闭弹窗时恢复时间流逝
    state.showRank = false;
    state.showGuide = false;
    
    // 🟢 [修复重置进度] 先调用 initLevel() 初始化关卡（会设置正确的 level 和 levelIndex）
    initLevel();
    // 🟢 [修复重置进度] 强制确保 level 和 levelIndex 同步（防止被其他代码覆盖）
    state.levelIndex = 0;
    state.level = 1;
    // 🟢 [修复重置进度] 确保关卡目标也被正确设置（使用之前已声明的 LEVELS_FRESH）
    if (LEVELS_FRESH && LEVELS_FRESH[0]) {
        const firstLevel = LEVELS_FRESH[0];
        CONF.TARGET_MONEY = Number(firstLevel.moneyTarget) || 50;
        if (state.levelInfo) {
            state.levelInfo.target = CONF.TARGET_MONEY;
        }
        if (state.levelConfig) {
            state.levelConfig.moneyTarget = CONF.TARGET_MONEY;
        }
    }
    // 🟢 [修复重置进度] 确保 levelStats.startMoney 被正确设置
    if (state.levelStats) {
        state.levelStats.startMoney = state.money;
    }
    // 🟢 [修复重置进度] 调试日志
    console.log(`[resetGame] 重置后: levelIndex=${state.levelIndex}, level=${state.level}, money=${state.money.toFixed(2)}, target=${CONF.TARGET_MONEY}`);
    // 🟢 [修复重置进度] 保存重置后的状态，确保 levelIndex 和 level 被正确保存
    saveGame();
    AUDIO.checkBGM(state); 
}

function uploadScore(isManual = false) { if (state.maxMoney <= 0) return; const score = Number(state.maxMoney.toFixed(2)); const myRankId = wx.getStorageSync('my_rank_id'); const data = { score: score, name: state.playerName, avatar: state.avatarUrl, level: state.level, updateTime: new Date() }; if (myRankId) { db.collection('leaderboard').doc(myRankId).update({ data: data }); } else { db.collection('leaderboard').add({ data: { ...data, createTime: new Date() }, success: res => wx.setStorageSync('my_rank_id', res._id) }); } let lastReported = wx.getStorageSync('last_reported_score') || 0; if (score > lastReported) { wx.setUserCloudStorage({ KVDataList: [{ key: 'score', value: String(score) }], success: () => { if(isManual) showMsg("✅ 同步成功！"); wx.setStorage({ key: 'last_reported_score', data: score }); }}); } else if (isManual) { showMsg("✅ 已同步 (最高分未变)"); } }
function syncToGlobalRank() {
    if (!state.avatarUrl) {
        showMsg('请先在大厅完成登录后再同步排名');
        return;
    }
    wx.showModal({
        title: '同步排名',
        content: `将以 "${state.playerName}" 的身份和当前最高资产 ¥${state.maxMoney.toFixed(2)} 参与全网排名？`,
        confirmText: '同步',
        confirmColor: '#4CAF50',
        success: (res) => { if (res.confirm) { uploadScore(true); setTimeout(fetchRank, 1000); } }
    });
}
function fetchRank(isSyncLocal = false) { db.collection('leaderboard').orderBy('score', 'desc').limit(10).get({ success: res => { state.rankData = res.data; if (isSyncLocal && state.rankData.length > 0) { let myRecord = state.rankData.find(r => r.name === state.playerName); if (myRecord && myRecord.score > state.maxMoney) { state.maxMoney = myRecord.score; wx.setStorage({ key: 'last_reported_score', data: state.maxMoney }); saveGame(); } } } }); wx.getOpenDataContext().postMessage({ type: 'updateFriendRank' }); }

/**
 * 🟢 [任务⑨⑪] 进入指定关卡（统一入口）
 * @param {number} levelIndex - 关卡索引
 * @param {boolean} keepAssets - 是否保留资产（默认true）
 */
function enterLevel(levelIndex, keepAssets = true) {
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) {
        showMsg("没有关卡数据");
        return;
    }
    
    // 确保索引有效
    if (levelIndex < 0) levelIndex = 0;
    if (levelIndex >= LEVELS_FRESH.length) {
        showMsg("🎉 已通关全部关卡！");
        levelIndex = LEVELS_FRESH.length - 1; // 保持在最后一关
    }
    
    // 🟢 [修复保存进度] 在设置 levelIndex 之前检查是否是继续游戏
    // 如果 levelStats.startMoney 已存在且关卡匹配，说明是继续游戏
    const wasLevelIndex = state.levelIndex;
    const isResuming = state.levelStats && 
                      state.levelStats.startMoney !== undefined && 
                      state.levelStats.startMoney > 0 &&
                      wasLevelIndex === levelIndex &&
                      keepAssets;
    
    state.levelIndex = levelIndex;
    state.levelWon = false; // 重置胜利标记
    state.isLevelClear = false;
    state.showLevelUp = false;
    state.isGameOver = false;
    
    // 🟢 [修复保存进度] 继续游戏时不重置这些状态，保持游戏进度
    if (!isResuming) {
        state.levelTimer = 0;
        // 📱 [智能急单系统] 重置急单触发标志
        state.hasTriggeredFlashOrder = false;
        state.nightCycleTimer = 0;
        state.duckweedGrowthAcc = 0;
        state.overflowPlants = 0;
    }
    
    // 🟢 [任务⑪] 如果keepAssets=true，保留资产；否则完全重置（重试）
    if (keepAssets) {
        // 🟢 [任务⑪] 保留资产，只清空场上实体
        const prevMoney = state.money;
        
        // 应用关卡配置（会更新 levelInfo）
        applyLevelConfig(LEVELS_FRESH[levelIndex]);
        
        // 🟢 [修复] 确保 levelInfo 在 enterLevel 中也更新，使用正确的 levelIndex
        const displayLevelNum = levelIndex + 1;
        if (state.levelInfo) {
            state.levelInfo.name = state.levelConfig?.name || `关卡 ${displayLevelNum}`;
            state.levelInfo.title = state.levelConfig?.name || `关卡 ${displayLevelNum}`;
        }
        
        if (isResuming) {
            // 🟢 [修复保存进度] 继续游戏：使用保存的金额，不重新计算继承
            // state.money 已经在 loadSave 中恢复，不需要重新计算
            console.log(`[enterLevel] 继续游戏，使用保存的金额: ${state.money.toFixed(2)}`);
            // 确保 levelStats 存在
            if (!state.levelStats) {
                state.levelStats = {
                    overflowFines: 0,
                    sellDuckCount: 0,
                    usedDuckTypes: [],
                    startTime: state.frameCount || 0,
                    startMoney: state.money
                };
            }
            // 不重置 startMoney，保持保存的值
            if (state.levelStats.startTime === undefined) {
                state.levelStats.startTime = state.frameCount || 0;
            }
            // 🟢 [修复保存进度] 不重置本关统计，保持保存的值
            // state.runIncome 和 state.runExpense 已经在 loadSave 中恢复
            
            // 🟢 [修复保存进度] 继续游戏时，确保 scene 是 playing
            if (state.scene !== 'playing') {
                state.scene = 'playing';
                console.log(`[enterLevel] 继续游戏，修复 scene 为 playing`);
            }
        } else {
            // 🟢 [批次18] 计算继承金币（考虑升级加成）- 新关卡或重试
            let baseCarryRate = CONF.CARRY_RATE ?? 0.75;
            let baseCarryCapBonus = CONF.CARRY_CAP_BONUS ?? 300;
            const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
            const carryRate = baseCarryRate;
            const carryCap = (state.levelConfig.moneyStart ?? 0) + baseCarryCapBonus + upgradeBonus;
            const carried = Math.floor(prevMoney * carryRate);
            const finalMoney = Math.max(state.levelConfig.moneyStart + upgradeBonus, Math.min(carried, carryCap));
            state.money = finalMoney;
            
            // 🟢 [修复] 在设置完 state.money 后，记录本关起始金额（用于关卡完成检查）
            if (!state.levelStats) {
                state.levelStats = {
                    overflowFines: 0,
                    sellDuckCount: 0,
                    usedDuckTypes: [],
                    startTime: state.frameCount || 0,
                    startMoney: 0
                };
            }
            state.levelStats.startMoney = state.money;
            state.levelStats.startTime = state.frameCount || 0; // 🟢 [修复] 确保 startTime 也被设置
            
            // 🟢 [净利润统计] 重置本关统计（在启动资金和赠送鸭子之后）
            state.runIncome = 0;
            state.runExpense = 0;
            state.runMoney = 0; // 兼容旧字段
            
            // 显示继承提示
            if (carried > state.levelConfig.moneyStart) {
                const inherited = finalMoney - (state.levelConfig.moneyStart + upgradeBonus);
                let msg = `💰 继承金币: +${inherited.toFixed(2)} (${(carryRate * 100).toFixed(0)}%继承率)`;
                if (upgradeBonus > 0) {
                    msg += ` +升级加成: +${upgradeBonus.toFixed(0)}`;
                }
                showMsg(msg);
                // 🟢 [防刷屏] 标记重要提示，让教学提示延后
                state._justShowImportantToast = true;
                setTimeout(() => { state._justShowImportantToast = false; }, 2000);
            } else if (upgradeBonus > 0) {
                showMsg(`💰 升级加成: +${upgradeBonus.toFixed(0)} 起始金币`);
                state._justShowImportantToast = true;
                setTimeout(() => { state._justShowImportantToast = false; }, 2000);
            }
        }
        
        // 🟢 [修复] 先同步当前场上的鸭子到资产池（防止丢失）
        // 必须在清空 ducks 之前同步，否则会丢失所有鸭子！
        if (!state.ownedDucks) state.ownedDucks = [];
        if (!state.fieldDuckIds) state.fieldDuckIds = [];
        if (!state.barnDuckIds) state.barnDuckIds = []; // 🟢 [修复] 初始化鸭棚鸭子列表
        
        const currentDucks = state.ducks || [];
        for (let i = 0; i < currentDucks.length; i++) {
            const duck = currentDucks[i];
            if (duck && duck.id) {
                // 如果鸭子不在资产池中，添加到资产池
                const existingDuck = state.ownedDucks.find(d => d.id === duck.id);
                if (!existingDuck) {
                    // 🛑 [修复性别保存] 分别保存品种（duckType）和性别（type）
                    state.ownedDucks.push({
                        id: duck.id,
                        duckType: duck.duckType || 'normal', // 品种（normal, cleaner, golden等）
                        type: duck.type || (Math.random() > 0.5 ? 'male' : 'female'), // 性别（male, female, goose）
                        buyPrice: duck.buyPrice || CONF.DUCK_COST || 5,
                        growth: duck.growth || 0,
                        ageStage: duck.ageStage || 'young'
                    });
                } else {
                    // 🛑 [修复性别更新] 如果已存在，更新性别和品种（防止数据不一致）
                    // 只有在明确存在时才更新，避免覆盖已保存的数据
                    if (duck.duckType) {
                        existingDuck.duckType = duck.duckType;
                    } else if (!existingDuck.duckType) {
                        existingDuck.duckType = 'normal';
                    }
                    if (duck.type) {
                        existingDuck.type = duck.type;
                    } else if (!existingDuck.type) {
                        // 只有在资产池中也没有性别时才随机生成
                        existingDuck.type = Math.random() > 0.5 ? 'male' : 'female';
                    }
                    existingDuck.buyPrice = duck.buyPrice || existingDuck.buyPrice || CONF.DUCK_COST || 5;
                    existingDuck.growth = duck.growth !== undefined ? duck.growth : (existingDuck.growth || 0);
                    existingDuck.ageStage = duck.ageStage || existingDuck.ageStage || 'young';
                }
                // 🟢 [修复] 根据鸭子的位置，分别添加到上场列表或鸭棚列表
                if (duck.onField) {
                    // 鸭子在场上：添加上场列表
                    if (!state.fieldDuckIds.includes(duck.id)) {
                        state.fieldDuckIds.push(duck.id);
                    }
                    // 如果之前在鸭棚列表中，移除它
                    const barnIndex = state.barnDuckIds.indexOf(duck.id);
                    if (barnIndex >= 0) {
                        state.barnDuckIds.splice(barnIndex, 1);
                    }
                } else {
                    // 鸭子在鸭棚：添加鸭棚列表
                    if (!state.barnDuckIds.includes(duck.id)) {
                        state.barnDuckIds.push(duck.id);
                    }
                    // 如果之前在上场列表中，移除它
                    const fieldIndex = state.fieldDuckIds.indexOf(duck.id);
                    if (fieldIndex >= 0) {
                        state.fieldDuckIds.splice(fieldIndex, 1);
                    }
                }
            }
        }
        
        // 🟢 [修复] 现在可以安全地清空场上实体（资产池已同步）
        state.plants = [];
        state.ducks = [];
        state.drifters = [];
        state.weasels = [];
        state.particles = [];
        state.floatTexts = [];
        state.notifications = [];
        state.flyItems = [];
        
        // 🟢 [任务⑪] 根据fieldDuckIds和barnDuckIds重新生成鸭子
        const maxField = CONF.MAX_FIELD_DUCKS || 10;
        const { Duck } = require('./model.js');
        
        // 从资产池中恢复上场鸭子
        let restoredCount = 0;
        for (let duckId of state.fieldDuckIds) {
            if (restoredCount >= maxField) break;
            const duckData = state.ownedDucks.find(d => d.id === duckId);
            if (duckData) {
                // 🛑 [修复性别恢复] 恢复时同时传入品种和性别
                const d = new Duck(duckData.type || null, { type: duckData.duckType }); // specialType=性别, duckTypeConfig.type=品种
                d.id = duckData.id;
                d.onField = true;
                d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                d.growth = duckData.growth || 0;
                d.ageStage = duckData.ageStage || 'young';
                state.ducks.push(d);
                restoredCount++;
            }
        }
        
        // 🟢 [修复] 从资产池中恢复鸭棚鸭子
        if (state.barnDuckIds && state.barnDuckIds.length > 0) {
            for (let duckId of state.barnDuckIds) {
                const duckData = state.ownedDucks.find(d => d.id === duckId);
                if (duckData) {
                    // 🛑 [修复性别恢复] 恢复时同时传入品种和性别
                    const d = new Duck(duckData.type || null, { type: duckData.duckType }); // specialType=性别, duckTypeConfig.type=品种
                    d.id = duckData.id;
                    d.onField = false; // 🟢 鸭棚中的鸭子
                    d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                    d.growth = duckData.growth || 0;
                    d.ageStage = duckData.ageStage || 'young';
                    state.ducks.push(d);
                }
            }
        }
        
        // ✅ 只在第一局（levelIndex === 0）且场上没有鸭子时，才补充基础鸭
        // 后续关卡不再自动送鸭子，玩家需要自己购买或继承上一关的鸭子
        if (restoredCount === 0 && levelIndex === 0) {
            const needCount = Math.min(CONF.INIT_DUCKS || 2, maxField);
            for (let i = 0; i < needCount; i++) {
                const d = new Duck(null, { type: 'normal' });
                if (!d.id) {
                    d.id = Date.now() + Math.random() * 1000;
                }
                d.onField = true;
                d.buyPrice = CONF.DUCK_COST || 5;
                
                // 加入资产池和上场列表
                state.ownedDucks.push({
                    id: d.id,
                    duckType: 'normal',
                    buyPrice: d.buyPrice,
                    growth: 0,
                    ageStage: 'young'
                });
                if (!state.fieldDuckIds.includes(d.id)) {
                    state.fieldDuckIds.push(d.id);
                }
                state.ducks.push(d);
            }
        }
        
        // 重新生成初始浮萍
        const startDuckweed = state.levelDuckweedStart || state.levelConfig?.duckweedStart || 30;
        spawnPlants(startDuckweed);
        
        // 🟢 [教学提示加固] 显示关卡特性教学提示（前30关，每关只弹一次）
        const levelConfig = LEVELS_FRESH[levelIndex];
        if (levelConfig && levelConfig.features && levelConfig.features.length > 0 && levelIndex < 30) {
            // 检查是否已经显示过本关的教学提示
            if (!state._tutorialToastShownForLevel || state._tutorialToastShownForLevel !== levelIndex) {
                state._tutorialToastShownForLevel = levelIndex;
                
                const featureHints = {
                    'tutorial_basic': '💡 提示：浮萍太多会污染水质并罚款，注意控制密度！',
                    'tutorial_night': '🌙 提示：夜晚鸭子效率下降，考虑使用夜行鸭！',
                    'tutorial_cold': '❄️ 提示：寒冷天气会惩罚普通鸭，需要抗寒鸭！',
                    'tutorial_restriction': '⚠️ 提示：同类鸭子过多会有惩罚，混搭阵容更强！'
                };
                
                // 只显示第一个特性提示（避免刷屏）
                const firstFeature = levelConfig.features[0];
                if (featureHints[firstFeature]) {
                    // 如果刚有重要 toast（继承金币/解锁），就延后到3秒
                    const delay = state._justShowImportantToast ? 3000 : 1500;
                    setTimeout(() => {
                        showMsg(featureHints[firstFeature]);
                    }, delay);
                }
            }
        }
        
        // 🟢 推荐配对提示暂时下线（避免引导误导/自动配队争议）
    } else {
        // keepAssets=false：完全重置（重试）
        applyLevelConfig(LEVELS_FRESH[levelIndex]);
        
        // 🟢 [修复] 确保 levelInfo 在重试时也更新
        const displayLevelNum = levelIndex + 1;
        if (state.levelInfo) {
            state.levelInfo.name = state.levelConfig?.name || `关卡 ${displayLevelNum}`;
            state.levelInfo.title = state.levelConfig?.name || `关卡 ${displayLevelNum}`;
        }
        
        // 🟢 [修复] 重试关卡时，设置起始金额（从关卡配置或默认值）
        const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
        const baseMoneyStart = state.levelConfig?.moneyStart || CONF.INIT_MONEY;
        state.money = baseMoneyStart + upgradeBonus;
        
        // 🟢 [修复] 在设置完 state.money 后，记录本关起始金额（用于关卡完成检查）
        if (state.levelStats) {
            state.levelStats.startMoney = state.money;
        }
        
        // 🟢 [重试重置] 完全清空场上实体，避免上一局残留
        state.plants = [];
        state.drifters = [];
        state.weasels = [];
        state.particles = [];
        state.floatTexts = [];
        state.notifications = [];
        state.flyItems = [];
        state.ducks = [];
        state.overflowPlants = 0;
        state.combo = 0;
        state.comboTimer = 0;
        
        // 重新生成初始浮萍
        const startDuckweed = state.levelDuckweedStart || state.levelConfig?.duckweedStart || 30;
        spawnPlants(startDuckweed);
        
        // ✅ 只在第一局（levelIndex === 0）且重试时，才生成初始鸭子
        // 后续关卡不再自动送鸭子，玩家需要自己购买或继承上一关的鸭子
        if (levelIndex === 0) {
            const { Duck } = require('./model.js');
            const maxField = CONF.MAX_FIELD_DUCKS || 10;
            const initCount = Math.min(CONF.INIT_DUCKS || 2, maxField);
            for (let i = 0; i < initCount; i++) {
                const d = new Duck(null, { type: 'normal' });
                if (!d.id) {
                    d.id = Date.now() + Math.random() * 1000;
                }
                d.onField = true;
                d.buyPrice = CONF.DUCK_COST || 5;
                state.ducks.push(d);
            }
        }
        
        // 🟢 [净利润统计] 重置本关统计（在启动资金和赠送鸭子之后）
        state.runIncome = 0;
        state.runExpense = 0;
        state.runMoney = 0; // 兼容旧字段
    }
    
    // 重置副目标
    if (state.levelConfig && state.levelConfig.subGoal) {
        state.subGoalType = state.levelConfig.subGoal.type;
        state.subGoalTarget = state.levelConfig.subGoal.target;
        state.subGoalProgress = 0;
    } else {
        state.subGoalType = null;
        state.subGoalTarget = 0;
        state.subGoalProgress = 0;
    }
    
    // 🐕 重置狗狗系统
    if (state.dog) {
        state.dog = null;
    }
    state.dogBowl = { exists: false, x: 0, y: 0 };
    
    // 🟢 [指令9.3] 生成订单（每关刷新）
    const { generateOrders } = require('./orders.js');
    state.orders = generateOrders(state.levelConfig, { env: state.env });
    
    // 🟢 [指令9.2] 初始化仓库Tab
    state.warehouseTab = 'inventory';
    
    saveProgress();
    showMsg(`🎮 进入 ${state.levelConfig?.name || `关卡 ${state.level}`}`);
}

/**
 * 🟢 [修复] 进入下一关（兼容旧代码，内部调用enterLevel）
 */
function gotoNextLevel() {
    // 🟢 [任务⑨] 使用统一的enterLevel函数
    const LEVELS_FRESH = getLevelsFresh();
    if (!LEVELS_FRESH || LEVELS_FRESH.length === 0) {
        showMsg("没有关卡数据");
        return;
    }

    // 🟢 [修复] 在切换关卡前，确保当前场上的鸭子和鸭棚中的鸭子都已同步到资产池
    if (!state.ownedDucks) state.ownedDucks = [];
    if (!state.fieldDuckIds) state.fieldDuckIds = [];
    if (!state.barnDuckIds) state.barnDuckIds = []; // 🟢 [修复] 初始化鸭棚鸭子列表
    const currentDucks = state.ducks || [];
    for (let i = 0; i < currentDucks.length; i++) {
        const duck = currentDucks[i];
            if (duck && duck.id) {
                const existingDuck = state.ownedDucks.find(d => d.id === duck.id);
                if (!existingDuck) {
                    // 🛑 [修复性别保存] 分别保存品种（duckType）和性别（type）
                    state.ownedDucks.push({
                        id: duck.id,
                        duckType: duck.duckType || 'normal', // 品种（normal, cleaner, golden等）
                        type: duck.type || (Math.random() > 0.5 ? 'male' : 'female'), // 性别（male, female, goose）
                        buyPrice: duck.buyPrice || CONF.DUCK_COST || 5,
                        growth: duck.growth || 0,
                        ageStage: duck.ageStage || 'young'
                    });
                } else {
                    // 🛑 [修复性别更新] 如果已存在，更新性别和品种（防止数据不一致）
                    // 只有在明确存在时才更新，避免覆盖已保存的数据
                    if (duck.duckType) {
                        existingDuck.duckType = duck.duckType;
                    } else if (!existingDuck.duckType) {
                        existingDuck.duckType = 'normal';
                    }
                    if (duck.type) {
                        existingDuck.type = duck.type;
                    } else if (!existingDuck.type) {
                        // 只有在资产池中也没有性别时才随机生成
                        existingDuck.type = Math.random() > 0.5 ? 'male' : 'female';
                    }
                    existingDuck.buyPrice = duck.buyPrice || existingDuck.buyPrice || CONF.DUCK_COST || 5;
                    existingDuck.growth = duck.growth !== undefined ? duck.growth : (existingDuck.growth || 0);
                    existingDuck.ageStage = duck.ageStage || existingDuck.ageStage || 'young';
                }
            // 🟢 [修复] 根据鸭子的位置，分别添加到上场列表或鸭棚列表
            if (duck.onField) {
                if (!state.fieldDuckIds.includes(duck.id)) {
                    state.fieldDuckIds.push(duck.id);
                }
                // 如果之前在鸭棚列表中，移除它
                const barnIndex = state.barnDuckIds.indexOf(duck.id);
                if (barnIndex >= 0) {
                    state.barnDuckIds.splice(barnIndex, 1);
                }
            } else {
                if (!state.barnDuckIds.includes(duck.id)) {
                    state.barnDuckIds.push(duck.id);
                }
                // 如果之前在上场列表中，移除它
                const fieldIndex = state.fieldDuckIds.indexOf(duck.id);
                if (fieldIndex >= 0) {
                    state.fieldDuckIds.splice(fieldIndex, 1);
                }
            }
        }
    }
    console.log(`[gotoNextLevel] 同步鸭子到资产池: ownedDucks=${state.ownedDucks.length}, fieldDuckIds=${state.fieldDuckIds.length}, barnDuckIds=${state.barnDuckIds.length}`);

    // 🟢 [批次15] 根据游戏模式处理关卡推进
    let nextIndex;
    if (state.gameMode === 'endless') {
        // 无尽模式：循环使用关卡
        nextIndex = ((state.levelIndex ?? 0) + 1) % LEVELS_FRESH.length;
    } else if (state.gameMode === 'campaign') {
        // 闯关模式：当前关卡索引推进
        nextIndex = (state.levelIndex ?? 0) + 1;
        // 若已经最后一关：提示并保持在最后一关
        if (nextIndex >= LEVELS_FRESH.length) {
            showMsg("🎉 已通关全部关卡！");
            nextIndex = LEVELS_FRESH.length - 1; // 保持在最后一关，不回到第一关
        }
    } else {
        // daily 模式或其他：保持当前索引
        nextIndex = state.levelIndex ?? 0;
    }

    console.log(`[gotoNextLevel] 从关卡 ${state.levelIndex} 切换到关卡 ${nextIndex}, keepAssets=true`);
    // 使用统一的enterLevel函数（keepAssets=true 保留资产）
    enterLevel(nextIndex, true);
}

/**
 * 🟢 [任务⑨] 统一过关判定函数 - 全项目只用这一处
 * @param {Object} state - 游戏状态
 * @returns {boolean} 是否达成目标
 */
function checkWin(state) {
    // 🟢 [修复] 只在游戏界面检查，避免在大厅也调用
    if (state.screen !== 'game' || state.scene !== 'playing') {
        return false;
    }
    
    // 🟢 [修复] 优先使用 levelConfig.moneyTarget，确保使用正确的目标值
    const target = state.levelConfig?.moneyTarget ?? state.goalMoney ?? CONF.TARGET_MONEY;
    // 🟢 [性能优化] 减少日志输出，只在关键时输出
    // console.log(`[checkWin] 读取目标值: levelConfig.moneyTarget=${state.levelConfig?.moneyTarget}, goalMoney=${state.goalMoney}, CONF.TARGET_MONEY=${CONF.TARGET_MONEY}, 最终target=${target}`);
    if (target <= 0) return false;
    
    // 🛑 [修复] 必须有 levelStats 且游戏运行时间超过 1 秒才允许判定通关
    // 防止刚进游戏时状态未稳导致误判
    if (!state.levelStats) {
        // console.warn('[checkWin] levelStats 不存在，无法判定通关');
        return false;
    }
    
    // 🟢 [修复] 放宽时间检查：如果已经玩了足够久（超过30帧），就允许判定
    // 原来的60帧（1秒）可能太严格，导致某些情况下无法判定
    const timeSinceStart = state.frameCount - (state.levelStats.startTime || 0);
    if (timeSinceStart < 30) {
        // console.log(`[checkWin] 游戏时间不足: ${timeSinceStart} 帧 < 30 帧`);
        return false;
    }
    
    // 🟢 [净利润统计] 使用净利润（本关收入 - 本关支出）判定过关
    const income = Number.isFinite(state.runIncome) ? state.runIncome : 0;
    const expense = Number.isFinite(state.runExpense) ? state.runExpense : 0;
    const netProfit = income - expense;
    
    // 🟢 [性能优化] 减少日志输出，只在接近目标或达成目标时输出
    if (netProfit >= target * 0.9 || netProfit >= target) {
        console.log(`[checkWin] 关卡 ${state.levelIndex + 1}: 目标=${target}, 收入=${income.toFixed(2)}, 支出=${expense.toFixed(2)}, 净利润=${netProfit.toFixed(2)}, 时间=${timeSinceStart}帧`);
    }
    
    if (netProfit >= target) {
        console.log(`[checkWin] ✅ 达成目标！净利润 ${netProfit.toFixed(2)} >= 目标 ${target}`);
        return true;
    }
    
    return false;
}

/**
 * ✅ [战术统计系统] 计算主战术（净收益最高的战术）
 * @returns {string|null} 主战术ID，如果没有则返回null
 */
function computeMainTactic() {
    if (!state.tacticStats || !state.tacticStats.used) {
        return null;
    }
    
    const used = state.tacticStats.used;
    let best = null;
    let bestValue = -Infinity;
    
    Object.keys(used).forEach(id => {
        const t = used[id];
        const net = (t.income || 0) - (t.expense || 0);
        if (net > bestValue) {
            bestValue = net;
            best = id;
        }
    });
    
    return best;
}

/**
 * 📱 [智能急单系统] 检查并触发急单
 * 在玩家劣势时（时间过去60%，进度不到50%）触发救急订单
 */
function checkFlashOrderTrigger() {
    // 只在游戏进行中检查
    if (state.screen !== 'game' || state.scene !== 'playing') {
        return;
    }
    
    // 条件检查
    const level = state.level || state.levelIndex + 1;
    if (level < CONF.FLASH_ORDER_MIN_LEVEL) {
        return; // 4关起步
    }
    
    if (state.hasTriggeredFlashOrder) {
        return; // 本局已触发过
    }
    
    // 检查进度：当前钱 / 目标钱
    const target = state.levelConfig?.moneyTarget ?? state.goalMoney ?? CONF.TARGET_MONEY;
    if (target <= 0) return;
    
    // 计算当前进度（基于净利润）
    const income = Number.isFinite(state.runIncome) ? state.runIncome : 0;
    const expense = Number.isFinite(state.runExpense) ? state.runExpense : 0;
    const netProfit = income - expense;
    const levelProgress = netProfit / target;
    
    if (levelProgress >= CONF.FLASH_ORDER_GOAL_RATIO) {
        return; // 进度已达到50%，不需要救急
    }
    
    // 检查时间：已过时间 / 总时间
    const levelDurationS = state.levelConfig?.durationS || state.levelConfig?.duration_s || 210; // 默认210秒
    const totalTime = levelDurationS * 60; // 转换为帧数
    const timeElapsed = state.levelTimer || 0;
    
    if (timeElapsed <= totalTime * CONF.FLASH_ORDER_TIME_RATIO) {
        return; // 时间还没过去60%
    }
    
    // 所有条件满足，触发急单
    const { generateBailoutOrder } = require('./orders.js');
    const flashOrder = generateBailoutOrder(state.warehouse, state.frameCount);
    
    if (flashOrder) {
        // 添加到订单列表
        if (!state.orders) {
            state.orders = [];
        }
        state.orders.push(flashOrder);
        
        // 标记已触发
        state.hasTriggeredFlashOrder = true;
        
        // 播放提示音效
        try {
            AUDIO.play('alert');
        } catch (e) {
            // 如果没有alert音效，使用btn音效
            try {
                AUDIO.play('btn');
            } catch (e2) {
                // 忽略音效错误
            }
        }
        
        // 显示提示消息
        showMsg("📱 收到一笔紧急高价订单！");
        
        console.log('[急单系统] 已触发救急订单:', flashOrder);
    }
}

/**
 * 🟢 [任务⑨] 统一过关处理函数
 * @param {Object} state - 游戏状态
 */
function onLevelWin(state) {
    if (state.levelWon) return; // 防止重复触发
    state.levelWon = true;
    
    // ✅ [战术统计系统] 结算前计算主战术
    if (!state.tacticStats) {
        state.tacticStats = {
            selected: null,
            main: null,
            used: {},
            lastSwitchAt: 0
        };
    }
    state.tacticStats.main = computeMainTactic();
    
    // ✅ [战术成就系统] 更新连胜计数和检查解锁
    const main = state.tacticStats.main;
    if (main) {
        if (!state.tacticAchievement) {
            state.tacticAchievement = {
                streak: 0,
                lastTactic: null,
                unlocked: {}
            };
        }
        const ach = state.tacticAchievement;
        
        if (ach.lastTactic === main) {
            ach.streak += 1;
        } else {
            ach.streak = 1;
            ach.lastTactic = main;
        }
        
        // 连续 3 关成功 → 解锁成就
        if (ach.streak >= 3 && !ach.unlocked[main]) {
            ach.unlocked[main] = true;
            state._justUnlockedTacticAchievement = main;
        }
    }
    
    // 使用modal系统显示胜利弹窗
    const modalManager = require('./ui/modal_manager.js'); // 🟢 [指令8.4] 使用新的 ModalManager
    modalManager.replace('levelWin', { level: state.levelIndex });

    // 🟢 [DEV Bot] 沙盒模式：不发放 meta 奖励/不保存进度（但保留胜利态与弹窗）
    if (DEV_AUTOPLAY && state._devBotActive && DEV_BOT_SANDBOX_NO_SAVE) {
        return;
    }
    
    // 🟢 [批次14.4] 解锁新鸭子类型
    if (state.levelConfig?.unlockReward && state.levelConfig.unlockReward.length > 0) {
        state.levelConfig.unlockReward.forEach(type => {
            if (!state.unlockedDuckTypes.includes(type)) {
                state.unlockedDuckTypes.push(type);
                showMsg(`🎉 解锁新鸭：${type}`);
                // 🟢 [批次23] 解锁时自动加入图鉴
                if (!state.dex) state.dex = { discoveredTypes: [] };
                if (!state.dex.discoveredTypes.includes(type)) {
                    state.dex.discoveredTypes.push(type);
                }
            }
        });
    }
    
    // 🟢 [已删除] 研究系统已移除，不再奖励研究点
    
    // 🟢 [批次23] 检查关卡完成时的任务进度
    if (typeof checkQuestOnLevelComplete === 'function') {
        checkQuestOnLevelComplete();
    }
    
    // 🟢 [批次24] 计算并保存评分
    if (typeof calculateAndSaveScore === 'function') {
        calculateAndSaveScore();
    }
    
    // 🎭 [AI导演系统] 更新玩家画像
    if (!state.playerProfile) {
        state.playerProfile = {
            style: 'balanced',
            winStreak: 0,
            loseStreak: 0,
            history: []
        };
    }
    
    const profile = state.playerProfile;
    profile.winStreak++;
    profile.loseStreak = 0;
    
    // 分析本局数据
    const levelStats = state.levelStats || {};
    const fines = levelStats.overflowFines || 0;
    const netProfit = (state.money || 0) - (state.levelStats?.startMoney || 0);
    const target = state.levelConfig?.moneyTarget || 100;
    const timeUsed = (state.frameCount - (state.levelStartFrame || 0)) / 60; // 秒
    
    // 记录历史（最多保留5关）
    profile.history.push({ netProfit, timeUsed, fines });
    if (profile.history.length > 5) {
        profile.history.shift();
    }
    
    // 判定玩家风格
    if (fines > 5) {
        profile.style = 'idler'; // 不爱管环境
    } else if (netProfit > target * 2) {
        profile.style = 'capitalist'; // 有钱
    } else if (timeUsed < 60) {
        profile.style = 'rusher'; // 速通
    } else if (profile.loseStreak >= 2) {
        profile.style = 'struggler'; // 困难户
    } else {
        profile.style = 'balanced'; // 平衡
    }
    
    console.log(`[AI导演] 玩家画像更新: style=${profile.style}, winStreak=${profile.winStreak}, fines=${fines}, netProfit=${netProfit.toFixed(1)}`);
    
    vibrate('heavy');
    saveProgress(); // 使用新的保存函数
}

/**
 * 🟢 [任务⑨] 保存进度（持久化关键数据）
 */
function saveProgress() {
    // 🟢 [DEV Bot] 沙盒模式：不写存档/不推进 meta
    if (DEV_AUTOPLAY && state._devBotActive && DEV_BOT_SANDBOX_NO_SAVE) return;
    // 保存关键进度数据
    const progressData = {
        levelIndex: state.levelIndex || 0,
        barnLevel: state.barnLevel || 1,
        ownedDucks: state.ownedDucks || [],
        fieldDuckIds: state.fieldDuckIds || [],
        barnDuckIds: state.barnDuckIds || [], // 🟢 [修复] 保存鸭棚鸭子列表
        inventory: state.inventory || {},
        equipment: state.equipment || {},
        permanent: state.permanent || {},
        warehouse: state.warehouse || {},
        money: state.money || 0,
        unlockedDuckTypes: state.unlockedDuckTypes || []
    };
    
    // 合并到完整存档
    saveGame();
}

/**
 * 🟢 [修复套利] 统一失败入口：checkFail（唯一真理）
 * 🛑 [破产保护] 现金 <= 0 时，先强制变卖资产，直到真的破产才失败
 * 🟢 [保命机制] 处理余额不足扣款的情况（如余额1，扣款5，也是破产）
 */
function checkFail() {
    // ✅ 已胜利则不再失败（避免同一帧既胜利又失败的竞态）
    if (state.levelWon) return false;
    
    // 🟢 [保命机制] 检查是否有待扣款但余额不足的情况
    const pendingCost = state._pendingCost || 0;
    if (pendingCost > 0 && state.money < pendingCost) {
        // 余额不足支付待扣款，尝试抵债
        const { liquidateWarehouseForMaintenance, liquidateDucksForMaintenance } = require('./logic.js');
        const shortage = pendingCost - state.money;
        
        // 先尝试用仓库资产抵债
        liquidateWarehouseForMaintenance(shortage);
        
        // 如果还不够，尝试用鸭子抵债
        if (state.money < pendingCost) {
            const remainingShortage = pendingCost - state.money;
            liquidateDucksForMaintenance(remainingShortage);
        }
        
        // 如果还是不够，破产
        if (state.money < pendingCost) {
            state.failReason = state.failReason || "bankrupt";
            const { pushTicker } = require('./logic.js');
            pushTicker(`💀 破产！余额不足支付保命费用（余额¥${state.money.toFixed(2)}，需¥${pendingCost.toFixed(2)}）`, 'critical');
            showMsg(`💀 破产！余额不足支付保命费用，游戏结束`);
            return true;
        }
        
        // 清除待扣款标记
        state._pendingCost = 0;
    }
    
    // 🛑 [破产保护] 现金 <= 0 时，先尝试强制变卖资产
    if (state.money <= 0) {
        // 标记：是否已经尝试过强制变卖（避免无限循环）
        if (!state._bankruptProtectionAttempted) {
            state._bankruptProtectionAttempted = true;
            
            // 第一步：强制变卖仓库资产
            const wh = state.warehouse || {};
            const eggNormalCount = wh.egg_normal || 0;
            const eggGoldenCount = wh.egg_golden || 0;
            const multiplier = state.market ? state.market.multiplier : 1.0;
            const warehouseValue = (eggNormalCount * CONF.PRICE_EGG + eggGoldenCount * CONF.PRICE_SWAN_EGG) * multiplier;
            
            if (warehouseValue > 0) {
                // 强制变卖所有仓库资产
                const { earn } = require('./economy.js');
                earn(warehouseValue, 'bankrupt_protection_warehouse', null, true);
                state.warehouse = { egg_normal: 0, egg_golden: 0 };
                const { pushTicker } = require('./logic.js');
                pushTicker(`⚠️ 资金不足，已自动变卖仓库资产 +¥${warehouseValue.toFixed(2)}`, 'warning');
                showMsg(`⚠️ 资金不足，已自动变卖仓库资产 +¥${warehouseValue.toFixed(2)}`);
                state._bankruptProtectionAttempted = false; // 重置，允许再次检查
                return false; // 继续游戏
            }
            
            // 第二步：如果仓库资产卖完了还是0，强制变卖鸭子（优先卖成长度高的）
            if (state.money <= 0 && state.ducks && state.ducks.length > 0) {
                // 按成长度排序（从高到低），优先卖成长度高的
                const ducksToSell = state.ducks
                    .map((d, idx) => ({ duck: d, idx }))
                    .filter(({ duck }) => duck && canSellDuck(duck, false))
                    .sort((a, b) => {
                        const growthA = a.duck.growth !== undefined ? a.duck.growth : (a.duck.age || 0);
                        const growthB = b.duck.growth !== undefined ? b.duck.growth : (b.duck.age || 0);
                        return growthB - growthA; // 降序：成长度高的优先
                    });
                
                if (ducksToSell.length > 0) {
                    // 只卖一只，避免一次性卖太多
                    const { duck, idx } = ducksToSell[0];
                    if (sellDuck(idx, false)) {
                        const { pushTicker } = require('./logic.js');
                        pushTicker(`⚠️ 资金不足，已自动变卖成长度最高的鸭子`, 'warning');
                        showMsg(`⚠️ 资金不足，已自动变卖成长度最高的鸭子`);
                        state._bankruptProtectionAttempted = false; // 重置，允许再次检查
                        return false; // 继续游戏
                    }
                }
            }
            
            // 第三步：如果仓库和鸭子都没了，余额还是0，才是真的破产
            if (state.money <= 0) {
                state.failReason = state.failReason || "bankrupt";
                
                // 🎭 [AI导演系统] 更新玩家画像失败记录
                if (!state.playerProfile) {
                    state.playerProfile = {
                        style: 'balanced',
                        winStreak: 0,
                        loseStreak: 0,
                        history: []
                    };
                }
                state.playerProfile.loseStreak++;
                state.playerProfile.winStreak = 0;
                
                const { pushTicker } = require('./logic.js');
                pushTicker(`💀 破产！资产已全部变卖，游戏结束`, 'critical');
                showMsg(`💀 破产！资产已全部变卖，游戏结束`);
                return true; // 真的破产了
            } else {
                // 变卖资产后有钱了，重置标记
                state._bankruptProtectionAttempted = false;
                return false;
            }
        } else {
            // 已经尝试过强制变卖，但还是破产了
            state.failReason = state.failReason || "bankrupt";
            
            // 🎭 [AI导演系统] 更新玩家画像失败记录
            if (!state.playerProfile) {
                state.playerProfile = {
                    style: 'balanced',
                    winStreak: 0,
                    loseStreak: 0,
                    history: []
                };
            }
            state.playerProfile.loseStreak++;
            state.playerProfile.winStreak = 0;
            
            const { pushTicker } = require('./logic.js');
            pushTicker(`💀 破产！资产已全部变卖，游戏结束`, 'critical');
            return true;
        }
    } else {
        // 有钱了，重置破产保护标记
        state._bankruptProtectionAttempted = false;
    }
    return false;
}

/**
 * 🟢 [批次11] 检查关卡完成条件（兼容旧代码，内部调用checkWin）
 */
function checkLevelComplete() {
    // 🟢 [任务⑨] 使用统一的checkWin函数
    if (checkWin(state)) {
        onLevelWin(state);
        // 🟢 [DEV Bot] 每帧末尾注入 Bot（不影响胜负判定）
        if (DEV_AUTOPLAY) {
            try { if (!state.__devBot) state.__devBot = new DevBot(state); state.__devBot.step(); } catch (e) {}
        }
        return true;
    }
    
    // 🟢 [修复套利] 使用统一失败入口
    if (checkFail()) {
        // ✅ [战术统计系统] 失败时也计算主战术
        if (!state.tacticStats) {
            state.tacticStats = {
                selected: null,
                main: null,
                used: {},
                lastSwitchAt: 0
            };
        }
        state.tacticStats.main = computeMainTactic();
        
        // ✅ [战术成就系统] 失败时重置连胜
        if (!state.tacticAchievement) {
            state.tacticAchievement = {
                streak: 0,
                lastTactic: null,
                unlocked: {}
            };
        }
        state.tacticAchievement.streak = 0;
        state.tacticAchievement.lastTactic = null;
        
        state.isGameOver = true;
        saveGame();
        // 🟢 [DEV Bot] 每帧末尾注入 Bot（不影响胜负判定）
        if (DEV_AUTOPLAY) {
            try { if (!state.__devBot) state.__devBot = new DevBot(state); state.__devBot.step(); } catch (e) {}
        }
        return true;
    }
    
    // 🟢 [DEV Bot] 每帧末尾注入 Bot（不影响胜负判定）
    if (DEV_AUTOPLAY) {
        try { if (!state.__devBot) state.__devBot = new DevBot(state); state.__devBot.step(); } catch (e) {}
    }
    return false;
}

// 🟢 [批次11] 保留旧函数以兼容
function checkLevelUp() { 
    return checkLevelComplete();
}

function buyItem(itemOrId) {
    // 🟢 [批次D] 统一购买入口：buyItem(itemId) 或 buyItem(itemObject)
    let item = itemOrId;
    if (typeof itemOrId === 'string') {
        item = (CONF.SHOP_ITEMS || []).find(it => it && it.id === itemOrId) || { id: itemOrId };
    }
    // 🟢 统一计算价格（避免 item.price 缺失导致校验失效）
    let price = (item.id === 'goose') ? CONF.SWAN_COST
            : (item.id === 'barrier') ? CONF.BARRIER_COST
            : (item.id === 'firefly') ? CONF.FIREFLY_COST
            : (item.id === 'new_net') ? CONF.NET_COST
            : (item.id === 'dog') ? CONF.DOG_PRICE
            : (item.id === 'duck') ? (Number(state.duckPrice ?? CONF.DUCK_COST) || Number(CONF.DUCK_COST) || 5)
            : item.price;
    
    // 🟢 [移除] 盲盒鸭系统已移除
    if (item.id === 'firefly' && !state.isNight) { showMsg("☀️ 白天不需要萤火虫！"); AUDIO.play('btn'); return; }
    if (!Number.isFinite(price) || price <= 0) { showMsg("⚠️ 商品价格异常"); AUDIO.play('btn'); return; }
    if (state.money < price) { showMsg("💰 资金不足，无法购买"); AUDIO.play('btn'); return; }
    
    let success = false;
    let isPondItem = false;       // 是否放入鱼塘/立即生效的物品
    let isBackpackItem = false;   // 是否进入补给（背包/装备/永久）
    
    // 🟢 [批次D] 新购买结构：consumable/durable/permanent（对“特殊物品”仍保留原分支）
    const itemType = item.type || (
        ['seed','potion','nuke','fodder_sos'].includes(item.id) ? 'consumable'
        : ['barrier','new_net','fishing_rod','dog','goose'].includes(item.id) ? 'durable'
        : (item.id === 'firefly' ? 'permanent' : 'consumable')
    );

    switch(item.id) {
        case 'seed':
        case 'potion':
        case 'nuke':
        case 'fodder_sos':
            // consumable：进背包
            state.inventory[item.id] = (state.inventory[item.id] || 0) + 1;
            success = true; isBackpackItem = true;
            break;
        case 'dog': 
            if (state.hasDog) { showMsg("⚠️ 已拥有忠诚卫士，无需重复购买"); AUDIO.play('btn'); } 
            else {
                // durable：加入装备栏（默认自动装备）
                state.equipment = state.equipment || {};
                state.equipment.dog = { durability: item.durabilityMax || 1, durabilityMax: item.durabilityMax || 1, equipped: true };
                state.hasDog = true; state.dog = new Dog();
                showMsg("🏠 忠诚卫士已就位！");
                success = true; isBackpackItem = true;
            } 
            break;
        case 'goose': 
            // 🟢 [鸭棚系统] 所有新获得的鸭子默认在鸭棚
            let newSwan = new Duck('goose');
            // 🟢 [批次18] 记录购买价格到 duck 对象
            newSwan.buyPrice = price;
            // 🟢 [批次23] 更新图鉴：天鹅是特殊类型，不需要加入图鉴（或单独处理）
            // 新天鹅默认在鸭棚（onField = false），已在构造函数中设置
            state.ducks.push(newSwan);
            showMsg("🦢 尊贵的黑天鹅驾到！"); 
            // durable：记录到装备（占位）
            state.equipment = state.equipment || {};
            state.equipment.goose = { durability: item.durabilityMax || 1, durabilityMax: item.durabilityMax || 1, equipped: true };
            success = true; isPondItem = true; 
            break;
        case 'barrier': 
            // durable：装备后生效
            state.equipment = state.equipment || {};
            if (state.equipment.barrier && state.equipment.barrier.equipped) { showMsg("⚠️ 自动拦网已安装，无需重复购买"); AUDIO.play('btn'); }
            else {
                state.equipment.barrier = { durability: item.durabilityMax || 999, durabilityMax: item.durabilityMax || 999, equipped: true };
                state.hasBarrier = true;
                showMsg("🚧 自动拦网已部署！");
                success = true; isBackpackItem = true;
            }
            break;
        case 'firefly': 
            // consumable：进背包（夜晚使用）
            state.inventory.firefly = (state.inventory.firefly || 0) + 1;
            success = true; isBackpackItem = true;
            break;
        case 'new_net': 
            // durable：加入装备/库存（stackable）
            state.equipment = state.equipment || {};
            state.equipment.new_net = state.equipment.new_net || { durability: item.durabilityMax || 1, durabilityMax: item.durabilityMax || 1, equipped: false, count: 0 };
            state.equipment.new_net.count = (state.equipment.new_net.count || 0) + 1;
            // 保持旧逻辑兼容：也加到 inventory.net
            state.inventory.net = (state.inventory.net || 0) + 1; state.hasNet = true; state.netSold = false;
            success = true; isBackpackItem = true;
            break;
        case 'duck':
            // 🟢 [买鸭] 购买普通鸭子
            // 🟢 [价格系统] 使用动态价格计算
            let duckCost = getDuckPrice('normal');
            if (!Number.isFinite(duckCost) || duckCost <= 0) duckCost = Number(CONF.DUCK_COST) || 5;
            if (state.money < duckCost) { showMsg("💰 资金不足，无法购买"); AUDIO.play('btn'); return; }
            
            // 🟢 [批次18] 记录购买价格
            let newDuck = new Duck(null, { type: 'normal' }); // 默认 normal 类型
            newDuck.buyPrice = duckCost;
            // 🟢 [修复套利] 记录买入时间和卖出冷却
            const runTime = state.runTime || (state.frameCount || 0) / 60; // 秒
            newDuck.boughtAt = runTime;
            newDuck.lastSellAllowedAt = runTime + 6; // 6秒卖出冷却（防秒卖套利）
            
            // 🟢 [批次23] 更新图鉴
            if (!state.dex) state.dex = { discoveredTypes: ['normal'] };
            if (!state.dex.discoveredTypes.includes('normal')) {
                state.dex.discoveredTypes.push('normal');
            }
            
            // 🟢 [买鸭自动上场] 若水面未满，自动上场；否则进鸭棚
            const maxField = (state.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10);
            const onFieldCount = state.ducks.filter(d => d && d.onField).length;
            
            // 🟢 [修复] 确保鸭子有唯一ID
            if (!newDuck.id) {
                newDuck.id = Date.now() + Math.random() * 1000;
            }
            
            if (onFieldCount < maxField) {
                newDuck.onField = true;
                showMsg("🦆 已购买并上场！");
            } else {
                newDuck.onField = false;
                showMsg("🦆 已购买，已放入鸭棚（水面已满）");
            }
            
            // 🟢 [修复] 同步更新资产池和上场列表，确保鸭子能正确保存和恢复
            if (!state.ownedDucks) state.ownedDucks = [];
            if (!state.fieldDuckIds) state.fieldDuckIds = [];
            
            // 添加到资产池
            state.ownedDucks.push({
                id: newDuck.id,
                duckType: 'normal',
                buyPrice: newDuck.buyPrice,
                growth: newDuck.growth || 0,
                ageStage: newDuck.ageStage || 'young'
            });
            
            // 如果上场，添加到上场列表
            if (newDuck.onField && !state.fieldDuckIds.includes(newDuck.id)) {
                state.fieldDuckIds.push(newDuck.id);
            }
            
            state.ducks.push(newDuck);
            success = true; 
            isPondItem = true;
            price = duckCost; // 使用实际鸭子价格
            // 🟢 [修复] 购买鸭子后立即保存，确保数据不丢失
            saveGame();
            break;
        default:
            // generic fallback for items not explicitly handled
            if (itemType === 'permanent') {
                state.permanent = state.permanent || {};
                state.permanent[item.id] = true;
                success = true; isBackpackItem = true;
            } else if (itemType === 'durable') {
                state.equipment = state.equipment || {};
                state.equipment[item.id] = state.equipment[item.id] || { durability: item.durabilityMax || 1, durabilityMax: item.durabilityMax || 1, equipped: false };
                success = true; isBackpackItem = true;
            } else {
                state.inventory[item.id] = (state.inventory[item.id] || 0) + 1;
                success = true; isBackpackItem = true;
            }
            break;
    }
    
    if (success) { 
        // 🟢 [指令9.4] 使用统一经济入口
        const { spend } = require('./economy.js');
        if (!spend(price, `buy_item_${item.id || item.name}`)) {
            return false;
        }
        AUDIO.play('coin'); 
        vibrate('medium');
        
        // 🟢 显示购买成功提示
        spawnFloatText(`-¥${price.toFixed(2)}`, screenWidth/2, screenHeight/2 - 80, 24, '#F44336');
        
        if (isPondItem) {
            // 🟢 放入鱼塘的物品：自动关闭弹窗
            showMsg(`✅ 购买成功！`);
            state.scene = 'playing'; 
            state.selectedShopItem = null;
        } else if (isBackpackItem) {
            // 🟢 放入补给：不关闭弹窗，显示飞入补给入口动画和提示
            let itemName = item.name || item.id;
            showMsg(`✅ 获得：${itemName}`);
            
            // 🎯 主界面 v5：飞入右侧【supply】入口（补给：商店+背包）
            const { getRightIconLayout } = require('./ui_layout.js');
            const right = getRightIconLayout();
            const targetX = right.supply.x + right.supply.w / 2;
            const targetY = right.supply.y + right.supply.h / 2;

            state.flyItems.push(new FlyItem(
                'item', screenWidth/2, screenHeight/2, 
                targetX, targetY,
                1, item.icon || IMG.icon_bag, null, () => {}
            ));
        }
        
        updateEcosystem(0); 
        saveGame(); 
    }
}

// 🟢 [移除] checkGluttonClick 函数已移除

// 🟢 [性能优化] 将 require 调用移到模块级别，避免重复加载
const { getCoinUIAnchor } = require('./ui_layout.js');
const { spawnCoin } = require('./particles.js');
const { earn } = require('./economy.js');

// 🟢 [性能优化] 空间网格分区系统 - 用于快速查找附近的浮萍
const GRID_SIZE = 120; // 网格大小：120x120像素
let plantGrid = null; // 网格数据结构：Map<"x,y", Plant[]>
let plantGridVersion = -1;
let plantGridLastRebuildFrame = 0;

/**
 * 初始化或重建空间网格
 */
function rebuildPlantGrid() {
    plantGrid = new Map();
    const plants = state.plants || [];
    
    for (let i = 0; i < plants.length; i++) {
        const p = plants[i];
        if (!p || p.isDead) continue;
        
        const gridX = Math.floor(p.x / GRID_SIZE);
        const gridY = Math.floor(p.y / GRID_SIZE);
        const key = `${gridX},${gridY}`;
        
        if (!plantGrid.has(key)) {
            plantGrid.set(key, []);
        }
        plantGrid.get(key).push(p);
    }

    plantGridVersion = state._plantsVersion || 0;
    plantGridLastRebuildFrame = state.frameCount || 0;
}

/**
 * 获取点击位置附近的浮萍（只检查相关网格）
 */
function getNearbyPlants(x, y, radius) {
    const minGridX = Math.floor((x - radius) / GRID_SIZE);
    const maxGridX = Math.floor((x + radius) / GRID_SIZE);
    const minGridY = Math.floor((y - radius) / GRID_SIZE);
    const maxGridY = Math.floor((y + radius) / GRID_SIZE);
    
    const nearby = [];
    for (let gx = minGridX; gx <= maxGridX; gx++) {
        for (let gy = minGridY; gy <= maxGridY; gy++) {
            const key = `${gx},${gy}`;
            const gridPlants = plantGrid.get(key);
            if (gridPlants) {
                for (let i = 0; i < gridPlants.length; i++) {
                    const p = gridPlants[i];
                    if (p && !p.isDead && !p.isLotus) {
                        nearby.push(p);
                    }
                }
            }
        }
    }
    return nearby;
}

/**
 * 更新单个浮萍在网格中的位置（当浮萍移动时调用）
 */
function updatePlantInGrid(plant, oldX, oldY) {
    if (!plantGrid) return;
    
    // 移除旧位置
    const oldGridX = Math.floor(oldX / GRID_SIZE);
    const oldGridY = Math.floor(oldY / GRID_SIZE);
    const oldKey = `${oldGridX},${oldGridY}`;
    const oldGrid = plantGrid.get(oldKey);
    if (oldGrid) {
        const idx = oldGrid.indexOf(plant);
        if (idx >= 0) oldGrid.splice(idx, 1);
    }
    
    // 添加到新位置
    const newGridX = Math.floor(plant.x / GRID_SIZE);
    const newGridY = Math.floor(plant.y / GRID_SIZE);
    const newKey = `${newGridX},${newGridY}`;
    if (!plantGrid.has(newKey)) {
        plantGrid.set(newKey, []);
    }
    plantGrid.get(newKey).push(plant);
}

function checkCut(x, y) { 
    if (state.frameCount % CONF.CUT_COOLDOWN !== 0) return;
    
    if (!state.hasNet && (!state.inventory.net || state.inventory.net <= 0)) { 
        if (state.frameCount % 60 === 0) {
            if (state.netSold) showMsg("⚠️ 当前没有抄网，请前往商店购买");
            else showMsg("⚠️ 抄网掉水里了，请前往商店购买备用");
        }
        return; 
    } 
    
    // 🟢 [性能优化] 检查粪便（使用提前退出）
    let clickedPoop = false; 
    for (let i = state.drifters.length - 1; i >= 0; i--) { 
        let d = state.drifters[i]; 
        if (d.type === 'poop' && !d.isDead) { 
            if (Math.hypot(d.x - x, d.y - y) < 60) { 
                d.isDead = true; 
                spawnParticle(d.x, d.y, '#795548'); 
                AUDIO.play('cut'); 
                vibrate('light'); 
                clickedPoop = true; 
                break; 
            } 
        } 
    } 
    if (clickedPoop) return; 
    
    // 🟢 [性能优化] 使用空间网格分区，只检查附近的浮萍
    let hasCut = false; 
    const hitBox = 30 + CONF.CUT_RADIUS_OFFSET;
    const maxCheckDist = hitBox + 50;
    
    // 🟢 [性能优化] 网格只在“可见浮萍变化”或超时后重建，避免高频重建造成卡顿
    const now = state.frameCount || 0;
    const ver = state._plantsVersion || 0;
    if (!plantGrid || plantGridVersion !== ver || (now - plantGridLastRebuildFrame) > 180) {
        rebuildPlantGrid();
    }
    
    // 使用空间网格获取附近的浮萍
    const nearbyPlants = getNearbyPlants(x, y, maxCheckDist);
    
    // 🟢 [性能优化] 只检查附近的浮萍，大大减少遍历数量
    for (let i = 0; i < nearbyPlants.length; i++) {
        const p = nearbyPlants[i];
        if (!p || p.isDead || p.isLotus) continue;
        
        // 🟢 [性能优化] 快速距离检查：先检查粗略距离，避免计算精确距离
        const dx = Math.abs(p.x - x);
        const dy = Math.abs(p.y - y);
        if (dx > maxCheckDist || dy > maxCheckDist) continue; // 快速排除
        
        const dist = Math.hypot(dx, dy);
        if (dist < hitBox) {
            p.isDead = true;
            const income = CONF.HARVEST_INCOME;
            
            // 🟢 [任务⑭] 使用新的金币粒子系统
            const anchor = getCoinUIAnchor();
            spawnCoin(p.x, p.y, anchor.x, anchor.y, income);
            
            // 🟢 [指令9.4] 使用统一经济入口（收割收入是关卡收益）
            earn(income, 'harvest_duckweed', { x: p.x, y: p.y }, true);
            
            state.combo++;
            state.comboTimer = 40;
            state.particles.push(new Particle(p.x, p.y, p.color));
            hasCut = true;
            
            // 🟢 [批次4-4] 副目标：收割计数
            if (state.level === 1 && state.subGoalType === 'harvest') {
                state.harvestCount = (state.harvestCount || 0) + 1;
                state.subGoalProgress = state.harvestCount;
            }
            
            // 🟢 [性能优化] 找到后立即退出，避免继续遍历
            if (Math.random() < income / 10000) {
                state.inventory.net = Math.max(0, (state.inventory.net || 1) - 1);
                if (state.inventory.net === 0) {
                    state.hasNet = false;
                    state.netSold = false;
                    showMsg("💦 扑通！抄网掉进水里了！", 'error');
                    vibrate('heavy');
                }
                saveGame();
            }
            break; // 🟢 [性能优化] 找到后立即退出
        }
    }
    
    if (hasCut) { 
        AUDIO.play('cut'); 
        vibrate('light'); 
    } else { 
        if (state.overflowPlants > 0) { 
            state.overflowPlants--; 
            const income = CONF.HARVEST_INCOME;
            
            // 🟢 [任务⑭] 使用新的金币粒子系统
            const anchor = getCoinUIAnchor();
            spawnCoin(x, y, anchor.x, anchor.y, income);
            
            // 🟢 [指令9.4] 使用统一经济入口（收割收入是关卡收益）
            earn(income, 'harvest_overflow', { x, y }, true);
            
            spawnParticle(x, y, '#4CAF50'); 
            AUDIO.play('cut'); 
            vibrate('light'); 
            
            // 🟢 [批次4-4] 副目标：收割计数（溢出浮萍也算）
            if (state.level === 1 && state.subGoalType === 'harvest') {
                state.harvestCount = (state.harvestCount || 0) + 1;
                state.subGoalProgress = state.harvestCount;
            }
        } 
    } 
}

// 🟢 [指令9.2] 一键出售所有产品（保留用于兼容，但主要使用订单系统）
function sellAllProducts() {
    const { earn } = require('./economy.js');
    let wh = state.warehouse;
    let multiplier = state.market ? state.market.multiplier : 1.0;
    // 🟢 [批次19] 市场繁荣事件加成
    if (state.eventMarketBoomMultiplier) {
        multiplier *= state.eventMarketBoomMultiplier;
    }
    
    // 🟢 [指令9.2] 使用新仓库结构计算
    let eggNormalCount = wh.egg_normal || 0;
    let eggGoldenCount = wh.egg_golden || 0;
    let total = (eggNormalCount * CONF.PRICE_EGG + eggGoldenCount * CONF.PRICE_SWAN_EGG) * multiplier;
    
    if (total > 0) { 
        const { getCoinUIAnchor } = require('./ui_layout.js');
        const anchor = getCoinUIAnchor();
        // 🟢 [任务⑭] 使用新的金币粒子系统 + 订单交付爆点
        const { spawnCoin, spawnSpark } = require('./particles.js');
        const { getRightIconLayout } = require('./ui_layout.js');
        const right = getRightIconLayout();
        const warehouseX = right.warehouse.x + right.warehouse.w / 2;
        const warehouseY = right.warehouse.y + right.warehouse.h / 2;
        
        // 从仓库图标飞出一串金币到金币HUD
        const coinCount = Math.min(5, Math.floor(total / 10) + 1);
        for (let i = 0; i < coinCount; i++) {
            setTimeout(() => {
                spawnCoin(warehouseX, warehouseY, anchor.x, anchor.y, Math.floor(total / coinCount));
            }, i * 50);
        }
        
        // 屏幕中部弹出一个大数字
        setTimeout(() => {
            spawnFloatText(`+¥${total.toFixed(2)}`, screenWidth/2, screenHeight/2, 48, '#FFD700');
            spawnSpark(screenWidth/2, screenHeight/2, '#FFD700', 15); // 爆点特效
        }, 300);
        
        // 🟢 [指令9.4] 使用统一经济入口
        setTimeout(() => {
            try {
                // 🟢 [修复] 在卖蛋之前，确保 startMoney 已设置
                if (!state.levelStats || state.levelStats.startMoney === undefined || state.levelStats.startMoney === null || state.levelStats.startMoney === 0) {
                    console.warn(`[sellAllProducts] 检测到 startMoney 未设置，尝试修复...`);
                    const levelConfig = state.levelConfig;
                    if (levelConfig) {
                        const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
                        const baseMoneyStart = levelConfig.moneyStart || CONF.INIT_MONEY;
                        const expectedStartMoney = baseMoneyStart + upgradeBonus;
                        if (!state.levelStats) {
                            state.levelStats = {
                                overflowFines: 0,
                                sellDuckCount: 0,
                                usedDuckTypes: [],
                                startTime: state.frameCount || 0,
                                startMoney: 0
                            };
                        }
                        // 如果当前金额大于预期起始金额，说明已经挣了钱，startMoney 应该是预期起始金额
                        // 否则，startMoney 应该是当前金额（因为还没挣到钱）
                        if (state.money > expectedStartMoney) {
                            state.levelStats.startMoney = expectedStartMoney;
                            console.log(`[sellAllProducts] 已修复 startMoney = ${expectedStartMoney.toFixed(2)}, 当前金额: ${state.money.toFixed(2)}`);
                        } else {
                            state.levelStats.startMoney = state.money;
                            console.log(`[sellAllProducts] 已修复 startMoney = ${state.money.toFixed(2)} (当前金额)`);
                        }
                    }
                }
                
                earn(total, 'sell_all_products', { x: warehouseX, y: warehouseY }, true);
                AUDIO.play('coin');
                saveGame();
                checkLevelUp();
            } catch (error) {
                console.error('[sellAllProducts] 错误:', error);
                // 🟢 [修复] 捕获错误，防止退回大厅
                showMsg("⚠️ 出售时发生错误，但已保存进度");
            }
        }, 800);
        
        // 🟢 [指令9.2] 清空仓库（使用新结构）
        state.warehouse = { egg_normal: 0, egg_golden: 0 }; 
        
        // 显示行情加成提示
        if (multiplier !== 1.0) {
            let bonus = multiplier > 1 ? `🔥×${multiplier}` : `📉×${multiplier}`;
            showMsg(`售出 ¥${total.toFixed(2)} ${bonus}`);
        }
        
        vibrate('heavy'); 
        const modalManager = require('./ui/modal_manager.js');
        modalManager.pop();
    } else { 
        showMsg("仓库是空的"); 
    } 
}

function sellItem(type, price) { 
    if (state.inventory[type] > 0) { 
        state.inventory[type]--; 
        if (type === 'net' && state.inventory[type] === 0) { state.hasNet = false; state.netSold = true; }
        // 🟢 [任务⑭] 使用新的金币粒子系统
        const { getCoinUIAnchor } = require('./ui_layout.js');
        const { spawnCoin } = require('./particles.js');
        const anchor = getCoinUIAnchor();
        spawnCoin(screenWidth-80, 200, anchor.x, anchor.y, price);
        // 🟢 [净利润统计] 延迟增加金币（卖道具是关卡收入）
        setTimeout(() => {
            const { earn } = require('./economy.js');
            earn(price, 'sell_item', null, true);
            AUDIO.play('coin');
            saveGame();
        }, 600);
    } 
}

// 🐕 [新增] 玩家抚摸狗狗，恢复体力
function interactWithDog() {
    if (!state.dog || !state.hasDog) return false;
    
    AUDIO.play('btn');
    state.dog.recover(20);
    vibrate('light');
    return true;
}

// 🐕 [重写] 解雇狗狗 - 带演出和强制清算
function dismissDog() { 
    if (!state.hasDog || !state.dog) return; 
    
    wx.showModal({ 
        title: '⚠️ 警告', 
        content: '大黄是忠诚的伙伴。强行解雇将触发【严重的随机惩罚】并产生不可逆的后果。\n\n确定要这么做吗？', 
        confirmText: '我意已决', 
        confirmColor: '#F44336', 
        cancelText: '留下它', 
        success: (res) => { 
            if (res.confirm) { 
                executeDogDismissal();
            }
        } 
    }); 
}

// 🐕 [新增] 执行解雇清算
function executeDogDismissal() {
    // 记录狗狗位置（用于放置狗盆）
    let dogX = state.dog ? state.dog.x : screenWidth - 30;
    let dogY = state.dog ? state.dog.y : screenHeight - 200;
    
    // 强制清算：清空仓库和背包，折算成金币
    let wh = state.warehouse;
    let inv = state.inventory;
    
    // 🟢 [指令9.2] 计算仓库价值（使用新结构）
    let warehouseValue = 0;
    warehouseValue += (wh.egg_normal || 0) * CONF.PRICE_EGG;
    warehouseValue += (wh.egg_golden || 0) * CONF.PRICE_SWAN_EGG;
    
    // 计算背包价值（非关键道具）
    let inventoryValue = 0;
    inventoryValue += (inv.potion || 0) * 10;
    inventoryValue += (inv.nuke || 0) * 100;
    inventoryValue += (inv.firefly || 0) * CONF.FIREFLY_COST;
    inventoryValue += (inv.seed || 0) * 5;
    
    // 🟢 [指令9.4] 使用统一经济入口
    const { earn } = require('./economy.js');
    earn(warehouseValue + inventoryValue, 'hard_reset_assets', null, false);
    
    // 清空仓库和背包
    state.warehouse = { egg_normal: 0, egg_golden: 0 };
    state.inventory.potion = 0;
    state.inventory.nuke = 0;
    state.inventory.firefly = 0;
    state.inventory.seed = 0;
    
    // 🔥 罚款执行：扣除90%资产！
    let penaltyAmount = state.money * 0.9;
    state.money = Math.floor(state.money * 0.1);
    
    // 移除狗狗
    state.hasDog = false;
    state.dog = null;
    state.showDogMenu = false;
    
    // 放置狗盆（永久印记）
    state.dogBowl = { exists: true, x: dogX, y: dogY };
    
    vibrate('heavy');
    
    // 启动离别演出
    startDogLeaveCutscene();
    
    saveGame();
}

// 🐕 [新增] 启动狗狗离别演出
function startDogLeaveCutscene() {
    state.cutscene = {
        active: true,
        stage: 1,
        timer: 0
    };
    state.scene = 'cutscene';
    
    // 尝试播放悲伤音效
    try {
        AUDIO.play('sigh_dog');
    } catch(e) {
        // 音效文件可能不存在
    }
}

// 🐕 [新增] 更新演出状态
function updateCutscene() {
    if (!state.cutscene.active) return;
    
    state.cutscene.timer++;
    
    // 每个阶段1.5秒 (90帧)
    const STAGE_DURATION = 90;
    
    if (state.cutscene.timer >= STAGE_DURATION) {
        state.cutscene.timer = 0;
        state.cutscene.stage++;
        
        // 第2阶段播放叹息音效
        if (state.cutscene.stage === 2) {
            try { AUDIO.play('sigh_dog'); } catch(e) {}
        }
        
        // 演出结束
        if (state.cutscene.stage > 3) {
            state.cutscene.active = false;
            state.scene = 'playing';
            showMsg("💔 大黄离开了...");
        }
    }
}

function triggerMonsterDrop(x, y) {
    if (state.level !== 5) return;
    
    let rand = Math.random();
    if (rand < 0.1) {
        state.inventory.fodder_sos = (state.inventory.fodder_sos || 0) + 1;
        spawnFloatText("🎁 救急饲料!", x, y, 24, '#4CAF50');
        showMsg("✨ 获得珍稀道具：救急饲料");
        AUDIO.play('coin');
    }
    else if (rand < 0.5) {
        spawnPlants(15);
        spawnFloatText("🌿 +15", x, y, 20, '#8BC34A');
    }
    else {
        // 🟢 [指令9.4] 使用统一经济入口
        const { earn } = require('./economy.js');
        let coin = 5 + Math.random() * 5;
        earn(coin, 'monster_drop', { x, y }, true);
        spawnFloatText(`💰 +${coin.toFixed(1)}`, x, y, 20, '#FFD700');
    }
    saveGame();
}

function useItem(type) {
    if (!state.inventory[type] || state.inventory[type] <= 0) {
        showMsg("⚠️ 道具数量不足，无法使用");
        return;
    }

    let success = false;
    let itemName = { seed: '种子', potion: '药剂', firefly: '萤火虫', nuke: '除草剂' }[type] || '道具';
    
    if (type === 'potion') {
        state.plants.forEach(p => p.size = p.targetSize);
        showMsg("🧪 生长药剂已生效！全屏催熟！");
        success = true;
    } else if (type === 'nuke') {
        let beforeCount = state.plants.length + state.overflowPlants;
        
        // 目标：将浮萍控制到50个左右的合理水平
        const TARGET_PLANTS = 50;
        
        // 清理overflow（全部清除）
        state.overflowPlants = 0;
        
        // 如果实体浮萍超过目标，随机删除到目标数量
        if (state.plants.length > TARGET_PLANTS) {
            // 打乱顺序后截取
            state.plants.sort(() => Math.random() - 0.5);
            state.plants = state.plants.slice(0, TARGET_PLANTS);
        }
        
        let afterCount = state.plants.length + state.overflowPlants;
        let cleared = beforeCount - afterCount;
        
        // 强烈的视觉反馈
        spawnFloatText(`-${cleared}`, screenWidth/2, screenHeight/2, 48, '#4CAF50');
        showMsg(`☢️ 除草剂生效！清除 ${cleared} 浮萍！`);
        vibrate('heavy');
        success = true;
    } else if (type === 'seed') {
        let normalCount = 0; state.plants.forEach(p => { if (!p.isLotus) normalCount++; });
        if (normalCount > 20 && (normalCount + state.overflowPlants > 50)) {
            showMsg("⚠️ 浮萍数量充足，无需补种");
            return;
        }
        spawnPlants(30);
        showMsg("🌱 种子已播撒！+30浮萍");
        success = true;
    } else if (type === 'firefly') {
        if (!state.isNight) {
            showMsg("⚠️ 当前为白天，无法使用萤火虫");
            return;
        }
        if (state.hasFirefly) {
            showMsg("⚠️ 萤火虫已在工作中，无需重复使用");
            return;
        }
        state.hasFirefly = true;
        showMsg("✨ 萤火虫已释放！驱散黑暗！");
        success = true;
    } else if (type === 'fertilizer') {
        applyGrowthBoost();
        success = true;
    } else if (type === 'bio_cleaner') {
        success = applyBioCleaner();
    } else if (type === 'market_card') {
        applyMarketBoost();
        success = true;
    } else if (type === 'ice_pack') {
        applyIcePack();
        success = true;
    } else if (type === 'antibiotic') {
        success = applyAntibiotic();
    } else if (type === 'rejuvenate') {
        success = applyRejuvenate();
    }

    if (success) {
        state.inventory[type]--;
        AUDIO.play('coin'); 
        vibrate('medium');
        // 🟢 [批次D] 不再依赖 showBag；补给面板内使用道具不强制关闭
        
        saveGame();
    }
}

// 🟢 [批次D] 装备切换（durable）
function toggleEquip(itemId) {
    state.equipment = state.equipment || {};
    const eq = state.equipment[itemId];
    if (!eq) {
        showMsg("⚠️ 未拥有该装备");
        return false;
    }
    eq.equipped = !eq.equipped;

    // 应用关键装备效果（最小可用）
    if (itemId === 'barrier') {
        state.hasBarrier = !!eq.equipped;
    }
    if (itemId === 'new_net') {
        // 装备抄网：仅影响 hasNet 标记（耐久/扣减后续再做）
        state.hasNet = true;
    }
    if (itemId === 'fishing_rod') {
        state.fishing = state.fishing || {};
        state.fishing.rodDurability = eq.durability || eq.durabilityMax || 10;
    }

    saveGame();
    return true;
}

function checkEmergency() {
    if (state.plants.length === 0 && state.overflowPlants <= 0 && state.inventory.fodder_sos > 0 && state.emergencyTimer <= 0) {
        state.inventory.fodder_sos--;
        state.emergencyTimer = 300; 
        showMsg("🚑 生态崩溃！自动消耗【救急饲料】续命5秒！");
        AUDIO.play('coin');
        vibrate('heavy');
        saveGame();
    }
}

function sellRoastDucks() { sellAllProducts(); } 

// 🟢 [指令9.2] 仓库数据迁移（兼容旧存档）
function migrateWarehouse() {
    let wh = state.warehouse;
    if (!wh) {
        state.warehouse = { egg_normal: 0, egg_golden: 0 };
        return;
    }
    
    // 🟢 [指令9.2] 迁移到新结构：egg_normal/egg_golden
    if (wh.egg !== undefined && wh.egg_normal === undefined) {
        wh.egg_normal = wh.egg || 0;
        delete wh.egg;
    }
    if (wh.swan_egg !== undefined && wh.egg_golden === undefined) {
        // 天鹅蛋迁移到黄金蛋
        wh.egg_golden = (wh.egg_golden || 0) + (wh.swan_egg || 0);
        delete wh.swan_egg;
    }
    
    // 移除旧的易腐商品结构
    if (wh.roast) delete wh.roast;
    if (wh.stewed) delete wh.stewed;
    
    // 确保新结构存在
    if (wh.egg_normal === undefined) wh.egg_normal = 0;
    if (wh.egg_golden === undefined) wh.egg_golden = 0;
}

// 🟢 [新增] 腐烂 & 流转系统
function updateDecaySystem() {
    if (state.scene !== 'playing' || state.isPausedForAd) return;
    if (state.decayPausedTimer > 0) {
        state.decayPausedTimer--;
        if (state.decayPausedTimer === 0) {
            showMsg('❄️ 干冰包效果结束');
        }
        return;
    }
    
    state.decayTimer--;
    
    if (state.decayTimer <= 0) {
        state.decayTimer = DECAY_INTERVAL;
        
        let wh = state.warehouse;
        let decayed = 0;
        
        // Step 1: 腐烂 - 只扣除 stock 中的商品
        ['roast', 'stewed'].forEach(type => {
            if (wh[type] && wh[type].stock > 0) {
                let loss = Math.ceil(wh[type].stock * DECAY_RATE);
                wh[type].stock -= loss;
                decayed += loss;
            }
        });
        
        // 腐烂反馈
        if (decayed > 0) {
            let iconSize = 42; 
            let rightX = screenWidth - 20 - iconSize;
            let topY = topOffset + 10 + 46 + 5;
            spawnFloatText(`-🍗${decayed}`, rightX + iconSize/2, topY + iconSize/2, 18, '#F44336');
            state.warehouseShake = 20;  // 触发仓库按钮抖动
            showMsg(`⚠️ ${decayed}份生鲜腐烂了！`);
        }
        
        // Step 2: 流转 - 将 fresh 转移到 stock
        ['roast', 'stewed'].forEach(type => {
            if (wh[type] && wh[type].fresh > 0) {
                wh[type].stock += wh[type].fresh;
                wh[type].fresh = 0;
            }
        });
    }
}

// 🟢 [新增] 动态行情系统
function updateMarketSystem() {
    if (state.scene !== 'playing' || state.isPausedForAd) return;
    
    let market = state.market;
    if (market.lockTimer > 0) {
        market.lockTimer--;
        if (market.lockTimer <= 0) {
            market.locked = false;
            showMsg('📈 牛市体验卡已结束，行情恢复');
            market.nextUpdate = MARKET_INTERVAL;
        } else {
            return;
        }
    }
    market.nextUpdate--;
    market.tickerOffset += 0.5;  // 滚动播报
    
    // 生成预告（刷新前10秒）
    if (market.nextUpdate === MARKET_HINT_TIME) {
        let rand = Math.random();
        if (rand < 0.3) {
            market.nextTrendHint = '📉 下跌预警';
        } else if (rand < 0.8) {
            market.nextTrendHint = '📊 行情平稳';
        } else {
            market.nextTrendHint = '🔥 大涨预告';
        }
    }
    
    // 刷新行情
    if (market.nextUpdate <= 0) {
        market.nextUpdate = MARKET_INTERVAL;
        
        // 🟢 [市场波动影响行情] 根据 marketVolatility 调整行情随机范围
        // 波动范围：0.1 - 3.0，更随机，更多梯度
        let marketVolatility = 0;
        if (state.levelConfig && state.levelConfig.economy) {
            marketVolatility = Number(state.levelConfig.economy.marketVolatility) || 0;
        }
        
        // 🟢 根据波动率调整随机范围
        // 波动率越高，更容易出现极端值（接近 0.1 或 3.0）
        // 波动率越低，更倾向于中间值（接近 1.0）
        const minMultiplier = 0.1;  // 最低倍数
        const maxMultiplier = 3.0;  // 最高倍数
        const centerMultiplier = 1.0; // 中心值
        
        // 使用 Beta 分布来生成更自然的随机值
        // 波动率影响分布的集中度：高波动率 → 更分散，低波动率 → 更集中
        const concentration = 1.0 + (1.0 - marketVolatility) * 2.0; // 1.0 - 3.0，波动率越高，concentration越低，越分散
        
        // 生成随机值（0-1）
        let rand = Math.random();
        
        // 根据波动率调整随机分布
        // 高波动率：更容易出现极端值
        // 低波动率：更倾向于中间值
        let normalizedValue;
        if (marketVolatility > 0.5) {
            // 高波动率：使用更极端的分布
            if (rand < 0.3) {
                // 30% 概率生成低值（0.1-0.8）
                normalizedValue = Math.random() * 0.7 + 0.0;
            } else if (rand < 0.7) {
                // 40% 概率生成中间值（0.8-1.5）
                normalizedValue = Math.random() * 0.7 + 0.7;
            } else {
                // 30% 概率生成高值（1.5-3.0）
                normalizedValue = Math.random() * 1.5 + 1.5;
            }
        } else {
            // 低波动率：更倾向于中间值
            if (rand < 0.2) {
                // 20% 概率生成低值（0.1-0.8）
                normalizedValue = Math.random() * 0.7 + 0.0;
            } else if (rand < 0.8) {
                // 60% 概率生成中间值（0.8-1.5）
                normalizedValue = Math.random() * 0.7 + 0.7;
            } else {
                // 20% 概率生成高值（1.5-3.0）
                normalizedValue = Math.random() * 1.5 + 1.5;
            }
        }
        
        // 添加一些随机性，让值更分散（比如 0.3, 1.7 等）
        const randomJitter = (Math.random() - 0.5) * 0.2; // ±0.1 的随机抖动
        let multiplier = Math.max(minMultiplier, Math.min(maxMultiplier, normalizedValue + randomJitter));
        
        // 保留一位小数，让值更清晰（比如 0.3, 1.7, 2.3 等）
        multiplier = Math.round(multiplier * 10) / 10;
        
        // 🟢 确定趋势类型（用于显示）
        // 新的阈值：< 0.8 = 下跌，0.8-1.5 = 平稳，> 1.5 = 上涨
        let oldTrend = market.trend;
        if (multiplier < 0.8) {
            market.trend = 'slump';
        } else if (multiplier > 1.5) {
            market.trend = 'boom';
        } else {
            market.trend = 'normal';
        }
        
        // 行情变化提示（趋势改变或倍数变化超过0.3时显示）
        const oldMultiplier = market.multiplier || 1.0;
        market.multiplier = multiplier;
        
        if (market.trend !== oldTrend || Math.abs(multiplier - oldMultiplier) > 0.3) {
            let trendIcon = market.trend === 'slump' ? '📉' : (market.trend === 'boom' ? '🔥' : '📊');
            let trendText = market.trend === 'slump' ? '下跌' : (market.trend === 'boom' ? '大涨' : '平稳');
            // 🎨 [深度UI优化] 使用情报系统替代 showMsg
            pushTicker(`📈 市场波动：${trendText}！生鲜价格 ×${multiplier.toFixed(1)}`, 'money');
            showMsg(`${trendIcon} 行情${trendText}！生鲜价格 ×${multiplier.toFixed(1)}`);
        }
        
        market.nextTrendHint = '';
    }
}

function ensureBuffs() {
    if (!state.buffs) {
        state.buffs = {
            growthBoostTimer: 0,
            growthMultiplier: 1.0,
            growthAcc: 0,
            harvestBotTimer: 0
        };
    }
    return state.buffs;
}

function applyGrowthBoost() {
    const buffs = ensureBuffs();
    buffs.growthBoostTimer = FERTILIZER_DURATION;
    buffs.growthMultiplier = 5.0;
    buffs.growthAcc = 0;
    showMsg('🧪 高效化肥生效！30秒浮萍爆发');
}

function applyBioCleaner() {
    const normalPlants = (state.plants || []).filter(p => p && !p.isDead && !p.isLotus);
    const hasOverflow = (state.overflowPlants || 0) > 0;
    if (normalPlants.length === 0 && !hasOverflow) {
        showMsg('♻️ 当前没有浮萍需要清理');
        return false;
    }
    const targetRemovals = normalPlants.length > 0 ? Math.max(1, Math.ceil(normalPlants.length * 0.5)) : 0;
    let cleaned = 0;
    const plants = state.plants || [];
    if (targetRemovals > 0) {
        for (let i = plants.length - 1; i >= 0 && cleaned < targetRemovals; i--) {
            const plant = plants[i];
            if (plant && !plant.isDead && !plant.isLotus) {
                plants.splice(i, 1);
                cleaned++;
                spawnParticle(plant.x, plant.y, '#8BC34A');
            }
        }
    }
    const overflowRemoved = Math.floor((state.overflowPlants || 0) * 0.5);
    state.overflowPlants = Math.max(0, (state.overflowPlants || 0) - overflowRemoved);
    cleaned += overflowRemoved;
    if (cleaned > 0) {
        const reward = cleaned * BIO_CLEANER_REFUND;
        earn(reward, 'bio_cleaner', { x: screenWidth / 2, y: screenHeight / 2 }, true);
        spawnFloatText(`+¥${reward.toFixed(2)}`, screenWidth / 2, screenHeight / 2 - 60, 26, '#76FF03');
        showMsg('♻️ 生物降解剂已启动，回收了一些浮萍');
        return true;
    }
    showMsg('♻️ 当前浮萍不足，清理未生效');
    return false;
}

function applyMarketBoost() {
    const market = state.market || {};
    market.trend = 'boom';
    // 🟢 牛市体验卡：生成一个较高的随机倍数（1.5-3.0）
    market.multiplier = Math.round((Math.random() * 1.5 + 1.5) * 10) / 10; // 1.5-3.0，保留一位小数
    market.lockTimer = MARKET_CARD_DURATION;
    market.locked = true;
    market.nextUpdate = MARKET_CARD_DURATION;
    market.nextTrendHint = '';
    state.market = market;
    showMsg(`📈 牛市体验卡生效！行情锁定 ×${market.multiplier.toFixed(1)}`);
}

function applyIcePack() {
    state.decayPausedTimer = ICE_PACK_DURATION;
    showMsg('❄️ 干冰包已激活，腐烂暂停60秒');
}

function applyAntibiotic() {
    let cured = 0;
    const ducks = state.ducks || [];
    ducks.forEach(duck => {
        if (!duck) return;
        if (duck.isSick) {
            duck.isSick = false;
            cured++;
        }
        duck.energy = Math.min(100, (duck.energy || 0) + ANTIBIOTIC_ENERGY);
    });
    showMsg(`💊 抗生素已施放！${duckCountMessage(cured)}能量+40`);
    return true;
}

function duckCountMessage(count) {
    return count > 0 ? `治愈${count}只鸭，` : '全员，';
}

function applyRejuvenate() {
    const target = (state.ducks || []).find(d => d && d.ageStage === 'old');
    if (!target) {
        showMsg('💉 当前没有需要回春的老鸭');
        return false;
    }
    target.growth = REJUVENATE_GROWTH;
    target.ageStage = 'prime';
    target.energy = 100;
    const basePrice = Number(state.duckPrice ?? CONF.DUCK_COST) || Number(CONF.DUCK_COST) || 5;
    target.buyPrice = Math.max(target.buyPrice || basePrice, basePrice);
    showMsg(`💉 回春针生效！${target.duckName || '鸭子'}恢复黄金期`);
    return true;
}

// 🟢 [新增] 获取易腐商品总数的辅助函数
function getPerishableCount(item) {
    if (typeof item === 'number') return item;
    if (item && typeof item === 'object') return (item.fresh || 0) + (item.stock || 0);
    return 0;
}

function updateEcosystem(visualDensity) { 
    // 🛑 [贫瘠惩罚系统] 实时计算生态状态并触发警告
    if (state.plants && state.levelDuckweedCap) {
        const totalPlants = state.plants.length + (state.overflowPlants || 0);
        const ecoDensity = totalPlants / (state.levelDuckweedCap || 200);
        
        // 更新生态状态
        let ecoStatus = 'normal';
        if (ecoDensity < 0.15) {
            ecoStatus = 'scarcity'; // 贫瘠
        } else if (ecoDensity > 0.85) {
            ecoStatus = 'polluted'; // 富营养化
        }
        
        state.ecoStatus = ecoStatus;
        state.ecoDensity = Math.max(0, Math.min(1, ecoDensity));
        
        // 🛑 贫瘠警告：每10秒（600帧）触发一次警告
        if (ecoStatus === 'scarcity') {
            if (!state._scarcityWarningTimer) state._scarcityWarningTimer = 0;
            state._scarcityWarningTimer++;
            if (state._scarcityWarningTimer >= 600) {
                state._scarcityWarningTimer = 0;
                pushTicker("⚠️ 极度贫瘠！鸭群开始焦虑，消耗加倍！", 'critical');
            }
        } else {
            state._scarcityWarningTimer = 0;
        }
    }
    
    const buffs = state.buffs || {};
    if (buffs.growthBoostTimer > 0) {
        buffs.growthBoostTimer--;
        const extraRate = Math.max(0, (buffs.growthMultiplier || 1) - 1);
        buffs.growthAcc = (buffs.growthAcc || 0) + (extraRate / 60);
        const availableSpace = Math.max(0, CONF.MAX_VISIBLE_COUNT - state.plants.length);
        const spawnExtra = Math.min(availableSpace, Math.floor(buffs.growthAcc));
        if (spawnExtra > 0) {
            spawnPlants(spawnExtra);
            buffs.growthAcc -= spawnExtra;
        }
        if (buffs.growthBoostTimer <= 0) {
            buffs.growthMultiplier = 1.0;
            buffs.growthAcc = 0;
        }
    }

    const harvestBot = state.equipment?.harvest_bot;
    if (harvestBot && harvestBot.equipped && harvestBot.durability > 0) {
        buffs.harvestBotTimer = (buffs.harvestBotTimer || HARVEST_BOT_INTERVAL) - 1;
        if (buffs.harvestBotTimer <= 0) {
            buffs.harvestBotTimer = HARVEST_BOT_INTERVAL;
            const plantIdx = state.plants.findIndex(p => p && !p.isDead && !p.isLotus);
            if (plantIdx >= 0) {
                const plant = state.plants.splice(plantIdx, 1)[0];
                if (plant) {
                    plant.isDead = true;
                    state._plantsVersion = (state._plantsVersion || 0) + 1;
                    spawnParticle(plant.x, plant.y, '#8BC34A');
                    spawnFloatText(`+¥${CONF.HARVEST_INCOME.toFixed(2)}`, plant.x, plant.y, 22, '#FFEB3B');
                    earn(CONF.HARVEST_INCOME, 'harvest_bot', { x: plant.x, y: plant.y }, true);
                }
            } else if (state.overflowPlants > 0) {
                state.overflowPlants = Math.max(0, state.overflowPlants - 1);
            }
            harvestBot.durability = Math.max(0, harvestBot.durability - 1);
            if (harvestBot.durability === 0) {
                harvestBot.equipped = false;
                showMsg('🤖 收割机器人电量耗尽！');
            }
        }
    }

    const scarecrow = state.equipment?.scarecrow;
    if (scarecrow && scarecrow.equipped && scarecrow.durability > 0 && state.weasels.length > 0) {
        const removed = state.weasels.length;
        state.weasels = [];
        const consume = Math.min(removed, scarecrow.durability);
        scarecrow.durability = Math.max(0, scarecrow.durability - consume);
        spawnFloatText('🧡 稻草人守护成功', screenWidth/2, topOffset + 120, 20, '#FFC107');
        if (scarecrow.durability === 0) {
            scarecrow.equipped = false;
            showMsg('🧹 稻草人用了最后一击，已失效');
        }
    }

    if (state.overflowPlants > 0) { 
        let space = CONF.MAX_VISIBLE_COUNT - state.plants.length; 
        if (space > 0) { 
            let spawnRate = (state.plants.length < 50) ? 20 : 5; 
            let count = Math.min(space, state.overflowPlants, spawnRate); 
            for(let i=0; i<count; i++) { spawnPlants(1); state.overflowPlants--; } 
        } 
    } 
    // 🟢 [临时移除] 黄鼠狼生成逻辑已暂时移除
    // if (state.level === 5 && state.frameCount % 180 === 0) { 
    //     let chance = 0.1 + Math.random() * 0.3;
    //     if (Math.random() < chance) { 
    //         state.weasels.push(new Weasel()); 
    //         showMsg("🐺 强盗黄鼠狼出现了！"); 
    //     } 
    // } 
}

/**
 * 🟢 [池塘状态效果] 根据池塘状态应用环境效果
 * 影响浮萍生长速率、鸭子移动速度、产蛋效率等
 * @returns {Object} 效果倍率 { duckweedGrowthMul, duckMoveSpeedMul, duckHungerRateMul, duckEggRateMul, duckIncomeRateMul }
 */
function applyPondStateEffects() {
    const env = state.env || {};
    const pondState = env.pondState || env.weather || 'normal';
    
    // 默认倍率
    let effects = {
        duckweedGrowthMul: 1.0,
        duckMoveSpeedMul: 1.0,
        duckHungerRateMul: 1.0,
        duckEggRateMul: 1.0,
        duckIncomeRateMul: 1.0
    };
    
    // 根据池塘状态调整效果
    switch (pondState) {
        case 'Flooded':
            effects.duckweedGrowthMul = 1.5;  // 浮萍生长加速
            effects.duckMoveSpeedMul = 0.8;   // 鸭子移动变慢
            break;
        
        case 'drought':
        case 'heat':
            effects.duckweedGrowthMul = 0.5;  // 浮萍生长变慢
            effects.duckHungerRateMul = 1.2;  // 鸭子饥饿加速
            break;
        
        case 'frozen':
        case 'cold':
            effects.duckweedGrowthMul = 0;    // 浮萍无法生长
            effects.duckMoveSpeedMul = 0.5;  // 鸭子移动极慢
            break;
        
        case 'Heatwave':
            effects.duckweedGrowthMul = 1.2; // 浮萍生长加速
            effects.duckHungerRateMul = 1.3; // 鸭子饥饿加速
            break;
        
        case 'polluted':
            effects.duckIncomeRateMul = 0.8; // 鸭子收益降低
            break;
        
        case 'Smog':
            effects.duckMoveSpeedMul = 0.7;  // 鸭子移动速度下降
            effects.duckweedGrowthMul = 0.8; // 浮萍生长变慢
            break;

        case 'Autumn':
            effects.duckweedGrowthMul = 0.7; // 浮萍生长减缓
            break;

        case 'Breeding':
            effects.duckEggRateMul = 1.5;    // 鸭蛋产量增加
            break;

        case 'normal':
        default:
            // 保持默认值
            break;
    }
    
    // 存储效果到 state 中，供其他系统使用
    state.pondStateEffects = effects;
    return effects;
}

// 🟢 [切换新逻辑] 移除"养虾/变异浮萍/污染"旧系统（保留函数名作为兼容空实现）
function updateLevel6Ecosystem() { return; }

/**
 * 🟢 [鸭棚系统] 将鸭子从鸭棚移到水面
 * @param {number} duckId - 鸭子在 state.ducks 数组中的索引
 * @returns {boolean} 是否成功
 */
function moveDuckToField(duckId) {
    if (!state.ducks || duckId < 0 || duckId >= state.ducks.length) {
        console.log(`[鸭棚系统] 无效的鸭子ID: ${duckId}`);
        return false;
    }
    
    let duck = state.ducks[duckId];
    if (!duck) {
        console.log(`[鸭棚系统] 鸭子不存在: ${duckId}`);
        return false;
    }
    
    if (duck.onField === true) {
        console.log(`[鸭棚系统] 鸭子 ${duckId} 已经在水面`);
        return false;
    }
    
    // 🟢 [批次24] 记录使用的鸭类型
    if (state.levelStats && duck.duckType) {
        if (!state.levelStats.usedDuckTypes) {
            state.levelStats.usedDuckTypes = [];
        }
        // 使用数组存储（便于序列化）
        if (!Array.isArray(state.levelStats.usedDuckTypes)) {
            state.levelStats.usedDuckTypes = [];
        }
        if (!state.levelStats.usedDuckTypes.includes(duck.duckType)) {
            state.levelStats.usedDuckTypes.push(duck.duckType);
        }
    }
    
    // 检查水面是否已满
    let fieldDuckCount = state.ducks.filter(d => d.onField === true).length;
    const maxField = getMaxActiveDucks();
    if (fieldDuckCount >= maxField) {
        console.log(`[鸭棚系统] 水面已满（${fieldDuckCount}/${maxField}），无法放入`);
        return false;
    }
    
    duck.onField = true;
    
    // 🟢 [修复] 更新 barnDuckIds 和 fieldDuckIds
    if (!state.barnDuckIds) state.barnDuckIds = [];
    if (!state.fieldDuckIds) state.fieldDuckIds = [];
    
    // 从鸭棚列表移除
    if (duck.id) {
        const barnIndex = state.barnDuckIds.indexOf(duck.id);
        if (barnIndex >= 0) {
            state.barnDuckIds.splice(barnIndex, 1);
        }
        // 添加上场列表
        if (!state.fieldDuckIds.includes(duck.id)) {
            state.fieldDuckIds.push(duck.id);
        }
    }
    
    console.log(`[鸭棚系统] 鸭子 ${duckId} 已移到水面（当前水面: ${fieldDuckCount + 1}/${maxField}）`);
    saveGame();
    return true;
}

/**
 * 🟢 [鸭棚系统] 将鸭子从水面移到鸭棚
 * @param {number} duckId - 鸭子在 state.ducks 数组中的索引
 * @returns {boolean} 是否成功
 */
function moveDuckToBarn(duckId) {
    if (!state.ducks || duckId < 0 || duckId >= state.ducks.length) {
        console.log(`[鸭棚系统] 无效的鸭子ID: ${duckId}`);
        return false;
    }
    
    let duck = state.ducks[duckId];
    if (!duck) {
        console.log(`[鸭棚系统] 鸭子不存在: ${duckId}`);
        return false;
    }
    
    if (duck.onField === false) {
        console.log(`[鸭棚系统] 鸭子 ${duckId} 已经在鸭棚`);
        return false;
    }
    
    // 🟢 [鸭棚容量限制] 检查鸭棚容量
    const currentBarnCount = getBarnDuckCount();
    const maxCapacity = getBarnCapacity();
    if (currentBarnCount >= maxCapacity) {
        const { showMsg } = require('./model.js');
        showMsg("🏠 鸭棚床位已满，无法休息！");
        console.log(`[鸭棚系统] 鸭棚已满（${currentBarnCount}/${maxCapacity}），无法移入`);
        return false;
    }
    
    duck.onField = false;
    
    // 🟢 [修复] 更新 barnDuckIds 和 fieldDuckIds
    if (!state.barnDuckIds) state.barnDuckIds = [];
    if (!state.fieldDuckIds) state.fieldDuckIds = [];
    
    // 从上场列表移除
    if (duck.id) {
        const fieldIndex = state.fieldDuckIds.indexOf(duck.id);
        if (fieldIndex >= 0) {
            state.fieldDuckIds.splice(fieldIndex, 1);
        }
        // 添加鸭棚列表
        if (!state.barnDuckIds.includes(duck.id)) {
            state.barnDuckIds.push(duck.id);
        }
    }
    
    let fieldDuckCount = state.ducks.filter(d => d.onField === true).length;
    console.log(`[鸭棚系统] 鸭子 ${duckId} 已移到鸭棚（当前水面: ${fieldDuckCount}/${CONF.MAX_FIELD_DUCKS}）`);
    saveGame();
    return true;
}

/**
 * 🟢 [维护费可视化] 计算当前鸭棚总维护费（每秒）
 * @returns {number} 维护费用（每秒）
 */
function calculateBarnMaintenanceCost() {
    if (!state.ducks || state.ducks.length === 0) return 0;
    
    let totalCost = 0;
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (!d || d.onField !== false) continue; // 只计算不在水面的鸭子
        
        // 每只鸭子基础费 0.5 * hungerCost
        const baseCost = 0.5;
        const duckHungerCost = d.hungerCost || 1.0;
        const duckCost = baseCost * duckHungerCost;
        totalCost += duckCost;
    }
    return totalCost;
}

/**
 * 🟢 [维护费抵债] 变现仓库资产以支付维护费
 * @param {number} neededAmount - 需要的金额
 * @returns {number} 实际获得的金额
 */
function liquidateWarehouseForMaintenance(neededAmount) {
    if (!state.warehouse) return 0;
    
    const { earn } = require('./economy.js');
    let earned = 0;
    let multiplier = state.market ? state.market.multiplier : 1.0;
    if (state.eventMarketBoomMultiplier) {
        multiplier *= state.eventMarketBoomMultiplier;
    }
    
    let totalEggsSold = 0;
    let totalValue = 0;
    
    // 优先卖高价值的（黄金蛋）
    const eggGoldenCount = state.warehouse.egg_golden || 0;
    if (eggGoldenCount > 0 && earned < neededAmount) {
        const pricePerEgg = CONF.PRICE_SWAN_EGG * multiplier;
        const remainingNeeded = neededAmount - earned;
        const neededEggs = Math.ceil(remainingNeeded / pricePerEgg);
        const sellCount = Math.min(eggGoldenCount, neededEggs);
        
        if (sellCount > 0) {
            const value = sellCount * pricePerEgg;
            state.warehouse.egg_golden = eggGoldenCount - sellCount;
            earn(value, 'barn_maintenance_liquidation', null, false);
            earned += value;
            totalEggsSold += sellCount;
            totalValue += value;
        }
    }
    
    // 再卖普通蛋
    const eggNormalCount = state.warehouse.egg_normal || 0;
    if (eggNormalCount > 0 && earned < neededAmount) {
        const pricePerEgg = CONF.PRICE_EGG * multiplier;
        const remainingNeeded = neededAmount - earned;
        const neededEggs = Math.ceil(remainingNeeded / pricePerEgg);
        const sellCount = Math.min(eggNormalCount, neededEggs);
        
        if (sellCount > 0) {
            const value = sellCount * pricePerEgg;
            state.warehouse.egg_normal = eggNormalCount - sellCount;
            earn(value, 'barn_maintenance_liquidation', null, false);
            earned += value;
            totalEggsSold += sellCount;
            totalValue += value;
        }
    }
    
    // 🟢 [优化提示] 统一显示抵债提示
    if (totalEggsSold > 0) {
        pushTicker(`⚠️ 余额不足！强制出售仓库 ${totalEggsSold}个蛋抵债 +¥${totalValue.toFixed(2)}`, 'critical');
    }
    
    return earned;
}

/**
 * 🟢 [维护费抵债] 卖鸭子以支付维护费（从鸭棚中按价值从低到高卖）
 * @param {number} neededAmount - 需要的金额
 * @returns {number} 实际获得的金额
 */
function liquidateDucksForMaintenance(neededAmount) {
    if (!state.ducks || state.ducks.length === 0) return 0;
    
    // 找出所有在鸭棚的鸭子，并计算它们的卖价
    const barnDucksWithPrice = [];
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (!d || d.onField !== false) continue; // 只计算不在水面的鸭子
        
        // 🟢 [维护费抵债] 跳过管理员，不能卖管理员
        if (state.barn && state.barn.managerId === d.id) continue;
        
        // 检查是否可以卖出（需要满足最小成长要求等）
        if (!canSellDuck(d, false)) continue;
        
        // 计算卖价（使用与 sellDuck 相同的逻辑）
        let buyPrice = Number(d.buyPrice);
        if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
            buyPrice = getDuckPrice(d.duckType || 'normal');
        }
        
        const duckType = d.duckType || d.type || 'normal';
        const marketNow = getDuckPrice(duckType);
        const marketBias = (state.market?.trend === 'boom') ? 0.45 : (state.market?.trend === 'slump' ? 0.20 : 0.30);
        const base = Math.max(0, buyPrice * (1 - marketBias) + marketNow * marketBias);
        
        const growth = d.growth !== undefined ? d.growth : (d.age || 0);
        let multiplier = getGrowthPriceMultiplier(growth);
        
        if (growth >= 50 && growth <= 70) {
            const premiumBonus = (state.meta?.upgrades?.sellPremium || 0) * 0.1;
            multiplier += premiumBonus;
        }
        
        if (d.type === 'male' && growth >= 50 && growth <= 70) {
            multiplier += 0.20;
        }
        
        const price = base * multiplier;
        const SELL_TAX_RATE = 0.05;
        const tax = Math.ceil(price * SELL_TAX_RATE * 100) / 100;
        const net = Math.max(0, price - tax); // 实际到手金额
        
        barnDucksWithPrice.push({
            index: i,
            duck: d,
            netPrice: net,
            price: price
        });
    }
    
    // 按价值从低到高排序（优先卖便宜的）
    barnDucksWithPrice.sort((a, b) => a.netPrice - b.netPrice);
    
    let earned = 0;
    let soldCount = 0;
    const ducksToSell = []; // 收集需要卖的鸭子索引（从后往前卖，避免索引变化问题）
    
    // 收集需要卖的鸭子（从最便宜的开始）
    for (let i = 0; i < barnDucksWithPrice.length && earned < neededAmount; i++) {
        const item = barnDucksWithPrice[i];
        ducksToSell.push({
            index: item.index,
            netPrice: item.netPrice
        });
        earned += item.netPrice;
    }
    
    // 从后往前卖（避免索引变化问题）
    ducksToSell.sort((a, b) => b.index - a.index); // 按索引从大到小排序
    
    let actualEarned = 0;
    for (let i = 0; i < ducksToSell.length; i++) {
        const item = ducksToSell[i];
        const duckId = item.index;
        
        // 再次检查鸭子是否还存在（可能已经被前面的操作卖掉了）
        if (duckId >= 0 && duckId < state.ducks.length && state.ducks[duckId]) {
            const moneyBefore = state.money || 0;
            if (sellDuck(duckId, false)) {
                soldCount++;
                // 计算实际获得的金额（sellDuck 会通过 earn 和 spend 修改 money）
                const moneyAfter = state.money || 0;
                // sellDuck 会先 earn(price) 再 spend(tax)，所以实际增加的是 netPrice
                // 但由于可能有其他因素影响，我们使用估算值
                actualEarned += item.netPrice;
            }
        }
    }
    
    if (soldCount > 0) {
        pushTicker(`⚠️ 维护费抵债：强制出售 ${soldCount}只鸭子 +¥${actualEarned.toFixed(2)}`, 'critical');
    }
    
    return actualEarned;
}

/**
 * 🟢 [生命值系统] 鸭棚付费回血循环（建议每秒调用一次）
 * 遍历所有不在水面的鸭子，计算维护费并回血/回蓝
 */
function updateBarnLogic() {
    if (!state.ducks || state.ducks.length === 0) return;
    
    // 计算所有鸭棚鸭子的总维护费
    let totalCost = 0;
    const barnDucks = [];
    
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (!d || d.onField !== false) continue; // 只计算不在水面的鸭子
        
        // 每只鸭子基础费 0.5 * hungerCostMultiplier
        // 使用 duck.hungerCost 作为乘数因子（hungerCost 已包含类型倍率）
        const baseCost = 0.5;
        const duckHungerCost = d.hungerCost || 1.0;
        const duckCost = baseCost * duckHungerCost;
        totalCost += duckCost;
        barnDucks.push(d);
    }
    
    if (barnDucks.length === 0) return;
    
    // 尝试扣费
    const { spend } = require('./economy.js');
    let paymentSuccess = spend(totalCost, 'barn_feed', false);
    
    // 🟢 [维护费抵债] 如果余额不足，尝试用仓库资产和鸭子抵债
    let usedLiquidation = false; // 标记是否使用了抵债
    if (!paymentSuccess && totalCost > 0) {
        const currentMoney = state.money || 0;
        const shortage = totalCost - currentMoney;
        
        if (shortage > 0) {
            // 先尝试用仓库资产抵债
            const warehouseEarned = liquidateWarehouseForMaintenance(shortage);
            if (warehouseEarned > 0) {
                usedLiquidation = true;
            }
            
            // 如果还不够，尝试用鸭子抵债
            if (state.money < totalCost) {
                const remainingShortage = totalCost - state.money;
                const duckEarned = liquidateDucksForMaintenance(remainingShortage);
                if (duckEarned > 0) {
                    usedLiquidation = true;
                }
                
                // 如果还是不够，显示警告
                if (state.money < totalCost) {
                    const finalShortage = totalCost - state.money;
                    pushTicker(`⚠️ 维护费不足：还缺 ¥${finalShortage.toFixed(2)}，鸭子将饿病`, 'critical');
                }
            }
            
            // 再次尝试扣费（可能已经通过抵债凑够了）
            paymentSuccess = spend(totalCost, 'barn_feed', false);
        }
    }
    
    // 🎨 [深度UI优化] 触发情报提示
    if (totalCost > 0.1) {
        // 🟢 [优化提示] 如果使用了抵债，在维护费提示中说明
        if (usedLiquidation) {
            pushTicker(`🏠 鸭棚维护费 -¥${totalCost.toFixed(1)} (已用资产抵债)`, 'money');
        } else {
            pushTicker(`🏠 鸭棚维护费 -¥${totalCost.toFixed(1)}`, 'money');
        }
    }
    
    if (paymentSuccess) {
        // 扣费成功：所有鸭棚鸭子回血回蓝
        for (let i = 0; i < barnDucks.length; i++) {
            const d = barnDucks[i];
            if (!d) continue; // 可能已经被卖掉了
            d.energy = Math.min(100, d.energy + 5);
            // 初始化 hp 和 maxHp（向后兼容）
            if (d.hp === undefined) d.hp = 100;
            if (d.maxHp === undefined) d.maxHp = 100;
            d.hp = Math.min(d.maxHp, d.hp + 2);
            // 如果 HP >= 100，自动解除生病
            if (d.hp >= 100) {
                d.isSick = false;
            }
        }
    } else {
        // 扣费失败（没钱买饲料）：鸭棚鸭子也会饿病
        for (let i = 0; i < barnDucks.length; i++) {
            const d = barnDucks[i];
            if (!d) continue; // 可能已经被卖掉了
            d.energy = Math.max(0, d.energy - 2);
            // 初始化 hp（向后兼容）
            if (d.hp === undefined) d.hp = 100;
            if (d.maxHp === undefined) d.maxHp = 100;
            // 如果能量 <= 0，掉血
            if (d.energy <= 0) {
                d.hp -= 0.5;
                // 如果 HP <= 0，触发生病
                if (d.hp <= 0 && !d.isSick) {
                    d.isSick = true;
                }
            }
            // 限制 HP 范围
            d.hp = Math.max(0, Math.min(d.maxHp, d.hp));
        }
    }
}

/**
 * 🏠 [鸭棚管理员] 更新管理员自动化系统
 * 在主循环中每隔 60 帧 (1秒) 调用一次
 */
function updateBarnManager() {
    // 初始化barn对象（向后兼容）
    if (!state.barn) {
        state.barn = {
            managerId: null,
            isAutoSwapOn: false
        };
    }
    
    const managerId = state.barn.managerId;
    const isAutoSwapOn = state.barn.isAutoSwapOn;
    
    // 1. 验证管理员：检查管理员是否还在鸭棚内
    if (managerId !== null) {
        // 查找管理员鸭子
        let managerDuck = null;
        for (let i = 0; i < state.ducks.length; i++) {
            const d = state.ducks[i];
            if (d && d.id === managerId) {
                managerDuck = d;
                break;
            }
        }
        
        // 检查管理员是否还在鸭棚内
        if (!managerDuck || managerDuck.onField !== false) {
            // 管理员不在鸭棚，重置
            state.barn.managerId = null;
            state.barn.isAutoSwapOn = false;
            console.log('[管理员系统] 管理员已离开鸭棚，自动关闭系统');
            return;
        }
    }
    
    // 2. 执行轮换（仅当有管理员且自动化开启时）
    if (managerId === null || !isAutoSwapOn) {
        return; // 没有管理员或自动化未开启，不执行
    }
    
    const LOW_ENERGY = CONF.AUTO_SWAP_LOW_ENERGY || 20;
    const HIGH_ENERGY = CONF.AUTO_SWAP_HIGH_ENERGY || 95;
    const maxActiveDucks = getMaxActiveDucks();
    
    let swapped = false;
    
    // 召回：遍历场上鸭子，如果energy < LOW_ENERGY，召回
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (!d || d.onField !== true) continue;
        
        // 确保energy是数字
        const energy = Number(d.energy) || 0;
        if (energy < LOW_ENERGY) {
            if (moveDuckToBarn(i)) {
                swapped = true;
            }
        }
    }
    
    // 出战：遍历鸭棚鸭子，找到energy > HIGH_ENERGY且不是管理员的鸭子，出战
    const fieldDuckCount = state.ducks.filter(d => d && d.onField === true).length;
    if (fieldDuckCount < maxActiveDucks) {
        for (let i = 0; i < state.ducks.length; i++) {
            const d = state.ducks[i];
            if (!d || d.onField !== false) continue;
            
            // 跳过管理员
            if (d.id === managerId) continue;
            
            // 确保energy是数字
            const energy = Number(d.energy) || 0;
            if (energy > HIGH_ENERGY) {
                if (moveDuckToField(i)) {
                    swapped = true;
                    // 检查是否达到上限
                    const newFieldCount = state.ducks.filter(d => d && d.onField === true).length;
                    if (newFieldCount >= maxActiveDucks) {
                        break;
                    }
                }
            }
        }
    }
    
    // 3. 视觉反馈：每次发生自动轮换时，在鸭棚位置生成浮动文字
    if (swapped) {
        const { spawnFloatText } = require('./model.js');
        // 在屏幕右下角（鸭棚按钮位置）显示
        const { screenWidth, screenHeight } = require('./env.js');
        spawnFloatText("🔄 轮班", screenWidth - 100, screenHeight - 100, 18, '#FFD700');
    }
}

/**
 * 🟢 [生命值系统] 医生鸭自动治疗
 * 检查场上是否有医生鸭，治疗范围内的病鸭
 * 🟢 [医生能量守恒] 治疗需要消耗能量，防止永动机
 */
function updateMedicLogic() {
    if (!state.ducks || state.ducks.length === 0) return;
    
    // 查找医生鸭（在水面的，拥有 medic 能力的，且能量充足、未生病）
    const medicDucks = [];
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        // 🟢 [医生能量守恒] 只有能量 >= 30 且未生病时才能治疗
        if (d && d.onField && d.hasAbility && d.hasAbility('medic') && 
            d.energy >= 30 && !d.isSick) {
            medicDucks.push(d);
        }
    }
    
    if (medicDucks.length === 0) return; // 没有可用的医生鸭
    
    // 查找所有生病的鸭子（在水面的）
    const sickDucks = [];
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (d && d.onField && d.isSick) {
            // 初始化 hp（向后兼容）
            if (d.hp === undefined) d.hp = 0;
            if (d.maxHp === undefined) d.maxHp = 100;
            sickDucks.push(d);
        }
    }
    
    if (sickDucks.length === 0) return; // 没有生病的鸭子
    
    // 医生鸭治疗范围
    const healRange = 200;
    const healRangeSq = healRange * healRange;
    const { spawnFloatText } = require('./model.js');
    
    // 对每只医生鸭，治疗范围内的病鸭
    for (let m = 0; m < medicDucks.length; m++) {
        const medic = medicDucks[m];
        // 🟢 [医生能量守恒] 再次检查能量（可能在循环中消耗）
        if (medic.energy < 30 || medic.isSick) continue;
        
        for (let s = 0; s < sickDucks.length; s++) {
            const sick = sickDucks[s];
            if (sick.isSick === false) continue; // 已经痊愈
            
            // 计算距离
            const dx = sick.x - medic.x;
            const dy = sick.y - medic.y;
            const distSq = dx * dx + dy * dy;
            
            if (distSq <= healRangeSq) {
                // 🟢 [医生能量守恒] 治疗消耗25点能量
                medic.energy = Math.max(0, medic.energy - 25);
                // 显示医生鸭消耗能量的提示
                spawnFloatText("-25⚡", medic.x, medic.y - 40, 16, '#FF9800');
                
                // 在治疗范围内，恢复 HP
                sick.hp += 1.0;
                sick.hp = Math.min(sick.maxHp, sick.hp);
                
                // 显示被治疗者的提示
                spawnFloatText("+💊", sick.x, sick.y - 30, 18, '#4CAF50');
                
                // 如果 HP >= 50，解除生病状态
                if (sick.hp >= 50) {
                    sick.isSick = false;
                    // 显示痊愈特效
                    spawnFloatText("💚痊愈", sick.x, sick.y - 30, 18, '#4CAF50');
                }
                
                // 🟢 [医生能量守恒] 如果医生鸭能量不足，停止治疗
                if (medic.energy < 30) {
                    break;
                }
            }
        }
    }
}

/**
 * 🟢 [一键管理] 将所有能量 < 30 的鸭子回棚休息
 * @returns {number} 操作的鸭子数量
 */
function restAllTiredDucks() {
    if (!state.ducks || state.ducks.length === 0) return 0;
    
    // 🛑 [修复] 检查鸭棚容量限制
    const currentBarnCount = getBarnDuckCount();
    const maxCapacity = getBarnCapacity();
    if (currentBarnCount >= maxCapacity) {
        return -1; // 返回 -1 表示鸭棚已满
    }
    
    let count = 0;
    const needRest = []; // 需要休息的鸭子列表
    
    // 先找出所有需要休息的鸭子
    for (let i = 0; i < state.ducks.length; i++) {
        const d = state.ducks[i];
        if (d && d.onField) {
            // 确保 hp 和 maxHp 已初始化
            if (d.hp === undefined) d.hp = 100;
            if (d.maxHp === undefined) d.maxHp = 100;
            
            // 能量低、生病或血量不满的鸭子都可以回棚
            if (d.energy < 50 || d.isSick || d.hp < d.maxHp) {
                needRest.push(i);
            }
        }
    }
    
    // 检查是否有足够的容量
    const availableCapacity = maxCapacity - currentBarnCount;
    if (needRest.length > 0 && availableCapacity <= 0) {
        return -1; // 鸭棚已满
    }
    
    // 只移动能容纳的数量
    const canRest = Math.min(needRest.length, availableCapacity);
    for (let i = 0; i < canRest; i++) {
        const duckIdx = needRest[i];
        const d = state.ducks[duckIdx];
        if (d && d.onField) {
            d.onField = false;
            count++;
        }
    }
    
    if (count > 0) {
        saveGame();
    }
    
    return count;
}

/**
 * 🟢 [一键管理] 将鸭棚中健康的鸭子出战（直到达到上限）
 * @returns {number} 操作的鸭子数量
 */
function deployHealthyDucks() {
    if (!state.ducks || state.ducks.length === 0) return 0;
    
    const maxActive = getMaxActiveDucks();
    const currentOnField = state.ducks.filter(d => d && d.onField).length;
    
    if (currentOnField >= maxActive) return 0; // 已达上限
    
    let count = 0;
    const needDeploy = maxActive - currentOnField;
    
    // 🟢 [修复] 降低能量要求，从 90 改为 50，让更多鸭子可以出战
    // 同时确保鸭子健康（不生病，血量正常）
    for (let i = 0; i < state.ducks.length && count < needDeploy; i++) {
        const d = state.ducks[i];
        if (!d || d.onField) continue; // 跳过已在场上的鸭子
        
        // 确保能量和血量已初始化
        const energy = Number(d.energy) || 0;
        const hp = Number(d.hp) || 100;
        const maxHp = Number(d.maxHp) || 100;
        
        // 能量 >= 50 且健康（不生病，血量正常）的鸭子可以出战
        if (energy >= 50 && !d.isSick && hp >= maxHp * 0.8) {
            if (moveDuckToField(i)) {
                count++;
            }
        }
    }
    
    if (count > 0) {
        saveGame();
    }
    
    return count;
}

/**
 * 🟢 [批次16] 获取每日挑战的 seed（基于日期）
 * @returns {number} 日期 seed（YYYYMMDD 格式转数字）
 */
function getDailySeed() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return parseInt(`${year}${month}${day}`, 10);
}

/**
 * 🟢 [批次16] Mulberry32 伪随机数生成器（用于每日挑战）
 * @param {number} seed - 种子值
 * @returns {Function} 随机数生成函数
 */
function mulberry32(seed) {
    return function() {
        let t = seed += 0x6D2B79F5;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

/**
 * 🟢 [批次17] Base64 编码（兼容微信小程序）
 */
function base64Encode(str) {
    if (typeof btoa !== 'undefined') {
        return btoa(str);
    }
    // 微信小程序环境：使用简单的 base64 实现
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let result = '';
    let i = 0;
    while (i < str.length) {
        const a = str.charCodeAt(i++);
        const b = i < str.length ? str.charCodeAt(i++) : 0;
        const c = i < str.length ? str.charCodeAt(i++) : 0;
        const bitmap = (a << 16) | (b << 8) | c;
        result += chars.charAt((bitmap >> 18) & 63);
        result += chars.charAt((bitmap >> 12) & 63);
        result += i - 2 < str.length ? chars.charAt((bitmap >> 6) & 63) : '=';
        result += i - 1 < str.length ? chars.charAt(bitmap & 63) : '=';
    }
    return result;
}

/**
 * 🟢 [批次17] Base64 解码（兼容微信小程序）
 */
function base64Decode(str) {
    if (typeof atob !== 'undefined') {
        return atob(str);
    }
    // 微信小程序环境：使用简单的 base64 实现
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let result = '';
    let i = 0;
    str = str.replace(/[^A-Za-z0-9\+\/]/g, '');
    while (i < str.length) {
        const encoded1 = chars.indexOf(str.charAt(i++));
        const encoded2 = chars.indexOf(str.charAt(i++));
        const encoded3 = chars.indexOf(str.charAt(i++));
        const encoded4 = chars.indexOf(str.charAt(i++));
        const bitmap = (encoded1 << 18) | (encoded2 << 12) | (encoded3 << 6) | encoded4;
        result += String.fromCharCode((bitmap >> 16) & 255);
        if (encoded3 !== 64) result += String.fromCharCode((bitmap >> 8) & 255);
        if (encoded4 !== 64) result += String.fromCharCode(bitmap & 255);
    }
    return result;
}

// 🟢 [已删除] 关卡码系统已移除
// encodeLevelConfig() 和 decodeLevelConfig() 函数已删除

// 购买小鱼苗
// 🟢 [移除] buyFry 函数已移除

/**
 * 🟢 [唯一真理函数] 判断鸭子是否可以卖出（40-80%成长阶段）
 * @param {Object} duck - 鸭子对象
 * @param {boolean} fromField - 是否从水面紧急出售（默认 false）
 * @returns {boolean} 是否可以卖出
 */
function canSellDuck(duck, fromField = false) {
    if (!duck) return false;
    // 🟢 [水面紧急出售] 如果fromField为true，允许水面出售；否则只能卖鸭棚中的鸭子
    if (!fromField && duck.onField === true) return false;
    
    // 🟢 [修复套利] 冷却检查：刚买 N 秒内不能卖（防点击套利/误触）
    const runTime = state.runTime || (state.frameCount || 0) / 60; // 秒
    if (duck.lastSellAllowedAt != null && runTime < duck.lastSellAllowedAt) {
        return false; // 还在冷却期
    }
    
    // 🟢 [修复套利] 最小成长门槛：成长没到 5% 不能卖（彻底封掉"买完立刻卖"）
    const growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
    if (growth < 5) {
        return false; // 成长不足，不能卖
    }
    
    // 40-80% 是最佳卖点（但允许其他阶段卖出，只是价格不同）
    return true;
}

/**
 * 🟢 [批次8] 卖出鸭棚中的鸭子（基于 growth）
 * @param {number} duckId - 鸭子在 state.ducks 数组中的索引
 * @param {boolean} fromField - 是否从水面紧急出售（默认 false）
 * @returns {boolean} 是否成功
 */
function sellDuck(duckId, fromField = false) {
    if (!state.ducks || duckId < 0 || duckId >= state.ducks.length) {
        console.log(`[卖鸭系统] 无效的鸭子ID: ${duckId}`);
        return false;
    }
    
    let duck = state.ducks[duckId];
    if (!duck) {
        console.log(`[卖鸭系统] 鸭子不存在: ${duckId}`);
        return false;
    }
    
    // 🟢 [水面紧急出售] 如果fromField为true，允许水面出售但价格打5折
    if (duck.onField === true && !fromField) {
        console.log(`[卖鸭系统] 鸭子 ${duckId} 在水面，必须先移入鸭棚才能卖出`);
        showMsg("⚠️ 只能卖出鸭棚中的鸭子！");
        return false;
    }
    
    // 🟢 [修复套利] 使用唯一真理函数检查是否可以卖出（水面出售也需要满足最小成长要求）
    if (!canSellDuck(duck, fromField)) {
        const runTime = state.runTime || (state.frameCount || 0) / 60;
        const growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
        if (duck.lastSellAllowedAt != null && runTime < duck.lastSellAllowedAt) {
            const remaining = (duck.lastSellAllowedAt - runTime).toFixed(1);
            showMsg(`⏱️ 卖出冷却中，还需 ${remaining} 秒`);
        } else if (growth < 5) {
            showMsg("🌱 鸭子太幼小，成长到 5% 才能卖出");
        }
        return false;
    }
    
    // 🟢 [修复套利] 卖价基准直接基于买入价，移除 SELL_BASE_MULT 放大
    // 🟢 [价格系统] 如果买入价不存在，使用当前市场价作为基准
    let buyPrice = Number(duck.buyPrice);
    if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
        // 使用当前市场价（考虑市场波动）
        buyPrice = getDuckPrice(duck.duckType || 'normal');
    }
    
    // 🟢 [卖价行情] 卖价加入行情影响：行情好时更偏向行情价
    const duckType = duck.duckType || duck.type || 'normal';
    const marketNow = getDuckPrice(duckType); // 已包含 market.multiplier 和波动
    const marketBias = (state.market?.trend === 'boom') ? 0.45 : (state.market?.trend === 'slump' ? 0.20 : 0.30);
    // base：既尊重买入成本，也允许行情驱动卖价
    const base = Math.max(0, buyPrice * (1 - marketBias) + marketNow * marketBias);
    
    // 🟢 [修复套利] 根据 growth 计算价格倍率（每5%一个梯度）
    let growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
    let multiplier = getGrowthPriceMultiplier(growth);
    let stageText = '';
    
    // 根据成长值设置阶段文本
    if (growth < 40) {
        stageText = '嫩鸭（亏损）';
    } else if (growth >= 40 && growth < 50) {
        stageText = '初成（一般）';
    } else if (growth >= 50 && growth < 55) {
        stageText = '⭐黄金（优秀）';
    } else if (growth >= 55 && growth < 60) {
        stageText = '⭐黄金（最佳）';
    } else if (growth >= 60 && growth < 70) {
        stageText = '⭐黄金（优秀）';
    } else if (growth >= 70 && growth <= 80) {
        stageText = '成熟（普通）';
    } else {
        stageText = '老鸭（贬值）';
    }
    
    // 🟢 [批次18] U5: 卖鸭溢价（只对 prime 段：50-70%）
    if (growth >= 50 && growth <= 70) {
        const premiumBonus = (state.meta?.upgrades?.sellPremium || 0) * 0.1; // 每级 +10%
        multiplier += premiumBonus;
    }
    
    // 🟢 [公鸭补偿] 公鸭不下蛋就要"肉价更好"（只对黄金段：50-70%）
    if (duck.type === 'male' && growth >= 50 && growth <= 70) {
        multiplier += 0.20; // 公鸭黄金期额外 +20%
    }
    
    let price = base * multiplier;
    
    // 🟢 [水面紧急出售] 如果从水面出售，价格打5折（紧急甩卖折扣）
    if (fromField) {
        price = price * 0.5;
    }
    
    // 🟢 [修复套利] 卖鸭手续费（二次保险，彻底封掉倒卖套利）
    const SELL_TAX_RATE = 0.05; // 5%手续费
    // ✅ 以"分"为单位向上取整，避免 5% 变成动不动 1 元
    const tax = Math.ceil(price * SELL_TAX_RATE * 100) / 100;
    const net = Math.max(0, price - tax); // 实际到手金额
    
    // 记录到state（方便HUD/日志/复盘）
    state.lastSellTax = tax;
    state.lastSellNet = net;
    
    // 🟢 [批次20] 经济审计：记录卖鸭交易（含手续费）
    if (!state.audit) state.audit = [];
    state.audit.push({
        t: Date.now(),
        buyPrice: buyPrice,
        sellPrice: price,
        growth: growth,
        stage: stageText
    });
    // 只保留最近50条记录
    if (state.audit.length > 50) state.audit.shift();
    
    // 🟢 [批次20] 异常检测：如果卖价/买价比例 > 50，警告
    const ratio = price / buyPrice;
    if (ratio > 50) {
        console.warn(`[经济审计] 异常交易：买价 ${buyPrice.toFixed(2)}，卖价 ${price.toFixed(2)}，比例 ${ratio.toFixed(2)}`);
    }
    
    // 🟢 [批次23] 更新任务进度：卖出黄金鸭
    if (state.quests && state.quests.daily) {
        const sellGoldenQuest = state.quests.daily.find(q => q.id === 'sell_golden');
        // 🟢 黄金段改为50-70%（最值钱区间）
        if (sellGoldenQuest && growth >= 50 && growth <= 70) {
            state.quests.progress[sellGoldenQuest.id] = (state.quests.progress[sellGoldenQuest.id] || 0) + 1;
        }
    }
    
    // 🟢 [批次24] 统计卖鸭次数
    if (state.levelStats) {
        state.levelStats.sellDuckCount = (state.levelStats.sellDuckCount || 0) + 1;
    }
    
    // ✅ [战术统计系统] 卖鸭行为归因到当前战术
    if (state.tacticStats && state.tacticStats.selected) {
        const tid = state.tacticStats.selected;
        if (state.tacticStats.used[tid]) {
            state.tacticStats.used[tid].actions += 1;
        }
    }
    
    // 🟢 [批次8] 增加金币并移除鸭子
    // 🟢 [净利润统计] 卖鸭收入计入收入，手续费计入支出
    const { earn, spend } = require('./economy.js');
    earn(price, 'sell_duck', { x: screenWidth/2, y: screenHeight/2 }, true); // 总收入
    spend(tax, 'sell_tax'); // 手续费计入支出（isLevelExpense=true 是默认值）
    state.ducks.splice(duckId, 1);
    
    console.log(`[卖鸭系统] 卖出鸭子 ${duckId}（成长: ${growth.toFixed(1)}%，卖价: ${price.toFixed(2)}，手续费: ${tax.toFixed(2)}，净得: ${net.toFixed(2)}${fromField ? ' [水面紧急出售]' : ''}）`);
    if (fromField) {
        showMsg(`⚠️ 紧急出售（5折）：获得 ¥${net.toFixed(2)}`);
    } else {
        showMsg(`💰 ${stageText} +${net.toFixed(2)}（手续费 ${tax.toFixed(2)}）`);
    }
    spawnFloatText(`+${net.toFixed(2)}`, screenWidth/2, screenHeight/2, 32, fromField ? '#FF6B35' : '#4CAF50');
    
    // 🟢 [批次21] 引导步骤2完成：卖掉了黄金鸭（暂时注释）
    // if (state.tutorial && state.tutorial.enabled && state.tutorial.step === 2 && growth >= 40 && growth <= 80) {
    //     state.tutorial.completed = true;
    //     state.tutorial.enabled = false;
    //     showMsg("🎉 引导完成！黄金阶段（40-80%）最值钱，记住这个技巧！");
    //     saveGame();
    // }
    
    AUDIO.play('coin');
    saveGame();
    return true;
}

// 🟢 [已删除] 研究系统已移除
// buyResearchUpgrade() 函数已删除

/**
 * 🟢 [批次23] 生成每日任务
 * @param {number} seed - 日期种子 (YYYYMMDD)
 * @returns {Array} 任务列表
 */
function generateDailyQuests(seed) {
    const rng = mulberry32(seed);
    const questTemplates = [
        { id: 'sell_golden', desc: '卖出 2 只黄金鸭', target: 2, reward: 1 },
        { id: 'control_overflow', desc: '单局控制水质污染时间 < 5 秒', target: 1, reward: 2 },
        { id: 'use_3_types', desc: '使用 3 种不同鸭完成一关', target: 3, reward: 2 },
        { id: 'survive_night', desc: '夜晚持续 30 秒不破产', target: 1, reward: 1 }
    ];
    
    // 随机选择3个任务
    const selected = [];
    const available = [...questTemplates];
    for (let i = 0; i < 3 && available.length > 0; i++) {
        const idx = Math.floor(rng() * available.length);
        selected.push(available.splice(idx, 1)[0]);
    }
    
    return selected;
}

/**
 * 🟢 [批次23] 更新任务进度
 */
function updateQuestProgress() {
    if (!state.quests || !state.quests.daily) return;
    
    state.quests.daily.forEach(quest => {
        if (state.quests.claimed[quest.id]) return; // 已领取的任务不再更新
        
        // 任务：控制水质污染时间 < 5 秒
        if (quest.id === 'control_overflow') {
            // 检查当前是否水质污染，如果水质污染时间很短则完成
            if (state.overflowPlants > 0) {
                const overflowTime = (state.frameCount - (state.lastOverflowFrame || state.frameCount)) / 60;
                if (overflowTime < 5) {
                    state.quests.progress[quest.id] = 1;
                }
            } else {
                state.lastOverflowFrame = state.frameCount;
            }
        }
        
        // 任务：使用 3 种不同鸭完成一关（在关卡完成时检查）
        // 任务：夜晚持续 30 秒不破产（在夜晚时检查）
        if (quest.id === 'survive_night' && state.isNight) {
            if (!state.nightStartFrame) state.nightStartFrame = state.frameCount;
            const nightDuration = (state.frameCount - state.nightStartFrame) / 60;
            if (nightDuration >= 30 && state.money >= 0) {
                state.quests.progress[quest.id] = 1;
            }
        } else if (!state.isNight) {
            state.nightStartFrame = null;
        }
    });
}

/**
 * 🟢 [批次23] 检查关卡完成时的任务进度
 */
function checkQuestOnLevelComplete() {
    if (!state.quests || !state.quests.daily) return;
    
    // 任务：使用 3 种不同鸭完成一关
    const use3TypesQuest = state.quests.daily.find(q => q.id === 'use_3_types');
    if (use3TypesQuest && !state.quests.claimed[use3TypesQuest.id]) {
        const duckTypes = new Set();
        state.ducks.forEach(duck => {
            if (duck && duck.onField && duck.duckType) {
                duckTypes.add(duck.duckType);
            }
        });
        if (duckTypes.size >= 3) {
            state.quests.progress[use3TypesQuest.id] = 3;
        }
    }
}

/**
 * 🟢 [批次22] 配队推荐
 * @param {Object} levelConfig - 关卡配置
 * @param {Array} unlockedDuckTypes - 已解锁的鸭子类型
 * @returns {Object} 推荐配置
 */
function recommendTeam(levelConfig, unlockedDuckTypes) {
    if (!levelConfig || !unlockedDuckTypes) {
        return {
            suggestionText: '暂无推荐',
            recommended: [],
            reasons: []
        };
    }
    
    const recommended = [];
    const reasons = [];
    const maxField = levelConfig.restrictions?.maxFieldDucks || 10;
    let totalCount = 0;
    
    // 规则1: 若 cold=true：cold 鸭至少 3 只，cleaner 2~3，normal 补齐
    if (levelConfig.climate?.cold) {
        if (unlockedDuckTypes.includes('cold_resistant')) {
            recommended.push({ type: 'cold_resistant', count: 3 });
            totalCount += 3;
            reasons.push('❄️ 寒冷环境需要耐寒型');
        }
        if (unlockedDuckTypes.includes('cleaner')) {
            const cleanerCount = Math.min(3, maxField - totalCount);
            if (cleanerCount > 0) {
                recommended.push({ type: 'cleaner', count: cleanerCount });
                totalCount += cleanerCount;
                reasons.push('🧹 清道夫控仓');
            }
        }
        if (unlockedDuckTypes.includes('normal') && totalCount < maxField) {
            recommended.push({ type: 'normal', count: maxField - totalCount });
            reasons.push('🦆 均衡型补齐');
        }
    }
    // 规则2: 若 nightCycle=true：night 鸭至少 3 只，diet 2，cleaner 2，其他补齐
    else if (levelConfig.climate?.nightCycle) {
        if (unlockedDuckTypes.includes('diet')) {
            recommended.push({ type: 'diet', count: 2 });
            totalCount += 2;
            reasons.push('🌙 夜晚需要节食型');
        }
        if (unlockedDuckTypes.includes('cleaner')) {
            recommended.push({ type: 'cleaner', count: 2 });
            totalCount += 2;
            reasons.push('🧹 清道夫控仓');
        }
        if (unlockedDuckTypes.includes('normal') && totalCount < maxField) {
            recommended.push({ type: 'normal', count: Math.min(3, maxField - totalCount) });
            totalCount += Math.min(3, maxField - totalCount);
        }
        // 补齐
        if (totalCount < maxField && unlockedDuckTypes.includes('normal')) {
            recommended.push({ type: 'normal', count: maxField - totalCount });
            reasons.push('🦆 均衡型补齐');
        }
    }
    // 规则3: 若 sameTypePenalty>0：至少 3 种鸭，单类型不超过 5
    else if (levelConfig.restrictions?.sameTypePenalty > 0) {
        const types = ['normal', 'cleaner', 'golden', 'diet', 'cold_resistant'].filter(t => unlockedDuckTypes.includes(t));
        const typeCount = Math.min(types.length, 3);
        const perType = Math.floor(maxField / typeCount);
        const remainder = maxField % typeCount;
        
        types.slice(0, typeCount).forEach((type, idx) => {
            const count = perType + (idx < remainder ? 1 : 0);
            if (count > 0 && count <= 5) {
                recommended.push({ type, count });
                reasons.push(`🦆 ${type} 避免同类型惩罚`);
            }
        });
    }
    // 规则4: 若 overflowFine 高：cleaner 比例提高
    else if (levelConfig.overflowFinePerSec > 2) {
        const cleanerCount = Math.min(5, Math.floor(maxField * 0.5));
        if (unlockedDuckTypes.includes('cleaner') && cleanerCount > 0) {
            recommended.push({ type: 'cleaner', count: cleanerCount });
            totalCount += cleanerCount;
            reasons.push('🧹 高罚款需要更多清道夫');
        }
        if (unlockedDuckTypes.includes('normal') && totalCount < maxField) {
            recommended.push({ type: 'normal', count: maxField - totalCount });
            reasons.push('🦆 均衡型补齐');
        }
    }
    // 规则5: 若 moneyTarget 高：golden 比例提高（但受 penalty 限制）
    else if (levelConfig.moneyTarget > 500) {
        if (unlockedDuckTypes.includes('golden')) {
            const goldenCount = Math.min(4, maxField - 2);
            recommended.push({ type: 'golden', count: goldenCount });
            totalCount += goldenCount;
            reasons.push('💰 高目标需要金蛋型');
        }
        if (unlockedDuckTypes.includes('cleaner')) {
            recommended.push({ type: 'cleaner', count: 2 });
            totalCount += 2;
        }
        if (unlockedDuckTypes.includes('normal') && totalCount < maxField) {
            recommended.push({ type: 'normal', count: maxField - totalCount });
            reasons.push('🦆 均衡型补齐');
        }
    }
    // 默认推荐
    else {
        if (unlockedDuckTypes.includes('normal')) {
            recommended.push({ type: 'normal', count: maxField });
            reasons.push('🦆 均衡型通用阵容');
        }
    }
    
    const suggestionText = reasons.length > 0 ? reasons.join(' | ') : '推荐使用均衡型阵容';
    
    return {
        suggestionText,
        recommended,
        reasons
    };
}

/**
 * 🟢 [批次22] 一键配队
 * @returns {boolean} 是否成功
 */
function autoTeamSetup() {
    // 🟢 [按需求] 推荐配对/一键配队先下线（之前会自动买鸭补齐到满编，容易造成误解）
    showMsg('⚠️ 一键配队功能已暂时下线，请手动上场鸭子');
    return false;

    // 🟢 [批次22] 引导期禁用一键配队（暂时注释）
    // if (state.tutorial && state.tutorial.enabled && !state.tutorial.completed) {
    //     showMsg("⚠️ 引导期间请手动操作学习游戏机制");
    //     return false;
    // }
    
    if (!state.levelConfig) {
        showMsg("⚠️ 当前不在关卡中");
        return false;
    }
    
    // 获取推荐
    const recommendation = recommendTeam(state.levelConfig, state.unlockedDuckTypes || []);
    
    if (recommendation.recommended.length === 0) {
        showMsg("⚠️ 暂无推荐阵容");
        return false;
    }
    
    // 清空水面（全部收回鸭棚）
    state.ducks.forEach(duck => {
        if (duck && duck.onField) {
            duck.onField = false;
        }
    });
    
    // 统计现有鸭子
    const duckCounts = {};
    state.ducks.forEach(duck => {
        if (duck && duck.type !== 'goose') {
            const type = duck.duckType || 'normal';
            duckCounts[type] = (duckCounts[type] || 0) + 1;
        }
    });
    
    // 按推荐配队
    const maxField = CONF.MAX_FIELD_DUCKS || 10;
    let onFieldCount = 0;
    const { Duck } = require('./model.js');
    
    recommendation.recommended.forEach(rec => {
        const needed = rec.count;
        const available = duckCounts[rec.type] || 0;
        const toDeploy = Math.min(needed, available);
        
        // 先部署现有的
        if (toDeploy > 0 && onFieldCount < maxField) {
            let deployed = 0;
            state.ducks.forEach(duck => {
                if (deployed < toDeploy && onFieldCount < maxField && 
                    duck && !duck.onField && duck.type !== 'goose' &&
                    (duck.duckType || 'normal') === rec.type) {
                    duck.onField = true;
                    deployed++;
                    onFieldCount++;
                }
            });
            duckCounts[rec.type] = (duckCounts[rec.type] || 0) - deployed;
        }
        
        // 不够就购买
        const toBuy = Math.min(needed - toDeploy, maxField - onFieldCount);
        if (toBuy > 0) {
            const cost = CONF.DUCK_COST || 5;
            const totalCost = cost * toBuy;
            
            // 🟢 [指令9.4] 使用统一经济入口
            const { spend } = require('./economy.js');
            if (spend(totalCost, 'auto_team_buy_duck')) {
                for (let i = 0; i < toBuy && onFieldCount < maxField; i++) {
                    const newDuck = new Duck(null, { type: rec.type });
                    newDuck.buyPrice = cost;
                    newDuck.onField = true;
                    // 🟢 [批次23] 更新图鉴
                    if (!state.dex) state.dex = { discoveredTypes: ['normal'] };
                    if (rec.type && !state.dex.discoveredTypes.includes(rec.type)) {
                        state.dex.discoveredTypes.push(rec.type);
                    }
                    state.ducks.push(newDuck);
                    onFieldCount++;
                }
            } else {
                // 钱不够，降级替换为 normal
                if ((state.unlockedDuckTypes || []).includes('normal')) {
                    // 🟢 [指令9.4] 使用统一经济入口
                    const { canAfford, spend } = require('./economy.js');
                    const normalToBuy = Math.min(toBuy, Math.floor((state.money || 0) / cost));
                    const totalCost = cost * normalToBuy;
                    if (normalToBuy > 0 && spend(totalCost, 'auto_team_buy_normal_duck')) {
                        for (let i = 0; i < normalToBuy && onFieldCount < maxField; i++) {
                            const newDuck = new Duck(null, { type: 'normal' });
                            newDuck.buyPrice = cost;
                            newDuck.onField = true;
                            // 🟢 [批次23] 更新图鉴（normal 默认已发现，但确保存在）
                            if (!state.dex) state.dex = { discoveredTypes: ['normal'] };
                            state.ducks.push(newDuck);
                            onFieldCount++;
                        }
                    }
                }
            }
        }
    });
    
    const teamDesc = recommendation.recommended.map(r => `${r.type}×${r.count}`).join(' ');
    showMsg(`✅ 已按推荐上场：${teamDesc}`);
    saveGame();
    return true;
}

/**
 * 🟢 [一键购买推荐] 根据当前环境和资源，返回最建议买的鸭子类型
 * @param {Object} gameState - 游戏状态（可选，默认使用全局 state）
 * @param {number} density - 当前密度（可选，默认从 state 计算）
 * @returns {string|null} 推荐的鸭子类型ID，如果无法推荐则返回 null
 */
function getRecommendedDuck(gameState = null, density = null) {
    const currentState = gameState || state;
    const { CONF, isDuckUnlocked } = require('./config.js');
    
    // 获取环境状态
    const env = currentState.env || { timeOfDay: 'day', weather: 'normal', water: 'normal' };
    const unlockedDuckTypes = currentState.unlockedDuckTypes || ['normal'];
    
    // 计算密度（如果未提供）
    if (density === null) {
        const normalCount = (currentState.plants || []).filter(p => !p.isLotus).length;
        const densityCap = (currentState.levelConfig ? (currentState.levelDuckweedCap || CONF.DENSITY_CAP || 1000)
                                                     : (CONF.DENSITY_CAP || 1000));
        const LOTUS_WEIGHT = CONF.LOTUS_WEIGHT || 5;
        const lotusCount = (currentState.plants || []).filter(p => p.isLotus).length;
        const effectiveOverflow = Math.min(currentState.overflowPlants || 0, 2000);
        const visualWeightedCount = (normalCount + effectiveOverflow) + (lotusCount * LOTUS_WEIGHT);
        density = visualWeightedCount / densityCap;
        if (!isFinite(density)) density = 0;
    }
    
    // 🟢 [滞后阈值] 避免推荐抖动：使用滞后阈值
    // 密度 > 60% 推荐清道夫，直到 < 40% 才切回普通
    if (!currentState._lastRecommendedDensity) currentState._lastRecommendedDensity = 0;
    const lastDensity = currentState._lastRecommendedDensity;
    let effectiveDensity = density;
    if (lastDensity > 0.6 && density > 0.4) {
        // 如果上次推荐了清道夫，且密度还在40%以上，继续使用上次的密度值
        effectiveDensity = Math.max(density, 0.6);
    } else if (lastDensity <= 0.4 && density < 0.6) {
        // 如果上次推荐了普通，且密度还在60%以下，继续使用上次的密度值
        effectiveDensity = Math.min(density, 0.4);
    }
    currentState._lastRecommendedDensity = effectiveDensity;
    
    // 优先级 1：寒冷天气 - 推荐耐寒鸭
    if (env.weather === 'cold') {
        if (isDuckUnlocked('cold_resistant', currentState, CONF.DUCK_TYPES)) {
            return 'cold_resistant';
        }
    }
    
    // 优先级 2：防爆仓 - 密度 > 60% 推荐清道夫
    if (effectiveDensity > 0.6) {
        if (isDuckUnlocked('cleaner', currentState, CONF.DUCK_TYPES)) {
            return 'cleaner';
        }
    }
    
    // 优先级 3：夜晚 - 推荐夜行鸭或节食鸭
    if (env.timeOfDay === 'night') {
        if (isDuckUnlocked('night', currentState, CONF.DUCK_TYPES)) {
            return 'night';
        }
        if (isDuckUnlocked('diet', currentState, CONF.DUCK_TYPES)) {
            return 'diet';
        }
    }
    
    // 优先级 4：污染环境 - 推荐过滤鸭（如果有）
    if (env.water === 'polluted') {
        if (isDuckUnlocked('filter', currentState, CONF.DUCK_TYPES)) {
            return 'filter';
        }
    }
    
    // 优先级 5：资金充足时推荐高收益鸭
    const duckCost = Number(currentState.duckPrice ?? CONF.DUCK_COST ?? 5);
    if (currentState.money >= duckCost * 3) {
        if (isDuckUnlocked('golden', currentState, CONF.DUCK_TYPES)) {
            return 'golden';
        }
    }
    
    // 默认：普通鸭（确保已解锁）
    if (isDuckUnlocked('normal', currentState, CONF.DUCK_TYPES)) {
        return 'normal';
    }
    
    // 如果普通鸭都没解锁，返回第一个已解锁的鸭子
    const allTypes = Object.keys(CONF.DUCK_TYPES || {});
    for (const typeId of allTypes) {
        if (isDuckUnlocked(typeId, currentState, CONF.DUCK_TYPES)) {
            return typeId;
        }
    }
    
    return null;
}

// 🟢 [批次19] 事件系统
/**
 * 更新事件系统（每帧调用）
 */
function updateEventSystem() {
    if (state.scene !== 'playing' || state.isPausedForAd) return;
    if (!state.levelConfig || !state.levelConfig.events || !state.levelConfig.events.enabled) {
        // 如果事件系统未启用，重置事件状态
        if (state.event && state.event.active) {
            state.event.active = false;
            state.event.type = null;
            state.event.timer = 0;
        }
        return;
    }
    
    const eventConfig = state.levelConfig.events;
    const event = state.event;
    
    // 如果事件正在激活，更新计时器
    if (event.active && event.type) {
        event.timer--;
        if (event.timer <= 0) {
            // 事件结束
            endEvent(event.type);
            event.active = false;
            event.type = null;
            event.timer = 0;
            event.cooldown = getEventCooldown(eventConfig.intensity);
        }
    } else {
        // 事件冷却中
        if (event.cooldown > 0) {
            event.cooldown--;
        } else {
            // 冷却结束，尝试触发新事件
            tryTriggerEvent(eventConfig);
        }
    }
}

/**
 * 尝试触发事件
 */
function tryTriggerEvent(eventConfig) {
    const pool = eventConfig.pool || ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'];
    const intensity = eventConfig.intensity || 0.3;
    
    // 根据强度计算触发概率（每60帧检查一次）
    if (state.frameCount % 60 === 0) {
        const triggerChance = intensity * 0.01; // 例如 intensity=0.3 时，每秒 0.3% 概率
        if (Math.random() < triggerChance) {
            // 随机选择一个事件
            const eventType = pool[Math.floor(Math.random() * pool.length)];
            triggerEvent(eventType, eventConfig.intensity);
        }
    }
}

/**
 * 触发事件
 */
function triggerEvent(eventType, intensity) {
    if (state.event.active) return; // 已有事件进行中
    
    state.event.active = true;
    state.event.type = eventType;
    state.event.timer = getEventDuration(eventType, intensity);
    
    // 🟢 [事件/天气可感知化] 触发事件卡
    const { triggerEventCard } = require('./ui_weather.js');
    const eventNames = {
        'trashStorm': '🗑️ 垃圾风暴',
        'coldSnap': '❄️ 寒流来袭',
        'heatWave': '🔥 热浪',
        'marketBoom': '📈 市场繁荣',
        'inspection': '🔍 生态检查'
    };
    const eventDesc = {
        'trashStorm': '污染：收益-10% 持续20秒',
        'coldSnap': '极寒：环境惩罚+50% 持续20秒',
        'heatWave': '炎热：浮萍生长加速',
        'marketBoom': '市场繁荣：价格+20% 持续30秒',
        'inspection': '检查：需要保持环境良好'
    };
    triggerEventCard(eventType, eventDesc[eventType] || `${eventNames[eventType] || eventType}：持续${Math.floor(state.event.timer / 60)}秒`);
    
    // 显示事件提示
    showMsg(`${eventNames[eventType]} 开始！`);
    vibrate('medium');
    
    // 应用事件效果
    applyEventEffect(eventType, intensity);
}

/**
 * 结束事件
 */
function endEvent(eventType) {
    const eventNames = {
        'trashStorm': '🗑️ 垃圾风暴',
        'coldSnap': '❄️ 寒流',
        'marketBoom': '📈 市场繁荣',
        'inspection': '🔍 生态检查'
    };
    showMsg(`${eventNames[eventType]} 结束`);
    
    // 移除事件效果
    removeEventEffect(eventType);
}

/**
 * 应用事件效果
 */
function applyEventEffect(eventType, intensity) {
    switch (eventType) {
        case 'trashStorm':
            // 垃圾风暴：快速生成垃圾
            if (!state.eventTrashSpawnTimer) state.eventTrashSpawnTimer = 0;
            state.eventTrashSpawnRate = Math.floor(30 / (1 + intensity)); // 每30-60帧生成一个
            // 🟢 [环境系统] 垃圾风暴期间用雨天表现
            if (state.env) {
                state.env.weather = 'rain';
                state.env.intensity = 1.0 + intensity;
            }
            break;
            
        case 'coldSnap':
            // 寒流：临时增强寒冷效果（即使关卡本身不冷）
            state.eventColdMultiplier = 1.5 + intensity; // 1.5-2.5倍寒冷效果
            // 🟢 [环境系统] 寒流期间强制冷天 + 强度缩放
            if (state.env) {
                state.env.weather = 'cold';
                state.env.intensity = 1.0 + intensity;
                state.env.wind = true; // 🟢 [风系统] 寒流伴随寒风
            }
            break;
            
        case 'marketBoom':
            // 市场繁荣：临时提升所有产品价格
            state.eventMarketBoomMultiplier = 1.2 + (intensity * 0.3); // 1.2-1.5倍价格
            break;
            
        case 'inspection':
            // 生态检查：如果浮萍密度过高，罚款
            // 效果在事件持续期间持续检查
            // 🟢 [环境系统] 生态检查用雾霾表现（更直观）
            if (state.env) {
                state.env.weather = 'fog';
                state.env.intensity = 1.0 + intensity * 0.6;
            }
            break;
    }
}

/**
 * 移除事件效果
 */
function removeEventEffect(eventType) {
    switch (eventType) {
        case 'trashStorm':
            state.eventTrashSpawnTimer = null;
            state.eventTrashSpawnRate = null;
            // 🟢 [环境系统] 恢复天气到关卡默认值
            if (state.env && state.levelClimate) {
                if (state.levelClimate.cold) {
                    state.env.weather = 'cold';
                    state.env.wind = true; // 🟢 [风系统] 寒冷天气伴随风
                } else if (state.levelClimate.drought || state.levelClimateType === 'drought') {
                    state.env.weather = 'drought';
                    state.env.wind = true; // 🟢 [风系统] 干旱天气伴随风
                } else {
                    state.env.weather = 'normal';
                    state.env.wind = false;
                }
                state.env.intensity = 1.0;
            }
            break;
            
        case 'coldSnap':
            state.eventColdMultiplier = null;
            // 🟢 [环境系统] 恢复 env.weather 到关卡默认值
            if (state.env && state.levelClimate) {
                if (state.levelClimate.cold) {
                    state.env.weather = 'cold';
                    state.env.wind = true; // 🟢 [风系统] 寒冷天气伴随风
                } else if (state.levelClimate.drought || state.levelClimateType === 'drought') {
                    state.env.weather = 'drought';
                    state.env.wind = true; // 🟢 [风系统] 干旱天气伴随风
                } else {
                    state.env.weather = 'normal';
                    state.env.wind = false;
                }
                state.env.intensity = 1.0;
            }
            break;
            
        case 'marketBoom':
            state.eventMarketBoomMultiplier = null;
            break;
            
        case 'inspection':
            // 检查结束，不保留状态
            // 🟢 [环境系统] 恢复天气到关卡默认值
            if (state.env && state.levelClimate) {
                if (state.levelClimate.cold) {
                    state.env.weather = 'cold';
                    state.env.wind = true; // 🟢 [风系统] 寒冷天气伴随风
                } else if (state.levelClimate.drought || state.levelClimateType === 'drought') {
                    state.env.weather = 'drought';
                    state.env.wind = true; // 🟢 [风系统] 干旱天气伴随风
                } else {
                    state.env.weather = 'normal';
                    state.env.wind = false;
                }
                state.env.intensity = 1.0;
            }
            break;
    }
}

/**
 * 获取事件持续时间（帧数）
 */
function getEventDuration(eventType, intensity) {
    const baseDurations = {
        'trashStorm': 1800,    // 30秒
        'coldSnap': 1200,      // 20秒
        'marketBoom': 2400,     // 40秒
        'inspection': 1800      // 30秒
    };
    const base = baseDurations[eventType] || 1800;
    // 强度越高，持续时间可能稍长
    return Math.floor(base * (1 + intensity * 0.2));
}

/**
 * 获取事件冷却时间（帧数）
 */
function getEventCooldown(intensity) {
    // 强度越高，冷却越短（更频繁的事件）
    const baseCooldown = 3600; // 60秒
    return Math.floor(baseCooldown * (1 - intensity * 0.5)); // 0.3强度时约42秒冷却
}

/**
 * 处理事件持续效果（每帧调用）
 */
function processEventEffects() {
    if (!state.event || !state.event.active || !state.event.type) return;
    
    const eventType = state.event.type;
    const intensity = state.levelConfig?.events?.intensity || 0.3;
    
    switch (eventType) {
        case 'trashStorm':
            // 垃圾风暴：持续生成垃圾
            if (state.eventTrashSpawnRate) {
                state.eventTrashSpawnTimer = (state.eventTrashSpawnTimer || 0) + 1;
                if (state.eventTrashSpawnTimer >= state.eventTrashSpawnRate) {
                    state.eventTrashSpawnTimer = 0;
                    // 生成垃圾
                    if (state.drifters) {
                        state.drifters.push(new Drifter('trash'));
                    }
                }
            }
            break;
            
        case 'coldSnap':
            // 寒流效果已在 getEnvMultiplier 中处理
            break;
            
        case 'marketBoom':
            // 市场繁荣效果在 sellAllProducts 等函数中处理
            break;
            
        case 'inspection':
            // 生态检查：每秒检查一次密度，如果过高则罚款
            if (state.frameCount % 60 === 0) {
                const cap = state.levelDuckweedCap || CONF.DENSITY_CAP || 200;
                const count = state.plants.length;
                const density = count / cap;
                
                if (density >= 1.0) { // 🟢 罚款阈值改为100%：从0.8改为1.0
                    // 🟢 [指令9.4] 使用统一经济入口
                    const { spend } = require('./economy.js');
                    const fine = Math.floor(5 + intensity * 10); // 5-8金币罚款
                    if (spend(fine, 'inspection_fine')) {
                        spawnFloatText(`检查罚款 -${fine}`, screenWidth/2, screenHeight/2 - 50, 30, 'red');
                        vibrate('medium');
                    }
                }
            }
            break;
    }
}

// 🟢 [批次24] 获取当前周键（YYYY-WW 格式）
function getWeeklyKey() {
    const now = new Date();
    const year = now.getFullYear();
    const startOfYear = new Date(year, 0, 1);
    const days = Math.floor((now - startOfYear) / (24 * 60 * 60 * 1000));
    const week = Math.floor(days / 7) + 1;
    return `${year}-W${String(week).padStart(2, '0')}`;
}

// 🟢 [批次24] 计算关卡评分
function calculateLevelScore() {
    if (!state.levelStats || !state.levelConfig) {
        return { score: 0, details: {} };
    }
    
    const stats = state.levelStats;
    const levelId = state.levelConfig.id || 1;
    
    // 1. 通关剩余金币（越多越好）
    const remainingMoney = state.money - (stats.startMoney || 0);
    const moneyScore = Math.max(0, remainingMoney * 0.1); // 每1金币 = 0.1分
    
    // 2. 用时（越短越好：score += max(0, 300 - timeSec)）
    const timeFrames = (state.frameCount || 0) - (stats.startTime || 0);
    const timeSec = Math.floor(timeFrames / 60);
    const timeScore = Math.max(0, 300 - timeSec); // 最多300秒，超过后不再加分
    
    // 3. 水质污染罚款次数（越少越好：扣分）
    const fineCount = stats.overflowFines || 0;
    const finePenalty = fineCount * 5; // 每次罚款扣5分
    
    // 4. 卖鸭次数（适度加分，但设上限，避免刷）
    const sellCount = stats.sellDuckCount || 0;
    const sellScore = Math.min(20, sellCount * 2); // 每次卖鸭+2分，最多20分
    
    // 5. 阵容多样性（用到的鸭类型数：>=3 加分）
    let diversityScore = 0;
    let usedTypes = stats.usedDuckTypes || [];
    // 确保是数组
    if (!Array.isArray(usedTypes)) {
        usedTypes = [];
    }
    const typeCount = usedTypes.length;
    if (typeCount >= 3) {
        diversityScore = (typeCount - 2) * 10; // 3种+10分，4种+20分，以此类推
    }
    
    // 总分
    const totalScore = Math.max(0, moneyScore + timeScore - finePenalty + sellScore + diversityScore);
    
    return {
        score: Math.floor(totalScore),
        details: {
            moneyScore: Math.floor(moneyScore),
            timeScore: Math.floor(timeScore),
            finePenalty: finePenalty,
            sellScore: Math.floor(sellScore),
            diversityScore: diversityScore,
            timeSec: timeSec,
            remainingMoney: remainingMoney,
            fineCount: fineCount,
            sellCount: sellCount,
            typeCount: typeCount
        }
    };
}

// 🟢 [批次24] 计算并保存评分
function calculateAndSaveScore() {
    if (!state.levelConfig || !state.levelStats) return;
    
    const levelId = state.levelConfig.id || 1;
    const scoreResult = calculateLevelScore();
    const score = scoreResult.score;
    const details = scoreResult.details;
    
    // 初始化 records
    if (!state.records) {
        state.records = {
            weeklyKey: null,
            byLevel: {},
            topRuns: []
        };
    }
    
    // 检查周切换
    const currentWeeklyKey = getWeeklyKey();
    if (state.records.weeklyKey !== currentWeeklyKey) {
        // 周切换：保留历史 best，重置 topRuns
        state.records.weeklyKey = currentWeeklyKey;
        state.records.topRuns = [];
    }
    
    // 计算用时（秒）
    const timeSec = details.timeSec || 0;
    const finalMoney = state.money;
    const date = Date.now();
    
    // 更新关卡最佳记录
    const levelRecord = state.records.byLevel[levelId] || {};
    let isNewRecord = false;
    
    if (!levelRecord.bestScore || score > levelRecord.bestScore) {
        levelRecord.bestScore = score;
        isNewRecord = true;
    }
    if (!levelRecord.bestTime || timeSec < levelRecord.bestTime) {
        levelRecord.bestTime = timeSec;
        isNewRecord = true;
    }
    if (!levelRecord.bestMoney || finalMoney > levelRecord.bestMoney) {
        levelRecord.bestMoney = finalMoney;
        isNewRecord = true;
    }
    levelRecord.date = date;
    state.records.byLevel[levelId] = levelRecord;
    
    // 添加到 topRuns（最多50条）
    state.records.topRuns.push({
        levelId: levelId,
        score: score,
        time: timeSec,
        money: finalMoney,
        date: date
    });
    // 按分数降序排序
    state.records.topRuns.sort((a, b) => b.score - a.score);
    // 只保留前50条
    if (state.records.topRuns.length > 50) {
        state.records.topRuns = state.records.topRuns.slice(0, 50);
    }
    
    // 保存评分结果到 state，供 UI 显示
    state.lastLevelScore = {
        score: score,
        details: details,
        isNewRecord: isNewRecord,
        levelId: levelId
    };
    
    console.log(`[评分系统] 关卡 ${levelId} 评分: ${score} (${isNewRecord ? '新纪录' : '未破纪录'})`);
}

// 🟢 [批次E] 鸭棚扩建：查询/升级
function getBarnUpgradeInfo() {
    const upgrades = CONF.BARN_UPGRADES || [];
    const lvl = Math.max(1, Math.min(6, Number(state.barnLevel) || 1));
    const cur = upgrades.find(u => u.level === lvl) || upgrades[0] || null;
    const next = upgrades.find(u => u.level === lvl + 1) || null;
    return { level: lvl, current: cur, next };
}

function upgradeBarn() {
    const info = getBarnUpgradeInfo();
    if (!info.next) {
        showMsg("✅ 鸭棚已满级");
        return false;
    }
    const cost = Number(info.next.price) || 0;
    if (state.money < cost) {
        showMsg("💰 资金不足，无法扩建");
        return false;
    }
    // 🟢 [指令9.4] 使用统一经济入口
    const { spend } = require('./economy.js');
    if (!spend(cost, 'upgrade_barn')) {
        return false;
    }
    state.barnLevel = info.next.level;
    applyBarnEffects();
    showMsg(`🏠 鸭棚扩建到 Lv${state.barnLevel}！`);
    // 🟢 [批次3] 鸭棚升级：提示本次新增解锁鸭
    syncUnlockedDucksAndToast('barn');
    saveGame();
    return true;
}

// ===============================
// Dev Autoplay Bot (Full Version)
// ===============================
class DevBot {
  constructor(stateRef) {
    this.state = stateRef;
    this.tick = 0;
    this.running = false;
    this.runStartFrame = 0;
    this._metaSnapshot = null;

    // 标记：bot 激活（用于禁止存档/禁止 meta 奖励）
    this.state._devBotActive = true;

    this.report = {
      startedAt: new Date().toISOString(),
      runs: 0,
      wins: 0,
      fails: 0,
      maxLevel: 0,
      avgLevel: 0,
      failReasons: {},
      levelFailCount: {},
      lastLevel: 0,
    };
  }

  _cloneMeta() {
    // meta 层：不动、不存档，所以这里快照并在每局后回滚
    const snapshot = {
      meta: this.state.meta || null,
      records: this.state.records || null,
      unlockedDuckTypes: this.state.unlockedDuckTypes || null,
      ownedDucks: this.state.ownedDucks || null,
      fieldDuckIds: this.state.fieldDuckIds || null,
      barnLevel: this.state.barnLevel || null,
      inventory: this.state.inventory || null,
      equipment: this.state.equipment || null,
      permanent: this.state.permanent || null,
      warehouse: this.state.warehouse || null,
      settings: this.state.settings || null,
      playerName: this.state.playerName || null,
      avatarUrl: this.state.avatarUrl || null,
    };
    try {
      return JSON.parse(JSON.stringify(snapshot));
    } catch (e) {
      return snapshot;
    }
  }

  _restoreMeta(snapshot) {
    if (!snapshot) return;
    this.state.meta = snapshot.meta;
    this.state.records = snapshot.records;
    this.state.unlockedDuckTypes = snapshot.unlockedDuckTypes;
    this.state.ownedDucks = snapshot.ownedDucks;
    this.state.fieldDuckIds = snapshot.fieldDuckIds;
    this.state.barnLevel = snapshot.barnLevel;
    this.state.inventory = snapshot.inventory;
    this.state.equipment = snapshot.equipment;
    this.state.permanent = snapshot.permanent;
    this.state.warehouse = snapshot.warehouse;
    this.state.settings = snapshot.settings;
    this.state.playerName = snapshot.playerName;
    this.state.avatarUrl = snapshot.avatarUrl;
  }

  _getLevelNumber() {
    // 关卡 id 优先，其次 levelIndex+1
    const id = Number(this.state.levelConfig?.id);
    if (Number.isFinite(id) && id > 0) return Math.floor(id);
    const idx = Number(this.state.levelIndex ?? 0);
    return Math.max(1, Math.floor(idx) + 1);
  }

  _isRunEnded() {
    // 胜利 or 破产 or 超时（软失败）
    if (this.state.levelWon) return { ended: true, result: 'win' };
    if (this.state.isGameOver || (this.state.money < 0)) return { ended: true, result: 'fail', reason: 'bankrupt' };

    const durS = Number(this.state.levelConfig?.durationS ?? this.state.levelConfig?.duration_s ?? 210);
    const durFrames = (Number.isFinite(durS) ? durS : 210) * 60;
    if ((this.state.levelTimer || 0) > durFrames + 30 && !checkWin(this.state)) {
      return { ended: true, result: 'fail', reason: 'timeout' };
    }
    return { ended: false };
  }

  _pickDuckType() {
    // 用推荐逻辑 + 一点随机扰动（更像真人）
    try {
      const density = (this.state.densityHistory && this.state.densityHistory.length > 0)
        ? (this.state.densityHistory[this.state.densityHistory.length - 1]?.density ?? null)
        : null;
      const rec = getRecommendedDuck(this.state, density);
      if (rec && Math.random() < 0.75) return rec;
    } catch (e) {}

    // fallback：随机选一只已解锁鸭
    const allTypes = Object.keys(CONF.DUCK_TYPES || {});
    const unlocked = allTypes.filter(t => isDuckUnlocked(t, this.state, CONF.DUCK_TYPES));
    if (unlocked.length === 0) return 'normal';
    return unlocked[Math.floor(Math.random() * unlocked.length)];
  }

  tryPreActions() {
    // 1) 有概率卖掉鸭棚中的可卖鸭（模拟整理阵容）
    if (this.state.ducks && this.state.ducks.length > 4 && Math.random() < 0.25) {
      for (let i = 0; i < this.state.ducks.length; i++) {
        const d = this.state.ducks[i];
        if (d && !d.onField && canSellDuck(d)) {
          sellDuck(i);
          return;
        }
      }
    }

    // 2) 买鸭（不一定最优）
    if (Math.random() < 0.65) {
      const type = this._pickDuckType();
      buyDuck(type);
    }
  }

  onRunEnd(endInfo) {
    this.report.runs++;
    const lvl = this._getLevelNumber();
    this.report.lastLevel = lvl;
    this.report.maxLevel = Math.max(this.report.maxLevel, lvl);
    this.report.avgLevel = ((this.report.avgLevel * (this.report.runs - 1)) + lvl) / this.report.runs;

    if (endInfo.result === 'win') {
      this.report.wins++;
    } else {
      this.report.fails++;
      const reason = endInfo.reason || 'unknown';
      this.report.failReasons[reason] = (this.report.failReasons[reason] || 0) + 1;
      this.report.levelFailCount[String(lvl)] = (this.report.levelFailCount[String(lvl)] || 0) + 1;
    }

    // 回滚 meta（不污染真实进度）
    if (DEV_BOT_SANDBOX_NO_SAVE && this._metaSnapshot) {
      this._restoreMeta(this._metaSnapshot);
    }

    // 中间报告
    if (this.report.runs % DEV_BOT_EXPORT_EVERY === 0) {
      console.log("=== DEV BOT REPORT (INTERIM) ===");
      console.log(JSON.stringify(this.report, null, 2));
      this.exportReport(true);
    }

    // 最终报告
    if (this.report.runs >= DEV_BOT_MAX_RUNS) {
      this.exportReport(false);
    }
  }

  exportReport(isInterim = false) {
    this.report.finishedAt = new Date().toISOString();
    this.report.interim = !!isInterim;

    const jsonStr = JSON.stringify(this.report, null, 2);

    // WeChat Mini Game: 写入用户目录
    try {
      if (typeof wx !== 'undefined' && wx.getFileSystemManager) {
        const fs = wx.getFileSystemManager();
        const base = (wx.env && wx.env.USER_DATA_PATH) ? wx.env.USER_DATA_PATH : '';
        const filePath = `${base}/bot_report.json`;
        fs.writeFile({
          filePath,
          data: jsonStr,
          encoding: 'utf8',
          success: () => console.log(`[DEV_BOT] wrote ${filePath}`),
          fail: (e) => console.warn('[DEV_BOT] writeFile fail', e),
        });
        return;
      }
    } catch (e) {
      // ignore
    }

    // Browser: download
    try {
      if (typeof Blob !== 'undefined' && typeof document !== 'undefined') {
        const blob = new Blob([jsonStr], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "bot_report.json";
        a.click();
        return;
      }
    } catch (e) {
      // ignore
    }

    // Fallback: console
    console.log("=== DEV BOT REPORT ===");
    console.log(jsonStr);
  }

  step() {
    if (!DEV_AUTOPLAY) return;
    if (this.report.runs >= DEV_BOT_MAX_RUNS) return;

    // 初始化 meta 快照（只做一次）
    if (!this._metaSnapshot && DEV_BOT_SANDBOX_NO_SAVE) {
      this._metaSnapshot = this._cloneMeta();
    }

    this.tick++;
    if (this.tick % DEV_BOT_TICK_INTERVAL !== 0) return;

    // 只在 playing 场景工作
    if (this.state.scene !== 'playing') return;

    // run start
    if (!this.running) {
      this.running = true;
      this.runStartFrame = this.state.frameCount || 0;
      this.tryPreActions();
      return;
    }

    // run ended?
    const endInfo = this._isRunEnded();
    if (endInfo.ended) {
      this.onRunEnd(endInfo);
      this.running = false;

      // 下一局：默认推进关卡索引（不落盘）
      const LEVELS_FRESH = getLevelsFresh();
      const curIdx = Number(this.state.levelIndex ?? 0);
      const nextIdx = (LEVELS_FRESH && LEVELS_FRESH.length > 0)
        ? Math.min(LEVELS_FRESH.length - 1, curIdx + 1)
        : curIdx;
      startLevel(nextIdx);
      return;
    }

    // run ongoing actions
    this.tryPreActions();
  }
}

/**
 * 🎨 [深度UI优化] 智能情报系统 - 推送消息到情报带
 * @param {string} text - 消息文本
 * @param {string} type - 消息类型: 'critical' | 'money' | 'env' | 'info'
 * @param {number} duration - 显示时长（帧数，默认根据优先级自动计算）
 */
function pushTicker(text, type = 'info', duration = null) {
    if (!state.ticker) {
        state.ticker = {
            messages: [],
            current: null,
            timer: 0,
            history: []
        };
    }
    
    // 优先级映射
    const priorities = {
        'critical': 10,  // 红色，最高优先级
        'money': 5,      // 黄色，高优先级
        'env': 3,        // 蓝色，中优先级
        'info': 1        // 白色，低优先级
    };
    
    const priority = priorities[type] || 1;
    
    // 默认显示时长（根据优先级）
    if (duration === null) {
        duration = priority >= 10 ? 180 : (priority >= 5 ? 120 : (priority >= 3 ? 90 : 60)); // 3秒/2秒/1.5秒/1秒
    }
    
    const message = {
        text,
        type,
        priority,
        time: state.frameCount || 0,
        duration
    };
    
    // 高优先级消息直接替换当前消息
    if (priority >= 5 && state.ticker.current) {
        // 将当前消息移回队列（如果优先级较低）
        if (state.ticker.current.priority < priority) {
            state.ticker.messages.unshift(state.ticker.current);
        }
        state.ticker.current = message;
        state.ticker.timer = 0;
    } else {
        // 低优先级消息进入队列
        state.ticker.messages.push(message);
    }
    
    // 如果当前没有消息，立即显示
    if (!state.ticker.current && state.ticker.messages.length > 0) {
        // 按优先级排序队列
        state.ticker.messages.sort((a, b) => b.priority - a.priority);
        state.ticker.current = state.ticker.messages.shift();
        state.ticker.timer = 0;
    }
}

/**
 * 🌿 [生态平衡系统] 获取生态状态
 * 每秒计算一次生态密度并更新状态
 * @returns {Object} { status: 'scarcity'|'balanced'|'polluted', density: number }
 */
function getEcologicalStatus() {
    if (!state.plants || !state.levelDuckweedCap) {
        return { status: 'balanced', density: 0.5 };
    }
    
    // 计算生态密度
    const totalPlants = state.plants.length + (state.overflowPlants || 0);
    const density = totalPlants / (state.levelDuckweedCap || 200);
    
    // 更新 state 中的生态状态（用于 UI 显示）
    state.ecoDensity = Math.max(0, Math.min(1, density));
    
    let status = 'normal';
    if (density < 0.15) {
        status = 'scarcity'; // 贫瘠
    } else if (density > 0.85) {
        status = 'polluted'; // 富营养化
    }
    
    state.ecoStatus = status;
    
    return { status, density };
}

/**
 * 🎨 [深度UI优化] 更新情报系统
 */
function updateTicker() {
    if (!state.ticker) return;
    
    // 如果当前有消息，更新计时器
    if (state.ticker.current) {
        state.ticker.timer++;
        
        // 如果超过显示时长，切换到下一条消息
        if (state.ticker.timer >= state.ticker.current.duration) {
            // 保存到历史记录（最多保留10条）
            state.ticker.history.push(state.ticker.current);
            if (state.ticker.history.length > 10) {
                state.ticker.history.shift();
            }
            
            // 从队列中取下一条消息
            if (state.ticker.messages.length > 0) {
                // 按优先级排序
                state.ticker.messages.sort((a, b) => b.priority - a.priority);
                state.ticker.current = state.ticker.messages.shift();
                state.ticker.timer = 0;
            } else {
                state.ticker.current = null;
                state.ticker.timer = 0;
            }
        }
    } else if (state.ticker.messages.length > 0) {
        // 如果当前没有消息，从队列中取一条
        state.ticker.messages.sort((a, b) => b.priority - a.priority);
        state.ticker.current = state.ticker.messages.shift();
        state.ticker.timer = 0;
    }
}

module.exports = {
    DUCK_UNLOCK_TIPS,
    loadCloudConfig, initLevel, loadSave, saveGame, resetGame, hardReset,
    uploadScore, fetchRank, checkLevelUp, checkLevelComplete, buyItem, checkCut,
    sellRoastDucks, doLogin, syncToGlobalRank, updateEcosystem,
    openFeedback, openGameClub,
    sellAllProducts, dismissDog, sellItem, initLevel,
    getRecommendedDuck, // 🟢 [一键购买推荐] 推荐鸭子类型
    getDuckPrice, // 🟢 [价格系统] 计算鸭子动态价格
    getGrowthPriceMultiplier, // 🟢 [价格系统] 根据成长值计算价格倍率
    useItem, toggleEquip, checkEmergency, triggerMonsterDrop,
    initAds, showRescueAd, showNightSkipAd, checkEcologicalCrisis,
    // 🟢 [新增] 生鲜损耗 & 动态行情
    updateDecaySystem, updateMarketSystem, getPerishableCount,
    DECAY_INTERVAL, MARKET_INTERVAL,
    // 🐕 [新增] 狗狗系统
    interactWithDog, updateCutscene,
    // 🟢 [鸭棚系统] 鸭子出战/回棚方法
    moveDuckToField, moveDuckToBarn,
    // 🟢 [批次E] 鸭棚扩建
    getBarnUpgradeInfo, upgradeBarn,
    // 🟢 [生命值系统] 鸭棚后勤与医生逻辑
    updateBarnLogic, updateBarnManager, updateMedicLogic, calculateBarnMaintenanceCost,
    // 🟢 [维护费抵债] 抵债函数
    liquidateWarehouseForMaintenance, liquidateDucksForMaintenance,
    // 🟢 [鸭棚容量限制] 容量计算函数
    getBarnCapacity, getBarnDuckCount,
    // 🟢 [一键管理] 鸭子管理函数
    restAllTiredDucks, deployHealthyDucks,
    // 🟢 [卖鸭系统] 卖出鸭子方法
    sellDuck,
    // 🟢 [DEV Bot] 允许调用的唯一动作
    buyDuck,
    startLevel,
    // 🟢 [唯一真理函数] 判断鸭子是否可以卖出
    canSellDuck,
    // 🟢 [已删除] 研究升级系统已移除
    // 🟢 [批次11] 关卡完成检查
    applyLevelConfig,
    // 🟢 [修复] 进入下一关
    gotoNextLevel,
    // 🟢 [任务⑨] 统一过关判定和处理
    checkWin,
    // 📱 [智能急单系统] 检查并触发急单
    checkFlashOrderTrigger,
    onLevelWin,
    // 🟢 [修复套利] 统一失败入口
    checkFail,
    enterLevel,
    saveProgress,
    // 🟢 [批次22] 配队推荐和一键配队
    recommendTeam,
    // 🌿 [生态平衡系统] 生态状态检测
    getEcologicalStatus,
    autoTeamSetup,
    // 🟢 [批次23] 任务系统
    generateDailyQuests,
    updateQuestProgress,
    checkQuestOnLevelComplete,
    // 🟢 [批次16] 每日种子（用于任务生成）
    getDailySeed,
    mulberry32,
    // 🟢 [批次19] 事件系统
    updateEventSystem,
    processEventEffects,
    // 🟢 [批次24] 关卡评分与本地榜单
    calculateLevelScore,
    calculateAndSaveScore,
    getWeeklyKey,
    // 🟢 [池塘状态效果] 应用环境状态效果
    applyPondStateEffects,
    // 🟢 [稳定性] 清理登录按钮（避免 view parent not found）
    destroyLoginButton,
    // 🎨 [深度UI优化] 智能情报系统
    pushTicker,
    updateTicker
};
