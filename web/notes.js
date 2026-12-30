'use strict';
labs.notes=async({view})=>{
  view.innerHTML=`<article class="read report lessonRead">
  <div class="readingHead"><span>01</span><h2>把一笔写成的 0，变成 57 个数</h2></div>
  <p>先把笔迹移到正中，画进 28 × 28 个像素。再分成 7 行、8 列，每格只记平均有多亮。空白记作 0，涂满记作 1。56 格之外，再加一个固定为 1 的数，给每个候选数字一个起始分。</p>
  <div class="inkStory">
    <figure><canvas id="pixels" width="224" height="224" aria-label="28 乘 28 的手写零"></canvas><figcaption>原图 · 28 × 28</figcaption></figure>
    <b aria-hidden="true">→</b>
    <figure><canvas id="blocks" width="224" height="224" aria-label="7 行 8 列墨迹图，橙框在第二行第四列"></canvas><figcaption>分块 · 7 × 8</figcaption></figure>
    <div><small>橙框里的平均墨量</small><output id="inkFrac"></output><p>第 2 行第 4 列是第 12 格。因为第 1 位留给起始分，它对应第 <b>13</b> 个字符。</p></div>
  </div>
  <p class="caption">这份笔迹来自 UCI 数位笔测试集，编号 #1403。为了看清字符的作用，特意挑了一个改一位就会改判的例子。整组结果在下方。</p>

  <div class="readingHead"><span>02</span><h2>一个字符怎样给十个数字打分？</h2></div>
  <p>把 0 到 9 看成十位候选人。对同一格墨迹，有的候选要加分，有的要减分。<b>决定方向和幅度的那个数叫权重。</b>这套小模型约定总分越低越好，减分有利于当选。</p>
  <p>例如字母 B 的编码是 66。程序把 66 分别乘方，指数从 11 排到 20。十个结果各自只保留最低 64 位，再按有符号整数读出，除以 2 的 63 次方，就得到了十个可正可负的权重。</p>
  <section class="wrapDemo" aria-label="改变字符编码观察十个权重">
    <div class="between"><b>第 13 个字符</b><output id="letterNow"></output></div>
    <div id="articleLetters" role="group" aria-label="选择第 13 位的字符"></div>
    <input type="range" id="codePoint" min="0" max="92" value="33" aria-label="试试 93 种字符">
    <div class="miniChart" id="wrapChart"></div>
    <p class="caption">横排数字是候选类别。绿色向上为正，橙色向下为负。拖动滑块还可以试其他字符。</p>
    <p id="caseFactor"></p>
  </section>
  <details class="essayDetail"><summary>为什么整数溢出后有时会变成负数？</summary>
    <p>先把数字缩小到 8 位。它一共能表示 256 种比特组合。有符号读法把 0 到 127 读作原值，把 128 到 255 减去 256。</p>
    <p>例如 13 的平方是 169，把低 8 位按有符号数读出，得到 <code>169 − 256 = −87</code>。13 的三次方是 2,197，除以 256 余 149，读作 −107。遇到更大的幂，数值的正负还会继续变化。</p>
    <p>实验把宽度换成 64 位，并明确使用回绕规则。C 代码用无符号乘法保留低位，网页用 BigInt 复核。若没有这一步，所有底数都大于 1，普通乘方会随指数增大。输入又都是非负的，且有一个固定正数，最低总分必定属于 0。</p>
  </details>

  <div class="readingHead"><span>03</span><h2>只换一位，为什么答案跟着变了？</h2></div>
  <p>每格的贡献等于墨量乘以权重。现在把其他 56 项固定，看看橙框这一格的墨量 <b id="fraction"></b> 如何影响总分。</p>
  <section class="scoreWalk">
    <div class="between"><b>试着切换第 13 位</b><div id="scoreLetters" role="group" aria-label="切换分数表中的字符"></div></div>
    <table><thead><tr><th>候选</th><th>其余 56 项</th><th>这一项 <span id="scoreChar"></span></th><th>总分</th></tr></thead><tbody id="scoreTable"></tbody></table>
    <div class="between"><strong id="decision" role="status"></strong><button type="button" class="textlink" id="allScores" aria-expanded="false" aria-controls="scoreTable">看全部 10 类</button></div>
    <p class="caption">同一行的前两个数相加就是总分。表内保留三位小数，四舍五入可能带来末位差异。判断使用未舍入的总分。</p>
  </section>
  <p>这就是这串“乱码”的读法。字符的位置指定看哪一格，字符的编码决定这一格对十个候选各有多大影响。<b>57 个字符相当于选了 57 组权重。</b>这个长度只计算参数，画板、分格、算分和训练程序都另计。</p>

  <div class="readingHead"><span>04</span><h2>AI 怎样找到这样一串字符？</h2></div>
  <p>先给程序一个能自动判分的问题。它可以试不同的短公式，用同一批数字比较得分。在这套计分规则下，普通乘方只会选 0。固定宽度回绕能产生正负交错的权重，就值得进一步试。这是可以复现的发现路径，原作者和 AI 当时具体怎样想到它，单靠最后的代码无法确定。</p>
  <p>再找字符。每个位置有 93 个选择，总共 93 的 57 次方种组合。快速搜索从一串随机字符开始，固定其余 56 位，轮流试当前位的候选，选择在这一批训练笔迹上答对更多的字符。所有位置走一遍算一轮。</p>
  <section class="wrapDemo replayStudy">
    <div class="between"><b id="historyStep"></b><output id="historyHits"></output></div>
    <p class="caption">种子 57 的深入搜索记录 · 验证集答对数</p>
    <canvas id="searchHistory" width="800" height="325" role="img" aria-label="深入搜索的 152 轮实际验证分数，可拖动下方滑块浏览"></canvas>
    <input type="range" min="0" max="152" value="137" id="searchFrame" aria-label="回看搜索轮次">
    <div class="actions milestones"><button class="plain" data-round="0">起点</button><button class="plain" data-round="115">第 115 轮</button><button class="plain" data-round="137">入选</button><button class="plain" data-round="152">结束</button></div>
    <p id="historyHint" class="caption" role="status"></p>
  </section>
  <p>深入搜索最初尝试拉开正确类与其他类的分差，后面还尝试把两个字符一起换。选取规则事先限定在最后 17 个候选里挑验证得分最高的，并列时取较早的。因此第 137 轮入选。第 115 轮曾有更高的验证分，但没有参加最后的比较。</p>
  <p>选好的字符在 1,248 份验证笔迹上答对 968 份。换成另外 14 人的 3,498 份测试笔迹，答对 2,731 份。另留一批题目，才能看到它遇到新写法时的表现。</p>
  <a class="lessonAction" href="#search"><span><b>亲手搜索 57 个字符</b><small>点“复现首页字符”可在本机重新训练。</small></span><span>→</span></a>

  <div class="readingHead"><span>05</span><h2>为什么有的短程序运行得快？</h2></div>
  <p>缩短变量名通常不会减少乘法次数。这里有两处能真正少算。</p>
  <ul><li><b>同一张表反复用。</b>93 个字符各有 10 个权重。搜索器开头算好 930 个数，训练时反复查表，省下每次重新计算乘方的开销。</li>
   <li><b>只重新算变动的部分。</b>刚才改第 13 位时，表中“其余 56 项”没有变。搜索器利用这一点，只更新一个位置的贡献，省去反复计算整串的工作。</li></ul>
  <p>速度还取决于数据搬运、设备和算法。浏览器用 WebAssembly 计算，另开后台线程搜索，让画板和按钮保持响应。代码占多少字节、运行花多长时间、能答对多少题，需要分别测量。</p>
  <details class="essayDetail"><summary>看快速搜索与手写网络的对照数据</summary>
    <table><caption>同一份验证集 · 种子 57 · 快速搜索 12 轮</caption>
      <thead><tr><th>规则</th><th>开始答对</th><th>最后答对</th></tr></thead>
      <tbody><tr><th>普通乘方</th><td>130</td><td>130</td></tr><tr><th>32 位回绕</th><td>118</td><td>682</td></tr><tr><th>64 位回绕</th><td>176</td><td>751</td></tr></tbody>
    </table>
    <table><caption>UCI 数位笔 · 独立测试笔迹共 3,498 份</caption>
      <thead><tr><th>模型</th><th>答对数</th><th>条件</th></tr></thead>
      <tbody><tr><th>57 个字符</th><td>2,298</td><td>快速搜索</td></tr><tr><th>57 个字符</th><td>2,731</td><td>深入搜索</td></tr><tr><th>轻量网络</th><td>3,457</td><td>居中</td></tr><tr><th>宽网络</th><td>3,458</td><td>居中</td></tr><tr><th>联合判断</th><td>3,460</td><td>居中</td></tr></tbody>
    </table>
    <p>两种网络还使用了 MNIST 和合成笔迹，训练材料与字符模型不同。这里可以比较面对同一批题时的表现，不能把全部差距都算在参数多少上。</p>
    <p>轻量网络在未居中时答对 2,114 份，居中后答对 3,457 份。三种网络判断方式在居中后都认对了测试集中的 363 个 0。它们仍可能认错你手写的 0。</p>
  </details>

  <div class="readingHead"><span>06</span><h2>再换一种输入，试试能省下什么</h2></div>
  <div class="lessonLinks">
    <a href="#digits"><b>手写数字 →</b><span>把同一条笔迹居中重画，比较两个网络。输入怎样整理，会影响小圆圈能否保留下来。</span></a>
    <a href="#speech"><b>英语指令 →</b><span>声音切成 100 个时间片和 48 个频带。试着从 stop 切到 up，比较两张时频图。</span></a>
    <a href="#vision"><b>图像取块 →</b><span>一个窗口有 16 格，只挪一列就能复用 12 格。观察哪些细节消失，哪些仍保留。</span></a>
    <a href="#pen"><b>机械手转笔 →</b><span>慢放看手指的交接。了解怎样用重复的手势表示动作，也看看回放和控制有什么区别。</span></a>
  </div>
  <p class="caption">本页是 ly99LLL 与 AI 制作的独立实验。可以离线阅读<a href="#credits">原作者、数据与许可</a>，联网后可查看<a href="https://github.com/ly99LLL/code-golf-lab/blob/main/REPRODUCE.md" target="_blank" rel="noopener noreferrer">训练和复测说明</a>。</p>
</article>
`;
  study.explainWeights();study.historyPlot();
};
labs.credits=async({view,signal})=>{
  const cite=(title,url)=>'<a href="'+url+'"'+linkOut+'>'+title+' ↗</a>';
  const by='<button type="button" class="inlinePermit" data-notice="by">CC BY 4.0</button>';
  view.innerHTML=`<article class="read report">
    <section class="creditIntro"><h2>乱码实验室 · ly99LLL</h2>
      <p>这是一个面向手机与电脑的交互研究项目。原理讲解和四项试玩用同一套程序，网页版和离线版提供相同的核心功能。选题来自${cite('刘小排的文章','https://mp.weixin.qq.com/s/mvT2cudtfUN2uou_Esk8HA')}。本站把其中几个问题变成可操作的实验，也记录了模型会犯的错。</p>
      <p>本项目制作了交互设计、图示、独立实验程序、两种手写网络、英语指令识别器、浏览器推理、数据转换和本机复测。作者使用 AI 辅助编写和检查这些内容。原作提出的问题、已有程序和第三方资料分别归下列作者。</p>
    </section>
    <div class="readingHead"><span>01</span><h2>手写数字与 57 个字符</h2></div>
    <p>感谢${cite('Miles Cranmer','https://x.com/MilesCranmer/status/2137236204248764563')}的 154 字节挑战和${cite('SolsticeEm73365','https://x.com/SolsticeEm73365/status/2137490076527468793')}的公开探索。本站用自己的特征、搜索代码和可视化，从随机种子开始找字符。首页的 57 个字符来自本站种子 57 的实验。原作者的短程序和答案串没有打包。</p>
    <p>手写网络使用 ${cite('MNIST','https://keras.io/api/datasets/mnist/')}、合成笔迹和 Alpaydin、Alimoglu 的 ${cite('UCI 数位笔数据','https://doi.org/10.24432/C5MG6K')} 训练。站内实写样本和搜索特征由 UCI 轨迹转码、居中及汇总而来，保留 ${by}。没有分发 MNIST 原图。</p>
    <div class="readingHead"><span>02</span><h2>语种识别 · 仅链接原作</h2></div>
    <p>参见${cite('公开介绍','https://x.com/heydengai/status/2137525329367589094')}及 ${cite('krisgale34 / micro-langid',pages.language.href)}。点击首页卡片将直接前往原仓库。本站没有部署其程序、语料或权重。</p>
    <div class="readingHead"><span>03</span><h2>语音指令</h2></div>
    <p>题目参考${cite('LotusDecoder 的演示','https://x.com/LotusDecoder/status/2137430681869492327')}。本项目另行训练英语指令识别器，并制作录音、选段和回听功能。训练数据与两个例音来自 Pete Warden 的 ${cite('Speech Commands','https://arxiv.org/abs/1804.03209')}（${by}），分别使用 v0.02 与 v0.01 测试集。例音已转换为 16 kHz 单声道并补齐一秒。</p>
    <p>人声检测使用 Silero Team 的 ${cite('Silero VAD v6.2.1','https://github.com/snakers4/silero-vad/tree/v6.2.1')}，保留 <button type="button" class="inlinePermit" data-notice="vad">MIT 声明</button>。本项目重排了 16 kHz 参数，增加边界处理和选段界面。人声检测器只负责定位。</p>
    <div class="readingHead"><span>04</span><h2>图像取块</h2></div>
    <p>感谢翁家翌的${cite('图像识别实验',original+'/imagenet/6.3/model')}。本站独立实现了移动窗口、取样及遮挡示意，仅链接原模型。示例照片来自 ${cite('scikit-image.data','https://scikit-image.org/docs/stable/api/skimage.data.html')}，经裁剪和缩放。猫由 Stefan van der Walt 拍摄，咖啡由 Rachel Michetti 拍摄，相机照片由 Lav Varshney 拍摄，均按 ${cite('CC0','https://creativecommons.org/publicdomain/zero/1.0/')} 提供。</p>
    <div class="readingHead"><span>05</span><h2>机械手转笔</h2></div>
    <p>三维回放数据由 ${cite('Unitree Robotics','https://github.com/unitreerobotics/unitree_dex5s_pen_spin/tree/c94e1e8496f743f469d14475475166b14923747c/data/pen_spin')} 提供，保留 <button type="button" class="inlinePermit" data-notice="motion">BSD 3-Clause 声明</button>。本项目提取 10 段参考动作的 6,702 帧，转换坐标、渲染骨架并计算指尖距离。${cite('365 字节控制器',original+'/unitree')}由翁家翌的项目发布，本站未运行该程序。</p>
    <div class="readingHead"><span>06</span><h2>十九路围棋 · 仅链接原作</h2></div>
    <p>${cite('十九路棋手与评测',pages.go.href)}出自翁家翌的 ${cite('Beating Neural Nets with Code','https://trinkle23897.github.io/beating-neural-nets/#zh')}。本站仅提供指向作者的入口，未打包棋手程序、参数或棋谱。</p>
    <hr>
    <h2>开源与使用范围</h2>
    <p>本项目自制部分采用 <button type="button" class="inlinePermit" data-notice="mit">MIT 许可</button>，允许在保留版权及许可声明的前提下修改和商用。数据、示例音频、照片、动作和第三方组件各自保留原条款。其他未确认再分发许可的成果仅链接原作，站内不会在后台加载它们。</p>
    <p>画板笔迹、录音、上传的音频和图片仅在浏览器里处理。网页版从本站读取程序和示例。离线版已把这些文件打包，点击在线链接或查看原作时才需要联网。</p>
    <div id="localNotices"></div><div class="actions"><a href="${repoURL}/blob/main/CREDITS.md"${linkOut}>在线来源清单 ↗</a><a href="${repoURL}"${linkOut}>项目源码 ↗</a></div>
  </article>`;

  renderNotices($('localNotices'),signal);
  for(const button of view.querySelectorAll('[data-notice]'))button.onclick=()=>{
    const target=$('notice-'+button.dataset.notice);
    target.open=true;target.scrollIntoView({block:'start'});target.querySelector('summary').focus({preventScroll:true});
  };
};
