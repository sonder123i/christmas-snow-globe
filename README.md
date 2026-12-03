# 璀璨圣诞树 · Merry Christmas

一个基于 **React + TypeScript + Three.js (React Three Fiber) + Tailwind CSS** 构建的交互式 3D 星空粒子圣诞树网页。

- 在线访问：**https://sonder123i.github.io/christmas-snow-globe/**
- 轻量模式（低配设备适用）：在网址后加上 `?lite=1`

## 主要特性

- **全屏 3D 星芒粒子圣诞树**：默认 6000 颗（1000–10000 可调）自定义 GLSL 柔光星芒粒子，支持 `圣诞树模式` ↔ `星光漂浮模式` 平滑形变与长按“星光绽放爆炸”。
- **极光流光带与流星雨**：绕树螺旋升腾的极光流光丝带，以及夜空流星雨与比心手势/“流星许愿”彩蛋。
- **4 套光影主题与自由布置**：内置「黑金绯红」「极光冰蓝」「暮色粉金」「冷杉翡翠」一键切换，并支持自由调节星光粒子、礼盒、彩球的数量与配色。
- **3D 悬浮金框照片墙**：默认搭载 8 张冬日铭文卡片，支持上传本地 JPG / PNG / WEBP 照片（保存于浏览器 IndexedDB），悬停停转并可点击或捏合拉近放大。
- **音乐频谱律动**：默认装载 *All I Want for Christmas Is You*（Gabrielle Aplin & Hannah Grace），支持切换歌单或上传本地音频，灯光随音乐频谱实时跳动。
- **可选手势控制 & 摇一摇飘雪**：支持移动端摇晃手机触发暴雪，以及按需开启本地化 MediaPipe Hands 摄像头手势控制（张手绽放 / 捏合抓照片 / 比心流星雨，默认不弹窗索权）。
- **零后端分享链接 & 高清海报**：将收件人、祝福正文、署名与布置参数压缩编码为 `?s=...` 分享链接，并支持一键导出带分享二维码的 `1080×1620` 高清纪念海报。

## 本地开发

```bash
npm install
npm run dev
```

常用脚本：

- `npm test` — 运行 Vitest 单元测试
- `npm run typecheck` — TypeScript 类型检查
- `npm run build` — 打包构建静态产物至 `dist/`
