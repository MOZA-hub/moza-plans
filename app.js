(function () {
  var DAYS = 20, PER_DAY = 2;
  if (window.PLAN_DATA) { var _peek = new URLSearchParams(location.search).get('plan'); var _c = window.PLAN_DATA[_peek]; if (_c && _c.perDay) PER_DAY = _c.perDay; }
  var q = new URLSearchParams(location.search);
  var id = q.get('plan') || 'prep3';
  var DATA = (window.PLAN_DATA || {})[id] || (window.PLAN_DATA || {}).prep3;
  var KEY = 'moza-plan-template.' + (DATA ? DATA.id : id);

  var S = { hours: 5, start: '17:00', bell: false, done: {}, lastBell: '' };
  try { var raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- بناء الخطة ---------- */
  function buildPlan(subs) {
    var days = [], unitIdx = subs.map(function () { return 0; });
    for (var d = 0; d < DAYS; d++) {
      var slots = [];
      for (var k = 0; k < PER_DAY; k++) {
        var si = (d * PER_DAY + k) % subs.length;
        var sub = subs[si];
        var u = sub.u[unitIdx[si] % sub.u.length];
        unitIdx[si]++;
        slots.push({ si: si, n: sub.n, u: u });
      }
      days.push({ d: d + 1, slots: slots });
    }
    return days;
  }
  /* ---------- التخصصات ---------- */
  var TRACKS = (DATA && DATA.tracks && DATA.tracks.length) ? DATA.tracks : null;
  if (TRACKS && !S.track) S.track = '';
  function trackObj() {
    if (!TRACKS || !S.track) return null;
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === S.track) return TRACKS[i];
    return null;
  }
  function activeSubjects() {
    var t = trackObj();
    return (t && t.subjects && t.subjects.length) ? t.subjects : DATA.subjects;
  }
  /* التقدم بيتحفظ لكل تخصص لوحده */
  function doneMap() {
    if (!TRACKS) return S.done;
    var k = S.track || '_core';
    if (!S.done[k] || typeof S.done[k] !== 'object') S.done[k] = {};
    return S.done[k];
  }
  var PLAN = buildPlan(activeSubjects());

  function partMins() {
    var per = Math.round(S.hours * 60 / PER_DAY); // دقايق لكل مادة
    var s = Math.round(per * 0.6);
    return { per: per, s: s, h: per - s };
  }
  function fmt(m) {
    var h = Math.floor(m / 60), r = m % 60;
    var hs = h === 0 ? '' : (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h + ' ساعات');
    var rs = r === 0 ? '' : (r === 1 ? 'دقيقة' : r === 2 ? 'دقيقتين' : r + ' دقيقة');
    return (hs + ' و' + rs).replace(/^ و/, '').replace(/ و$/, '');
  }
  function key(d, k, p) { return d + '-' + k + '-' + p; }

  /* ---------- الرسم ---------- */
  function renderHead() {
    document.title = DATA.name + ' · خطط MOZA';
    document.getElementById('pname').textContent = DATA.name;
    var _t = trackObj();
    document.getElementById('psub').textContent = DATA.sub + (_t ? ' · ' + _t.name : (TRACKS ? ' · اختار تخصصك' : ''));
    document.getElementById('src').textContent = 'المصدر: ' + DATA.source;
    var fl = document.getElementById('flag');
    if (fl) {
      if (DATA.flag) {
        fl.style.display = 'block';
        var ok = DATA.flag.level === 'مؤكد';
        fl.style.background = ok ? 'rgba(30,201,138,.12)' : 'rgba(255,170,60,.12)';
        fl.style.border = '1px solid ' + (ok ? 'rgba(30,201,138,.45)' : 'rgba(255,170,60,.45)');
        fl.style.color = ok ? '#3ee7a2' : '#ffc06a';
        fl.textContent = 'حالة قائمة المواد: ' + DATA.flag.level + ' — ' + DATA.flag.note;
      } else {
        fl.style.display = 'none';
      }
    }
    var back = document.getElementById('backLink');
    if (Object.keys(window.PLAN_DATA).length > 1) back.style.display = 'inline';
    document.getElementById('start').value = S.start;
    document.querySelectorAll('#hours button').forEach(function (b) {
      b.classList.toggle('on', Number(b.dataset.h) === S.hours);
    });
    document.getElementById('bellBtn').textContent = 'الجرس: ' + (S.bell ? 'شغال' : 'مقفول');
    document.getElementById('bellBtn').classList.toggle('on', S.bell);
  }

  function renderTracks() {
    var card = document.getElementById('trackCard');
    if (!card) return;
    if (!TRACKS) { card.style.display = 'none'; return; }
    card.style.display = 'block';
    var box = document.getElementById('trackChips');
    var html = TRACKS.map(function (t) {
      return '<button data-t="' + t.id + '" class="' + (S.track === t.id ? 'on' : '') + '">' + t.name + '</button>';
    }).join('');
    html += '<button data-t="" class="' + (!S.track ? 'on' : '') + '">المواد المشتركة</button>';
    box.innerHTML = html;
    document.getElementById('trackNote').textContent = S.track
      ? 'خطتك دلوقتي على تخصص: ' + trackObj().name + '. تقدمك في كل تخصص محفوظ لوحده.'
      : 'اختار تخصصك من فوق عشان الخطة والمواد تبقى بتاعتك. دلوقتي بتشوف المواد المشتركة.';
    box.querySelectorAll('button[data-t]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.track = b.dataset.t || '';
        save();
        PLAN = buildPlan(activeSubjects());
        renderTracks(); renderHead(); renderDays(); renderProgress();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  }

  function renderDays() {
    var pm = partMins(), box = document.getElementById('days'), dm = doneMap();
    var today = new Date().getDate();
    box.innerHTML = PLAN.map(function (day) {
      var rows = day.slots.map(function (sl, k) {
        var a = dm[key(day.d, k, 's')], b = dm[key(day.d, k, 'h')];
        return '<div class="subj"><div><div class="sn">' + sl.n + '</div><div class="su">' + sl.u + '</div></div>' +
          '<div class="parts">' +
          '<button class="' + (a ? 'done' : '') + '" data-k="' + key(day.d, k, 's') + '">شرح · ' + fmt(pm.s) + '</button>' +
          '<button class="' + (b ? 'done' : '') + '" data-k="' + key(day.d, k, 'h') + '">حل · ' + fmt(pm.h) + '</button>' +
          '</div></div>';
      }).join('');
      return '<div class="card day' + (day.d === today ? ' now' : '') + '"><div class="dh"><b>اليوم ' + day.d + '</b>' +
        '<span>' + S.hours + ' ساعات</span></div>' + rows + '</div>';
    }).join('');
    box.querySelectorAll('button[data-k]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.k;
        var d = doneMap(); if (d[k]) delete d[k]; else d[k] = 1;
        save(); renderDays(); renderProgress();
      });
    });
  }

  function renderProgress() {
    var dm = doneMap(), total = DAYS * PER_DAY * 2, got = Object.keys(dm).length;
    document.getElementById('pcount').textContent = got + ' / ' + total;
    document.getElementById('pbar').style.width = (total ? (got * 100 / total) : 0) + '%';
    var today = new Date().getDate();
    document.getElementById('pmap').innerHTML = PLAN.map(function (day) {
      var n = 0;
      for (var k = 0; k < PER_DAY; k++) { if (dm[key(day.d, k, 's')]) n++; if (dm[key(day.d, k, 'h')]) n++; }
      var cls = n === 0 ? '' : (n >= PER_DAY * 2 ? 'full' : 'part');
      return '<b class="' + cls + (day.d === today ? ' today' : '') + '">' + day.d + '</b>';
    }).join('');
  }

  /* ---------- الجرس ---------- */
  function startClock() {
    var p = String(S.start || '17:00').split(':').map(Number);
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate(), p[0] || 0, p[1] || 0, 0, 0);
  }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function showAlarm() {
    var el = document.getElementById('alarm');
    document.getElementById('alarmB').textContent = 'ميعاد المذاكرة الساعة ' + S.start + '. جهزي حاجتك.';
    el.classList.add('show');
    if (S.bell && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification('⏰ ' + DATA.name + ' بعد ربع ساعة', { body: 'ميعاد المذاكرة الساعة ' + S.start, tag: 'moza-bell' }); } catch (e) {}
    }
  }
  function checkBell() {
    if (!S.bell) return;
    var diff = startClock().getTime() - Date.now();
    if (!(diff > 0 && diff <= 15 * 60000)) return;
    if (S.lastBell === todayISO()) return;
    S.lastBell = todayISO(); save();
    showAlarm();
  }
  document.getElementById('alarmX').addEventListener('click', function () {
    document.getElementById('alarm').classList.remove('show');
  });

  /* ---------- الأحداث ---------- */
  document.getElementById('hours').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    S.hours = Number(b.dataset.h); save(); renderHead(); renderDays(); renderProgress();
  });
  document.getElementById('start').addEventListener('change', function (e) {
    S.start = e.target.value || '17:00'; S.lastBell = ''; save();
  });
  document.getElementById('bellBtn').addEventListener('click', function () {
    if (S.bell) { S.bell = false; save(); renderHead(); return; }
    if ('Notification' in window && Notification.permission === 'default' && Notification.requestPermission) {
      try { Notification.requestPermission(); } catch (e) {}
    }
    S.bell = true; save(); renderHead();
    document.getElementById('bellNote').textContent = 'الجرس شغال — هيرن قبل المذاكرة بربع ساعة وانت فاتحة الصفحة. لو قفلتيها مفيش حاجة بترن.';
  });

  /* ---------- الخطة على جوجل كالندر ---------- */
  var calBtn = document.getElementById('calBtn');
  if (calBtn && window.MOZA_CAL) {
    calBtn.addEventListener('click', function () {
      window.MOZA_CAL.openSheet({
        name: (DATA && DATA.name) || 'خطة MOZA',
        planId: (DATA && DATA.id) || id,
        pageUrl: location.href.split('#')[0],
        startTime: S.start,
        perMins: partMins().per,
        days: PLAN.map(function (d) {
          return { d: d.d, slots: d.slots.map(function (s) { return { n: s.n, u: s.u }; }) };
        })
      });
    });
  }

  renderHead();
  renderTracks(); renderDays(); renderProgress();
  checkBell(); setInterval(checkBell, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkBell(); });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
