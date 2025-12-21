/**
 * ⚙️ 游戏配置
 * v87.0 模拟经营版：仓库与资产
 */
// 🔐 敏感配置说明：
// 1. 如需修改 CLOUD_ROOT，请直接在此文件中修改（提交前请确保使用占位符）
// 2. 或者使用微信云开发的环境变量功能
// 3. 生产环境建议使用环境变量，避免硬编码

// ⚠️ 生产环境请修改此值或使用环境变量
const CLOUD_ROOT = 'https://636c-cloud1-9gwwux576acc9ba0-1388369501.tcb.qcloud.la/'; 

// 🟢 [鸭子配置系统] 默认内置配置（作为后备）
const DEFAULT_DUCK_TYPES = {
    normal: {
        eatSpeedMultiplier: 1.0,
        incomeMultiplier: 1.0,
        hungerCostMultiplier: 1.0,
        growthMultiplier: 1.0,
        skills: ['均衡']
    },
    cleaner: {
        eatSpeedMultiplier: 1.5,
        incomeMultiplier: 0.8,
        hungerCostMultiplier: 1.2,
        growthMultiplier: 1.3,
        skills: ['快速清理', '高效吃浮萍']
    },
    golden: {
        eatSpeedMultiplier: 0.8,
        incomeMultiplier: 1.5,
        // 🟢 与 ducks.json 保持一致：黄金鸭维护更高
        hungerCostMultiplier: 1.2,
        growthMultiplier: 0.9,
        skills: ['高收益', '金蛋更值钱']
    },
    diet: {
        eatSpeedMultiplier: 0.9,
        incomeMultiplier: 0.9,
        hungerCostMultiplier: 0.6,
        growthMultiplier: 1.0,
        skills: ['节食', '低维护']
    },
    cold_resistant: {
        eatSpeedMultiplier: 1.2,
        incomeMultiplier: 1.0,
        hungerCostMultiplier: 1.0,
        growthMultiplier: 1.0,
        skills: ['耐寒', '稳定']
    },
    // 🟢 [新鸭配置] 6只新鸭占位配置
    night: {
        eatSpeedMultiplier: 1.12,
        incomeMultiplier: 1.02,
        hungerCostMultiplier: 1.08,
        growthMultiplier: 0.98,
        skills: ['夜行', '夜间更活跃']
    },
    saver: {
        eatSpeedMultiplier: 0.95,
        incomeMultiplier: 1.1,
        hungerCostMultiplier: 0.85,
        growthMultiplier: 0.9,
        skills: ['储蓄', '更省维护']
    },
    filter: {
        eatSpeedMultiplier: 1.08,
        incomeMultiplier: 0.95,
        hungerCostMultiplier: 1.05,
        growthMultiplier: 0.95,
        skills: ['过滤', '应对污染更从容']
    },
    breeder: {
        eatSpeedMultiplier: 0.95,
        incomeMultiplier: 0.9,
        hungerCostMultiplier: 1.12,
        growthMultiplier: 1.25,
        skills: ['繁殖', '成长更快']
    },
    gambler: {
        eatSpeedMultiplier: 1.0,
        incomeMultiplier: 1.22,
        hungerCostMultiplier: 1.12,
        growthMultiplier: 0.9,
        skills: ['赌徒', '高风险高收益']
    },
    elder: {
        eatSpeedMultiplier: 0.78,
        incomeMultiplier: 1.1,
        hungerCostMultiplier: 0.92,
        growthMultiplier: 0.72,
        skills: ['长老', '更擅长长期运营']
    }
};

// 🟢 [鸭子配置系统] 加载 ducks.json
let loadedDuckTypes = null;
try {
    const fs = wx.getFileSystemManager();
    const duckConfigStr = fs.readFileSync('data/ducks.json', 'utf8');
    const duckConfig = JSON.parse(duckConfigStr);
    if (duckConfig && duckConfig.types) {
        loadedDuckTypes = duckConfig.types;
        console.log('[配置] 已加载 ducks.json，包含', Object.keys(loadedDuckTypes).length, '种鸭子类型');
    }
} catch(e) {
    console.warn('[配置] 无法加载 data/ducks.json，使用默认配置:', e.message);
}

// 🟢 [鸭子配置系统] 合并配置：优先使用 ducks.json，缺失的用默认配置
function mergeDuckTypes() {
    const merged = {};
    // 先添加默认配置
    for (let typeId in DEFAULT_DUCK_TYPES) {
        merged[typeId] = { ...DEFAULT_DUCK_TYPES[typeId] };
    }
    // 用 ducks.json 覆盖
    if (loadedDuckTypes) {
        for (let typeId in loadedDuckTypes) {
            const duckData = loadedDuckTypes[typeId];
            merged[typeId] = {
                // 兼容旧字段名
                eatSpeedMultiplier: duckData.multipliers?.eatSpeedMultiplier ?? duckData.eatSpeedMultiplier ?? merged[typeId]?.eatSpeedMultiplier ?? 1.0,
                incomeMultiplier: duckData.multipliers?.incomeMultiplier ?? duckData.incomeMultiplier ?? merged[typeId]?.incomeMultiplier ?? 1.0,
                hungerCostMultiplier: duckData.multipliers?.hungerCostMultiplier ?? duckData.hungerCostMultiplier ?? merged[typeId]?.hungerCostMultiplier ?? 1.0,
                growthMultiplier: duckData.multipliers?.growthMultiplier ?? duckData.growthMultiplier ?? merged[typeId]?.growthMultiplier ?? 1.0,
                skills: duckData.skills ?? merged[typeId]?.skills ?? [],
                // 新增字段
                name: duckData.name,
                icon: duckData.icon,
                sprite: duckData.sprite,
                id: duckData.id || typeId,
                coldResist: duckData.coldResist || duckData.ignoreColdPenalty || false,
                unlock: duckData.unlock,
                traits: duckData.traits,
                // 🟢 [机制型鸭子] 特殊能力
                specialAbility: duckData.specialAbility || null,
                // 🟢 [扩展系统] 新增属性
                personality: duckData.personality || { type: 'balanced', description: '性格均衡' },
                socialBehavior: duckData.socialBehavior || { type: 'neutral', groupBonus: 0.0, conflictThreshold: 10 },
                genetics: duckData.genetics || { baseStats: { strength: 5, endurance: 5, intelligence: 5 }, inheritable: false },
                environmentResist: duckData.environmentResist || { cold: 0.0, heat: 0.0, drought: 0.0, wind: 0.0 },
                // 🟢 [价格系统] 读取价格属性
                price: duckData.price || 5.00
            };
        }
    }
    return merged;
}

// 🟢 [解锁系统] 根据 ducks.json 的 unlock 字段判断是否解锁
function getCurrentLevelNumber(gameState) {
    if (!gameState) return 1;
    const lv =
        Number(gameState.currentLevel) ||
        Number(gameState.levelConfig?.id) ||
        (Number.isFinite(Number(gameState.levelIndex)) ? (Number(gameState.levelIndex) + 1) : 0) ||
        Number(gameState.level) ||
        1;
    return Math.max(1, Math.floor(lv));
}

function isDuckUnlocked(duckCfgOrId, gameState, duckTypes = null) {
    const duckCfg = (typeof duckCfgOrId === 'string') ? (duckTypes?.[duckCfgOrId] || CONF?.DUCK_TYPES?.[duckCfgOrId]) : duckCfgOrId;
    if (!duckCfg) return false;
    const unlock = duckCfg.unlock;
    if (!unlock || !unlock.type) return true; // 没写 unlock：默认可用（兼容旧数据）
    if (unlock.type === 'level') {
        return getCurrentLevelNumber(gameState) >= Number(unlock.value || 1);
    }
    if (unlock.type === 'barn') {
        const barnLevel = Math.max(1, Math.floor(Number(gameState?.barnLevel) || 1));
        return barnLevel >= Number(unlock.value || 1);
    }
    return true;
}

const CONF = {
    INIT_MONEY: 8.00,
    DUCK_COST: 5.00,
    HARVEST_INCOME: 0.02,   // 浮萍收割直接到账
    
    // 产品单价 (用于仓库出售)
    PRICE_EGG: 0.40,        // 鸭蛋
    PRICE_SWAN_EGG: 8.00,   // 🟢 调整：钻石(天鹅蛋) 与烤鸭价格锚定
    PRICE_ROAST: 8.00,      // 烤鸭
    PRICE_STEWED: 100.00,   // 🟢 [新增] 卤鹅 (比天鹅活体90贵一点，作为加工品)
    
    // 活体回收价 (直接点击动物出售)
    SELL_DUCK: 3.00,        // 活鸭回收 (比成本5块亏，比烤鸭8块亏)
    SELL_SWAN: 90.00,       // 天鹅回收 (保值)

    MALE_LIFE: 800,
    FEMALE_LIFE: 2500,

    SWAN_COST: 60.00,
    
    TRASH_SPEED: 3.5,
    CHEST_REWARD: 20.00,
    BARRIER_COST: 150.00,
    TRASH_DAMAGE: 50,

    // === 第四关: 暗夜 ===
    DAY_DURATION: 2700,
    NIGHT_DURATION: 900,
    SUNSET_DURATION: 600,
    FIREFLY_COST: 600.00,
    NIGHT_HUNGER_RATE: 2.5,
    PANIC_HUNGER_RATE: 3.0,
    PANIC_MOVE_SPEED: 7.0,

    // === 第五关: 豪门风云 ===
    BLIND_BOX_PRICE: 10.00,
    GLUTTON_CHANCE: 0.05,
    GLUTTON_HP: 20,
    GLUTTON_EAT_SPEED: 4.0,
    GLUTTON_REWARD_PLANTS: 20,

    DOG_PRICE: 55.00,
    DOG_FEE: 0.50,
    DOG_FEE_INTERVAL: 300,

    WEASEL_SPAWN_RATE: 0.005,
    WEASEL_SPEED: 3.0,

    GROWTH_BASE: 0,
    REPRODUCTION_RATE: 0.0035,
    SUN_REPRODUCTION_POWER: 4.0,
    GROWTH_DENSITY: 0.005,
    SUN_POWER: 6.0,
    DUCK_HUNGER_SPEED: 0.1,
    DOG_FOOD_COST: 2.00,
    PENALTY_AMOUNT: 1.00,
    TARGET_MONEY: 120.00,
    MAX_VISIBLE_COUNT: 1200,
    DENSITY_CAP: 1000,

    FINE_INTERVAL: 60,
    DOG_EAT_INTERVAL: 3600,
    LAY_EGG_RATE: 100,
    STARVE_SPEED: 0.1,
    
    // 🟢 [出战限制] 水面最多鸭子数量
    MAX_FIELD_DUCKS: 10,
    
    // 🟢 [批次10] 鸭子类型系统 - 从 ducks.json 加载
    DUCK_TYPES: mergeDuckTypes(),
    
    // 🟢 Level 1 新手优化
    DUCK_GROWTH_SPEED: 1.0,  // 鸭子成长速度倍率（Level 1 会设为 2.0）
    LEVEL1_EGG_RATE: 200,    // Level 1 产蛋间隔（更长，但单价高）
    
    // 🟢 [批次8] 卖鸭基础价格
    DUCK_BASE_PRICE: 100,
    
    // 🟢 [批次9] 成长系统校准
    GROWTH_FACTOR: 0.5,  // 成长因子：每吃1个浮萍 = growth += 0.5

    CUT_COOLDOWN: 6,  // 🟢 [性能优化] 从8降低到6，提高响应速度（配合空间网格优化）
    CUT_RADIUS_OFFSET: -5,
    NET_COST: 5.00,
    
    // 道具回收价 (折旧)
    RECYCLE_NET: 1.00,      // 用过的网
    RECYCLE_ITEM_RATIO: 0.8,// 全新道具回收折扣

    SHOP_ITEMS: [
        // 🟢 [批次D] 新字段：type / stackable / durabilityMax / passive（保持兼容：旧逻辑可忽略）
        // firefly：保持原玩法为“消耗品”（夜晚使用）
        { id: 'firefly', name: '萤火虫罐', price: 600.00, level: 4, desc: '黑夜保险\n防止暴走', icon: null, type: 'consumable', stackable: true },
        { id: 'potion', name: '生长药剂', price: 10.00, level: 4, desc: '瞬间催熟\n全屏生效', icon: null, type: 'consumable', stackable: true },
        { id: 'goose', name: '黑天鹅', price: 60.00, level: 2, desc: '专吃荷花\n产出钻石', icon: null, type: 'durable', stackable: false, durabilityMax: 1 },
        { id: 'dog', name: '忠诚卫士', price: 55.00, level: 2, desc: '防强盗军团\n需付狗粮费', icon: null, type: 'durable', stackable: false, durabilityMax: 1 },
        { id: 'seed', name: '浮萍种子', price: 2.00, level: 1, desc: '救命物资\n防止灭绝', icon: null, type: 'consumable', stackable: true },
        { id: 'barrier', name: '自动拦网', price: 150.00, level: 3, desc: '自动拦截\n60%垃圾', icon: null, type: 'durable', stackable: false, durabilityMax: 999 },
        { id: 'new_net', name: '备用抄网', price: 5.00, level: 1, desc: '工具掉落后\n必须购买', icon: null, type: 'durable', stackable: true, durabilityMax: 1 },
        { id: 'nuke', name: '生态除草剂', price: 100.00, level: 2, desc: '清除积压\n恢复60%健康', icon: null, type: 'consumable', stackable: true },
        // 🐟 Level 6: 钓鱼系统
        { id: 'fishing_rod', name: '钓鱼竿', price: 30.00, level: 6, desc: '钓鱼控制生态\n耐久10次', icon: '🎣', type: 'durable', stackable: false, durabilityMax: 10 },
        { id: 'fish_fry', name: '鱼苗x5', price: 80.00, level: 6, desc: '5条清洁鱼\n吃毒便便长大', icon: '🐟', type: 'consumable', stackable: true }
    ],

    // 🟢 [批次E] 鸭棚扩建（唯一显性升级点）
    // 说明：maxActiveDucks 会与关卡 restriction 取 min（关卡可进一步限制上场上限）
    BARN_UPGRADES: [
        { level: 1, price: 0,   maxActiveDucks: 6,  effects: [] },
        { level: 2, price: 50,  maxActiveDucks: 8,  effects: [] },
        { level: 3, price: 120, maxActiveDucks: 10, effects: [] },
        { level: 4, price: 220, maxActiveDucks: 10, effects: ['autoEgg'] }, // 占位：自动收蛋
        { level: 5, price: 360, maxActiveDucks: 10, effects: ['overflowFineMinus10'] },
        { level: 6, price: 520, maxActiveDucks: 10, effects: ['pollutionPenaltyMinus10'] }
    ],
    
    // 🐟 Level 6: 鱼类价格
    FISH_ADULT_PRICE: 50,
    FISH_MONSTER_PRICE: 200,
    
    // 🟢 [修复] 金币继承配置
    CARRY_RATE: 0.75,        // 继承率（75%）
    CARRY_CAP_BONUS: 300,    // 继承上限 = moneyStart + 300
    SELL_BASE_MULT: 12,      // 卖价基础倍率（基于购买价格）
    // 🟢 [批次20] 调试模式
    DEBUG: false,             // 设置为 true 启用调试面板
    
    // 🌸 [生态共鸣] 生态共鸣系统配置
    PRICE_DIAMOND: 50,        // 金荷花钻石奖励价格
    HARMONY_DURATION: 900,     // 触发所需的完美帧数（约15秒，60fps）
    
    // 🏠 [鸭棚管理员] 管理员系统配置
    MANAGER_TYPES: ['elder', 'saver'],  // 可以担任管理员的鸭子类型
    AUTO_SWAP_LOW_ENERGY: 20,          // 场上鸭子体力低于此值自动召回
    AUTO_SWAP_HIGH_ENERGY: 95,          // 鸭棚鸭子体力高于此值自动出战
    MANAGER_COST_PER_SWAP: 0,            // 每次轮换的管理费（暂时设为0）
    
    // 📱 [智能急单系统] 追赶机制配置
    FLASH_ORDER_MIN_LEVEL: 4,           // 4关起步
    FLASH_ORDER_TIME_RATIO: 0.6,        // 时间过去60%
    FLASH_ORDER_GOAL_RATIO: 0.5,        // 钱还没到50%
    FLASH_ORDER_DURATION: 1800          // 持续30秒 (60fps)
};

// 🟢 [鸭子配置系统] 校验资源路径
function validateDuckResources() {
    const fs = wx.getFileSystemManager();
    for (let typeId in CONF.DUCK_TYPES) {
        const duckType = CONF.DUCK_TYPES[typeId];
        if (duckType.icon) {
            try {
                fs.accessSync(duckType.icon);
            } catch(e) {
                console.warn(`[配置] 鸭子类型 "${typeId}" 的图标路径不存在: ${duckType.icon}`);
            }
        }
        if (duckType.sprite) {
            try {
                fs.accessSync(duckType.sprite);
            } catch(e) {
                console.warn(`[配置] 鸭子类型 "${typeId}" 的精灵图路径不存在: ${duckType.sprite}`);
            }
        }
    }
}

// 延迟校验（等待资源加载）
if (typeof wx !== 'undefined' && wx.getFileSystemManager) {
    setTimeout(validateDuckResources, 1000);
}

// ✅ [战术成就系统] 战术称号映射
const TACTIC_TITLES = {
    steady_income: '稳健经营者',
    steady_plus: '稳健经营者',
    safe_growth: '稳健经营者',
    long_game: '稳健经营者',
    safe_mix: '稳健经营者',
    fallback: '稳健经营者',
    safe_clear: '稳健经营者',
    early_sell: '顺势而为者',
    market_flip: '顺势而为者',
    sell_specialist: '顺势而为者',
    risk_reward: '顺势而为者',
    market_master: '顺势而为者',
    sell_timing: '顺势而为者',
    market_allin: '顺势而为者',
    anti_penalty: '规则驾驭者',
    system_fix: '系统理解者',
    pure_system: '系统理解者',
    dispatcher_control: '调度大师',
    mixed_control: '调度大师',
    master_control: '调度大师',
    night_safe: '夜行守序者'
};

/**
 * ✅ [战术成就系统] 获取战术称号名称
 * @param {string} tacticId - 战术ID
 * @returns {string} 称号名称
 */
function getTacticTitleName(tacticId) {
    return TACTIC_TITLES[tacticId] || '战术实践者';
}

module.exports = { CLOUD_ROOT, CONF, isDuckUnlocked, getCurrentLevelNumber, TACTIC_TITLES, getTacticTitleName };
