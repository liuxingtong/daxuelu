# 大学路街道智能体

大学路微气候与街道智能体交互推演。在线页面使用 `index.html`（自包含，不依赖 `app.js`、外部 CDN 或本机服务）。

**在线页面：** https://liuxingtong.github.io/daxuelu/

**冬日互动版：** 本地打开 [winter.html](winter.html)。五种场景共用 V25 工况，实时联动人体热需求与贴附需求、六种四面体形态和底部互动平面。双人形态可分别调整衣着。使用和重建方法见[最新版说明](output/winter-interaction/README.md)。

> GitHub Pages 使用 **Deploy from a branch**（`main` / `/root`），不消耗 Actions 分钟；仓库必须是 **public**（private 仓库的 Pages 需要付费计划）。

![交互页面预览](docs/preview.png)

## 内容

| 路径 | 说明 |
|---|---|
| `index.html` | 部署到 GitHub Pages 的完整网页版（含参数、装置状态、事件记录） |
| `output/street-agent-lab/` | 完整源码、测试、设计说明 |
| `街道智能体_四维筛选_合并版_v2026.10.08/` | 前期案例筛选参考页 |
| `embed.html` | 可选的紧凑嵌入版（适合 iframe/小窗口） |
| `.nojekyll` | 关闭 Jekyll，直接发布静态文件 |


## 部署（GitHub Pages）

1. 仓库 **Settings → General → Change repository visibility → Public**（private 仓库的 Pages 需要付费计划）。
2. **Settings → Pages → Build and deployment → Source: Deploy from a branch**。
3. Branch 选 `main`，目录选 `/ (root)`，Save。
4. 等待 1–2 分钟，访问 https://liuxingtong.github.io/daxuelu/ 。

不依赖 GitHub Actions，因此不会消耗 Actions 分钟，也不会受 Actions 账单限制。

## 本地运行与重建

```bash
cd output/street-agent-lab
python3 build.py          # 完整版 index.html
python3 build_embed.py    # 紧凑版 index-embed.html（可选）
node --test tests/*.test.mjs
```

根目录的 `index.html` 由 `output/street-agent-lab/index.html`（完整版）复制而来；`embed.html` 来自紧凑版 `index-embed.html`。完整版运行说明、参数和公式见 [`output/street-agent-lab/README.md`](output/street-agent-lab/README.md)。

## 飞书个人文档

飞书个人文档不会执行上传的 `.html` 附件；妙笔BOX / 妙搭 HTML 应用也会落到企业租户。个人文档里若需分享，请使用 GitHub Pages 链接，或把网页截图放进文档。

## 未提交的大文件

- `2601008_大学路_图层整理版.3dm`（约 264 MB，保留在本机）
- `output/imagegen/`（生成图片与 prompt，保留在本机）

页面本身不依赖这些文件。


## 悬索机器人与人体需求节点演示

新增 [交互演示](https://liuxingtong.github.io/daxuelu/robot-demo/)：五种场景、异质行人、30 个人体节点、v44 需求计算及五因素沿索调度。完整运行文件位于 `robot-demo/`；保留全部相对路径，原首页不变。详见 [运行说明](robot-demo/README.md)。
