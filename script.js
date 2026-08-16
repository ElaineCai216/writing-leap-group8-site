/* ============================================================
   写作飞跃会 · 第八组 — 交互脚本
   ============================================================ */


// ============================================================
// 音效：点击 / 翻转（Web Audio 合成，无需外部音频文件）
// ============================================================
let sfxCtx = null;
function getSfxCtx() {
  if (!sfxCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) sfxCtx = new Ctx();
  }
  if (sfxCtx && sfxCtx.state === 'suspended') sfxCtx.resume();
  return sfxCtx;
}

// 短促的「嗒」点击音
function playClickSfx() {
  try {
    const ctx = getSfxCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.05);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  } catch (e) { /* 静默忽略音频不可用 */ }
}

// 卡牌翻面的「唰」声
function playFlipSfx() {
  try {
    const ctx = getSfxCtx();
    if (!ctx) return;
    const dur = 0.34;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // 带包络的噪声 → 模拟翻牌声
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.sin(Math.PI * p);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(320, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(1900, ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(ctx.currentTime);
  } catch (e) { /* 静默忽略 */ }
}

// 初始化音效：所有点击 / 翻转
function initSfx() {
  // 点击：按钮、链接、成员卡、差异卡、角色卡
  document.addEventListener('click', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('button, a, .member-card, .diff-card, .role-card, .scroll-hint') : null;
    if (!el) return;
    // 差异卡 / 角色卡点击是翻转 → 播放翻牌音
    if (el.closest('.diff-card') || el.closest('.role-card')) {
      playFlipSfx();
      return;
    }
    playClickSfx();
  }, true);

  // 角色卡：悬停翻面 + 点击/触摸翻面（都播放翻牌音）
  document.querySelectorAll('.role-card').forEach((card) => {
    card.addEventListener('mouseenter', playFlipSfx);
    card.addEventListener('mouseleave', playFlipSfx);
    card.addEventListener('click', () => {
      card.classList.toggle('flipped');
      playFlipSfx();
    });
  });
}


// ============================================================
// 首页背景视频：始终自动循环播放，不暂停
// ============================================================
function initHeroVideo() {
  const v = document.querySelector('.hero-video');
  if (!v) return;
  v.loop = true;
  v.setAttribute('loop', '');
  v.setAttribute('muted', '');
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('autoplay', '');
  v.setAttribute('preload', 'auto');
  v.preload = 'auto';

  let playing = false;
  const forcePlay = () => {
    if (playing) return;
    const p = v.play();
    if (p && p.then) {
      p.then(() => { playing = true; }).catch(() => {});
    } else if (p && p.catch) {
      p.catch(() => {});
    }
  };

  v.addEventListener('loadedmetadata', forcePlay);
  v.addEventListener('loadeddata', forcePlay);
  v.addEventListener('canplay', forcePlay);
  v.addEventListener('play', () => { playing = true; });
  v.addEventListener('pause', () => { playing = false; forcePlay(); });
  v.addEventListener('ended', () => { playing = false; forcePlay(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) forcePlay();
  });
  // 首次用户交互也尝试恢复播放（兼容 Safari / 部分浏览器的自动播放限制）
  const onGesture = () => forcePlay();
  document.addEventListener('pointerdown', onGesture);
  document.addEventListener('touchstart', onGesture);

  forcePlay();
  // 多轮兜底：数据未就绪或策略拦截时反复重试
  setTimeout(forcePlay, 1200);
  setTimeout(forcePlay, 3000);
  setTimeout(forcePlay, 6000);
}

// ============================================================
// 背景音乐（BGM）：欢快循环，可点击按钮播放/暂停
// ============================================================
function initBgm() {
  const audio = document.getElementById('bgmAudio');
  const btn = document.getElementById('musicToggle');
  if (!audio || !btn) return;

  const label = btn.querySelector('.music-label');
  let playing = false;

  const refresh = () => {
    label.textContent = playing ? '暂停音乐' : '播放音乐';
    btn.classList.toggle('playing', playing);
  };

  btn.addEventListener('click', () => {
    if (playing) {
      audio.pause();
      playing = false;
      try { localStorage.setItem('bgmPlaying', '0'); } catch (e) {}
      refresh();
    } else {
      const p = audio.play();
      if (p && p.then) {
        p.then(() => {
          playing = true;
          try { localStorage.setItem('bgmPlaying', '1'); } catch (e) {}
          refresh();
        }).catch(() => {
          playing = false;
          refresh();
        });
      } else {
        playing = true;
        try { localStorage.setItem('bgmPlaying', '1'); } catch (e) {}
        refresh();
      }
    }
  });

  // 如果上次选择了播放，第一次点击页面任意处时自动续播
  let hadPref = false;
  try { hadPref = localStorage.getItem('bgmPlaying') === '1'; } catch (e) {}
  if (hadPref) {
    const resume = () => {
      if (audio.paused) {
        audio.play().then(() => { playing = true; refresh(); }).catch(() => {});
      }
      document.removeEventListener('click', resume);
    };
    document.addEventListener('click', resume, { once: false });
  }

  refresh();
}


// ============================================================
// 分页系统：一页一屏，点击任意位置切换到下一页
// ============================================================
const PAGE_IDS = ['pageIntro', 'pageSplash', 'pageAbout', 'pageWorks', 'pageHighlights', 'pageConnect'];
let pageIndex = 0;
let introStarted = false;

function showPage(i) {
  if (i < 0 || i >= PAGE_IDS.length) return;
  const same = i === pageIndex;
  const cur = document.getElementById(PAGE_IDS[pageIndex]);
  const nxt = document.getElementById(PAGE_IDS[i]);
  if (!same) {
    if (cur) cur.classList.remove('active');
    if (nxt) {
      nxt.classList.add('active');
      nxt.scrollTop = 0;
      // 强制点亮本页的入场动画元素
      nxt.querySelectorAll('.reveal').forEach(el => el.classList.add('active'));
    }
    pageIndex = i;
  }

  // 导航栏：内容页显示半透明背景
  const nav = document.getElementById('topNav');
  if (nav) nav.classList.toggle('scrolled', i >= 2);

  // 页标签（导航）高亮当前页面并变色
  const NAV_PAGE = { 2: '#about', 3: '#works', 4: '#highlights', 5: '#connect' };
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  const activeHref = NAV_PAGE[i];
  if (activeHref) {
    const a = document.querySelector('.nav-links a[href="' + activeHref + '"]');
    if (a) a.classList.add('active');
  }

  // “点击屏幕任意位置继续”提示：首页/我们是谁/角色卡组/核心特点显示
  const cont = document.getElementById('pageContinue');
  if (cont) cont.style.display = (i === 0 || (i >= 2 && i <= 4)) ? 'flex' : 'none';

  // 回到首页按钮：内容页显示
  const homeBtn = document.getElementById('homeBtn');
  if (homeBtn) homeBtn.style.display = i >= 2 ? 'flex' : 'none';

  // 回到首页：重置首页动画，点击任意位置可再次继续进入下一页
  if (i === 0) {
    introStarted = false;
    const eight = document.querySelector('.intro-eight');
    if (eight) eight.classList.remove('rotated');
  }
}

function initPagination() {
  // 点击任意位置切换下一页（交互控件除外）
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (t && t.closest && t.closest('button, a, .member-card, .diff-card, .role-card, .music-toggle, .synergy-modal, .contact-modal, .page-continue')) return;
    if (pageIndex === 0) { startIntro(); return; }
    if (pageIndex === 1) return; // 过渡页自动播放
    if (pageIndex < 5) showPage(pageIndex + 1);
  }, true);

  // 顶部导航：跳转到对应页面
  const NAV_MAP = { '#about': 2, '#works': 3, '#highlights': 4, '#connect': 5 };
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      const target = NAV_MAP[a.getAttribute('href')];
      if (typeof target === 'number') showPage(target);
    });
  });
  const logo = document.querySelector('.nav-logo');
  if (logo) logo.addEventListener('click', () => showPage(0));
  const homeBtn = document.getElementById('homeBtn');
  if (homeBtn) homeBtn.addEventListener('click', () => showPage(0));

  // 触摸滑动切换页面：左滑下一页 / 右滑上一页
  let touchX = null, touchY = null;
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches[0]) {
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (touchX === null || !e.changedTouches || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    touchX = null; touchY = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (dx < 0) {
      // 左滑 → 下一页
      if (pageIndex === 0) startIntro();
      else if (pageIndex >= 2 && pageIndex < 5) showPage(pageIndex + 1);
    } else if (dx > 0 && pageIndex >= 2) {
      // 右滑 → 上一页
      showPage(pageIndex - 1);
    }
  }, { passive: true });

  // 初始状态
  showPage(0);
}

// 首页：点击后 “8” 旋转 90° 变 “∞” → 进入过渡页 → 停留3秒 → 我们是谁
function startIntro() {
  if (introStarted) return;
  introStarted = true;
  const eight = document.querySelector('.intro-eight');
  if (eight) eight.classList.add('rotated');
  playFlipSfx();
  setTimeout(() => {
    showPage(1); // 过渡页
    setTimeout(() => {
      const splash = document.getElementById('pageSplash');
      if (splash) splash.classList.add('leaving');
      setTimeout(() => {
        if (splash) splash.classList.remove('leaving');
        showPage(2); // 我们是谁
      }, 900);
    }, 3000);
  }, 950);
}


// ============================================================
// 角色成员数据 & 查看成员弹窗
// ============================================================
const roleData = {
  '提示词魔法师': { type: 'AI工具操作', desc: '别人敲指令像查字典，他敲指令像写诗，AI总能交出超出预期的"命题作文"。', members: ['思睿', '孙莹磊', '之语', '碳碳87', 'Elaine'] },
  '故事裁缝': { type: '展示与表达', desc: '再干巴巴的结论，经她重新缝合开头、冲突和收尾，都能让听众在最后一页自动鼓掌。', members: ['小e'] },
  '最后一公里质检员': { type: '品控与细节', desc: '所有人都说"差不多了"，他默默圈出三个错别字、两处数据口径和一个对齐偏差，然后说"现在可以了"。', members: ['七七', 'Scarlett', '小曹'] },
  '知识拾荒者': { type: '资料与整理', desc: '散落在聊天记录、邮件和草稿纸上的碎片，到她手里就变成了整齐的"证据链"和"灵感库"。', members: ['佘婕柔', '小树', '心美Maisie', '香菜'] },
  '策略领航员': { type: '思路与策略', desc: '讨论还在迷雾中，她已经画出了三条可能路径，并标出了每条路上的"坑"与"捷径"。', members: ['Kyoha', 'Cathy多宝鱼', '微风', '树莓'] },
  '视觉修辞师': { type: '视觉与排版', desc: '当内容还在打架，她已用字号、留白和色彩，让每一页PPT都学会"自己说话"。', members: ['小秋', '达达达达', '王媛', '小0', '蒋逸雯'] },
};

function avatarInitial(name) {
  return (name.startsWith('小') && name.length > 1) ? name.charAt(1) : name.charAt(0);
}

function initRoleMembers() {
  document.querySelectorAll('.role-members-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const role = btn.dataset.role;
      const d = roleData[role];
      if (!d) return;
      document.getElementById('roleModalType').textContent = d.type;
      document.getElementById('roleModalTitle').textContent = role;
      document.getElementById('roleModalDesc').textContent = d.desc;
      const list = document.getElementById('roleModalMembers');
      list.innerHTML = '';
      d.members.forEach(name => {
        const chip = document.createElement('div');
        chip.className = 'role-member-chip';
        chip.innerHTML = '<span class="chip-avatar">' + avatarInitial(name) + '</span><span>' + name + '</span>';
        list.appendChild(chip);
      });
      document.getElementById('roleModal').classList.add('show');
    });
  });
  const close = document.getElementById('roleClose');
  if (close) close.addEventListener('click', closeRoleModal);
  const modal = document.getElementById('roleModal');
  if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) closeRoleModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRoleModal(); });
}

function closeRoleModal() {
  const m = document.getElementById('roleModal');
  if (m) m.classList.remove('show');
}

// ---------- 成员数据（兴趣小组 + 生涯探索期 以用户文档为准） ----------
const members = [
  { name: '小树',     tag: '观察者/写作者——爱人物传记与女性主义，想复活小红书，家门口三棵玉兰树', groups: ['content', 'sports'], status: 'explore' },
  { name: 'Kyoha',    tag: '生物×贝斯手——想做个人网页/游戏记住真实的我，人类样本收集中',      groups: ['content', 'tech', 'art'], status: 'explore' },
  { name: '小曹',     tag: '社科读书人——想读社科博士、策展，逛展散步写随笔',                    groups: ['content', 'tech', 'art', 'academic'], status: 'academic' },
  { name: '香菜',     tag: '影视切片自媒体——保研ing，搞钱快乐，回老家见连锁店兴起',              groups: ['content', 'travel', 'art', 'academic'], status: 'academic' },
  { name: '小0',      tag: '松弛旅行者——研0 gap满足，重庆人爱火锅，慢热i人',                     groups: ['travel', 'art', 'sports', 'academic'], status: 'academic' },
  { name: '小e',      tag: '跳舞写作者——保上梦校，kpop路演+同人写作+摄影，中国制霸地图',       groups: ['content', 'travel', 'art', 'sports', 'academic'], status: 'academic' },
  { name: 'Cathy多宝鱼', tag: '香港黑客松——DIY申到港中文，想做给HR看的个人网站，想学粤语',    groups: ['tech', 'art', 'lang', 'academic'], status: 'academic' },
  { name: '心美Maisie', tag: '临床研究+健身——爱大海，想财富自由',                              groups: ['travel', 'art', 'sports', 'academic'], status: 'academic' },
  { name: '孙莹磊',   tag: '未成年探险家——独自去多城，想搭AI错题集，零基础学AI',                groups: ['tech', 'travel', 'art', 'lang'], status: 'explore' },
  { name: '佘婕柔',   tag: '外企实习生——学cpa/ai，申港硕，真诚有趣',                           groups: ['content', 'tech', 'travel', 'art', 'work'], status: 'work' },
  { name: 'Elaine',   tag: '数学系环球客——去过4大洲，学潜水，本科直接就业',                    groups: ['travel', 'art', 'sports', 'lang', 'work'], status: 'work' },
  { name: 'even',     tag: '人形许愿池——双创+雅思，想做中文发音评估网站，申UCL',              groups: ['tech', 'travel', 'art', 'lang', 'academic'], status: 'academic' },
  { name: 'Faye',     tag: '西北旅人——上海美食通，悄悄焦虑三年后工作',                         groups: ['travel', 'art', 'sports', 'academic'], status: 'academic' },
  { name: 'Tink',     tag: '审美野心家——追番四件套，想做审美超厉害的人，财来财来',             groups: ['content', 'tech', 'travel', 'art', 'work'], status: 'work' },
  { name: '小秋',     tag: '反AI法语跑者——运营小红书，爱做饭，深度思考',                       groups: ['content', 'tech', 'art', 'sports', 'lang'], status: 'explore' },
  { name: '七七',     tag: '多语导游预备——练车+字幕+导游，内耗但不深夜emo',                    groups: ['content', 'travel', 'art', 'lang'], status: 'explore' },
  { name: '思睿',     tag: 'livehouse依赖——去台湾交换，想走出舒适圈做作品集',                 groups: ['travel', 'art', 'sports', 'lang', 'academic'], status: 'academic' },
  { name: 'Scarlett', tag: '准大一焦虑者——学德语，怕第一学历，想进外企旅行',                   groups: ['tech', 'travel', 'art', 'lang', 'work'], status: 'work' },
  { name: '鱼子酱',   tag: '香港新移民——找实习租房，拍vlog，i但愿认识人',                      groups: ['content', 'travel', 'art', 'work'], status: 'work' },
  { name: '微风',     tag: '问题拆解者——找工作循环中，爱自然聊天，问题导向各展所长',           groups: ['content', 'tech', 'travel', 'art', 'sports', 'work'], status: 'work' },
  { name: '之语',     tag: '手机摄影师——用花换祝福，想拍电影短片，烧饭ing',                    groups: ['content', 'travel', 'art', 'lang'], status: 'explore' },
  { name: '达达达达', tag: '女性科幻读者——找实习焦虑「一无是处」，学会爱自己',                 groups: ['content', 'tech', 'travel', 'art', 'work'], status: 'work' },
  { name: '王媛',     tag: '小红书惊喜者——第三条视频1800赞，广东pr实习，真诚上进',             groups: ['content', 'art', 'sports', 'work'], status: 'work' },
  { name: '林沐阳',   tag: '简历求职者——去台湾跨年，尊重彼此',                                 groups: ['travel', 'lang', 'work'], status: 'work' },
  { name: 'Daniel',   tag: '黄金珍奶喵——科研+临床，想做温暖医疗，work life balance',          groups: ['tech', 'art', 'sports', 'academic'], status: 'academic' },
  { name: '碳碳87',   tag: '音游设计冲奖——学剪辑，想考研，爱犯病搞抽象',                       groups: ['content', 'tech', 'art', 'academic'], status: 'academic' },
  { name: '阿拉蜡笔', tag: '独走15城战士——搓工具骂AI，跆拳道武术，冲大厂',                     groups: ['tech', 'travel', 'sports', 'work'], status: 'work' },
  { name: '树莓',     tag: '艺术治疗跑者——备战铁三，钩织攀岩，想有自己房间',                   groups: ['content', 'travel', 'art', 'sports'], status: 'explore' },
  { name: '小猫咪',   tag: '名片墙待补充', groups: [], status: '' },
  { name: '蒋逸雯',   tag: '绣球花手作——帕梅拉+美剧，苦练胡闹厨房单人全三星',                 groups: ['art', 'sports', 'lang'], status: 'explore' },
];

// ---------- 协同 Buff 规则 ----------
const buffRules = [
  { id: 'ultimate', name: '终极buff', type: '终极', color: '#FFD166', icon: '👑',
    desc: '执行与创意平衡——J人P人完美混搭',
    require: ['content', 'art', 'academic', 'work'] },
  { id: 'fullchain', name: '全链路buff', type: '全链路', color: '#EF476F', icon: '🔗',
    desc: '内容生产全链路：策划→设计→开发→发布',
    require: ['content', 'art', 'tech', 'work'] },
  { id: 'creative', name: '创意buff', type: '创意', color: '#FF9F1C', icon: '💡',
    desc: '灵感发散、视觉叙事与内容调性',
    require: ['content', 'art'] },
  { id: 'execute', name: '执行buff', type: '执行', color: '#06D6A0', icon: '⚡',
    desc: '流程节点、DDL把控与质量验收',
    require: ['academic', 'work'] },
  { id: 'cross-travel-content', name: '跨界buff', type: '跨界', color: '#118AB2', icon: '🧳',
    desc: '旅行纪实内容',
    require: ['travel', 'content'] },
  { id: 'cross-tech-lang', name: '跨界buff', type: '跨界', color: '#8338EC', icon: '🌐',
    desc: '语言学习工具',
    require: ['tech', 'lang'] },
  { id: 'cross-sports-art', name: '跨界buff', type: '跨界', color: '#FF006E', icon: '🏃',
    desc: '运动美学内容',
    require: ['sports', 'art'] },
];

// 组名映射，用于展示
const groupNames = {
  content: '内容创作组',
  tech: '技术探索组',
  travel: '旅行探索组',
  art: '艺术审美组',
  sports: '运动生活组',
  lang: '语言文化组',
  academic: '学术深造组',
  work: '职场实战组',
};

// ---------- 选中状态 ----------
const selected = new Set();

// ---------- 渲染成员卡片 ----------
function renderMembers(filter = 'all') {
  const grid = document.getElementById('memberGrid');
  grid.innerHTML = '';

  const filtered = filter === 'all'
    ? members
    : members.filter(m => m.groups.includes(filter));

  filtered.forEach((m, i) => {
    const card = document.createElement('div');
    card.className = 'member-card';
    card.dataset.name = m.name;
    if (selected.has(m.name)) card.classList.add('selected');
    if (m.status === 'explore') card.classList.add('explore-card');
    if (m.status === 'academic') card.classList.add('academic-card');
    if (m.status === 'work') card.classList.add('work-card');
    card.style.animationDelay = `${i * 0.03}s`;
    const tapeRot = (Math.random() * 10 - 5).toFixed(1);
    card.style.setProperty('--tape-rotation', `${tapeRot}deg`);

    const initial = (m.name.startsWith('小') && m.name.length > 1) ? m.name.charAt(1) : m.name.charAt(0);
    let statusTag = '';
    if (m.status === 'explore') statusTag = '<span class="status-tag status-explore">生涯探索期</span>';
    else if (m.status === 'academic') statusTag = '<span class="status-tag status-academic">学术深造</span>';
    else if (m.status === 'work') statusTag = '<span class="status-tag status-work">职场实战</span>';
    const checkIcon = '<div class="card-check">✓</div>';

    card.innerHTML = `
      ${statusTag}
      ${checkIcon}
      <div class="member-avatar">${initial}</div>
      <div class="member-name">${m.name}</div>
      <div class="member-tag">${m.tag}</div>
    `;

    card.addEventListener('click', () => toggleSelect(m.name));
    grid.appendChild(card);
  });
}

// ---------- 选中切换 ----------
function toggleSelect(name) {
  if (selected.has(name)) {
    selected.delete(name);
  } else {
    selected.add(name);
  }
  updateCardStates();
  updateSynergyBar();
}

function updateCardStates() {
  document.querySelectorAll('.member-card').forEach(card => {
    const name = card.dataset.name;
    if (selected.has(name)) {
      card.classList.add('selected');
    } else {
      card.classList.remove('selected');
    }
  });
}

// ---------- 协同计算 ----------
function calcBuffs() {
  const groups = new Set();
  let hasExplore = false;
  selected.forEach(name => {
    const m = members.find(x => x.name === name);
    if (!m) return;
    m.groups.forEach(g => groups.add(g));
    if (m.status === 'explore') hasExplore = true;
  });

  // 从高级到低级匹配：终极 / 全链路 > 创意 / 执行 > 跨界
  const matched = [];
  const hasCreative = groups.has('content') && groups.has('art');
  const hasExecute  = groups.has('academic') && groups.has('work');
  const hasUltimate = hasCreative && hasExecute;
  const hasFullchain = groups.has('content') && groups.has('art')
                     && groups.has('tech') && groups.has('work');

  if (hasUltimate) matched.push(buffRules.find(b => b.id === 'ultimate'));
  if (hasFullchain) matched.push(buffRules.find(b => b.id === 'fullchain'));
  if (!hasUltimate && hasCreative) matched.push(buffRules.find(b => b.id === 'creative'));
  if (!hasUltimate && hasExecute)  matched.push(buffRules.find(b => b.id === 'execute'));

  // 跨界buff（只在未触发终极/全链路/创意/执行时展示，避免太多）
  if (matched.length === 0) {
    ['cross-travel-content', 'cross-tech-lang', 'cross-sports-art'].forEach(id => {
      const rule = buffRules.find(b => b.id === id);
      if (rule.require.every(g => groups.has(g))) matched.push(rule);
    });
  } else {
    // 有基础 buff 时只检查跨界补充（最多1个，避免杂乱）
    ['cross-travel-content', 'cross-tech-lang', 'cross-sports-art'].forEach(id => {
      const rule = buffRules.find(b => b.id === id);
      if (rule && rule.require.every(g => groups.has(g))) matched.push(rule);
    });
  }

  // 探索期额外 buff
  if (hasExplore) {
    matched.push({
      id: 'explore',
      name: '探索buff',
      type: '探索',
      color: '#9B5DE5',
      icon: '🔭',
      desc: '跨组协调、灵感供给与体验型内容产出',
    });
  }

  return matched;
}

// ---------- 协同栏 & 弹窗 ----------
function updateSynergyBar() {
  const bar = document.getElementById('synergyBar');
  if (!bar) return;
  const count = selected.size;
  const countEl = document.getElementById('synergyCount');
  const triggerBtn = document.getElementById('synergyTrigger');
  const clearBtn = document.getElementById('synergyClear');

  if (countEl) countEl.textContent = `已选 ${count} 位成员`;
  if (triggerBtn) triggerBtn.disabled = count < 2;
  if (clearBtn) clearBtn.disabled = count === 0;
}

function showSynergyModal() {
  const buffs = calcBuffs();
  const modal = document.getElementById('synergyModal');
  const list = document.getElementById('synergyBuffsList');
  const empty = document.getElementById('synergyEmpty');

  list.innerHTML = '';
  if (buffs.length === 0) {
    empty.style.display = 'block';
  } else {
    empty.style.display = 'none';
    buffs.forEach(b => {
      const item = document.createElement('div');
      item.className = 'buff-card';
      item.style.borderColor = b.color;
      item.style.background = `linear-gradient(135deg, ${b.color}20, ${b.color}08)`;
      item.innerHTML = `
        <div class="buff-icon" style="background:${b.color}">${b.icon}</div>
        <div class="buff-body">
          <div class="buff-type-tag" style="color:${b.color}">【${b.type}】</div>
          <div class="buff-name">${b.name}</div>
          <div class="buff-desc">${b.desc}</div>
        </div>
      `;
      list.appendChild(item);
    });
  }

  // 已选成员展示
  const selNames = document.getElementById('synergySelected');
  if (selNames) {
    selNames.textContent = [...selected].join(' · ');
  }

  modal.classList.add('show');
}

function closeSynergyModal() {
  document.getElementById('synergyModal').classList.remove('show');
}

function clearSelection() {
  selected.clear();
  updateCardStates();
  updateSynergyBar();
}

// ---------- 筛选按钮 ----------
function initFilter() {
  const filterBar = document.getElementById('filterBar');
  const btns = filterBar.querySelectorAll('.filter-btn');

  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      btns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter;
      renderMembers(filter);
      const membersEl = document.getElementById('membersSub') || document.getElementById('memberGrid');
      if (membersEl) membersEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

// ---------- 滚动入场动画 ----------
function initReveal() {
  const reveals = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('active');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  });

  reveals.forEach(el => observer.observe(el));
}

// ---------- CTA 按钮反馈 ----------
function initCTA() {
  const btn = document.getElementById('ctaBtn');
  if (!btn) return;

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const original = btn.textContent;
    btn.textContent = '已收到你的招呼 💌';
    btn.style.background = '#2A9D8F';
    setTimeout(() => {
      btn.textContent = original;
      btn.style.background = '';
    }, 2000);
  });
}

// ---------- 进度条动画 ----------
function initBarAnimation() {
  const bars = document.querySelectorAll('.persona-bar-fill');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const targetWidth = bar.style.width;
        bar.style.width = '0';
        requestAnimationFrame(() => {
          setTimeout(() => {
            bar.style.width = targetWidth;
          }, 100);
        });
        observer.unobserve(bar);
      }
    });
  }, { threshold: 0.3 });

  bars.forEach(bar => observer.observe(bar));
}

// ---------- 导航栏滚动效果 ----------
function initNavScroll() {
  const nav = document.getElementById('topNav');
  if (!nav) return;

  window.addEventListener('scroll', () => {
    if (window.scrollY > 80) {
      nav.classList.add('scrolled');
    } else {
      nav.classList.remove('scrolled');
    }
  }, { passive: true });
}

// ---------- 初始化 ----------
document.addEventListener('DOMContentLoaded', () => {
  renderMembers('all');
  initFilter();
  initReveal();
  initCTA();
  initBarAnimation();
  initNavScroll();
  initPagination();
  initSfx();
  initRoleMembers();
  initHeroVideo();
  initBgm();
  updateSynergyBar();

  const triggerBtn = document.getElementById('synergyTrigger');
  if (triggerBtn) triggerBtn.addEventListener('click', showSynergyModal);
  const clearBtn = document.getElementById('synergyClear');
  if (clearBtn) clearBtn.addEventListener('click', clearSelection);
  const closeBtn = document.getElementById('synergyClose');
  if (closeBtn) closeBtn.addEventListener('click', closeSynergyModal);
  const modal = document.getElementById('synergyModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeSynergyModal();
    });
  }
  // Esc 关闭
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeSynergyModal();
      closeContactModal();
    }
  });

  // ---------- 差异卡片翻转 ----------
  initDiffCards();

  // ---------- 联络官弹窗 ----------
  initContactModal();
});

// ---------- 差异卡片翻转 ----------
function initDiffCards() {
  const cards = document.querySelectorAll('.diff-card');
  cards.forEach(card => {
    card.addEventListener('click', () => {
      card.classList.toggle('flipped');
    });
  });
}

// ---------- 联络官弹窗 ----------
function initContactModal() {
  const ctaBtn = document.getElementById('ctaBtn');
  const modal = document.getElementById('contactModal');
  const closeBtn = document.getElementById('contactClose');
  const copyBtn = document.getElementById('contactCopyBtn');
  const wxId = document.getElementById('contactWxId');

  if (ctaBtn) {
    ctaBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showContactModal();
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', closeContactModal);
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeContactModal();
    });
  }
  if (copyBtn && wxId) {
    copyBtn.addEventListener('click', async () => {
      const text = wxId.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = '✅ 已复制，去加好友吧～';
        copyBtn.style.background = '#2A9D8F';
        setTimeout(() => {
          copyBtn.textContent = '📋 复制微信号';
          copyBtn.style.background = '';
        }, 2500);
      } catch (err) {
        // fallback
        const range = document.createRange();
        range.selectNode(wxId);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        document.execCommand('copy');
        window.getSelection().removeAllRanges();
        copyBtn.textContent = '✅ 已复制';
        setTimeout(() => {
          copyBtn.textContent = '📋 复制微信号';
        }, 2500);
      }
    });
  }
}

function showContactModal() {
  const modal = document.getElementById('contactModal');
  if (modal) modal.classList.add('show');
}

function closeContactModal() {
  const modal = document.getElementById('contactModal');
  if (modal) modal.classList.remove('show');
}
