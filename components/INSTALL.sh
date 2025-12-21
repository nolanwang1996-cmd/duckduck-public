#!/bin/bash

###############################################################################
# Canvas UI组件库 - 自动安装脚本
# 用于快速将组件库部署到"鸭鸭浮萍大作战"项目
###############################################################################

echo "======================================"
echo "Canvas UI组件库 - 自动安装"
echo "版本: 1.0.0"
echo "======================================"
echo ""

# 检查是否在正确的目录
if [ ! -f "game.js" ] && [ ! -f "js/env.js" ]; then
  echo "❌ 错误: 请在项目根目录运行此脚本"
  echo "当前目录应包含 game.js 或 js/env.js"
  exit 1
fi

echo "✓ 检测到项目根目录"
echo ""

# 创建必要的目录
echo "📁 创建目录..."
mkdir -p js/ui/components
mkdir -p docs
echo "✓ 目录创建完成"
echo ""

# 复制组件文件
echo "📦 复制组件文件..."

# 假设脚本与组件库在同一目录
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# 复制所有组件
cp "$SCRIPT_DIR/components/"*.js js/ui/components/
echo "  ✓ 已复制组件文件"

# 复制主入口文件
cp "$SCRIPT_DIR/UIComponents.js" js/ui/
echo "  ✓ 已复制 UIComponents.js"

# 复制文档
cp "$SCRIPT_DIR/README.md" docs/UI_COMPONENTS.md
cp "$SCRIPT_DIR/DEPLOY_GUIDE.md" docs/
echo "  ✓ 已复制文档"

# 复制示例（可选）
if [ -d "$SCRIPT_DIR/examples" ]; then
  mkdir -p examples
  cp "$SCRIPT_DIR/examples/"*.js examples/
  echo "  ✓ 已复制示例文件"
fi

echo ""
echo "======================================"
echo "✅ 安装完成！"
echo "======================================"
echo ""
echo "已安装的组件:"
echo "  - Button (按钮)"
echo "  - Input (输入框)"
echo "  - Checkbox (复选框)"
echo "  - Switch (开关)"
echo "  - Progress (进度条)"
echo "  - Slider (滑块)"
echo "  - Toast (消息提示)"
echo "  - Modal (模态框)"
echo "  - Card (卡片)"
echo "  - List (列表)"
echo "  - Tabs (标签页)"
echo "  - Badge (徽章)"
echo ""
echo "下一步:"
echo "  1. 查看文档: docs/UI_COMPONENTS.md"
echo "  2. 查看部署指南: docs/DEPLOY_GUIDE.md"
echo "  3. 在代码中引入: const UI = require('./ui/UIComponents.js');"
echo "  4. 运行示例: examples/complete-example.js"
echo ""
echo "享受使用！🦆"
