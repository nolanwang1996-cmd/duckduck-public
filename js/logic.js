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

let userInfoBtn = null;
let lastUploadTime = 0; 
let isSaving = false; 
let pendingSave = false;
let isConfigLoading = true; 

// 🟢 [新增] 生鲜损耗 & 动态行情 常量
const DECAY_INTERVAL = 900;    // 腐烂周期：15秒 (15 * 60帧)
const DECAY_RATE = 0.10;       // 腐烂率：10%
const MARKET_INTERVAL = 2700;  // 行情刷新周期：45秒 (45 * 60帧)
const MARKET_HINT_TIME = 600;  // 预告时间：刷新前10秒 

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

    // toast：只提示“本次触发点”新增解锁的鸭（value 精确等于当前）
    if (reason === 'level') {
        const lvl = getCurrentLevelNumber(state);
        if (state._unlockToastLevel === lvl) return;
        state._unlockToastLevel = lvl;
        Object.keys(types).forEach((id) => {
            const u = types[id]?.unlock;
            if (u && u.type === 'level' && Number(u.value) === lvl && isDuckUnlocked(id, state, types)) {
                showMsg(`🎉 解锁新鸭子：${types[id]?.name || id}`);
            }
        });
    } else if (reason === 'barn') {
        const barnLv = Math.max(1, Math.floor(Number(state.barnLevel) || 1));
        if (state._unlockToastBarn === barnLv) return;
        state._unlockToastBarn = barnLv;
        Object.keys(types).forEach((id) => {
            const u = types[id]?.unlock;
            if (u && u.type === 'barn' && Number(u.value) === barnLv && isDuckUnlocked(id, state, types)) {
                showMsg(`🎉 解锁新鸭子：${types[id]?.name || id}`);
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

// 📺 广告实例
let videoAdRescue = null;
let videoAdNight = null;

// 📺 广告回调句柄
const rescueAdHandler = (res) => {
    if (res && res.isEnded) {
        if (state.adContext === 'extinct') {
            spawnPlants(60);
            state.sunlight = 50;
            // 🟢 [出战限制] 只影响在水面的鸭子
            state.ducks.forEach(d => { if (d.onField) { d.energy = 100; d.isSick = false; } });
            showMsg("✅ 生态重建完成 (60株)！");
        } else if (state.adContext === 'flood') {
            state.plants = state.plants.filter(() => Math.random() > 0.6); 
            state.overflowPlants = 0;
            state.sunlight = 50;
            // 🟢 [出战限制] 只影响在水面的鸭子
            state.ducks.forEach(d => { if (d.onField) d.overeatVal = 0; });
            // 🟢 [鸭棚系统] 所有新获得的鸭子默认在鸭棚
            state.ducks.push(new Duck(null, { type: 'normal' })); // 🟢 [修复] 使用 normal 类型
            state.ducks.push(new Duck(null, { type: 'normal' })); // 🟢 [修复] 使用 normal 类型
            showMsg("✅ 疏通成功 (剩40%) + 🦆x2");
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

    if (userInfoBtn) {
        userInfoBtn.destroy();
        userInfoBtn = null;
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

function openGameClub() { if (wx.createPageManager) { const pageManager = wx.createPageManager(); const openLink = "-SSEykJvFV3pORt5kTNpS5iRPmKyWrWDilFxmabLAwwzn1JqqN1bhBh_-_LqzRUrh_8hg0I3MIOiMonTRIU7ja-2J7xDFkYmKVErLe-Wy0A9PU0vo7QJw661nTcWN-YH7tM6XLOqPW-Al3fc6DKRjDZxTb5qqBxwOYMOLSNTVvVTvPDOkLNSTT-1JAsfQS1kXPSIy4zhMSOSwlsgztO8obkoU58UWmvktVIUias-CScNxDkGnsd6u74B-668Thr1E2-83780i4zbv7nrayzE9izbqwZ45ZnucdVARAn2pD-6nXlGwUQMb7UTFx3vcXVdlOwywoQqLqAR7yq26NWcbQ"; pageManager.load({ openlink: openLink }).then((res) => { pageManager.show(); }).catch((err) => { wx.showModal({ title: '提示', content: '无法打开游戏圈', showCancel: false }); }); } else { wx.showToast({ title: '微信版本过低', icon: 'none' }); } }
function openFeedback() { if (!state.avatarUrl) { doLogin(null, () => openFeedback()); return; } wx.showModal({ title: '✍️ 意见反馈', content: '', editable: true, placeholderText: '遇到Bug或有建议？', confirmText: '提交', success: (res) => { if (res.confirm && res.content) submitFeedbackToCloud(res.content); } }); }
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
    if (state.levelIndex >= LEVELS_FRESH.length) {
        state.levelIndex = LEVELS_FRESH.length - 1;
    }
    
    // 从 LEVELS_FRESH 获取关卡配置
    const levelConfig = LEVELS_FRESH[state.levelIndex];
    if (!levelConfig) {
        console.error(`[关卡系统] 关卡索引 ${state.levelIndex} 无效`);
        return;
    }
    
    // 应用关卡配置（会设置 state.levelConfig, state.level, state.levelInfo 等）
    applyLevelConfig(levelConfig);
    
    // 🟢 [统一关卡系统] state.levelInfo 从 levelConfig 构建
    state.levelInfo = {
        name: levelConfig.name || `关卡 ${levelConfig.id}`,
        title: levelConfig.name || `关卡 ${levelConfig.id}`,
        story: levelConfig.story || null,
        storyTitle: levelConfig.storyTitle || null,
        subGoal: levelConfig.subGoal || null,
        target: levelConfig.moneyTarget || 50
    };
    
    // 🟢 [指令9.3] 生成订单（每关刷新）
    const { generateOrders } = require('./orders.js');
    state.orders = generateOrders(levelConfig, { env: state.env });
    
    CONF.TARGET_MONEY = Number.MAX_SAFE_INTEGER; 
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
            let savedUnlockedDuckTypes = data.unlockedDuckTypes || ['normal', 'cleaner'];
            
            state.level = loadedLevel;
            state.maxMoney = data.maxMoney || 0;
            state.hasDog = (data.hasDog === true); state.hasBarrier = (data.hasBarrier === true);
            state.overflowPlants = data.overflow || 0;
            if (data.settings) state.settings = data.settings;
        // 🟢 [批次15] 恢复游戏模式和关卡索引
        state.gameMode = data.gameMode || 'campaign';
        state.levelIndex = data.levelIndex !== undefined ? data.levelIndex : (loadedLevel - 1);
        // 🟢 [修复] 恢复鸭子购买价格（兼容旧存档）
        state.duckBuyPrice = data.duckBuyPrice || {};
            // 🟢 [批次18] 恢复研究系统
            if (data.meta) {
                state.meta = data.meta;
            } else {
                // 初始化默认值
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
                state.dex = { discoveredTypes: ['normal', 'cleaner'] };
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
            // 🟢 [批次24] 恢复关卡评分与本地榜单
            if (data.records) {
                state.records = data.records || {
                    weeklyKey: null,
                    byLevel: {},
                    topRuns: []
                };
                
                // 🟢 [鸭子资产持久化] 恢复资产池和上场列表
                state.ownedDucks = data.ownedDucks || [];
                state.fieldDuckIds = data.fieldDuckIds || [];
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
                        if (state.inventory.fish_fry === undefined) state.inventory.fish_fry = 0;
                    } else {
                        state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0, fish_fry: 0 };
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
                    if (state.inventory.fish_fry === undefined) state.inventory.fish_fry = 0;
                } else {
                    state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0, fish_fry: 0 };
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
            
            // 🟢 [修复] 确保加载存档后也有初始鸭子（如果存档中没有鸭子数据）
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
        } else {
            state.money = CONF.INIT_MONEY; state.level = 1; spawnPlants(40);
            // 🟢 [修复] 新游戏时也创建初始鸭子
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
        // 🟢 [修复] 异常时也创建初始鸭子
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
    if (state.money === undefined || isNaN(state.money)) return;
    
    // 队列式存档：若正在保存，设置待保存标记并返回
    if (isSaving) {
        pendingSave = true;
        return;
    }
    
    state.maxMoney = Math.max(state.maxMoney, state.money);
    let now = Date.now();
    if (state.maxMoney > 0 && now - lastUploadTime > 60000) { uploadScore(false); lastUploadTime = now; }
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
        unlockedDuckTypes: state.unlockedDuckTypes || ['normal', 'cleaner'],
        // 🟢 [批次15] 游戏模式
        gameMode: state.gameMode || 'campaign',
        levelIndex: state.levelIndex || 0,
        // 🟢 [修复] 鸭子购买价格（兼容旧存档）
        duckBuyPrice: state.duckBuyPrice || {},
        // 🟢 [批次18] 研究系统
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
        dex: state.dex || { discoveredTypes: ['normal', 'cleaner'] },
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
        fieldDuckIds: state.fieldDuckIds || []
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
    const baseMoneyStart = levelConfig.moneyStart || CONF.INIT_MONEY;
    const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10; // 每级 +10
    state.money = baseMoneyStart + upgradeBonus;
    
    // 🟢 [批次18] 设置浮萍参数（考虑升级加成）
    state.levelDuckweedStart = levelConfig.duckweedStart || 30;
    const baseCap = levelConfig.duckweedCap || 200;
    const capUpgrade = (state.meta?.upgrades?.duckweedCap || 0) * 50; // 每级 +50 上限
    state.levelDuckweedCap = baseCap + capUpgrade;
    state.levelDuckweedGrowthPerSec = levelConfig.duckweedGrowthPerSec || 0.5;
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
    
    // 🟢 [环境系统] 构建统一环境状态 env
    if (!state.env) {
        state.env = {
            timeOfDay: 'day',
            weather: 'normal',
            water: 'normal',
            intensity: 1.0
        };
    }
    
    // 从关卡配置和环境状态构建 env
    state.env.timeOfDay = state.isNight ? 'night' : 'day';
    state.env.weather = 'normal';
    if (state.levelClimate?.cold) {
        state.env.weather = 'cold';
    } else if (state.event?.type === 'heat' || state.event?.type === 'heatWave') {
        state.env.weather = 'heat';
    }
    // TODO: 后续可以添加 fog 天气
    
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
    if (state.env && state.levelClimate) {
        if (state.levelClimate.cold) {
            state.env.weather = 'cold';
        } else {
            state.env.weather = 'normal';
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
    state.levelUnlockDucks = levelConfig.unlockDucks || ['normal', 'cleaner'];
    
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
    state.level = levelConfig.id || 1;  // 保持 render.js 里 state.level===4 之类逻辑仍可用
    
    // 🟢 [统一关卡系统] 确保 state.levelInfo 也从 levelConfig 构建
    if (!state.levelInfo) {
        state.levelInfo = {
            name: levelConfig.name || `关卡 ${levelConfig.id}`,
            title: levelConfig.name || `关卡 ${levelConfig.id}`,
            story: levelConfig.story || null,
            storyTitle: levelConfig.storyTitle || null,
            subGoal: levelConfig.subGoal || null,
            target: levelConfig.moneyTarget || 50
        };
    }
    
    // 🟢 [修复] 天气是否生效的强校验（调试用）
    console.log("LEVEL", levelConfig.id, state.levelClimate, levelConfig.events);
    console.log(`[关卡配置] Level ${levelConfig.id}: cold=${state.levelClimate?.cold}, nightCycle=${state.levelClimate?.nightCycle}, nightRatio=${state.levelClimate?.nightRatio}, cap=${state.levelDuckweedCap}, growth=${state.levelDuckweedGrowthPerSec}, fine=${state.levelOverflowFinePerSec}, target=${CONF.TARGET_MONEY}`);
    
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
    state.levelStats.startMoney = state.money;

    // 🟢 [批次3] 进入新关卡：按 ducks.json unlock 同步并提示
    syncUnlockedDucksAndToast('level');
}

/**
 * 🟢 [批次11] 重置游戏（使用关卡系统）
 */
function resetGame() { 
    let oldMax = state.maxMoney;
    
    // 🟢 [批次11] 关卡系统初始化
    state.levelIndex = 0;
    state.levelTimer = 0;
    state.isLevelClear = false;
    state.isGameOver = false;
    
    // 🟢 [批次15] 初始化游戏模式
    if (!state.gameMode) {
        state.gameMode = 'campaign';
    }
    
    // 🟢 [批次14.4] 初始化解锁的鸭子类型（如果不存在）
    if (!state.unlockedDuckTypes) {
        state.unlockedDuckTypes = ['normal', 'cleaner'];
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
        }
    }
    
    // 应用关卡配置
    if (selectedLevel) {
        applyLevelConfig(selectedLevel);
    } else {
        // 兼容旧系统
        state.money = CONF.INIT_MONEY;
        CONF.TARGET_MONEY = 50;
        state.level = 1;  // 兼容旧 level 字段
    }
    state.hasDog = false; state.dog = null; state.hasBarrier = false; state.hasNet = true; state.hasFirefly = false; 
    state.maxMoney = Math.max(oldMax, state.money); 
    
    // 🟢 [指令9.2] 使用新的统一仓库结构
    state.warehouse = { egg_normal: 0, egg_golden: 0 }; 
    state.inventory = { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0, fish_fry: 0 }; 
    // 🟢 [批次D] 补给系统：装备/永久物品
    state.equipment = {};
    state.permanent = {};
    state.showSupply = false;
    state.supplyTab = 'shop';
    // 🟢 [批次E] 鸭棚扩建
    state.barnLevel = 1;
    applyBarnEffects();
    state.plants = []; state.overflowPlants = 0; state.ducks = []; state.drifters = []; state.weasels = []; state.sunlight = 50; 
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
    state.unlockedDuckTypes = ['normal', 'cleaner'];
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
        state.dex = { discoveredTypes: ['normal', 'cleaner'] };
    }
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
        state.dex = { discoveredTypes: ['normal', 'cleaner'] };  // 默认已发现基础类型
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
    
    // 关闭所有弹窗
    state.showWarehouse = false;
    state.showLivestock = false;
    state.showBag = false;
    state.showDogMenu = false;
    state.showBarn = false;
    state.showDuckTypeSelect = false;
    state.showRank = false;
    state.showGuide = false;
    
    initLevel(); saveGame(); AUDIO.checkBGM(state); 
}

function uploadScore(isManual = false) { if (state.maxMoney <= 0) return; const score = Number(state.maxMoney.toFixed(2)); const myRankId = wx.getStorageSync('my_rank_id'); const data = { score: score, name: state.playerName, avatar: state.avatarUrl, level: state.level, updateTime: new Date() }; if (myRankId) { db.collection('leaderboard').doc(myRankId).update({ data: data }); } else { db.collection('leaderboard').add({ data: { ...data, createTime: new Date() }, success: res => wx.setStorageSync('my_rank_id', res._id) }); } let lastReported = wx.getStorageSync('last_reported_score') || 0; if (score > lastReported) { wx.setUserCloudStorage({ KVDataList: [{ key: 'score', value: String(score) }], success: () => { if(isManual) showMsg("✅ 同步成功！"); wx.setStorage({ key: 'last_reported_score', data: score }); }}); } else if (isManual) { showMsg("✅ 已同步 (最高分未变)"); } }
function syncToGlobalRank() { if (!state.avatarUrl) { doLogin(null, () => syncToGlobalRank()); return; } wx.showModal({ title: '同步排名', content: `将以 "${state.playerName}" 的身份和当前最高资产 ¥${state.maxMoney.toFixed(2)} 参与全网排名？`, confirmText: '同步', confirmColor: '#4CAF50', success: (res) => { if (res.confirm) { uploadScore(true); setTimeout(fetchRank, 1000); } } }); }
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
    
    state.levelIndex = levelIndex;
    state.levelWon = false; // 重置胜利标记
    state.isLevelClear = false;
    state.showLevelUp = false;
    state.isGameOver = false;
    state.levelTimer = 0;
    state.nightCycleTimer = 0;
    state.duckweedGrowthAcc = 0;
    state.overflowPlants = 0;
    
    // 🟢 [任务⑪] 如果keepAssets=true，保留资产；否则完全重置（重试）
    if (keepAssets) {
        // 🟢 [任务⑪] 保留资产，只清空场上实体
        const prevMoney = state.money;
        
        // 应用关卡配置
        applyLevelConfig(LEVELS_FRESH[levelIndex]);
        
        // 🟢 [批次18] 计算继承金币（考虑升级加成）
        let baseCarryRate = CONF.CARRY_RATE ?? 0.75;
        let baseCarryCapBonus = CONF.CARRY_CAP_BONUS ?? 300;
        const upgradeBonus = (state.meta?.upgrades?.startMoney || 0) * 10;
        const carryRate = baseCarryRate;
        const carryCap = (state.levelConfig.moneyStart ?? 0) + baseCarryCapBonus + upgradeBonus;
        const carried = Math.floor(prevMoney * carryRate);
        const finalMoney = Math.max(state.levelConfig.moneyStart + upgradeBonus, Math.min(carried, carryCap));
        state.money = finalMoney;
        
        // 显示继承提示
        if (carried > state.levelConfig.moneyStart) {
            const inherited = finalMoney - (state.levelConfig.moneyStart + upgradeBonus);
            let msg = `💰 继承金币: +${inherited.toFixed(2)} (${(carryRate * 100).toFixed(0)}%继承率)`;
            if (upgradeBonus > 0) {
                msg += ` +升级加成: +${upgradeBonus.toFixed(0)}`;
            }
            showMsg(msg);
        } else if (upgradeBonus > 0) {
            showMsg(`💰 升级加成: +${upgradeBonus.toFixed(0)} 起始金币`);
        }
        
        // 清空场上实体（保留资产池）
        state.plants = [];
        state.ducks = [];
        state.drifters = [];
        state.weasels = [];
        state.particles = [];
        state.floatTexts = [];
        state.notifications = [];
        state.flyItems = [];
        
        // 🟢 [任务⑪] 根据fieldDuckIds重新生成场上鸭
        if (!state.ownedDucks) state.ownedDucks = [];
        if (!state.fieldDuckIds) state.fieldDuckIds = [];
        
        const maxField = CONF.MAX_FIELD_DUCKS || 10;
        const { Duck } = require('./model.js');
        
        // 从资产池中恢复上场鸭子
        let restoredCount = 0;
        for (let duckId of state.fieldDuckIds) {
            if (restoredCount >= maxField) break;
            const duckData = state.ownedDucks.find(d => d.id === duckId);
            if (duckData) {
                const d = new Duck(null, { type: duckData.duckType });
                d.id = duckData.id;
                d.onField = true;
                d.buyPrice = duckData.buyPrice || CONF.DUCK_COST || 5;
                d.growth = duckData.growth || 0;
                d.ageStage = duckData.ageStage || 'young';
                state.ducks.push(d);
                restoredCount++;
            }
        }
        
        // 如果场上鸭子不足，补充基础鸭
        if (restoredCount < Math.min(CONF.INIT_DUCKS || 2, maxField)) {
            const needCount = Math.min(CONF.INIT_DUCKS || 2, maxField) - restoredCount;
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
        
        // 🟢 [批次22] 显示配队推荐
        const recommendation = recommendTeam(LEVELS_FRESH[levelIndex], state.unlockedDuckTypes || []);
        if (recommendation.suggestionText) {
            showMsg(`💡 推荐：${recommendation.suggestionText}`);
        }
    } else {
        // keepAssets=false：完全重置（重试）
        applyLevelConfig(LEVELS_FRESH[levelIndex]);
        
        // 重新生成初始浮萍
        const startDuckweed = state.levelDuckweedStart || state.levelConfig?.duckweedStart || 30;
        spawnPlants(startDuckweed);
        
        // 生成初始鸭子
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

    // 使用统一的enterLevel函数
    enterLevel(nextIndex, true);
}

/**
 * 🟢 [任务⑨] 统一过关判定函数 - 全项目只用这一处
 * @param {Object} state - 游戏状态
 * @returns {boolean} 是否达成目标
 */
function checkWin(state) {
    const target = state.levelConfig?.moneyTarget ?? state.goalMoney ?? CONF.TARGET_MONEY;
    if (target <= 0) return false;
    return state.money >= target;
}

/**
 * 🟢 [任务⑨] 统一过关处理函数
 * @param {Object} state - 游戏状态
 */
function onLevelWin(state) {
    if (state.levelWon) return; // 防止重复触发
    state.levelWon = true;
    
    // 使用modal系统显示胜利弹窗
    const modalManager = require('./ui/modal_manager.js'); // 🟢 [指令8.4] 使用新的 ModalManager
    modalManager.replace('levelWin', { level: state.levelIndex });
    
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
    
    // 🟢 [批次18] 通关奖励研究点
    if (!state.meta) {
        state.meta = {
            researchPoints: 0,
            upgrades: {
                startMoney: 0, duckweedCap: 0, overflowFine: 0,
                barnCapacity: 0, sellPremium: 0, shopRefresh: 0
            }
        };
    }
    // 根据关卡难度给予研究点（1-3点）
    const levelId = state.levelConfig?.id || 1;
    const researchReward = Math.min(3, Math.max(1, Math.floor(levelId / 3) + 1));
    state.meta.researchPoints += researchReward;
    showMsg(`🔬 获得研究点: +${researchReward} (总计: ${state.meta.researchPoints})`);
    
    // 🟢 [批次23] 检查关卡完成时的任务进度
    if (typeof checkQuestOnLevelComplete === 'function') {
        checkQuestOnLevelComplete();
    }
    
    // 🟢 [批次24] 计算并保存评分
    if (typeof calculateAndSaveScore === 'function') {
        calculateAndSaveScore();
    }
    
    vibrate('heavy');
    saveProgress(); // 使用新的保存函数
}

/**
 * 🟢 [任务⑨] 保存进度（持久化关键数据）
 */
function saveProgress() {
    // 保存关键进度数据
    const progressData = {
        levelIndex: state.levelIndex || 0,
        barnLevel: state.barnLevel || 1,
        ownedDucks: state.ownedDucks || [],
        fieldDuckIds: state.fieldDuckIds || [],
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
 * 🟢 [批次11] 检查关卡完成条件（兼容旧代码，内部调用checkWin）
 */
function checkLevelComplete() {
    // 🟢 [任务⑨] 使用统一的checkWin函数
    if (checkWin(state)) {
        onLevelWin(state);
        return true;
    }
    
    // 检查是否破产
    if (state.money < 0) {
        state.isGameOver = true;
        saveGame();
        return true;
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
        ['seed','potion','nuke','fodder_sos','fish_fry'].includes(item.id) ? 'consumable'
        : ['barrier','new_net','fishing_rod','dog','goose'].includes(item.id) ? 'durable'
        : (item.id === 'firefly' ? 'permanent' : 'consumable')
    );

    switch(item.id) {
        case 'seed':
        case 'potion':
        case 'nuke':
        case 'fodder_sos':
        case 'fish_fry':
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
            let duckCost = price; // 已在顶部统一计算
            if (!Number.isFinite(duckCost) || duckCost <= 0) duckCost = Number(CONF.DUCK_COST) || 5;
            if (state.money < duckCost) { showMsg("💰 资金不足，无法购买"); AUDIO.play('btn'); return; }
            
            // 🟢 [批次18] 记录购买价格
            let newDuck = new Duck(null, { type: 'normal' }); // 默认 normal 类型
            newDuck.buyPrice = duckCost;
            
            // 🟢 [批次23] 更新图鉴
            if (!state.dex) state.dex = { discoveredTypes: ['normal', 'cleaner'] };
            if (!state.dex.discoveredTypes.includes('normal')) {
                state.dex.discoveredTypes.push('normal');
            }
            
            // 🟢 [买鸭自动上场] 若水面未满，自动上场；否则进鸭棚
            const maxField = (state.maxActiveDucks || CONF.MAX_FIELD_DUCKS || 10);
            const onFieldCount = state.ducks.filter(d => d && d.onField).length;
            
            if (onFieldCount < maxField) {
                newDuck.onField = true;
                showMsg("🦆 已购买并上场！");
            } else {
                newDuck.onField = false;
                showMsg("🦆 已购买，已放入鸭棚（水面已满）");
            }
            
            state.ducks.push(newDuck);
            success = true; 
            isPondItem = true;
            price = duckCost; // 使用实际鸭子价格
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

function checkCut(x, y) { 
    if (state.frameCount % CONF.CUT_COOLDOWN !== 0) return;
    
    if (!state.hasNet && (!state.inventory.net || state.inventory.net <= 0)) { 
        if (state.frameCount % 60 === 0) {
            if (state.netSold) showMsg("⚠️ 当前没有抄网，请前往商店购买");
            else showMsg("⚠️ 抄网掉水里了，请前往商店购买备用");
        }
        return; 
    } 
    
    let clickedPoop = false; 
    for (let i = state.drifters.length - 1; i >= 0; i--) { let d = state.drifters[i]; if (d.type === 'poop' && !d.isDead) { if (Math.hypot(d.x - x, d.y - y) < 60) { d.isDead = true; spawnParticle(d.x, d.y, '#795548'); AUDIO.play('cut'); vibrate('light'); clickedPoop = true; break; } } } 
    if (clickedPoop) return; 
    
    let hasCut = false; 
    state.plants.forEach(p => { if (p.isLotus) return; let hitBox = 30 + CONF.CUT_RADIUS_OFFSET; if(!p.isDead && Math.hypot(p.x-x, p.y-y) < hitBox) { p.isDead=true; let income = CONF.HARVEST_INCOME; 
        // 🟢 [任务⑭] 使用新的金币粒子系统
        const { getCoinUIAnchor } = require('./ui_layout.js');
        const { spawnCoin } = require('./particles.js');
        const anchor = getCoinUIAnchor();
        spawnCoin(p.x, p.y, anchor.x, anchor.y, income);
        // 🟢 [指令9.4] 使用统一经济入口（收割收入是关卡收益）
        const { earn } = require('./economy.js');
        earn(income, 'harvest_duckweed', { x: p.x, y: p.y }, true);
        state.combo++; state.comboTimer=40; state.particles.push(new Particle(p.x, p.y, p.color)); hasCut = true; 
        // 🟢 [批次4-4] 副目标：收割计数
        if (state.level === 1 && state.subGoalType === 'harvest') {
            state.harvestCount = (state.harvestCount || 0) + 1;
            state.subGoalProgress = state.harvestCount;
        }
        if (Math.random() < income / 10000) { state.inventory.net = Math.max(0, (state.inventory.net || 1) - 1); if(state.inventory.net === 0) { state.hasNet = false; state.netSold = false; showMsg("💦 扑通！抄网掉进水里了！", 'error'); vibrate('heavy'); } saveGame(); } } }); 
    if (hasCut) { AUDIO.play('cut'); vibrate('light'); } 
    else { if (state.overflowPlants > 0) { state.overflowPlants--; let income = CONF.HARVEST_INCOME; 
        // 🟢 [任务⑭] 使用新的金币粒子系统
        const { getCoinUIAnchor } = require('./ui_layout.js');
        const { spawnCoin } = require('./particles.js');
        const anchor = getCoinUIAnchor();
        spawnCoin(x, y, anchor.x, anchor.y, income);
        // 🟢 [指令9.4] 使用统一经济入口（收割收入是关卡收益）
        const { earn } = require('./economy.js');
        earn(income, 'harvest_overflow', { x, y }, true);
        spawnParticle(x, y, '#4CAF50'); AUDIO.play('cut'); vibrate('light'); 
        // 🟢 [批次4-4] 副目标：收割计数（溢出浮萍也算）
        if (state.level === 1 && state.subGoalType === 'harvest') {
            state.harvestCount = (state.harvestCount || 0) + 1;
            state.subGoalProgress = state.harvestCount;
        }
    } } 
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
            earn(total, 'sell_all_products', { x: warehouseX, y: warehouseY }, true);
            AUDIO.play('coin');
            saveGame();
            checkLevelUp();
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
        // 🟢 [指令9.4] 延迟增加金币（使用统一经济入口）
        setTimeout(() => {
            const { earn } = require('./economy.js');
            earn(price, 'sell_item', null, false);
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
        
        let rand = Math.random();
        let oldTrend = market.trend;
        
        if (rand < 0.3) {
            market.trend = 'slump';
            market.multiplier = 0.6;
        } else if (rand < 0.8) {
            market.trend = 'normal';
            market.multiplier = 1.0;
        } else {
            market.trend = 'boom';
            market.multiplier = 1.5;
        }
        
        // 行情变化提示
        if (market.trend !== oldTrend) {
            let msg = {
                'slump': '📉 行情暴跌！生鲜价格 ×0.6',
                'normal': '📊 行情恢复平稳',
                'boom': '🔥 行情大涨！生鲜价格 ×1.5'
            }[market.trend];
            showMsg(msg);
        }
        
        market.nextTrendHint = '';
    }
}

// 🟢 [新增] 获取易腐商品总数的辅助函数
function getPerishableCount(item) {
    if (typeof item === 'number') return item;
    if (item && typeof item === 'object') return (item.fresh || 0) + (item.stock || 0);
    return 0;
}

function updateEcosystem(visualDensity) { 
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

// 🟢 [切换新逻辑] 移除“养虾/变异浮萍/污染”旧系统（保留函数名作为兼容空实现）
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
    
    duck.onField = false;
    let fieldDuckCount = state.ducks.filter(d => d.onField === true).length;
    console.log(`[鸭棚系统] 鸭子 ${duckId} 已移到鸭棚（当前水面: ${fieldDuckCount}/${CONF.MAX_FIELD_DUCKS}）`);
    saveGame();
    return true;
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

/**
 * 🟢 [批次17] 编码关卡配置为分享码
 * @param {Object} levelConfig - 关卡配置对象
 * @returns {string} 分享码（base64 编码）
 */
function encodeLevelConfig(levelConfig) {
    if (!levelConfig) return null;
    
    // 提取关键字段
    const compact = {
        id: levelConfig.id || 0,
        moneyTarget: levelConfig.moneyTarget || 0,
        duckweedCap: levelConfig.duckweedCap || 200,
        duckweedGrowthPerSec: levelConfig.duckweedGrowthPerSec || 0.5,
        overflowFinePerSec: levelConfig.overflowFinePerSec || 0.5,
        cold: levelConfig.climate?.cold || false,
        nightCycle: levelConfig.climate?.nightCycle || false,
        nightRatio: levelConfig.climate?.nightRatio || 0,
        sameTypePenalty: levelConfig.restrictions?.sameTypePenalty || 0
    };
    
    try {
        const json = JSON.stringify(compact);
        return base64Encode(json);
    } catch (e) {
        console.error('[关卡分享码] 编码失败:', e);
        return null;
    }
}

/**
 * 🟢 [批次17] 解码分享码为关卡配置
 * @param {string} code - 分享码
 * @returns {Object|null} 关卡配置对象，失败返回 null
 */
function decodeLevelConfig(code) {
    if (!code || typeof code !== 'string') return null;
    
    try {
        // 解码 base64
        const json = base64Decode(code);
        const compact = JSON.parse(json);
        
        // 还原为完整关卡配置格式
        return {
            id: compact.id || 0,
            name: `分享关卡 ${compact.id || '?'}`,
            moneyStart: 8.00,
            moneyTarget: compact.moneyTarget || 50,
            duckweedStart: 30,
            duckweedCap: compact.duckweedCap || 200,
            duckweedGrowthPerSec: compact.duckweedGrowthPerSec || 0.5,
            overflowFinePerSec: compact.overflowFinePerSec || 0.5,
            climate: {
                cold: compact.cold || false,
                nightCycle: compact.nightCycle || false,
                nightRatio: compact.nightRatio || 0
            },
            restrictions: {
                maxFieldDucks: 10,
                sameTypePenalty: compact.sameTypePenalty || 0
            },
            unlockDucks: ['normal', 'cleaner'],
            unlockReward: []
        };
    } catch (e) {
        console.error('[关卡分享码] 解码失败:', e);
        return null;
    }
}

// 购买小鱼苗
// 🟢 [移除] buyFry 函数已移除

/**
 * 🟢 [批次8] 卖出鸭棚中的鸭子（基于 growth）
 * @param {number} duckId - 鸭子在 state.ducks 数组中的索引
 * @returns {boolean} 是否成功
 */
function sellDuck(duckId) {
    if (!state.ducks || duckId < 0 || duckId >= state.ducks.length) {
        console.log(`[卖鸭系统] 无效的鸭子ID: ${duckId}`);
        return false;
    }
    
    let duck = state.ducks[duckId];
    if (!duck) {
        console.log(`[卖鸭系统] 鸭子不存在: ${duckId}`);
        return false;
    }
    
    // 🟢 [批次8] 只能卖鸭棚中的鸭子
    if (duck.onField === true) {
        console.log(`[卖鸭系统] 鸭子 ${duckId} 在水面，必须先移入鸭棚才能卖出`);
        showMsg("⚠️ 只能卖出鸭棚中的鸭子！");
        return false;
    }
    
    // 🟢 [批次18] 卖价与买价挂钩：使用 duck 对象上的 buyPrice
    const buyPrice = Number(duck.buyPrice ?? CONF.DUCK_COST ?? 10);
    const basePrice = buyPrice * (CONF.SELL_BASE_MULT ?? 12);
    
    // 🟢 [批次8] 根据 growth 计算价格倍率
    let growth = duck.growth !== undefined ? duck.growth : (duck.age || 0);
    let multiplier = 1.0;
    let stageText = '';
    
    if (growth < 40) {
        // young (<40): 0.5
        multiplier = 0.5;
        stageText = '嫩鸭';
    } else if (growth >= 40 && growth <= 80) {
        // prime (40~80): 1.5 + 升级加成
        multiplier = 1.5;
        // 🟢 [批次18] U5: 卖鸭溢价（只对 prime 段）
        const premiumBonus = (state.meta?.upgrades?.sellPremium || 0) * 0.1; // 每级 +10%
        multiplier += premiumBonus;
        stageText = '⭐黄金出栏';
    } else {
        // old (>80): 0.7
        multiplier = 0.7;
        stageText = '老鸭';
    }
    
    const price = basePrice * multiplier;
    
    // 🟢 [批次20] 经济审计：记录卖鸭交易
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
        if (sellGoldenQuest && growth >= 40 && growth <= 80) {
            state.quests.progress[sellGoldenQuest.id] = (state.quests.progress[sellGoldenQuest.id] || 0) + 1;
        }
    }
    
    // 🟢 [批次24] 统计卖鸭次数
    if (state.levelStats) {
        state.levelStats.sellDuckCount = (state.levelStats.sellDuckCount || 0) + 1;
    }
    
    // 🟢 [批次8] 增加金币并移除鸭子
    // 🟢 [指令9.4] 使用统一经济入口（卖鸭是关卡收益）
    const { earn } = require('./economy.js');
    earn(price, 'sell_duck', { x: screenWidth/2, y: screenHeight/2 }, true);
    state.ducks.splice(duckId, 1);
    
    console.log(`[卖鸭系统] 卖出鸭子 ${duckId}（成长: ${growth.toFixed(1)}%，价格: ${price.toFixed(2)}）`);
    showMsg(`💰 ${stageText} +${price.toFixed(2)}`);
    spawnFloatText(`+${price.toFixed(2)}`, screenWidth/2, screenHeight/2, 32, '#4CAF50');
    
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

/**
 * 🟢 [批次18] 购买研究升级
 * @param {string} upgradeId - 升级ID (startMoney/duckweedCap/overflowFine/barnCapacity/sellPremium/shopRefresh)
 * @returns {boolean} 是否成功
 */
function buyResearchUpgrade(upgradeId) {
    if (!state.meta) {
        state.meta = {
            researchPoints: 0,
            upgrades: {
                startMoney: 0, duckweedCap: 0, overflowFine: 0,
                barnCapacity: 0, sellPremium: 0, shopRefresh: 0
            }
        };
    }
    
    const currentLevel = state.meta.upgrades[upgradeId] || 0;
    // 升级消耗：1, 2, 3, 5, 8, 13...
    const costs = [1, 2, 3, 5, 8, 13, 21, 34, 55];
    const cost = costs[Math.min(currentLevel, costs.length - 1)] || costs[costs.length - 1];
    
    if (state.meta.researchPoints < cost) {
        showMsg(`🔬 研究点不足！需要 ${cost} 点`);
        return false;
    }
    
    state.meta.researchPoints -= cost;
    state.meta.upgrades[upgradeId] = (currentLevel || 0) + 1;
    
    const upgradeNames = {
        startMoney: '起始金币',
        duckweedCap: '浮萍上限',
        overflowFine: '水质污染罚款减免',
        barnCapacity: '鸭棚容量',
        sellPremium: '卖鸭溢价',
        shopRefresh: '商店刷新'
    };
    
    showMsg(`✅ 升级成功：${upgradeNames[upgradeId]} Lv.${state.meta.upgrades[upgradeId]}`);
    saveGame();
    return true;
}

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
                    if (!state.dex) state.dex = { discoveredTypes: ['normal', 'cleaner'] };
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
                            if (!state.dex) state.dex = { discoveredTypes: ['normal', 'cleaner'] };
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
                state.env.weather = state.levelClimate.cold ? 'cold' : 'normal';
                state.env.intensity = 1.0;
            }
            break;
            
        case 'coldSnap':
            state.eventColdMultiplier = null;
            // 🟢 [环境系统] 恢复 env.weather 到关卡默认值
            if (state.env && state.levelClimate) {
                if (state.levelClimate.cold) {
                    state.env.weather = 'cold';
                } else {
                    state.env.weather = 'normal';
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
                state.env.weather = state.levelClimate.cold ? 'cold' : 'normal';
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
                
                if (density > 0.8) { // 超过80%密度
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

module.exports = {
    loadCloudConfig, initLevel, loadSave, saveGame, resetGame, hardReset,
    uploadScore, fetchRank, checkLevelUp, checkLevelComplete, buyItem, checkCut,
    sellRoastDucks, doLogin, syncToGlobalRank, updateEcosystem,
    openFeedback, openGameClub,
    sellAllProducts, dismissDog, sellItem, initLevel,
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
    // 🟢 [卖鸭系统] 卖出鸭子方法
    sellDuck,
    // 🟢 [批次18] 研究升级系统
    buyResearchUpgrade,
    // 🟢 [批次11] 关卡完成检查
    applyLevelConfig,
    // 🟢 [修复] 进入下一关
    gotoNextLevel,
    // 🟢 [任务⑨] 统一过关判定和处理
    checkWin,
    onLevelWin,
    enterLevel,
    saveProgress,
    // 🟢 [批次22] 配队推荐和一键配队
    recommendTeam,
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
    getWeeklyKey
};
