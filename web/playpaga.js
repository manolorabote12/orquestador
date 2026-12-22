// Cabecera, pie y correo de contacto de las páginas de PlayPaga (las de Orquestador usan comun.js).
(function () {
  var c = window.ORQ || {};
  var correo = c.correo && c.correo.indexOf("__") !== 0 ? c.correo : "";
  var moneda = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="17" r="13" fill="#2b1d14"/><circle cx="16" cy="15" r="13" fill="#e8b33a" stroke="#2b1d14" stroke-width="2.5"/>' +
    '<circle cx="16" cy="15" r="8" fill="none" stroke="#b8841f" stroke-width="2"/><text x="16" y="20" text-anchor="middle" font-size="12" font-weight="900" fill="#2b1d14">€</text></svg>';
  var top = document.createElement("header");
  top.className = "top pp";
  top.innerHTML = moneda + "<span>PlayPaga</span>";
  document.body.prepend(top);
  var pie = document.createElement("footer");
  pie.className = "pp";
  pie.innerHTML = '<a href="playpaga-reglas.html">Reglas</a><a href="playpaga-privacidad.html">Privacidad</a><a href="playpaga-terminos.html">Términos</a>' +
    '<a href="playpaga-borrar-cuenta.html">Borrar mi cuenta</a>' + (correo ? '<a href="mailto:' + correo + '">' + correo + "</a>" : "") +
    "<span>© " + new Date().getFullYear() + " PlayPaga</span>";
  document.body.append(pie);
  var resp = c.responsable && c.responsable.indexOf("__") !== 0 ? c.responsable : "";
  document.querySelectorAll("[data-responsable]").forEach(function (el) { if (resp) el.textContent = resp; });
  document.querySelectorAll("[data-correo]").forEach(function (el) {
    if (correo) { el.textContent = correo; if (el.tagName === "A") el.href = "mailto:" + correo; }
  });
})();
