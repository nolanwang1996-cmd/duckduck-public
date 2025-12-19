# 🧪 自动化测试系统使用指南

## 概述

这个自动化测试系统可以帮助你：
1. **自动检测崩溃**：实时监控游戏状态，发现异常
2. **记录错误日志**：捕获所有错误，便于调试
3. **状态检查点**：定期保存游戏状态，便于回溯
4. **自动恢复**：尝试自动修复常见问题
5. **测试场景**：运行预设的测试场景，复现问题

## 快速开始

### 在微信开发者工具中使用

1. **启用测试模式**：
   在控制台输入：
   ```javascript
   wx.enableTestMode({ enabled: true, crashDetection: true, autoRecover: true })
   ```

2. **查看测试报告**：
   ```javascript
   wx.generateTestReport()
   ```

3. **运行测试场景**：
   ```javascript
   wx.runTestScenarios()
   ```

4. **禁用测试模式**：
   ```javascript
   wx.disableTestMode()
   ```

### 测试配置选项

```javascript
wx.enableTestMode({
    enabled: true,          // 启用测试
    autoPlay: false,        // 自动游戏（暂未实现）
    crashDetection: true,   // 崩溃检测
    stateCheckpoints: true, // 状态检查点
    logErrors: true,        // 错误日志
    maxFrames: 10000,       // 最大测试帧数
    checkInterval: 60,      // 每60帧检查一次
    autoRecover: true       // 自动恢复
})
```

## 功能说明

### 1. 崩溃检测

系统会自动检测以下问题：
- ✅ screen 和 scene 不匹配
- ✅ money 值异常（NaN 或 Infinity）
- ✅ 数组类型错误（ducks/plants 不是数组）
- ✅ levelConfig 缺失
- ✅ 意外的屏幕切换

### 2. 状态检查点

系统会定期创建检查点，记录：
- 当前屏幕和场景
- 关卡索引
- 金钱数量
- 鸭子数量
- 植物数量
- 关卡配置

### 3. 自动恢复

当检测到问题时，系统会尝试：
- 修复 screen/scene 不匹配
- 恢复缺失的 levelConfig
- 修复异常的状态值

### 4. 错误日志

所有错误都会被记录，包括：
- 错误消息
- 堆栈跟踪
- 发生时的游戏状态
- 上下文信息

## 测试场景

系统包含以下预设测试场景：

1. **正常游戏流程**：进入关卡 → 购买鸭子 → 保存 → 恢复
2. **快速切换关卡**：连续切换多个关卡
3. **大量购买鸭子**：快速购买多只鸭子
4. **保存并恢复**：测试存档系统
5. **屏幕切换压力测试**：快速切换屏幕

## 查看测试结果

### 在控制台查看

```javascript
// 查看测试报告
const report = wx.generateTestReport();
console.log(report);

// 查看崩溃历史
console.log(report.crashes);

// 查看错误日志
console.log(report.errors);
```

### 测试报告格式

```javascript
{
    totalFrames: 10000,        // 总帧数
    crashCount: 3,             // 崩溃次数
    errorCount: 15,            // 错误次数
    crashes: [...],            // 崩溃详情
    errors: [...],             // 错误详情
    checkpoints: [...]         // 检查点历史
}
```

## 常见问题排查

### 问题1: 游戏自动返回大厅

**检查方法**：
```javascript
const report = wx.generateTestReport();
// 查看 crashes 数组，找到 "意外的屏幕切换" 问题
```

**可能原因**：
- screen 和 scene 不匹配
- 某个函数意外调用了 `gotoScreen('lobby')`

### 问题2: 进度丢失

**检查方法**：
```javascript
// 查看检查点历史，对比保存前后的状态
const report = wx.generateTestReport();
console.log(report.checkpoints);
```

**可能原因**：
- `enterLevel` 重新计算了继承金币
- `loadSave` 没有正确恢复状态

### 问题3: 崩溃但无错误信息

**检查方法**：
```javascript
// 查看崩溃历史，找到崩溃前的最后一个检查点
const report = wx.generateTestReport();
const lastCrash = report.crashes[report.crashes.length - 1];
console.log('崩溃前状态:', lastCrash.lastCheckpoint);
```

## 最佳实践

1. **开发时启用测试模式**：
   ```javascript
   wx.enableTestMode({ enabled: true, crashDetection: true })
   ```

2. **定期查看报告**：
   每玩一段时间后，运行 `wx.generateTestReport()` 查看是否有问题

3. **复现问题时启用**：
   当遇到崩溃时，立即启用测试模式，系统会自动记录崩溃信息

4. **运行测试场景**：
   在发布前运行所有测试场景，确保没有回归问题

## 注意事项

- 测试模式会增加一些性能开销（主要是日志记录）
- 建议只在开发/调试时启用
- 测试场景中的 `sleep` 函数在微信小程序中可能不准确，但不影响功能

## 扩展测试场景

你可以在 `js/test_scenarios.js` 中添加自己的测试场景：

```javascript
async function scenarioCustom() {
    console.log('[测试场景] 开始自定义场景');
    createCheckpoint('custom_start');
    
    try {
        // 你的测试代码
        // ...
        
        createCheckpoint('custom_end');
        return true;
    } catch (error) {
        logError(error, 'custom');
        return false;
    }
}
```

然后在 `runAllScenarios` 中调用它。

