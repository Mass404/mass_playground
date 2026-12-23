# 圣诞树上住着人

拖动旋转，滚轮或双指缩放，点一下点亮整棵树。

- [`js/engine.js`](js/engine.js) 像素画渲染：先画进一张小画布，再统一打光、描边、抖动，最后整数倍放大
- [`js/world.js`](js/world.js) 场景本身。想做别的世界，换掉这一个文件就行
- [`js/build.js`](js/build.js) 搭模型用的小工具

[`tools/shot.mjs`](tools/shot.mjs) 用本机的 Chrome 截图、测帧率、录像，用法写在文件开头。
