/* Token Radar v5 dashboard: renders from window.RADAR (data.js), no network, file:// safe. */
(function () {
'use strict';
var R = window.RADAR, rows = R.rows, live = R.live, cov = R.coverage, V = R.validation;
var $ = function (id) { return document.getElementById(id); };
var $$ = function (sel) { return document.querySelectorAll(sel); };
var esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
};
var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
function money(n) {
  if (n == null || !isFinite(n)) return '—';
  var a = Math.abs(n);
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + Math.round(n).toLocaleString('en-US');
}
var full = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
var pct = function (n) { return n == null ? '—' : (n > 0 ? '+' : '') + n.toFixed(1) + '%'; };
var age = function (d) { return d == null ? '—' : d >= 730 ? (d / 365).toFixed(1) + 'y' : d + 'd'; };
function kv(pairs) {
  return '<table class="kv">' + pairs.map(function (p) {
    return '<tr' + (p[2] ? ' class="' + p[2] + '"' : '') + '><td>' + p[0] + '</td><td>' + p[1] + '</td></tr>';
  }).join('') + '</table>';
}
function mt(head, body) {
  return '<table class="mtable"><thead><tr>' + head.map(function (h) {
    return '<th' + (h[1] ? ' class="num"' : '') + '>' + h[0] + '</th>';
  }).join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
}
function tr(cells, cls) {
  return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (c, i) {
    return '<td' + (i > 0 ? ' class="num"' : '') + '>' + c + '</td>';
  }).join('') + '</tr>';
}
var W = { gw: 0.5, mr: 0.4, ls: 1 };
function scored(r) {
  var gm = 1 + (clamp(r.growth_pct || 0, -60, 120) / 100) * W.gw;
  var mm = 0.6 + (Math.min(Math.max(r.age_days == null ? 365 : r.age_days, 0), 1095) / 1095) * W.mr;
  var lm = 1 + (r.launch_factor - 1) * W.ls;
  return Math.max(1, Math.round(r.tvl_usd * r.multiple * gm * mm * lm));
}
var sandboxOn = function () { return W.gw !== 0.5 || W.mr !== 0.4 || W.ls !== 1; };
var evOf = function (r) { return r.farm_total.ev_usd; };
var evPerDollar = function (r) { return evOf(r) / (r.farm_total.capital_usd + r.farm_total.gas_usd); };
var bySlug = {};
rows.forEach(function (r) { bySlug[r.slug] = r; });
var state = { view: 'board', q: '', cat: '', chain: '', watch: false, sort: 'rank', dir: 1,
  pins: [], cmp: [], detail: null, detailTab: 'model', checked: {} };
$('meta').innerHTML = 'Snapshot <b>' + esc(R.as_of) + '</b> · Model <b>' + esc(R.model_version) + '</b>';
$('lede').textContent = cov.ranked + ' of ' + cov.pre_token + ' pre-token protocols can actually be farmed — watchlist ' +
  cov.watchlist_covered + '/' + cov.watchlist + ' covered, each with costed farm plan + EV. ' +
  cov.set_aside_infrastructure + ' infrastructure set aside; ' +
  cov.live_token + ' already trade. Fitted value: log(mcap) on log(TVL), ' +
  R.comparables + ' comparables + category/growth/age/launch.';
$('facts').innerHTML = [
  ['Ranked', cov.ranked], ['Watchlist', cov.watchlist_covered + '/' + cov.watchlist],
  ['Pre-token', cov.pre_token], ['Set aside', cov.set_aside_infrastructure],
  ['Live-token', cov.live_token], ['Comparables', R.comparables]
].map(function (f) { return '<div class="fact"><b>' + f[1] + '</b><span>' + f[0] + '</span></div>'; }).join('');
$('howto').innerHTML = '<b>How to read:</b> implied = TVL × fitted multiple × growth × maturity × launch. Multiple fitted: log(mcap) on log(TVL), slope ' +
  R.regression.slope.toFixed(3) + ', over ' + R.comparables + ' comparables. Held-out median error: regression <b>' + V.regression.pooled_med_ape_pct + '%</b>, shrinkage ' +
  V.shrink.pooled_med_ape_pct + '%, flat ' + V.flat.pooled_med_ape_pct + '%. Bands: 200-draw bootstrap. <b>Ctrl+K</b> jumps anywhere.';
$('caption').textContent = 'Ranked ' + cov.ranked + ' of ' + cov.pre_token + ' pre-token · watchlist ' + cov.watchlist_covered + '/' + cov.watchlist + ' · ' + cov.set_aside_infrastructure + ' infrastructure set aside · snapshot ' + R.as_of + ' · ' + R.model_version + ' · k-fold error ' + V.regression.pooled_med_ape_pct + '% vs shrinkage ' + V.shrink.pooled_med_ape_pct + '% / flat ' + V.flat.pooled_med_ape_pct + '%';
$('boardFoot').textContent = 'Range = middle half of fit. EV assumes farmers split ' +
  Math.round(R.ev_assumptions.farmers_share * 100) + '% of the launch across ' +
  R.ev_assumptions.wallets.toLocaleString('en-US') + ' wallets. Click a row: breakdown + farm plan. ⚑ pin, ⇄ compare.';
$('foot').textContent = 'Token Radar v5 · model ' + R.model_version + ' · snapshot ' + R.as_of +
  '. Estimates, not promises. Check the protocol’s page before depositing; never pay to claim.';
var cats = Array.from(new Set(rows.map(function (r) { return r.category || '(none)'; }))).sort();
var chains = Array.from(new Set(rows.flatMap(function (r) { return r.chains; }))).sort();
$('cat').innerHTML = '<option value="">All categories</option>' +
  cats.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
$('chain').innerHTML = '<option value="">All chains</option>' +
  chains.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
$('q').addEventListener('input', function () { state.q = $('q').value.trim().toLowerCase(); renderRows(); });
$('cat').addEventListener('change', function () { state.cat = $('cat').value; renderRows(); });
$('chain').addEventListener('change', function () { state.chain = $('chain').value; renderRows(); });
$('watch').addEventListener('change', function () { state.watch = $('watch').checked; renderRows(); });
function filtered() {
  return rows.filter(function (r) {
    if (state.watch && !r.watch) return false;
    if (state.cat && (r.category || '(none)') !== state.cat) return false;
    if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
    if (state.q && (r.name + ' ' + r.slug).toLowerCase().indexOf(state.q) < 0) return false;
    return true;
  });
}
function sortValue(r, k) {
  if (k === 'band') return r.rank_high - r.rank_low;
  if (k === 'ev') return evOf(r);
  if (k === 'implied_value_usd') return scored(r);
  if (k === 'name' || k === 'category' || k === 'chains') return String(r[k] || '').toLowerCase();
  return r[k] == null ? -Infinity : r[k];
}
function sorted(list) {
  return list.slice().sort(function (a, b) {
    var va = sortValue(a, state.sort), vb = sortValue(b, state.sort);
    return va < vb ? -state.dir : va > vb ? state.dir : a.rank - b.rank;
  });
}
function renderRows() {
  var maxImp = Math.max.apply(null, rows.map(scored));
  $('rows').innerHTML = sorted(filtered()).map(function (r) {
    var val = scored(r);
    return '<tr data-slug="' + esc(r.slug) + '" tabindex="0" class="' + (r.rank <= 3 ? 'top3' : '') + '">' +
      '<td class="rank">' + r.rank + '</td>' +
      '<td><span class="pname">' + esc(r.name) + '</span>' +
        (r.watch ? ' <span class="watchtag">watchlist</span>' : '') +
        '<span class="pslug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td class="chain">' + esc(r.chains.slice(0, 2).join(', ') || '—') +
        (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : '') + '">' + pct(r.change_7d) + '</td>' +
      '<td class="num">' + age(r.age_days) + '</td>' +
      '<td class="num">' + r.multiple.toFixed(3) + '</td>' +
      '<td class="num">' + r.launch_factor.toFixed(2) + '</td>' +
      '<td class="num"><span class="val">' + money(val) + '</span>' +
        '<span class="valrange">' + money(r.value_low_usd) + ' – ' + money(r.value_high_usd) + '</span>' +
        '<span class="valbar"><i style="width:' + Math.max(1.5, Math.sqrt(val / maxImp) * 100).toFixed(1) + '%"></i></span></td>' +
      '<td class="num ev">' + money(evOf(r)) + '</td>' +
      '<td><span class="band">' + r.rank_low + '–' + r.rank_high + '</span></td>' +
      '<td class="rowbtns"><button class="iconbtn" data-act="detail" data-slug="' + esc(r.slug) + '">Detail</button>' +
        '<button class="iconbtn' + (state.pins.indexOf(r.slug) >= 0 ? ' on' : '') + '" data-act="pin" data-slug="' +
        esc(r.slug) + '" title="Pin to shortlist">⚑</button>' +
        '<button class="iconbtn' + (state.cmp.indexOf(r.slug) >= 0 ? ' on' : '') + '" data-act="cmp" data-slug="' +
        esc(r.slug) + '" title="Add to comparison">⇄</button></td></tr>';
  }).join('') || '<tr><td colspan="13" class="fine" style="padding:18px">No protocol matches those filters.</td></tr>';
  $$('#board th[data-k]').forEach(function (th) {
    th.classList.toggle('sorted', th.getAttribute('data-k') === state.sort);
  });
}
$$('#board th[data-k]').forEach(function (th) {
  function go() {
    var k = th.getAttribute('data-k');
    if (state.sort === k) state.dir = -state.dir;
    else { state.sort = k; state.dir = (k === 'name' || k === 'category' || k === 'rank') ? 1 : -1; }
    renderRows();
  }
  th.addEventListener('click', go);
  th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
$('rows').addEventListener('click', function (e) {
  var btn = e.target.closest('[data-act]');
  if (btn) {
    e.stopPropagation();
    var slug = btn.getAttribute('data-slug'), act = btn.getAttribute('data-act');
    if (act === 'pin') togglePin(slug);
    else if (act === 'cmp') toggleCmp(slug);
    else openDetail(slug, 'model');
    return;
  }
  var trEl = e.target.closest('tr[data-slug]');
  if (trEl) openDetail(trEl.getAttribute('data-slug'), 'model');
});
$('rows').addEventListener('keydown', function (e) {
  var trEl = e.target.closest('tr[data-slug]');
  if (trEl && e.key === 'Enter') openDetail(trEl.getAttribute('data-slug'), 'model');
});
function togglePin(slug) {
  var i = state.pins.indexOf(slug);
  if (i >= 0) state.pins.splice(i, 1);
  else if (state.pins.length < 6) state.pins.push(slug);
  renderPins(); renderRows(); writeHash();
}
function toggleCmp(slug) {
  var i = state.cmp.indexOf(slug);
  if (i >= 0) state.cmp.splice(i, 1);
  else if (state.cmp.length < 4) state.cmp.push(slug);
  renderCompare(); renderRows();
}
function renderPins() {
  $('pinned').hidden = state.pins.length === 0;
  $('pinList').innerHTML = state.pins.map(function (s) {
    var r = bySlug[s];
    return r ? '<button class="pin" data-slug="' + esc(s) + '">#' + r.rank + ' ' + esc(r.name) +
      ' · <b>' + money(r.implied_value_usd) + '</b> · EV ' + money(evOf(r)) + '</button>' : '';
  }).join('');
}
$('pinList').addEventListener('click', function (e) {
  var b = e.target.closest('[data-slug]');
  if (b) openDetail(b.getAttribute('data-slug'), 'model');
});
$('pickList').innerHTML = rows.slice(0, 10).map(function (r) {
  var why = money(r.tvl_usd) + ' TVL at a fitted ' + r.multiple.toFixed(3) + '× multiple · ' +
    Math.round(r.launch_prob * 100) + '% category launch rate' +
    (r.growth_pct > 5 ? ' · growing ' + pct(r.growth_pct) + ' this week' : '') +
    ' · farm EV ' + money(evOf(r)) + ' on ' + full(r.farm_total.capital_usd) +
    ' capital · rank band ' + r.rank_low + '–' + r.rank_high + '.';
  return '<li><button class="pick" data-slug="' + esc(r.slug) + '">' +
    '<span class="pr">#' + r.rank + (r.watch ? ' · WATCHLIST' : '') + '</span>' +
    '<div class="pn">' + esc(r.name) + '</div>' +
    '<div class="pv">' + money(r.implied_value_usd) + ' implied · ' + money(r.value_low_usd) + '–' +
    money(r.value_high_usd) + ' range</div><div class="pw">' + esc(why) + '</div></button></li>';
}).join('');
$('pickList').addEventListener('click', function (e) {
  var b = e.target.closest('[data-slug]');
  if (b) openDetail(b.getAttribute('data-slug'), 'farm');
});
function renderCompare() {
  var sel = state.cmp.map(function (s) { return bySlug[s]; }).filter(Boolean);
  $('compare').hidden = sel.length < 2;
  if (sel.length < 2) return;
  $('cmpTitle').textContent = sel.map(function (r) { return r.name; }).join(' vs ');
  $('cmpBody').innerHTML = '<div class="cmpgrid">' + sel.map(function (r) {
    return '<div class="cmpcard"><h3>#' + r.rank + ' · ' + esc(r.category || '') + '</h3><h2>' + esc(r.name) + '</h2>' +
      kv([['Implied value', full(r.implied_value_usd)],
        ['Value range', money(r.value_low_usd) + ' – ' + money(r.value_high_usd)],
        ['TVL', money(r.tvl_usd)], ['Fitted multiple', r.multiple.toFixed(3) + '×'],
        ['Launch factor / chance', r.launch_factor.toFixed(2) + ' / ' + Math.round(r.launch_prob * 100) + '%'],
        ['Farm EV', full(evOf(r))],
        ['Capital + gas', full(r.farm_total.capital_usd) + ' + ' + full(r.farm_total.gas_usd)],
        ['Hold', r.farm_total.hold_days + ' days'],
        ['Rank band', r.rank_low + '–' + r.rank_high]]) + '</div>';
  }).join('') + '</div>';
}
$('cmpClear').addEventListener('click', function () { state.cmp = []; renderRows(); renderCompare(); });
$('csv').addEventListener('click', function () {
  var head = 'rank,slug,name,category,tvl_usd,change_7d,age_days,multiple,launch_factor,launch_prob,' +
    'implied_value_usd,value_low_usd,value_high_usd,farm_ev_usd,capital_usd,gas_usd,hold_days,rank_low,rank_high';
  var lines = sorted(filtered()).map(function (r) {
    return [r.rank, r.slug, '"' + r.name.replace(/"/g, '""') + '"', '"' + (r.category || '') + '"', r.tvl_usd,
      r.change_7d == null ? '' : r.change_7d, r.age_days == null ? '' : r.age_days, r.multiple,
      r.launch_factor, r.launch_prob, scored(r), r.value_low_usd, r.value_high_usd, evOf(r),
      r.farm_total.capital_usd, r.farm_total.gas_usd, r.farm_total.hold_days, r.rank_low, r.rank_high].join(',');
  });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([head + '\n' + lines.join('\n') + '\n'], { type: 'text/csv' }));
  a.download = 'token-radar-board.csv';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('sandboxBtn').addEventListener('click', function () {
  $('sandbox').hidden = !$('sandbox').hidden;
  $('sandboxBtn').setAttribute('aria-expanded', String(!$('sandbox').hidden));
  writeHash();
});
function bindSlider(id, out, key) {
  $(id).addEventListener('input', function () {
    W[key] = parseFloat($(id).value);
    $(out).textContent = W[key].toFixed(2);
    $('sandboxNote').textContent = sandboxOn()
      ? 'Sandbox active — board re-scored live.' : '';
    renderRows();
  });
}
[['s-gw','o-gw','gw'],['s-mr','o-mr','mr'],['s-ls','o-ls','ls']].forEach(function (b) { bindSlider(b[0], b[1], b[2]); });
$('sandboxReset').addEventListener('click', function () {
  W = { gw: 0.5, mr: 0.4, ls: 1 };
  $('s-gw').value = 0.5; $('s-mr').value = 0.4; $('s-ls').value = 1;
  $('o-gw').textContent = '0.50'; $('o-mr').textContent = '0.40'; $('o-ls').textContent = '1.00';
  $('sandboxNote').textContent = '';
  renderRows();
});
function openDetail(slug, tab) {
  if (!bySlug[slug]) return;
  state.detail = slug;
  state.detailTab = tab || 'model';
  renderDetail();
  $('slideover').hidden = false;
  $('backdrop').hidden = false;
  writeHash();
}
function closeDetail() {
  state.detail = null;
  $('slideover').hidden = true;
  $('backdrop').hidden = true;
  writeHash();
}
$('soClose').addEventListener('click', closeDetail);
$('backdrop').addEventListener('click', closeDetail);
$$('.so-tab').forEach(function (b) {
  b.addEventListener('click', function () {
    state.detailTab = b.getAttribute('data-tab');
    renderDetail(); writeHash();
  });
});
function evCallout(r, extra) {
  var t = r.farm_total;
  return '<div class="callout"><div class="big">Expected value ≈ ' + full(t.ev_usd) + '</div>' +
    '<p class="fine" style="margin:4px 0 0">Launch chance ' + Math.round(t.ev_launch_prob * 100) + '% × ' +
    (t.ev_share * 100).toFixed(4) + '% share × ' + money(r.implied_value_usd) + ' implied, against ' +
    full(t.gas_usd) + ' gas + ' + full(t.capital_usd) + ' capital, ' + t.hold_days +
    'd hold. ' + extra + '</p></div>';
}
function renderDetail() {
  var r = bySlug[state.detail];
  if (!r) return;
  $$('.so-tab').forEach(function (b) {
    b.classList.toggle('on', b.getAttribute('data-tab') === state.detailTab);
  });
  $('soKicker').textContent = 'Rank #' + r.rank + (r.watch ? ' · watchlist' : '') +
    ' · rank band ' + r.rank_low + '–' + r.rank_high;
  $('soTitle').textContent = r.name;
  $('soSub').textContent = r.slug + ' · ' + (r.category || 'uncategorised') + ' · ' +
    (r.chains.join(', ') || 'chain not recorded') + ' · ' + age(r.age_days) + ' old';
  var t = r.farm_total;
  if (state.detailTab === 'farm') {
    $('soBody').innerHTML = evCallout(r, 'Estimate, never a promise.') +
      '<h3>Farm plan — tick each step off</h3>' +
      r.farm_steps.map(function (s, i) {
        var key = r.slug + ':' + i, done = !!state.checked[key];
        return '<label class="check' + (done ? ' done' : '') + '"><input type="checkbox" data-check="' +
          esc(key) + '"' + (done ? ' checked' : '') + '><span><b>Step ' + (i + 1) + '.</b> ' + esc(s) + '</span></label>';
      }).join('') +
      '<h3 style="margin-top:18px">Plan total</h3>' +
      kv([['Capital', full(t.capital_usd)], ['Gas (plan)', full(t.gas_usd)],
        ['Active time', t.active_min + ' minutes over ' + t.weeks + ' weeks'],
        ['Hold', t.hold_days + ' days'],
        ['Expected value', full(t.ev_usd), 'hl'],
        ['EV per dollar', evPerDollar(r).toFixed(2) + '×']]) +
      '<h3 style="margin-top:18px">Log line for your tracker</h3><div class="logtpl">' +
      esc(r.slug + ' | start ____-__-__ | wallet 0x… | capital $' + t.capital_usd + ' | gas $' + t.gas_usd +
        ' | hold ' + t.hold_days + 'd | weekly action ×' + t.weeks + ' | EV ' + full(t.ev_usd) +
        ' | exit ____-__-__') + '</div>';
    $('soBody').querySelectorAll('[data-check]').forEach(function (box) {
      box.addEventListener('change', function () {
        state.checked[box.getAttribute('data-check')] = box.checked;
        box.closest('.check').classList.toggle('done', box.checked);
      });
    });
  } else if (state.detailTab === 'compare') {
    var peers = rows.filter(function (x) { return x.category === r.category && x.slug !== r.slug; }).slice(0, 4);
    $('soBody').innerHTML = '<p class="fine">Closest peers in ' + esc(r.category || 'its category') +
      '. Add any of them to the board comparison with ⇄.</p>' +
      mt([['#'], ['Protocol'], ['Implied', 1], ['Multiple', 1], ['EV', 1]],
        [r].concat(peers).sort(function (a, b) { return a.rank - b.rank; }).map(function (x) {
          return tr([x.rank, esc(x.name), money(x.implied_value_usd), x.multiple.toFixed(3) + '×', money(evOf(x))],
            x.slug === r.slug ? 'win' : '');
        }).join('')) +
      '<p class="fine" style="margin-top:12px">Rank band ' + r.rank_low + '–' + r.rank_high +
      ' over 200 bootstrap refits: the model itself is this unsure about the exact rank, which is why the ' +
      'board shows the band next to every row.</p>';
  } else {
    $('soBody').innerHTML = '<h3>Model breakdown — ' + esc(R.model_version) + '</h3>' +
      kv([['TVL', full(r.tvl_usd)],
        ['Fitted multiple', r.multiple.toFixed(4) + ' · ' + r.comparables + ' comparable' +
          (r.comparables === 1 ? '' : 's') + ' in ' + esc(r.category || 'category')],
        ['Category effect', (r.cat_effect >= 0 ? '+' : '') + r.cat_effect.toFixed(3) + ' in log space'],
        ['Growth ' + pct(r.growth_pct) + ' → multiplier', '× ' + r.growth_multiplier.toFixed(4)],
        ['Maturity (' + age(r.age_days) + ') → multiplier', '× ' + r.maturity_multiplier.toFixed(4)],
        ['If it launches', full(r.if_launches_usd)],
        ['Launch factor (chance ' + Math.round(r.launch_prob * 100) + '%)', '× ' + r.launch_factor.toFixed(3)],
        ['Implied value', full(r.implied_value_usd), 'hl'],
        ['Value range', money(r.value_low_usd) + ' – ' + money(r.value_high_usd)],
        ['Rank band', '#' + r.rank_low + ' – #' + r.rank_high]]) +
      '<p class="fine" style="margin-top:12px">Multiple = exp(' + R.regression.intercept.toFixed(3) + ' + (' +
      R.regression.slope.toFixed(3) + ' − 1) × log(TVL) + category effect ' +
      (r.cat_effect >= 0 ? '+' : '') + r.cat_effect.toFixed(3) + '). Held-out median error ' +
      V.regression.pooled_med_ape_pct + '% (5-fold pooled) vs ' + V.shrink.pooled_med_ape_pct +
      '% for the shrinkage rule.</p>' + evCallout(r, 'Farm plan tab: costed steps.');
  }
}
function renderFarm() {
  var byEv = rows.slice().sort(function (a, b) { return evPerDollar(b) - evPerDollar(a); });
  var portfolio = [], spent = 0;
  for (var i = 0; i < byEv.length && portfolio.length < 6; i++) {
    var cost = byEv[i].farm_total.capital_usd + byEv[i].farm_total.gas_usd;
    if (spent + cost <= 1000) { portfolio.push(byEv[i]); spent += cost; }
  }
  var evSum = portfolio.reduce(function (n, r) { return n + evOf(r); }, 0);
  var tiers = [
    [250, 'One position, best EV/$ plan.'],
    [500, 'Three positions, two chains.'],
    [1000, 'Five–six positions; cap one at ¼ capital.'],
    [2500, 'Top picks + category spread.']
  ];
  $('farmBody').innerHTML =
    '<div class="grid2"><section class="panel"><h2>Capital tiers</h2>' +
    tiers.map(function (t) {
      return '<div class="tier"><span class="amt">' + full(t[0]) + '</span><span class="what">' + t[1] + '</span></div>';
    }).join('') +
    '<p class="fine" style="margin-top:10px">Plan capital scales with TVL ($50 under $100M, $100 to $1B, $150 to $5B, $250 above): enough to register, small enough to survive one exploit.</p></section>' +
    '<section class="panel"><h2>A $1,000 starter portfolio, picked by EV per dollar</h2>' +
    mt([['#'], ['Protocol'], ['Capital+gas', 1], ['EV', 1], ['Hold', 1]],
      portfolio.map(function (r) {
        return tr([r.rank, esc(r.name), full(r.farm_total.capital_usd + r.farm_total.gas_usd),
          full(evOf(r)), r.farm_total.hold_days + 'd']);
      }).join('')) +
    '<p class="fine" style="margin-top:10px">Commits ' + full(spent) + ' for combined expected value ' +
    full(evSum) + ' expected value. Most launches never happen; most positions return capital minus gas.</p></section></div>' +
    '<section class="panel"><h2>Best farm value on the board (EV per dollar committed)</h2>' +
    mt([['#'], ['Protocol'], ['Category'], ['Implied', 1], ['Launch chance', 1], ['Capital', 1],
        ['Gas', 1], ['Hold', 1], ['EV', 1], ['EV / $', 1]],
      byEv.slice(0, 12).map(function (r) {
        return '<tr><td>' + r.rank + '</td><td>' + esc(r.name) + '</td><td>' + esc(r.category || '—') +
          '</td><td class="num">' + money(r.implied_value_usd) + '</td><td class="num">' +
          Math.round(r.launch_prob * 100) + '%</td><td class="num">' + full(r.farm_total.capital_usd) +
          '</td><td class="num">' + full(r.farm_total.gas_usd) + '</td><td class="num">' + r.farm_total.hold_days +
          'd</td><td class="num">' + full(evOf(r)) + '</td><td class="num">' + evPerDollar(r).toFixed(2) + '×</td></tr>';
      }).join('')) +
    '<p class="fine" style="margin-top:10px">EV = launch chance × ' + (R.ev_assumptions.share_each * 100).toFixed(4) +
    '% share (farmers split ' + Math.round(R.ev_assumptions.farmers_share * 100) + '% across ' +
    R.ev_assumptions.wallets.toLocaleString('en-US') + ' wallets) × implied. Halve the share, EV halves; EV-per-dollar order does not move.</p></section>' +
    '<div class="grid3">' +
    '<section class="panel"><h2>The weekly routine</h2><ol class="steps">' +
    '<li><b>Day 0.</b> Fresh wallet per protocol; fund plan capital + gas only.</li>' +
    '<li><b>Weekly.</b> One qualifying action per position (~10 min).</li>' +
    '<li><b>Monthly.</b> Check each points page; claim only from its own links.</li>' +
    '<li><b>Exit.</b> Unwind as the plan names; log the result.</li></ol></section>' +
    '<section class="panel"><h2>Risk rules</h2><ul class="tight">' +
    '<li>Never deposit more than the plan names.</li>' +
    '<li>Never pay to claim or connect to social-media links.</li>' +
    '<li>Borrows above health factor 2; hedges near delta-neutral.</li>' +
    '<li>One protocol, one wallet.</li>' +
    '<li>Most launches never happen; size gas as tuition.</li></ul></section>' +
    '<section class="panel"><h2>Gas assumptions</h2>' +
    kv(R.gas_assumptions.map(function (g) { return [esc(g.chain), full(g.usd_per_tx) + ' / tx']; })) +
    '<p class="fine" style="margin-top:10px">Labelled assumptions. Ethereum gas ≈30× an L2’s; EV per dollar prices that in.</p></section></div>' +
    '<section class="panel"><h2>Tracking log template</h2>' +
    '<p class="fine">One line per position, updated weekly.</p>' +
    '<div class="logtpl">protocol | start | wallet | capital | gas paid | weekly actions | hold ends | claimed | exit | notes\n' +
    portfolio.slice(0, 3).map(function (r) {
      return esc(r.slug + ' | ____-__-__ | 0x… | $' + r.farm_total.capital_usd + ' | $' + r.farm_total.gas_usd +
        ' | 0/' + r.farm_total.weeks + ' | +' + r.farm_total.hold_days + 'd | — | — | EV ' + full(evOf(r)));
    }).join('\n') + '</div></section>';
}
function scatterSvg() {
  var pts = R.scatter, Wd = 560, H = 340, padL = 46, padB = 34, padT = 14, padR = 14;
  var xs = pts.map(function (p) { return p.log_tvl; }), ys = pts.map(function (p) { return p.log_mcap; });
  var x0 = Math.floor(Math.min.apply(null, xs)), x1 = Math.ceil(Math.max.apply(null, xs));
  var y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
  var X = function (v) { return padL + (v - x0) / (x1 - x0) * (Wd - padL - padR); };
  var Y = function (v) { return H - padB - (v - y0) / (y1 - y0) * (H - padB - padT); };
  var fit = function (x) { return R.regression.intercept + R.regression.slope * x; };
  var out = '<svg class="chart" viewBox="0 0 ' + Wd + ' ' + H + '" role="img" ' +
    'aria-label="Scatter of log TVL against log market cap for the comparables, with the fitted line">';
  for (var gx = x0; gx <= x1; gx += 2) {
    out += '<line class="grid" x1="' + X(gx) + '" y1="' + padT + '" x2="' + X(gx) + '" y2="' + (H - padB) + '"/>' +
      '<text x="' + X(gx) + '" y="' + (H - padB + 16) + '" text-anchor="middle">' + gx + '</text>';
  }
  for (var gy = y0; gy <= y1; gy += 2) {
    out += '<line class="grid" x1="' + padL + '" y1="' + Y(gy) + '" x2="' + (Wd - padR) + '" y2="' + Y(gy) + '"/>' +
      '<text x="' + (padL - 6) + '" y="' + (Y(gy) + 3) + '" text-anchor="end">' + gy + '</text>';
  }
  out += '<line class="fit" x1="' + X(x0) + '" y1="' + Y(clamp(fit(x0), y0, y1)) +
    '" x2="' + X(x1) + '" y2="' + Y(clamp(fit(x1), y0, y1)) + '"/>';
  out += pts.map(function (p) {
    return '<circle class="pt" cx="' + X(p.log_tvl).toFixed(1) + '" cy="' + Y(p.log_mcap).toFixed(1) +
      '" r="2.6"><title>' + esc(p.slug) + '</title></circle>';
  }).join('');
  return out + '<text x="' + (Wd / 2) + '" y="' + (H - 4) + '" text-anchor="middle">log TVL</text>' +
    '<text x="12" y="' + (H / 2) + '" text-anchor="middle" transform="rotate(-90 12 ' + (H / 2) +
    ')">log market cap</text></svg>';
}
function categoryBarsSvg() {
  var cats = R.categories.filter(function (c) { return c.median != null && c.comparables >= 3; })
    .sort(function (a, b) { return b.median - a.median; }).slice(0, 12);
  var Wd = 560, rowH = 24, padL = 168, padR = 52, H = cats.length * rowH + 26;
  var max = Math.max.apply(null, cats.map(function (c) { return c.median; }));
  var out = '<svg class="chart" viewBox="0 0 ' + Wd + ' ' + H + '" role="img" ' +
    'aria-label="Median market cap to TVL multiple by category">';
  cats.forEach(function (c, i) {
    var y = 8 + i * rowH, w = Math.max(2, c.median / max * (Wd - padL - padR));
    out += '<text x="' + (padL - 8) + '" y="' + (y + 13) + '" text-anchor="end">' + esc(c.category) + '</text>' +
      '<rect class="bar' + (i < 3 ? ' hot' : '') + '" x="' + padL + '" y="' + y + '" width="' + w.toFixed(1) +
      '" height="15" rx="3"><title>' + esc(c.category) + ': median ' + c.median.toFixed(3) + '× over ' +
      c.comparables + ' comparables</title></rect>' +
      '<text x="' + (padL + w + 7) + '" y="' + (y + 13) + '">' + c.median.toFixed(2) + '×</text>';
  });
  return out + '</svg>';
}
function renderModel() {
  var reg = R.regression, top = rows[0];
  var ruleRow = function (label, r, win) {
    return tr([label, r.pooled_med_ape_pct + '%', r.pooled_mean_ape_pct + '%',
      r.fold_meds_pct.join(' · '), r.folds_med_ape_pct + '%'], win ? 'win' : '');
  };
  var buckets = ['0–180d', '180–365d', '365–730d', '730–1095d', '1095d+'];
  $('modelBody').innerHTML =
    '<section class="panel"><h2>The equation</h2>' +
    '<div class="eq">log(market cap) = ' + reg.intercept.toFixed(4) + ' + ' + reg.slope.toFixed(4) +
    ' × log(TVL) + category effect</div>' +
    '<p class="fine">Least squares on ' + reg.comparables + ' comparables, log mcap/TVL winsorized 5th/95th (' +
    reg.winsor_low_value.toFixed(3) + ' to ' + reg.winsor_high_value.toFixed(3) + '). Effects: shrunk residuals n/(n+5). Sigma ' + reg.sigma.toFixed(4) +
    ' sets value ranges (×exp(±0.6745σ)). Slope <1: 10× larger ≈ quarter the multiple — flat overprices giants.</p>' +
    '<div class="grid2"><div><h3>Comparables and the fit</h3>' + scatterSvg() +
    '<p class="fine">Dots: token-bearing protocols. Line: the fit. Cloud width is sigma, shown as ranges.</p></div>' +
    '<div><h3>Median multiple by category</h3>' + categoryBarsSvg() +
    '<p class="fine">Categories price differently at equal TVL; the shrunk effect carries that into each row.</p></div></div></section>' +
    '<section class="panel"><h2>Held-out validation — same splits, same factors, three pricing rules</h2>' +
    mt([['Rule'], ['Pooled median APE', 1], ['Pooled mean APE', 1], ['Per-fold median APE', 1], ['Mean of folds', 1]],
      ruleRow('Regression (this model)', V.regression, true) +
      ruleRow('Shrinkage multiple (v2 rule)', V.shrink, false) +
      ruleRow('Flat global median (' + R.global_median.toFixed(3) + '×)', V.flat, false)) +
    '<p class="fine" style="margin-top:10px">5 folds by slug hash over the ' + reg.comparables +
    ' comparables (train ' + V.train_size + ', test ' + V.test_size + '/fold); factors identical under every rule — pricing alone differs. Parity split: regression ' +
    V.single_split.regression_med_ape_pct + '% vs shrinkage ' + V.single_split.shrink_med_ape_pct +
    '% vs flat ' + V.single_split.flat_med_ape_pct + '% (multiple-only). Mean APE ~900%: a few wild multiples; trust the median.</p>' +
    '<h3 style="margin-top:16px">Median APE by category (6+ comparables)</h3>' +
    mt([['Category'], ['n', 1], ['Regression', 1], ['Shrinkage', 1], ['Flat', 1]],
      V.by_category.map(function (c) {
        var best = Math.min(c.regression_med_ape_pct, c.shrink_med_ape_pct, c.flat_med_ape_pct);
        return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.n + '</td><td class="num"' +
          (c.regression_med_ape_pct === best ? ' style="color:var(--accent);font-weight:650"' : '') + '>' +
          c.regression_med_ape_pct + '%</td><td class="num">' + c.shrink_med_ape_pct +
          '%</td><td class="num">' + c.flat_med_ape_pct + '%</td></tr>';
      }).join('')) +
    '<p class="fine" style="margin-top:10px">Regression does not win everywhere; the table says where. It wins pooled — what the board prices with.</p></section>' +
    '<div class="grid2"><section class="panel"><h2>Calibration by size</h2>' +
    mt([['Comparable tercile'], ['n', 1], ['Median predicted / actual', 1], ['Median APE', 1]],
      R.calibration.map(function (c) {
        return tr([esc(c.label), c.n, c.median_pred_over_actual.toFixed(2) + '×', c.median_ape_pct + '%']);
      }).join('')) +
    '<p class="fine" style="margin-top:10px">In-sample, so flattering. Smallest third is underpriced (0.58×) — stated, not hidden.</p></section>' +
    '<section class="panel"><h2>Launch factor, derived not asserted</h2>' +
    '<p class="fine">Global launch rate ' + Math.round(R.global_launch_rate * 100) + '% of the pool already ' +
    'trades. Category rates shrink toward it (prior 5); the age curve reads the pool’s own buckets:</p>' +
    kv(buckets.map(function (l, i) {
      return ['Age ' + l, Math.round(R.age_bucket_rates[i] * 100) + '% have a token'];
    })) +
    '<div class="eq">launch = clamp(0.7 + 0.6 × category rate + 0.1 × age part + 0.1 × growth part, 0.5, 1.5)</div>' +
    '<p class="fine">The category rate also serves as the launch probability in every EV line.</p></section></div>' +
    '<section class="panel"><h2>Category effects and launch rates</h2>' +
    mt([['Category'], ['Protocols', 1], ['Ranked', 1], ['Comparables', 1], ['Effect (log)', 1],
        ['Median multiple', 1], ['Launch rate', 1]],
      R.categories.map(function (c) {
        return tr([esc(c.category), c.protocols, c.ranked, c.comparables,
          (c.effect >= 0 ? '+' : '') + c.effect.toFixed(3),
          c.median == null ? '—' : c.median.toFixed(3) + '×',
          Math.round(c.launch_rate * 100) + '%']);
      }).join('')) + '</section>' +
    '<div class="grid2"><section class="panel"><h2>Worked example — ' + esc(top.name) + ' (rank #1)</h2>' +
    kv([['TVL', full(top.tvl_usd)],
      ['Multiple = exp(' + reg.intercept.toFixed(3) + ' + (' + reg.slope.toFixed(3) + ' − 1) × ' +
        top.log_tvl.toFixed(2) + ' + ' + top.cat_effect.toFixed(3) + ')', top.multiple.toFixed(4)],
      ['× growth ' + pct(top.growth_pct), '× ' + top.growth_multiplier.toFixed(4)],
      ['× maturity (' + age(top.age_days) + ')', '× ' + top.maturity_multiplier.toFixed(4)],
      ['= if it launches', full(top.if_launches_usd)],
      ['× launch factor (chance ' + Math.round(top.launch_prob * 100) + '%)', '× ' + top.launch_factor.toFixed(3)],
      ['= implied value', full(top.implied_value_usd), 'hl'],
      ['Range / rank band', money(top.value_low_usd) + '–' + money(top.value_high_usd) +
        ' / #' + top.rank_low + '–#' + top.rank_high]]) + '</section>' +
    '<section class="panel"><h2>Uncertainty and limits, plainly</h2><ul class="tight">' +
    '<li>Rank bands: 200 seeded bootstrap refits; median width ' + R.bootstrap_median_band_top40 +
    ' ranks in the top 40, ' + R.bootstrap_median_band_all + ' across the board. Adjacent ranks are not ' +
    'meaningfully ordered.</li>' +
    '<li>Median held-out error ' + V.regression.pooled_med_ape_pct + '% means half of launch values land ' +
    'further than that from the estimate. A ranking tool, not a price oracle.</li>' +
    '<li>“No token recorded” is a snapshot field, not proof: some ranked protocols may already have a token ' +
    'the snapshot missed; some will never launch.</li>' +
    '<li>Exchanges, bridges and liquid-staking products (' + cov.set_aside_infrastructure +
    ') are excluded by design; ranking custody infrastructure as farmable would inflate coverage and mislead.</li>' +
    '<li>EV assumes farmers split ' + Math.round(R.ev_assumptions.farmers_share * 100) + '% across ' +
    R.ev_assumptions.wallets.toLocaleString('en-US') + ' wallets; EV scales, order does not.</li>' +
    '</ul></section></div>';
}
function renderLive() {
  $('liveLede').textContent = cov.live_token + ' protocols in the snapshot already record a token; the ' +
    live.length + ' largest shown at market value. ' + R.comparables + ' carry TVL + market cap and fit the regression.';
  $('liverows').innerHTML = live.map(function (p) {
    return '<tr><td><span class="pname">' + esc(p.name) + '</span><span class="pslug">' + esc(p.slug) +
      '</span></td><td>' + esc(p.category || '—') + '</td><td class="chain">' +
      esc(p.chains.slice(0, 2).join(', ') || '—') + '</td><td class="num">' + money(p.tvl_usd) +
      '</td><td class="num">' + money(p.mcap_usd) + '</td><td class="num">' +
      (p.mcap_usd && p.tvl_usd ? (p.mcap_usd / p.tvl_usd).toFixed(3) + '×' : '—') +
      '</td><td class="num ' + (p.change_7d > 0 ? 'pos' : p.change_7d < 0 ? 'neg' : '') + '">' +
      pct(p.change_7d) + '</td></tr>';
  }).join('');
}
var rendered = {};
function setView(v) {
  state.view = v;
  $$('.view').forEach(function (b) {
    b.classList.toggle('on', b.getAttribute('data-view') === v);
  });
  ['board', 'farm', 'model', 'live'].forEach(function (name) { $('view-' + name).hidden = name !== v; });
  if (v === 'farm' && !rendered.farm) { renderFarm(); rendered.farm = true; }
  if (v === 'model' && !rendered.model) { renderModel(); rendered.model = true; }
  if (v === 'live' && !rendered.live) { renderLive(); rendered.live = true; }
  writeHash();
}
$$('.view').forEach(function (b) {
  b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
});
$('densityBtn').addEventListener('click', function () {
  $('densityBtn').textContent = document.body.classList.toggle('compact') ? 'Comfortable' : 'Compact';
});
var paletteItems = [], paletteSel = 0;
function palettePool() {
  var actions = [
    ['Board', 'view', function () { setView('board'); }],
    ['Farm guide', 'view', function () { setView('farm'); }],
    ['Model page', 'view', function () { setView('model'); }],
    ['Live tokens', 'view', function () { setView('live'); }],
    ['Model sandbox', 'action', function () { setView('board'); $('sandboxBtn').click(); }],
    ['Compact density', 'action', function () { $('densityBtn').click(); }],
    ['Export CSV', 'action', function () { $('csv').click(); }],
    ['Watchlist only', 'filter', function () {
      setView('board'); $('watch').checked = !$('watch').checked;
      state.watch = $('watch').checked; renderRows();
    }]
  ].map(function (a) { return { label: a[0], hint: a[1], run: a[2] }; });
  return actions.concat(rows.map(function (r) {
    return {
      label: r.name,
      hint: '#' + r.rank + ' · ' + money(r.implied_value_usd) + ' · EV ' + money(evOf(r)),
      search: (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase(),
      run: function () { setView('board'); openDetail(r.slug, 'model'); }
    };
  }));
}
function renderPalette() {
  var q = $('paletteInput').value.trim().toLowerCase();
  paletteItems = palettePool().filter(function (it) {
    return !q || (it.search || it.label.toLowerCase()).indexOf(q) >= 0;
  }).slice(0, 9);
  paletteSel = clamp(paletteSel, 0, Math.max(0, paletteItems.length - 1));
  $('paletteList').innerHTML = paletteItems.map(function (it, i) {
    return '<li role="option" data-i="' + i + '"' + (i === paletteSel ? ' class="sel" aria-selected="true"' : '') +
      '><span class="pl">' + esc(it.label) + '</span><span class="pr">' + esc(it.hint) + '</span></li>';
  }).join('') || '<li><span class="pl">No match</span></li>';
}
function openPalette() {
  $('palette').hidden = false;
  $('paletteInput').value = '';
  paletteSel = 0;
  renderPalette();
  $('paletteInput').focus();
}
function closePalette() { $('palette').hidden = true; }
$('paletteBtn').addEventListener('click', openPalette);
$('paletteInput').addEventListener('input', function () { paletteSel = 0; renderPalette(); });
$('paletteList').addEventListener('click', function (e) {
  var li = e.target.closest('[data-i]');
  if (!li) return;
  var it = paletteItems[parseInt(li.getAttribute('data-i'), 10)];
  closePalette();
  if (it) it.run();
});
$('paletteInput').addEventListener('keydown', function (e) {
  if (e.key === 'ArrowDown') { e.preventDefault(); paletteSel++; renderPalette(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); paletteSel--; renderPalette(); }
  else if (e.key === 'Enter') {
    var it = paletteItems[paletteSel];
    closePalette();
    if (it) it.run();
  }
});
document.addEventListener('keydown', function (e) {
  var typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if ($('palette').hidden) openPalette(); else closePalette();
  } else if (e.key === 'Escape') {
    if (!$('palette').hidden) closePalette();
    else if (state.detail) closeDetail();
  } else if (e.key === '/' && !typing) {
    e.preventDefault();
    setView('board');
    $('q').focus();
  } else if ((e.key === 'j' || e.key === 'k') && !typing && state.view === 'board') {
    var trs = Array.from($$('#rows tr[data-slug]'));
    if (!trs.length) return;
    var i = trs.indexOf(document.activeElement);
    trs[e.key === 'j' ? Math.min(trs.length - 1, i + 1) : Math.max(0, i - 1)].focus();
  }
});
function readHash() {
  var p = new URLSearchParams(location.hash.slice(1));
  if (p.get('pins')) state.pins = p.get('pins').split(',').filter(Boolean).slice(0, 6);
  if (p.get('view')) state.view = p.get('view');
  if (p.get('detail')) state.detail = p.get('detail');
  if (p.get('tab')) state.detailTab = p.get('tab');
  if (p.get('sandbox') === '1') {
    $('sandbox').hidden = false;
    W = { gw: 0.75, mr: 0.4, ls: 0.5 };
    $('s-gw').value = 0.75; $('s-ls').value = 0.5;
    $('o-gw').textContent = '0.75'; $('o-ls').textContent = '0.50';
    $('sandboxNote').textContent = 'Sandbox active — board re-scored live.';
  }
  if (p.get('palette') === '1') state.openPaletteOnLoad = true;
  if (p.get('compact') === '1') {
    document.body.classList.add('compact');
    $('densityBtn').textContent = 'Comfortable';
  }
}
function writeHash() {
  var p = new URLSearchParams();
  if (state.view !== 'board') p.set('view', state.view);
  if (state.pins.length) p.set('pins', state.pins.join(','));
  if (state.detail) p.set('detail', state.detail);
  if (state.detailTab !== 'model') p.set('tab', state.detailTab);
  if (!$('sandbox').hidden) p.set('sandbox', '1');
  history.replaceState(null, '', '#' + p.toString());
}
readHash();
renderRows();
renderPins();
setView(state.view);
if (state.detail) openDetail(state.detail, state.detailTab);
if (state.openPaletteOnLoad) openPalette();
/* Skeleton showed while data.js parsed and rows rendered; reveal now. */
$('skeleton').hidden = true;
})();
