/**
 * 🟢 [批次11] 关卡系统配置
 * 定义 10 个关卡的配置参数
 * 🟢 [批次14.3] 支持从 levels_generated.json 加载关卡
 */

// 🟢 [批次14.3] 加载生成的关卡文件
function loadGeneratedLevels() {
    try {
        const fs = wx.getFileSystemManager();
        const content = fs.readFileSync('levels_generated.json', 'utf8');
        const generated = JSON.parse(content);
        
        if (!Array.isArray(generated) || generated.length === 0) {
            return null;
        }
        
        // 检测 schema：判断是 Python 版还是游戏版
        const firstItem = generated[0];
        const isPythonSchema = firstItem.hasOwnProperty('duckweed_growth') || 
                               firstItem.hasOwnProperty('overflow_fine') || 
                               firstItem.hasOwnProperty('money_target');
        
        if (isPythonSchema) {
            // 转换 Python 版 schema 到游戏版
            return generated.map((obj, index) => {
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
                    unlockDucks: obj.unlock_ducks || ['normal', 'cleaner'],
                    unlockReward: obj.unlock_reward || [],
                    // 🟢 [修复] 垃圾/宝箱开关
                    features: {
                        trash: obj.features?.trash || false,
                        chest: obj.features?.chest || false
                    },
                    // 🟢 [批次19] 事件系统配置
                    events: {
                        enabled: obj.events?.enabled !== undefined ? obj.events.enabled : (obj.id >= 6),  // 6关以后默认启用
                        pool: obj.events?.pool || ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
                        intensity: obj.events?.intensity || 0.3
                    }
                };
            });
        } else {
            // 已经是游戏版 schema，直接返回
            return generated;
        }
    } catch (e) {
        // 文件不存在或解析失败，返回 null
        console.log('[关卡系统] levels_generated.json 未找到或解析失败，使用默认关卡');
        return null;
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
        duckweedGrowthPerSec: 0.5,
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
        unlockDucks: ['normal', 'cleaner'],
        unlockReward: ['cleaner'],  // 完成本关解锁清道夫
        // 🟢 [修复] 垃圾/宝箱开关（1-5关默认关闭）
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        }
    },
    
    // 关卡 2：寒冷初体验
    {
        id: 2,
        name: '寒冷初体验',
        moneyStart: 10.00,
        moneyTarget: 100.00,
        durationSec: 600,
        duckweedStart: 50,
        duckweedCap: 300,
        duckweedGrowthPerSec: 0.8,
        overflowFinePerSec: 1.0,
        climate: {
            cold: true,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0
        },
        unlockDucks: ['normal', 'cleaner', 'cold_resistant'],
        unlockReward: ['cold_resistant'],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        }
    },
    
    // 关卡 3：暗夜挑战
    {
        id: 3,
        name: '暗夜挑战',
        moneyStart: 15.00,
        moneyTarget: 150.00,
        durationSec: 600,
        duckweedStart: 60,
        duckweedCap: 400,
        duckweedGrowthPerSec: 1.0,
        overflowFinePerSec: 1.5,
        climate: {
            cold: false,
            nightCycle: true,
            nightRatio: 0.35  // 35% 时间是夜晚
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0
        },
        unlockDucks: ['normal', 'cleaner', 'cold_resistant'],
        unlockReward: [],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        }
    },
    
    // 关卡 4：寒夜双重
    {
        id: 4,
        name: '寒夜双重',
        moneyStart: 20.00,
        moneyTarget: 200.00,
        durationSec: 720,
        duckweedStart: 80,
        duckweedCap: 500,
        duckweedGrowthPerSec: 1.2,
        overflowFinePerSec: 2.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.4
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.1
        },
        unlockDucks: ['normal', 'cleaner', 'cold_resistant'],
        unlockReward: [],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        }
    },
    
    // 关卡 5：成本控制
    {
        id: 5,
        name: '成本控制',
        moneyStart: 25.00,
        moneyTarget: 300.00,
        durationSec: 600,
        duckweedStart: 100,
        duckweedCap: 600,
        duckweedGrowthPerSec: 1.5,
        overflowFinePerSec: 2.5,
        climate: {
            cold: false,
            nightCycle: false,
            nightRatio: 0
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.15
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'diet'],
        unlockReward: ['golden', 'diet'],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: false,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.3
        }
    },
    
    // 关卡 6：多样性考验
    {
        id: 6,
        name: '多样性考验',
        moneyStart: 30.00,
        moneyTarget: 400.00,
        durationSec: 720,
        duckweedStart: 120,
        duckweedCap: 700,
        duckweedGrowthPerSec: 1.8,
        overflowFinePerSec: 3.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.45
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.2
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'diet', 'cold_resistant'],
        unlockReward: [],
        features: {
            trash: false,
            chest: false
        },
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: true,  // 6关以后启用事件
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.4
        }
    },
    
    // 关卡 7：极限压力
    {
        id: 7,
        name: '极限压力',
        moneyStart: 40.00,
        moneyTarget: 500.00,
        durationSec: 600,
        duckweedStart: 150,
        duckweedCap: 800,
        duckweedGrowthPerSec: 2.0,
        overflowFinePerSec: 4.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.5
        },
        restrictions: {
            maxFieldDucks: 8,  // 减少上场数量
            sameTypePenalty: 0.25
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
            intensity: 0.5
        }
    },
    
    // 关卡 8：资源稀缺
    {
        id: 8,
        name: '资源稀缺',
        moneyStart: 50.00,
        moneyTarget: 600.00,
        durationSec: 720,
        duckweedStart: 180,
        duckweedCap: 900,
        duckweedGrowthPerSec: 2.2,
        overflowFinePerSec: 5.0,
        climate: {
            cold: false,
            nightCycle: true,
            nightRatio: 0.4
        },
        restrictions: {
            maxFieldDucks: 10,
            sameTypePenalty: 0.3
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'diet', 'cold_resistant'],
        unlockReward: [],
        features: {
            trash: false,
            chest: false
        }
    },
    
    // 关卡 9：终极挑战
    {
        id: 9,
        name: '终极挑战',
        moneyStart: 60.00,
        moneyTarget: 800.00,
        durationSec: 900,
        duckweedStart: 200,
        duckweedCap: 1000,
        duckweedGrowthPerSec: 2.5,
        overflowFinePerSec: 6.0,
        climate: {
            cold: true,
            nightCycle: true,
            nightRatio: 0.5
        },
        restrictions: {
            maxFieldDucks: 8,
            sameTypePenalty: 0.35
        },
        unlockDucks: ['normal', 'cleaner', 'golden', 'diet', 'cold_resistant'],
        unlockReward: [],
        // 🟢 [批次19] 事件系统配置
        events: {
            enabled: true,
            pool: ['trashStorm', 'coldSnap', 'marketBoom', 'inspection'],
            intensity: 0.5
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
 * 🟢 [关卡系统落地] 获取最新关卡列表（支持运行时刷新）
 * 每次调用都会重新读取 levels_generated.json，如果不存在则回退到静态关卡
 */
function getLevelsFresh() {
    const g = loadGeneratedLevels();
    return (g && g.length > 0) ? g : LEVELS_STATIC;
}

module.exports = {
    LEVELS,
    LEVELS_STATIC,  // 保留静态关卡供参考
    getLevelsFresh  // 🟢 [关卡系统落地] 导出刷新函数
};
