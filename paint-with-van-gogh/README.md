# 和梵高画画

坐进阿尔勒的那间画室，他在旁边画他的向日葵，你画你的。喊他一声，他会过来看看，添上几笔。

先在调色板上蘸颜料，再往画布上抹；颜色会在画布上混，蓝碰上黄就发绿。滑杆换笔的粗细，`R` 洗笔，空格请他过来。画会自动存在浏览器里，下次接着画，画完能把两幅都存成图片。在电脑上用鼠标玩，Chrome 里试过。

房间、椅子和他自己都是一笔一笔的油彩，笔触的走向和颜色学自他的原画。

- [`src/paint.js`](src/paint.js) 颜料：一支笔是 48 根毛，各带各的颜色和颜料量，会蘸、会蹭、会用干；另有一张厚度图管凸起和反光
- [`src/man.js`](src/man.js) 他的身子：14 块骨头，手臂从笔尖反算回来，所以笔总是真的落在画布上
- [`src/app.js`](src/app.js) 画室、镜头、他什么时候画什么、你的手和笔、存画
- `data/` 场景的笔触和他那幅画的每一笔，gzip 压过的二进制数组。在 Blender 里建好模型后算出来的，生成脚本没有放进来
- `assets/music.mp3` 萨蒂《裸体歌舞》第一号，用真钢琴的单音录音按谱拼成。录音来自 [Salamander Grand Piano](https://github.com/sfzinstruments/SalamanderGrandPiano)，Alexander Holm，[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)，用的时候要署他的名

他说的话译自他的书信。`assets/kai.woff2` 只含界面用到的字，改了文字缺字时会换成系统字体。

想直接看他画到一半的样子，在网址后面加 `?skip=4300`。
