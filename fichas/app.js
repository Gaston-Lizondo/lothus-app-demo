/* Lothus · utilidades compartidas de panel, firma y vista */
(function () {
  var CFG = window.LOTHUS_CFG || {};
  var q = new URLSearchParams(location.search);

  function api(p) {
    if (!CFG.api) return Promise.reject(new Error('Falta configurar la dirección del sistema.'));
    return fetch(CFG.api, { method: 'POST', body: JSON.stringify(p), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) throw new Error(r.error || 'Error'); return r; });
  }

  // Credenciales de la página: el equipo entra con id + clave, el cliente con su token
  function cred() {
    var c = { tipo: q.get('tipo') };
    if (q.get('t')) c.t = q.get('t');
    if (q.get('id')) c.id = q.get('id');
    if (q.get('k')) c.k = q.get('k');
    return c;
  }
  function con(extra) { var c = cred(); for (var k in extra) c[k] = extra[k]; return c; }

  // Monta la ficha A4 en un iframe escalado al ancho disponible
  function montar(cont, pagina, data) {
    return new Promise(function (res) {
      cont.innerHTML = '';
      var wrap = document.createElement('div'); wrap.className = 'a4-wrap';
      var fr = document.createElement('iframe'); fr.className = 'a4'; fr.src = pagina; fr.setAttribute('title', 'Documento');
      wrap.appendChild(fr); cont.appendChild(wrap);
      function escalar() { var s = Math.min(1, wrap.clientWidth / 794); fr.style.transform = 'scale(' + s + ')'; wrap.style.height = (1123 * s) + 'px'; }
      window.addEventListener('resize', escalar);
      fr.onload = function () {
        var w = fr.contentWindow;
        (w.document.fonts ? w.document.fonts.ready : Promise.resolve()).then(function () {
          if (data) w.Lothus.fill(w.document, data);
          escalar();
          var imgs = Array.prototype.slice.call(w.document.images);
          Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }))
            .then(function () { res(fr); });
        });
      };
      escalar();
    });
  }

  // PDF de una página a partir de la ficha montada
  function pdf(fr, nombre) {
    var w = fr.contentWindow, hoja = w.document.querySelector('.hoja');
    var prev = fr.style.transform; fr.style.transform = 'none';
    return html2canvas(hoja, { scale: 2.5, useCORS: true, backgroundColor: '#ffffff', windowWidth: 794 }).then(function (cv) {
      fr.style.transform = prev;
      var doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
      doc.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
      doc.setProperties({ title: nombre.replace(/\.pdf$/, ''), author: 'Lothus Car Wash' });
      return { dataUri: doc.output('datauristring'), blob: doc.output('blob') };
    });
  }

  function descargar(blob, nombre) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  function aviso(txt, tipo) {
    var el = document.getElementById('aviso'); if (!el) return;
    el.textContent = txt; el.className = 'aviso ' + (tipo || ''); el.hidden = !txt;
  }

  function nombreArchivo(r) {
    var pref = { ot: 'Orden de trabajo', ceramico: 'Ficha ceramico', diagnostico: 'Diagnostico' }[r.tipo];
    return pref + ' ' + (r.data.numero || '') + '.pdf';
  }

  window.LothusApp = { api: api, cred: cred, con: con, q: q, montar: montar, pdf: pdf, descargar: descargar, aviso: aviso, nombreArchivo: nombreArchivo, cfg: CFG };
})();

/* Panel de firma con el dedo o el mouse */
function PadFirma(canvas) {
  var ctx = canvas.getContext('2d'), dibujando = false, vacio = true, ult = null;
  var ancho = 0;
  function ajustar() {
    var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width || Math.round(r.width) === ancho) return;
    var copia = null;
    if (!vacio) { copia = document.createElement('canvas'); copia.width = canvas.width; copia.height = canvas.height; copia.getContext('2d').drawImage(canvas, 0, 0); }
    ancho = Math.round(r.width);
    canvas.width = r.width * dpr; canvas.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000204'; ctx.lineWidth = 2.4;
    if (copia) ctx.drawImage(copia, 0, 0, r.width, r.height);
  }
  function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  canvas.addEventListener('pointerdown', function (e) { e.preventDefault(); ajustar(); canvas.setPointerCapture(e.pointerId); dibujando = true; ult = pos(e); ctx.beginPath(); ctx.arc(ult.x, ult.y, 1.1, 0, 7); ctx.fillStyle = '#000204'; ctx.fill(); vacio = false; canvas.dispatchEvent(new Event('cambio')); });
  canvas.addEventListener('pointermove', function (e) { if (!dibujando) return; var p = pos(e); ctx.beginPath(); ctx.moveTo(ult.x, ult.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ult = p; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { canvas.addEventListener(ev, function () { dibujando = false; }); });
  window.addEventListener('resize', ajustar); setTimeout(ajustar, 0); if (window.ResizeObserver) new ResizeObserver(ajustar).observe(canvas);
  return {
    vacio: function () { return vacio; },
    limpiar: function () { ctx.clearRect(0, 0, canvas.width, canvas.height); vacio = true; canvas.dispatchEvent(new Event('cambio')); },
    png: function () {
      // recorta el espacio vacío alrededor de la firma
      var w = canvas.width, h = canvas.height, d = ctx.getImageData(0, 0, w, h).data, x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (var y = 0; y < h; y += 2) for (var x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      var m = 12; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m); y1 = Math.min(h, y1 + m);
      var c = document.createElement('canvas'); c.width = x1 - x0; c.height = y1 - y0;
      c.getContext('2d').drawImage(canvas, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
      return c.toDataURL('image/png');
    }
  };
}
