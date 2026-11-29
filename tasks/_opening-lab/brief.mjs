// Mechanical gate fixture. Scores remain pending; no assertion of audience impact.
const part = (id, role, at, dur, peak) => ({ id, role, at, dur, hero: '同一参照下的两颗圆与连接线',
  metaphor: '用可追踪的位移缺口测试开头证据采集',
  motion: { primary: '下圆在首秒向右偏移', secondary: '两圆间连接线跟随拉长', ambient: '共享坐标上的摄影机平滑微动' },
  peak: { at: peak, what: '连接线揭出需要追踪的缺口' }, stateDiff: '圆的位置与连接线长度改变',
  relayTo: 'connector', onscreen: [], build: 'custom' });
export default { logline: '测试首秒证据与后续兑现的绑定', audience: '引擎回归测试', duration: 5.2,
  style: { name: 'noir', signals: ['深底与两种主体信号色'], flipped: ['不开慢标题'] },
  world: { background: '深蓝坐标底', camera: '连续微幅推进', motif: '连接两圆的线' },
  antiList: ['不评为成片', '不声称留存提升', '不自动填写通过评分'],
  opening: { version: 1, anomaly: { at: .25, what: '下圆开始偏离参照线' },
    impact: { at: .6, what: '偏移达到可读范围并拉出连接线' },
    question: { at: 1.1, what: '为什么相同参照下位置偏离' },
    promise: { at: 2, what: '沿同一根连接线查看后续变化' },
    payoff: { segment: 'mechanism', at: .5, what: '连接线在后续段保持可追踪' } },
  segments: [part('hook', 'hook', 0, 3.4, .6), part('mechanism', 'mechanism', 3.4, 1.2, .5), part('close', 'close', 4.6, .6, .3)],
};
