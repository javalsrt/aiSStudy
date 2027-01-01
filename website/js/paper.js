/* ============================================================
   技术论文页交互脚本（website/paper.html）
   - 导航滚动状态、阅读进度、目录高亮
   - RAG 检索对比图、压测响应时间图（DOM 条形图）
   - BKT 掌握概率交互实验室（公式与后端 MasteryService.step 一致）
   - 交互图卡片放大 / 收起、滚动显现
   ============================================================ */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- 导航 ---------------- */
  const nav = $('#nav');
  const navToggle = $('#navToggle');
  if (nav) {
    const onNavScroll = () => {
      if (window.scrollY > 24) nav.classList.add('scrolled');
      else nav.classList.remove('scrolled');
    };
    onNavScroll();
    window.addEventListener('scroll', onNavScroll, { passive: true });
    if (navToggle) {
      navToggle.addEventListener('click', () => nav.classList.toggle('open'));
      $$('#navLinks a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));
    }
  }

  /* ---------------- 阅读进度 + 目录高亮 ---------------- */
  const progressBar = $('#readProgress');
  const tocPercent = $('#tocPercent');
  const tocMeter = $('#tocMeter');
  const tocLinks = $$('#tocNav > a');
  const sections = tocLinks
    .map((a) => {
      const id = a.getAttribute('href').slice(1);
      const el = document.getElementById(id);
      return el ? { id, a, el } : null;
    })
    .filter(Boolean);

  let ticking = false;
  function updateReading() {
    ticking = false;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    const pct = Math.round(ratio * 100);
    if (progressBar) progressBar.style.width = pct + '%';
    if (tocPercent) tocPercent.textContent = pct + '%';
    if (tocMeter) tocMeter.style.width = pct + '%';
    const toTopBtn = $('#toTop');
    if (toTopBtn) toTopBtn.classList.toggle('show', window.scrollY > 720);

    const probe = Math.min(180, window.innerHeight * 0.28);
    let current = sections[0];
    for (const s of sections) {
      if (s.el.getBoundingClientRect().top <= probe) current = s;
    }
    // 页面滚动到最底部时强制高亮最后一节
    if (ratio > 0.995) current = sections[sections.length - 1];
    if (current) {
      tocLinks.forEach((a) => a.classList.toggle('active', a === current.a));
    }
  }
  function requestReading() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateReading);
    }
  }
  window.addEventListener('scroll', requestReading, { passive: true });
  window.addEventListener('resize', requestReading);
  updateReading();

  /* ---------------- 条形图通用渲染 ---------------- */
  function createBarLine(kind, value, display) {
    const line = document.createElement('div');
    line.className = 'bar-line';
    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('span');
    fill.className = 'bar-fill ' + kind;
    fill.dataset.width = value + '%';
    track.appendChild(fill);
    const val = document.createElement('span');
    val.className = 'bar-val';
    val.textContent = display;
    line.appendChild(track);
    line.appendChild(val);
    return line;
  }

  function animateBars(container) {
    if (!container) return;
    const run = () => {
      $$('.bar-fill', container).forEach((fill, i) => {
        const w = fill.dataset.width || '0%';
        if (reducedMotion) {
          fill.style.width = w;
        } else {
          window.setTimeout(() => { fill.style.width = w; }, 80 + i * 55);
        }
      });
    };
    if (!('IntersectionObserver' in window)) { run(); return; }
    if (container.dataset.animated) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          container.dataset.animated = '1';
          run();
          io.disconnect();
        }
      });
    }, { threshold: 0.18 });
    io.observe(container);
  }

  /* ---------------- 实验 1：RAG 检索对比 ---------------- */
  function buildRagChart() {
    const host = $('#ragChart');
    if (!host) return;
    const data = [
      { label: '分块 Hit@1', sub: '正确分块第 1 位命中', bge: 94.4, base: 61.1 },
      { label: '分块 Hit@3', sub: '正确分块前 3 位命中', bge: 94.4, base: 83.3 },
      { label: '分块 Hit@5', sub: '正确分块前 5 位命中', bge: 100.0, base: 94.4 },
      { label: '章节 Hit@1', sub: '正确章节第 1 位命中', bge: 94.4, base: 83.3 },
      { label: '章节 Hit@3', sub: '正确章节前 3 位命中', bge: 100.0, base: 88.9 }
    ];
    const frag = document.createDocumentFragment();
    data.forEach((d) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const label = document.createElement('div');
      label.className = 'bar-label';
      label.innerHTML = d.label + '<small>' + d.sub + '</small>';
      const tracks = document.createElement('div');
      tracks.className = 'bar-tracks';
      tracks.appendChild(createBarLine('bge', d.bge, d.bge.toFixed(1) + '%'));
      tracks.appendChild(createBarLine('base', d.base, d.base.toFixed(1) + '%'));
      row.appendChild(label);
      row.appendChild(tracks);
      frag.appendChild(row);
    });
    host.appendChild(frag);
    animateBars(host);
  }

  /* ---------------- 实验 2：压测响应时间 ---------------- */
  function buildLatencyChart() {
    const host = $('#latencyChart');
    if (!host) return;
    const data = [
      { label: '登录', sub: '339 次 · 最大 242.2 ms', avg: 84.6, p95: 240 },
      { label: '我的课程', sub: '187 次 · 最大 59.1 ms', avg: 13.4, p95: 30 },
      { label: '未读消息', sub: '145 次 · 最大 21.3 ms', avg: 5.6, p95: 21 },
      { label: '考试作业待办', sub: '150 次 · 最大 35.3 ms', avg: 5.1, p95: 35 }
    ];
    const maxMs = 260;
    const frag = document.createDocumentFragment();
    data.forEach((d) => {
      const row = document.createElement('div');
      row.className = 'bar-row';
      const label = document.createElement('div');
      label.className = 'bar-label';
      label.innerHTML = d.label + '<small>' + d.sub + '</small>';
      const tracks = document.createElement('div');
      tracks.className = 'bar-tracks';
      tracks.appendChild(createBarLine('avg', (d.avg / maxMs) * 100, d.avg.toFixed(1) + ' ms'));
      tracks.appendChild(createBarLine('p95', (d.p95 / maxMs) * 100, d.p95.toFixed(1) + ' ms'));
      row.appendChild(label);
      row.appendChild(tracks);
      frag.appendChild(row);
    });
    host.appendChild(frag);
    animateBars(host);
  }

  /* ---------------- BKT 交互实验室 ---------------- */
  const BKT = { p0: 0.30, slip: 0.10, learn: 0.10 };

  /** 与后端 MasteryService.step 相同的两步更新（不截断，交卷落库时才 clamp） */
  function bktStep(p, correct, guess) {
    const pSlip = BKT.slip;
    let pObs;
    if (correct) {
      const num = p * (1 - pSlip);
      pObs = num / (num + (1 - p) * guess);
    } else {
      const num = p * pSlip;
      pObs = num / (num + (1 - p) * (1 - guess));
    }
    return pObs + (1 - pObs) * BKT.learn;
  }

  const bktEls = {
    value: $('#bktValue'),
    delta: $('#bktDelta'),
    meter: $('#bktMeter'),
    state: $('#bktState'),
    log: $('#bktLog'),
    chart: $('#bktChart'),
    reset: $('#bktReset')
  };

  let bktSeq = []; // [{ type, correct, guess, p }]

  function bktStateText(p, n) {
    if (n === 0) return '尚未作答：先验 P(L₀) = 0.30';
    if (p >= 0.9) return '掌握概率高：可进入进阶应用与跨知识点综合';
    if (p >= 0.65) return '掌握较稳：继续练习可进一步巩固到 0.9 以上';
    if (p >= 0.45) return '正在形成：建议结合典型例题巩固该知识点';
    if (p >= 0.3) return '掌握不足：优先回看章节与错题解析';
    return '薄弱知识点：建议立即复习并优先安排练习';
  }

  function renderBktChart() {
    const svg = bktEls.chart;
    if (!svg) return;
    const W = 520, H = 236;
    const padL = 42, padR = 22, padT = 18, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const n = bktSeq.length;
    const slots = Math.max(5, n);
    const x = (i) => padL + (i / slots) * plotW;
    const y = (v) => padT + (1 - v) * plotH;

    const pts = [{ x: x(0), y: y(BKT.p0), v: BKT.p0 }];
    bktSeq.forEach((s, idx) => pts.push({ x: x(idx + 1), y: y(s.p), v: s.p }));

    const parts = [];
    parts.push('<defs><linearGradient id="bktGrad" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0%" stop-color="#3355e8"/><stop offset="55%" stop-color="#4d6bfe"/><stop offset="100%" stop-color="#38bdf8"/>' +
      '</linearGradient></defs>');

    // 网格与 y 轴刻度
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => {
      const yy = y(v);
      parts.push('<line class="grid-line" x1="' + padL + '" y1="' + yy + '" x2="' + (W - padR) + '" y2="' + yy + '"/>');
      parts.push('<text class="axis-label" x="' + (padL - 8) + '" y="' + (yy + 3.5) + '" text-anchor="end">' + v.toFixed(2) + '</text>');
    });
    // 先验 0.30 参考线
    parts.push('<line x1="' + padL + '" y1="' + y(BKT.p0) + '" x2="' + (W - padR) + '" y2="' + y(BKT.p0) +
      '" stroke="rgba(217,119,6,.42)" stroke-dasharray="4 5" stroke-width="1"/>');
    parts.push('<text class="axis-label" x="' + (W - padR - 2) + '" y="' + (y(BKT.p0) - 5) +
      '" text-anchor="end" style="fill:#b45309">先验 0.30</text>');

    // x 轴刻度：初始 + 每一步
    for (let i = 0; i <= slots; i++) {
      const showTick = slots <= 6 || i === 0 || i === n || i % 2 === 0;
      if (!showTick) continue;
      const label = i === 0 ? '初始' : '第' + i + '题';
      parts.push('<text class="axis-label" x="' + x(i) + '" y="' + (H - 12) + '" text-anchor="middle">' + label + '</text>');
    }

    // 轨迹线
    const d = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' ');
    parts.push('<path class="traj" d="' + d + '"/>');

    // 数据点与标签
    pts.forEach((p, i) => {
      const isLast = i === pts.length - 1 && n > 0;
      parts.push('<circle class="dot' + (isLast ? ' last' : '') + '" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (isLast ? 5 : 3.5) + '"/>');
      if (i === 0 || isLast || (n <= 5 && i === pts.length - 1)) {
        const labelY = Math.max(padT + 10, p.y - 10);
        parts.push('<text class="val-label" x="' + p.x.toFixed(1) + '" y="' + labelY.toFixed(1) + '" text-anchor="middle">' + p.v.toFixed(3) + '</text>');
      }
    });

    svg.innerHTML = parts.join('');
  }

  function renderBkt() {
    if (!bktEls.value) return;
    const n = bktSeq.length;
    const p = n ? bktSeq[n - 1].p : BKT.p0;
    const prev = n > 1 ? bktSeq[n - 2].p : (n === 1 ? BKT.p0 : BKT.p0);
    const delta = n ? p - prev : 0;

    bktEls.value.textContent = p.toFixed(3);
    if (bktEls.delta) {
      if (n === 0) {
        bktEls.delta.textContent = '';
      } else {
        const sign = delta >= 0 ? '+' : '';
        bktEls.delta.textContent = '较上一题 ' + sign + delta.toFixed(3);
        bktEls.delta.style.color = delta >= 0 ? '#059669' : '#e11d48';
      }
    }
    if (bktEls.meter) bktEls.meter.style.width = Math.max(2, Math.min(100, p * 100)) + '%';
    if (bktEls.state) bktEls.state.textContent = bktStateText(p, n);

    if (bktEls.log) {
      if (n === 0) {
        bktEls.log.innerHTML = '<li class="empty">点击「答对 / 答错」或载入序列开始推演</li>';
      } else {
        bktEls.log.innerHTML = bktSeq.map((s, i) => {
          const before = i === 0 ? BKT.p0 : bktSeq[i - 1].p;
          const diff = s.p - before;
          const sign = diff >= 0 ? '+' : '';
          return '<li><span>' + (i + 1) + ' · ' + s.type + ' · ' + (s.correct ? '答对' : '答错') +
            '</span><b>' + before.toFixed(3) + ' → ' + s.p.toFixed(3) +
            '</b><span class="' + (diff >= 0 ? 'up' : 'down') + '">' + sign + diff.toFixed(3) + '</span></li>';
        }).join('');
        bktEls.log.scrollTop = bktEls.log.scrollHeight;
      }
    }
    renderBktChart();
  }

  function pushAnswer(type, correct, guess) {
    const prev = bktSeq.length ? bktSeq[bktSeq.length - 1].p : BKT.p0;
    const next = bktStep(prev, correct, guess);
    bktSeq.push({ type, correct, guess, p: next });
    renderBkt();
  }

  function resetBkt() {
    bktSeq = [];
    renderBkt();
  }

  function initBkt() {
    if (!bktEls.value) return;
    $$('#bktLab .bc-btn[data-ok]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const correct = btn.dataset.ok === '1';
        const guess = parseFloat(btn.dataset.g);
        const group = btn.closest('.bc-group');
        const label = group ? group.querySelector('span').textContent : '';
        let type = '选择题';
        if (label.indexOf('判断') === 0) type = '判断题';
        else if (label.indexOf('填空') === 0) type = '填空题';
        pushAnswer(type, correct, guess);
      });
    });
    if (bktEls.reset) bktEls.reset.addEventListener('click', resetBkt);

    const presets = {
      sel5ok: { label: '选择题', guess: 0.25, seq: [1, 1, 1, 1, 1] },
      judge3ok: { label: '判断题', guess: 0.50, seq: [1, 1, 1] },
      sel2ok3bad: { label: '选择题', guess: 0.25, seq: [1, 1, 0, 0, 0] },
      fill3ok: { label: '填空题', guess: 0.05, seq: [1, 1, 1] }
    };
    $$('.bkt-preset[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = presets[btn.dataset.preset];
        if (!preset) return;
        bktSeq = [];
        preset.seq.forEach((ok) => {
          const prev = bktSeq.length ? bktSeq[bktSeq.length - 1].p : BKT.p0;
          const next = bktStep(prev, ok === 1, preset.guess);
          bktSeq.push({ type: preset.label, correct: ok === 1, guess: preset.guess, p: next });
        });
        renderBkt();
      });
    });
    renderBkt();
  }

  /* ---------------- 二级目录（h3 自动生成）、标题锚点 ---------------- */
  function buildTocExtras() {
    sections.forEach((s) => {
      const hs = Array.from(s.el.querySelectorAll('h3')).filter((h) => h.parentElement === s.el);
      if (!hs.length) return;
      const sub = document.createElement('div');
      sub.className = 'toc-sub';
      hs.forEach((h, i) => {
        const hid = h.id || (s.id + '-sub-' + (i + 1));
        h.id = hid;
        const title = h.textContent.trim();
        const link = document.createElement('a');
        link.href = '#' + hid;
        link.textContent = title;
        sub.appendChild(link);
        const anchor = document.createElement('a');
        anchor.className = 'h-anchor';
        anchor.href = '#' + hid;
        anchor.setAttribute('aria-label', '本节链接：' + title);
        anchor.textContent = '#';
        h.appendChild(anchor);
      });
      s.a.insertAdjacentElement('afterend', sub);
    });
  }

  /* ---------------- 回到顶部 + 复制引用 ---------------- */
  function initExtras() {
    const toTop = $('#toTop');
    if (toTop) {
      toTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      });
    }
    const copyBtn = $('#copyCite');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const citeEl = $('#citeText');
        const text = citeEl ? citeEl.textContent.trim() : '';
        let ok = false;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            ok = true;
          }
        } catch (e) { ok = false; }
        if (!ok) {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          document.body.removeChild(ta);
        }
        copyBtn.textContent = ok ? '已复制 ✓' : '请手动复制';
        window.setTimeout(() => { copyBtn.textContent = '复制引用'; }, 1800);
      });
    }
  }

  /* ---------------- 交互图卡片放大 / 收起 ---------------- */
  function initDiagramExpand() {
    $$('[data-expand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const card = btn.closest('.diagram-card');
        if (!card) return;
        const expanded = card.classList.toggle('is-expanded');
        btn.textContent = expanded ? '收起' : '放大阅读';
      });
    });
  }

  /* ---------------- 滚动显现 ---------------- */
  function initReveal() {
    if (reducedMotion || !('IntersectionObserver' in window)) return;
    const targets = $$('.info-card, .viz-card, .diagram-card, .bkt-lab');
    if (!targets.length) return;
    targets.forEach((el) => el.classList.add('will-reveal'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    targets.forEach((el) => io.observe(el));
    // 保险：2 秒后仍未触发的元素直接显现，避免极端情况下内容不可见
    window.setTimeout(() => {
      targets.forEach((el) => el.classList.add('in-view'));
    }, 2200);
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    try { buildTocExtras(); } catch (e) { console.error(e); }
    try { initExtras(); } catch (e) { console.error(e); }
    try { buildRagChart(); } catch (e) { console.error(e); }
    try { buildLatencyChart(); } catch (e) { console.error(e); }
    try { initBkt(); } catch (e) { console.error(e); }
    try { initDiagramExpand(); } catch (e) { console.error(e); }
    try { initReveal(); } catch (e) { console.error(e); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
