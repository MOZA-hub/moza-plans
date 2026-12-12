/* ============================================================
   MOZA · الخطة على جوجل كالندر
   بتحوّل خطة الطالب لملف .ics واحد بيتنزّل على جهازه، وهو بيستورده
   في جوجل كالندر / تقويم الآيفون / أوتلوك مرة واحدة.
   مفيش أي بيانات أو إيميل أو باسورد بتاعت الطالب بتوصلنا — كل حاجة
   بتتحسب على جهازه.
   ============================================================ */
(function () {
  var TZ = 'Africa/Cairo';
  var BRAND = 'MOZA';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* فرق توقيت القاهرة عن UTC بالدقايق في لحظة معينة (بيتعامل مع التوقيت الصيفي) */
  function tzOffset(date) {
    try {
      var dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: TZ, hour12: false,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      var p = {};
      dtf.formatToParts(date).forEach(function (x) { p[x.type] = x.value; });
      var asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
      return Math.round((asUTC - date.getTime()) / 60000);
    } catch (e) {
      return 120; /* القاهرة +2 لو المتصفح قديم */
    }
  }

  /* وقت محلي في القاهرة → لحظة UTC حقيقية */
  function localToUTC(y, m, d, h, mi) {
    var guess = Date.UTC(y, m - 1, d, h, mi, 0);
    for (var i = 0; i < 3; i++) {
      var off = tzOffset(new Date(guess));
      guess = Date.UTC(y, m - 1, d, h, mi, 0) - off * 60000;
    }
    return new Date(guess);
  }

  function stamp(dt) {
    return dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) +
      'T' + pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + pad(dt.getUTCSeconds()) + 'Z';
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  /* تثبيت السطور على 75 بايت زي ما المواصفة بتطلب (العربي بياخد بايتين لكل حرف) */
  function utf8Len(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      n += c < 0x80 ? 1 : (c < 0x800 ? 2 : 3);
    }
    return n;
  }
  function fold(line) {
    var out = '', buf = '', len = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      var cl = utf8Len(ch);
      if (len + cl > 73) { out += buf + '\r\n '; buf = ''; len = 0; }
      buf += ch; len += cl;
    }
    return out + buf;
  }

  function addDays(iso, n) {
    var p = iso.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  /* ---------- بناء الملف ---------- */
  /* o = { name, planId, pageUrl, startDate:'YYYY-MM-DD', startTime:'HH:MM',
            perMins, gapMins, alarmMins, days:[{d, slots:[{n,u}]}] } */
  function build(o) {
    var days = o.days || [];
    var perMins = Math.max(15, Math.round(o.perMins || 150));
    var gap = Math.max(0, Math.round(o.gapMins == null ? 10 : o.gapMins));
    var alarm = Math.max(0, Math.round(o.alarmMins == null ? 15 : o.alarmMins));
    var tp = String(o.startTime || '17:00').split(':').map(Number);
    var baseH = tp[0] || 0, baseM = tp[1] || 0;
    var stampNow = stamp(new Date());

    var L = [];
    L.push('BEGIN:VCALENDAR');
    L.push('VERSION:2.0');
    L.push('PRODID:-//' + BRAND + '//Study Plan//AR');
    L.push('CALSCALE:GREGORIAN');
    L.push('METHOD:PUBLISH');
    L.push('X-WR-CALNAME:' + esc(o.name || 'خطة MOZA'));
    L.push('X-WR-TIMEZONE:' + TZ);

    var count = 0;
    for (var i = 0; i < days.length; i++) {
      var day = days[i];
      var dm = addDays(o.startDate, i);
      for (var k = 0; k < day.slots.length; k++) {
        var slot = day.slots[k];
        var startMin = baseH * 60 + baseM + k * (perMins + gap);
        var s = localToUTC(dm.y, dm.m, dm.d, Math.floor(startMin / 60), startMin % 60);
        var e = new Date(s.getTime() + perMins * 60000);
        var title = 'مذاكرة ' + (slot.n || 'مادة') + ' · اليوم ' + day.d + ' من ' + days.length;
        var desc = (slot.u ? slot.u + '\n' : '') +
          'من ' + (o.name || 'خطة MOZA') + ' — اليوم ' + day.d + ' من ' + days.length + '.' +
          (o.pageUrl ? '\nالخطة: ' + o.pageUrl : '');

        L.push('BEGIN:VEVENT');
        L.push('UID:moza-' + (o.planId || 'plan') + '-d' + day.d + '-s' + (k + 1) + '@moza-hub');
        L.push('DTSTAMP:' + stampNow);
        L.push('DTSTART:' + stamp(s));
        L.push('DTEND:' + stamp(e));
        L.push('SUMMARY:' + esc(title));
        L.push('DESCRIPTION:' + esc(desc));
        L.push('CATEGORIES:' + BRAND);
        L.push('TRANSP:OPAQUE');
        L.push('STATUS:CONFIRMED');
        if (alarm > 0) {
          L.push('BEGIN:VALARM');
          L.push('TRIGGER:-PT' + alarm + 'M');
          L.push('ACTION:DISPLAY');
          L.push('DESCRIPTION:' + esc('بعد ' + alarm + ' دقيقة: مذاكرة ' + (slot.n || '')));
          L.push('END:VALARM');
        }
        L.push('END:VEVENT');
        count++;
      }
    }
    L.push('END:VCALENDAR');
    return { text: L.map(fold).join('\r\n') + '\r\n', count: count, perMins: perMins, gap: gap, alarm: alarm };
  }

  /* ---------- لينك موعد واحد على جوجل (اختياري) ---------- */
  function templateUrl(ev) {
    var q = 'action=TEMPLATE' +
      '&text=' + encodeURIComponent(ev.title || '') +
      '&dates=' + ev.startUTC + '/' + ev.endUTC +
      (ev.details ? '&details=' + encodeURIComponent(ev.details) : '');
    return 'https://calendar.google.com/calendar/render?' + q;
  }

  function fileName(o) {
    return 'moza-plan-' + (o.planId || 'plan') + '.ics';
  }

  function download(o) {
    var res = build(o);
    var blob = new Blob([res.text], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fileName(o);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 1500);
    return res;
  }

  /* ---------- شاشة الخطة على جوجل ---------- */
  function openSheet(o) {
    var old = document.getElementById('calSheet');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var tomorrow = (function () {
      var d = new Date();
      d.setDate(d.getDate() + 1);
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    })();

    var wrap = document.createElement('div');
    wrap.id = 'calSheet';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'الخطة على جوجل كالندر');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(3,8,6,.82);' +
      'display:flex;align-items:flex-end;justify-content:center;padding:0;font-family:system-ui,Tahoma,sans-serif';

    var box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:520px;background:#0b1310;border:1px solid rgba(255,255,255,.1);' +
      'border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom));' +
      'box-shadow:0 -18px 50px rgba(0,0,0,.6);max-height:92vh;overflow:auto';

    var badge = document.createElement('span');
    badge.textContent = 'خطوة واحدة وتخلص';
    badge.style.cssText = 'display:inline-block;background:rgba(30,201,138,.14);color:#3ee7a2;border-radius:99px;padding:4px 12px;font-size:11.5px;font-weight:700';

    var h = document.createElement('h2');
    h.textContent = 'الخطة على جوجل كالندر';
    h.style.cssText = 'margin:12px 0 6px;font-size:19px;color:#eaf6f0';

    var lead = document.createElement('p');
    lead.textContent = 'هنعملك ملف واحد فيه ' + (o.days.length * 2) + ' موعد (' + o.days.length + ' يوم × مادتين)، وكل موعد فيه تنبيه قبلها بربع ساعة. تستورديه مرة واحدة، وبعد كده التنبيهات بتفضل في تقويمك حتى لو الصفحة اتقفلت.';
    lead.style.cssText = 'margin:0 0 14px;color:#8ba69a;font-size:13px;line-height:1.75';

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px;margin-bottom:12px';

    function field(label, type, value, id) {
      var d = document.createElement('div');
      d.style.cssText = 'flex:1;min-width:0';
      var l = document.createElement('label');
      l.textContent = label;
      l.setAttribute('for', id);
      l.style.cssText = 'display:block;color:#8ba69a;font-size:12px;margin-bottom:6px';
      var inp = document.createElement('input');
      inp.type = type;
      inp.id = id;
      inp.value = value;
      inp.style.cssText = 'width:100%;background:#101a16;border:1px solid rgba(255,255,255,.12);border-radius:12px;' +
        'color:#eaf6f0;padding:11px 12px;font:inherit;font-size:14px';
      d.appendChild(l); d.appendChild(inp);
      return d;
    }
    row.appendChild(field('نبدأ إمتى؟', 'date', tomorrow, 'calDate'));
    row.appendChild(field('الساعة كام؟', 'time', o.startTime || '17:00', 'calTime'));

    var go = document.createElement('button');
    go.type = 'button';
    go.id = 'calDownload';
    go.textContent = 'نزّل ملف الخطة';
    go.style.cssText = 'width:100%;background:#1ec98a;color:#04160e;border:0;border-radius:14px;padding:14px;' +
      'font:inherit;font-weight:800;font-size:15px;cursor:pointer';

    var steps = document.createElement('div');
    steps.style.cssText = 'display:none;margin-top:14px;border-top:1px solid rgba(255,255,255,.08);padding-top:12px';

    var ok = document.createElement('p');
    ok.textContent = 'الملف اتنزّل ✓ كمّل الخطوتين دول:';
    ok.style.cssText = 'margin:0 0 10px;color:#3ee7a2;font-size:13px;font-weight:700';

    var ol = document.createElement('ol');
    ol.style.cssText = 'margin:0 0 12px;padding-inline-start:20px;color:#cfe3d9;font-size:13px;line-height:1.9';
    ['افتح جوجل كالندر من اللينك تحت.',
      'اختار «استيراد» ← اختار الملف اللي اتنزّل ← «استيراد».',
      'هتلاقي الـ' + (o.days.length * 2) + ' موعد نزلوا على تقويمك، وكلهم بتنبيه.'
    ].forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });

    var openBtn = document.createElement('a');
    openBtn.href = 'https://calendar.google.com/calendar/u/0/r/settings/import';
    openBtn.target = '_blank';
    openBtn.rel = 'noopener';
    openBtn.textContent = 'افتح صفحة استيراد جوجل كالندر';
    openBtn.style.cssText = 'display:block;text-align:center;text-decoration:none;background:#16241d;color:#3ee7a2;' +
      'border:1px solid rgba(62,231,162,.35);border-radius:14px;padding:12px;font-weight:700;font-size:14px';

    var fine = document.createElement('p');
    fine.textContent = 'الملف صيغته .ics وبيتفتح في جوجل كالندر، وتقويم الآيفون، وأوتلوك. على الآيفون: افتح الملف من التنزيلات وهيتضاف لتطبيق التقويم على طول. على أوتلوك: ملف ← فتح وتصدير ← استيراد.';
    fine.style.cssText = 'margin:12px 0 0;color:#6f8579;font-size:11.5px;line-height:1.8';

    steps.appendChild(ok); steps.appendChild(ol); steps.appendChild(openBtn); steps.appendChild(fine);

    var close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'تمام، اقفل';
    close.style.cssText = 'margin-top:12px;width:100%;background:transparent;color:#8ba69a;border:1px solid rgba(255,255,255,.12);' +
      'border-radius:14px;padding:12px;font:inherit;font-size:14px;cursor:pointer';

    box.appendChild(badge); box.appendChild(h); box.appendChild(lead);
    box.appendChild(row); box.appendChild(go); box.appendChild(steps); box.appendChild(close);
    wrap.appendChild(box);
    document.body.appendChild(wrap);

    go.addEventListener('click', function () {
      var date = document.getElementById('calDate').value || tomorrow;
      var time = document.getElementById('calTime').value || '17:00';
      var opts = {
        name: o.name, planId: o.planId, pageUrl: o.pageUrl,
        startDate: date, startTime: time,
        perMins: o.perMins, gapMins: 10, alarmMins: 15,
        days: o.days
      };
      download(opts);
      steps.style.display = 'block';
      go.textContent = 'نزّل الملف تاني';
      go.style.background = '#16241d';
      go.style.color = '#3ee7a2';
      if (steps.scrollIntoView) steps.scrollIntoView({ block: 'nearest' });
    });
    function shut() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    close.addEventListener('click', shut);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) shut(); });
  }

  if (typeof window !== 'undefined') window.MOZA_CAL = { build: build, download: download, openSheet: openSheet, templateUrl: templateUrl, tzOffset: tzOffset, localToUTC: localToUTC };
  if (typeof module !== 'undefined' && module.exports) module.exports = { build: build, templateUrl: templateUrl, localToUTC: localToUTC, tzOffset: tzOffset, stamp: stamp };
})();
