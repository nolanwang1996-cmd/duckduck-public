const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const collectionName = 'level_config'
  
  const newConfigs = [
    {
      level_id: 1,
      target_money: 12000,
      duck_cost: 500,
      roast_price: 800,
      egg_price: 40,
      harvest_income: 2,
      growth_base: 0,
      reproduction_rate: 0.002,
      lotus_chance: 0,
      penalty: 100
    },
    {
      level_id: 2,
      target_money: 50000,
      duck_cost: 500,
      swan_cost: 6000,
      swan_price: 9000,
      roast_price: 800,
      harvest_income: 0,
      lotus_chance: 0.15,
      penalty: 500
    },
    {
      level_id: 3,
      target_money: 500000, 
      duck_cost: 600,
      roast_price: 900,
      egg_price: 50,
      harvest_income: 5,
      growth_base: 0.05,
      growth_density: 0.002,
      sun_power: 4.0,
      penalty: 500,
      desc: "激流勇进：手速就是金钱！",
      trash_speed: 4.0,
      lotus_chance: 0.10
    },
    // 🟢 Level 4 终极配置：暗夜惊魂
    {
      level_id: 4,
      target_money: 1000000, 
      duck_cost: 800,
      roast_price: 3000, 
      egg_price: 100,    
      harvest_income: 8,
      growth_base: 0.06,
      growth_density: 0.002,
      sun_power: 8.0,
      penalty: 800,
      desc: "暗夜危机：安抚惊恐鸭子！",
      day_duration: 2700,
      night_duration: 900,
      lotus_chance: 0.03,
      // 🔴 新增参数同步
      firefly_cost: 60000,
      panic_hunger_rate: 8.0,
      panic_move_speed: 7.0
    }
  ]

  try {
    await db.collection(collectionName).where({
      level_id: db.command.gte(0)
    }).remove()

    for (let cfg of newConfigs) {
        await db.collection(collectionName).add({ data: cfg })
    }
    
    return { success: true, msg: "配置更新成功" }
  } catch (e) {
    return { success: false, err: e }
  }
}
