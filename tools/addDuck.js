/**
 * 🦆 鸭子配置添加工具
 * 支持从 DSL 文本文件解析并写入 ducks.json
 * 
 * 注意：此文件仅用于开发工具，不会被小程序编译
 * 
 * 用法: node tools/addDuck.js <dsl_file.txt>
 * 
 * DSL 格式示例:
 * id: cleaner
 * name: 清洁鸭
 * icon: images/icon_duck_m.png
 * sprite: images/duck.png
 * eatSpeedMultiplier: 1.5
 * incomeMultiplier: 0.8
 * hungerCostMultiplier: 1.2
 * growthMultiplier: 1.3
 * skills: 快速清理,高效吃浮萍
 */

const fs = require('fs');
const path = require('path');

const DUCKS_JSON_PATH = path.join(__dirname, '..', 'data', 'ducks.json');

function parseDSL(dslContent) {
    const lines = dslContent.split('\n');
    const duck = {};
    
    for (let line of lines) {
        line = line.trim();
        if (!line || line.startsWith('#')) continue; // 跳过空行和注释
        
        const colonIndex = line.indexOf(':');
        if (colonIndex === -1) continue;
        
        const key = line.substring(0, colonIndex).trim();
        let value = line.substring(colonIndex + 1).trim();
        
        // 处理数值
        if (key.includes('Multiplier') || key === 'id') {
            if (key === 'id') {
                duck.id = value;
            } else {
                if (!duck.multipliers) duck.multipliers = {};
                duck.multipliers[key] = parseFloat(value);
            }
        }
        // 处理技能列表
        else if (key === 'skills') {
            duck.skills = value.split(',').map(s => s.trim()).filter(s => s);
        }
        // 处理字符串
        else {
            duck[key] = value;
        }
    }
    
    if (!duck.id) {
        throw new Error('DSL 必须包含 id 字段');
    }
    
    return duck;
}

function loadDucksJson() {
    try {
        const content = fs.readFileSync(DUCKS_JSON_PATH, 'utf8');
        return JSON.parse(content);
    } catch(e) {
        // 如果文件不存在，创建默认结构
        return {
            version: "1.0",
            types: {}
        };
    }
}

function saveDucksJson(data) {
    // 确保目录存在
    const dir = path.dirname(DUCKS_JSON_PATH);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    
    // 格式化 JSON
    const jsonContent = JSON.stringify(data, null, 2);
    fs.writeFileSync(DUCKS_JSON_PATH, jsonContent, 'utf8');
    console.log(`✅ 已保存到 ${DUCKS_JSON_PATH}`);
}

function addDuck(duckData) {
    const ducksJson = loadDucksJson();
    
    // 自动去重：如果 id 已存在，则更新覆盖
    if (ducksJson.types[duckData.id]) {
        console.log(`⚠️  鸭子类型 "${duckData.id}" 已存在，将更新覆盖`);
    }
    
    // 合并数据（保留原有字段，更新新字段）
    ducksJson.types[duckData.id] = {
        ...ducksJson.types[duckData.id],
        ...duckData
    };
    
    saveDucksJson(ducksJson);
    console.log(`✅ 已添加/更新鸭子类型: ${duckData.id} (${duckData.name || duckData.id})`);
}

// 主函数
function main() {
    const args = process.argv.slice(2);
    
    if (args.length === 0) {
        console.error('用法: node tools/addDuck.js <dsl_file.txt>');
        console.error('或者: node tools/addDuck.js --stdin (从标准输入读取)');
        process.exit(1);
    }
    
    let dslContent;
    if (args[0] === '--stdin') {
        // 从标准输入读取
        dslContent = fs.readFileSync(0, 'utf8');
    } else {
        // 从文件读取
        const dslPath = path.resolve(args[0]);
        if (!fs.existsSync(dslPath)) {
            console.error(`❌ 文件不存在: ${dslPath}`);
            process.exit(1);
        }
        dslContent = fs.readFileSync(dslPath, 'utf8');
    }
    
    try {
        const duckData = parseDSL(dslContent);
        addDuck(duckData);
    } catch(e) {
        console.error(`❌ 解析失败: ${e.message}`);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = { parseDSL, addDuck, loadDucksJson, saveDucksJson };

