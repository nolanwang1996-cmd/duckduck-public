# 🦆 DuckDuck - 微信小游戏

一个模拟经营类微信小游戏，玩家需要管理池塘、饲养鸭子、完成关卡目标。

## 📁 项目结构

```
duckduck/
├── js/                 # 游戏逻辑代码
├── images/             # 游戏资源图片
├── cloudfunctions/    # 云函数
├── data/              # 游戏数据配置
├── tools/             # 工具脚本
└── docs/              # 文档
```

## 🚀 快速开始

### 环境要求
- 微信开发者工具
- Node.js (用于工具脚本和云函数)

### 配置说明

#### 1. 云存储路径配置
编辑 `js/config.js`，修改 `CLOUD_ROOT` 的值：
```javascript
const CLOUD_ROOT = 'https://your-cloud-storage-url.tcb.qcloud.la/';
```

#### 2. 云函数管理员密码（推荐使用环境变量）
**方式一：使用环境变量（推荐）**
- 在微信云开发控制台 → 云函数 → 环境变量
- 添加环境变量：`ADMIN_PWD` = `你的密码`
- 代码已支持从 `process.env.ADMIN_PWD` 读取

**方式二：直接修改代码**
- 编辑 `cloudfunctions/webAdmin/index.js`
- 修改第 6 行的默认值（不推荐，密码会暴露在代码中）

#### 3. 微信小程序 AppID
- 在 `project.config.json` 中配置
- 私有配置在 `project.private.config.json`（已加入 .gitignore）

## 🔐 安全注意事项

- ⚠️ **`config.local.js` 已加入 `.gitignore`，不会被提交到 Git**
- ⚠️ **生产环境请务必修改默认密码**
- ⚠️ **云函数建议使用环境变量而非硬编码密码**

## 📝 开发

### 工具脚本
- `tools/levelgen.py`: 生成关卡配置
- `tools/validate_levels.py`: 验证关卡配置
- `tools/addDuck.js`: 添加新鸭子类型

### 代码规范
- 使用 ES6+ 语法
- 代码注释使用中文
- 关键逻辑添加注释说明

## 📄 License

[添加你的许可证信息]

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

**注意**：首次使用前，请务必配置 `config.local.js` 文件。
