# 课间十分钟

三班对五班，书包当球门，三分钟后打上课铃。赢了下一局对面会强一点，输了会弱一点。

键盘 `WASD` 跑，`Shift` 冲刺，`J` 传球或换人，`K` 按住蓄力、松开射门，`L` 过人或抢球；手机用屏幕上的摇杆和按钮，也能接手柄。

人物、动作、画面和声音全是代码，除了一份字体没有素材文件。

- [`src/sim.js`](src/sim.js) 比赛规则和电脑球员，不碰画面，在 Node 里也能跑
- [`src/body.js`](src/body.js) 用距离场捏出人；[`src/rig.js`](src/rig.js) 骨骼和所有动作；[`src/kid.js`](src/kid.js) 校服、五官和描边
- [`src/yard.js`](src/yard.js) 操场和教学楼；[`src/crowd.js`](src/crowd.js) 围观的同学；[`src/life.js`](src/life.js) 麻雀和彩旗
- [`src/shade.js`](src/shade.js) 光、影子和飘过的云；[`src/fx.js`](src/fx.js) 粉笔圈、火尾、纸片和进球的大字
- [`src/sound.js`](src/sound.js) 声音全部现场合成；[`src/ui.js`](src/ui.js) 界面和操作
- [`tools/human.mjs`](tools/human.mjs) 一个反应慢半拍、方向不太准的假玩家，用来调难度：

```sh
node tools/human.mjs 60 .2,.36,.6
```

`vendor/rk.woff` 只含界面用到的字，改了文字缺字时会换成系统字体。
