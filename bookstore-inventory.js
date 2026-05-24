/* ==================== 設定 ==================== */
const CFG = {
  recentDays:    7,   // 動き出し判定の直近日数
  baselineDays: 28,   // ベースライン日数
  cusumK:      0.5,   // CUSUMスラック（σ単位）
  cusumH:      3.0,   // CUSUM検出しきい値
  urgentDays:    3,   // 在庫日数：緊急
  warningDays:   7,   // 在庫日数：警告
  deadStockDays:30,   // 連続無売上で死に筋判定
  targetDays:   14,   // 推奨発注の目標在庫日数（初期値）
  paretoA:    0.80,   // A分類: 上位80%売上
  paretoB:    0.95,   // B分類: 上位95%売上
};

/* ==================== 状態 ==================== */
let state = { titles: [], charts: {} };

/* ==================== 数学ユーティリティ ==================== */
function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}
function variance(arr) {
  const m = mean(arr);
  return mean(arr.map(v => (v - m) ** 2));
}
function std(arr) { return Math.sqrt(variance(arr)); }

/* ==================== CUSUM異変検知 ==================== */
/*
  過去 baselineDays をベースライン、直近 recentDays を監視期間とする。
  上方CUSUM: C+_t = max(0, C+_{t-1} + (x_t - μ₀)/σ - k)
  C+ > h のとき「動き出し」と判定。
*/
function calcCUSUM(dailySales) {
  const need = CFG.recentDays + CFG.baselineDays;
  if (dailySales.length < need) {
    // データ不足時は単純比率で判定
    const base = dailySales.slice(0, -CFG.recentDays);
    const recent = dailySales.slice(-CFG.recentDays);
    const baseAvg = mean(base) || 0;
    const recentAvg = mean(recent);
    const ratio = baseAvg > 0.01 ? recentAvg / baseAvg : (recentAvg > 0 ? 10 : 0);
    return {
      score: ratio > 2 ? CFG.cusumH + 1 : 0,
      isMoving: ratio > 2 && recentAvg > 0.3,
      baselineAvg: baseAvg,
      recentAvg,
    };
  }

  const baseline = dailySales.slice(-(CFG.recentDays + CFG.baselineDays), -CFG.recentDays);
  const recent   = dailySales.slice(-CFG.recentDays);
  const mu = mean(baseline);
  const sigma = Math.max(std(baseline), 0.3); // ゼロ除算回避

  let cusum = 0;
  for (const x of recent) {
    cusum = Math.max(0, cusum + (x - mu) / sigma - CFG.cusumK);
  }

  return {
    score: cusum,
    isMoving: cusum > CFG.cusumH,
    baselineAvg: mu,
    recentAvg: mean(recent),
  };
}

/* ==================== 在庫日数・発注量 ==================== */
function calcDaysOfStock(currentInventory, recentDailyAvg) {
  if (recentDailyAvg < 0.05) return Infinity;
  return currentInventory / recentDailyAvg;
}

function calcOrderQty(currentInventory, recentDailyAvg, targetDays) {
  if (recentDailyAvg < 0.05) return 0;
  const target = Math.ceil(recentDailyAvg * targetDays);
  const needed = target - currentInventory;
  const minimum = Math.ceil(recentDailyAvg * 7); // 最低1週間分
  return Math.max(0, needed, minimum > 0 && needed > 0 ? minimum : 0);
}

/* ==================== 緊急度判定 ==================== */
function calcUrgency(t, targetDays) {
  const days = calcDaysOfStock(t.currentInventory, t.recentDailyAvg);
  if (t.cusum.isMoving && days <= CFG.urgentDays)  return { level: 'critical', label: '緊急手配', score: 100 };
  if (t.cusum.isMoving && days <= CFG.warningDays) return { level: 'high',     label: '要手配',   score: 80  };
  if (t.cusum.isMoving)                            return { level: 'medium',   label: '注視',     score: 50  };
  if (!t.cusum.isMoving && days <= CFG.urgentDays && t.cusum.recentAvg > 0.3)
                                                   return { level: 'high',     label: '在庫切れ注意', score: 70 };
  if (t.deadStock)                                 return { level: 'dead',     label: '死に筋',   score: -1  };
  return { level: 'normal', label: '—', score: 0 };
}

/* ==================== 健全性スコア（0〜100） ==================== */
/*
  在庫効率 = 実売上 / (実売上 + 機会ロス推定 + 滞留在庫)
  ここでは簡易版として回転率・欠品リスク・死に筋率を組み合わせる。
*/
function calcHealthScore(titles) {
  if (!titles.length) return 0;
  const moving = titles.filter(t => t.cusum.isMoving).length;
  const stockoutRisk = titles.filter(t => calcDaysOfStock(t.currentInventory, t.recentDailyAvg) <= CFG.warningDays && t.cusum.recentAvg > 0.3).length;
  const dead = titles.filter(t => t.deadStock).length;
  const n = titles.length;
  const penalty = (stockoutRisk / n) * 40 + (dead / n) * 30;
  const bonus   = Math.min((moving / Math.max(n * 0.1, 1)) * 10, 10);
  return Math.round(Math.max(0, Math.min(100, 80 - penalty + bonus)));
}

/* ==================== パレートABC分類 ==================== */
function classifyPareto(titles) {
  const sorted = [...titles].sort((a, b) => b.totalSales - a.totalSales);
  const total  = sorted.reduce((s, t) => s + t.totalSales, 0);
  let cum = 0;
  sorted.forEach((t, i) => {
    cum += t.totalSales;
    const r = total > 0 ? cum / total : 0;
    t.paretoRank = i + 1;
    if      (r <= CFG.paretoA) t.abc = 'A';
    else if (r <= CFG.paretoB) t.abc = 'B';
    else                       t.abc = 'C';
    // テールで動き出しているものに特別フラグ
    if (t.abc === 'C' && t.cusum.isMoving) t.abcMoving = true;
  });
  return sorted;
}

/* ==================== CSVパース & 正規化 ==================== */
const COL_MAP = {
  isbn:      ['isbn', 'id', 'code', '書籍コード', 'jan', 'ean'],
  title:     ['title', '書名', '商品名', 'タイトル'],
  genre:     ['genre', 'category', 'ジャンル', '分類', 'カテゴリ'],
  date:      ['date', '日付', '日時', '販売日'],
  sales:     ['sales', '売上', '売上冊数', '販売数', 'qty', 'quantity'],
  inventory: ['inventory', '在庫', '在庫冊数', '在庫数', 'stock'],
  price:     ['price', '価格', '定価', '単価'],
};

function normalizeRow(row, colIndex) {
  const get = keys => {
    for (const k of keys) {
      const idx = colIndex[k];
      if (idx !== undefined) return row[idx] ?? row[k] ?? '';
    }
    return '';
  };
  return {
    isbn:      String(get(COL_MAP.isbn)  || 'UNKNOWN').trim(),
    title:     String(get(COL_MAP.title) || '（不明）').trim(),
    genre:     String(get(COL_MAP.genre) || '未分類').trim(),
    date:      String(get(COL_MAP.date)  || '').trim(),
    sales:     parseFloat(get(COL_MAP.sales))     || 0,
    inventory: parseFloat(get(COL_MAP.inventory)) || 0,
    price:     parseFloat(get(COL_MAP.price))     || 0,
  };
}

function buildColIndex(fields) {
  const idx = {};
  fields.forEach((f, i) => {
    const key = f.toLowerCase().trim();
    for (const [col, aliases] of Object.entries(COL_MAP)) {
      if (aliases.includes(key)) idx[col] = i;
    }
    idx[key] = i;
  });
  return idx;
}

function parseCSV(text) {
  const result = Papa.parse(text.trim(), { header: false, skipEmptyLines: true });
  if (!result.data.length) return [];
  const header = result.data[0];
  const colIdx = buildColIndex(header);
  return result.data.slice(1).map(r => normalizeRow(r, colIdx));
}

/* ==================== タイトル別集計 ==================== */
function aggregateTitles(rows) {
  const map = {};
  for (const r of rows) {
    if (!r.isbn || !r.date) continue;
    if (!map[r.isbn]) {
      map[r.isbn] = {
        isbn: r.isbn, title: r.title, genre: r.genre, price: r.price,
        byDate: {},
      };
    }
    const t = map[r.isbn];
    if (!t.byDate[r.date]) t.byDate[r.date] = { sales: 0, inventory: 0 };
    t.byDate[r.date].sales     += r.sales;
    t.byDate[r.date].inventory  = r.inventory; // 最後の値を使用
    if (r.price) t.price = r.price;
    if (r.title && r.title !== '（不明）') t.title = r.title;
  }
  return Object.values(map);
}

function buildTitleStats(raw, targetDays) {
  return raw.map(t => {
    const dates = Object.keys(t.byDate).sort();
    const dailySales     = dates.map(d => t.byDate[d].sales);
    const dailyInventory = dates.map(d => t.byDate[d].inventory);
    const totalSales     = dailySales.reduce((s, v) => s + v, 0);
    const currentInventory = dailyInventory[dailyInventory.length - 1] ?? 0;

    // 直近N日の平均売上
    const recentSlice = dailySales.slice(-CFG.recentDays);
    const recentDailyAvg = mean(recentSlice);

    // 全期間平均（回転率計算用）
    const periodDays = dates.length || 1;
    const avgInventory = mean(dailyInventory) || 1;
    const monthlyTurnover = (totalSales / avgInventory) * (30 / periodDays);

    // 死に筋判定：直近N日間の売上合計が0
    const deadWindow = dailySales.slice(-CFG.deadStockDays);
    const deadStock  = deadWindow.length > 0 && deadWindow.every(v => v === 0);

    const cusum = calcCUSUM(dailySales);
    const daysOfStock = calcDaysOfStock(currentInventory, recentDailyAvg);
    const orderQty = calcOrderQty(currentInventory, recentDailyAvg, targetDays);

    return {
      ...t,
      dates, dailySales, dailyInventory,
      totalSales,
      recentDailyAvg,
      currentInventory,
      avgInventory,
      monthlyTurnover,
      deadStock,
      cusum,
      daysOfStock,
      orderQty,
      abc: 'C',
      abcMoving: false,
    };
  });
}

/* ==================== メイン処理 ==================== */
function processData(rows, targetDays) {
  const raw   = aggregateTitles(rows);
  let titles  = buildTitleStats(raw, targetDays);
  titles = classifyPareto(titles);
  state.titles = titles;
  renderAll();
}

function recomputeOrders(targetDays) {
  state.titles.forEach(t => {
    t.orderQty = calcOrderQty(t.currentInventory, t.recentDailyAvg, targetDays);
    Object.assign(t, { urgency: calcUrgency(t, targetDays) });
  });
}

/* ==================== 描画：共通 ==================== */
function destroyChart(key) {
  if (state.charts[key]) { state.charts[key].destroy(); delete state.charts[key]; }
}

function mkSVGSparkline(sales, w = 120, h = 32) {
  if (!sales.length) return '<span style="color:#94A3B8;font-size:11px">データなし</span>';
  const max = Math.max(...sales, 1);
  const pts = sales.map((v, i) => {
    const x = (i / Math.max(sales.length - 1, 1)) * w;
    const y = h - (v / max) * (h - 2) - 1;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  // ベースライン平均線
  const baseSlice = sales.slice(0, -CFG.recentDays);
  const baseMean  = mean(baseSlice);
  const baseY     = (h - (baseMean / max) * (h - 2) - 1).toFixed(1);
  return `<svg class="sparkline" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <line x1="0" y1="${baseY}" x2="${w}" y2="${baseY}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3,2"/>
    <polyline points="${pts}" fill="none" stroke="#2563EB" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="${((sales.length-1)/Math.max(sales.length-1,1)*w).toFixed(1)}" cy="${(h-(sales[sales.length-1]/max)*(h-2)-1).toFixed(1)}" r="2.5" fill="#2563EB"/>
  </svg>`;
}

function stockBarHTML(daysOfStock) {
  const days = isFinite(daysOfStock) ? daysOfStock : 99;
  const pct  = Math.min((days / 30) * 100, 100);
  const cls  = days <= CFG.urgentDays ? 'stock-crit' : days <= CFG.warningDays ? 'stock-warn' : 'stock-ok';
  const label = isFinite(daysOfStock) ? `${daysOfStock.toFixed(1)}日` : '∞';
  return `<div class="stock-bar-wrap">
    <div class="stock-bar-bg"><div class="stock-bar-fill ${cls}" style="width:${pct.toFixed(0)}%"></div></div>
    <span style="font-size:12px;color:var(--gray-600)">${label}</span>
  </div>`;
}

function urgencyBadge(urg) {
  if (!urg) return '';
  const cls = { critical:'urg-critical', high:'urg-high', medium:'urg-medium', dead:'urg-dead', normal:'urg-normal' };
  return `<span class="urg-badge ${cls[urg.level] || ''}">${urg.label}</span>`;
}

function abcBadge(t) {
  if (t.abcMoving) return `<span class="cls-badge cls-CM">C🔥</span>`;
  return `<span class="cls-badge cls-${t.abc}">${t.abc}</span>`;
}

/* ==================== 描画：ダッシュボード ==================== */
function renderDashboard() {
  const titles = state.titles;
  const targetDays = parseInt(document.getElementById('target-days').value) || CFG.targetDays;

  // KPI
  const allMoving = titles.filter(t => t.cusum.isMoving);
  const urgents   = allMoving.filter(t => calcDaysOfStock(t.currentInventory, t.recentDailyAvg) <= CFG.urgentDays);
  const deads     = titles.filter(t => t.deadStock);
  const healthScore = calcHealthScore(titles);
  const health = healthScore >= 70 ? 'green' : healthScore >= 50 ? 'amber' : 'red';

  document.getElementById('kpi-row').innerHTML = [
    { label:'管理タイトル数',     value: titles.length,         sub:'冊',           cls:''},
    { label:'動き出し検知',       value: allMoving.length,      sub:'タイトル',     cls:'red'},
    { label:'緊急発注対象',       value: urgents.length,        sub:'タイトル（在庫3日以内）', cls:'red'},
    { label:'死に筋タイトル',     value: deads.length,          sub:`（${CFG.deadStockDays}日無売上）`, cls:'amber'},
    { label:'在庫健全性スコア',   value: healthScore,           sub:'/100',         cls: health},
  ].map(k => `<div class="kpi-card ${k.cls}">
    <div class="kpi-label">${k.label}</div>
    <div class="kpi-value">${k.value}</div>
    <div class="kpi-sub">${k.sub}</div>
  </div>`).join('');

  document.getElementById('movement-count').textContent = allMoving.length;
  document.getElementById('urgent-count').textContent   = urgents.length;

  // パレートミニチャート
  destroyChart('mini-pareto');
  const sorted = [...titles].sort((a, b) => b.totalSales - a.totalSales).slice(0, 30);
  const colors = sorted.map(t => t.abcMoving ? '#DC2626' : t.abc === 'A' ? '#2563EB' : t.abc === 'B' ? '#16A34A' : '#CBD5E1');
  state.charts['mini-pareto'] = new Chart(document.getElementById('chart-mini-pareto'), {
    data: {
      datasets: [
        { type:'bar', data: sorted.map(t => t.totalSales), backgroundColor: colors, yAxisID:'y' },
      ],
    },
    options: {
      plugins: { legend: { display: false } },
      scales: {
        x: { display: false },
        y: { beginAtZero: true, ticks: { font: { size: 11 } } },
      },
    },
  });

  // ジャンル別健全性
  destroyChart('genre');
  const genres = [...new Set(titles.map(t => t.genre))];
  const genreScores = genres.map(g => calcHealthScore(titles.filter(t => t.genre === g)));
  const genreColors = genreScores.map(s => s >= 70 ? '#16A34A' : s >= 50 ? '#D97706' : '#DC2626');
  state.charts['genre'] = new Chart(document.getElementById('chart-genre'), {
    type: 'bar',
    data: {
      labels: genres,
      datasets: [{ data: genreScores, backgroundColor: genreColors, borderRadius: 4 }],
    },
    options: {
      indexAxis: 'y',
      plugins: { legend: { display: false } },
      scales: {
        x: { min: 0, max: 100, ticks: { font: { size: 11 } } },
        y: { ticks: { font: { size: 12 } } },
      },
    },
  });

  // 緊急発注リスト
  const urgList = [...allMoving]
    .map(t => ({ t, days: calcDaysOfStock(t.currentInventory, t.recentDailyAvg) }))
    .sort((a, b) => a.days - b.days)
    .slice(0, 10);

  document.getElementById('urgent-list').innerHTML = urgList.length
    ? urgList.map(({ t, days }) => {
        const lvl = days <= CFG.urgentDays ? 'critical' : 'high';
        const qty = calcOrderQty(t.currentInventory, t.recentDailyAvg, targetDays);
        return `<div class="urgent-item">
          <div class="urgent-dot ${lvl}"></div>
          <div>
            <div class="urgent-title">${esc(t.title)}</div>
            <div class="urgent-detail">在庫${t.currentInventory}冊 ／ 直近平均 ${t.recentDailyAvg.toFixed(1)}冊/日 ／ あと${isFinite(days) ? days.toFixed(1) : '∞'}日</div>
            ${qty > 0 ? `<div class="urgent-order">→ 推奨発注: ${qty}冊</div>` : ''}
          </div>
        </div>`;
      }).join('')
    : '<p style="color:var(--gray-400);padding:16px;text-align:center">緊急発注対象なし</p>';
}

/* ==================== 描画：ロングテール ==================== */
function renderLongtail(filter = 'all') {
  const titles = state.titles;
  const sorted = [...titles].sort((a, b) => b.totalSales - a.totalSales);
  const total  = sorted.reduce((s, t) => s + t.totalSales, 0);

  // パレート統計
  const cnt = cls => sorted.filter(t => cls === 'CM' ? t.abcMoving : t.abc === cls && !t.abcMoving).length;
  document.getElementById('pareto-stats').innerHTML = `
    <div class="pstat"><div class="pstat-val cls-a">${cnt('A')}冊</div><div class="pstat-label">A（主力）</div></div>
    <div class="pstat"><div class="pstat-val cls-b">${cnt('B')}冊</div><div class="pstat-label">B（準主力）</div></div>
    <div class="pstat"><div class="pstat-val cls-c">${cnt('C')}冊</div><div class="pstat-label">C（テール）</div></div>
    <div class="pstat"><div class="pstat-val cls-cm">${cnt('CM')}冊</div><div class="pstat-label">C🔥動き出し</div></div>
  `;

  // パレートチャート（棒 + 累積線）
  destroyChart('pareto');
  let cumPct = 0;
  const cumData = sorted.map(t => {
    cumPct += total > 0 ? (t.totalSales / total) * 100 : 0;
    return cumPct;
  });
  const barColors = sorted.map(t =>
    t.abcMoving ? '#DC2626' : t.abc === 'A' ? '#2563EB' : t.abc === 'B' ? '#16A34A' : '#E2E8F0'
  );
  state.charts['pareto'] = new Chart(document.getElementById('chart-pareto'), {
    data: {
      labels: sorted.map(t => t.title.length > 12 ? t.title.slice(0, 12) + '…' : t.title),
      datasets: [
        { type: 'bar',  data: sorted.map(t => t.totalSales), backgroundColor: barColors, yAxisID: 'y',  label: '売上冊数' },
        { type: 'line', data: cumData, borderColor: '#F59E0B', borderWidth: 2, pointRadius: 0, yAxisID: 'y2', label: '累積%', tension: 0.2 },
      ],
    },
    options: {
      plugins: {
        legend: { position: 'top', labels: { font: { size: 12 } } },
        tooltip: {
          callbacks: {
            label: ctx => ctx.datasetIndex === 0
              ? `${sorted[ctx.dataIndex].title}：${ctx.raw}冊`
              : `累積: ${ctx.raw.toFixed(1)}%`,
          },
        },
      },
      scales: {
        x: { ticks: { font: { size: 9 }, maxRotation: 45 } },
        y:  { beginAtZero: true, position: 'left',  title: { display: true, text: '売上冊数' } },
        y2: { min: 0, max: 100,  position: 'right', title: { display: true, text: '累積(%)' },
               grid: { drawOnChartArea: false } },
      },
    },
  });

  // テーブル
  let rows = sorted;
  if (filter === 'A')        rows = sorted.filter(t => t.abc === 'A' && !t.abcMoving);
  else if (filter === 'B')   rows = sorted.filter(t => t.abc === 'B');
  else if (filter === 'C')   rows = sorted.filter(t => t.abc === 'C' && !t.abcMoving);
  else if (filter === 'C-moving') rows = sorted.filter(t => t.abcMoving);

  document.getElementById('longtail-table').innerHTML = buildTable(
    ['分類', '書名', 'ジャンル', '期間売上', '直近7日平均', '現在庫', '在庫残日数', '緊急度'],
    rows.map(t => {
      const targetDays = parseInt(document.getElementById('target-days').value) || CFG.targetDays;
      const urg = calcUrgency(t, targetDays);
      const days = calcDaysOfStock(t.currentInventory, t.recentDailyAvg);
      return [
        abcBadge(t),
        `<span title="${esc(t.isbn)}">${esc(t.title)}</span>`,
        esc(t.genre),
        t.totalSales + '冊',
        t.recentDailyAvg.toFixed(2) + '冊',
        t.currentInventory + '冊',
        stockBarHTML(days),
        urgencyBadge(urg),
      ];
    })
  );
}

/* ==================== 描画：動き出し検知 ==================== */
function renderMovement() {
  const targetDays = parseInt(document.getElementById('target-days').value) || CFG.targetDays;
  const moving = state.titles
    .filter(t => t.cusum.isMoving)
    .map(t => ({ t, urg: calcUrgency(t, targetDays), days: calcDaysOfStock(t.currentInventory, t.recentDailyAvg) }))
    .sort((a, b) => a.days - b.days);

  document.getElementById('movement-count').textContent = moving.length;

  if (!moving.length) {
    document.getElementById('movement-alerts').innerHTML =
      '<div class="no-alerts">&#10003; 現在、統計的に有意な動き出しは検出されていません</div>';
    return;
  }

  const critical = moving.filter(m => m.urg.level === 'critical');
  const high     = moving.filter(m => m.urg.level === 'high');
  const medium   = moving.filter(m => m.urg.level === 'medium');

  const sections = [
    { title: `🚨 緊急手配（在庫${CFG.urgentDays}日以内）`, items: critical, level: 'critical' },
    { title: `⚠️ 要手配（在庫${CFG.warningDays}日以内）`,  items: high,     level: 'high'     },
    { title: `👀 注視（動き出し確認中）`,                   items: medium,   level: 'medium'   },
  ].filter(s => s.items.length);

  document.getElementById('movement-alerts').innerHTML = sections.map(sec => `
    <div class="alert-section">
      <div class="alert-section-title">${sec.title}（${sec.items.length}件）</div>
      <div class="alert-grid">
        ${sec.items.map(({ t, urg, days }) => renderAlertCard(t, urg, days, targetDays)).join('')}
      </div>
    </div>
  `).join('');
}

function renderAlertCard(t, urg, days, targetDays) {
  const qty   = calcOrderQty(t.currentInventory, t.recentDailyAvg, targetDays);
  const ratio = t.cusum.baselineAvg > 0.01
    ? (t.cusum.recentAvg / t.cusum.baselineAvg).toFixed(1)
    : '∞';
  const daysLabel  = isFinite(days) ? days.toFixed(1) : '∞';
  const daysCls    = days <= CFG.urgentDays ? 'crit' : days <= CFG.warningDays ? 'warn' : 'ok';
  const salesSlice = t.dailySales.slice(-(CFG.recentDays + CFG.baselineDays));
  const spark      = mkSVGSparkline(salesSlice, 180, 36);

  return `<div class="alert-card ${urg.level}">
    <div class="alert-card-header">
      <div>
        <div class="alert-title">${esc(t.title)}</div>
        <div class="alert-isbn">ISBN: ${esc(t.isbn)}</div>
      </div>
      ${urgencyBadge(urg)}
    </div>
    <div class="alert-metrics">
      <div class="am-item">
        <div class="am-val ${daysCls}">${daysLabel}</div>
        <div class="am-label">残在庫日数</div>
      </div>
      <div class="am-item">
        <div class="am-val">${t.currentInventory}</div>
        <div class="am-label">現在庫（冊）</div>
      </div>
      <div class="am-item">
        <div class="am-val" style="color:var(--blue)">${ratio}x</div>
        <div class="am-label">需要倍率</div>
      </div>
    </div>
    <div class="alert-spark">
      <div class="spark-label">売上推移（点線=ベースライン平均、直近${CFG.recentDays}日強調）</div>
      ${spark}
    </div>
    <div class="alert-footer">
      <div>
        <span class="alert-order ${urg.level === 'critical' ? 'crit' : 'warn'}">
          推奨発注: <strong>${qty > 0 ? qty + '冊' : '—'}</strong>
        </span>
        <div style="font-size:11px;color:var(--gray-400);margin-top:2px">
          直近平均 ${t.cusum.recentAvg.toFixed(2)} vs ベース ${t.cusum.baselineAvg.toFixed(2)} 冊/日
        </div>
      </div>
      <div class="alert-genre">${esc(t.genre)}</div>
    </div>
  </div>`;
}

/* ==================== 描画：在庫評価一覧 ==================== */
function renderEvaluation() {
  const targetDays = parseInt(document.getElementById('target-days').value) || CFG.targetDays;
  const search     = (document.getElementById('search-box').value || '').toLowerCase();
  const genreVal   = document.getElementById('genre-select').value;
  const sortKey    = document.getElementById('sort-select').value;

  // ジャンル選択肢更新
  const genres = [...new Set(state.titles.map(t => t.genre))].sort();
  const genreSel = document.getElementById('genre-select');
  if (genreSel.options.length <= 1) {
    genres.forEach(g => {
      const o = document.createElement('option');
      o.value = g; o.textContent = g;
      genreSel.appendChild(o);
    });
  }

  let rows = state.titles
    .map(t => ({ t, urg: calcUrgency(t, targetDays), days: calcDaysOfStock(t.currentInventory, t.recentDailyAvg) }))
    .filter(({ t }) => {
      if (search   && !t.title.toLowerCase().includes(search) && !t.isbn.includes(search)) return false;
      if (genreVal && t.genre !== genreVal) return false;
      return true;
    });

  // ソート
  if (sortKey === 'urgency')    rows.sort((a, b) => b.urg.score - a.urg.score);
  if (sortKey === 'sales-desc') rows.sort((a, b) => b.t.totalSales - a.t.totalSales);
  if (sortKey === 'turnover')   rows.sort((a, b) => b.t.monthlyTurnover - a.t.monthlyTurnover);
  if (sortKey === 'stock-asc')  rows.sort((a, b) => a.days - b.days);
  if (sortKey === 'dead')       rows.sort((a, b) => (b.t.deadStock ? 1 : 0) - (a.t.deadStock ? 1 : 0));

  document.getElementById('eval-table').innerHTML = buildTable(
    ['緊急度', '分類', '書名', 'ジャンル', '期間売上', '回転率/月', '在庫残日数', '直近7日平均', 'CUSUMスコア', '発注推奨'],
    rows.map(({ t, urg, days }) => {
      const qty = calcOrderQty(t.currentInventory, t.recentDailyAvg, targetDays);
      return [
        urgencyBadge(urg),
        abcBadge(t),
        `<span title="${esc(t.isbn)}">${esc(t.title)}</span>`,
        esc(t.genre),
        t.totalSales + '冊',
        isFinite(t.monthlyTurnover) ? t.monthlyTurnover.toFixed(1) + '回' : '—',
        stockBarHTML(days),
        t.recentDailyAvg.toFixed(2) + '冊',
        t.cusum.score.toFixed(2),
        qty > 0 ? `<span style="color:var(--red);font-weight:700">${qty}冊</span>` : '—',
      ];
    })
  );
}

/* ==================== テーブルビルダー ==================== */
function buildTable(headers, rows) {
  const thead = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
  const tbody = rows.length
    ? `<tbody>${rows.map(cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`
    : `<tbody><tr><td colspan="${headers.length}" style="text-align:center;color:var(--gray-400);padding:32px">データなし</td></tr></tbody>`;
  return `<table>${thead}${tbody}</table>`;
}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ==================== 全描画 ==================== */
function renderAll() {
  document.getElementById('empty-state').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  renderDashboard();
  renderLongtail();
  renderMovement();
  renderEvaluation();
}

/* ==================== タブ切り替え ==================== */
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('hidden', p.id !== `panel-${name}`));
}

/* ==================== CSVハンドラ ==================== */
function handleFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const rows = parseCSV(e.target.result);
    if (!rows.length) { alert('CSVのパースに失敗しました。フォーマットをご確認ください。'); return; }
    const targetDays = parseInt(document.getElementById('target-days').value) || CFG.targetDays;
    processData(rows, targetDays);
  };
  reader.readAsText(file, 'UTF-8');
}

/* ==================== テンプレートDL ==================== */
function downloadTemplate() {
  const csv = [
    'isbn,title,genre,date,sales,inventory,price',
    '9784001234,書名A,文芸,2026-04-01,2,15,1650',
    '9784001234,書名A,文芸,2026-04-02,3,12,1650',
    '9784001235,書名B,ビジネス,2026-04-01,0,5,1760',
    '9784001235,書名B,ビジネス,2026-04-02,1,4,1760',
  ].join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = 'inventory_template.csv';
  a.click();
}

/* ==================== サンプルデータ生成 ==================== */
function seededRand(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}

function generateSampleData() {
  const rand = seededRand(20260524);
  const ri = (lo, hi) => Math.floor(rand() * (hi - lo + 1)) + lo;
  const rnd = () => rand();

  const days = 60;
  const endDate = new Date('2026-05-24');

  const masterTitles = [
    // ─ A: 主力（5タイトル）─
    { isbn:'9784001001', title:'話題の新刊：未来の働き方改革', genre:'ビジネス',  price:1760, type:'head' },
    { isbn:'9784001002', title:'直木賞受賞作 夜明けの岸辺',   genre:'文芸',     price:1870, type:'head' },
    { isbn:'9784001003', title:'人気コミック最新刊（20巻）',   genre:'コミック',  price:748,  type:'head' },
    { isbn:'9784001004', title:'ベストセラー実用書 腸活革命',  genre:'実用・教養', price:1430, type:'head' },
    { isbn:'9784001005', title:'長寿文庫シリーズ最終巻',       genre:'文庫',      price:924,  type:'head' },
    // ─ B: 準主力（10タイトル）─
    { isbn:'9784002001', title:'DX推進のための組織論',         genre:'ビジネス',  price:1540, type:'body' },
    { isbn:'9784002002', title:'静かな海峡（上）',              genre:'文芸',     price:1650, type:'body' },
    { isbn:'9784002003', title:'新シリーズコミック（1巻）',    genre:'コミック',  price:748,  type:'body' },
    { isbn:'9784002004', title:'おうちで本格フランス料理',      genre:'実用・教養', price:1320, type:'body' },
    { isbn:'9784002005', title:'文庫名作復刊 銀河鉄道の旅',   genre:'文庫',      price:880,  type:'body' },
    { isbn:'9784002006', title:'ネゴシエーション完全講座',     genre:'ビジネス',  price:1650, type:'body' },
    { isbn:'9784002007', title:'江戸幕府の終焉（下）',         genre:'文芸',     price:1980, type:'body' },
    { isbn:'9784002008', title:'睡眠の科学 最新研究',          genre:'実用・教養', price:1210, type:'body' },
    { isbn:'9784002009', title:'魔法少女コミック完結巻',        genre:'コミック',  price:748,  type:'body' },
    { isbn:'9784002010', title:'文庫推理傑作選 Vol.7',         genre:'文庫',      price:814,  type:'body' },
    // ─ C：動き出し（10タイトル）← ここが最重要 ─
    { isbn:'9784003001', title:'SNSで突然バズった絵本',             genre:'実用・教養', price:1650, type:'awakening', awakeDay:45 },
    { isbn:'9784003002', title:'TVドラマ原作文庫',                  genre:'文庫',      price:770,  type:'awakening', awakeDay:48 },
    { isbn:'9784003003', title:'インフルエンサー推薦ビジネス書',    genre:'ビジネス',  price:1760, type:'awakening', awakeDay:50 },
    { isbn:'9784003004', title:'書評誌掲載の短編集',                genre:'文芸',     price:1540, type:'awakening', awakeDay:42 },
    { isbn:'9784003005', title:'映画公開で再注目のコミック既刊',    genre:'コミック',  price:748,  type:'awakening', awakeDay:52 },
    { isbn:'9784003006', title:'受賞後に急注目された文庫',          genre:'文庫',      price:880,  type:'awakening', awakeDay:46 },
    { isbn:'9784003007', title:'YouTuberが紹介した資産形成本',      genre:'ビジネス',  price:1650, type:'awakening', awakeDay:53 },
    { isbn:'9784003008', title:'映画化決定の直木賞作品',            genre:'文芸',     price:1430, type:'awakening', awakeDay:44 },
    { isbn:'9784003009', title:'人気ドラマのノベライズ',            genre:'文芸',     price:1320, type:'awakening', awakeDay:55 },
    { isbn:'9784003010', title:'ミシュラン掲載シェフのレシピ本',   genre:'実用・教養', price:1540, type:'awakening', awakeDay:51 },
    // ─ C：死に筋（5タイトル）─
    { isbn:'9784004001', title:'旧版実用書（改訂版発売済）',  genre:'実用・教養', price:1320, type:'dead' },
    { isbn:'9784004002', title:'流行の去ったビジネス書',      genre:'ビジネス',  price:1540, type:'dead' },
    { isbn:'9784004003', title:'季節外れのカレンダー本',      genre:'実用・教養', price:1210, type:'dead' },
    { isbn:'9784004004', title:'品切れ再版された旧作',        genre:'文芸',     price:1650, type:'dead' },
    { isbn:'9784004005', title:'大量入荷したが動かないコミック',genre:'コミック', price:748,  type:'dead', initStock:25 },
    // ─ C：ロングテール（その他 20タイトル）─
    ...Array.from({ length: 20 }, (_, i) => ({
      isbn: `978400500${String(i+1).padStart(2,'0')}`,
      title: `テールタイトル${String(i+1).padStart(2,'0')}`,
      genre: ['文芸','ビジネス','コミック','実用・教養','文庫'][i % 5],
      price: [1650,1760,748,1320,880][i % 5],
      type: 'tail',
    })),
  ];

  const rows = [];
  masterTitles.forEach(m => {
    let inv = m.initStock ?? (
      m.type === 'head'      ? ri(60,100) :
      m.type === 'body'      ? ri(10, 25) :
      m.type === 'awakening' ? ri(2,   5) :
      m.type === 'dead'      ? ri(5,  15) : ri(0, 3)
    );

    for (let d = 0; d < days; d++) {
      const date = new Date(endDate);
      date.setDate(date.getDate() - (days - 1 - d));
      const dateStr = date.toISOString().slice(0,10);

      let demand = 0;
      switch (m.type) {
        case 'head':
          demand = ri(5, 22) + (d > 50 ? ri(0, 5) : 0);
          break;
        case 'body':
          demand = rnd() < 0.7 ? ri(1, 7) : 0;
          break;
        case 'awakening':
          demand = d < m.awakeDay
            ? (rnd() < 0.12 ? 1 : 0)
            : ri(2, 6);
          break;
        case 'dead':
          demand = 0;
          break;
        case 'tail':
          demand = rnd() < 0.18 ? 1 : 0;
          break;
      }

      const sales = Math.min(demand, inv);
      inv -= sales;

      // 補充（主力・準主力のみ）
      if (m.type === 'head' && inv < 15) inv += ri(30, 50);
      if (m.type === 'body' && inv < 3)  inv += ri(10, 18);

      rows.push({
        isbn: m.isbn, title: m.title, genre: m.genre,
        date: dateStr, sales, inventory: inv, price: m.price,
      });
    }
  });

  return rows;
}

/* ==================== 初期化 ==================== */
document.addEventListener('DOMContentLoaded', () => {
  // ファイル入力
  ['csv-file', 'csv-file2'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', e => handleFile(e.target.files[0]));
  });

  // サンプルデータ
  ['btn-sample', 'btn-sample2'].forEach(id => {
    document.getElementById(id)?.addEventListener('click', () => {
      processData(generateSampleData(), CFG.targetDays);
    });
  });

  // テンプレDL
  document.getElementById('btn-template')?.addEventListener('click', downloadTemplate);

  // タブ
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ロングテールフィルター
  document.getElementById('abc-filters')?.addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    document.querySelectorAll('#abc-filters .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    renderLongtail(chip.dataset.abc);
  });

  // 評価一覧: 検索・フィルター・ソート
  ['search-box', 'genre-select', 'sort-select'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderEvaluation);
  });

  // 目標在庫日数変更 → 動き出し + 評価を再描画
  document.getElementById('target-days')?.addEventListener('change', () => {
    if (!state.titles.length) return;
    renderMovement();
    renderEvaluation();
    renderDashboard();
  });
});
