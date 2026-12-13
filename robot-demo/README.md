# 大学路：人群需求与悬索机器人演示

在线：https://liuxingtong.github.io/daxuelu/robot-demo/

本目录是完整运行包。保留所有文件的相对位置，不能只复制 index.html。

## 使用

优先使用在线地址，无需安装任何软件。下载 ZIP 后完整解压，使用现代桌面浏览器打开 index.html；若浏览器限制本地文件中的 iframe/脚本，请在本目录运行：

    python -m http.server 8793 --bind 127.0.0.1

然后打开 http://127.0.0.1:8793/ 。Windows 可双击“启动本地预览.cmd”（需要已安装 Python）。

## 包含内容

- index.html、style.css：入口和样式。
- three.min.js：内置三维库，来自原平台，无需外部 CDN。
- model-data.js：四个机器人原显示网格；R2 先实现动态服务。
- site-data.js：大学路原底图。
- routing.js、simulation.js、models.js、app.js：索网、人群、节点和界面逻辑。
- demand-source.html：完整原 v44 人体需求引擎与消息接口。入口等待其就绪后再请求计算。
- package-manifest.json：文件大小及 SHA-256，便于检查运行包是否完整。

## 交互

五类场景切换；异质人群行走与停留；30 个关键人体节点；热/温暖性接触/双需求/两种局部适配图层；五因素比较；机器人只沿拟议悬索移动；三维近看、机器人视角和服务贴合观察。

该页面为设计模拟。相机、意愿和人群行为为模拟输入；节点映射原 v44 分区，不是新增测量；匹配包络及调度权重尚待校准。原仓库首页保留不变。
