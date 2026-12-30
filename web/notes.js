'use strict';
labs.notes=async({view})=>{
  view.innerHTML=`<article class="read report">
    <div class="readingHead"><span>01</span><h2>从一个字符长出十个权重</h2></div>
    <p>要用十个数分别给数字 0 到 9 打分，可以每个数都存下来，也可以约定好一条生成规则，只存它的起点。这是“乱码”有用的地方。换一个字符，相当于换掉一整组权重。</p>
    <section class="wrapDemo" aria-label="整数回绕小实验">
      <div class="between"><b>选一个字符</b><output id="letterNow"></output></div>
      <input type="range" id="codePoint" min="0" max="92" value="32" aria-label="字符序号">
      <div class="miniChart" id="wrapChart"></div>
      <p class="caption" id="wrapHint"></p>
    </section>
    <p>想象只有 8 位的计数器。<code>13 × 13 = 169</code>。用有符号 8 位读这串比特时，169 会变成 <code>169 − 256 = −87</code>。再乘一次，2197 除以 256 余 149，读作 −107。跳动来自固定宽度，同一个输入每次都能得到相同的结果。</p>
    <p>上图对字符编码分别取 11 到 20 次幂，保留低 64 位，按有符号数解释并除以 2 的 63 次方。这里明确定义回绕，在 C 里用无符号数相乘。普通乘方始终为正，底数又大于 1，后面的幂就会越来越大。若输入也全非负，又固定取最小分，模型就总选数字 0。回绕打破了这种单调关系。</p>
    <div class="readingHead"><span>02</span><h2>怎样从一堆随机符号里找到能用的组合？</h2></div>
    <p>在<a href="#search">字符搜索实验</a>中，把数字切成 7 行 8 列，取每块墨迹的平均深浅，再加一项常数。56 + 1 就是 57。每个位置从 93 种可打印字符中选一个。所有组合有 93 的 57 次方种，逐个试行不通。</p>
    <p>先填一串随机字符。固定其余 56 位，只换其中一位。给同一批训练笔迹打分，看谁让更多分类答对。保留更好的字符，继续走到下一位。换过一整串算一轮。这样会错过一些必须同时改动几位才能找到的解，深入搜索因此加入成对修改。</p>
    <table><caption>同一份数位笔验证集，种子 57，快速搜索 12 轮</caption>
    <thead><tr><th>生成规则</th><th>初始答对</th><th>最后答对</th></tr></thead>
    <tbody><tr><th>普通乘方</th><td>130</td><td>130</td></tr><tr><th>32 位回绕</th><td>118</td><td>682</td></tr><tr><th>64 位回绕</th><td>176</td><td>751</td></tr></tbody></table>
    <p>每行满分 1,248。这个对照只说明在这套特征与评分规则下，回绕能生成更有用的组合。也可以试试更换种子。实验展示了怎样发现这种办法，不能据此断言原作者的 AI 最初怎样想到它。</p>
    <p>再试 152 轮深入搜索。种子 57 在最后 17 轮中选中了第 137 轮，验证集答对 968 / 1,248。用这一串去认另外 14 人写的数字，答对 2,731 / 3,498。后面这批笔迹从未用于挑选字符，可以和下方网络做同题比较。</p>
    <div class="readingHead"><span>03</span><h2>读起来费劲，电脑就算得快吗？</h2></div>
    <p>把变量名缩成一个字母，程序执行的乘法次数往往没变。这里真正省时间的是重复利用中间结果。改第 7 位，只需要扣掉第 7 位原来的贡献，再加上新贡献。其余 56 位的乘加结果都能沿用。程序还把 93 组权重预先算好，避免每次都从头乘方。</p>
    <p>这种方法节省的是一部分计算。浏览器仍要加载文件、处理图片、比较候选、绘图。用 WebAssembly 执行数值循环，用后台线程搜索，可以让主界面保持响应。不同设备耗时会变，项目没有承诺统一的加速倍数。</p>
    <div class="readingHead"><span>04</span><h2>用同一笔迹，分清输入和模型的影响</h2></div>
    <p>打开<a href="#digits">手写识别</a>，选轻量版，把默认示例的“自动居中”关掉，再打开。你可以看到结果从 0 变到 6，再变回 0。一个很小、偏到一边的 0，缩成 28 × 28 时可能只剩一团墨迹。先移动和缩放原始轨迹再画线，就能保住中间的空洞。</p>
    <table><caption>UCI 测试集 · 另 14 人写的 3,498 份数字</caption>
    <thead><tr><th>识别器</th><th>居中后答对</th><th>其中的 0</th></tr></thead>
    <tbody><tr><th>轻量版</th><td>3,457</td><td>363 / 363</td></tr><tr><th>宽网络</th><td>3,458</td><td>363 / 363</td></tr><tr><th>联合判断</th><td>3,460</td><td>363 / 363</td></tr></tbody></table>
    <p>轻量版直接按原位置画只答对 2,114 份。换成更大的网络，居中后总数仅多对一份，两者也会在不同笔迹上各有得失。用“看分歧样本”看同一个人写的同一个数，再点“复测”核对整组。以上数字只适用于这份测试集。</p>
    <div class="readingHead"><span>05</span><h2>三个容易看错的结果</h2></div>
    <ul>
      <li><a href="#speech">语音指令</a>。先回听橙框，再比分类。只听见半个词，优先调选段。听见完整的 up 却显示 stop，仍可能是分类器判断错误。页上显示录音编号和时间范围，便于核对。</li>
      <li><a href="#vision">图像取块</a>。相邻窗口各有 16 格，移动一列，12 格位置重叠。两张小图分别给出局部细节和更大范围的取样点。遮挡演示帮助看清哪些像素会改变。</li>
      <li><a href="#pen">机械手回放</a>。最近指端的改变能提示你在哪一帧观察交接。仅凭位置无法知道握力，也无法证明控制器能应对新的来笔方向。</li>
    </ul>
    <p>可查阅<a href="${repoURL}/blob/main/REPRODUCE.md"${linkOut}>复测步骤和数据记录</a>，或核对<a href="#credits">作者、来源与许可</a>。</p>
  </article>`;
  const allowed=Array.from({length:95},(_,i)=>i+32).filter(c=>c!==34&&c!==92);
  function chart(){
    const n=allowed[+$('codePoint').value];
    put('letterNow',(n===32?'空格':String.fromCharCode(n))+' · 编码 '+n);
    const bars=node('div');bars.className='weightDemo';
    const values=Array.from({length:10},(_,i)=>Number(BigInt.asIntN(64,BigInt(n)**BigInt(i+11)))/2**63);
    for(const [digit,w]of values.entries()){
      const col=node('div'),bar=node('b'),t=node('i'),v=node('span',w.toFixed(2));
      bar.style.height=Math.abs(w)*50+'%';
      if(w<0){bar.style.top='50%';bar.style.background='var(--hot)';}
      else bar.style.bottom='50%';
      t.append(bar);col.append(t,node('strong',digit),v);
      col.setAttribute('aria-label','数字 '+digit+' 的权重 '+w.toFixed(5));bars.append(col);
    }
    $('wrapChart').replaceChildren(bars);
    put('wrapHint','下方 0 至 9 是要识别的数字。绿色向上为正，橙色向下为负。当前有 '+values.filter(v=>v<0).length+' 项为负。拖动滑块换个字符。');
  }
  $('codePoint').oninput=chart;chart();
};

labs.credits=async({view})=>{
  const cite=(title,url)=>'<a href="'+url+'"'+linkOut+'>'+title+' ↗</a>';
  const by=cite('CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
  view.innerHTML=`<article class="read report">
    <section class="creditIntro"><h2>乱码实验室 · ly99LLL</h2>
      <p>这是一个面向手机与电脑的交互研究项目。选题来自${cite('刘小排的文章','https://mp.weixin.qq.com/s/mvT2cudtfUN2uou_Esk8HA')}。本站把其中几个问题变成可操作的实验，也记录了模型会犯的错。</p>
      <p>本项目制作了交互设计、图示、独立实验程序、两种手写网络、英语指令识别器、浏览器推理、数据转换和本机复测。作者使用 AI 辅助编写和检查这些内容。原作提出的问题、已有程序和第三方资料分别归下列作者。</p>
    </section>
    <div class="readingHead"><span>01</span><h2>手写数字与 57 个字符</h2></div>
    <p>感谢${cite('Miles Cranmer','https://x.com/MilesCranmer/status/2137236204248764563')}的 154 字节挑战和${cite('SolsticeEm73365','https://x.com/SolsticeEm73365/status/2137490076527468793')}的公开探索。本站用自己的特征、搜索代码和可视化，从随机种子开始找字符。原作者的短程序和答案串没有打包。</p>
    <p>手写网络使用 ${cite('MNIST','https://keras.io/api/datasets/mnist/')}、合成笔迹和 Alpaydin、Alimoglu 的 ${cite('UCI 数位笔数据','https://doi.org/10.24432/C5MG6K')} 训练。站内实写样本和搜索特征由 UCI 轨迹转码、居中及汇总而来，保留 ${by}。没有分发 MNIST 原图。</p>
    <div class="readingHead"><span>02</span><h2>语种识别 · 仅链接原作</h2></div>
    <p>参见${cite('公开介绍','https://x.com/heydengai/status/2137525329367589094')}及 ${cite('krisgale34 / micro-langid',pages.language.href)}。点击首页卡片将直接前往原仓库。本站没有部署其程序、语料或权重。</p>
    <div class="readingHead"><span>03</span><h2>语音指令</h2></div>
    <p>题目参考${cite('LotusDecoder 的演示','https://x.com/LotusDecoder/status/2137430681869492327')}。本项目另行训练英语指令识别器，并制作录音、选段和回听功能。训练数据与两个例音来自 Pete Warden 的 ${cite('Speech Commands','https://arxiv.org/abs/1804.03209')}（${by}），分别使用 v0.02 与 v0.01 测试集。例音已转换为 16 kHz 单声道并补齐一秒。</p>
    <p>人声检测使用 Silero Team 的 ${cite('Silero VAD v6.2.1','https://github.com/snakers4/silero-vad/tree/v6.2.1')}，保留 ${cite('MIT 声明','licenses/Silero-MIT.txt')}。本项目重排了 16 kHz 参数，增加边界处理和选段界面。人声检测器只负责定位。</p>
    <div class="readingHead"><span>04</span><h2>图像取块</h2></div>
    <p>感谢翁家翌的${cite('图像识别实验',original+'/imagenet/6.3/model')}。本站独立实现了移动窗口、取样及遮挡示意，仅链接原模型。示例照片来自 ${cite('scikit-image.data','https://scikit-image.org/docs/stable/api/skimage.data.html')}，经裁剪和缩放。猫由 Stefan van der Walt 拍摄，咖啡由 Rachel Michetti 拍摄，相机照片由 Lav Varshney 拍摄，均按 ${cite('CC0','https://creativecommons.org/publicdomain/zero/1.0/')} 提供。</p>
    <div class="readingHead"><span>05</span><h2>机械手转笔</h2></div>
    <p>三维回放数据由 ${cite('Unitree Robotics','https://github.com/unitreerobotics/unitree_dex5s_pen_spin/tree/c94e1e8496f743f469d14475475166b14923747c/data/pen_spin')} 提供，保留 ${cite('BSD 3-Clause 声明','licenses/Unitree-BSD-3-Clause.txt')}。本项目提取 10 段参考动作的 6,702 帧，转换坐标、渲染骨架并计算指尖距离。${cite('365 字节控制器',original+'/unitree')}由翁家翌的项目发布，本站未运行该程序。</p>
    <div class="readingHead"><span>06</span><h2>十九路围棋 · 仅链接原作</h2></div>
    <p>${cite('十九路棋手与评测',pages.go.href)}出自翁家翌的 ${cite('Beating Neural Nets with Code','https://trinkle23897.github.io/beating-neural-nets/#zh')}。本站仅提供指向作者的入口，未打包棋手程序、参数或棋谱。</p>
    <hr>
    <h2>开源与使用范围</h2>
    <p>本项目自制部分采用 ${cite('MIT 许可',repoURL+'/blob/main/LICENSE')}，允许在保留版权及许可声明的前提下修改和商用。数据、示例音频、照片、动作和第三方组件各自保留原条款。其他未确认再分发许可的成果仅链接原作，站内不会在后台加载它们。</p>
    <p>画板笔迹、录音、上传的音频和图片仅在浏览器里处理。访问网站会向 GitHub Pages 请求静态文件，点击外链后会访问对应网站。</p>
    <div class="actions"><a href="${repoURL}/blob/main/CREDITS.md"${linkOut}>完整来源清单 ↗</a><a href="${repoURL}"${linkOut}>项目源码 ↗</a></div>
  </article>`;
};
