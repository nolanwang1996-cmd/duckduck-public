/**
 * 🟢 [批次11] 关卡系统配置
 * 定义 10 个关卡的配置参数
 * 🟢 [批次14.3] 支持从 levels_generated.json 加载关卡
 */

// 🟢 [批次14.3] 加载生成的关卡文件
function loadGeneratedLevels() {
    let generated = null;
    
    // ✅ 优先从包内直接 require（最稳定）
    try {
        generated = require('../levels_generated.json');
        if (Array.isArray(generated) && generated.length > 0) {
            console.log('[levels] ✅ 成功从 require 加载 levels_generated.json，共', generated.length, '关');
        } else {
            generated = null;
        }
    } catch (e) {
        console.warn('[levels] require ../levels_generated.json failed, fallback to fs:', e);
    }

    // ✅ 兼容：如果 require 失败，尝试从包根读（不同构建方式可能生效）
    if (!generated) {
        try {
            const fs = wx.getFileSystemManager();
            const content = fs.readFileSync('levels_generated.json', 'utf8');
            generated = JSON.parse(content);
            if (Array.isArray(generated) && generated.length > 0) {
                console.log('[levels] ✅ 成功从 fs 加载 levels_generated.json，共', generated.length, '关');
            } else {
                generated = null;
            }
        } catch (e) {
            console.warn('[levels] fs fallback failed:', e);
        }
    }
    
    if (!generated || !Array.isArray(generated) || generated.length === 0) {
        return null;
    }
    
    // 检测 schema：判断是 Python 版还是游戏版
    const firstItem = generated[0];
    const isPythonSchema = firstItem.hasOwnProperty('duckweed_growth') || 
                           firstItem.hasOwnProperty('overflow_fine') || 
                           firstItem.hasOwnProperty('money_target');
    const isNewPythonSchema = firstItem.hasOwnProperty('environment') && 
                              firstItem.hasOwnProperty('goal') && 
                              firstItem.hasOwnProperty('economy');
        
        if (isNewPythonSchema) {
            // 转换新的 Python 版 schema (environment/goal/economy) 到游戏版
            return generated.map((obj, index) => {
                const levelId = obj.id || (index + 1);
                const env = obj.environment || {};
                const goal = obj.goal || {};
                const economy = obj.economy || {};
                
                // 读取环境参数
                const duckweedGrowth = env.duckweedGrowth || {};
                const baseGrowthPerSec = duckweedGrowth.basePerSec || 0.02;
                const climate = env.climate || 'normal';
                const sunlightSliderValue = env.sunlightSliderValue || 50;
                // 🟢 [修复背景配置] 保留 pondBackground 和 weather 字段
                const pondBackground = env.pondBackground;
                const weather = env.weather;
                
                // 根据气候设置
                const isCold = climate === 'cold';
                const isDrought = climate === 'drought';
                
                return {
                    id: levelId,
                    name: obj.name || `关卡 ${levelId}`,
                    moneyStart: obj.money_start || 8.00,
                    moneyTarget: goal.value || 50.00,
                    durationSec: goal.timeLimitSec || 300,
                    duckweedStart: obj.duckweed_start || 30,
                    duckweedCap: obj.duckweed_cap || 200,
                    duckweedGrowthPerSec: baseGrowthPerSec,  // 基础生长速率（已考虑阳光影响）
                    overflowFinePerSec: obj.overflow_fine || 0.5,
                    // 🟢 [新环境系统] 保存阳光滑条值和气候信息
                    environment: {
                        sunlightSliderValue: sunlightSliderValue,
                        climate: climate,
                        duckweedGrowth: {
                            basePerSec: baseGrowthPerSec
                        },
                        // 🟢 [修复背景配置] 保留 pondBackground 和 weather 字段
                        pondBackground: pondBackground,
                        weather: weather
                    },
                    climate: {
                        cold: isCold,
                        nightCycle: obj.night_cycle || false,
                        nightRatio: obj.night_ratio || 0
                    },
                    restrictions: {
                        maxFieldDucks: obj.max_field_ducks || 10,
                        sameTypePenalty: obj.restriction_same_type_penalty || 0
                    },
                    unlockDucks: obj.unlock_ducks || ['normal'],
                    unlockReward: obj.unlock_reward || [],
                    features: Array.isArray(obj.features) ? obj.features : [],
                    featureFlags: {
                        trash: !!obj.featureFlags?.trash,
                        chest: !!obj.featureFlags?.chest,
                        polluted: !!obj.featureFlags?.polluted
                    },
                    events: {
                        enabled: obj.events?.enabled !== undefined ? obj.events.enabled : (levelId >= 6),
                        pool: obj.events?.pool || ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
                        intensity: obj.events?.intensity || 0.3
                    },
                    // 🟢 [修复市场波动] 保存 economy 配置（包括 marketVolatility）
                    economy: {
                        marketVolatility: economy.marketVolatility || 0.05  // 默认 5% 波动
                    },
                    // ✅ [推荐鸭] 本关推荐的鸭子列表（用于买鸭弹窗过滤）
                    duckShopRecommend: Array.isArray(obj.duckShopRecommend) ? obj.duckShopRecommend : null
                };
            });
        } else if (isPythonSchema) {
            // 转换旧的 Python 版 schema 到游戏版
            return generated.map((obj, index) => {
                const featureList = Array.isArray(obj.features) ? obj.features : [];
                const featureFlagsFromObj =
                    (obj.features && typeof obj.features === 'object' && !Array.isArray(obj.features))
                        ? obj.features
                        : {};
                return {
                    id: obj.id || (index + 1),
                    name: obj.name || `关卡 ${index + 1}`,
                    moneyStart: obj.money_start || 8.00,
                    moneyTarget: obj.money_target || 50.00,
                    durationSec: obj.duration_sec || 300,
                    duckweedStart: obj.duckweed_start || 30,
                    duckweedCap: obj.duckweed_cap || 200,
                    duckweedGrowthPerSec: obj.duckweed_growth || 0.5,
                    overflowFinePerSec: obj.overflow_fine || 0.5,
                    climate: {
                        cold: obj.cold || false,
                        nightCycle: obj.night_cycle || false,
                        nightRatio: obj.night_ratio || 0
                    },
                    restrictions: {
                        maxFieldDucks: obj.max_field_ducks || 10,
                        sameTypePenalty: obj.restriction_same_type_penalty || 0
                    },
                    unlockDucks: obj.unlock_ducks || ['normal'],
                    unlockReward: obj.unlock_reward || [],
                    // 🟢 教学/特性标签（数组）：来自 levels_generated.json 的 features: ["tutorial_basic", ...]
                    features: featureList,
                    // 🟢 环境/道具开关（对象）：兼容旧 schema（若 obj.features 是对象才读）
                    featureFlags: {
                        trash: !!featureFlagsFromObj.trash,
                        chest: !!featureFlagsFromObj.chest,
                        polluted: !!featureFlagsFromObj.polluted
                    },
                    // 🟢 [批次19] 事件系统配置
                    events: {
                        enabled: obj.events?.enabled !== undefined ? obj.events.enabled : (obj.id >= 6),  // 6关以后默认启用
                        pool: obj.events?.pool || ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
                        intensity: obj.events?.intensity || 0.3
                    },
                    // 🟢 [修复市场波动] 保存 economy 配置（包括 marketVolatility）
                    economy: {
                        marketVolatility: obj.economy?.marketVolatility || obj.market_volatility || 0.05  // 默认 5% 波动
                    },
                    // ✅ [推荐鸭] 本关推荐的鸭子列表（用于买鸭弹窗过滤）
                    duckShopRecommend: Array.isArray(obj.duckShopRecommend) ? obj.duckShopRecommend : null
                };
            });
        } else {
            // 已经是游戏版 schema，直接返回
            return generated;
        }
}

const LEVELS_STATIC = [
    // 关卡 1：新手教学
    {
        id: 1,
        name: '新手教学',
        moneyStart: 8.00,
        moneyTarget: 50.00,
        durationSec: 300,  // 5分钟
        duckweedStart: 30,
        duckweedCap: 200,
        duckweedGrowthPerSec: 0.3,  // 🟢 调整：慢速，容易控制
        overflowFinePerSec: 0.5,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0
        },
        unlockDucks: ['normal'],
        unlockReward: ['cleaner'],  // 完成本关解锁清洁鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.03  // 🟢 低波动，新手友好
        }
    },
    
    // 关卡 2：快速清理
    {
        id: 2,
        name: '快速清理',
        moneyStart: 10.00,
        moneyTarget: 80.00,  // 🟢 调整：降低目标，让玩家有成就感
        durationSec: 360,  // 🟢 调整：6分钟
        duckweedStart: 40,
        duckweedCap: 250,
        duckweedGrowthPerSec: 0.6,  // 🟢 调整：中速，需要快速清理
        overflowFinePerSec: 0.8,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0
        },
        unlockDucks: ['normal', 'cleaner'],
        unlockReward: ['golden'],  // 🟢 调整：完成解锁黄金鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.05  // 🟢 中低波动
        }
    },
    
    // 关卡 3：寒冷初体验
    {
        id: 3,
        name: '寒冷初体验',
        moneyStart: 12.00,
        moneyTarget: 120.00,  // 🟢 调整：降低目标
        durationSec: 420,  // 🟢 调整：7分钟
        duckweedStart: 50,
        duckweedCap: 300,
        duckweedGrowthPerSec: 0.4,  // 🟢 调整：寒冷环境生长慢
        overflowFinePerSec: 1.0,
        climate: {
            cold: true,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.1  // 🟢 调整：轻微惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden'],
        unlockReward: ['cold_resistant'],  // 🟢 调整：完成解锁耐寒鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.05
        }
    },
    
    // 关卡 4：成本压力
    {
        id: 4,
        name: '成本压力',
        moneyStart: 15.00,
        moneyTarget: 150.00,  // 🟢 调整：降低目标
        durationSec: 420,  // 🟢 调整：7分钟
        duckweedStart: 60,
        duckweedCap: 350,
        duckweedGrowthPerSec: 0.5,  // 🟢 调整：中速
        overflowFinePerSec: 1.2,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.1  // 🟢 调整：轻微惩罚，增加成本压力
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant'],
        unlockReward: ['diet'],  // 🟢 调整：完成解锁节食鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.06
        }
    },
    
    // 关卡 5：暗夜挑战
    {
        id: 5,
        name: '暗夜挑战',
        moneyStart: 18.00,
        moneyTarget: 200.00,  // 🟢 调整：降低目标
        durationSec: 480,  // 🟢 调整：8分钟
        duckweedStart: 70,
        duckweedCap: 400,
        duckweedGrowthPerSec: 0.6,  // 🟢 调整：中速
        overflowFinePerSec: 1.5,
        climate: {
            cold: false,
            nightCycle: true,
            nightRatio: 0.35  // 35% 时间是夜晚
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.15  // 🟢 调整：中等惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet'],
        unlockReward: ['night'],  // 🟢 调整：完成解锁夜行鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.06
        }
    },
    
    // 关卡 6：寒夜双重
    {
        id: 6,
        name: '寒夜双重',
        moneyStart: 20.00,
        moneyTarget: 250.00,  // 🟢 调整：降低目标
        durationSec: 540,  // 🟢 调整：9分钟
        duckweedStart: 80,
        duckweedCap: 450,
        duckweedGrowthPerSec: 0.5,  // 🟢 调整：寒冷环境生长慢
        overflowFinePerSec: 2.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.4  // 40% 时间是夜晚
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.15  // 🟢 调整：中等惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet', 'night'],
        unlockReward: ['saver'],  // 🟢 调整：完成解锁储蓄鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.07
        }
    },
    
    // 关卡 7：污染环境
    {
        id: 7,
        name: '污染环境',
        moneyStart: 25.00,
        moneyTarget: 300.00,  // 🟢 调整：降低目标
        durationSec: 540,  // 🟢 调整：9分钟
        duckweedStart: 90,
        duckweedCap: 500,
        duckweedGrowthPerSec: 0.7,  // 🟢 调整：中速
        overflowFinePerSec: 2.5,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.2  // 🟢 调整：严重惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet', 'night', 'saver'],
        unlockReward: ['filter'],  // 🟢 调整：完成解锁过滤鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: true },  // 🟢 调整：启用污染
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.08
        }
    },
    
    // 关卡 8：快速成长
    {
        id: 8,
        name: '快速成长',
        moneyStart: 30.00,
        moneyTarget: 350.00,  // 🟢 调整：降低目标
        durationSec: 600,  // 🟢 调整：10分钟
        duckweedStart: 100,
        duckweedCap: 550,
        duckweedGrowthPerSec: 0.8,  // 🟢 调整：快速
        overflowFinePerSec: 3.0,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.2  // 🟢 调整：严重惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet', 'night', 'saver', 'filter'],
        unlockReward: ['breeder'],  // 🟢 调整：完成解锁繁殖鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        },
        economy: {
            marketVolatility: 0.08
        }
    },
    
    // 关卡 9：高风险高收益
    {
        id: 9,
        name: '高风险高收益',
        moneyStart: 35.00,
        moneyTarget: 400.00,  // 🟢 调整：降低目标
        durationSec: 600,  // 🟢 调整：10分钟
        duckweedStart: 110,
        duckweedCap: 600,
        duckweedGrowthPerSec: 0.9,  // 🟢 调整：快速
        overflowFinePerSec: 3.5,
        climate: {
            cold: false,
            nightCycle: true,
            nightRatio: 0.3  // 🟢 调整：30%时间夜晚
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.25  // 🟢 调整：极严重惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet', 'night', 'saver', 'filter', 'breeder'],
        unlockReward: ['elder'],  // 🟢 调整：完成解锁长老鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: true,  // 🟢 调整：启用事件
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.4
        },
        economy: {
            marketVolatility: 0.1  // 🟢 调整：高波动
        }
    },
    
    // 关卡 10：综合挑战
    {
        id: 10,
        name: '综合挑战',
        moneyStart: 40.00,
        moneyTarget: 500.00,  // 🟢 调整：降低目标
        durationSec: 660,  // 🟢 调整：11分钟
        duckweedStart: 120,
        duckweedCap: 650,
        duckweedGrowthPerSec: 1.0,  // 🟢 调整：快速
        overflowFinePerSec: 4.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.4  // 40% 时间是夜晚
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.25  // 🟢 调整：极严重惩罚
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'cold_resistant', 'diet', 'night', 'saver', 'filter', 'breeder', 'elder'],
        unlockReward: ['gambler'],  // 🟢 调整：完成解锁赌徒鸭
        features: [],
        featureFlags: { trash: false, chest: false, polluted: false },
        events: {
            enabled: true,  // 🟢 调整：启用事件
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.5
        },
        economy: {
            marketVolatility: 0.1  // 🟢 调整：高波动
        }
    },
    
    // 关卡 10：完美收官
    {
        id: 10,
        name: '完美收官',
        moneyStart: 100.00,
        moneyTarget: 1000.00,
        durationSec: 1200,
        duckweedStart: 250,
        duckweedCap: 1200,
        duckweedGrowthPerSec: 3.0,
        overflowFinePerSec: 8.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.5
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.4
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'diet', 'cold_resistant'],
        unlockReward: [],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: true,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.6
        }
    }
];

// 🟢 [批次14.3] 优先使用生成的关卡，否则使用静态关卡
const GENERATED = loadGeneratedLevels();
const LEVELS = (GENERATED && GENERATED.length > 0) ? GENERATED : LEVELS_STATIC;

/**
 * 🎭 [AI导演系统] 动态生成关卡（Lv 21+）
 * @param {number} levelIndex - 关卡索引（从0开始）
 * @param {Object} playerProfile - 玩家画像 { style, winStreak, loseStreak, history }
 * @returns {Object} 关卡配置对象
 */
function generateProceduralLevel(levelIndex, playerProfile = null) {
    const profile = playerProfile || { style: 'balanced', winStreak: 0, loseStreak: 0 };
    
    // 基础目标金额（指数增长，从 Lv 20 的 120000 开始递增）
    // levelIndex >= 20，所以 relativeLevel = levelIndex - 20
    const relativeLevel = levelIndex - 20;
    const baseTarget = 120000 * Math.pow(1.15, relativeLevel);
    
    // 环境名称池
    const envNames = {
        scarcity: ['贫瘠的荒原', '干旱之地', '寸草不生'],
        normal: ['平静池塘', '和谐水域', '生态平衡'],
        polluted: ['污染水域', '过度拥挤', '生态危机'],
        cold: ['冰封池塘', '严寒考验', '极地挑战'],
        heat: ['炎热沙漠', '酷暑考验', '高温挑战']
    };
    
    // 根据玩家画像调整难度
    let targetMoney = baseTarget;
    let marketVolatility = 0.1;
    let trashStormFreq = 0.3;
    let environment = 'normal';
    let environmentName = envNames.normal[Math.floor(Math.random() * envNames.normal.length)];
    
    if (profile.style === 'idler') {
        // 挂机党：增加垃圾风暴频率
        trashStormFreq = 0.6;
        environmentName = '垃圾风暴 ' + environmentName;
    } else if (profile.style === 'capitalist') {
        // 有钱人：高波动市场，目标提高
        marketVolatility = 0.2;
        targetMoney = baseTarget * 1.5;
        environmentName = '市场波动 ' + environmentName;
    } else if (profile.loseStreak >= 2) {
        // 连败：生成福利关
        targetMoney = baseTarget * 0.6;
        environment = 'Breeding'; // 繁殖环境，更容易
        environmentName = '福利关卡 - ' + environmentName;
    } else if (profile.style === 'rusher') {
        // 速通党：时间压力
        targetMoney = baseTarget * 1.2;
        environmentName = '时间挑战 ' + environmentName;
    }
    
    // 随机选择环境类型（如果未指定）
    if (environment === 'normal') {
        const envTypes = ['normal', 'cold', 'heat', 'scarcity'];
        environment = envTypes[Math.floor(Math.random() * envTypes.length)];
        if (envNames[environment]) {
            environmentName = envNames[environment][Math.floor(Math.random() * envNames[environment].length)];
        }
    }
    
    // 生成关卡配置
    // 基于 Lv 20 的数值平滑递增
    const levelConfig = {
        id: levelIndex + 1,
        name: `无尽挑战 Lv.${levelIndex + 1} - ${environmentName}`,
        moneyStart: Math.floor(5000 + relativeLevel * 500), // Lv 20 起始 5000
        moneyTarget: Math.floor(targetMoney),
        durationSec: 600, // 10分钟
        duckweedStart: 40 + relativeLevel * 5,
        duckweedCap: 200 + relativeLevel * 20,
        duckweedGrowthPerSec: 0.8 + (relativeLevel * 0.02), // Lv 20 基础 0.8
        overflowFinePerSec: 0.5 + (relativeLevel * 0.05), // Lv 20 基础 0.5
        climate: {
            cold: environment === 'cold',
            nightCycle: relativeLevel % 3 === 0, // 每3关开启一次昼夜
            nightRatio: 0.3
        },
        restrictions: {
            maxFieldDucks: 10 + Math.floor(relativeLevel / 5),
            sameTypePenalty: Math.min(0.3, 0.1 + relativeLevel * 0.01)
        },
        unlockDucks: ['normal'], // 动态关卡不解锁新鸭子
        unlockReward: [],
        features: [],
        featureFlags: { 
            trash: trashStormFreq > 0.4, 
            chest: false, 
            polluted: environment === 'polluted' 
        },
        events: {
            enabled: true,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: Math.min(0.8, 0.3 + relativeLevel * 0.02)
        },
        economy: {
            marketVolatility: marketVolatility
        },
        environment: environment // 环境类型
    };
    
    return levelConfig;
}

/**
 * 🟢 [关卡系统落地] 获取最新关卡列表（支持运行时刷新和动态生成）
 * 每次调用都会重新读取 levels_generated.json，如果不存在则回退到静态关卡
 * 前 20 关使用静态配置，Lv 21+ 使用动态生成
 */
function getLevelsFresh() {
    const STRICT_LEVELS = true; // 开发阶段建议 true，上线可改 false
    const g = loadGeneratedLevels();
    
    // 获取静态关卡（前20关）
    let staticLevels = [];
    if (g && g.length > 0) {
        staticLevels = g;
    } else if (!STRICT_LEVELS) {
        staticLevels = LEVELS_STATIC;
    }
    
    // 如果请求的关卡索引超出静态关卡范围，使用动态生成
    // 这个逻辑会在 logic.js 的 applyLevelConfig 中调用
    return staticLevels;
}

module.exports = {
    LEVELS,
    LEVELS_STATIC,  // 保留静态关卡供参考
    getLevelsFresh,  // 🟢 [关卡系统落地] 导出刷新函数
    generateProceduralLevel  // 🎭 [AI导演系统] 导出动态生成函数
};
