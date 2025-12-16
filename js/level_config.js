/**
 * 📊 关卡数值配置中心
 * 
 * 所有关卡相关的数值都在这里配置
 * 修改后直接生效，无需更新数据库
 */

const LEVEL_CONFIG = {
    // ==================== Level 1: 第一桶金 ====================
    1: {
        target: 120,
        duck_cost: 5,
        roast_price: 8,
        
        // 🟢 新手优化：提升手操反馈
        harvest_income: 0.50,      // 收割收入 (原0.02，提升25倍)
        egg_price: 2.00,           // 鸭蛋单价 (原0.4，提升5倍)
        lay_egg_rate: 200,         // 产蛋间隔 (原100，减少噪音)
        
        // 🟢 新手优化：加速鸭子成长
        duck_growth_speed: 2.0,    // 鸭子成长速度 (2倍速)
        
        // 🟢 新手优化：保底生长
        growth_base: 0.01,         // 最低生长速度
        reproduction_rate: 0.0005,
        
        lotus_chance: 0,
        penalty: 1
    },

    // ==================== Level 2: 荷塘月色 ====================
    2: {
        target: 500,
        duck_cost: 5,
        roast_price: 8,
        harvest_income: 0.02,
        egg_price: 0.5,
        
        swan_cost: 60,
        swan_price: 90,
        swan_egg_price: 8.00,      // 🟢 调整：与烤鸭价格锚定
        
        lotus_chance: 0.12,        // 荷花出现概率
        lotus_explode_penalty: 2.00, // 开花后凋谢罚款
        lotus_max_life: 600,       // 开花后存活时间 (10秒)
        // 🌸 荷花生长阶段配置
        // Stage 1→3: 荷叶→花苞 (需要5秒 = 300帧)
        // Stage 3→4: 花苞→开花 (再需要5秒 = 300帧)
        // 水质条件: 40%-70% 才能生长
        
        growth_base: 0.02,
        penalty: 5
    },

    // ==================== Level 3: 激流勇进 ====================
    3: {
        target: 5000,
        duck_cost: 6,
        roast_price: 9,
        harvest_income: 0.05,
        egg_price: 0.5,
        
        growth_base: 0.05,
        growth_density: 0.002,
        sun_power: 4,
        
        trash_speed: 4,            // 垃圾/宝箱速度
        lotus_chance: 0.10,
        penalty: 5
    },

    // ==================== Level 4: 暗夜危机 ====================
    4: {
        target: 10000,
        duck_cost: 8,
        roast_price: 30,
        harvest_income: 0.08,
        egg_price: 1,
        
        growth_base: 0.06,
        growth_density: 0.002,
        sun_power: 8,
        
        // 日夜系统
        day_duration: 2700,
        night_duration: 900,
        firefly_cost: 600,
        panic_hunger_rate: 8,
        panic_move_speed: 7,
        
        lotus_chance: 0.03,
        penalty: 8
    },

    // ==================== Level 5: 豪门风云 ====================
    5: {
        target: 50000,
        duck_cost: 10,             // 盲盒统一价
        roast_price: 15,
        harvest_income: 0.10,
        egg_price: 1.5,
        
        growth_base: 0.08,
        growth_density: 0.003,
        sun_power: 10,
        
        // 盲盒系统
        glutton_chance: 0.05,
        glutton_hp: 20,
        
        // 狗狗系统
        dog_price: 55,
        dog_fee: 0.5,
        
        // 黄鼠狼
        weasel_spawn_rate: 0.005,
        
        penalty: 10
    },

    // ==================== Level 6: 潜流涌动 ====================
    6: {
        target: 100000,
        duck_cost: 11,
        roast_price: 16.5,
        harvest_income: 0.12,
        egg_price: 1.6,
        
        growth_base: 0.08,
        growth_density: 0.003,
        sun_power: 10,
        
        // 🟢 [切换新逻辑] 已移除“养虾/变异浮萍/污染”旧系统参数

        penalty: 11
    }
};

// 获取关卡配置（支持无尽模式自动生成）
function getLevelConfig(level) {
    if (LEVEL_CONFIG[level]) {
        return LEVEL_CONFIG[level];
    }
    
    // 无尽模式：基于 Level 6 递增
    let base = LEVEL_CONFIG[6];
    let extra = level - 6;
    
    return {
        target: Math.floor(base.target * Math.pow(1.3, extra)),
        duck_cost: base.duck_cost + extra,
        roast_price: base.roast_price + extra * 1.5,
        harvest_income: Math.min(1.0, base.harvest_income + extra * 0.02),
        egg_price: base.egg_price + extra * 0.1,
        growth_base: Math.min(0.2, base.growth_base + extra * 0.01),
        growth_density: base.growth_density,
        sun_power: Math.min(15, base.sun_power + Math.floor(extra / 5)),
        penalty: base.penalty + extra
    };
}

module.exports = { LEVEL_CONFIG, getLevelConfig };

