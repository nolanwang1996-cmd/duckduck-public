# Git 同步指南

## 从 GitHub 同步代码到本地

### 场景 1：本地没有未提交的更改

直接拉取远程更改：
```bash
git pull
```

### 场景 2：本地有未提交的更改

#### 选项 A：先保存本地更改，再拉取（推荐）

```bash
# 1. 暂存本地更改
git stash

# 2. 拉取远程更改
git pull

# 3. 恢复本地更改
git stash pop
```

#### 选项 B：先提交本地更改，再拉取

```bash
# 1. 提交本地更改
git add .
git commit -m "本地修改的描述"

# 2. 拉取远程更改
git pull

# 如果出现冲突，需要手动解决
```

### 场景 3：查看远程更改（不合并）

```bash
# 查看远程有什么新更改
git fetch

# 查看远程和本地的差异
git diff main origin/main

# 查看远程的提交历史
git log origin/main --oneline
```

### 场景 4：处理冲突

如果 `git pull` 时出现冲突：

```bash
# 1. 查看冲突的文件
git status

# 2. 手动编辑冲突文件（搜索 <<<<<<< 标记）
# 3. 解决冲突后，标记为已解决
git add <冲突的文件>

# 4. 完成合并
git commit
```

## 完整工作流程示例

```bash
# 1. 查看当前状态
git status

# 2. 如果有未提交的更改，先暂存
git stash

# 3. 拉取远程最新代码
git pull

# 4. 恢复本地更改（如果有）
git stash pop

# 5. 现在可以预览了！
```

## 常用命令速查

- `git pull` - 拉取并合并远程更改
- `git fetch` - 只下载远程更改，不合并
- `git status` - 查看当前状态
- `git stash` - 暂存本地更改
- `git stash pop` - 恢复暂存的更改
- `git diff origin/main` - 查看本地和远程的差异



