# 打完一起看夕阳

66 秒一圈的像素画故事。第一次点是开声音，之后点一下停住时间；拖动旋转，滚轮或双指缩放，`M` 开关声音。

整个故事只由一个时间 `s` 决定，任意一秒都能直接跳到：在控制台里试 `APP.set({ s: 39 })`。

- [`js/story.js`](js/story.js) 剧本：谁在第几秒做什么
- [`js/rig.js`](js/rig.js) 用距离场捏出角色，再配骨骼和 IK；[`js/giants.js`](js/giants.js) 是两位主角
- [`js/city.js`](js/city.js) 会塌、也会自己飞回去的楼；[`js/under.js`](js/under.js) 地底下的房间
- [`js/engine.js`](js/engine.js) 像素画渲染
- [`js/sound.js`](js/sound.js) 让声音跟着故事走，停住时间它也停
- [`tools/sound.mjs`](tools/sound.mjs) 不用任何采样，按剧本里的时间合成整段声音。改了剧本要重新生成：

```sh
node tools/sound.mjs out
ffmpeg -y -i out/tape.wav -c:a libmp3lame -b:a 160k sound/evening.mp3
```

[`tools/shot.mjs`](tools/shot.mjs) 用本机的 Chrome 截图、测帧率、测操作、逐帧录像，用法写在文件开头。需要 Node 22 以上；Chrome 装在别处就设 `CHROME=<路径>`。
