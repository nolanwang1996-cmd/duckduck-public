/**
 * 📦 道具配置系统
 * 🟢 [需求6] 统一道具数据结构：type / priceBuy / durabilityMax / effect / passive
 */
/**
 * 道具配置
 * @typedef {Object} ItemConfig
 * @property {string} id - 道具ID
 * @property {string} name - 道具名称
 * @property {number} priceBuy - 购买价格
 * @property {string} type - 类型："consumable"|"durable"|"permanent"
 * @property {number} [durabilityMax] - 耐久度上限（durable 才有）
 * @property {string} [effect] - 消耗品效果名（consumable 才有）
 * @property {string} [passive] - 永久效果名（permanent 才有）
 * @property {string} [desc] - 描述
 * @property {Image} [icon] - 图标
 * @property {number} [level] - 解锁关卡
 */

const ITEMS_CONFIG = [
    // 消耗品 (consumable)
    {
        id: 'firefly',
        name: '萤火虫罐',
        priceBuy: 600.00,
        type: 'consumable',
        effect: 'nightLight', // 夜晚照明效果
        desc: '黑夜保险\n防止暴走',
        level: 4
    },
    {
        id: 'potion',
        name: '生长药剂',
        priceBuy: 10.00,
        type: 'consumable',
        effect: 'instantGrowth', // 瞬间催熟
        desc: '瞬间催熟\n全屏生效',
        level: 4
    },
    {
        id: 'seed',
        name: '浮萍种子',
        priceBuy: 2.00,
        type: 'consumable',
        effect: 'spawnPlants', // 生成浮萍
        desc: '救命物资\n防止灭绝',
        level: 1
    },
    {
        id: 'nuke',
        name: '生态除草剂',
        priceBuy: 100.00,
        type: 'consumable',
        effect: 'clearPlants', // 清除浮萍
        desc: '清除积压\n恢复60%健康',
        level: 2
    },
    {
        id: 'fertilizer',
        name: '高效化肥',
        priceBuy: 20.00,
        type: 'consumable',
        effect: 'fertilizerBoost',
        desc: '生态爆发\n30秒内浮萍x5',
        level: 2
    },
    {
        id: 'bio_cleaner',
        name: '生物降解剂',
        priceBuy: 45.00,
        type: 'consumable',
        effect: 'bioCleaner',
        desc: '温和清理\n回收浮萍50%价值',
        level: 4
    },
    {
        id: 'market_card',
        name: '牛市体验卡',
        priceBuy: 30.00,
        type: 'consumable',
        effect: 'marketBoost',
        desc: '资本力量\n30秒行情大涨',
        level: 6
    },
    {
        id: 'ice_pack',
        name: '干冰包',
        priceBuy: 15.00,
        type: 'consumable',
        effect: 'icePack',
        desc: '极速冷冻\n暂停腐烂60秒',
        level: 5
    },
    {
        id: 'antibiotic',
        name: '强效抗生素',
        priceBuy: 5.00,
        type: 'consumable',
        effect: 'antibiotic',
        desc: '全员康复\n治愈病鸭恢复40点能量',
        level: 2
    },
    {
        id: 'rejuvenate',
        name: '回春针',
        priceBuy: 12.00,
        type: 'consumable',
        effect: 'rejuvenate',
        desc: '重返青春\n老鸭恢复黄金期',
        level: 8
    },
    
    // 耐久品 (durable)
    {
        id: 'goose',
        name: '黑天鹅',
        priceBuy: 60.00,
        type: 'durable',
        durabilityMax: 1,
        desc: '专吃荷花\n产出钻石',
        level: 2,
        showInShop: false
    },
    {
        id: 'dog',
        name: '忠诚卫士',
        priceBuy: 55.00,
        type: 'durable',
        durabilityMax: 1,
        desc: '防强盗军团\n需付狗粮费',
        level: 2,
        showInShop: false
    },
    {
        id: 'barrier',
        name: '自动拦网',
        priceBuy: 150.00,
        type: 'durable',
        durabilityMax: 999,
        desc: '自动拦截\n60%垃圾',
        level: 3,
        showInShop: false
    },
    {
        id: 'new_net',
        name: '备用抄网',
        priceBuy: 5.00,
        type: 'durable',
        durabilityMax: 1,
        desc: '工具掉落后\n必须购买',
        level: 1,
        showInShop: false
    },
    {
        id: 'fishing_rod',
        name: '钓鱼竿',
        priceBuy: 30.00,
        type: 'durable',
        durabilityMax: 10,
        desc: '钓鱼控制生态\n耐久10次',
        level: 6,
        showInShop: false
    },
    {
        id: 'harvest_bot',
        name: '收割机器人',
        priceBuy: 150.00,
        type: 'durable',
        durabilityMax: 120,
        desc: '解放双手\n每秒自动收割1株浮萍',
        level: 3
    },
    {
        id: 'scarecrow',
        name: '稻草人',
        priceBuy: 80.00,
        type: 'durable',
        durabilityMax: 3,
        desc: '守护池塘\n自动抵御黄鼠狼',
        level: 4
    },
    
    // 永久品 (permanent)
    // 注意：目前没有永久品，后续可以添加
    // {
    //     id: 'permanent_upgrade',
    //     name: '永久升级',
    //     priceBuy: 500.00,
    //     type: 'permanent',
    //     passive: 'incomeBoost', // 永久收入加成
    //     desc: '永久效果',
    //     level: 5
    // }
];

/**
 * 根据ID获取道具配置
 */
function getItemConfig(itemId) {
    return ITEMS_CONFIG.find(item => item.id === itemId);
}

/**
 * 获取所有道具配置
 */
function getAllItems() {
    return ITEMS_CONFIG;
}

/**
 * 根据类型筛选道具
 */
function getItemsByType(type) {
    return ITEMS_CONFIG.filter(item => item.type === type);
}

/**
 * 初始化道具图标（从资源加载）
 */
function initItemIcons(images) {
    if (!images) return;
    const IMG = images;
    
    ITEMS_CONFIG.forEach(item => {
        if (!item.icon) {
            const iconKeys = [
                `item_${item.id}`,
                `icon_${item.id}`,
                `icon_${item.id.replace(/-/g, '_')}`,
                'icon_firefly',
                'item_potion',
                'item_goose',
                'item_dog',
                'item_seed',
                'icon_net',
                'nuke',
                'fishing_rod',
                'icon_fertilizer',
                'icon_bio_cleaner',
                'icon_market_card',
                'icon_ice_pack',
                'icon_antibiotic',
                'icon_rejuvenate',
                'icon_harvest_bot',
                'icon_scarecrow'
            ].filter(Boolean);

            for (let key of iconKeys) {
                if (IMG && IMG[key]) {
                    item.icon = IMG[key];
                    break;
                }
            }
        }
    });
    
    // 兼容旧系统：从 CONF.SHOP_ITEMS 同步图标
    const { CONF } = require('./config.js');
    if (CONF.SHOP_ITEMS) {
        CONF.SHOP_ITEMS.forEach(shopItem => {
            const item = ITEMS_CONFIG.find(it => it.id === shopItem.id);
            if (item && shopItem.icon) {
                item.icon = shopItem.icon;
            }
        });
    }
}

module.exports = {
    ITEMS_CONFIG,
    getItemConfig,
    getAllItems,
    getItemsByType,
    initItemIcons
};
