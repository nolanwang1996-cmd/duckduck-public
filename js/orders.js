/**
 * 📋 订单生成系统 (v1.0)
 * 指令 9.3：订单生成与难度曲线
 * 
 * 功能：
 * - generateOrders(levelConfig, progress): 每关生成 1-3 个订单
 * - 难度规则：1-3关简单，4-6关中等，7+关结合天气
 */

const { CONF } = require('./config.js');

/**
 * 生成订单
 * @param {Object} levelConfig - 关卡配置
 * @param {Object} progress - 进度信息（可选）
 * @returns {Array} 订单列表（1-3个）
 */
function generateOrders(levelConfig, progress = {}) {
    if (!levelConfig) return [];
    
    const levelIndex = levelConfig.id || levelConfig.level_id || 1;
    const env = progress.env || levelConfig.env || {};
    const weather = env.weather || 'normal';
    const water = env.water || 'normal';
    
    let orders = [];
    let orderCount = 1; // 默认1个订单
    
    // 🟢 [指令9.3] 难度规则
    if (levelIndex <= 3) {
        // 1-3关：只要 egg_normal，小数量，奖励小
        orderCount = 1;
        orders.push(generateSimpleOrder(levelIndex));
    } else if (levelIndex <= 6) {
        // 4-6关：egg_normal 数量上升；偶尔出 egg_golden（引导买 Golden/Breeder）
        orderCount = Math.random() < 0.7 ? 2 : 1; // 70%概率2个订单
        for (let i = 0; i < orderCount; i++) {
            if (i === 0 || Math.random() < 0.4) {
                orders.push(generateMediumOrder(levelIndex, i === 1));
            } else {
                orders.push(generateSimpleOrder(levelIndex));
            }
        }
    } else {
        // 7+关：结合天气（cold/polluted）给奖励加成，鼓励带对应抗性鸭
        orderCount = Math.random() < 0.5 ? 3 : 2; // 50%概率3个订单
        for (let i = 0; i < orderCount; i++) {
            orders.push(generateHardOrder(levelIndex, weather, water, i));
        }
    }
    
    // 确保至少1个订单
    if (orders.length === 0) {
        orders.push(generateSimpleOrder(levelIndex));
    }
    
    return orders;
}

/**
 * 生成简单订单（1-3关）
 */
function generateSimpleOrder(levelIndex) {
    const eggCount = 5 + levelIndex * 2 + Math.floor(Math.random() * 5); // 5-15个蛋
    const baseReward = eggCount * (CONF.PRICE_EGG || 0.4) * 1.2; // 基础价格 * 1.2倍奖励
    
    return {
        id: `order_${Date.now()}_${Math.random()}`,
        requires: {
            egg_normal: eggCount,
            egg_golden: 0
        },
        rewardMoney: Math.floor(baseReward * 10) / 10, // 保留1位小数
        bonus: {}
    };
}

/**
 * 生成中等订单（4-6关）
 */
function generateMediumOrder(levelIndex, includeGolden = false) {
    const eggNormalCount = 10 + (levelIndex - 3) * 3 + Math.floor(Math.random() * 8); // 10-25个普通蛋
    let eggGoldenCount = 0;
    
    if (includeGolden && Math.random() < 0.6) {
        eggGoldenCount = 1 + Math.floor(Math.random() * 2); // 1-2个黄金蛋
    }
    
    const baseReward = eggNormalCount * (CONF.PRICE_EGG || 0.4) * 1.3 +
                       eggGoldenCount * (CONF.PRICE_SWAN_EGG || 8.0) * 1.5;
    
    return {
        id: `order_${Date.now()}_${Math.random()}`,
        requires: {
            egg_normal: eggNormalCount,
            egg_golden: eggGoldenCount
        },
        rewardMoney: Math.floor(baseReward * 10) / 10,
        bonus: eggGoldenCount > 0 ? { unlockPoints: 1 } : {}
    };
}

/**
 * 生成困难订单（7+关）
 */
function generateHardOrder(levelIndex, weather, water, index) {
    const eggNormalCount = 15 + (levelIndex - 6) * 5 + Math.floor(Math.random() * 10);
    let eggGoldenCount = 0;
    let bonusMultiplier = 1.0;
    
    // 🟢 [指令9.3] 结合天气给奖励加成
    if (weather === 'cold') {
        bonusMultiplier = 1.3; // 寒冷天气加成
        eggGoldenCount = index === 0 ? 2 + Math.floor(Math.random() * 2) : 0; // 第一个订单需要黄金蛋
    } else if (water === 'polluted') {
        bonusMultiplier = 1.25; // 污染水质加成
        eggGoldenCount = index === 0 ? 1 + Math.floor(Math.random() * 2) : 0;
    } else {
        bonusMultiplier = 1.2;
        if (Math.random() < 0.5) {
            eggGoldenCount = 1 + Math.floor(Math.random() * 2);
        }
    }
    
    const baseReward = (eggNormalCount * (CONF.PRICE_EGG || 0.4) +
                       eggGoldenCount * (CONF.PRICE_SWAN_EGG || 8.0)) * bonusMultiplier;
    
    return {
        id: `order_${Date.now()}_${Math.random()}`,
        requires: {
            egg_normal: eggNormalCount,
            egg_golden: eggGoldenCount
        },
        rewardMoney: Math.floor(baseReward * 10) / 10,
        bonus: eggGoldenCount > 0 ? { unlockPoints: 1 } : {}
    };
}

/**
 * 检查订单是否可交付
 * @param {Object} order - 订单
 * @param {Object} warehouse - 仓库
 * @returns {boolean} 是否可交付
 */
function canDeliverOrder(order, warehouse) {
    if (!order || !warehouse) return false;
    
    const requires = order.requires || {};
    const eggNormal = warehouse.egg_normal || 0;
    const eggGolden = warehouse.egg_golden || 0;
    
    return eggNormal >= (requires.egg_normal || 0) && 
           eggGolden >= (requires.egg_golden || 0);
}

/**
 * 交付订单
 * @param {Object} order - 订单
 * @param {Object} warehouse - 仓库（会修改）
 * @returns {Object} 交付结果 { success: boolean, reward: number }
 */
function deliverOrder(order, warehouse) {
    if (!canDeliverOrder(order, warehouse)) {
        return { success: false, reward: 0 };
    }
    
    const requires = order.requires || {};
    warehouse.egg_normal = (warehouse.egg_normal || 0) - (requires.egg_normal || 0);
    warehouse.egg_golden = (warehouse.egg_golden || 0) - (requires.egg_golden || 0);
    
    return {
        success: true,
        reward: order.rewardMoney || 0,
        bonus: order.bonus || {}
    };
}

module.exports = {
    generateOrders,
    canDeliverOrder,
    deliverOrder
};


