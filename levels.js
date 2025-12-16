/**
 * 📊 关卡配置中心
 * v84.0 经济改革版
 */

const STATIC_LEVELS = [
    { 
        id: 1, 
        target: 120.00, 
        name: "第一桶金", 
        desc: "目标: 赚取 ¥120.00",
        subGoal: { text: "收割100个浮萍", type: "harvest", target: 100 },
        storyTitle: "第一课：生物转化",
        story: "欢迎来到鸭鸭池塘！\n\n💡 小技巧：\n• 滑动收割浮萍可以快速赚钱（¥0.50/个）\n• 拖动阳光滑块让植物长得更快\n• 买鸭子 → 吃浮萍 → 变烤鸭卖钱！\n• 母鸭会下蛋（¥2.00/个），公鸭长得快\n\n🎯 本关鸭子成长加速，20秒变现！"
    },
    { 
        id: 2, 
        target: 500.00, 
        name: "荷塘月色", 
        desc: "警报: 荷花物种入侵！",
        subGoal: { text: "拥有1只黑天鹅", type: "swan", target: 1 },
        storyTitle: "物种入侵警报",
        story: "糟糕！池塘里开始出现巨大的荷花！\n\n普通鸭子根本咬不动它们，还会被挤得没地方住。\n\n听说只有昂贵的【黑天鹅】以此为食。\n动用你的积蓄，建立一支天鹅战队吧！"
    },
    { 
        id: 3, 
        target: 5000.00, 
        name: "激流勇进", 
        desc: "难度提升: 垃圾与宝箱", 
        subGoal: { text: "开启3个宝箱", type: "chest", target: 3 },
        storyTitle: "汛期来临",
        story: "上游开闸放水了！水流变急，还夹杂着垃圾和宝箱！\n\n1. 垃圾会砸晕鸭子，必须手动点击消除。\n2. 宝箱里有巨款，手慢无！\n3. 如果点不过来，去商店买个【自动拦网】吧。" 
    },
    { 
        id: 4, 
        target: 10000.00, 
        name: "暗夜危机", 
        desc: "生存模式: 极夜降临", 
        subGoal: { text: "度过3个夜晚", type: "night", target: 3 },
        storyTitle: "永夜将至",
        story: "这片水域的气候极其反常，夜晚降临时，伸手不见五指，植物彻底停止生长。\n\n但鸭子在晚上因为恐慌会吃得更多！\n\n请务必在白天囤积足够的浮萍，或者购买【萤火虫】度过难关！" 
    },
    { 
        id: 5, 
        target: 50000.00, 
        name: "豪门风云", 
        desc: "高风险: 成本控制", 
        // 🟢 [移除] 暴食怪副目标已移除
        // subGoal: { text: "击败5只暴食怪", type: "glutton", target: 5 },
        storyTitle: "资本的游戏",
        story: "欢迎来到高端局！这里的规则变了：\n\n1. 成本控制：鸭子统一 ¥10.00，需要合理配置阵容\n2. 强盗军团：黄鼠狼成群结队，必须雇佣【忠诚卫士】看家护院，但别忘了给它留点狗粮钱！" 
    },
    { 
        id: 6, 
        target: 100000.00, 
        name: "潜流涌动", 
        desc: "生态危机: 变异水域", 
        subGoal: { text: "钓起10条鱼", type: "fish", target: 10 },
        storyTitle: "变异生态链",
        story: "气候异变导致部分浮萍发生变异，呈现诡异的紫色☠...\n\n🟢 绿色浮萍是安全的，紫色浮萍有毒！\n🦆 鸭子吃了【紫色变异浮萍】才会排出剧毒便便\n🐟 放养【小鱼】清理毒便便，它们会慢慢长大\n🐠 中鱼会吃浮萍，优先吃变异的（帮你清理！）\n🦈 怪鱼什么都吃，只有没东西吃时才猎杀鸭子\n\n🎣 钓竿可以控制鱼群数量，卖鱼赚钱！" 
    }
];

module.exports = {
    getLevelInfo: function(level) {
        if (level <= STATIC_LEVELS.length) {
            return STATIC_LEVELS[level - 1];
        }
        let lastCfg = STATIC_LEVELS[STATIC_LEVELS.length - 1];
        let extra = level - STATIC_LEVELS.length;
        let autoTarget = Math.floor(lastCfg.target * Math.pow(1.6, extra));
        
        return {
            id: level,
            target: autoTarget,
            name: `无尽挑战 Lv.${level}`,
            desc: `目标: ¥${autoTarget.toFixed(0)}`, // 无尽模式显示整数即可
            subGoal: { text: "保持生态平衡", type: "balance", target: 0 }, // 无尽模式无副目标
            storyTitle: "新的征程",
            story: "向着首富进发！保持生态平衡是关键。"
        };
    }
};
