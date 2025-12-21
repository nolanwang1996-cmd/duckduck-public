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
    // 🟢 [补给扩展] buff 状态
    buffs: {
        growthBoostTimer: 0,
        growthMultiplier: 1.0,
        growthAcc: 0,
        harvestBotTimer: 0
    },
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
    unlockedDuckTypes: ['normal'],  // 初始解锁
    showRank: false, rankTab: 'friend', showGuide: false, guideScroll: 0,
    rankScroll: 0, popupScroll: 0,
    showWarehouse: false, showLivestock: false, showBag: false, showDogMenu: false, showBarn: false, showDuckTypeSelect: false,
    // 🟢 [批次D] 补给系统（Shop/Bag/Gear）统一入口
    showSupply: false,
    supplyTab: 'shop', // 'shop' | 'bag' | 'gear'
    supplyShopPage: 0,
    supplyNotice: { text: '', type: 'info', expires: 0 },
    supplyShopPage: 0,
    // ✅ [战术卡牌买鸭系统] 买鸭弹窗状态
    shopUI: {
        open: false,
        step: 'tactics', // 'tactics' | 'ducks' | 'all'
        selectedTacticId: null,
        selectedDuckId: null
    },
    isPausedByUI: false, // ✅ 弹窗打开时暂停时间流逝
    // 🟢 [指令9.2] 仓库弹窗Tab
    warehouseTab: 'inventory', // 'inventory' | 'orders'
    // 🟢 [指令9.3] 订单系统
    orders: [], // 当前订单列表
    selectedBagId: null,
    // 📱 [智能急单系统] 本局是否已触发急单
    hasTriggeredFlashOrder: false,
    // 🟢 [弹窗系统重构] Modal Manager
    modal: { type: null, payload: {} },
    // 🟢 [Screen Router] 屏幕路由
    screen: 'lobby', // 'lobby' | 'game' | 'collection'
    showPause: false,
    showStory: false, storyScroll: 0,
    // 🟢 [已删除] 关卡码和研究系统已移除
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
        weather: 'normal',  // 'normal' | 'cold' | 'heat' | 'fog' | 'drought'
        water: 'normal',   // 'normal' | 'polluted'
        intensity: 1.0,     // 环境强度（用于缩放惩罚）
        wind: false         // 🟢 [风系统] 是否有风
    },
    // 🎨 [深度UI优化] 智能情报系统 (Smart Ticker)
    ticker: {
        messages: [],      // 队列: { text, type, time, priority }
        current: null,     // 当前显示的消息
        timer: 0,          // 当前消息显示时间
        history: []       // (可选) 历史记录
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
        discoveredTypes: ['normal']  // 已发现的鸭子类型（默认已发现基础类型）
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
    // 🌸 [生态共鸣] 生态共鸣系统状态
    harmonyTimer: 0,           // 保持完美生态的帧数
    isHarmonyActive: false,    // 是否处于共鸣状态（有金荷花存在时）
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
    // 🏠 [鸭棚管理员] 管理员系统状态
    barn: {
        managerId: null,      // 当前担任管理员的鸭子ID (必须在 barnDuckIds 中)
        isAutoSwapOn: false   // 自动化开关状态
    },
    // 🟢 [新增] 动态行情系统
    market: {
        trend: 'normal',      // 'slump' | 'normal' | 'boom'
        multiplier: 1.0,      // 价格倍率
        nextUpdate: 2700,     // 下次刷新倒计时 (45秒 * 60帧)
        nextTrendHint: '',    // 下期预告
        tickerOffset: 0       // 播报滚动偏移
        ,
        lockTimer: 0,
        locked: false
    },
    decayPausedTimer: 0,       // 🧊 冷冻包暂停腐烂倒计时
    // 🟢 [新增] 腐烂系统计时器
    decayTimer: 900,          // 腐烂倒计时 (15秒 * 60帧)
    warehouseShake: 0,        // 仓库按钮抖动
    
    // ✅ [战术统计系统] 记录战术采用情况
    tacticStats: {
        selected: null,        // 当前主战术 id
        main: null,            // 结算时计算的主战术（净收益最高）
        used: {},               // { tacticId: { income, expense, actions } }
        lastSwitchAt: 0         // 最后切换战术的时间
    },
    
    // ✅ [战术成就系统] 记录战术成就状态
    tacticAchievement: {
        streak: 0,              // 连续成功次数
        lastTactic: null,       // 上一次使用的战术
        unlocked: {}            // { tacticId: true } 已解锁的战术成就
    },
    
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
    
    // 🟢 [切换新逻辑] 移除"养虾/变异浮萍/污染(扁扁)"旧系统字段
    
    // 🎭 [AI导演系统] 玩家画像
    playerProfile: {
        style: 'balanced', // 'rusher', 'capitalist', 'idler', 'struggler', 'balanced'
        winStreak: 0,
        loseStreak: 0,
        history: [] // 记录最近5关的 { netProfit, timeUsed, fines }
    },
    
    // 🌿 [生态平衡系统] 生态密度状态（每秒更新一次）
    ecoDensity: 0,  // 当前生态密度 (0-1)
    ecoStatus: 'balanced' // 'scarcity' | 'balanced' | 'polluted'
};

/**
 * 🟢 [荷叶保护区域] 检测点是否在荷叶保护区域内
 * 基于固定位置（背景图中的荷叶位置），而不是动态检测植物对象
 * @param {number} x - 检测点的x坐标
 * @param {number} y - 检测点的y坐标
 * @param {number} radius - 检测半径（默认0，只检测点本身）
 * @returns {boolean} 是否在保护区域内
 */
function isInLotusProtectionZone(x, y, radius = 0) {
    const { screenWidth, screenHeight } = require('./env.js');
    
    // 🟢 [荷叶保护区域] 基于固定位置（背景图尺寸750x1626）
    // 截图尺寸：750x1626
    // 左边荷叶：x:0, y:626, 保护面积200x180
    // 需要根据实际屏幕尺寸缩放
    const refWidth = 750;
    const refHeight = 1626;
    const scaleX = screenWidth / refWidth;
    const scaleY = screenHeight / refHeight;
    
    // 定义多个荷叶保护区域（基于截图位置）
    const lotusZones = [
        // 左边荷叶（用户提供的位置）
        { x: 0, y: 626, w: 200, h: 180 },
        // 可以根据截图添加更多荷叶位置
        // 例如：中间、右边等位置的荷叶
        // { x: 300, y: 500, w: 180, h: 160 },
        // { x: 550, y: 700, w: 200, h: 180 },
    ];
    
    // 检查是否在任何保护区域内
    for (let zone of lotusZones) {
        const scaledX = zone.x * scaleX;
        const scaledY = zone.y * scaleY;
        const scaledW = zone.w * scaleX;
        const scaledH = zone.h * scaleY;
        
        // 检查点（或检测半径）是否与保护区域重叠
        const left = scaledX - radius;
        const right = scaledX + scaledW + radius;
        const top = scaledY - radius;
        const bottom = scaledY + scaledH + radius;
        
        if (x >= left && x <= right && y >= top && y <= bottom) {
            return true;
        }
    }
    
    return false;
}

function spawnPlants(n) { 
    const maxVisible = Number(CONF.MAX_VISIBLE_COUNT || 1200) || 1200;
    if (!state.overflowPlants) state.overflowPlants = 0;
    let spawned = 0;
    for(let i=0;i<n;i++) {
        // 🟢 [性能优化] 屏幕可见浮萍上限：超过上限后转为 overflowPlants 计数，避免 plants 数组无限膨胀
        if (state.plants.length >= maxVisible) {
            state.overflowPlants++;
            continue;
        }

        let attempts = 0;
        let plant = null;
        // 🟢 [荷叶保护区域] 浮萍生成时避开荷叶保护区域
        do {
            plant = new Plant();
            if (!isInLotusProtectionZone(plant.x, plant.y, plant.size / 2)) {
                break; // 不在保护区域内，可以使用
            }
            attempts++;
            if (attempts > 20) break; // 避免无限循环
        } while (true);
        
        if (plant) {
            state.plants.push(plant);
            spawned++;
        }
    }
    if (spawned > 0) state._plantsVersion = (state._plantsVersion || 0) + 1;
}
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
    state.notifications = []; // 清理旧提示，避免消息堆叠
    state.notifications.push({text:t, life:80, toastId: toastId}); 
}

/**
 * 🟢 [批次12] 获取环境乘子（寒冷/夜晚对鸭子的影响）
 * @param {string} duckType - 鸭子类型
 * @param {object} gameState - 游戏状态
 * @returns {object} - { incomeMul, hungerMul, eatMul } 环境倍率
 */
/**
 * 🟢 [扩展系统] 计算成长阶段对鸭子的影响
 * @param {string} ageStage - 成长阶段 (young/prime/old)
 * @returns {Object} 阶段倍率 { eatSpeed, income, hungerCost, growth, eggRate }
 */
function getGrowthStageMultipliers(ageStage) {
    switch (ageStage) {
        case 'young':
            // 幼年：成长速度慢，产蛋率低，吃浮萍效率差
            return {
                eatSpeed: 0.7,
                income: 0.8,
                hungerCost: 0.9,
                growth: 1.2,  // 成长速度快
                eggRate: 0.5
            };
        case 'prime':
            // 成年：正常生产效率
            return {
                eatSpeed: 1.0,
                income: 1.0,
                hungerCost: 1.0,
                growth: 1.0,
                eggRate: 1.0
            };
        case 'old':
            // 老年：生产效率下降，但可能能下更多的蛋
            return {
                eatSpeed: 0.85,
                income: 0.9,
                hungerCost: 1.1,
                growth: 0.8,
                eggRate: 1.3  // 产蛋更多
            };
        default:
            return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0, growth: 1.0, eggRate: 1.0 };
    }
}

/**
 * 🟢 [扩展系统] 计算性格对鸭子的影响
 * @param {Object} personality - 性格配置 { type, description }
 * @returns {Object} 性格倍率 { eatSpeed, income, hungerCost, growth, weatherResist }
 */
function getPersonalityMultipliers(personality) {
    if (!personality || !personality.type) {
        return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0, growth: 1.0, weatherResist: 1.0 };
    }
    
    switch (personality.type) {
        case 'active':
            // 好动：活跃的鸭子更快吃掉浮萍，产蛋较多
            return {
                eatSpeed: 1.2,
                income: 1.1,
                hungerCost: 1.1,
                growth: 1.0,
                weatherResist: 0.9  // 更容易受天气影响
            };
        case 'lazy':
            // 懒惰：吃浮萍较慢，但不容易受天气影响
            return {
                eatSpeed: 0.85,
                income: 0.95,
                hungerCost: 0.8,
                growth: 0.95,
                weatherResist: 1.2  // 不容易受天气影响
            };
        case 'greedy':
            // 吃货：食量大，吃浮萍快，但容易受到天气和饲料的影响
            return {
                eatSpeed: 1.15,
                income: 1.2,
                hungerCost: 1.3,
                growth: 0.9,
                weatherResist: 0.7  // 容易受天气影响
            };
        case 'resilient':
            // 坚韧：适应恶劣环境
            return {
                eatSpeed: 1.0,
                income: 1.0,
                hungerCost: 0.95,
                growth: 1.0,
                weatherResist: 1.3  // 不容易受天气影响
            };
        case 'balanced':
        default:
            return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0, growth: 1.0, weatherResist: 1.0 };
    }
}

/**
 * 🟢 [扩展系统] 计算社交行为对鸭子的影响
 * @param {Object} socialBehavior - 社交行为配置 { type, groupBonus, conflictThreshold }
 * @param {number} nearbyDucksCount - 附近鸭子数量
 * @returns {Object} 社交倍率 { eatSpeed, income, hungerCost }
 */
function getSocialBehaviorMultipliers(socialBehavior, nearbyDucksCount) {
    if (!socialBehavior) {
        return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0 };
    }
    
    const { type, groupBonus = 0.0, conflictThreshold = 10 } = socialBehavior;
    
    if (nearbyDucksCount >= conflictThreshold) {
        // 群体冲突：过多鸭子聚集时，可能会互相竞争资源，导致效率下降
        const conflictPenalty = Math.min(0.3, (nearbyDucksCount - conflictThreshold) * 0.05);
        return {
            eatSpeed: 1.0 - conflictPenalty,
            income: 1.0 - conflictPenalty * 0.5,
            hungerCost: 1.0 + conflictPenalty
        };
    }
    
    if (type === 'cooperative' && nearbyDucksCount > 1) {
        // 群体协作：鸭子群体内可能存在协作行为
        const bonus = Math.min(0.2, groupBonus * (nearbyDucksCount - 1));
        return {
            eatSpeed: 1.0 + bonus,
            income: 1.0 + bonus * 0.8,
            hungerCost: 1.0 - bonus * 0.3
        };
    }
    
    if (type === 'competitive' && nearbyDucksCount > 1) {
        // 竞争：轻微提升效率但增加成本
        const bonus = Math.min(0.1, 0.02 * (nearbyDucksCount - 1));
        return {
            eatSpeed: 1.0 + bonus,
            income: 1.0 + bonus * 1.5,
            hungerCost: 1.0 + bonus * 0.5
        };
    }
    
    return { eatSpeed: 1.0, income: 1.0, hungerCost: 1.0 };
}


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
    
    // 🟢 [扩展系统] 应用成长阶段影响
    if (duckInstance && duckInstance.ageStage) {
        const stageMul = getGrowthStageMultipliers(duckInstance.ageStage);
        eatSpeed *= stageMul.eatSpeed;
        income *= stageMul.income;
        hungerCost *= stageMul.hungerCost;
        growth *= stageMul.growth;
    }
    
    // 🟢 [扩展系统] 应用性格影响
    if (duckInstance && duckInstance.personality) {
        const personalityMul = getPersonalityMultipliers(duckInstance.personality);
        eatSpeed *= personalityMul.eatSpeed;
        income *= personalityMul.income;
        hungerCost *= personalityMul.hungerCost;
        growth *= personalityMul.growth;
    }
    
    // 🟢 [扩展系统] 应用社交行为影响
    if (duckInstance && duckInstance.socialBehavior && state && state.ducks) {
        // 计算附近鸭子数量（简单实现：同类型鸭子数量）
        const nearbyDucksCount = state.ducks.filter(d => 
            d.onField && d.duckType === duckInstance.duckType && d !== duckInstance
        ).length;
        const socialMul = getSocialBehaviorMultipliers(duckInstance.socialBehavior, nearbyDucksCount);
        eatSpeed *= socialMul.eatSpeed;
        income *= socialMul.income;
        hungerCost *= socialMul.hungerCost;
    }
    
    // 🟢 [扩展系统] 应用环境适应（environmentResist）
    if (duckInstance && duckInstance.environmentResist) {
        const resist = duckInstance.environmentResist;
        
        // 根据环境类型应用抗性
        if (env.weather === 'cold' && resist.cold !== undefined) {
            const resistFactor = 1.0 + resist.cold;  // 正值表示抗性，负值表示易受影响
            eatSpeed *= resistFactor;
            income *= resistFactor;
            hungerCost *= (1.0 / Math.max(0.5, resistFactor));  // 防止除零
        }
        
        if (env.weather === 'heat' && resist.heat !== undefined) {
            const resistFactor = 1.0 + resist.heat;
            eatSpeed *= resistFactor;
            income *= resistFactor;
            hungerCost *= (1.0 / Math.max(0.5, resistFactor));
        }
        
        // 干旱和风的影响（如果环境系统支持）
        if (env.weather === 'drought' && resist.drought !== undefined) {
            const resistFactor = 1.0 + resist.drought;
            eatSpeed *= resistFactor;
            hungerCost *= (1.0 / Math.max(0.5, resistFactor));
        }
        
        if (env.wind && resist.wind !== undefined) {
            const resistFactor = 1.0 + resist.wind;
            income *= resistFactor;
            eatSpeed *= resistFactor;
        }
    }
    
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
        // 🟢 [灯笼鸭光环] 检查附近是否有灯笼鸭（在应用夜晚惩罚之前）
        let hasLanternNearby = false;
        if (duckInstance && state && state.ducks) {
            const lanternAuraRadius = 180;
            state.ducks.forEach(d => {
                if (d && d.onField && d !== duckInstance) {
                    // 检查是否是灯笼鸭（通过typeConfig.specialAbility）
                    const isLantern = d.typeConfig && d.typeConfig.specialAbility && d.typeConfig.specialAbility.type === 'lantern';
                    if (isLantern) {
                        const dist = Math.hypot(d.x - duckInstance.x, d.y - duckInstance.y);
                        if (dist < lanternAuraRadius) {
                            hasLanternNearby = true;
                        }
                    }
                }
            });
        }
        
        // 如果有灯笼鸭光环，无视夜晚惩罚
        if (hasLanternNearby) {
            // 在灯笼鸭光环范围内，不受夜晚影响（保持基础倍率）
            // 不应用任何夜晚惩罚或加成
        } else if (hasNightResist) {
            // 抗夜：轻微加成
            income *= 1.15;
            eatSpeed *= 1.10;
            hungerCost *= 0.95;
        } else {
            // 非抗夜：惩罚（可感知化：夜晚应显著影响效率与成本）
            income *= (1.0 - 0.30 * intensity);    // 默认 0.70
            eatSpeed *= (1.0 - 0.35 * intensity);  // 默认 0.65
            hungerCost *= (1.0 + 0.20 * intensity); // 默认 1.20
        }
    }
    
    // 2. Cold（寒冷）
    if (env.weather === 'cold') {
        if (hasColdResist) {
            // 抗寒：免疫，轻微加成
            eatSpeed *= (1.0 + 0.12 * intensity);   // 默认 1.12
            income *= (1.0 + 0.05 * intensity);     // 默认 1.05
            hungerCost *= (1.0 - 0.10 * intensity); // 默认 0.90
        } else {
            // 非抗寒：惩罚（可感知化：寒冷应明显拖慢吃浮萍，并提高成本）
            income *= (1.0 - 0.10 * intensity);     // 默认 0.90
            eatSpeed *= (1.0 - 0.25 * intensity);   // 默认 0.75
            hungerCost *= (1.0 + 0.25 * intensity); // 默认 1.25
        }
    }
    
    // 3. Heat（炎热）
    if (env.weather === 'heat') {
        if (hasHeatResist) {
            // 抗热：免疫 + 轻微降成本
            hungerCost *= 0.90;
        } else {
            // 非抗热：惩罚（可感知化：炎热主要增加成本并略降效率）
            eatSpeed *= (1.0 - 0.20 * intensity);    // 默认 0.80
            hungerCost *= (1.0 + 0.20 * intensity);  // 默认 1.20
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
    
    // === 🟢 [公鸭光环] 公鸭为所有母鸭提供产蛋效率加成 ===
    // 规则：每只在场的公鸭为所有母鸭提供 +5% 的产蛋效率，最高 +20%（4只公鸭）
    if (duckInstance && duckInstance.type === 'female' && state.ducks) {
        let maleDuckCount = 0;
        state.ducks.forEach(d => {
            if (d && d.onField && d.type === 'male') {
                maleDuckCount++;
            }
        });
        // 每只公鸭 +5%，最高4只（+20%）
        const maleAuraBonus = Math.min(0.20, maleDuckCount * 0.05);
        income *= (1.0 + maleAuraBonus);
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
        
        // 🟢 [浮萍分散优化] 避免在屏幕中心区域过度集中生成
        // 使用加权随机分布，降低中心区域的生成概率
        let centerX = (minX + maxX) / 2;
        let centerY = (minY + maxY) / 2;
        let centerRadius = Math.min((maxX - minX), (maxY - minY)) * 0.25; // 中心区域半径
        
        let attempts = 0;
        let x, y;
        do {
            x = minX + Math.random() * (maxX - minX);
            y = minY + Math.random() * (maxY - minY);
            const distFromCenter = Math.hypot(x - centerX, y - centerY);
            // 如果在中心区域，有70%概率重新生成（避免中心聚集）
            if (distFromCenter < centerRadius && Math.random() < 0.7) {
                attempts++;
                if (attempts > 10) break; // 避免无限循环
                continue;
            }
            break;
        } while (true);
        
        this.x = x;
        this.y = y;
        this.size = 0; this.isDead = false; this.typeIdx = Math.floor(Math.random() * 4);
        // 🟢 [目标分散] 给植物一个稳定ID，用于“占用/去重”避免多鸭轨迹重叠
        if (!state._plantIdCounter) state._plantIdCounter = 1;
        this.pid = state._plantIdCounter++;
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
        
        // 🟢 [可见性优化] 确保浮萍生成时就有最小可见大小，避免"看不见但鸭子能吃到"的问题
        // 浮萍从size=0开始生长，但至少要有3px才能被看到
        this.size = Math.max(3, Math.random() * 5); // 初始大小3-8px，确保可见
        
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
                    const { spend } = require('./economy.js');
                    if (spend(penalty, 'lotus_explode_penalty')) {
                        spawnFloatText(`-¥${penalty.toFixed(2)}`, this.x, this.y, 24, '#F44336');
                        vibrate('light');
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
        ctx.save();
            // 🟢 [Peck Anim] 被啄食时：轻微缩小/旋转/下沉/淡出（并朝鸭嘴点吸附）
        let px = this.x;
        let py = this.y;
        let s = this.size;
        let alpha = 1.0;
        let rot = 0;
        let scale = 1.0;
        if (this._peckActive && this._peckActionStart !== undefined && this._peckActionStart !== null) {
            const frame = state.frameCount || 0;
            const dur = Math.max(1, this._peckActionDur || 16);
            const t = Math.max(0, Math.min(1, (frame - this._peckActionStart) / dur));
            const ease = 1 - Math.pow(1 - t, 3); // easeOutCubic

            // 🟢 [调优] 吸附更轻（最多拉近 40%）
            const mx = (this._peckMouthX !== undefined) ? this._peckMouthX : px;
            const my = (this._peckMouthY !== undefined) ? this._peckMouthY : py;
            px = px + (mx - px) * ease * 0.40;
            py = py + (my - py) * ease * 0.40 + ease * 2.2; // 下沉更少

            // 缩小 + 淡出 + 旋转
            scale = 1.0 - ease * 0.45;
            alpha = 1.0 - ease * 0.65;
            rot = (this._peckRotSeed || 0.8) * ease;
        }

        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        s = s * scale;
        
        // 🌸 [生态共鸣] 绘制金荷花
        if (this.type === 'lotus_harmony' && s > 5) {
            // 金色发光效果
            const t = (state.frameCount || 0) * 0.1;
            const glowIntensity = 0.4 + 0.2 * Math.sin(t);
            let gradient = ctx.createRadialGradient(0, 0, s/4, 0, 0, s * 1.5);
            gradient.addColorStop(0, `rgba(255, 215, 0, ${glowIntensity})`);
            gradient.addColorStop(0.5, 'rgba(255, 215, 0, 0.2)');
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
            ctx.beginPath(); ctx.arc(0, 0, s * 1.5, 0, 6.28); ctx.fill();
            
            // 使用icon_lotus_4.png绘制
            if (IMG.lotus_4 && IMG.lotus_4.complete) {
                drawSafe(IMG.lotus_4, -s/2, -s/2, s, s);
            } else {
                // 后备：金色圆形
                ctx.fillStyle = '#FFD700';
                ctx.beginPath(); ctx.arc(0, 0, s/2, 0, 6.28); ctx.fill();
            }
        }
        else if (this.isLotus && s > 5) {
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
        // 🟢 [鸭子分散] 初始位置随机分散，避免所有鸭子从中心开始
        const minX = 40;
        const maxX = screenWidth - 40;
        const minY = topOffset + 120;
        // 🟢 [修复] 底部活动范围：从300px减少到160px，让鸭子可以到达底部区域
        const maxY = screenHeight - 160;
        // 避免在屏幕正中心生成，稍微偏移
        const centerX = screenWidth / 2;
        const centerY = screenHeight / 2;
        const centerRadius = 100; // 避免在这个半径内生成
        
        let x, y, attempts = 0;
        do {
            x = minX + Math.random() * (maxX - minX);
            y = minY + Math.random() * (maxY - minY);
            const distFromCenter = Math.hypot(x - centerX, y - centerY);
            // 如果太靠近中心，重新生成（50%概率）
            if (distFromCenter < centerRadius && Math.random() < 0.5) {
                attempts++;
                if (attempts > 5) break; // 避免无限循环
                continue;
            }
            break;
        } while (true);
        
        this.x = x;
        this.y = y;
        // 🟢 [水面投影] 为每只鸭子生成唯一 ID（用于投影摆动）
        this.duckId = Math.random() * 10000;
        this.id = this.duckId; // 🟢 [资源重构] 添加 id 属性用于日志
        // 🟢 [水面游泳感] 记录上一帧位置用于计算速度
        this.prevX = this.x;
        this.prevY = this.y;
        // 🟢 [主界面运动字段] velocity / lastPos / turnRate / trailPoints（固定长度数组）
        this.lastPos = { x: this.x, y: this.y };
        this.velocity = { x: 0, y: 0, speed: 0 };
        this.turnRate = 0;
        this._lastAngle = this.angle;
        this._lastSpeed = 0;
        const TRAIL_LEN = 18;
        this.trailPoints = new Array(TRAIL_LEN);
        for (let i = 0; i < TRAIL_LEN; i++) {
            this.trailPoints[i] = { x: this.x, y: this.y, frame: 0, speed: 0 };
        }
        this._trailHead = 0;
        this._trailCount = 0;
        this._trailAccDist = 0;
        // 🟢 [Bob] 漂浮参数
        this._bobSeed = Math.random() * Math.PI * 2;
        // 🟢 [调优] 降低漂浮幅度/频率，避免“太夸张”
        this._bobFreq = 0.028 + Math.random() * 0.012; // 更慢
        this._bobAmp = 0.45 + Math.random() * 0.55;    // 更轻
        this._rippleCooldown = 0; // 🟢 波纹触发冷却，避免满屏
        this._peckCooldown = 0;   // 🟢 啄食冷却，避免频繁点头
        this._forageCooldown = 0; // 🟢 觅食冷却：吃完后优先自由游一会儿（更自在）
        // 🟢 [Peck] 啄食状态
        this._peck = { active: false, phase: 'idle', timer: 0, progress: 0, plant: null, actionFrames: 16 };
        // 🟢 [探索优化] 初始化最近访问位置记录
        this._lastEatPos = null;
        this._lastEatFrame = 0;
        this.angle = Math.random() * 6.28;
        this.energy = 100; this.age = 0; this.target = null;
        // 🟢 [生命值系统] 新增 HP 属性
        this.hp = 100;
        this.maxHp = 100;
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
            
            // 🟢 [扩展系统] 初始化新属性
            this.personality = typeConfig.personality || { type: 'balanced', description: '性格均衡' };
            this.socialBehavior = typeConfig.socialBehavior || { type: 'neutral', groupBonus: 0.0, conflictThreshold: 10 };
            this.genetics = typeConfig.genetics || { baseStats: { strength: 5, endurance: 5, intelligence: 5 }, inheritable: false };
            this.environmentResist = typeConfig.environmentResist || { cold: 0.0, heat: 0.0, drought: 0.0, wind: 0.0 };
            
            // 🟢 [扩展系统] 保存类型配置引用，供后续使用
            this.typeConfig = typeConfig;
        }
    }
    
    // 🟢 [机制型鸭子] 检查是否拥有特定特殊能力
    hasAbility(abilityName) {
        return this.typeConfig && this.typeConfig.specialAbility && this.typeConfig.specialAbility.type === abilityName;
    }
    
    spawnProduct(type, icon, textEmoji) {
        // 🟢 [炼金鸭] 炼金鸭直接产金币，不产蛋（但饥饿时停止产出）
        if (this.hasAbility('alchemist') && type === 'egg') {
            // 🟢 [高维护成本] 饥饿时停止产出，且倒扣维护费用
            if (this.energy < 30) {
                // 饥饿状态：停止产出，且每秒倒扣维护费用
                if (state.frameCount % 60 === 0) { // 每秒执行一次
                    const maintenanceCost = 0.5;
                    const { earn } = require('./economy.js');
                    // 注意：earn 只接受正数，我们需要用 spend 或直接扣钱
                    state.money = Math.max(-999999, state.money - maintenanceCost);
                    spawnFloatText(`-¥${maintenanceCost.toFixed(1)}`, this.x, this.y - 30, 16, '#F44336');
                }
                // 不产出金币，直接返回
                return;
            }
            
            // 计算收入倍率
            const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
            const effective = computeDuckEffectiveMultipliers(
                duckTypeCfg,
                state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 },
                this
            );
            // 计算产蛋收入（使用基础蛋价 × 收入倍率）
            const eggValue = (CONF.PRICE_EGG || 0.4) * effective.income;
            
            // 直接加钱
            const { earn } = require('./economy.js');
            earn(eggValue, 'alchemist_duck', { x: this.x, y: this.y }, true);
            
            // 显示金币特效（亮金色）
            spawnFloatText(`+¥${eggValue.toFixed(2)}`, this.x, this.y - 30, 20, '#FFD700');
            
            // 不生成FlyItem，直接返回
            return;
        }
        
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
        
        // 🟢 [生命值系统] 生病惩罚：如果生病，强制能量为0，不执行移动/产蛋逻辑
        if (this.isSick) {
            this.energy = 0;
            
            // 🟢 [瘟疫传播] 生病的鸭子会传染周围的健康鸭子
            // 每隔120帧（约2秒）检查一次，5%概率传染
            if (state.frameCount % 120 === 0 && Math.random() < 0.05) {
                const contagionRange = 100;
                const contagionRangeSq = contagionRange * contagionRange;
                
                // 查找周围100px内的健康鸭子
                for (let i = 0; i < state.ducks.length; i++) {
                    const other = state.ducks[i];
                    if (!other || other === this || !other.onField || other.isSick) continue;
                    
                    const dx = other.x - this.x;
                    const dy = other.y - this.y;
                    const distSq = dx * dx + dy * dy;
                    
                    if (distSq <= contagionRangeSq) {
                        // 传染成功
                        other.isSick = true;
                        // 初始化 hp（向后兼容）
                        if (other.hp === undefined) other.hp = 0;
                        if (other.maxHp === undefined) other.maxHp = 100;
                        other.energy = 0;
                        spawnFloatText("🤢被传染", other.x, other.y - 30, 18, '#4CAF50');
                        // 🎨 [深度UI优化] 触发传染情报
                        const { pushTicker } = require('./logic.js');
                        // 🟢 [修复] 使用中文名：优先使用 duckName，否则从配置中获取
                        const { CONF } = require('./config.js');
                        let duckName = '鸭子';
                        if (other.type === 'goose') {
                            duckName = '天鹅';
                        } else if (other.duckName) {
                            duckName = other.duckName;
                        } else if (other.duckType && CONF.DUCK_TYPES && CONF.DUCK_TYPES[other.duckType]) {
                            duckName = CONF.DUCK_TYPES[other.duckType].name || other.duckType;
                        } else if (other.duckType) {
                            duckName = other.duckType;
                        }
                        pushTicker(`🚑 ${duckName} 被传染生病！`, 'critical');
                        
                        // 视觉反馈：散发毒气粒子
                        for (let j = 0; j < 5; j++) {
                            const angle = (Math.PI * 2 * j) / 5;
                            const offsetX = Math.cos(angle) * 30;
                            const offsetY = Math.sin(angle) * 30;
                            spawnParticle(this.x + offsetX, this.y + offsetY, '#4CAF50');
                        }
                    }
                }
            }
            
            // 生病的鸭子只移动（由 move 方法处理），不产蛋
            this.move(false);
            this._postMotionUpdate();
            return;
        }
        
        // 🟢 [水面游泳感] 在移动前保存当前位置（用于计算速度）
        this.prevX = this.x;
        this.prevY = this.y;
        
        if (state.emergencyTimer > 0) {
            if(this.energy < 50) this.energy += 0.1;
            this.move(false); 
            this._postMotionUpdate();
            return;
        }

        // 🟢 Level 1 新手优化：鸭子成长加速
        this.age += (CONF.DUCK_GROWTH_SPEED || 1);
        
        // 🌸 [生态共鸣] 更新blessed状态计时器
        if (this.blessed && this.blessedTimer !== undefined) {
            this.blessedTimer--;
            if (this.blessedTimer <= 0) {
                this.blessed = false;
                this.blessedTimer = 0;
            }
        }
        
        let cost = CONF.DUCK_HUNGER_SPEED;
        if (state.isNight) {
            if (this.isPanicked) {
                let panicRate = (this.type === 'goose') ? CONF.PANIC_HUNGER_RATE * 0.5 : CONF.PANIC_HUNGER_RATE;
                cost *= panicRate;
            } else { cost *= CONF.NIGHT_HUNGER_RATE; }
        }
        
        // 🟢 [老龄化体质] 老年鸭子饥饿速度更快
        if (this.ageStage === 'old') {
            cost *= 1.2; // 老鸭代谢快/吸收差，饥饿速度 x1.2
        }
        
        // 🛑 [贫瘠惩罚] 焦虑消耗：贫瘠状态下饥饿消耗加倍，移动速度加快
        if (state.ecoStatus === 'scarcity' && this.onField) {
            cost *= 2.0; // 饥饿消耗加倍
            this._anxietySpeedMul = 1.5; // 移动速度加快（在 move 方法中应用）
        } else {
            this._anxietySpeedMul = 1.0;
        }
        
        // 🟢 [生命值系统] 新的生存逻辑：能量耗尽时掉血
        // 🟢 [新手保护] Lv1-2阶段，饥饿不掉血不生病，只停止产出
        const isLowLevel = (state.level === undefined || state.level < 3);
        if (!isExtinct) {
            this.energy -= cost;
            // 当能量 <= 0 时，仅当 Lv3 及以上才会掉血
            if (this.energy <= 0 && !isLowLevel) {
                // 当能量 <= 0 时，每秒掉血约 3 点（每帧约 0.05）
                // 🟢 [老龄化体质] 老年鸭子掉血速度更快
                let hpLoss = 0.05;
                if (this.ageStage === 'old') {
                    hpLoss *= 1.5; // 老鸭身体脆，掉血速度 x1.5
                }
                this.hp -= hpLoss;
                // 当 HP <= 0 且未生病时，触发生病状态
                if (this.hp <= 0 && !this.isSick) {
                    this.isSick = true;
                    spawnFloatText("🤢病了", this.x, this.y - 30, 20, '#F44336');
                    // 🎨 [深度UI优化] 触发生病情报
                    const { pushTicker } = require('./logic.js');
                    // 🟢 [修复] 使用中文名：优先使用 duckName，否则从配置中获取
                    const { CONF } = require('./config.js');
                    let duckName = '鸭子';
                    if (this.type === 'goose') {
                        duckName = '天鹅';
                    } else if (this.duckName) {
                        duckName = this.duckName;
                    } else if (this.duckType && CONF.DUCK_TYPES && CONF.DUCK_TYPES[this.duckType]) {
                        duckName = CONF.DUCK_TYPES[this.duckType].name || this.duckType;
                    } else if (this.duckType) {
                        duckName = this.duckType;
                    }
                    pushTicker(`🚑 ${duckName} 病倒了！急需治疗！`, 'critical');
                    // 生病后能量强制为0
                    this.energy = 0;
                    // 生病后不执行后续逻辑（移动/产蛋）
                    this.move(false);
                    this._postMotionUpdate();
                    return;
                }
            }
            // Lv1-2阶段：能量耗尽时只停止产出，不掉血不生病
        } else {
            // 保持能量在正常区间，避免瘦鸭贴图
            this.energy = Math.max(this.energy, 80);
        }
        // 限制 HP 范围
        this.hp = Math.max(0, Math.min(this.maxHp, this.hp));
        if (isBinge && this.energy <= 0) this.energy = 1;
        
        // 🛑 [贫瘠惩罚] 出逃判定：只有在贫瘠状态下，能量耗尽且HP低时，有概率永久逃离
        if (state.ecoStatus === 'scarcity' && this.energy <= 0 && this.hp < 30 && this.onField && !this.isSick) {
            // 每帧约0.5%概率（约3秒1%）
            if (Math.random() < 0.005) {
                const duckIndex = state.ducks.indexOf(this);
                if (duckIndex >= 0) {
                    const { pushTicker } = require('./logic.js');
                    const { CONF } = require('./config.js');
                    // 🟢 [修复] 使用中文名：优先使用 duckName，否则从配置中获取
                    let duckName = '鸭子';
                    if (this.type === 'goose') {
                        duckName = '天鹅';
                    } else if (this.duckName) {
                        duckName = this.duckName;
                    } else if (this.duckType && CONF.DUCK_TYPES && CONF.DUCK_TYPES[this.duckType]) {
                        duckName = CONF.DUCK_TYPES[this.duckType].name || this.duckType;
                    } else if (this.duckType) {
                        duckName = this.duckType;
                    }
                    pushTicker(`🕊️ 一只 ${duckName} 失望地飞走了...`, 'critical');
                    spawnFloatText("飞走了...", this.x, this.y - 40, 20, '#FF6B6B');
                    // 生成飞走特效
                    for (let i = 0; i < 8; i++) {
                        const angle = (Math.PI * 2 * i) / 8;
                        const offsetX = Math.cos(angle) * 20;
                        const offsetY = Math.sin(angle) * 20;
                        // 🟢 [修复] 直接使用本地的 spawnParticle，不需要从 effects.js 导入
                        spawnParticle(this.x + offsetX, this.y + offsetY, '#FFD54F');
                    }
                    // 永久移除
                    state.ducks.splice(duckIndex, 1);
                    return; // 不再执行后续逻辑
                }
            }
        }
        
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
        // 🟢 [保命机制] 保命模式下停止产蛋
        if (!isExtinct && !isFlooded && !state.isEmergencyFeedMode) {
            // 🌿 [生态平衡系统] 获取当前生态密度
            const totalPlants = state.plants.length + (state.overflowPlants || 0);
            const density = totalPlants / (state.levelDuckweedCap || 200);
            
            // 🛑 贫瘠惩罚：密度过低，停止产蛋（天鹅通常不受普通浮萍影响）
            // 但鸭子仍然会移动和寻找食物（焦虑乱跑）
            const shouldLayEgg = !(density < 0.15 && this.type !== 'goose');
            
            if (!shouldLayEgg) {
                // 视觉反馈：头顶偶尔冒个问号或感叹号
                if (this.age % 120 === 0) {
                    spawnFloatText("🌿?", this.x, this.y - 40, 16, '#FFA000');
                }
            } else {
                // 只有在允许产蛋的情况下才执行产蛋逻辑
                
                // 🟢 Level 1 新手优化：产蛋间隔可配置
                let baseRate = CONF.LAY_EGG_RATE || 100;
                let rate = isBinge ? Math.floor(baseRate * 0.7) : baseRate;
                
                // ☣️ 污染惩罚：密度过高，降低产蛋频率（增加30%的产蛋间隔）
                if (density > 0.8) {
                    rate = Math.floor(rate * 1.3); // 产蛋间隔增加30%
                }
                
                // 🟢 [扩展系统] 应用成长阶段对产蛋率的影响
                if (this.ageStage) {
                    const stageMul = getGrowthStageMultipliers(this.ageStage);
                    rate = Math.floor(rate / stageMul.eggRate);  // 产蛋率越高，间隔越短
                }
                
                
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
        }
        
        // 🟢 [水质恶化停产] 如果是因为污染停产，偶尔冒个气泡提示
        if (isFlooded && !isExtinct && this.age % 60 === 0 && Math.random() < 0.1) {
            spawnFloatText("🚫水太脏", this.x, this.y - 40, 16, '#F44336');
        }
        
        // 🟢 [前置清理] 移除老死和饿死逻辑，鸭子永远存活
        if (this.energy <= 0) { this.energy = 1; } // 能量最低保持为1
        
        // 🟢 [供需缺口扣款] 饥饿扣费已移至主循环统一处理（updateHungerCostSystem）
        // 旧逻辑：只在 isExtinct 时扣款
        // 新逻辑：在主循环中计算供需缺口，缺口越大扣钱越多
        // 这里只保留计时器重置逻辑（用于其他可能的用途）
        if (!isExtinct) {
            this.hungerCostTimer = 0;
        }
        
        // 🟢 [磁铁鸭优化] 只有饿了才吸，且只吸最近的几个，防止抢占所有资源
        if (this.hasAbility('magnet') && this.onField && this.energy < 90) {
            const range = this.typeConfig?.specialAbility?.range || 150;
            const attractSpeed = 0.02; // 降低速度，让浮萍缓缓飘来
            const maxTargets = 3;      // 限制数量，只吸最近的3个
            const minDist = 10;        // 最小距离，防止重叠
            const rangeSq = range * range;
            const minDistSq = minDist * minDist;
            
            // 收集范围内符合条件的浮萍，并计算距离
            const candidates = [];
            for (let p of state.plants) {
                if (p.isDead || p.isLotus) continue;
                const dx = this.x - p.x;
                const dy = this.y - p.y;
                const distSq = dx * dx + dy * dy;
                
                if (distSq < rangeSq && distSq > minDistSq) {
                    candidates.push({
                        plant: p,
                        distSq: distSq,
                        dx: dx,
                        dy: dy
                    });
                }
            }
            
            // 按距离排序，取最近的maxTargets个
            candidates.sort((a, b) => a.distSq - b.distSq);
            const targets = candidates.slice(0, maxTargets);
            
            // 吸附最近的浮萍
            let pulledCount = 0;
            for (let target of targets) {
                target.plant.x += target.dx * attractSpeed;
                target.plant.y += target.dy * attractSpeed;
                pulledCount++;
            }
            
            // 🟢 [视觉反馈] 偶尔显示磁力效果提示
            if (pulledCount > 0 && state.frameCount % 60 === 0 && Math.random() < 0.3) {
                spawnFloatText("⚡️", this.x, this.y - 20, 14, '#2196F3');
            }
        }
        
        this.move(isBinge);
        this._postMotionUpdate();
    }

    // ===== Motion post-step (no allocations) =====
    _postMotionUpdate() {
        const frame = state.frameCount || 0;
        const vx = this.x - (this.lastPos ? this.lastPos.x : this.prevX);
        const vy = this.y - (this.lastPos ? this.lastPos.y : this.prevY);
        const sp = Math.hypot(vx, vy);
        if (this.velocity) {
            this.velocity.x = vx;
            this.velocity.y = vy;
            this.velocity.speed = sp;
        }

        // turnRate (no per-frame allocations)
        let da = this.angle - (this._lastAngle || 0);
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        this.turnRate = da;
        this._lastAngle = this.angle;

        // trailPoints ring buffer (distance-based)
        const dist = sp;
        this._trailAccDist = (this._trailAccDist || 0) + dist;
        const pushEveryDist = 6; // px
        if (this.trailPoints && (this._trailAccDist >= pushEveryDist || (frame % 12 === 0))) {
            this._trailAccDist = 0;
            const idx = this._trailHead || 0;
            const pt = this.trailPoints[idx];
            pt.x = this.x;
            pt.y = this.y;
            pt.frame = frame;
            pt.speed = sp;
            this._trailHead = (idx + 1) % this.trailPoints.length;
            this._trailCount = Math.min(this.trailPoints.length, (this._trailCount || 0) + 1);
        }

        // Ripple triggers: accelerate / sharp turn / stop
        try {
            const { spawnRipple } = require('./effects.js');
            const lastSp = this._lastSpeed || 0;
            const accel = sp - lastSp;
            const turnAbs = Math.abs(this.turnRate || 0);
            const waterX = this.x;
            const waterY = this.y + 25;
            // 🟢 [调优] 加冷却 + 只在“确实明显变化”时触发（更优雅）
            if (this._rippleCooldown > 0) this._rippleCooldown--;
            if (this._rippleCooldown <= 0) {
                if (accel > 2.2 && sp > 1.0) { spawnRipple(waterX, waterY, 0.75); this._rippleCooldown = 22; }
                else if (turnAbs > 1.05 && sp > 0.75) { spawnRipple(waterX, waterY, 0.70); this._rippleCooldown = 22; }
                else if (lastSp > 1.4 && sp < 0.08) { spawnRipple(waterX, waterY, 0.75); this._rippleCooldown = 22; }
            }
        } catch (e) { /* ignore */ }
        this._lastSpeed = sp;

        if (this.lastPos) {
            this.lastPos.x = this.x;
            this.lastPos.y = this.y;
        }
    }
    
    move(isBinge) {
        // 🟢 [Peck] 啄食中：停止移动/急转，直到流程结束
        if (this._peck && this._peck.active) {
            this._updatePeck();
            return;
        }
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
            // 🌸 [生态共鸣] blessed状态时eatSpeed翻倍
            let blessedMul = (this.blessed && this.blessedTimer > 0) ? 2.0 : 1.0;
            let actualSuctionSpeed = baseSuctionSpeed * typeSpeedMul * effective.eatSpeed * blessedMul;
            let suctionRange = 30; 
            let eatRange = 30; 
            state.plants.forEach(p => {
                // 🌸 [生态共鸣] 金荷花可以被怪鸭吃（但这里只处理普通浮萍）
                if (p.isDead || p.isLotus || p.type === 'lotus_harmony') return; 
                let dist = Math.hypot(p.x - this.x, p.y - this.y);
                if (dist < suctionRange) {
                    let angle = Math.atan2(this.y - p.y, this.x - p.x);
                    p.x += Math.cos(angle) * actualSuctionSpeed; 
                    p.y += Math.sin(angle) * actualSuctionSpeed;
                    if (dist < eatRange) {
                        this.startPeck(p);
                    }
                }
            });
        }
        const isEdible = (p) => {
            // 🌸 [生态共鸣] 金荷花：所有鸭子都可以吃
            if (p.type === 'lotus_harmony') return true;
            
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
            // 🎯 Cursor UI：鸭子活动范围限制（左右 40，顶部 120，底部 160）
            const minX = 40, maxX = screenWidth - 40;
            const minY = topOffset + 120;
            // 🟢 [修复] 底部活动范围：从300px减少到160px，让鸭子可以到达底部区域
            const maxY = screenHeight - 160;
            if(this.x < minX || this.x > maxX) { this.angle = Math.PI - this.angle; this.x = Math.max(minX, Math.min(maxX, this.x)); }
            if(this.y < minY || this.y > maxY) { this.angle = -this.angle; this.y = Math.max(minY, Math.min(maxY, this.y)); }
            if (Math.random() < 0.15) this.angle += (Math.random()-0.5) * 3;
            if (this.energy < 90) {
                for (let p of state.plants) {
                    if (!p || p.isDead) continue;
                    if (isEdible(p) && Math.hypot(p.x - this.x, p.y - this.y) < 30) {
                        this.startPeck(p);
                        break;
                    }
                }
            }
            return; 
        }
        if (state.overflowPlants > 0 && this.energy < 90 && this.type !== 'goose') { if (Math.random() < 0.1) { state.overflowPlants--; this.energy = 100; spawnParticle(this.x, this.y, '#4CAF50'); } }
        // 🟢 [调优] 更新冷却
        if (this._peckCooldown > 0) this._peckCooldown--;
        if (this._forageCooldown > 0) this._forageCooldown--;

        // 🟢 [重做] 移动：改为速度/阻尼/转向限制的"惯性游动"，更轻盈自然
        let minX = 40;
        let maxX = screenWidth - 40;
        let minY = topOffset + 120;
        // 🟢 [修复] 底部活动范围：底部UI实际高度约160px（按钮55px + 间距40px + 复合条24px + 安全边距20px + 额外安全边距20px）
        // 从300px减少到160px，让鸭子可以到达底部区域吃浮萍，同时避免与UI重叠
        let maxY = screenHeight - 160;
        
        // 如果正在停顿，等待（但停顿期间也可以吃附近的浮萍）
        if (this.moveTimer > 0) {
            this.moveTimer--;
            // 🟢 [优化吃浮萍] 停顿期间也可以吃附近的浮萍
            if (this.energy < 100) {
                for(let p of state.plants) { 
                    if (p.isDead || !isEdible(p)) continue; 
                    let dist = Math.hypot(p.x - this.x, p.y - this.y);
                    if (dist < 30) { 
                        this.startPeck(p);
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
        
        // ===== Target select (with claiming + deterministic jitter) =====
        const frame = state.frameCount || 0;
        if (!this.target || this.target.isDead) {
            let best = null;
            let bestScore = 1e9;
            // 🟢 [行为调优] 优化觅食逻辑：提高对远处浮萍的感知
            // - 检查是否有浮萍在视野范围内（不受距离限制）
            // - 如果有浮萍，优先觅食而不是自由游
            const hunger = Math.max(0, Math.min(1, (100 - (this.energy || 100)) / 70));
            
            // 🟢 [分散优化] 检查是否有浮萍存在，如果有就提高觅食概率
            const hasVisiblePlants = state.plants.some(p => p && !p.isDead && isEdible(p));
            // 如果有浮萍，大幅提高觅食概率（从22%提高到60-80%）
            const baseForageChance = hasVisiblePlants ? (0.60 + hunger * 0.20) : (0.22 + hunger * 0.55);
            const wantForage = (this._forageCooldown <= 0) && (Math.random() < baseForageChance);

            if (wantForage) {
                for (let i = 0; i < state.plants.length; i++) {
                    const p = state.plants[i];
                    if (!p || p.isDead) continue;
                    if (!isEdible(p)) continue;
                    // skip claimed by others recently
                    if (p._claimedBy && p._claimedBy !== this.id && (frame - (p._claimedAt || 0)) < 35) continue;

                    const dx = p.x - this.x;
                    const dy = p.y - this.y;
                    const d = Math.hypot(dx, dy);
                    
                    // 🟢 [分散优化] 避免鸭子过度聚集在中心区域
                    // 计算浮萍距离屏幕中心的距离
                    const centerX = screenWidth / 2;
                    const centerY = screenHeight / 2;
                    const distFromCenter = Math.hypot(p.x - centerX, p.y - centerY);
                    const centerRadius = Math.min(screenWidth, screenHeight) * 0.25;
                    
                    // 🟢 [关键修复] 如果浮萍在中心区域，大幅增加距离惩罚
                    // 同时，如果浮萍在边缘区域，给予距离奖励（鼓励选择边缘浮萍）
                    let centerPenalty = 0;
                    let edgeBonus = 0;
                    
                    // 🟢 [探索优化] 检查这个浮萍是否在鸭子最近访问过的区域
                    const recentVisitRadius = 100;  // 最近访问区域半径（从80增加到100）
                    const recentVisitPenalty = 60;  // 如果在这个区域内，增加惩罚（从50增加到60）
                    const recentVisitDecay = 300;  // 300帧（5秒）后衰减惩罚
                    let isRecentArea = false;
                    if (this._lastEatPos && this._lastEatFrame !== undefined) {
                        const framesSinceLastEat = (state.frameCount || 0) - this._lastEatFrame;
                        const distFromLastEat = Math.hypot(p.x - this._lastEatPos.x, p.y - this._lastEatPos.y);
                        if (distFromLastEat < recentVisitRadius && framesSinceLastEat < recentVisitDecay) {
                            isRecentArea = true;
                            // 如果浮萍在最近吃过的区域，大幅增加惩罚，鼓励探索新区域
                            // 惩罚随时间衰减，距离越近惩罚越大
                            const timeDecay = 1 - (framesSinceLastEat / recentVisitDecay);
                            const distDecay = 1 - (distFromLastEat / recentVisitRadius);
                            centerPenalty += recentVisitPenalty * timeDecay * distDecay;
                        }
                    }
                    
                    if (distFromCenter < centerRadius) {
                        // 中心区域的浮萍增加额外距离惩罚，鼓励鸭子分散
                        // 如果同时在最近访问区域，惩罚叠加
                        centerPenalty += (centerRadius - distFromCenter) * 1.2; // 增加惩罚系数从0.8到1.2
                    } else {
                        // 边缘区域的浮萍给予距离奖励（减少分数，让它们更容易被选中）
                        const maxRadius = Math.min(screenWidth, screenHeight) * 0.4;
                        if (distFromCenter > maxRadius) {
                            edgeBonus = -(distFromCenter - maxRadius) * 0.3; // 增加边缘奖励从0.2到0.3
                        }
                    }
                    
                    // deterministic tiny jitter to avoid same target for all ducks
                    const pid = p.pid || 0;
                    const jitter = (((pid * 17 + (this.duckId | 0) * 13) % 19) - 9) * 0.9; // [-8.1..8.1]
                    const score = d + jitter + centerPenalty + edgeBonus;
                    if (score < bestScore) {
                        bestScore = score;
                        best = p;
                    }
                }
                this.target = best;
                if (this.target) {
                    this.target._claimedBy = this.id;
                    this.target._claimedAt = frame;
                }
            } else {
                this.target = null;
            }

            // 🟢 [分散优化] random wander target（自由游）- 避免总是游向中心
            if (!this.target) {
                if (!this.targetX || Math.hypot(this.x - this.targetX, this.y - this.targetY) < 18) {
                    // 避免自由游目标选择在屏幕中心区域
                    const centerX = (minX + maxX) / 2;
                    const centerY = (minY + maxY) / 2;
                    const centerRadius = Math.min((maxX - minX), (maxY - minY)) * 0.3;
                    
                    let attempts = 0;
                    let tx, ty;
                    do {
                        tx = minX + Math.random() * (maxX - minX);
                        ty = minY + Math.random() * (maxY - minY);
                        const distFromCenter = Math.hypot(tx - centerX, ty - centerY);
                        // 如果太靠近中心，重新选择（80%概率）
                        if (distFromCenter < centerRadius && Math.random() < 0.8) {
                            attempts++;
                            if (attempts > 10) break;
                            continue;
                        }
                        // 🟢 [荷叶保护区域] 避开荷叶保护区域
                        if (isInLotusProtectionZone(tx, ty, 20)) {
                            attempts++;
                            if (attempts > 10) break;
                            continue;
                        }
                        break;
                    } while (true);
                    
                    this.targetX = tx;
                    this.targetY = ty;
                }
            }
        }
        
        // 🟢 防御：如果目标在边界外，直接丢弃
        if (this.target && (this.target.x < minX || this.target.x > maxX || this.target.y < minY || this.target.y > maxY)) {
            this.target = null;
            // 🟢 [分散优化] 重新选择目标时也避免中心区域
            const centerX = (minX + maxX) / 2;
            const centerY = (minY + maxY) / 2;
            const centerRadius = Math.min((maxX - minX), (maxY - minY)) * 0.3;
            
            let attempts = 0;
            let tx, ty;
            do {
                tx = minX + Math.random() * (maxX - minX);
                ty = minY + Math.random() * (maxY - minY);
                const distFromCenter = Math.hypot(tx - centerX, ty - centerY);
                if (distFromCenter < centerRadius && Math.random() < 0.8) {
                    attempts++;
                    if (attempts > 10) break;
                    continue;
                }
                // 🟢 [荷叶保护区域] 避开荷叶保护区域
                if (isInLotusProtectionZone(tx, ty, 20)) {
                    attempts++;
                    if (attempts > 10) break;
                    continue;
                }
                break;
            } while (true);
            
            this.targetX = tx;
            this.targetY = ty;
        }

        // ===== Steering (inertial swim) =====
        const vel = this.velocity || { x: 0, y: 0, speed: 0 };
        let desiredX = this.target ? this.target.x : this.targetX;
        let desiredY = this.target ? this.target.y : this.targetY;
        if (desiredX === null || desiredY === null || desiredX === undefined || desiredY === undefined) {
            desiredX = this.x;
            desiredY = this.y;
        }

        // approach offset so ducks don't overlap (per-duck side bias)
        if (this.target) {
            const dx = this.target.x - this.x;
            const dy = this.target.y - this.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            const nx = dx / d, ny = dy / d;
            const side = ((this.duckId | 0) % 2 === 0) ? 1 : -1;
            const ox = -ny * side * 10;
            const oy = nx * side * 10;
            desiredX = this.target.x + ox;
            desiredY = this.target.y + oy;
        }

        const ddx = desiredX - this.x;
        const ddy = desiredY - this.y;
        const dist = Math.hypot(ddx, ddy);

        // eat check（受冷却/巡游影响）
        if (this.target) {
            const eatRange = this.target.isLotus ? 60 : 25;
            if (dist < eatRange && this._peckCooldown <= 0 && this._forageCooldown <= 0) {
                this.startPeck(this.target);
                return;
            }
        }

        // desired speed: 提高移动速度，让鸭子游得更快
        const baseMax = isBinge ? 2.5 : 2.2;  // 从1.9/1.6提升到2.5/2.2
        let maxSpeed = baseMax + Math.min(0.8, dist * 0.015);  // 增加距离加成
        // 🛑 [贫瘠惩罚] 应用焦虑速度倍率（焦躁乱跑）
        if (this._anxietySpeedMul) {
            maxSpeed *= this._anxietySpeedMul;
        }
        const inv = dist > 0.001 ? (1 / dist) : 0;
        let dvx = ddx * inv * maxSpeed;
        let dvy = ddy * inv * maxSpeed;

        // small gentle wander (deterministic)
        const wob = Math.sin(frame * 0.02 + this.duckId) * 0.08;
        const cw = Math.cos(wob), sw = Math.sin(wob);
        const rvx = dvx * cw - dvy * sw;
        const rvy = dvx * sw + dvy * cw;
        dvx = rvx; dvy = rvy;

        // steering + damping
        const damping = 0.90;
        const steer = 0.10;
        vel.x = vel.x * damping + (dvx - vel.x) * steer;
        vel.y = vel.y * damping + (dvy - vel.y) * steer;

        // 🟢 [优化] 增强分离逻辑 + 添加跟随/排队行为
        const separationRadius = 75;  // 分离半径（从65增加到75，让鸭子更早分离）
        const followRadius = 90;      // 跟随半径（用于排队）
        const minSeparationDist = 35;  // 最小分离距离（避免重叠，从30增加到35）
        const criticalSeparationDist = 25;  // 临界距离（小于这个距离强制分离）
        const baseFollowChance = 0.12;    // 基础跟随概率（形成队伍）
        
        // 🟢 [动态跟随] 使用基于时间的跟随概率，让队伍会自然散开
        // 注意：frame 变量已在第1343行声明，这里直接使用
        const duckFrameOffset = (this.duckId | 0) % 300;  // 每只鸭子的跟随周期不同
        // 时间因子会让跟随概率在0.09-0.15之间波动，形成自然的聚散
        const timeBasedFollowChance = baseFollowChance * (1 + Math.sin((frame + duckFrameOffset) * 0.01) * 0.25);
        
        let separationForce = { x: 0, y: 0 };
        let followForce = { x: 0, y: 0 };
        let nearbyCount = 0;
        let nearbyAvgVel = { x: 0, y: 0 };
        let nearbyAvgPos = { x: 0, y: 0 };
        
        for (let i = 0; i < state.ducks.length; i++) {
            const o = state.ducks[i];
            if (!o || o === this || !o.onField) continue;
            const sx = this.x - o.x;
            const sy = this.y - o.y;
            const sd = Math.hypot(sx, sy);
            
            if (sd > 0 && sd < separationRadius) {
                // 🟢 [增强分离] 分离：在分离半径内，强制分离
                const f = (separationRadius - sd) / separationRadius;
                // 距离越近，分离力越强（非线性增强，临界距离时分离力最强）
                let strength;
                if (sd < criticalSeparationDist) {
                    // 临界距离：极强分离力，确保不会重叠
                    strength = 0.65;
                } else if (sd < minSeparationDist) {
                    // 最小分离距离内：强分离力
                    strength = 0.50;
                } else if (sd < minSeparationDist * 1.5) {
                    // 中等距离：中等分离力
                    strength = 0.32;
                } else {
                    // 较远距离：较弱分离力
                    strength = 0.20;
                }
                separationForce.x += (sx / sd) * f * strength;
                separationForce.y += (sy / sd) * f * strength;
            }
            
            // 跟随：在跟随半径内，收集附近鸭子的信息（用于排队）
            if (sd > 0 && sd < followRadius) {
                nearbyCount++;
                const oVel = o.velocity || { x: 0, y: 0, speed: 0 };
                nearbyAvgVel.x += oVel.x;
                nearbyAvgVel.y += oVel.y;
                nearbyAvgPos.x += o.x;
                nearbyAvgPos.y += o.y;
            }
        }
        
        // 应用分离力（优先于跟随力）
        vel.x += separationForce.x;
        vel.y += separationForce.y;
        
        // 🟢 [排队行为] 偶尔跟随其他鸭子形成队伍（但会自然散开）
        if (nearbyCount > 0 && Math.random() < timeBasedFollowChance) {
            // 计算附近鸭子的平均速度和位置
            nearbyAvgVel.x /= nearbyCount;
            nearbyAvgVel.y /= nearbyCount;
            nearbyAvgPos.x /= nearbyCount;
            nearbyAvgPos.y /= nearbyCount;
            
            // 跟随方向：朝向附近鸭子的平均移动方向
            const followSpeed = Math.hypot(nearbyAvgVel.x, nearbyAvgVel.y);
            if (followSpeed > 0.4) {  // 只有当附近鸭子有明显移动时才跟随
                // 计算跟随力：朝向平均移动方向，但保持一定距离
                const toAvgPosX = nearbyAvgPos.x - this.x;
                const toAvgPosY = nearbyAvgPos.y - this.y;
                const toAvgPosDist = Math.hypot(toAvgPosX, toAvgPosY);
                
                // 理想跟随距离：40-50像素（形成队伍但保持距离）
                const idealFollowDist = 45;
                if (toAvgPosDist > idealFollowDist * 1.6) {
                    // 距离太远，跟随位置（但力度较弱，避免过度聚集）
                    const followStrength = 0.06;
                    followForce.x = (toAvgPosX / toAvgPosDist) * followStrength;
                    followForce.y = (toAvgPosY / toAvgPosDist) * followStrength;
                } else if (toAvgPosDist < idealFollowDist * 0.6) {
                    // 距离太近，稍微分离（但力度较弱，保持队伍感）
                    const avoidStrength = 0.04;
                    followForce.x = -(toAvgPosX / toAvgPosDist) * avoidStrength;
                    followForce.y = -(toAvgPosY / toAvgPosDist) * avoidStrength;
                } else {
                    // 理想距离，跟随移动方向（形成队伍）
                    const alignStrength = 0.05;
                    followForce.x = (nearbyAvgVel.x / followSpeed) * alignStrength;
                    followForce.y = (nearbyAvgVel.y / followSpeed) * alignStrength;
                }
                
                vel.x += followForce.x;
                vel.y += followForce.y;
            }
        }

        // apply
        this.x += vel.x;
        this.y += vel.y;
        
        // 🟢 [荷叶保护区域] 如果鸭子移动到保护区域内，将其推出
        if (isInLotusProtectionZone(this.x, this.y, 20)) {
            // 找到最近的荷叶，计算推开方向
            let nearestLotus = null;
            let minDist = Infinity;
            for (let p of state.plants) {
                if (!p || p.isDead || !p.isLotus) continue;
                const dist = Math.hypot(p.x - this.x, p.y - this.y);
                if (dist < minDist) {
                    minDist = dist;
                    nearestLotus = p;
                }
            }
            if (nearestLotus) {
                // 计算推开方向
                const dx = this.x - nearestLotus.x;
                const dy = this.y - nearestLotus.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 0.001) {
                    const pushDist = 35 - dist + 5; // 推出到保护区域外
                    this.x += (dx / dist) * pushDist;
                    this.y += (dy / dist) * pushDist;
                    // 调整速度方向，避免再次进入
                    vel.x = (dx / dist) * 1.5;
                    vel.y = (dy / dist) * 1.5;
                }
            }
        }

        // 🟢 [防重叠] 位置更新后再次检查重叠，如果重叠了直接推开
        const finalMinDist = 32;  // 最终最小距离（确保不会重叠）
        for (let i = 0; i < state.ducks.length; i++) {
            const o = state.ducks[i];
            if (!o || o === this || !o.onField) continue;
            const dx = this.x - o.x;
            const dy = this.y - o.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < finalMinDist) {
                // 如果重叠了，直接推开
                const pushStrength = (finalMinDist - dist) / finalMinDist;
                const pushX = (dx / dist) * pushStrength * 2.0;  // 强力推开
                const pushY = (dy / dist) * pushStrength * 2.0;
                this.x += pushX;
                this.y += pushY;
                // 同时调整角度，避免继续重叠
                this.angle = Math.atan2(pushY, pushX);
            }
        }

        // angle follows velocity smoothly
        const desiredAngle = Math.atan2(vel.y, vel.x);
        let ad = desiredAngle - this.angle;
        while (ad > Math.PI) ad -= Math.PI * 2;
        while (ad < -Math.PI) ad += Math.PI * 2;
        this.angle += ad * 0.12;
        
        // 边界检查
        if(this.x < minX) { this.x = minX; this.angle = Math.PI - this.angle; }
        if(this.x > maxX) { this.x = maxX; this.angle = Math.PI - this.angle; }
        if(this.y < minY) { this.y = minY; this.angle = -this.angle; }
        if(this.y > maxY) { this.y = maxY; this.angle = -this.angle; }
    }

    // ===== Peck flow =====
    startPeck(plant) {
        if (!plant || plant.isDead) return false;
        if (!this.onField) return false;
        if (!this._peck) this._peck = { active: false, phase: 'idle', timer: 0, progress: 0, plant: null, actionFrames: 16 };
        if (this._peck.active) return false;
        if (this._peckCooldown > 0) return false;
        if (this._forageCooldown > 0) return false;

        const frame = state.frameCount || 0;
        this._peck.active = true;
        this._peck.phase = 'pause';
        this._peck.timer = 7; // ≈120ms @60fps
        this._peck.progress = 0;
        this._peck.plant = plant;
        this._peck.actionFrames = 10; // 🟢 更短、更“轻”
        this._peck._didMidFx = false;

        // 标记植物进入“啄食预备态”（停顿阶段不动，进入 action 才开始吸附动画）
        plant._peckActive = true;
        plant._peckActionStart = null;
        plant._peckActionDur = this._peck.actionFrames;
        plant._peckRotSeed = ((this.duckId || 1) % 7) * 0.12 + 0.18; // 🟢 进一步降低旋转幅度

        // 初始嘴点
        const mp = this._getMouthPoint(0);
        plant._peckMouthX = mp.x;
        plant._peckMouthY = mp.y;

        // 目标锁定
        this.target = plant;
        this.targetX = plant.x;
        this.targetY = plant.y;
        // 🟢 [修复] 啄食冷却受 eatSpeedMultiplier 影响，让高吃速鸭子更频繁啄食
        // 计算当前有效吃速倍率
        const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
        const effective = computeDuckEffectiveMultipliers(
            duckTypeCfg,
            state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 },
            this
        );
        // 基础冷却36帧，吃速越高冷却越短（最短10帧）
        const baseCooldown = 36;
        this._peckCooldown = Math.max(10, Math.floor(baseCooldown / (effective.eatSpeed || 1.0)));
        return true;
    }

    _updatePeck() {
        const p = this._peck;
        if (!p || !p.active) return;
        const plant = p.plant;
        const frame = state.frameCount || 0;
        if (!plant || plant.isDead) {
            p.active = false;
            p.phase = 'idle';
            p.plant = null;
            p.progress = 0;
            this.target = null;
            return;
        }

        if (p.phase === 'pause') {
            p.timer--;
            if (p.timer <= 0) {
                p.phase = 'action';
                p.timer = p.actionFrames;
                plant._peckActionStart = frame;
                plant._peckActionDur = p.actionFrames;
            }
            return;
        }

        // action phase
        const total = Math.max(1, p.actionFrames);
        const age = total - p.timer;
        const t = Math.max(0, Math.min(1, age / total));
        p.progress = t;

        // 嘴点随啄动前探
        const k = Math.sin(t * Math.PI); // 0..1..0
        const mp = this._getMouthPoint(k);
        plant._peckMouthX = mp.x;
        plant._peckMouthY = mp.y;

        // 中途触发轻微泡泡/波纹（一次，且非常克制）
        if (!p._didMidFx && t > 0.42) {
            p._didMidFx = true;
            try {
                const { spawnBubble, spawnRipple } = require('./effects.js');
                // 🟢 [调优] 减少强度/数量
                spawnBubble(mp.x, mp.y, 0.45, 1);
                // 普通浮萍不额外加 ripple（避免满屏），荷花才给一点点
                if (plant && plant.isLotus) spawnRipple(this.x, this.y + 25, 0.55);
            } catch (e) { /* ignore */ }
        }

        p.timer--;
        if (p.timer <= 0) {
            this._finishPeck(plant);
            p.active = false;
            p.phase = 'idle';
            p.plant = null;
            p.progress = 0;
            p._didMidFx = false;
        }
    }

    _finishPeck(plant) {
        if (!plant || plant.isDead) return;
        plant.isDead = true;
        plant._peckActive = false;
        plant._peckActionStart = null;

        // 🟢 [探索优化] 记录最近吃过的位置，用于避免重复在同一区域觅食
        this._lastEatPos = { x: plant.x, y: plant.y };
        this._lastEatFrame = state.frameCount || 0;

        // 体力恢复
        // 🛑 [贫瘠惩罚] 营养不良：贫瘠状态下恢复减半
        if (state.ecoStatus === 'scarcity') {
            this.energy = Math.min(100, this.energy + 50); // 正常是100，贫瘠时只恢复50
            spawnFloatText("吃不饱...", this.x, this.y - 30, 16, '#FFA000');
        } else {
            this.energy = 100;
        }

        // 环境倍率（用于成长）
        const duckTypeCfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
        const effective = computeDuckEffectiveMultipliers(
            duckTypeCfg,
            state.env || { timeOfDay: 'day', weather: 'normal', water: 'normal', intensity: 1.0 },
            this
        );

        // 成长计数（与旧逻辑保持一致：非荷花 或 天鹅吃荷花 也计入）
        if (!plant.isLotus || this.diet === 'lotus') {
            this.eatenDuckweed++;
            let growthFactor = CONF.GROWTH_FACTOR || 0.5;
            let growthMultiplier = effective.growth;
            // 🟢 [修复] 成长值按“增量”累计，避免跨关卡/重载后因 eatenDuckweed 归零导致成长被重置
            this.growth = Math.min(100, Math.max(0, (this.growth || 0) + (growthFactor * growthMultiplier)));
            if (this.growth < 40) this.ageStage = 'young';
            else if (this.growth <= 80) this.ageStage = 'prime';
            else this.ageStage = 'old';
        }

        // 🌸 [生态共鸣] 金荷花奖励处理
        if (plant.type === 'lotus_harmony') {
            const { earn } = require('./economy.js');
            
            // 产出奖励：直接获得钻石
            earn(CONF.PRICE_DIAMOND, 'harmony_lotus', { x: plant.x, y: plant.y }, true);
            spawnFloatText("💎 +50", this.x, this.y - 30, 24, '#FFD700');
            
            // 添加库存（如果需要）
            if (!state.warehouse.diamond) state.warehouse.diamond = 0;
            state.warehouse.diamond++;
            
            // 赋予Buff：blessed状态，持续30秒（1800帧），eatSpeed翻倍
            this.blessed = true;
            this.blessedTimer = 1800; // 30秒 = 1800帧
            
            // 重置状态：吃掉后重置harmonyTimer，准备下一次循环
            state.harmonyTimer = 0;
            state.isHarmonyActive = false;
            
            vibrate('medium');
        }
        // 荷花奖励（天鹅吃开花才获得钻石资格）
        else if (this.diet === 'lotus' && plant.isLotus) {
            if (plant.lotusStage === 4) {
                this.lotusEaten++;
                spawnFloatText("💎", this.x, this.y - 30, 28, '#E91E63');
                vibrate('medium');
            } else {
                spawnFloatText("花苞~", this.x, this.y - 30, 14, '#F48FB1');
            }
        } else {
            // 普通浮萍：不刷屏（默认不飘字）
        }

        // 水面特效（对象池）
        try {
            const { spawnRipple, spawnBubble, spawnSplash } = require('./effects.js');
            const k = 1.0;
            const mp = this._getMouthPoint(k);
            // 🟢 [调优] 减少强度/数量，避免太夸张
            if (plant.isLotus) {
                const strength = 0.85;
                spawnBubble(mp.x, mp.y, strength, 2);
                spawnSplash(this.x, this.y + 25, strength, 3);
                spawnRipple(this.x, this.y + 25, strength);
            } else {
                // 普通浮萍：只给一个很小的涟漪 + 1 个泡泡
                spawnBubble(mp.x, mp.y, 0.45, 1);
                spawnRipple(this.x, this.y + 25, 0.55);
            }
        } catch (e) { /* ignore */ }

        // 吃完短暂停顿（视觉回弹）
        this.target = null;
        this.moveTimer = 8;
        this.pauseDuration = this.moveTimer;
        // 🟢 [调优] 吃完后“满足巡游”一段时间，显得更自在
        this._peckCooldown = Math.max(this._peckCooldown || 0, 42);
        this._forageCooldown = 180; // 3s 主要在水里游来游去
    }

    _getBob(frame) {
        const t = (frame || 0);
        const s = Math.sin(t * (this._bobFreq || 0.06) + (this._bobSeed || 0));
        const y = s * (this._bobAmp || 3.0);
        const k = s * 0.010; // 🟢 [调优] 缩放摆动更小
        // 🟢 再缩小一点“呼吸缩放”，让动作更优雅
        const k2 = k * 0.45;
        return { y, sx: 1 + k2, sy: 1 - k2 };
    }

    _getMouthPoint(peckK = 0) {
        const frame = state.frameCount || 0;
        const bob = this._getBob(frame);
        const dir = (Math.cos(this.angle) > 0) ? 1 : -1;
        // 🟢 [调优] 前探非常轻
        const fx = 13 + peckK * 2.4;
        const fy = -6 - peckK * 0.6;
        return { x: this.x + dir * fx, y: (this.y + bob.y) + fy };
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
        
        const frame = state.frameCount || 0;
        const bob = this._getBob(frame);
        // Peck tween (rotation + offset + squash) - 🟢 增加倾斜度，更像在吃浮萍
        let peckRot = 0, peckOffX = 0, peckOffY = 0, peckSx = 1, peckSy = 1;
        if (this._peck && this._peck.active && this._peck.phase === 'action') {
            const t = this._peck.progress || 0;
            const k = Math.sin(t * Math.PI);
            const dir = (Math.cos(this.angle) > 0) ? 1 : -1;
            // 🟢 [优化] 增加身体倾斜度，让鸭子更像在吃浮萍（从0.05增加到0.12）
            peckRot = dir * 0.12 * k;  // 倾斜角度增加2.4倍
            peckOffX = dir * 1.1 * k;
            peckOffY = -0.6 * k;
            peckSx = 1 + 0.015 * k;
            peckSy = 1 - 0.020 * k;
        }

        ctx.save(); 
        ctx.translate(this.x + swayX + peckOffX, this.y + bob.y + peckOffY);
        ctx.rotate(peckRot);
        ctx.scale(stageScale * bob.sx * peckSx, stageScale * bob.sy * peckSy);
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
        
        // 🟢 [天气可感知化] 受环境惩罚时头顶显示状态图标（冷/夜/污染）
        if (this.onField) {
            const env = state.env || { timeOfDay: state.isNight ? 'night' : 'day', weather: 'normal', water: 'normal', intensity: 1.0 };
            const cfg = CONF.DUCK_TYPES[this.duckType || 'normal'];
            const eff = computeDuckEffectiveMultipliers(cfg, env, this);

            let status = null;
            if (env.water === 'polluted' && eff.income < 0.95 && IMG.duck_status_old && IMG.duck_status_old.complete) status = IMG.icon_polluted || IMG.duck_status_old;
            if (env.timeOfDay === 'night' && eff.income < 0.92 && IMG.duck_status_night && IMG.duck_status_night.complete) status = IMG.duck_status_night;
            if (env.weather === 'cold' && eff.eatSpeed < 0.92 && IMG.duck_status_cold && IMG.duck_status_cold.complete) status = IMG.duck_status_cold;

            if (status && status.complete) {
                ctx.save();
                const bob = this._getBob ? this._getBob() : { y: 0 };
                ctx.translate(this.x, this.y + (bob.y || 0) - 46);
                ctx.globalAlpha = 0.85;
                drawSafe(status, -9, -9, 18, 18);
                ctx.restore();
            }
        }
        
        // 🟢 [灯笼鸭] 在夜晚时绘制黄色光圈（照亮效果）
        if (this.onField && this.hasAbility('lantern') && state.isNight) {
            ctx.save();
            ctx.globalAlpha = 0.25; // 半透明
            ctx.globalCompositeOperation = 'lighter'; // 发光效果
            ctx.shadowBlur = 30;
            ctx.shadowColor = '#FFD700'; // 金黄色
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(0, 0, 180, 0, Math.PI * 2); // 半径180，匹配光环范围
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over'; // 恢复
            ctx.shadowBlur = 0;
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
        
        ctx.restore(); // 结束整个draw的ctx.save()（在2130行的ctx.save()）
        
        // 🟢 [灯笼鸭] 在夜晚时绘制黄色光圈（照亮效果）- 在世界坐标系中绘制
        if (this.onField && this.hasAbility('lantern') && state.isNight) {
            ctx.save();
            ctx.globalAlpha = 0.25; // 半透明
            ctx.globalCompositeOperation = 'lighter'; // 发光效果
            ctx.shadowBlur = 30;
            ctx.shadowColor = '#FFD700'; // 金黄色
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 180, 0, Math.PI * 2); // 在世界坐标系中，半径180，匹配光环范围
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over'; // 恢复
            ctx.shadowBlur = 0;
            ctx.restore();
        }
        // 🟢 [移除] 暴食鸭子血条绘制已移除
        if (this.isPanicked) { ctx.save(); let shakeX = Math.random() * 4 - 2; let shakeY = Math.random() * 4 - 2; ctx.font = "30px Arial"; ctx.fillText("😱", shakeX, -40 + shakeY); ctx.restore(); } 
        else if (this.isSick && IMG.duck_sick && IMG.duck_sick.complete) { ctx.save(); let alpha = 0.5 + 0.5 * Math.sin(state.frameCount * 0.2); ctx.globalAlpha = alpha; drawSafe(IMG.duck_sick, -10, -50, 20, 20); ctx.restore(); } 
        else if (this.overeatVal > 0) { ctx.font = "20px Arial"; ctx.fillText("🤢", 0, -45); }
        
        // 🟢 [医生鸭状态显示] 如果医生鸭能量不足（无法治疗），显示"⚡↓"
        if (this.onField && this.hasAbility && this.hasAbility('medic') && this.energy < 30) {
            ctx.save();
            ctx.font = "16px Arial";
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#666666'; // 灰色表示疲惫
            ctx.fillText("⚡↓", this.x, this.y - 50);
            ctx.restore();
        }
        
        // 🎨 [深度UI优化] 意图气泡 (Intent Bubble) - 在鸭子头顶显示
        if (this.onField) {
            ctx.save();
            const bob = this._getBob ? this._getBob(state.frameCount || 0) : { y: 0 };
            const bubbleY = this.y + bob.y - 30; // 头顶30px处
            
            // 生病：显示 🚑 并带有红色脉冲光圈
            if (this.isSick) {
                ctx.save();
                // 红色脉冲光圈
                const pulseAlpha = 0.3 + 0.2 * Math.sin((state.frameCount || 0) * 0.2);
                ctx.globalAlpha = pulseAlpha;
                ctx.fillStyle = '#F44336';
                ctx.beginPath();
                ctx.arc(this.x, bubbleY, 15, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                // 救护车图标
                ctx.font = "20px Arial";
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText("🚑", this.x, bubbleY);
            }
            // 能量低且在水面：显示 🏠 提示该收回了
            else if (this.energy < 30 && this.onField) {
                ctx.font = "18px Arial";
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText("🏠", this.x, bubbleY);
            }
            // 医生鸭正在治疗：显示 💉
            else if (this.hasAbility && this.hasAbility('medic') && this.energy >= 30) {
                // 检查是否在治疗范围内有病鸭
                const sickNearby = state.ducks && state.ducks.some(d => {
                    if (!d || d === this || !d.onField || !d.isSick) return false;
                    const dx = d.x - this.x;
                    const dy = d.y - this.y;
                    return Math.hypot(dx, dy) < 100; // 治疗范围
                });
                if (sickNearby) {
                    ctx.font = "18px Arial";
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText("💉", this.x, bubbleY);
                }
            }
            // 磁铁鸭正在吸浮萍：显示 🧲
            else if (this.hasAbility && this.hasAbility('magnet') && this.energy < 90) {
                ctx.font = "18px Arial";
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText("🧲", this.x, bubbleY);
            }
            ctx.restore();
        }
        
        // 🎨 [深度UI优化] 微型血条/能量条 - 在鸭子脚下，仅在异常时显示
        if (this.onField) {
            const bob = this._getBob ? this._getBob(state.frameCount || 0) : { y: 0 };
            const barY = this.y + bob.y + 30; // 脚下30px处（稍微下移，避免被遮挡）
            const barW = 45; // 稍微加宽
            const barH = 4; // 增加高度，从3px改为4px，更容易看到
            
            // HP 条：仅当 hp < maxHp 时显示红色粗条（包括生病时）
            // 🟢 [修复] 确保 hp 和 maxHp 已初始化
            if (this.hp === undefined) this.hp = 100;
            if (this.maxHp === undefined) this.maxHp = 100;
            
            // 🟢 [修复] 生病时也显示血条（即使 hp 可能还是 100）
            if (this.hp < this.maxHp || this.isSick) {
                ctx.save();
                // 🟢 [修复] 生病时强制显示血条，即使 hp 是 100
                let hpRatio = this.isSick ? Math.max(0.1, this.hp / this.maxHp) : Math.max(0, Math.min(1, this.hp / this.maxHp));
                if (this.isSick && this.hp >= this.maxHp) {
                    hpRatio = 0.3; // 生病但 hp 满时，显示 30% 血条（表示状态异常）
                }
                // 背景（更明显，带阴影效果）
                ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
                ctx.fillRect(this.x - barW / 2 - 2, barY - 2, barW + 4, barH + 4);
                // 血条（更粗更明显）
                ctx.fillStyle = this.isSick ? '#E91E63' : '#F44336'; // 生病时用更深的红色
                ctx.fillRect(this.x - barW / 2, barY, barW * hpRatio, barH);
                // 添加白色描边使其更明显
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 2;
                ctx.strokeRect(this.x - barW / 2, barY, barW, barH);
                ctx.restore();
            }
            
            // Energy 条：仅当 energy < 50 时显示黄色细条
            if (this.energy !== undefined && this.energy < 50) {
                ctx.save();
                const energyRatio = Math.max(0, Math.min(1, this.energy / 100));
                const energyBarY = barY + ((this.hp < this.maxHp || this.isSick) ? barH + 3 : 0); // 如果有HP条，放在下方
                const energyBarH = 3; // 能量条稍细一点
                // 背景
                ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
                ctx.fillRect(this.x - barW / 2 - 1, energyBarY - 1, barW + 2, energyBarH + 2);
                // 能量条
                ctx.fillStyle = '#FFC107';
                ctx.fillRect(this.x - barW / 2, energyBarY, barW * energyRatio, energyBarH);
                // 添加描边
                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = 1;
                ctx.strokeRect(this.x - barW / 2, energyBarY, barW, energyBarH);
                ctx.restore();
            }
        }
        
        // 🟢 [资源重构] 移除 Lv 显示，不再显示 male/female/level 标签
        // 🟢 [移除] 能量条已移除，不再显示
        ctx.restore();
    }
    
    // 🟢 [鸭子游泳自然化] 绘制椭圆水波纹效果
    drawWaterRipple() {
        if (!this.onField) return;
        
        ctx.save();
        const frame = state.frameCount || 0;
        // 🟢 WakeTrailRenderer：根据 trailPoints 绘制一串半透明小波纹（沿时间衰减）
        const count = this._trailCount || 0;
        if (!this.trailPoints || count <= 0) { ctx.restore(); return; }
        const tex = IMG.ripple_soft;
        const waterY = this.y + 25;
        const maxAge = 18; // 🟢 [调优] 更短的尾迹（更干净）
        const len = this.trailPoints.length;
        const head = this._trailHead || 0;

        // 🟢 [荷叶保护区域] 使用裁剪区域排除保护区域（基于固定位置）
        ctx.beginPath();
        ctx.rect(0, 0, screenWidth, screenHeight);
        // 定义荷叶保护区域（与isInLotusProtectionZone中的定义一致）
        const refWidth = 750;
        const refHeight = 1626;
        const scaleX = screenWidth / refWidth;
        const scaleY = screenHeight / refHeight;
        const lotusZones = [
            { x: 0, y: 626, w: 200, h: 180 },
        ];
        // 为每个荷叶保护区域添加裁剪排除
        for (let zone of lotusZones) {
            const scaledX = zone.x * scaleX;
            const scaledY = zone.y * scaleY;
            const scaledW = zone.w * scaleX;
            const scaledH = zone.h * scaleY;
            ctx.moveTo(scaledX + scaledW, scaledY);
            ctx.lineTo(scaledX + scaledW, scaledY + scaledH);
            ctx.lineTo(scaledX, scaledY + scaledH);
            ctx.lineTo(scaledX, scaledY);
            ctx.closePath();
        }
        ctx.clip();

        // 从新到旧绘制（避免多余排序/分配）
        // 🟢 [调优] 最多绘制前 6 个点，避免"尾迹太明显"
        const drawN = Math.min(count, 6);
        for (let i = 0; i < drawN; i++) {
            const idx = (head - 1 - i + len) % len;
            const pt = this.trailPoints[idx];
            const age = frame - pt.frame;
            if (age < 0 || age > maxAge) continue;
            if (pt.speed < 0.35) continue; // 低速不画尾迹
            const t = age / maxAge;
            const a = 0.12 * (1 - t);
            const base = 8 + Math.min(14, pt.speed * 1.7);
            const size = base * (1 + t * 0.55);
            const ex = pt.x;
            const ey = waterY + (pt.y - this.y) * 0.15;
            
            // 🟢 [荷叶保护区域] 如果水波位置在保护区域内，跳过
            if (isInLotusProtectionZone(ex, ey, size * 0.55)) continue;

            ctx.save();
            ctx.globalAlpha = a;
            if (tex && tex.complete) {
                drawSafe(tex, ex - size / 2, ey - size / 2, size, size);
            } else {
                ctx.strokeStyle = 'rgba(255,255,255,0.55)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.ellipse(ex, ey, size * 0.55, size * 0.35, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
        
        ctx.restore();
    }
    
    // 🟢 [水面投影] 绘制水面投影效果
    drawWaterShadow() {
        // 🟢 [荷叶保护区域] 如果投影位置在保护区域内，不绘制
        const frame = state.frameCount || 0;
        const time = frame * 0.08 + this.duckId;
        const bob = this._getBob(frame);
        const sway = Math.sin(time) * 1.2;
        this._shadowHist = this._shadowHist || [];
        this._shadowHist.push({ x: this.x, y: this.y });
        if (this._shadowHist.length > 4) this._shadowHist.shift();
        const delayed = this._shadowHist.length >= 3 ? this._shadowHist[this._shadowHist.length - 3] : this._shadowHist[0];
        const cy = delayed.y + 25 + sway + bob.y * 0.25;
        const w = (36 + Math.sin(time * 0.9) * 2.5) * (1 + bob.y * 0.0016);
        const h = (12 + Math.cos(time * 0.7) * 1.2) * (1 - bob.y * 0.0008);
        
        // 检查投影中心是否在保护区域内
        if (isInLotusProtectionZone(delayed.x, cy, Math.max(w, h))) {
            return; // 投影在保护区域内，不绘制
        }
        
        ctx.save();
        
        // 🟢 [批次F] 2️⃣ 鸭子投影重做：不规则椭圆 + 水面主色压暗 10–15% + 边缘完全模糊 + 延迟 1–2 帧
        const env = state.env || {};
        const base = (() => {
            if (env.water === 'polluted') return { r: 48, g: 118, b: 78 };
            if (env.weather === 'cold') return { r: 70, g: 140, b: 170 };
            if (env.weather === 'heat') return { r: 72, g: 130, b: 150 };
            return { r: 52, g: 150, b: 170 }; // normal
        })();
        // 🟢 [贴水感] 投影略更实一点，但依然柔和（避免"飘在水上"）
        const dark = 0.86; // 压暗 14%
        const sr = Math.floor(base.r * dark);
        const sg = Math.floor(base.g * dark);
        const sb = Math.floor(base.b * dark);
        const shadowColor = `rgba(${sr},${sg},${sb},0.20)`;

        // 不规则椭圆：叠 3 个轻微错位的椭圆（边缘靠 blur 融合）
        const cx = delayed.x;

        ctx.globalAlpha = 1;
        ctx.fillStyle = shadowColor;
        ctx.shadowBlur = 20;
        ctx.shadowColor = shadowColor;

        ctx.beginPath();
        ctx.ellipse(cx, cy, w * 0.52, h * 0.48, 0.12, 0, Math.PI * 2);
        ctx.ellipse(cx - 2.2, cy + 0.6, w * 0.40, h * 0.44, -0.18, 0, Math.PI * 2);
        ctx.ellipse(cx + 2.6, cy - 0.4, w * 0.38, h * 0.40, 0.22, 0, Math.PI * 2);
        ctx.fill();

        // 🟢 [贴水感] 水面交界处的"自然水花/泡沫边缘"（只在移动时出现，多层同心弧线，贴近鸭身）
        const vx = (this.velocity && this.velocity.x !== undefined) ? this.velocity.x : (this.x - this.prevX);
        const vy = (this.velocity && this.velocity.y !== undefined) ? this.velocity.y : (this.y - this.prevY);
        const sp = Math.hypot(vx, vy);
        if (sp > 0.15) {
            // 方向：跟随速度，泡沫在鸭身前缘与侧缘一点点
            const inv = 1 / Math.max(0.001, sp);
            const nx = vx * inv;
            const ny = vy * inv;
            const px = -ny;
            const py = nx;
            
            // 🟢 [贴近鸭身] 泡沫位置更贴近投影中心（鸭子底部），减少偏移
            const baseFoamW = (w * 0.48) * (0.9 + Math.min(0.25, sp * 0.08));
            const baseFoamH = (h * 0.38) * (0.9 + Math.min(0.20, sp * 0.06));
            // 减少前向偏移，让泡沫更贴近鸭身
            const fx = cx + nx * 1.5;
            const fy = cy + ny * 0.3;

            // 🟢 [自然水色] 使用环境色的浅色版本，而不是纯白
            const foamR = Math.min(255, base.r + 60);
            const foamG = Math.min(255, base.g + 50);
            const foamB = Math.min(255, base.b + 40);
            const foamColor = `rgba(${foamR},${foamG},${foamB},0.75)`;
            const foamShadowColor = `rgba(${foamR},${foamG},${foamB},0.25)`;

            ctx.save();
            ctx.strokeStyle = foamColor;
            ctx.shadowBlur = 10;
            ctx.shadowColor = foamShadowColor;

            // 🟢 [多层泡沫弧线] 绘制2-3圈同心弧，内圈明显，外圈逐渐减淡，更贴近鸭身
            const foamLayers = [
                { scale: 1.0, alpha: 0.42, lineW: 2.2, offset: 0 },      // 内圈：最明显，紧贴鸭身
                { scale: 1.15, alpha: 0.26, lineW: 1.6, offset: 0.8 },  // 中圈：中等，稍微外移
                { scale: 1.28, alpha: 0.14, lineW: 1.1, offset: 1.6 }   // 外圈：最淡，再外移一点
            ];

            for (let i = 0; i < foamLayers.length; i++) {
                const layer = foamLayers[i];
                ctx.globalAlpha = layer.alpha;
                ctx.lineWidth = layer.lineW;
                
                // 每圈稍微向外偏移（沿速度方向），但偏移量很小，保持贴近
                const layerX = fx + nx * layer.offset;
                const layerY = fy + ny * layer.offset * 0.2;
                const layerW = baseFoamW * layer.scale;
                const layerH = baseFoamH * layer.scale;
                
                ctx.beginPath();
                // 绘制前缘弧线（鸭身前部），角度范围稍微扩大以更好贴合鸭身轮廓
                ctx.ellipse(layerX, layerY, layerW, layerH, 0.0, Math.PI * 0.02, Math.PI * 0.98);
                ctx.stroke();
            }

            ctx.restore();
        }
        
        ctx.restore();
    }
    
    // 🟢 [鸭子游泳自然化] 绘制倒影效果
    drawDuckReflection() {
        if (!this.onField) return;
        
        // 🟢 [荷叶保护区域] 如果倒影位置在保护区域内，不绘制
        const frame = state.frameCount || 0;
        const bob = this._getBob(frame);
        const reflectionY = this.y + 25 + bob.y * 0.22;
        if (isInLotusProtectionZone(this.x, reflectionY, 25)) {
            return; // 倒影在保护区域内，不绘制
        }
        
        ctx.save();
        ctx.globalAlpha = 0.12 + Math.abs(bob.y) * 0.004; // bob 时倒影略微更明显
        
        // 🟢 [荷叶保护区域] 使用裁剪区域排除保护区域（基于固定位置）
        ctx.beginPath();
        ctx.rect(0, 0, screenWidth, screenHeight);
        // 定义荷叶保护区域（与isInLotusProtectionZone中的定义一致）
        const refWidth = 750;
        const refHeight = 1626;
        const scaleX = screenWidth / refWidth;
        const scaleY = screenHeight / refHeight;
        const lotusZones = [
            { x: 0, y: 626, w: 200, h: 180 },
        ];
        // 为每个荷叶保护区域添加裁剪排除
        for (let zone of lotusZones) {
            const scaledX = zone.x * scaleX;
            const scaledY = zone.y * scaleY;
            const scaledW = zone.w * scaleX;
            const scaledH = zone.h * scaleY;
            ctx.moveTo(scaledX + scaledW, scaledY);
            ctx.lineTo(scaledX + scaledW, scaledY + scaledH);
            ctx.lineTo(scaledX, scaledY + scaledH);
            ctx.lineTo(scaledX, scaledY);
            ctx.closePath();
        }
        ctx.clip();
        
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
            ctx.translate(this.x, reflectionY);
            ctx.scale(1, -1); // y轴翻转
            if (Math.cos(this.angle) > 0) ctx.scale(-1, 1); // 保持左右方向
            
            // 轻微模糊效果（通过缩放实现）
            ctx.globalAlpha = 0.12;
            drawSafe(sprite, -25, -25, 50 * (1 + bob.y * 0.003), 50 * (1 - bob.y * 0.003));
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
            const { spend } = require('./economy.js');
            if (spend(CONF.DOG_FEE, 'dog_fee')) { 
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

module.exports = { state, spawnPlants, spawnParticle, spawnFloatText, showMsg, getEnvMultiplier, computeDuckEffectiveMultipliers, Plant, Duck, Particle, Drifter, Weasel, Dog, FlyItem, isInLotusProtectionZone };
