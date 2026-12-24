export const VOICE = 'zh-CN-YunxiNeural';
export const RATE = '+13%';
export const TAIL = 0.34;
export const MAX_STRETCH = 1.3;
export const BPM = 150;
export const OVERLAP = 0.4;
const scene = (id,internal,...lines) => ({id,internal,lines:lines.map(([cue,text])=>({cue,text}))});
export const SCENES = [
  scene('hook', 3.62,
    [0.04,'软件和圣经，怎么激活了同一个神经元？']),
  scene('reveal', 8.02,
    [0.21,'看大模型填的词。'],
    [1.95,'软件名开头，是 John。'],
    [4.13,'约翰福音的英文名，结尾也是 John。']),
  scene('mechanism', 8.42,
    [0.22,'题目不同，它却在帮同一个词。'],
    [3.23,'研究人员用雅可比透镜，估算它给哪些词加分。']),
  scene('switch', 8.42,
    [0.23,'怎么验证？同一道题，做两遍。'],
    [3.14,'第二遍，只关掉这个神经元。'],
    [5.64,'概率要是降了，就说明它帮了忙。']),
  scene('exception', 10.82,
    [0.24,'那它能同时帮两个无关的概念吗？'],
    [3.39,'千问里就有一个。'],
    [5.32,'模型在读广东的文章，关掉它，连佛州相关词的概率也降了。']),
  scene('count', 12.02,
    [0.2,'研究人员抽查了四个模型。'],
    [2.68,'每个神经元，正负信号算两个方向。'],
    [6.04,'在明显影响选词的方向里，能同时帮两边的，估计最多约占百分之一。']),
  scene('close', 8.02,
    [0.24,'没测出两种用途，不代表只有一种。'],
    [3.48,'要看懂神经元，还得看它帮模型选了哪个词。']),
];
