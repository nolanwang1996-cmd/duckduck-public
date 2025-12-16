/**
 * 🦆 数据模型 (v100.0)
 * 新增：isPausedForAd 广告暂停状态
 */
const { screenWidth, screenHeight, ctx, topOffset } = require('./env.js');
const { CONF } = require('./config.js');
const { IMG, AUDIO } = require('./resources.js');
const { drawSafe, drawText, vibrate } = require('./utils.js');

let state = {
    scene: 'start',
    money: CONF.INIT_MONEY, level: 1, levelInfo: null, sunlight: 50, 
    // 🟢 [批次11] 关卡系统
    levelIndex: 0,  // 从 0 开始
    level: null,    // 当前关卡对象引用
    levelTimer: 0,  // 关卡计时（帧数）
    isLevelClear: false,  // 关卡完成标志
    isGameOver: false,    // 游戏失败标志
    // 🟢 [指令8.3] 进度持久化
    progress: {
        currentLevel: 0,  // 当前关卡索引
        highestUnlocked: 0  // 最高解锁关卡索引
    },
    // 🟢 [批次15] 游戏模式
    gameMode: 'campaign',  // 'campaign' | 'endless' | 'daily'
    playerName: "塘主" + Math.floor(Math.random()*1000),
    // 🟢 [指令9.2] 统一仓库结构：蛋/产品 = 资产
    warehouse: { 
        egg_normal: 0,    // 普通鸭蛋
        egg_golden: 0,    // 黄金鸭蛋（未来扩展：duck_meat, duck_feather等）
    },
    inventory: { net: 1, firefly: 0, potion: 0, nuke: 0, seed: 0, fodder_sos: 0 },
    plants: [], overflowPlants: 0, ducks: [], drifters: [], hasBarrier: false,
    // 🟢 [修复] 记录每只鸭的购买价格
    duckBuyPrice: {},
    weasels: [], dog: null,
    particles: [], floatTexts: [], notifications: [],
    flyItems: [], 
    isCutting: false, isSlidingSun: false, trail: [], combo: 0, comboTimer: 0,
    rankData: [], frameCount: 0, 
    showLevelUp: false, levelUpScroll: 0, 
    selectedShopItem: null, hasDog: false,
    duckPrice: CONF.DUCK_COST, 
    shopPage: 0, 
    bagPage: 0,
    isNight: false, dayNightTimer: 0, hasFirefly: false,
    // 🟢 [批次12] 昼夜循环
    nightCycleTimer: 0,  // 昼夜循环计时器（帧数）
    nightCycleDuration: 3600,  // 一个完整周期（60秒 = 3600帧）
    wasNight: false,  // 🟢 [性能优化] 记录上一帧的夜晚状态，用于检测切换
    // 🟢 [批次14] 解锁的鸭子类型
    unlockedDuckTypes: ['normal', 'cleaner'],  // 初始解锁
    showRank: false, rankTab: 'friend', showGuide: false, guideScroll: 0,
    rankScroll: 0, popupScroll: 0,
    showWarehouse: false, showLivestock: false, showBag: false, showDogMenu: false, showBarn: false, showDuckTypeSelect: false,
    // 🟢 [批次D] 补给系统（Shop/Bag/Gear）统一入口
    showSupply: false,
    supplyTab: 'shop', // 'shop' | 'bag' | 'gear'
    // 🟢 [指令9.2] 仓库弹窗Tab
    warehouseTab: 'inventory', // 'inventory' | 'orders'
    // 🟢 [指令9.3] 订单系统
    orders: [], // 当前订单列表
    selectedBagId: null,
    // 🟢 [弹窗系统重构] Modal Manager
    modal: { type: null, payload: {} },
    // 🟢 [Screen Router] 屏幕路由
    screen: 'lobby', // 'lobby' | 'game' | 'collection'
    showPause: false,
    showStory: false, storyScroll: 0,
    // 🟢 [批次17] 关卡分享码输入
    showPasteCode: false, pasteCodeInput: '',
    // 🟢 [批次18] 研究面板显示
    showResearch: false,
    // 🟢 [批次19] 事件系统
    event: {
        active: false,
        type: null,
        timer: 0,
        cooldown: 0
    },
    // 🟢 [环境系统] 统一环境状态
    env: {
        timeOfDay: 'day',  // 'day' | 'night'
        weather: 'normal',  // 'normal' | 'cold' | 'heat' | 'fog'
        water: 'normal',   // 'normal' | 'polluted'
        intensity: 1.0      // 环境强度（用于缩放惩罚）
    },
    // 🟢 [批次20] 调试面板
    showDebug: false,
    audit: [],  // 经济审计记录
    // 🟢 [批次21] 新手引导
    tutorial: {
        enabled: false,
        step: 0,
        completed: false
    },
    // 🟢 [批次23] 图鉴系统
    dex: {
        discoveredTypes: ['normal', 'cleaner']  // 已发现的鸭子类型（默认已发现基础类型）
    },
    // 🟢 [批次23] 任务系统
    quests: {
        dailySeed: null,  // YYYYMMDD
        daily: [],        // 每日任务列表
        progress: {},     // 任务进度 {taskId: value}
        claimed: {}       // 已领取 {taskId: true}
    },
    // 🟢 [批次23] 图鉴和任务面板显示
    showDex: false,
    showQuests: false,
    // 🟢 [批次24] 关卡评分与本地榜单
    records: {
        weeklyKey: null,  // YYYY-WW 格式
        byLevel: {},      // { [levelId]: { bestScore, bestTime, bestMoney, date } }
        topRuns: []       // [{levelId, score, time, money, date}] 最多 50 条
    },
    showLeaderboard: false,  // 榜单面板显示
    // 🟢 [批次24] 本局统计数据（用于评分）
    levelStats: {
        overflowFines: 0,      // 水质污染罚款次数
        sellDuckCount: 0,     // 卖鸭次数
        usedDuckTypes: [],     // 使用的鸭类型（使用数组便于序列化）
        startTime: 0,          // 关卡开始时间（帧数）
        startMoney: 0          // 关卡开始时的金币
    },
    maxMoney: 0, tutorialStep: 0, avatarUrl: null,
    btnScales: { buy_duck: 1, buy_more: 1 },
    levelStartFrame: 0,
    isAdmin: false,
    settings: { bgm: true, audio: true },
    hasNet: true,
    netSold: false,
    emergencyTimer: 0,
    // 🟢 [新增] 广告暂停状态
    isPausedForAd: false,
    // 🟢 [批次D] 装备/永久物品状态
    equipment: {},   // { [itemId]: { durability, durabilityMax, equipped } }
    permanent: {},   // { [itemId]: true }
    // 🟢 [批次E] 鸭棚扩建
    barnLevel: 1,
    barnTab: 'manage', // 'manage' | 'upgrade'
    maxActiveDucks: 6,
    barnOverflowFineMul: 1.0,
    barnPollutionPenaltyMul: 1.0,
    lastRescueTime: 0,
    // 🟢 [新增] 动态行情系统
    market: {
        trend: 'normal',      // 'slump' | 'normal' | 'boom'
        multiplier: 1.0,      // 价格倍率
        nextUpdate: 2700,     // 下次刷新倒计时 (45秒 * 60帧)
        nextTrendHint: '',    // 下期预告
        tickerOffset: 0       // 播报滚动偏移
    },
    // 🟢 [新增] 腐烂系统计时器
    decayTimer: 900,          // 腐烂倒计时 (15秒 * 60帧)
    warehouseShake: 0,        // 仓库按钮抖动
    
    // 🟢 [批次4] 密度历史记录（用于计算水质污染时间）
    densityHistory: [],       // 最近N秒的密度记录 {density, frameCount}
    subGoalProgress: 0,        // 副目标进度
    subGoalType: null,        // 副目标类型
    subGoalTarget: 0,         // 副目标目标值
    harvestCount: 0,          // 收割计数（Level 1）
    chestCount: 0,            // 宝箱计数（Level 3）
    nightCount: 0,            // 夜晚计数（Level 4）
    // 🟢 [移除] 暴食鸭子和钓鱼系统已移除
    
    // 🐕 [新增] 狗狗系统
    dogBowl: { exists: false, x: 0, y: 0 },  // 被遗弃的狗盆位置
    cutscene: { active: false, stage: 0, timer: 0 },  // 演出控制
    
    // 🟢 [切换新逻辑] 移除“养虾/变异浮萍/污染(扁扁)”旧系统字段
};

function spawnPlants(n) { for(let i=0;i<n;i++) state.plants.push(new Plant()); }
function spawnParticle(x, y, c) { state.particles.push(new Particle(x, y, c)); }
function spawnFloatText(t,x,y,s,c) { 
    let text = t;
    if (typeof t === 'number') text = (t > 0 ? "+" : "") + t.toFixed(2);
    state.floatTexts.push({text:text,x:x,y:y,size:s,color:c,life:40}); 
}
function showMsg(t) { 
    // 🟢 [任务⑬] 使用toast动画系统
    const toastId = `toast_${Date.now()}_${Math.random()}`;
    const { createToast } = require('./ui_motion.js');
    createToast(toastId);
    state.notifications.push({text:t, life:80, toastId: toastId}); 
}

/**
 * 🟢 [批次12] 获取环境乘子（寒冷/夜晚对鸭子的影响）
 * @param {string} duckType - 鸭子类型
 * @param {object} gameState - 游戏状态
 * @returns {object} - { incomeMul, hungerMul, eatMul } 环境倍率
 */
/**
 * 🟢 [环境系统] 计算鸭子有效倍率（统一环境惩罚规则）
 * @param {Object} duckTypeCfg - 鸭子类型配置（含 multipliers/resist/traits）
 * @param {Object} env - 环境状态 { timeOfDay, weather, water, intensity }
 * @param {Object} duckInstance - 鸭子实例（可选，用于光环计算）
 * @returns {Object} effectiveMultipliers { eatSpeed, income, hungerCost, growth, varianceScale }
 */
function computeDuckEffectiveMultipliers(duckTypeCfg, env, duckInstance = null) {
    if (!duckTypeCfg) {
        return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0, growth: 1.0, varianceScale: 1.0 };
    }
    
    // 读取基础倍率（兼容旧字段）
    const multipliers = duckTypeCfg.multipliers || duckTypeCfg;
    let eatSpeed = multipliers.eatSpeedMultiplier ?? duckTypeCfg.eatSpeedMultiplier ?? 1.0;
    let income = multipliers.incomeMultiplier ?? duckTypeCfg.incomeMultiplier ?? 1.0;
    let hungerCost = multipliers.hungerCostMultiplier ?? duckTypeCfg.hungerCostMultiplier ?? 1.0;
    let growth = multipliers.growthMultiplier ?? duckTypeCfg.growthMultiplier ?? 1.0;
    let varianceScale = 1.0; // 默认无波动
    
    // 🟢 [批次E] 污染惩罚减免：鸭棚 Lv6 生效（仅对污染强度缩放）
    let intensity = env.intensity || 1.0;
    if (env.water === 'polluted' && state.barnPollutionPenaltyMul) {
        intensity *= state.barnPollutionPenaltyMul;
    }
    
    // 读取特性
    const traits = duckTypeCfg.traits || {};
    const hasColdResist = duckTypeCfg.coldResist || traits.coldResist || false;
    const hasNightResist = traits.nightResist || false;
    const hasHeatResist = traits.heatResist || false;
    const hasPollutionResist = traits.pollutionResist || false;
    
    // === 环境惩罚规则 ===
    
    // 1. Night（夜晚）
    if (env.timeOfDay === 'night') {
        if (hasNightResist) {
            // 抗夜：轻微加成
            income *= 1.05;
        } else {
            // 非抗夜：惩罚
            income *= (1.0 - 0.12 * intensity);  // 默认 0.88
            eatSpeed *= (1.0 - 0.08 * intensity);  // 默认 0.92
        }
    }
    
    // 2. Cold（寒冷）
    if (env.weather === 'cold') {
        if (hasColdResist) {
            // 抗寒：免疫，轻微加成
            eatSpeed *= (1.0 + 0.03 * intensity);  // 默认 1.03
        } else {
            // 非抗寒：惩罚
            eatSpeed *= (1.0 - 0.15 * intensity);  // 默认 0.85
            hungerCost *= (1.0 + 0.08 * intensity);  // 默认 1.08
        }
    }
    
    // 3. Heat（炎热）
    if (env.weather === 'heat') {
        if (hasHeatResist) {
            // 抗热：免疫
        } else {
            // 非抗热：惩罚
            eatSpeed *= (1.0 - 0.08 * intensity);  // 默认 0.92
            hungerCost *= (1.0 + 0.12 * intensity);  // 默认 1.12
        }
    }
    
    // 4. Fog（雾）
    if (env.weather === 'fog') {
        varianceScale *= (1.0 + 0.25 * intensity);  // 默认 1.25
    }
    
    // 5. Polluted（污染）
    if (env.water === 'polluted') {
        if (hasPollutionResist) {
            // 抗污染：免疫
        } else {
            // 非抗污染：惩罚
            hungerCost *= (1.0 + 0.18 * intensity);  // 默认 1.18
            income *= (1.0 - 0.08 * intensity);  // 默认 0.92
        }
    }
    
    // === 特性加成 ===
    
    // Day Penalty（白天惩罚）
    if (traits.dayPenalty && env.timeOfDay === 'day') {
        income *= traits.dayPenalty;  // 例如 0.90
    }
    
    // Night Bonus（夜晚加成）
    if (traits.nightBonus && env.timeOfDay === 'night') {
        income *= (1.0 + traits.nightBonus);  // 例如 1.05
    }
    
    // === Elder 光环（只影响附近鸭子） ===
    if (duckInstance && duckInstance.duckType !== 'elder') {
        // 查找附近的 Elder 鸭子
        const elderAuraRadius = 150; // 光环半径
        let hasElderNearby = false;
        let elderAura = { reduceHungerCostNearby: 0, reduceVarianceNearby: 0 };
        
        if (state.ducks) {
            state.ducks.forEach(d => {
                if (d && d.onField && d.duckType === 'elder' && d !== duckInstance) {
                    const dist = Math.hypot(d.x - duckInstance.x, d.y - duckInstance.y);
                    if (dist < elderAuraRadius) {
                        hasElderNearby = true;
                        // 读取 Elder 的光环配置（从 ducks.json 或默认值）
                        const elderCfg = CONF.DUCK_TYPES['elder'];
                        const elderTraits = elderCfg?.traits || {};
                        const elderAuraCfg = elderTraits.aura || {};
                        elderAura.reduceHungerCostNearby = elderAuraCfg.reduceHungerCostNearby || 0.08;  // 默认 -8%
                        elderAura.reduceVarianceNearby = elderAuraCfg.reduceVarianceNearby || 0.12;  // 默认 -12%
                    }
                }
            });
        }
        
        if (hasElderNearby) {
            hungerCost *= (1.0 - elderAura.reduceHungerCostNearby);  // 例如 0.92
            varianceScale *= (1.0 - elderAura.reduceVarianceNearby);  // 例如 0.88
        }
    }
    
    return { eatSpeed, income, hungerCost, growth, varianceScale };
}

/**
 * 🟢 [兼容] 保留旧的 getEnvMultiplier 函数（向后兼容）
 * @deprecated 使用 computeDuckEffectiveMultipliers 替代
 */
function getEnvMultiplier(duckType, gameState) {
    const duckConfig = CONF.DUCK_TYPES[duckType];
    if (!duckConfig) {
        return { incomeMul: 1.0, hungerMul: 1.0, eatMul: 1.0 };
    }
    
    // 构建 env 对象（从 gameState 读取）
    const env = gameState.env || {
        timeOfDay: gameState.isNight ? 'night' : 'day',
        weather: gameState.levelClimate?.cold ? 'cold' : (gameState.event?.type === 'heat' || gameState.event?.type === 'heatWave' ? 'heat' : 'normal'),
        // 🟢 [切换新逻辑] 水质由 state.env.water 决定，不再由旧的 pollutionLevel 推导
        water: (gameState.env && gameState.env.water) ? gameState.env.water : 'normal',
        intensity: 1.0
    };
    
    const effective = computeDuckEffectiveMultipliers(duckConfig, env);
    
    return {
        incomeMul: effective.income,
        hungerMul: effective.hungerCost,
        eatMul: effective.eatSpeed
    };
}

class FlyItem {
    constructor(type, x, y, targetX, targetY, amount, icon, text, onArrive, duration = 36) {
        this.type = type; 
        this.x = x; this.y = y;
        this.startX = x; this.startY = y;
        this.targetX = targetX; this.targetY = targetY;
        this.amount = amount;
        this.icon = icon;
        this.text = text;
        this.onArrive = onArrive;
        this.life = duration; 
        this.maxLife = duration;
    }
    update() {
        if (this.life <= 0) return;
        this.life--;
        const t = 1 - (this.life / this.maxLife);
        // easeOutCubic：更“爽”的缓动
        const ease = 1 - Math.pow(1 - t, 3);
        this.x = this.startX + (this.targetX - this.startX) * ease;
        this.y = this.startY + (this.targetY - this.startY) * ease;
        if (this.life === 0 && this.onArrive) this.onArrive(this.amount);
    }
    draw() {
        let progress = 1 - (this.life / this.maxLife);
        let scale = 1.15 - progress * 0.85; 
        if (scale < 0.2) scale = 0.2;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(scale, scale);

        if (this.icon && this.icon.complete) {
            drawSafe(this.icon, -20, -20, 40, 40); 
        } else if (this.text) {
            ctx.font = "30px Arial"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(this.text, 0, 0);
        } else {
            ctx.fillStyle = 'gold'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 6.28); ctx.fill(); 
        }
        
        ctx.restore();

        if (this.type === 'coin') {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.globalAlpha = Math.max(0, this.life / 20); 
            ctx.fillStyle = '#FFD700'; ctx.font = "bold 16px Arial"; 
            const amt = (Math.abs(this.amount) < 1) ? this.amount.toFixed(2) : this.amount.toFixed(0);
            ctx.fillText(`+${amt}`, 15, 0);
            ctx.restore();
        }
    }
}

class Plant {
    constructor() {
        // 🎯 Cursor UI：鱼塘安全边距（顶部 120px，底部 UI 260px，左右 40px）
        // 🟢 [浮萍扩散优化] 向下扩展200px，完全随机分布，铺开更均匀
        const minX = 40;
        const maxX = Math.max(minX + 10, screenWidth - 40);
        const minY = topOffset + 120 + 10;
        // 🟢 向下扩展200px，让浮萍可以扩散到更下方
        const maxY = Math.max(minY + 10, screenHeight - 300 - 10 + 200);
        
        // 🟢 [浮萍分散优化] 完全随机分布在整个区域内，避免聚集
        // 使用均匀随机分布，让浮萍铺开在整个池塘
        this.x = minX + Math.random() * (maxX - minX);
        this.y = minY + Math.random() * (maxY - minY);
        this.size = 0; this.isDead = false; this.typeIdx = Math.floor(Math.random() * 4);
        this.age = 0;
        
        let chance = (CONF.LOTUS_CHANCE !== undefined) ? CONF.LOTUS_CHANCE : 0;
        // Level 2 前30秒无荷花
        if (state.level === 2) {
            let framesInLevel = state.frameCount - (state.levelStartFrame || 0);
            if (framesInLevel < 1800) chance = 0;
        }
        this.isLotus = Math.random() < chance; 
        if (state.level < 2) this.isLotus = false; 
        
        // 🌸 荷花生长阶段系统
        // Stage 1: 荷叶 - 鸭子可以当浮萍吃
        // Stage 3: 花苞 - 只有鹅能吃，不产钻石
        // Stage 4: 开花 - 只有鹅能吃，吃了产钻石！
        this.lotusStage = 1;
        // 🟢 随机初始生长进度，避免同时成熟
        this.lotusGrowthTimer = this.isLotus ? Math.floor(Math.random() * 150) : 0;
        
        if (this.isLotus) { 
            this.targetSize = 30;  // 荷叶初始较小
        } else { 
            this.targetSize = 15 + Math.random() * 15; 
        }
        
        // 🟢 [切换新逻辑] 移除“变异浮萍”旧机制
        this.isMutant = false;
    }
    
    update(growthSpeed, isHealthy, waterQuality) { 
        this.age++;
        
        if (this.isLotus) {
            // 水质条件：40%-70% (0.4-0.7) 才能生长
            let canGrow = (waterQuality >= 0.4 && waterQuality <= 0.7);
            
            if (canGrow) {
                // 🌸 适宜水质：正常生长
                this.lotusGrowthTimer++;
                
                // 阶段1→3：荷叶长成花苞 (需要5秒 = 300帧)
                if (this.lotusStage === 1 && this.lotusGrowthTimer >= 300) {
                    this.lotusStage = 3;
                    this.targetSize = 45;
                }
                // 阶段3→4：花苞开花 (再需要5秒，共10秒 = 600帧)
                else if (this.lotusStage === 3 && this.lotusGrowthTimer >= 600) {
                    this.lotusStage = 4;
                    this.targetSize = 55;
                    spawnFloatText("🌸", this.x, this.y - 20, 20, '#E91E63');
                }
            } else {
                // 🟢 生态恶化：荷花退化
                this.lotusGrowthTimer -= 2;  // 快速退化
                
                // 退化阶段：4→3→1→消失
                if (this.lotusStage === 4 && this.lotusGrowthTimer < 600) {
                    this.lotusStage = 3;
                    this.targetSize = 45;
                }
                else if (this.lotusStage === 3 && this.lotusGrowthTimer < 300) {
                    this.lotusStage = 1;
                    this.targetSize = 30;
                }
                else if (this.lotusStage === 1 && this.lotusGrowthTimer < 0) {
                    // 完全退化：缩小直到消失
                    this.targetSize = Math.max(5, this.targetSize - 0.5);
                    if (this.size < 8) {
                        this.isDead = true;
                        spawnFloatText("💨", this.x, this.y, 16, '#999');
                    }
                }
                
                this.lotusGrowthTimer = Math.max(-100, this.lotusGrowthTimer);
            }
            
            // 尺寸变化
            if (this.size < this.targetSize) this.size += growthSpeed * 0.8;
            else if (this.size > this.targetSize) this.size -= growthSpeed * 1.5;
            
            // 🌸 开花后10秒无人吃 → 凋谢罚款
            if (state.level === 2 && this.lotusStage === 4) {
                let bloomAge = this.lotusGrowthTimer - 600;
                let maxBloomLife = CONF.LOTUS_MAX_LIFE || 600;
                
                if (bloomAge > maxBloomLife) {
                    this.isDead = true;
                    let penalty = CONF.LOTUS_EXPLODE_PENALTY || 2.00;
                    if (state.money >= penalty) {
                        state.money -= penalty;
                        spawnFloatText(`-¥${penalty.toFixed(2)}`, this.x, this.y, 24, '#F44336');
                        vibrate('light');
                    } else if (state.money > 0) {
                        state.money = 0;
                    }
                    spawnFloatText(`🥀`, this.x, this.y - 30, 24, '#795548');
                }
            }
        } else {
            // 普通浮萍
        if (this.size < this.targetSize) this.size += growthSpeed; 
        else if (this.size > this.targetSize) this.size -= growthSpeed * 2; 
    }
    }
    
    draw(isHealthyOrDensity) {
        ctx.save(); ctx.translate(this.x, this.y); let s = this.size;
        
        if (this.isLotus && s > 5) {
            // 根据阶段选择图标（不加顶部标记）
            let stageImg;
            if (this.lotusStage === 4) {
                stageImg = IMG.lotus_4;  // 开花
            } else if (this.lotusStage === 3) {
                stageImg = IMG.lotus_3;  // 花苞
            } else {
                stageImg = IMG.lotus_1;  // 荷叶
            }
            
            // 开花状态有微弱发光
            if (this.lotusStage === 4) {
                let gradient = ctx.createRadialGradient(0, 0, s/4, 0, 0, s);
                gradient.addColorStop(0, 'rgba(233,30,99,0.3)');
                gradient.addColorStop(1, 'transparent');
                ctx.fillStyle = gradient;
                ctx.beginPath(); ctx.arc(0, 0, s, 0, 6.28); ctx.fill();
            }
            
            if (stageImg && stageImg.complete) {
                drawSafe(stageImg, -s/2, -s/2, s, s);
        } else {
                // 后备颜色
                let color = this.lotusStage === 4 ? '#E91E63' : (this.lotusStage === 3 ? '#F48FB1' : '#81C784');
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(0, 0, s/2, 0, 6.28); ctx.fill();
            }
        } else if (!this.isLotus) {
            // 🟢 [新浮萍素材] 使用 images/new/duckweed_* 三态素材（按当前密度切换）
            let density = 0;
            if (typeof isHealthyOrDensity === 'number') density = isHealthyOrDensity;
            else density = isHealthyOrDensity ? 0.5 : 0.95;
            let img = null;
            if (density > 1.0 && IMG.duckweed_overflow && IMG.duckweed_overflow.complete) img = IMG.duckweed_overflow;
            else if (density > 0.72 && IMG.duckweed_dense && IMG.duckweed_dense.complete) img = IMG.duckweed_dense;
            else if (IMG.duckweed_normal && IMG.duckweed_normal.complete) img = IMG.duckweed_normal;
            // fallback：旧素材
            if (!img) img = (IMG.plants && IMG.plants[this.typeIdx]) ? IMG.plants[this.typeIdx] : null;
            drawSafe(img, -s/2, -s/2, s, s);
        }
        ctx.restore();
    }
}

class Duck {
    constructor(specialType = null, duckTypeConfig = null) {
        // 🟢 [批次10] 支持传入 duckTypeConfig: { type: 'cleaner' } 或 { type: 'golden' } 等
        this.x = screenWidth/2; this.y = screenHeight/2;
        // 🟢 [水面投影] 为每只鸭子生成唯一 ID（用于投影摆动）
        this.duckId = Math.random() * 10000;
        this.id = this.duckId; // 🟢 [资源重构] 添加 id 属性用于日志
        // 🟢 [水面游泳感] 记录上一帧位置用于计算速度
        this.prevX = this.x;
        this.prevY = this.y;
        this.angle = Math.random() * 6.28;
        this.energy = 100; this.age = 0; this.target = null;
        // 🟢 [鸭子游泳自然化] 移动手感：目标点+缓动+停顿
        this.targetX = null;  // 目标X坐标
        this.targetY = null;  // 目标Y坐标
        this.moveTimer = 0;   // 到达目标后的停顿计时器
        this.pauseDuration = 0; // 停顿时长（0.6-1.4秒）
        this.isSick = false; this.isPanicked = false; 
        this.overeatVal = 0; // 🟢 [前置清理] 保留 overeatVal 用于其他逻辑，但不用于死亡判断
        // 🟢 [移除] 暴食鸭子相关属性已移除
        this.poopTimer = 0; this.hitScale = 1.0; 
        this.lotusEaten = 0; // 🟢 [修复] 天鹅吃荷花计数器（吃了荷花才产钻石）
        this.hungerCostTimer = 0; // 🟢 [饥饿扣费] 每只鸭子独立的扣费计时器（帧数）
        this.onField = false; // 🟢 [鸭棚系统] 默认在鸭棚（新获得的鸭子）
        // 🟢 [批次9] 成长系统校准
        this.eatenDuckweed = 0; // 累计吃到的浮萍数量
        this.growth = 0; // 成长值（0-100）
        this.ageStage = 'young'; // young/prime/old
        // 🟢 [批次18] 购买价格（用于卖价计算）
        this.buyPrice = null;
        
        // 🟢 [移除] 暴食鸭子类型已移除
        if (specialType === 'goose') { this.type = 'goose'; } 
        else if (specialType === 'male' || specialType === 'female') { this.type = specialType; } 
        else { this.type = (Math.random() > 0.5 ? 'male' : 'female'); }

        let maxAvailableLv = Math.min(state.level, 6);
        this.skinLv = Math.floor(Math.random() * maxAvailableLv) + 1;
        if (state.level === 4 && Math.random() < 0.5) this.skinLv = 4;
        
        if (this.type === 'goose') { this.maxLife = 5000; this.diet = 'lotus'; } 
        else { this.diet = 'plant'; this.maxLife = (this.type === 'male') ? CONF.MALE_LIFE : CONF.FEMALE_LIFE; }
        
        // 🟢 [批次10] 鸭子类型系统 - 支持传入类型或随机分配
        if (this.type === 'goose') {
            // 天鹅保持原逻辑
            this.duckType = null;
            this.eatSpeedMultiplier = 1.0;
            this.hungerCost = 1.5;
            this.skills = ['天鹅'];
        } else {
            // 🟢 [批次10] 支持传入类型或随机分配
            let selectedType = null;
            if (duckTypeConfig && duckTypeConfig.type && CONF.DUCK_TYPES[duckTypeConfig.type]) {
                selectedType = duckTypeConfig.type;
            } else {
                // 随机分配类型
                const typeKeys = Object.keys(CONF.DUCK_TYPES);
                selectedType = typeKeys[Math.floor(Math.random() * typeKeys.length)];
            }
            
            this.duckType = selectedType;
            const typeConfig = CONF.DUCK_TYPES[selectedType];
            // 🟢 [鸭子配置系统] 优先从 multipliers 读取，兼容旧字段
            const multipliers = typeConfig.multipliers || typeConfig;
            this.eatSpeedMultiplier = multipliers.eatSpeedMultiplier ?? typeConfig.eatSpeedMultiplier ?? 1.0;
            // 🟢 [批次10] 使用 hungerCostMultiplier 计算最终 hungerCost
            const hungerCostMultiplier = multipliers.hungerCostMultiplier ?? typeConfig.hungerCostMultiplier ?? 1.0;
            this.hungerCost = (typeConfig.hungerCost || 1.0) * hungerCostMultiplier;
            this.skills = typeConfig.skills || [];
            // 🟢 [鸭子配置系统] 保存显示信息
            this.duckName = typeConfig.name || selectedType;
            this.duckIcon = typeConfig.icon;
            this.duckSprite = typeConfig.sprite;
        }
    }
    
    spawnProduct(type, icon, textEmoji) {
        // 🎯 主界面 v5：产品/蛋飞入右侧【warehouse】入口
        const { getRightIconLayout } = require('./ui_layout.js');
        const right = getRightIconLayout();
        let targetX = right.warehouse.x + right.warehouse.w / 2;
        let targetY = right.warehouse.y + right.warehouse.h / 2;

        state.flyItems.push(new FlyItem(
            'product', this.x, this.y, targetX, targetY, 1, icon, textEmoji,
            () => {
                // 🟢 [指令9.2] 统一仓库结构：根据类型产出不同的蛋
                if (type === 'egg') {
                    // 根据鸭子类型决定产出普通蛋还是黄金蛋
                    if (this.duckType === 'golden' || this.duckType === 'breeder') {
                        state.warehouse.egg_golden = (state.warehouse.egg_golden || 0) + 1;
                        spawnFloatText("🥚+1", targetX, targetY + 30, 16, '#FFD700');
                    } else {
                        state.warehouse.egg_normal = (state.warehouse.egg_normal || 0) + 1;
                        spawnFloatText("🥚+1", targetX, targetY + 30, 16, '#4CAF50');
                    }
                }
                // 🟢 [兼容] 保留天鹅蛋（钻石）逻辑
                if (type === 'swan_egg') {
                    state.warehouse.egg_golden = (state.warehouse.egg_golden || 0) + 1; // 天鹅蛋也算黄金蛋
                    spawnFloatText("💎+1", targetX, targetY + 30, 16, '#E91E63');
                }
            }
        ));
    }
    
    update(isFlooded, isExtinct, isBinge) {
        // 🟢 [出战限制] 只有在水面的鸭子才执行更新逻辑
        if (!this.onField) return;
        
        // 🟢 [水面游泳感] 在移动前保存当前位置（用于计算速度）
        this.prevX = this.x;
        this.prevY = this.y;
        
        // 🟢 [前置清理] 移除死亡检查，鸭子永远不会死亡
        // 🟢 [移除] 暴食鸭子逻辑已移除
        if (this.isSick) { 
            this.energy -= 0.5; 
            // 🟢 [前置清理] 移除饿死逻辑，能量最低保持为1
            if (this.energy <= 0) this.energy = 1; 
        }
        
        if (state.emergencyTimer > 0) {
            if(this.energy < 50) this.energy += 0.1;
            this.move(false); 
            return;
        }

        // 🟢 Level 1 新手优化：鸭子成长加速
        this.age += (CONF.DUCK_GROWTH_SPEED || 1);
        let cost = CONF.DUCK_HUNGER_SPEED;
        if (state.isNight) {
            if (this.isPanicked) {
                let panicRate = (this.type === 'goose') ? CONF.PANIC_HUNGER_RATE * 0.5 : CONF.PANIC_HUNGER_RATE;
                cost *= panicRate;
            } else { cost *= CONF.NIGHT_HUNGER_RATE; }
        }
        // 🟢 [修复饿瘦观感] 灭绝时不再通过 energy 表现"饿死"，改为只走金币扣费逻辑
        if (!isExtinct) {
            this.energy -= cost;
        } else {
            // 保持能量在正常区间，避免瘦鸭贴图
            this.energy = Math.max(this.energy, 80);
        }
        if (isBinge && this.energy <= 0) this.energy = 1;
        
        // 🟢 [前置清理] 移除撑死逻辑，overeatVal 仅用于记录，不影响生命
        if (isFlooded) {
            this.overeatVal += 0.5; 
            // 🟢 [前置清理] 移除死亡判断，只记录数值
            if (this.overeatVal > 120) { this.overeatVal = 120; } // 限制最大值
        } else { 
            this.overeatVal = Math.max(0, this.overeatVal - 0.1); 
        }
        
        // 🟢 [移除] 鸭子吃鱼苗逻辑已移除（钓鱼系统已移除）
        
        // 🟢 [饥饿扣费] 移除能量阈值限制，饥饿不影响产蛋效率
        // 原逻辑：energy > 20 才产蛋，现在移除这个限制
        // 🟢 [水质恶化停产] 必须未灭绝 且 水质未严重污染（isFlooded 即密度 > 100%）才产蛋
        if (!isExtinct && !isFlooded) {
            // 🟢 Level 1 新手优化：产蛋间隔可配置
            let baseRate = CONF.LAY_EGG_RATE || 100;
            let rate = isBinge ? Math.floor(baseRate * 0.7) : baseRate;
            
            // 🟢 [批次9] 成长过老惩罚：growth > 80 的鸭 income_rate * 0.85
            let incomeRate = this.growth > 80 ? 0.85 : 1.0;
            // 🟢 [环境系统] 使用统一的环境倍率计算
            const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
            const effective = computeDuckEffectiveMultipliers(duckTypeCfg, state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 }, this);
            
            // 🟢 [批次13] 应用同类型堆叠惩罚
            let sameTypePenaltyMul = 1.0;
            if (state.levelSameTypePenalty > 0) {
                let typeCounts = {};
                state.ducks.forEach(d => {
                    if (d && d.onField && d.duckType) {
                        typeCounts[d.duckType] = (typeCounts[d.duckType] || 0) + 1;
                    }
                });
                let myCount = typeCounts[this.duckType] || 0;
                if (myCount > 5) {
                    let penalty = state.levelSameTypePenalty * 0.08 * (myCount - 5);
                    sameTypePenaltyMul = Math.max(0.6, 1.0 - penalty);
                }
            }
            let finalIncomeRate = incomeRate * effective.income * sameTypePenaltyMul;
            
            if (this.type === 'female' && this.age % Math.floor(rate / finalIncomeRate) === 0) { 
                this.spawnProduct('egg', null, '🥚'); 
            }
            // 🟢 [修复] 天鹅必须吃了荷花才产钻石
            if (this.type === 'goose' && this.lotusEaten > 0 && this.age % 200 === 0) { 
                this.spawnProduct('swan_egg', null, '💎');
                this.lotusEaten--;  // 消耗一次荷花储备
            }
        }
        
        // 🟢 [水质恶化停产] 如果是因为污染停产，偶尔冒个气泡提示
        if (isFlooded && !isExtinct && this.age % 60 === 0 && Math.random() < 0.1) {
            spawnFloatText("🚫水太脏", this.x, this.y - 40, 16, '#F44336');
        }
        
        // 🟢 [前置清理] 移除老死和饿死逻辑，鸭子永远存活
        if (this.energy <= 0) { this.energy = 1; } // 能量最低保持为1
        
        // 🟢 [修复饿瘦观感] 饥饿扣费：只要"吃不到浮萍/灭绝"，就扣钱（先按 isExtinct 做最小可用）
        // 备注：之后我们再把 hungry 判定升级成"本帧实际吃到量不足"，会更真实
        if (isExtinct) {
            this.hungerCostTimer++;
            // 每秒（60帧）扣除一次
            if (this.hungerCostTimer >= 60) {
                this.hungerCostTimer = 0;
                // 🟢 [批次9] 成长过老惩罚：growth > 80 的鸭 hungerCost * 1.15
                let finalHungerCost = this.growth > 80 ? this.hungerCost * 1.15 : this.hungerCost;
                // 🟢 [环境系统] 使用统一的环境倍率计算
                const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
                const effective = computeDuckEffectiveMultipliers(duckTypeCfg, state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 }, this);
                finalHungerCost *= effective.hungerCost;
                state.money = Math.max(-999999, state.money - finalHungerCost);
                // 显示扣费提示（每5秒显示一次，避免刷屏）
                if (Math.random() < 0.2) { // 20% 概率显示，相当于每5秒一次
                    spawnFloatText(`-${finalHungerCost.toFixed(1)}`, this.x, this.y - 20, 14, '#F44336');
                }
            }
        } else {
            // 能量恢复时重置计时器
            this.hungerCostTimer = 0;
        }
        
        this.move(isBinge);
    }
    
    move(isBinge) {
        if (this.isGlutton) {
            // 🟢 [修改] 限制怪鸭活动范围，避免靠近UI组件
            // 安全区域：左右各留80px，顶部留150px，底部留180px
            let safeLeft = 80;
            let safeRight = screenWidth - 80;
            let safeTop = 150;
            let safeBottom = screenHeight - 180;
            
            // 约束位置
            if (this.x < safeLeft) { this.x = safeLeft; this.angle = Math.PI - this.angle; }
            if (this.x > safeRight) { this.x = safeRight; this.angle = Math.PI - this.angle; }
            if (this.y < safeTop) { this.y = safeTop; this.angle = -this.angle; }
            if (this.y > safeBottom) { this.y = safeBottom; this.angle = -this.angle; }
            
            // 🟢 [鸭子类型系统] 应用 eatSpeedMultiplier 到吃浮萍速度
            let baseSuctionSpeed = 8.0;
            let typeSpeedMul = this.eatSpeedMultiplier || 1.0;
            // 🟢 [环境系统] 统一使用环境倍率（避免散落判断）
            const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
            const effective = computeDuckEffectiveMultipliers(
                duckTypeCfg,
                state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 },
                this
            );
            let actualSuctionSpeed = baseSuctionSpeed * typeSpeedMul * effective.eatSpeed;
            let suctionRange = 30; 
            let eatRange = 30; 
            state.plants.forEach(p => {
                if (p.isDead || p.isLotus) return; 
                let dist = Math.hypot(p.x - this.x, p.y - this.y);
                if (dist < suctionRange) {
                    let angle = Math.atan2(this.y - p.y, this.x - p.x);
                    p.x += Math.cos(angle) * actualSuctionSpeed; 
                    p.y += Math.sin(angle) * actualSuctionSpeed;
                    if (dist < eatRange) { p.isDead = true; if (Math.random() < 0.3) spawnParticle(p.x, p.y, '#4CAF50'); }
                }
            });
        }
        const isEdible = (p) => {
            // 🌸 鸭子可以吃：普通浮萍 + 荷叶(stage 1)
            if (this.diet === 'plant') {
                if (!p.isLotus) return true;  // 普通浮萍
                if (p.isLotus && p.lotusStage === 1) return true;  // 荷叶当浮萍吃
                return false;
            }
            // 🌸 鹅可以吃：花苞(stage 3) + 开花(stage 4)，饥饿时也吃普通浮萍
            if (this.diet === 'lotus') { 
                if (p.isLotus && p.lotusStage >= 3) return true;  // 花苞和开花
                if (this.energy < 60 && !p.isLotus) return true;  // 饥饿时吃浮萍
                return false; 
            }
             return false;
        };
        if (this.isPanicked) {
            let speed = CONF.PANIC_MOVE_SPEED || 7.0;
            this.x += Math.cos(this.angle) * speed; this.y += Math.sin(this.angle) * speed;
            // 🎯 Cursor UI：鸭子活动范围限制（左右 40，顶部 120，底部 300）
            const minX = 40, maxX = screenWidth - 40;
            const minY = topOffset + 120, maxY = screenHeight - 300;
            if(this.x < minX || this.x > maxX) { this.angle = Math.PI - this.angle; this.x = Math.max(minX, Math.min(maxX, this.x)); }
            if(this.y < minY || this.y > maxY) { this.angle = -this.angle; this.y = Math.max(minY, Math.min(maxY, this.y)); }
            if (Math.random() < 0.15) this.angle += (Math.random()-0.5) * 3;
            if (this.energy < 90) { for(let p of state.plants) { if (p.isDead) continue; if (isEdible(p) && Math.hypot(p.x - this.x, p.y - this.y) < 30) { p.isDead = true; this.energy = 100; if (p.isLotus) spawnParticle(this.x, this.y, '#E91E63'); break; } } }
            return; 
        }
        if (state.overflowPlants > 0 && this.energy < 90 && this.type !== 'goose') { if (Math.random() < 0.1) { state.overflowPlants--; this.energy = 100; spawnParticle(this.x, this.y, '#4CAF50'); } }
        // 🟢 [鸭子游泳自然化] 移动手感：目标点+缓动+停顿
        let minX = 40;
        let maxX = screenWidth - 40;
        let minY = topOffset + 120;
        let maxY = screenHeight - 300;
        
        // 如果正在停顿，等待（但停顿期间也可以吃附近的浮萍）
        if (this.moveTimer > 0) {
            this.moveTimer--;
            // 🟢 [优化吃浮萍] 停顿期间也可以吃附近的浮萍
            if (this.energy < 100) {
                for(let p of state.plants) { 
                    if (p.isDead || !isEdible(p)) continue; 
                    let dist = Math.hypot(p.x - this.x, p.y - this.y);
                    if (dist < 30) { 
                        p.isDead = true; 
                        this.energy = 100; 
                        this.eatenDuckweed++;
                        // 更新成长值
                        let growthFactor = CONF.GROWTH_FACTOR || 0.5;
                        const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
                        const effective = computeDuckEffectiveMultipliers(duckTypeCfg, state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 }, this);
                        let growthMultiplier = effective.growth;
                        this.growth = Math.min(100, Math.max(0, this.eatenDuckweed * growthFactor * growthMultiplier));
                        if (this.growth < 40) this.ageStage = 'young';
                        else if (this.growth <= 80) this.ageStage = 'prime';
                        else this.ageStage = 'old';
                        if (p.isLotus) spawnParticle(this.x, this.y, '#E91E63');
                        else spawnParticle(p.x, p.y, '#4CAF50');
                        break; 
                    } 
                }
            }
            // 停顿期间轻微随机移动（漂浮感）
            this.x += Math.cos(this.angle) * 0.3;
            this.y += Math.sin(this.angle) * 0.3;
            if (Math.random() < 0.02) this.angle += (Math.random() - 0.5) * 0.3;
            // 边界检查
            if(this.x < minX) { this.x = minX; this.angle = Math.PI - this.angle; }
            if(this.x > maxX) { this.x = maxX; this.angle = Math.PI - this.angle; }
            if(this.y < minY) { this.y = minY; this.angle = -this.angle; }
            if(this.y > maxY) { this.y = maxY; this.angle = -this.angle; }
            return;
        }
        
        // 如果没有目标或目标已死，寻找新目标
        if (!this.target || this.target.isDead) {
            let min = 9999;
            state.plants.forEach(p => {
                if (isEdible(p)) {
                    let d = Math.hypot(p.x - this.x, p.y - this.y);
                    if (d < min) {
                        min = d;
                        this.target = p;
                    }
                }
            });
            
            // 如果没有找到目标，设置一个随机目标点（漂浮）
            if (!this.target) {
                if (!this.targetX || Math.hypot(this.x - this.targetX, this.y - this.targetY) < 5) {
                    this.targetX = minX + Math.random() * (maxX - minX);
                    this.targetY = minY + Math.random() * (maxY - minY);
                }
            } else {
                this.targetX = this.target.x;
                this.targetY = this.target.y;
            }
        } else {
            this.targetX = this.target.x;
            this.targetY = this.target.y;
        }
        
        // 🟢 防御：如果目标在边界外，直接丢弃
        if (this.target && (this.target.x < minX || this.target.x > maxX || this.target.y < minY || this.target.y > maxY)) {
            this.target = null;
            this.targetX = minX + Math.random() * (maxX - minX);
            this.targetY = minY + Math.random() * (maxY - minY);
        }
        
        let speed = isBinge ? 4.5 : 3.0;
        
        if (this.target) {
            let dist = Math.hypot(this.target.x - this.x, this.target.y - this.y);
            let eatRange = this.target.isLotus ? 60 : 25; 
            if (dist < eatRange) { 
                this.target.isDead = true; 
                this.energy = 100;
                
                // 🟢 [批次12] 应用环境乘子到吃浮萍速度（影响吃浮萍效率）
                // 🟢 [环境系统] 使用统一的环境倍率计算
                const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
                const effective = computeDuckEffectiveMultipliers(duckTypeCfg, state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 }, this);

                // 🟢 [批次9] 累计吃到的浮萍数量（用于成长计算）
                if (!this.target.isLotus || this.diet === 'lotus') {
                    this.eatenDuckweed++;
                    // 计算成长：growth = clamp(0, 100, eatenDuckweed * GROWTH_FACTOR)
                    let growthFactor = CONF.GROWTH_FACTOR || 0.5;
                    // 🟢 [环境系统] 使用 effective.growth 倍率（已包含环境惩罚）
                    let growthMultiplier = effective.growth;
                    this.growth = Math.min(100, Math.max(0, this.eatenDuckweed * growthFactor * growthMultiplier));
                    
                    // 🟢 [批次9] ageStage 由 growth 决定
                    if (this.growth < 40) {
                        this.ageStage = 'young';
                    } else if (this.growth <= 80) {
                        this.ageStage = 'prime';
                    } else {
                        this.ageStage = 'old';
                    }
                } 
                
                // 🌸 天鹅吃荷花 - 只有吃到开花阶段(stage 4)才产钻石！
                if (this.diet === 'lotus' && this.target.isLotus) {
                    spawnParticle(this.x, this.y, '#E91E63');
                    
                    if (this.target.lotusStage === 4) {
                        // 🌸 吃到盛开的荷花！获得钻石资格
                        this.lotusEaten++;
                        spawnFloatText("💎", this.x, this.y - 30, 28, '#E91E63');
                        vibrate('medium');
                    } else {
                        // 吃到花苞，可惜没开花
                        spawnFloatText("花苞~", this.x, this.y - 30, 14, '#F48FB1');
                    }
                }
                
                // 🟢 [切换新逻辑] 移除“变异浮萍 -> 产毒”旧机制
                
                this.target = null;
                // 🟢 [优化吃浮萍] 减少停顿时间，提高吃浮萍效率
                this.moveTimer = 12 + Math.floor(Math.random() * 12); // 0.2-0.4秒停顿（从0.6-1.4秒减少）
                this.pauseDuration = this.moveTimer;
            } 
            else {
                // 🟢 [优化吃浮萍] 增加移动速度，提高吃浮萍效率
                this.angle = Math.atan2(this.target.y - this.y, this.target.x - this.x);
                const lerpFactor = 0.25; // 缓动系数（从0.15增加到0.25，移动更快）
                this.x += (this.target.x - this.x) * lerpFactor;
                this.y += (this.target.y - this.y) * lerpFactor;
            }
        } else if (this.targetX !== null && this.targetY !== null) {
            // 🟢 [鸭子游泳自然化] 向随机目标点缓动移动
            const dist = Math.hypot(this.targetX - this.x, this.targetY - this.y);
            if (dist < 5) {
                // 到达随机目标点，停顿
                this.moveTimer = 36 + Math.floor(Math.random() * 48);
                this.pauseDuration = this.moveTimer;
                this.targetX = null;
                this.targetY = null;
            } else {
                this.angle = Math.atan2(this.targetY - this.y, this.targetX - this.x);
                const lerpFactor = 0.12; // 缓动系数（比追目标稍慢）
                this.x += (this.targetX - this.x) * lerpFactor;
                this.y += (this.targetY - this.y) * lerpFactor;
            }
        } else {
            // 没有目标时的轻微随机移动
            this.x += Math.cos(this.angle) * (speed * 0.3);
            this.y += Math.sin(this.angle) * (speed * 0.3);
            if(Math.random() < 0.05) this.angle += (Math.random() - 0.5) * 0.5;
        }
        
        // 边界检查
        if(this.x < minX) { this.x = minX; this.angle = Math.PI - this.angle; }
        if(this.x > maxX) { this.x = maxX; this.angle = Math.PI - this.angle; }
        if(this.y < minY) { this.y = minY; this.angle = -this.angle; }
        if(this.y > maxY) { this.y = maxY; this.angle = -this.angle; }
        // 🟢 [出战限制] 只与在水面的其他鸭子碰撞
        state.ducks.forEach(other => { if (other === this || !other.onField) return; let dx = this.x - other.x, dy = this.y - other.y, d = Math.hypot(dx, dy); if (d < 30 && d > 0) { let force = (30 - d) / 30; this.x += (dx / d) * force * 1.5; this.y += (dy / d) * force * 1.5; } });
    }
    
    // 🟢 [前置清理] die() 方法已禁用，鸭子永远不会死亡
    // die(reason) { ... }
    
    draw() {
        // 🟢 [水面游泳感] 绘制顺序：ripple → shadow → duck → reflection
        if (this.onField) {
            this.drawWaterRipple();  // 1. 水波纹（最底层）
            this.drawWaterShadow();  // 2. 投影
            this.drawDuckReflection();  // 3. 倒影（在鸭子下方）
        }
        
        // 🟢 [批次F] 鸭子移动时轻微左右摆动（±2px）
        const dx = this.x - this.prevX;
        const dy = this.y - this.prevY;
        const speed = Math.hypot(dx, dy);
        const swayAmp = Math.min(2, speed * 0.8); // 移动越快越明显，最大±2px
        const swayX = (this.onField && swayAmp > 0.2) ? (Math.sin((state.frameCount || 0) * 0.20 + this.duckId) * swayAmp) : 0;

        // 🟢 [资源重构] 彻底禁止老鸭子出现，只使用新鸭子 sprite
        // 🟢 [任务⑯] 成长阶段视觉差异：young稍小，prime正常，old稍大+明度略低
        let growth = this.growth !== undefined ? this.growth : (this.age || 0);
        let growthStage = growth < 40 ? 'young' : (growth <= 80 ? 'prime' : 'old');
        let stageScale = growthStage === 'young' ? 0.96 : (growthStage === 'prime' ? 1.00 : 1.04);
        let stageAlpha = growthStage === 'old' ? 0.88 : 1.0;
        
        ctx.save(); 
        ctx.translate(this.x + swayX, this.y);
        ctx.scale(stageScale, stageScale);
        ctx.globalAlpha = stageAlpha;
        if (Math.cos(this.angle) > 0) ctx.scale(-1, 1);
        let sprite = null;
        
        // 天鹅特殊处理
        if (this.type === 'goose') { 
            sprite = IMG.item_goose; 
            if (IMG.black_swan && IMG.black_swan.complete) sprite = IMG.black_swan; 
        } else {
            // 🟢 [资源重构] 只允许使用 duckSprites 或 fallback 到 IMG.duck
            // 禁止任何 male/female/level 分支取图
            if (this.duckType && IMG.duckSprites && IMG.duckSprites[this.duckType]) {
                sprite = IMG.duckSprites[this.duckType];
                // 🟢 [资源重构] 只打印一次或每只鸭创建时打印
                if (!this._spriteLogged) {
                    console.log('[DUCK_SPRITE]', this.id, this.duckType, sprite.src);
                    this._spriteLogged = true;
                }
            } else {
                // fallback 到默认鸭子
                sprite = IMG.duck;
                if (!this._spriteLogged) {
                    console.log('[DUCK_SPRITE]', this.id, this.duckType || 'normal', sprite.src || 'fallback');
                    this._spriteLogged = true;
                }
            }
        }
        
        if (sprite && sprite.complete) {
            drawSafe(sprite, -25, -25, 50, 50);
        } else {
            ctx.fillText("🦆", -10, 5);
        }
        
        // 🟢 [任务⑯] 身份识别：每只鸭子在头顶显示一个很小的icon或颜色点
        if (this.onField) {
            ctx.save();
            ctx.globalAlpha = 1.0; // 恢复透明度
            ctx.translate(0, -35); // 移到头顶
            
            // 使用duckId生成唯一颜色（基于hash）
            const hash = (this.duckId || this.id || 0) % 360;
            const hue = hash;
            ctx.fillStyle = `hsl(${hue}, 70%, 50%)`;
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fill();
            
            // 或者显示成长阶段图标
            if (growthStage === 'prime' && IMG.duck_status_prime && IMG.duck_status_prime.complete) {
                ctx.globalAlpha = 0.8;
                drawSafe(IMG.duck_status_prime, -8, -8, 16, 16);
            } else if (growthStage === 'old' && IMG.duck_status_old && IMG.duck_status_old.complete) {
                ctx.globalAlpha = 0.7;
                drawSafe(IMG.duck_status_old, -8, -8, 16, 16);
            }
            ctx.restore();
        }
        
        // 🟢 [批次9] 仅当打开鸭棚弹窗时，在水面鸭上方显示 growth%
        if (this.onField && state.showBarn) {
            ctx.save();
            ctx.globalAlpha = 1.0; // 恢复透明度
            ctx.font = "10px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#333';
            ctx.strokeStyle = '#FFF';
            ctx.lineWidth = 2;
            let growthText = `${growth.toFixed(0)}%`;
            ctx.strokeText(growthText, 0, -50);
            ctx.fillText(growthText, 0, -50);
            ctx.restore();
        }
        // 🟢 [移除] 暴食鸭子血条绘制已移除
        if (this.isPanicked) { ctx.save(); let shakeX = Math.random() * 4 - 2; let shakeY = Math.random() * 4 - 2; ctx.font = "30px Arial"; ctx.fillText("😱", shakeX, -40 + shakeY); ctx.restore(); } 
        else if (this.isSick && IMG.duck_sick && IMG.duck_sick.complete) { ctx.save(); let alpha = 0.5 + 0.5 * Math.sin(state.frameCount * 0.2); ctx.globalAlpha = alpha; drawSafe(IMG.duck_sick, -10, -50, 20, 20); ctx.restore(); } 
        else if (this.overeatVal > 0) { ctx.font = "20px Arial"; ctx.fillText("🤢", 0, -45); }
        // 🟢 [资源重构] 移除 Lv 显示，不再显示 male/female/level 标签
        
        if (state.emergencyTimer > 0 && state.frameCount % 10 < 5) {
             ctx.fillStyle = '#00BCD4'; ctx.fillRect(-15, -22, 30, 3);
        } else { 
            let barColor = this.energy < 30 ? '#F44336' : (this.energy < 60 ? '#FFC107' : '#4CAF50'); 
            if (this.isSick) barColor = '#9C27B0'; 
            if (this.isPanicked) barColor = (state.frameCount % 10 < 5) ? '#F44336' : '#FFF'; 
            if (this.overeatVal > 0) { barColor = '#9C27B0'; ctx.fillStyle = '#EEE'; ctx.fillRect(-15, -22, 30, 3); ctx.fillStyle = barColor; ctx.fillRect(-15, -22, 30 * (this.overeatVal/120), 3); } 
            else { ctx.fillStyle = barColor; ctx.fillRect(-15, -22, 30 * (this.energy/100), 3); } 
        }
        ctx.restore();
    }
    
    // 🟢 [鸭子游泳自然化] 绘制椭圆水波纹效果
    drawWaterRipple() {
        if (!this.onField) return;
        
        ctx.save();
        const frame = state.frameCount || 0;
        const dx = this.x - this.prevX;
        const dy = this.y - this.prevY;
        const speed = Math.hypot(dx, dy);

        // 只在移动时生成/显示水波（速度阈值）
        if (speed < 0.2) { ctx.restore(); return; }

        // 初始化波纹系统
        if (!this._ripples) {
            this._ripples = [];
        }
        
        // 根据速度触发新波纹（每8-16帧生成一次）
        const speedThreshold = 0.3;
        if (speed > speedThreshold) {
            if (!this._lastRippleFrame) this._lastRippleFrame = 0;
            const framesSinceLastRipple = frame - this._lastRippleFrame;
            const rippleInterval = 8 + Math.floor((this.duckId % 8)); // 8-16帧间隔
            
            if (framesSinceLastRipple >= rippleInterval) {
                // 生成椭圆波纹（不规则椭圆，长轴方向随机）
                const baseRadiusX = 20 + (this.duckId % 10); // 20-30基础半径X
                const baseRadiusY = 15 + (this.duckId % 8); // 15-23基础半径Y（更扁）
                const rotation = (this.duckId % 360) * Math.PI / 180; // 随机旋转角度
                
                this._ripples.push({
                    x: this.x,
                    y: this.y + 25, // 水面位置
                    radiusX: baseRadiusX,
                    radiusY: baseRadiusY,
                    rotation: rotation,
                    startFrame: frame,
                    life: 36 // 0.6秒生命周期
                });
                this._lastRippleFrame = frame;
            }
        }
        
        // 更新和绘制波纹
        const duckHeight = 50;
        const y0 = this.y + duckHeight * 0.35;
        
        this._ripples = this._ripples.filter(ripple => {
            const age = frame - ripple.startFrame;
            if (age > ripple.life) return false; // 移除过期波纹
            
            const t = age / ripple.life; // 0..1
            const alpha = 0.18 * (1 - t);
            const scale = 1 + t * 0.8; // 波纹扩散
            
            ctx.save();
            ctx.translate(ripple.x, y0);
            ctx.rotate(ripple.rotation); // 应用随机旋转
            ctx.globalAlpha = alpha;
            
            // 绘制椭圆波纹（外圈）
            ctx.strokeStyle = 'rgba(255,255,255,0.4)';
            ctx.lineWidth = 1.5;
            ctx.shadowBlur = 12;
            ctx.shadowColor = 'rgba(255,255,255,0.2)';
            
            ctx.beginPath();
            ctx.ellipse(0, 0, ripple.radiusX * scale, ripple.radiusY * scale, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            // 内圈（更弱）
            ctx.globalAlpha = alpha * 0.6;
            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(0, 0, ripple.radiusX * scale * 0.7, ripple.radiusY * scale * 0.7, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.restore();
            return true; // 保留未过期的波纹
        });
        
        ctx.restore();
    }
    
    // 🟢 [水面投影] 绘制水面投影效果
    drawWaterShadow() {
        ctx.save();
        
        // 🟢 [批次F] 2️⃣ 鸭子投影重做：不规则椭圆 + 水面主色压暗 10–15% + 边缘完全模糊 + 延迟 1–2 帧
        const env = state.env || {};
        const base = (() => {
            if (env.water === 'polluted') return { r: 48, g: 118, b: 78 };
            if (env.weather === 'cold') return { r: 70, g: 140, b: 170 };
            if (env.weather === 'heat') return { r: 72, g: 130, b: 150 };
            return { r: 52, g: 150, b: 170 }; // normal
        })();
        const dark = 0.88; // 压暗 12%
        const sr = Math.floor(base.r * dark);
        const sg = Math.floor(base.g * dark);
        const sb = Math.floor(base.b * dark);
        const shadowColor = `rgba(${sr},${sg},${sb},0.18)`;

        // 延迟 1–2 帧的位置跟随
        this._shadowHist = this._shadowHist || [];
        this._shadowHist.push({ x: this.x, y: this.y });
        if (this._shadowHist.length > 4) this._shadowHist.shift();
        const delayed = this._shadowHist.length >= 3 ? this._shadowHist[this._shadowHist.length - 3] : this._shadowHist[0];
        
        // 不规则椭圆：叠 3 个轻微错位的椭圆（边缘靠 blur 融合）
        const time = (state.frameCount || 0) * 0.08 + this.duckId;
        const sway = Math.sin(time) * 1.2;
        const cx = delayed.x;
        const cy = delayed.y + 25 + sway;
        const w = 36 + Math.sin(time * 0.9) * 2.5;
        const h = 12 + Math.cos(time * 0.7) * 1.2;

        ctx.globalAlpha = 1;
        ctx.fillStyle = shadowColor;
        ctx.shadowBlur = 18;
        ctx.shadowColor = shadowColor;

        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.52, h * 0.48, 0.12, 0, Math.PI * 2);
        ctx.ellipse(cx - 2.2, cy + 0.6, w * 0.40, h * 0.44, -0.18, 0, Math.PI * 2);
        ctx.ellipse(cx + 2.6, cy - 0.4, w * 0.38, h * 0.40, 0.22, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
    
    // 🟢 [鸭子游泳自然化] 绘制倒影效果
    drawDuckReflection() {
        if (!this.onField) return;
        
        ctx.save();
        ctx.globalAlpha = 0.12; // 倒影透明度
        
        // 获取鸭子sprite
        let sprite = null;
        if (this.type === 'goose') {
            sprite = IMG.item_goose;
            if (IMG.black_swan && IMG.black_swan.complete) sprite = IMG.black_swan;
        } else {
            if (this.duckType && IMG.duckSprites && IMG.duckSprites[this.duckType]) {
                sprite = IMG.duckSprites[this.duckType];
            } else {
                sprite = IMG.duck;
            }
        }
        
        if (sprite && sprite.complete) {
            // 倒影位置：在鸭子下方，y轴翻转
            const reflectionY = this.y + 25; // 倒影在水面下方
            ctx.translate(this.x, reflectionY);
            ctx.scale(1, -1); // y轴翻转
            if (Math.cos(this.angle) > 0) ctx.scale(-1, 1); // 保持左右方向
            
            // 轻微模糊效果（通过缩放实现）
            ctx.globalAlpha = 0.12;
            drawSafe(sprite, -25, -25, 50, 50);
        }
        
        ctx.restore();
    }
}

class Dog {
    constructor() {
        this.x = screenWidth - 30; 
        this.y = screenHeight - 200;
        this.state = 'sit';  // 'sit' | 'run' | 'eat' | 'sleep' | 'tired'
        this.target = null;
        this.isPaid = true;
        this.eatTimer = 0; 
        
        // 🐕 [新增] 疲劳系统
        this.energy = 100;           // 体力值 (0-100)
        this.maxEnergy = 100;
        this.ignoreTimer = 0;        // 无视敌人的冷却（显示💤气泡）
        this.bubbleText = '';        // 气泡文字
    }
    
    // 🐕 [新增] 恢复体力（玩家抚摸）
    recover(amount) {
        let oldEnergy = this.energy;
        this.energy = Math.min(this.maxEnergy, this.energy + amount);
        let recovered = this.energy - oldEnergy;
        if (recovered > 0) {
            spawnFloatText(`体力+${recovered}`, this.x, this.y - 40, 18, '#4CAF50');
            this.bubbleText = '❤️';
            setTimeout(() => { this.bubbleText = ''; }, 800);
        }
        return recovered;
    }
    
    // 🐕 [新增] 自然缓慢恢复体力
    naturalRecover() {
        // 每5秒恢复1点体力（很慢，迫使玩家手动照顾）
        if (state.frameCount % 300 === 0 && this.energy < this.maxEnergy) {
            this.energy = Math.min(this.maxEnergy, this.energy + 1);
        }
    }
    
    update() {
        // 狗粮费用
        if (state.frameCount % CONF.DOG_FEE_INTERVAL === 0) {
            if (state.money >= CONF.DOG_FEE) { 
                state.money -= CONF.DOG_FEE; 
                this.isPaid = true; 
                this.state = 'eat'; 
                this.eatTimer = 60; 
                // 吃狗粮也恢复少量体力
                this.energy = Math.min(this.maxEnergy, this.energy + 5);
                spawnFloatText(`-${CONF.DOG_FEE.toFixed(2)}`, this.x, this.y - 30, 16, '#795548'); 
            } else { 
                this.isPaid = false; 
                this.state = 'sleep'; 
                showMsg("🐕 狗粮断供，大黄罢工了！"); 
            }
        }
        
        // 自然恢复
        this.naturalRecover();
        
        // 无视计时器递减
        if (this.ignoreTimer > 0) this.ignoreTimer--;
        
        if (!this.isPaid) return; 

        // 🐕 [修改] 疲劳机制：体力影响追击意愿
        const FATIGUE_THRESHOLD = 40;

        if (state.weasels.length > 0) {
            let minD = 9999;
            let nearestWeasel = null;
            state.weasels.forEach(w => {
                let d = Math.hypot(w.x - this.x, w.y - this.y);
                if(d < minD) { minD = d; nearestWeasel = w; }
            });
            
            // 判断是否响应
            let willRespond = true;
            if (this.energy <= FATIGUE_THRESHOLD) {
                // 疲惫状态：概率无视敌人
                let ignoreChance = (100 - this.energy) / 100;  // energy=30 -> 70%概率无视
                if (Math.random() < ignoreChance && this.ignoreTimer <= 0) {
                    willRespond = false;
                    this.ignoreTimer = 180;  // 3秒冷却
                    this.bubbleText = '💤';
                    this.state = 'tired';
                    spawnFloatText("...", this.x, this.y - 50, 20, '#9E9E9E');
                }
            }
            
            if (willRespond && nearestWeasel) {
                this.target = nearestWeasel;
                this.state = 'run';
                this.eatTimer = 0;
                this.bubbleText = '';
            }
        }

        if (this.state === 'eat') { 
            this.eatTimer--; 
            if (this.eatTimer <= 0) this.state = 'sit'; 
            return; 
        }
        
        if (this.state === 'tired') {
            // 疲惫状态：原地喘气，不追击
            if (this.ignoreTimer <= 0) {
                this.state = 'sit';
                this.bubbleText = '';
            }
            return;
        }

        if (this.state === 'run' && this.target && !this.target.isDead) {
            let dx = this.target.x - this.x;
            let dy = this.target.y - this.y;
            let dist = Math.hypot(dx, dy);
            
            // 追击消耗体力（每帧0.1点）
            this.energy = Math.max(0, this.energy - 0.1);
            
            if (dist < 40) { 
                this.target.isDead = true; 
                spawnFloatText("汪汪！", this.x, this.y, 24, '#FF9800');
                // 成功驱赶额外消耗15点体力
                this.energy = Math.max(0, this.energy - 15);
                this.target = null;
                this.state = 'sit'; 
            } else {
                this.x += (dx / dist) * 9; 
                this.y += (dy / dist) * 9;
            }
        } else {
            let homeX = screenWidth - 30, homeY = screenHeight - 200;
            let dx = homeX - this.x, dy = homeY - this.y;
            if (Math.hypot(dx, dy) > 10) { 
                this.x += dx * 0.05; 
                this.y += dy * 0.05; 
                if (this.state !== 'tired') this.state = 'run'; 
            } else { 
                if (this.state !== 'tired') this.state = 'sit'; 
            }
        }
    }
    
    draw() {
        ctx.save(); 
        ctx.translate(this.x, this.y);
        
        let img = IMG.dog_sit;
        if (this.state === 'run') img = IMG.dog_run; 
        else if (this.state === 'eat') img = IMG.dog_eat; 
        else if (this.state === 'sleep' || this.state === 'tired') img = IMG.dog_sleep;
        
        // 体力极低时显示趴着的样子
        if (this.energy < 20 && this.state !== 'run') {
            img = IMG.dog_sleep;
        }
        
        if(img && img.complete) drawSafe(img, -30, -30, 60, 60); 
        else { ctx.font = "40px Arial"; ctx.textAlign = 'center'; ctx.fillText("🐕", 0, 10); }
        
        // 疲惫/睡眠气泡
        if (this.state === 'sleep' || this.state === 'tired' || this.bubbleText) {
            ctx.font = "20px Arial";
            ctx.textAlign = 'center';
            ctx.fillText(this.bubbleText || '💤', 15, -25);
        }
        
        // 🐕 [新增] 体力条（体力<60时显示）
        if (this.energy < 60) {
            let barW = 40, barH = 5;
            let barX = -barW/2, barY = -42;
            
            // 背景
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
            
            // 体力条颜色
            let ratio = this.energy / this.maxEnergy;
            let color = ratio > 0.4 ? '#FFC107' : (ratio > 0.2 ? '#FF9800' : '#F44336');
            ctx.fillStyle = color;
            ctx.fillRect(barX, barY, barW * ratio, barH);
            
            // 体力数字
            ctx.font = "bold 10px Arial";
            ctx.fillStyle = '#FFF';
            ctx.fillText(Math.floor(this.energy), 0, barY - 3);
        }
        
        ctx.restore();
    }
}

class Weasel {
    constructor() {
        this.isLeft = Math.random() > 0.5;
        this.x = this.isLeft ? -50 : screenWidth + 50;
        this.y = Math.random() * (screenHeight - 300) + 150;
        this.isDead = false;
        this.target = null;
    }
    update() {
        if (!this.target || this.target.isDead) {
            // 🟢 [出战限制] 只计算在水面的鸭子
            let liveDucks = state.ducks.filter(d => d.onField); 
            if (liveDucks.length > 0) { this.target = liveDucks[Math.floor(Math.random() * liveDucks.length)]; } 
            else { this.x += this.isLeft ? -3 : 3; if (this.x < -100 || this.x > screenWidth + 100) this.isDead = true; return; }
        }
        let dx = this.target.x - this.x; let dy = this.target.y - this.y;
        let dist = Math.hypot(dx, dy);
        let speed = CONF.WEASEL_SPEED || 3.0;
        // 🟢 [前置清理] 黄鼠狼不再能杀死鸭子，只标记为被偷（但鸭子不会消失）
        if (dist < 20) { 
            spawnFloatText("🦆被偷了!", this.x, this.y, 24, 'red'); 
            try { vibrate('heavy'); } catch(e){} 
            this.target = null; 
        } 
        else { this.x += (dx / dist) * speed; this.y += (dy / dist) * speed; }
    }
    draw() {
        ctx.save(); ctx.translate(this.x, this.y);
        if (this.target && this.target.x > this.x) ctx.scale(-1, 1);
        if (IMG.icon_weasel && IMG.icon_weasel.complete) { drawSafe(IMG.icon_weasel, -30, -30, 60, 60); } else { ctx.fillStyle = '#795548'; ctx.font = "40px Arial"; ctx.fillText("🐺", -10, 5); }
        ctx.restore();
    }
}

class Drifter {
    constructor(type, startX, startY) {
        this.type = type; 
        this.x = startX || Math.random() * (screenWidth - 60) + 30;
        this.y = startY || -60;
        this.isDead = false;
        this.rotation = Math.random() * 6.28;
        
        if (type === 'trash') { this.img = Math.random() > 0.5 ? IMG.garbage_1 : IMG.garbage_2; this.size = 60; this.speed = CONF.TRASH_SPEED || 3.5; } 
        else if (type === 'poop') { this.img = null; this.size = 50; this.speed = 3.0; } 
        else { this.img = IMG.chest; this.size = 70; this.speed = (CONF.TRASH_SPEED || 3.5) * 1.5; }
    }
    update() {
        this.y += this.speed;
        this.rotation += 0.05;
        if (this.y > screenHeight + 60) this.isDead = true;
        
        if (this.type === 'poop' && !this.isDead) {
            state.ducks.forEach(duck => {
                // 🟢 [出战限制] 只检查在水面的鸭子
                if (duck.onField && !duck.isSick && Math.hypot(this.x - duck.x, this.y - duck.y) < 40) {
                    duck.isSick = true;
                    this.isDead = true;
                    spawnFloatText("恶心!🤢", duck.x, duck.y, 24, '#795548');
                    try { vibrate('medium'); } catch(e){}
                }
            });
        }
    }
    draw() {
        if (this.type === 'poop') { ctx.save(); ctx.translate(this.x, this.y); ctx.font = "40px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("💩", 0, 0); ctx.restore(); return; }
        if (!this.img || !this.img.complete) return;
        ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.rotation);
        drawSafe(this.img, -this.size/2, -this.size/2, this.size, this.size);
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, c) { this.x=x; this.y=y; this.c=c; this.life=1; this.vx=(Math.random()-0.5)*10; this.vy=(Math.random()-0.5)*10; }
    update() { this.x+=this.vx; this.y+=this.vy; this.life-=0.1; }
    draw() { ctx.globalAlpha=Math.max(0,this.life); ctx.fillStyle=this.c; ctx.fillRect(this.x,this.y,6,6); ctx.globalAlpha=1; }
}

module.exports = { state, spawnPlants, spawnParticle, spawnFloatText, showMsg, getEnvMultiplier, computeDuckEffectiveMultipliers, Plant, Duck, Particle, Drifter, Weasel, Dog, FlyItem };
