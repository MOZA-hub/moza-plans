/* ============================================================
   قفل خطط MOZA — الفتح عن طريق سيرفر الأكواد بس.
   مفيش أي كود ثابت هنا ولا كود افتراضي ولا كود طوارئ:
   الطريق الوحيد للفتح هو رد السيرفر بـ200. لو السيرفر مش راضي يرد،
   اللي فتح الخطة قبل كده بيفضل فاتح من جهازه، والباقي بيستنى.
   ============================================================ */
(function () {
  var WORKER = 'https://moza-codes.moza-moza11222.workers.dev';

  var params = new URLSearchParams(location.search);
  var plan = (params.get('plan') || '').trim().toLowerCase();
  if (!plan) return;

  var KEY = 'moza-plan.unlocked.' + plan;

  function isOpen() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function markOpen() {
    try { localStorage.setItem(KEY, '1'); } catch (e) {}
  }

  /* الخطة نفسها مش موجودة في الصفحة: بنحمّلها بعد الفتح بس */
  function loadPlan() {
    var d = document.createElement('script');
    d.src = 'data.js';
    d.onload = function () {
      var a = document.createElement('script');
      a.src = 'app.js';
      a.onerror = function () { fail('مش قادرين نحمّل الخطة. جرّبي تحديث الصفحة.'); };
      a.onload = function () { document.documentElement.classList.remove('gate-lock'); };
      document.body.appendChild(a);
    };
    d.onerror = function () { fail('مش قادرين نحمّل الخطة. جرّبي تحديث الصفحة.'); };
    document.body.appendChild(d);
  }

  var box, input, msg, btn;

  function fail(text) {
    if (!msg) return;
    msg.textContent = text;
    msg.style.color = '#ff9b9b';
    if (btn) btn.disabled = false;
  }

  function buildGate() {
    var wrap = document.createElement('div');
    wrap.id = 'gate';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'اكتبي كود الفتح');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#050a08;display:flex;align-items:center;' +
      'justify-content:center;padding:20px;font-family:system-ui,Tahoma,sans-serif';

    box = document.createElement('div');
    box.style.cssText = 'width:100%;max-width:400px;background:#0b1310;border:1px solid rgba(255,255,255,.09);' +
      'border-radius:20px;padding:22px 18px;box-shadow:0 18px 50px rgba(0,0,0,.55);text-align:center';

    var badge = document.createElement('span');
    badge.textContent = 'مقفولة بكود';
    badge.style.cssText = 'display:inline-block;background:rgba(255,192,106,.14);color:#ffc06a;' +
      'border-radius:99px;padding:4px 12px;font-size:11.5px;font-weight:700';

    var h = document.createElement('h1');
    h.textContent = 'اكتبي كود الفتح';
    h.style.cssText = 'margin:12px 0 6px;font-size:20px;color:#eaf6f0';

    var p = document.createElement('p');
    p.textContent = 'الخطة كاملة وجاهزة، محتاجة الكود بس.';
    p.style.cssText = 'margin:0 0 16px;color:#8ba69a;font-size:13px';

    var lbl = document.createElement('div');
    lbl.textContent = 'الكود';
    lbl.style.cssText = 'text-align:right;color:#8ba69a;font-size:12.5px;margin-bottom:6px';

    input = document.createElement('input');
    input.id = 'gate-input';
    input.type = 'text';
    input.inputMode = 'text';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'الكود');
    input.style.cssText = 'width:100%;background:#101a16;border:1px solid rgba(255,255,255,.12);border-radius:14px;' +
      'color:#eaf6f0;padding:13px 14px;font:inherit;font-size:16px;letter-spacing:1px;text-align:center;direction:ltr';

    btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'فتح';
    btn.style.cssText = 'margin-top:12px;width:100%;background:#1ec98a;color:#04160e;border:0;border-radius:14px;' +
      'padding:13px;font:inherit;font-weight:800;font-size:15px';

    msg = document.createElement('p');
    msg.style.cssText = 'margin:10px 0 0;font-size:12.5px;min-height:18px;color:#8ba69a';

    var foot = document.createElement('p');
    foot.textContent = 'بتفضل مفتوحة على الجهاز ده بعد أول مرة.';
    foot.style.cssText = 'margin:10px 0 0;color:#6f8579;font-size:11.5px';

    box.appendChild(badge);
    box.appendChild(h);
    box.appendChild(p);
    box.appendChild(lbl);
    box.appendChild(input);
    box.appendChild(btn);
    box.appendChild(msg);
    box.appendChild(foot);
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    input.focus();
  }

  function normCode(v) {
    var map = { '\u0660': '0', '\u0661': '1', '\u0662': '2', '\u0663': '3', '\u0664': '4', '\u0665': '5', '\u0666': '6', '\u0667': '7', '\u0668': '8', '\u0669': '9',
      '\u06F0': '0', '\u06F1': '1', '\u06F2': '2', '\u06F3': '3', '\u06F4': '4', '\u06F5': '5', '\u06F6': '6', '\u06F7': '7', '\u06F8': '8', '\u06F9': '9' };
    return String(v || '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (ch) { return map[ch] || ch; })
      .replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  }

  function unlock() {
    var code = normCode(input && input.value);
    if (!code) { fail('اكتبي الكود الأول.'); return; }
    if (btn) btn.disabled = true;
    msg.style.color = '#8ba69a';
    msg.textContent = 'بنتأكد من الكود…';

    fetch(WORKER + '/burn', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ plan: plan, code: code })
    }).then(function (r) {
      return r.json().then(function (j) { return { s: r.status, j: j }; });
    }).then(function (res) {
      if (res.s === 200 && res.j && res.j.ok) {
        markOpen();
        var g = document.getElementById('gate');
        if (g && g.parentNode) g.parentNode.removeChild(g);
        msg = null; btn = null; input = null;
        loadPlan();
      } else if (res.s === 409) {
        fail('الكود ده اتستخدم قبل كده. اطلبي كود جديد من معاذ.');
      } else if (res.s === 403) {
        fail('الكود مش صح، جرّبي تاني.');
      } else {
        fail('مش قادرين نتأكد من الكود دلوقتي — جرّبي تاني بعد شوية.');
      }
    }).catch(function () {
      fail('مش قادرين نتأكد من الكود دلوقتي — جرّبي تاني بعد شوية.');
    });
  }

  function start() {
    if (isOpen()) { loadPlan(); return; }
    buildGate();
    btn.addEventListener('click', unlock);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); unlock(); } });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
