# 乱码实验室 · 原理与试玩

**[打开网页版，直接试玩 →](https://ly99lll.github.io/code-golf-lab/)**　·　[读懂原理](https://ly99lll.github.io/code-golf-lab/#notes)　·　[直接试写](https://ly99lll.github.io/code-golf-lab/#digits)　·　[语音识别](https://ly99lll.github.io/code-golf-lab/#speech)　·　[制作与致谢](CREDITS.md)　·　[复测指南](REPRODUCE.md)

同一张手写的 0，把第 13 个字符从 B 换成 4 或 Q，模型就会猜成 6 或 8。为什么？在首页点这三个字符，跟着一格墨迹看权重如何变成分数。还可以用自己的笔迹或一秒英语口令试试模型。

[![网页预览，点击进入乱码实验室](assets/preview.png)](https://ly99lll.github.io/code-golf-lab/)

手机和电脑使用同一网址。把 [https://ly99lll.github.io/code-golf-lab/](https://ly99lll.github.io/code-golf-lab/) 发给朋友即可。每页底部可以复制当前页链接，也能下载约 8 MB 的单文件离线版。六个主题可左右滑动或用方向键切换，开启减少动态效果时轮播默认暂停。

## 从首页开始

1. **[读懂原理](https://ly99lll.github.io/code-golf-lab/#notes)**。用第 13 位字符对应的橙框追踪墨量、权重和分数，拖动滑块回看真实的 152 轮搜索记录。
2. **[直接试玩](https://ly99lll.github.io/code-golf-lab/#digits)**。打开手写画板，直接写一个数字。也可以先选轻量版，关掉默认示例的“自动居中”，看 0 怎样变成 6，再打开看它变回来。
3. **[语音识别](https://ly99lll.github.io/code-golf-lab/#speech)**。首页能直接试听 stop，不需要申请麦克风。进入语音实验可换成 up，看时频图与判断一起变化，或者自己开始、结束和回听录音。
4. **[复现首页字符](https://ly99lll.github.io/code-golf-lab/#search)**。点击同名按钮，在本机按同一种子从头搜索 57 个字符。程序结束后会逐位核对。也可以单独比较普通乘方、32 位和 64 位回绕。

## 六个主题与公开范围

| 主题 | 现在能做什么 | 来源与边界 |
| --- | --- | --- |
| [手写数字](https://ly99lll.github.io/code-golf-lab/#digits) | 画数字、撤笔，比较两个模型和联合判断，复测 3,498 份真实笔迹。另有 57 字符搜索。 | 本项目训练网络、编写搜索和推理。灵感来自 Miles Cranmer 等人的短程序挑战，使用 MNIST 与 UCI 数位笔数据。 |
| [语种识别 ↗](https://github.com/krisgale34/micro-langid) | 直接查看原作者的项目。 | krisgale34 / micro-langid。仅原作链接。 |
| [语音指令](https://ly99lll.github.io/code-golf-lab/#speech) | 手动开始和结束，检测人声、移动一秒选段、回听和保存 WAV。用 stop 与 up 验证切换。 | 本项目训练英语指令识别器。例音和训练数据来自 Speech Commands，定位人声用 Silero VAD。原短程序见 LotusDecoder。 |
| [图像取块](https://ly99lll.github.io/code-golf-lab/#vision) | 选择照片，滑动窗口，比较 9 个尺度和局部遮挡。 | 本项目独立实现原理演示，参考翁家翌的图像实验。网页不提供 ImageNet 千类分类。 |
| [机械手转笔](https://ly99lll.github.io/code-golf-lab/#pen) | 在 10 段三维动作中慢放、切视角、逐帧查看指端离笔多远。 | 本项目渲染与测量，轨迹来自 Unitree Robotics。翁家翌项目的 365 字节控制器只提供原作链接，本站不做该控制器的物理仿真。 |
| [十九路围棋 ↗](https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae/go) | 查看棋手、训练方法与评测。 | 翁家翌的 Beating Neural Nets with Code。仅原作链接。 |

**公开版有四项站内试玩、两个原作入口。** 未确认再分发许可的成果保留链接，网页不会在后台下载这些原作。这里也没有打包完整离线研究材料。

## 结果怎么核对

在同一组未参与训练或选参的 3,498 份 UCI 数位笔测试笔迹上，本项目得到以下结果。

| 方法 | 答对数 | 实验条件 |
| --- | ---: | --- |
| 57 字符快速搜索 | 2,298 | 64 位回绕，种子 57，12 轮 |
| 57 字符深入搜索 | 2,731 | 同种子，152 轮，在验证集选第 137 轮 |
| 轻量手写网络 | 3,457 | 笔迹居中后重绘，参数 50,396 字节 |
| 宽网络 | 3,458 | 相同输入，参数 150,056 字节 |
| 联合判断 | 3,460 | 两组原始分类得分逐项取平均 |

“57 个字符”只统计搜索得到的字符参数。特征提取、解释字符的规则、训练器和数据另计。精度取决于数据和任务，程序字符数也不能直接换算成运行时间。项目展示了一条可行的搜索路径，无法据此断言 AI 或原作者最初的思考过程。

另用 Speech Commands v0.01 测试集复测指令模型，3,081 条中答对 2,955 条。这个分数基于标准音频文件，现场麦克风的噪声、设备增益和切段都会影响结果。[完整记录和局限](REPRODUCE.md)

## 本地运行

**[单文件离线版](https://ly99lll.github.io/code-golf-lab/offline.html)** 可直接保存并用浏览器打开。官方源码仓库里对应的文件是 `offline.html`。所有站内讲解、四项实验及字符搜索均可断网使用。语种和围棋的原作入口仍需联网。部分浏览器限制离线播放，遇到提示时可以保存 WAV 原声，语音识别仍能运行。文件预览器可能禁用脚本，遇到这种情况可以打开上方在线链接。

网页版是静态网站，浏览器端没有 npm 依赖。仓库已经包含运行所需的 WebAssembly、模型和可再分发的示例。在项目根目录启动本机服务即可。

```sh
python -m http.server 8000 --bind 127.0.0.1
```

打开 [本机网页](http://127.0.0.1:8000/)。浏览器需支持 JavaScript 和 WebAssembly。麦克风需要 HTTPS 或本机地址并授权，也可直接选示例。需要在本地修改或调试网页版时，请通过上面的 HTTP 服务打开 `index.html`。

```sh
node tests/verify.cjs
python tools/offline.py --check
```

第一条命令使用本地资源核对搜索、手写、语音、取块和所有动作帧。第二条确认离线文件与当前网页源码一致。可选训练、完整语音集和浏览器测试见[复测指南](REPRODUCE.md)。

## 制作、隐私与许可

由 **ly99LLL** 策划和制作，AI 辅助编程、训练、优化、本机验证与说明撰写。实验起点是刘小排的[《在AI眼里，人类的代码写得实在是太烂》](https://mp.weixin.qq.com/s/mvT2cudtfUN2uou_Esk8HA)。感谢提出问题的作者、分享研究的开发者和提供数据的团队。每项参考、实际随附的文件、做过的转换和许可分别列在[来源清单](CREDITS.md)。

本站的画笔、录音、文件和照片在浏览器里处理。网页不把这些输入上传给服务器，不接第三方分析服务。GitHub Pages 提供静态文件，外链由相应网站提供。

本项目自制部分采用 [MIT](LICENSE)，允许修改和商用，须保留版权和许可声明。第三方数据、示例与组件适用各自许可，请一并保留[第三方声明](CREDITS.md#随仓库分发的资料)。
