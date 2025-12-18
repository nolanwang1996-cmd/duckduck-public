/**
 * 🔐 本地配置文件模板
 * 
 * ⚠️ 注意：微信小程序环境不支持动态 require 外部文件
 * 
 * 使用方法（两种方式）：
 * 
 * 方式一：直接修改 js/config.js（适合个人项目）
 * - 在 js/config.js 中直接修改 CLOUD_ROOT 的值
 * - 提交前请使用占位符或使用环境变量
 * 
 * 方式二：使用云开发环境变量（推荐，适合团队协作）
 * - 在微信云开发控制台设置环境变量
 * - 云函数中通过 process.env.ADMIN_PWD 读取
 * 
 * 配置项说明：
 * - CLOUD_ROOT: 云存储根路径（在 js/config.js 中修改）
 * - ADMIN_PWD: 管理员密码（云函数使用环境变量，见 cloudfunctions/webAdmin/index.js）
 * - APPID: 微信小程序 AppID（在 project.config.json 中，已加入 .gitignore 的 project.private.config.json）
 */

// 此文件仅作为参考，实际配置请：
// 1. 修改 js/config.js 中的 CLOUD_ROOT
// 2. 在云开发控制台设置云函数环境变量 ADMIN_PWD
