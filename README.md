# mass_playground

我做的网页小东西都放在这里。每个文件夹是一件，互不依赖，没有打包步骤，下载就能跑。

*All my small web pieces in one place. Each folder stands alone. No build step.*

### [史莱姆养殖](slime-farm) · slime-farm

吃什么，长成什么。喂三口，长成四十种史莱姆里的一种，收满一架子。

[![透明的小史莱姆吃下三样东西，长成一只带着金箔的夜空，跳上架子](preview/slime-farm.webp)](slime-farm)

### [深夜收费站](night-toll) · night-toll

一个人守高速收费站的夜班，雾里不断有东西走过来。守到天亮，日历撕掉一页。

[![雾夜的收费站，僵尸从车灯里走过来，手里的枪开火](preview/night-toll.webp)](night-toll)

### [吞吞史莱姆](slime) · slime

从一滴水吃起，吃掉屋子、街区、地球、宇宙，一直吃到没有东西可吃。

[![透明的绿色史莱姆越吃越大，从地板一路吃到星空](preview/slime.webp)](slime)

### [打完一起看夕阳](kaiju-sunset) · kaiju-sunset

巨大英雄和海怪打了一架，然后坐下来分一根冰棍，城市在身后自己拼回去。

[![巨大英雄和海怪在漂浮的小城里打架，然后分一根冰棍](preview/kaiju-sunset.webp)](kaiju-sunset)

### [沙海滑翔](dune-glider) · dune-glider

一架小红飞机飞过漫画一样的沙漠，把七座灯塔点亮。

[![小红飞机飞过线条画风格的沙漠](preview/dune-glider.webp)](dune-glider)

### [课间十分钟](recess-kick) · recess-kick

三班对五班，书包当球门，踢到上课铃响，教导主任来把球收走。

[![进球的孩子张开手朝镜头跑来，身后砸出进球啦三个大字](preview/recess-kick.webp)](recess-kick)

### [圣诞树上住着人](christmas-tree) · christmas-tree

一棵住着人的巨大圣诞树，小火车绕着它一直跑，地底下还藏着几个房间。

[![雪夜里一棵住着人的巨大圣诞树，小火车绕着它跑](preview/christmas-tree.webp)](christmas-tree)

### [全世界都大便了](poop-world) · poop-world

公告打错一个字，全世界都变成了大便。越补公告，错得越多。

[![办公桌、地铁和世界地标一层层变成大便](preview/poop-world.webp)](poop-world)

### [撸狗](dog-pet) · dog-pet

顺着摸会舒服，逆着摸会炸毛。十四只狗，毛会跟着手倒。

[![一只手在摸趴着的柴犬](preview/dog-pet.webp)](dog-pet)

### [和梵高画画](paint-with-van-gogh) · paint-with-van-gogh

坐进阿尔勒的画室，梵高在旁边画向日葵，你画你的。喊他一声，他会过来添几笔。

[![油画笔触的画室里，梵高侧过身来在你的画布上添了一笔](preview/paint-with-van-gogh.webp)](paint-with-van-gogh)

## 怎么跑

需要支持 WebGL2 的浏览器。在仓库根目录起一个本地服务器：

```sh
python -m http.server 8000
```

然后打开 `http://localhost:8000/文件夹名/`，比如 `http://localhost:8000/kaiju-sunset/`。

## 许可证

我写的代码和内容用 [PolyForm Noncommercial License 1.0.0](LICENSE)：只能用于非商业用途，不能商用（个人玩、学习、研究、非营利机构都可以）。

用到的别人的东西各有各的许可，列在 [THIRD_PARTY.md](THIRD_PARTY.md)；那些部分仍按各自的许可，不受这份非商业限制。

`night-toll/opening`、`slime/opening` 和 `slime-farm/opening` 里的小狗开场（`slime-farm/play.html` 里也带着一份）是我的作者标志，不在上述授权内，保留所有权利。
