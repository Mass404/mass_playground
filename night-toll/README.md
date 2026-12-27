# 深夜收费站

一个人守高速收费站的夜班。按住屏幕就开枪，指哪打哪，守到天亮，日历撕掉一页。七个夜晚，五把枪。

电脑上用鼠标：左键开枪，`R` 换弹，`1`–`5` 换枪，`Esc` 暂停。

背景是事先算好的照片级画面，每组灯分开存，灯坏了、闪了、天亮了都在着色器里现合；僵尸、枪和雾是实时画的。声音全部用代码合成。

- [`src/draw.js`](src/draw.js) 画面怎么合起来，画质分几档
- [`src/body.js`](src/body.js) 僵尸怎么走、怎么挨枪、怎么倒
- [`src/gun.js`](src/gun.js) 五把枪和两只手
- [`src/night.js`](src/night.js) 每一夜来谁、来多少、灯什么时候坏
- [`src/snd.js`](src/snd.js) 声音；[`src/fx.js`](src/fx.js) 血、火花和弹壳
- `data/` 里的 `p0`、`p1`、`s0`、`s1` 是打包成图片的模型、动作和声音，[`src/shell.js`](src/shell.js) 负责拆开

走路动作来自 The 100STYLE Dataset（Ian Mason，CC BY 4.0，有截取和改动），其他素材见 [THIRD_PARTY.md](../THIRD_PARTY.md)。

[`opening/`](opening) 里的小狗开场不在 MIT 授权内，拿去改请先换掉。
