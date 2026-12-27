# 吞吞史莱姆

从一滴水吃起，越吃越大：屋子、街区、城市、地球、银河系、宇宙，一直吃到只剩下词，再把词也吃掉。

`WASD` 或方向键走，空格跳，`Esc` 暂停；手机上按住屏幕拖，点一下跳。一局八分钟左右。电脑上跑得最好，手机上还比较吃力。

史莱姆的身体是一团真的软体，画面是在着色器里逐像素追出来的：折射、肚子里的东西、地上的光斑都是现算的。没有贴图，除了一张手画的海陆轮廓。

- [`src/sim.js`](src/sim.js) 软体
- [`src/shaders.js`](src/shaders.js) 身体怎么透光
- [`src/grow.js`](src/grow.js) 吃和长大；[`src/room.js`](src/room.js) 屋子
- [`src/out.js`](src/out.js) 屋子外面一层套一层；[`src/world.js`](src/world.js) 读模型、分批画
- [`src/boot.js`](src/boot.js) 开机时把着色器一样一样编好，免得手机卡死
- `data/lv01.bin`–`lv12.bin` 是十二层世界的模型，从 Godot 版导出来的

[`opening/`](opening) 里的小狗开场不在 MIT 授权内，拿去改请先换掉。
