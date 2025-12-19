#!/bin/bash
# 启动管理后台服务器

echo "正在检查依赖..."
if [ ! -d "node_modules" ]; then
    echo "正在安装依赖..."
    npm install express cors
fi

echo "启动服务器..."
cd ..
node admin-server.js

