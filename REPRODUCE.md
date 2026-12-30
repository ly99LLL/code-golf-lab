# 怎样核对这些实验

[试玩](https://ly99lll.github.io/code-golf-lab/) · [项目介绍](README.md) · [来源与许可](CREDITS.md)

## 直接复测

在项目根目录执行。第一条命令使用仓库中的公开资源，离线即可完成。实测使用 Node.js 24.14.1，建议 Node.js 20 以上且支持 WebAssembly SIMD。

```sh
node tests/verify.cjs
```

脚本先检查关键行为和已知结果，再与[本机记录](evidence/public-checks.json)逐项核对。任何一个断言不成立都会以非零状态退出。重新运行不会改变记录。仅当主动更新基线并检查过变化时才传 `--save`。

| 检查项 | 怎样核对 |
| --- | --- |
| 手写 | 校验参数摘要、空白输入、非数值坐标和纸上移动。重绘 3,498 份测试笔迹，用三种模式比较原位置与居中。抽样对照 SIMD 和基础版。 |
| 字符搜索 | 快搜 12 轮，分别用 64 位、32 位和不截位的乘方。再跑 152 轮深入搜索。检查每串长度和字母表，在未交给搜索器的测试笔迹上用 JavaScript 重新分类。 |
| 语音 | 分别使用两个 WASM 文件，交替输入 stop、up、短片段和等价的补零输入。拼接两个词，检查人声定位、选段顺序和输出。 |
| 图像 | 覆盖横、竖、方形等 5 种画布，9 种尺度共 51,300 个窗口位置。验证边界、邻格、采样范围以及遮挡不会改写原数组。 |
| 转笔 | 核对 10 段文件摘要，解码全部 6,702 帧，检查笔长、指端距离、越界处理和最近指端切换。 |

这些是可运行的回归检查与性质检查，覆盖范围见源码。它们不能证明所有可能输入都正确。

## 首页实例与单文件的生成

网页和单文件共用 `index.html`、`web/` 下的脚本与样式以及 `assets/` 下的许可资源。在仓库根目录执行下列命令。

```sh
node tools/exhibit.cjs
python tools/offline.py
python tools/offline.py --check
```

第一条从种子 57 重新跑 152 轮，导出选中的参数串、153 个记录点（含起点）、测试样本 1403 的像素和 stop 的 40 段波形峰值。该示例在训练结束后才挑选，用来展示改一个字符可能改变结论。用 B、4、Q 三个字符替换第 13 位时，对这张图的预测依次为 0、6、8。全程第 115 轮的 987 分高于最终使用的 968 分。第 115 轮不在事先限定的最后 17 个候选之内。换一个样本或随机种子时，答案可能完全不同。

后两条用 Python 标准库生成并核对 `offline.html`。发布时请在修改页面或声明后重新生成该文件。打包器只读指定的程序、模型、示例、动作和许可清单，不会读取本项目之外的研究材料。

## 用浏览器检查交互

使用 Python 3.11 或更新版本。从仓库根目录运行以下命令，最后一条会启动服务器。

```sh
python -m pip install playwright
python -m playwright install chromium webkit
python -m http.server 8000 --bind 127.0.0.1
```

在另一个终端进入同一目录。

```sh
python tests/browser.py --width 390
python tests/browser.py --width 320 --browser webkit
python tests/browser.py offline.html --width 375 --browser webkit
python tests/browser.py --width 1366 --motion
python tests/browser.py https://ly99lll.github.io/code-golf-lab/ --width 390
```

`--motion` 会观察一次完整轮播，其他测试模拟系统减少动态效果。装有 Chrome 时也可传 `--browser chrome`。测试会拦下一个先发的示例请求，让它晚于下一次选择返回。Chromium 还会用两个独立的合成媒体流，依次播放真实的 stop 和 up，测试清空旧分数、结束、取消及关闭音轨。测试不用设备麦克风。手机尺寸模拟不能替代所有机型的真机测试。

测试还会检查窄屏首页标题与两个主要按钮是否可见，试听是否能实际播放一秒，画板是否接收新笔迹，93 个字符的分数表是否与首页一致，以及重新搜索得到的 57 位是否完全相同。传入离线文件时会禁用网络并检查是否没有 HTTP 请求。在页面内部切换时，资源应只从本网站读取。个别 Windows WebKit 测试引擎缺少 Web Audio 且无法播放文件内嵌的声音。这种情况下，离线测试会明确报告限制，并核对可保存的 WAV 与原声逐字节相同。在线测试仍要求实际播完一秒。

## 字符搜索怎样计分

1. 从数位笔轨迹生成 28 × 28 灰度图。把图分成 7 行、8 列，按区域平均墨量编码到 0 至 8,192，再加一个固定为 8,192 的常数。共 57 项。实现见 [features.js](web/features.js)。
2. 使用 ASCII 32 至 126 中除双引号和反斜杠外的 93 个字符。对字符编码取 11 至 20 次幂，用低 64 位或 32 位按补码读回并归一化。C 使用无符号乘法来定义回绕。每类把各特征乘权重后相加，分数最低的类别胜出，同分取较小编号。
3. [搜索器](native/train.c)只从 6,246 份训练笔迹中抽批次。快速搜索每轮抽 1,024 份，换一列就增量更新这一列的贡献。深入搜索先尝试优化分类分差，最后成对改变位置。[训练线程](web/search-worker.js)在最后 17 个候选里取验证得分最好的一个，并列时保留较早结果。
4. 训练、验证、测试分别使用 25、5、14 位书写者。种子 57 下检查结果如下。验证集参与深入搜索的选轮，不能当作最终测试。

| 规则 | 轮数 | 初始答对 / 1,248 | 选中轮 | 验证答对 / 1,248 | 测试答对 / 3,498 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 普通乘方 | 12 | 130 | 12 | 130 | 363 |
| 32 位 | 12 | 118 | 12 | 682 | 2,027 |
| 64 位 | 12 | 176 | 12 | 751 | 2,298 |
| 64 位 | 152 | 176 | 137 | 968 | 2,731 |

普通乘方时各类权重随指数严格增加。每项输入非负且常数项大于零，因此总分严格增加，最小值恒在类别 0。363 正好是测试集中 0 的个数。这是一个能直接检验的对照。改变规则、种子或样本都可能改变其他结果。

## 可选的手写数据处理与训练

以下命令适合在新的工作副本中运行。重新生成特征、WASM 或转换轨迹会写入相应的 `assets/` 成品路径。只想核对结果时运行最前面的检查即可。

```sh
python -m pip install unlzw3==0.2.3
python tools/pen_inputs.py --fetch --out data
node tools/tablet.cjs data
```

`--fetch` 读取 [UCI 官方原包](https://archive.ics.uci.edu/static/public/81/pen+based+recognition+of+handwritten+digits.zip)，脚本先校验摘要。已有原包可改用 `python tools/pen_inputs.py data/pendigits.zip --out data`。生成的 `data/traces.bin` 可与 `assets/ink/traces.bin` 比较。`tablet.cjs` 生成训练用的两批图像和 `assets/ink/learn.bin`。

要重训网络，请安装 NumPy、OpenCV 和 PyTorch，并把 [Keras MNIST 原包](https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz) 保存到 `data/mnist.npz`。脚本校验原包并只读取训练部分。历史手写训练使用 PyTorch 2.9.1 CPU、NumPy 2.4.6、OpenCV 5.0.0.93。

```sh
python tools/train_ink.py data/mnist.npz data/e --seed 751413 --epochs 28 --elastic --sketches 6900 --tablet data
python tools/train_ink.py data/mnist.npz data/f --seed 811923 --epochs 32 --elastic --sketches 6900 --tablet data --wide
```

前 54,000 张用于训练，后 6,000 张用于验证。额外加入 6,900 张合成笔迹，每轮训练中使用两份数位笔训练样本。按验证成绩保存模型。轻量版保留第 21 轮，宽网络保留第 18 轮。[轻量版训练记录](evidence/training-e.json)与[宽网络训练记录](evidence/training-f.json)含发布参数摘要。训练记录依次列出轮次、MNIST 验证答对数、验证损失、训练错误数、耗时、数位笔验证答对数、验证损失。

## 可选的语音全量复测

下载 [Speech Commands v0.01 测试包](https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_test_set_v0.01.tar.gz)，放入 `data/`。保留原文件名。

```sh
python tools/speech/legacy.py data/speech_commands_test_set_v0.01.tar.gz
node tests/corpus.cjs sound
```

脚本核对原包摘要，只读取 WAV 内容，生成 `sound/` 中的测试音频序列和标签。Node 使用网页的推理程序比对完整 12 × 12 混淆矩阵，以及仓库里的两段 WAV。标准测试集答对 2,955 / 3,081。这次检查只评价分类器，不包含浏览器实时录音和自动切段。

可选重训使用 [Speech Commands v0.02](https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_v0.02.tar.gz)。需要 NumPy 和 PyTorch，准备数据前先完成上面的 v0.01 转换。较大数据集与缓存需数 GB 磁盘。

```sh
python tools/speech/commands_data.py data/speech_commands_v0.02.tar.gz sound/all.json
python tools/speech/train_commands.py --seed 82643 --epochs 43 --batch 192 --wide-noise --texture --out texture-model
python tools/speech/export_commands.py texture-model sound/test.i16 sound/all.json
```

排除 v0.01 测试中的 186 位说话人，再依 v0.02 划分训练、验证和测试。导出前合并卷积与归一化，结果在 `texture-model/commands.f32`。另一个 v0.02 剩余测试子集答对 4,519 / 4,735，该子集没有单独合成的静音样本，不能直接与 v0.01 比较。见[语音训练记录](evidence/commands-epochs.json)和[划分与混淆矩阵](evidence/commands.json)。重新训练时，硬件、并行顺序和库版本可能导致权重有差别。

## 可选的构建和轨迹转换

- 将环境变量 `WASI_SDK_PATH` 指向 [WASI SDK 35](https://github.com/WebAssembly/wasi-sdk/releases) 的根目录，运行 `python tools/wasm.py` 编译手写和字符搜索所用的六个模块。
- 使用 [Zig 0.13.0](https://ziglang.org/download/) 运行 `python tools/speech/build_commands.py zig`，也可将最后一个参数替换为可执行文件路径。它会生成音频推理的 SIMD 和基础版模块。
- 安装 NumPy 与 ONNX，使用 [Silero v6.2.1 的 16 kHz 模型](https://github.com/snakers4/silero-vad/tree/v6.2.1/src/silero_vad/data)，运行 `python tools/speech/pack_vad.py data/silero_vad_16k_op15.onnx`。
- 从[宇树官方固定版本](https://github.com/unitreerobotics/unitree_dex5s_pen_spin/tree/c94e1e8496f743f469d14475475166b14923747c/data/pen_spin)取得完整 `data/pen_spin` 文件夹并保留索引。安装 NumPy 后运行 `python tools/motion.py data/pen_spin`。每帧以物体姿态的局部 X 轴计算 230 mm 笔的两端。每个指端到有限线段取最短距离。该测量只反映位置关系，不涉及力或碰撞模拟。

重新生成资源后再运行 `node tests/verify.cjs`。所有公开材料的出处及使用条件见[制作、来源与许可](CREDITS.md)。
