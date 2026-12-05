const shot = (id, role, at, dur, hero, metaphor, primary, secondary, ambient, peak, relayTo) => ({
  id, role, at, dur, hero, metaphor, build: 'custom', motion: { primary, secondary, ambient },
  peak: {at: peak, what: primary}, stateDiff: secondary, relayTo, onscreen: ['沙盘实验示意'],
});
export default {
  logline: '风吹过沙盘，为什么堆顶离开了那根固定的指针？',
  audience: '第一次观察流沙的观众', duration: 17,
  style: { name:'noir', signals:['红漆指针','黄铜叶轮与侧光沙纹'], flipped:['以桌面实验提出猜想','以固定机位检验猜想'] },
  world: {background:'深青色实验桌上的长沙盘', camera:'同一轴线，从全景切到扇叶和一粒沙，再回原机位', motif:'悬在最初堆顶上方的红色指针'},
  opening: {version:1, anomaly:{at:0.12,what:'红针从上方下落，即将触到沙尖'},impact:{at:0.8,what:'红针停在沙尖正上方'},question:{at:1.2,what:'起风后沙尖还会对准红针吗'},promise:{at:2.8,what:'画面给出左侧风扇和整座固定沙盘'},payoff:{segment:'close',at:2.7,what:'回到固定机位，沙尖到了针的右手边'}},
  segments: [
    shot('hook','hook',0,3.5,'针尖与丘顶','针尖记录初始横坐标','红针落位','原本游移的参照停住','固定桌面受侧光照亮',0.8,'红针和丘顶'),
    shot('signature','bridge',3.5,2.5,'风扇启动前的沙盘','给观众留一个预测的乐句','音乐响起，砂点聚拢成署名','署名淡去时红针仍对准丘顶','沙盘始终留在同一机位',0.95,'风扇与沙面'),
    shot('fan','bridge',6,2,'风扇叶轮','让风源先于沙粒的响应出现','叶轮启动','第一批沙粒起跳','风扇护圈固定',0.9,'起跳的细沙'),
    shot('mechanism','mechanism',8,3,'一粒越脊沙','用一粒沙的来路和去处交代搬运','沙粒越脊落向背风坡','同一粒沙由左坡抵达右坡','细沙沿同一风向跃移',2.3,'丘脊与红针'),
    shot('close','close',11,6,'红针右边的新丘顶','同一视角比较固定参照和堆顶','延时观察丘顶继续向右移','红针下方的沙面降低','扇叶在左侧继续转动',1.5,''),
  ],
  antiList:['不把示意当作实测','不更换风向','不在观众比较时移动机位'],
};
