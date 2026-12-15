/* Lothus · completa una ficha con datos. Sin datos queda en blanco para imprimir. */
(function () {
  function val(d, k) { return k.split('.').reduce(function (o, p) { return o == null ? o : o[p]; }, d); }
  function money(n) { return (n === null || n === undefined || n === '') ? '' : Number(n).toLocaleString('es-AR', { maximumFractionDigits: 0 }); }

  function fill(root, d) {
    root.querySelectorAll('[data-f]').forEach(function (el) {
      var v = val(d, el.dataset.f);
      if (v === undefined || v === null) v = '';
      if (el.classList.contains('precio')) v = money(v);
      el.textContent = Array.isArray(v) ? v.join(', ') : String(v);
    });
    root.querySelectorAll('[data-c]').forEach(function (el) {
      var v = val(d, el.dataset.c), want = el.dataset.v, on;
      if (want === undefined) on = !!v;
      else if (Array.isArray(v)) on = v.indexOf(want) >= 0;
      else on = String(v) === want;
      el.classList.toggle('on', on);
    });
    root.querySelectorAll('img[data-img]').forEach(function (el) {
      var v = val(d, el.dataset.img);
      if (v) { el.src = v; el.hidden = false; } else { el.hidden = true; }
    });
    root.querySelectorAll('[data-if]').forEach(function (el) {
      var k = el.dataset.if, neg = k[0] === '!', v = val(d, neg ? k.slice(1) : k);
      var show = Array.isArray(v) ? v.length > 0 : !!v;
      el.classList.toggle('oculto', neg ? show : !show);
    });
    root.querySelectorAll('[data-repeat]').forEach(function (tpl) {
      var list = val(d, tpl.dataset.repeat) || [];
      var parent = tpl.parentNode;
      parent.querySelectorAll('[data-clon]').forEach(function (c) { c.remove(); });
      list.forEach(function (item) {
        var c = tpl.cloneNode(true); c.removeAttribute('data-repeat'); c.setAttribute('data-clon', ''); c.hidden = false;
        fill(c, item); parent.insertBefore(c, tpl);
      });
      tpl.hidden = list.length > 0;
    });
    document.documentElement.classList.add('con-datos');
  }

  window.Lothus = { fill: fill, money: money };
  if (window.LOTHUS_DATA) document.addEventListener('DOMContentLoaded', function () { fill(document, window.LOTHUS_DATA); });
})();
