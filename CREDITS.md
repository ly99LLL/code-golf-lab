# 制作、来源与许可

[回到实验室](https://ly99lll.github.io/code-golf-lab/) · [对应的网页说明](https://ly99lll.github.io/code-golf-lab/#credits) · [复测步骤](REPRODUCE.md)

## 本项目做了什么

**ly99LLL** 发起并制作了这份交互研究，负责选题、实验方向、功能取舍、交互反馈、组织本机训练与验证、发布及维护。使用 AI 辅助编写和修改程序、运行实验、排查错误、整理结果与撰写说明。以下内容是在这个项目中制作的。

- 网页布局、六主题插图与自动轮播、触控与键盘操作、分享链接和实验解说。
- 57 个字符的独立搜索实验，含 7 × 8 特征、整数回绕对照、搜索与选参程序、训练过程展示和画板测试。
- 两种另行训练的手写网络、笔迹居中重绘、参数导出、推理及联合判断。
- 英语指令网络及推理、浏览器录音和选段、回放、录音代次检查、VAD 的网页实现与数据转换。
- 图像窗口与遮挡可视化、机械手轨迹转换、三维骨架渲染及指端距离测量。
- `tests/` 下的本机检查程序与 `evidence/` 中本项目生成的训练、测试记录。

本项目自制代码、说明、插图及本项目自行训练的模型中有权许可的部分按 [MIT](LICENSE) 开放。第三方作品、原作研究结论与训练数据保留原作者和各自条款。把程序在本机运行或验证，不改变原程序的归属。

## 选题与原作链接

**刘小排**的[《在AI眼里，人类的代码写得实在是太烂》](https://mp.weixin.qq.com/s/mvT2cudtfUN2uou_Esk8HA)是选题的起点。下列链接用于说明思路从何而来，原文和下列短程序、原作模型及棋谱均未收录到本仓库中，也没有在网站运行时远程载入。

| 主题 | 原作者与出处 | 借鉴范围 |
| --- | --- | --- |
| 手写数字 | Miles Cranmer 的 [154 B 挑战](https://x.com/MilesCranmer/status/2137236204248764563)和[说明](https://x.com/MilesCranmer/status/2137489204334506114) | 用字符编码参数、利用定宽整数运算形成多组权重的研究问题。本项目从新种子出发，在 UCI 数位笔数据上做自己的实验。 |
| 更短程序的探索 | SolsticeEm73365 的 [147 B](https://x.com/SolsticeEm73365/status/2137307196853739661)、[130 B](https://x.com/SolsticeEm73365/status/2137352725448818863)、[88 B](https://x.com/SolsticeEm73365/status/2137508032632287611)与[搜索说明](https://x.com/SolsticeEm73365/status/2137490076527468793)，以及 Dennis Mitchell 等的 [Jelly 语言](https://github.com/DennisMitchell/jellylanguage) | 研究背景。没有移植这些答案串或搭载 Jelly。 |
| 语种识别 | [@heydengai 介绍](https://x.com/heydengai/status/2137525329367589094)，[krisgale34 / micro-langid](https://github.com/krisgale34/micro-langid) | 首页只链接原仓库。 |
| 语音指令 | [LotusDecoder 的演示](https://x.com/LotusDecoder/status/2137430681869492327) | 引出短程序识别口令的问题。本站另行训练模型，未封装原来的 562 字节程序。 |
| 图像识别 | 翁家翌的[图像实验](https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae/imagenet/6.3/model) | 独立绘制局部与外围取样的教学示意。原分类程序、模型参数和基准图像均未随附。 |
| 接笔与转笔 | 翁家翌的[365 字节控制器与评测](https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae/unitree) | 解释用循环手势表示动作的思路。本站展示的是下表所列的宇树参考轨迹，不能用它推断该控制器的成功率。 |
| 十九路围棋 | 翁家翌的[棋手与评测](https://github.com/Trinkle23897/beating-neural-nets/tree/bbf62bc062c414a93d293769867ca0a9adfae2ae/go) | 首页只链接原作。没有站内对手或对局记录。 |

感谢翁家翌的 [Beating Neural Nets with Code](https://trinkle23897.github.io/beating-neural-nets/#zh) 及各项目的作者与贡献者。对未确认再分发许可的作品，本次仅保留出处，查看或复用请以原作说明为准。可参阅 [GitHub 关于仓库许可的说明](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)。

## 随仓库分发的资料

| 文件 | 作者、版本与来源 | 处理与许可 |
| --- | --- | --- |
| `assets/ink/traces.bin`、`learn.bin` | E. Alpaydin 与 F. Alimoglu，1996，[Pen-Based Recognition of Handwritten Digits](https://doi.org/10.24432/C5MG6K)，UCI Machine Learning Repository | 测试轨迹采用差分编码。训练和验证轨迹按作者拆分后，居中重绘并汇总为 57 个整数特征及标签。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `assets/audio/stop.wav`、`up.wav` | Pete Warden 与数据集贡献者，[Speech Commands](https://arxiv.org/abs/1804.03209) 的 [v0.01 测试集](https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_test_set_v0.01.tar.gz) | 源文件为 `stop/68dd409e_nohash_0.wav` 和 `up/43fc47a7_nohash_0.wav`。转换为 16 kHz 单声道 16 位 PCM，保留一秒，短音补零。两段示例由网页临时拼接。[CC BY 4.0](licenses/CC-BY-4.0.txt) |
| `assets/audio/silero.f32` | Copyright (c) 2020-present Silero Team，[Silero VAD v6.2.1](https://github.com/snakers4/silero-vad/tree/v6.2.1/src/silero_vad/data) | 从 `silero_vad_16k_op15.onnx` 提取 16 kHz 权重，重排卷积、合并循环层偏置。[MIT 原声明](licenses/Silero-MIT.txt) |
| `assets/motion/` | Copyright (c) 2026, Unitree Dex5s Pen Spin contributors，[官方参考轨迹](https://github.com/unitreerobotics/unitree_dex5s_pen_spin/tree/c94e1e8496f743f469d14475475166b14923747c/data/pen_spin) | 10 段，6,702 帧。每帧提取 21 个跟踪点和两个笔端，坐标量化到 0.01 mm。索引记录转换前后文件摘要。[BSD 3-Clause 原声明](licenses/Unitree-BSD-3-Clause.txt) |
| `assets/photos/chelsea.png` | Stefan van der Walt，[Chelsea](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.chelsea) | 取自 scikit-image.data，居中裁剪、缩放和转存。[CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `assets/photos/coffee.png` | Rachel Michetti，[Coffee](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.coffee) | 同上，按 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。 |
| `assets/photos/camera.png` | Lav Varshney，[Camera](https://scikit-image.org/docs/stable/api/skimage.data.html#skimage.data.camera) | 同上，按 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。 |

本仓库保留从 Speech Commands 测试包取得的 [CC BY 4.0 全文](licenses/CC-BY-4.0.txt)。再分发资料时请随附相应署名、来源、许可及变更说明。引用项目或使用其数据不表示原作者为本网站背书。

## 首页示例与单文件版

`web/lesson-data.js` 中的手写 0 是上表 UCI 数位笔测试集里索引为 1403 的轨迹，经居中、等比例缩放、重绘为 28 × 28 像素得到。试听按钮的波形来自同表 Speech Commands 的 stop 样本，按 40 段提取峰值并缩放。两项均保留 [CC BY 4.0](licenses/CC-BY-4.0.txt)。首页旋转插图、示例讲解、分数表、交互曲线、搜索得到的字符与成绩，以及站点预览由本项目生成。

`offline.html` 是上述站内程序和可分发资源的单文件版，另附本清单和许可文本。两项原作入口只保留链接。本项目自制部分的 MIT 许可不会改变第三方资料的原有许可。

## 模型训练中还使用了哪些数据

- `assets/ink/ink.bin` 与 `inkd.bin` 是本项目从头训练后量化导出的模型。除 UCI 轨迹和自行生成的合成笔迹外，还使用了 [Keras 提供的 MNIST](https://keras.io/api/datasets/mnist/) 训练部分。MNIST 源自 NIST，由 Yann LeCun、Corinna Cortes 等整理。仓库不附其原图或标签。
- `assets/audio/commands.f32` 是本项目训练并导出的指令分类器参数及前端常量。训练使用 Pete Warden 的 [Speech Commands v0.02](https://www.tensorflow.org/datasets/catalog/speech_commands)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)），在训练时做变速、加噪、混响等增强。本仓库不附完整训练集。Silero 用于检测人声，与指令分类器是两个独立组件。
- 可选构建和检查使用 Python、NumPy、PyTorch、OpenCV、unlzw3、ONNX、WASI SDK、Zig、Node.js 与 Playwright 等工具。训练环境、转换工具和浏览器无须随网页分发。
