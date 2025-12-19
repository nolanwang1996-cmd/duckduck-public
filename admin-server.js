const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3000;

// 启用 CORS 和 JSON 解析
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'admin')));

// 配置文件路径
const DUCKS_CONFIG_PATH = path.join(__dirname, 'data', 'ducks.json');
const LEVELS_CONFIG_PATH = path.join(__dirname, 'levels_generated.json');

// 字段说明定义
const FIELD_DESCRIPTIONS = {
  // 鸭子配置字段说明
  duck: {
    id: { name: 'ID', desc: '鸭子类型的唯一标识符，用于代码中引用' },
    name: { name: '名称', desc: '鸭子的显示名称，会在游戏中显示给玩家' },
    icon: { name: '图标路径', desc: '鸭子图标的文件路径，用于UI显示' },
    sprite: { name: '精灵图路径', desc: '鸭子精灵图的文件路径，用于游戏中的动画显示' },
    price: { name: '价格', desc: '购买这只鸭子需要花费的金额（元）' },
    unlock: { name: '解锁条件', desc: '解锁这只鸭子的条件，type可以是"level"（关卡）或"barn"（鸭棚等级），value是对应的数值' },
    'unlock.type': { name: '解锁类型', desc: '解锁类型：level表示通过关卡解锁，barn表示通过鸭棚等级解锁' },
    'unlock.value': { name: '解锁值', desc: '解锁所需的关卡数或鸭棚等级' },
    multipliers: { name: '倍率配置', desc: '鸭子的各项能力倍率，相对于普通鸭（normal）的倍数' },
    'multipliers.eatSpeedMultiplier': { name: '吃速倍率', desc: '吃浮萍的速度倍率，值越大吃浮萍越快（1.0为基准）' },
    'multipliers.incomeMultiplier': { name: '收入倍率', desc: '产蛋收入的倍率，值越大收入越高（1.0为基准）' },
    'multipliers.hungerCostMultiplier': { name: '饥饿成本倍率', desc: '维护成本（饥饿消耗）的倍率，值越大维护成本越高（1.0为基准）' },
    'multipliers.growthMultiplier': { name: '成长倍率', desc: '鸭子成长速度的倍率，值越大成长越快（1.0为基准）' },
    skills: { name: '技能列表', desc: '鸭子拥有的技能描述，会在游戏中显示给玩家' },
    personality: { name: '性格', desc: '鸭子的性格类型和描述，影响鸭子的行为表现' },
    'personality.type': { name: '性格类型', desc: '性格类型：balanced（均衡）、active（活跃）、greedy（贪婪）、lazy（懒惰）、resilient（坚韧）等' },
    'personality.description': { name: '性格描述', desc: '性格的文字描述，说明这种性格的特点' },
    socialBehavior: { name: '社交行为', desc: '鸭子在群体中的行为表现，包括群体加成和冲突阈值' },
    'socialBehavior.type': { name: '社交类型', desc: '社交类型：cooperative（合作型）、competitive（竞争型）、neutral（中性）' },
    'socialBehavior.groupBonus': { name: '群体加成', desc: '与其他鸭子一起时的收益加成（0.0-1.0之间的小数）' },
    'socialBehavior.conflictThreshold': { name: '冲突阈值', desc: '触发冲突的阈值，数值越大越不容易冲突' },
    seasonalEffect: { name: '季节效果', desc: '不同季节对鸭子的影响，包括春夏秋冬四个季节的倍率调整' },
    'seasonalEffect.spring': { name: '春季效果', desc: '春季时的倍率调整，可以影响收入、产蛋率等' },
    'seasonalEffect.summer': { name: '夏季效果', desc: '夏季时的倍率调整' },
    'seasonalEffect.autumn': { name: '秋季效果', desc: '秋季时的倍率调整' },
    'seasonalEffect.winter': { name: '冬季效果', desc: '冬季时的倍率调整' },
    genetics: { name: '遗传属性', desc: '鸭子的遗传属性，包括基础属性和是否可遗传' },
    'genetics.baseStats': { name: '基础属性', desc: '鸭子的基础属性：strength（力量）、endurance（耐力）、intelligence（智力）' },
    'genetics.inheritable': { name: '可遗传', desc: '是否可以将属性遗传给后代（true/false）' },
    environmentResist: { name: '环境抗性', desc: '鸭子对不同环境的抗性，正值表示抗性强，负值表示易受影响' },
    'environmentResist.cold': { name: '寒冷抗性', desc: '对寒冷环境的抗性（-1.0到1.0之间）' },
    'environmentResist.heat': { name: '炎热抗性', desc: '对炎热环境的抗性' },
    'environmentResist.drought': { name: '干旱抗性', desc: '对干旱环境的抗性' },
    'environmentResist.wind': { name: '风力抗性', desc: '对风力的抗性' },
    coldResist: { name: '耐寒', desc: '是否具有耐寒特性（true/false），耐寒鸭在寒冷环境中表现更好' }
  },
  // 关卡配置字段说明
  level: {
    id: { name: '关卡ID', desc: '关卡的唯一标识符，从1开始递增' },
    name: { name: '关卡名称', desc: '关卡的显示名称（可选）' },
    environment: { name: '环境配置', desc: '关卡的环境设置，包括浮萍生长、气候、阳光等' },
    'environment.duckweedGrowth': { name: '浮萍生长', desc: '浮萍的生长配置' },
    'environment.duckweedGrowth.basePerSec': { name: '基础生长速率', desc: '浮萍每秒的基础生长数量' },
    'environment.climate': { name: '气候类型', desc: '气候类型：normal（正常）、cold（寒冷）、drought（干旱）、Flooded（洪水）、Heatwave（热浪）、Smog（雾霾）、Autumn（秋季）、Breeding（繁殖季）、polluted（污染）' },
    'environment.sunlightSliderValue': { name: '阳光值', desc: '阳光滑条的值（0-100），影响浮萍生长速度' },
    goal: { name: '目标配置', desc: '关卡的目标设置' },
    'goal.value': { name: '目标金额', desc: '完成关卡需要达到的金额（元）' },
    'goal.timeLimitSec': { name: '时间限制', desc: '完成关卡的时间限制（秒）' },
    economy: { name: '经济配置', desc: '关卡的经济系统设置' },
    'economy.marketVolatility': { name: '市场波动', desc: '市场价格的波动程度（0.0-1.0之间），值越大波动越大' },
    shopTactics: { name: '商店战术', desc: '本关推荐的战术配置（可选）' },
    events: { name: '事件配置', desc: '关卡的事件系统配置（可选）' },
    'events.enabled': { name: '启用事件', desc: '是否启用事件系统（true/false）' },
    'events.pool': { name: '事件池', desc: '可能触发的事件列表' },
    'events.intensity': { name: '事件强度', desc: '事件的强度（0.0-1.0之间）' }
  }
};

// 获取字段说明
app.get('/api/field-descriptions', (req, res) => {
  res.json(FIELD_DESCRIPTIONS);
});

// 读取鸭子配置
app.get('/api/ducks', (req, res) => {
  try {
    const data = fs.readFileSync(DUCKS_CONFIG_PATH, 'utf8');
    const config = JSON.parse(data);
    res.json(config);
  } catch (error) {
    console.error('读取鸭子配置失败:', error);
    res.status(500).json({ error: '读取配置文件失败' });
  }
});

// 保存鸭子配置
app.post('/api/ducks', (req, res) => {
  try {
    const config = req.body;
    // 确保目录存在
    const dir = path.dirname(DUCKS_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    // 格式化保存（2空格缩进）
    fs.writeFileSync(DUCKS_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
    res.json({ success: true, message: '鸭子配置保存成功' });
  } catch (error) {
    console.error('保存鸭子配置失败:', error);
    res.status(500).json({ error: '保存配置文件失败: ' + error.message });
  }
});

// 读取关卡配置
app.get('/api/levels', (req, res) => {
  try {
    const data = fs.readFileSync(LEVELS_CONFIG_PATH, 'utf8');
    const levels = JSON.parse(data);
    res.json(levels);
  } catch (error) {
    console.error('读取关卡配置失败:', error);
    res.status(500).json({ error: '读取配置文件失败' });
  }
});

// 保存关卡配置
app.post('/api/levels', (req, res) => {
  try {
    const levels = req.body;
    // 格式化保存（4空格缩进）
    fs.writeFileSync(LEVELS_CONFIG_PATH, JSON.stringify(levels, null, 4), 'utf8');
    res.json({ success: true, message: '关卡配置保存成功' });
  } catch (error) {
    console.error('保存关卡配置失败:', error);
    res.status(500).json({ error: '保存配置文件失败: ' + error.message });
  }
});

app.listen(PORT, () => {
  console.log(`管理后台服务器运行在 http://localhost:${PORT}`);
  console.log(`请在浏览器中打开 http://localhost:${PORT}/index.html`);
});

