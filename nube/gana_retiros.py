"""App Gana: revisar y cerrar retiros (16 dic). Desde GitHub -> Actions -> «Gana: retiros».

	python nube/gana_retiros.py estado
	python nube/gana_retiros.py pagado <id> [nota]       (ya lo pagaste por PayPal, banco o tarjeta regalo)
	python nube/gana_retiros.py rechazado <id> [nota]    (las monedas vuelven al usuario)
	python nube/gana_retiros.py abrir | cerrar            (activa o para los retiros en la app)
	python nube/gana_retiros.py propias                   (ofertas propias manuales pendientes de revisar)
	python nube/gana_retiros.py aprobar_propia <id> | rechazar_propia <id>
"""

import json
import os
import sys
import urllib.parse
import urllib.request


def pedir(metodo: str, ruta: str, cuerpo: dict | None = None, extra: dict | None = None) -> object:
	base = os.environ["SUPABASE_URL"].rstrip("/")
	clave = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
	req = urllib.request.Request(base + ruta, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None,
		headers={"apikey": clave, "Authorization": f"Bearer {clave}", "Content-Type": "application/json", **(extra or {})})
	with urllib.request.urlopen(req, timeout=60) as r:
		t = r.read()
	return json.loads(t) if t else None


def estado() -> None:
	filas = pedir("GET", "/rest/v1/gana_retiros?estado=in.(pendiente,aprobado)&order=created_at&select=id,user_id,cent,metodo,destino,marca,estado,created_at") or []
	if not filas:
		print("No hay retiros pendientes.")
	for r in filas:
		s = (pedir("GET", f"/rest/v1/gana_saldos?user_id=eq.{r['user_id']}&select=ganado,bloqueado") or [{}])[0]
		movs = pedir("GET", f"/rest/v1/gana_movimientos?user_id=eq.{r['user_id']}&select=tipo,monedas&monedas=gt.0") or []
		por_tipo: dict[str, int] = {}
		for m in movs:
			por_tipo[m["tipo"]] = por_tipo.get(m["tipo"], 0) + int(m["monedas"])
		print(f"#{r['id']}  {r['cent'] / 100:.2f} €  {r['metodo']}{' ' + r['marca'] if r.get('marca') else ''} -> {r['destino']}  "
			f"({r['estado']}, {r['created_at'][:16]})")
		print(f"     ganado en total: {s.get('ganado', 0)} monedas; de dónde: {por_tipo}; bloqueada: {s.get('bloqueado')}")
	pend = sum(r["cent"] for r in filas) / 100
	print(f"\nTotal a pagar: {pend:.2f} €")


def cerrar(est: str, rid: str, nota: str | None) -> None:
	r = pedir("POST", "/rest/v1/rpc/gana_cerrar_retiro", {"p_id": int(rid), "p_estado": est, "p_nota": nota})
	print(r)


def propias() -> None:
	filas = pedir("GET", "/rest/v1/gana_propias_hechas?estado=eq.pendiente&order=created_at&select=id,user_id,oferta,prueba,created_at") or []
	if not filas:
		print("No hay ofertas propias pendientes.")
	for f in filas:
		print(f"#{f['id']}  {f['oferta']}  ({f['created_at'][:16]})  prueba: {f.get('prueba') or '-'}")


def resolver_propia(pid: str, aprobar: bool) -> None:
	print(pedir("POST", "/rest/v1/rpc/gana_propia_resolver", {"p_id": int(pid), "p_aprobar": aprobar}))


def activar(si: bool) -> None:
	pedir("PATCH", "/rest/v1/settings?key=eq.gana_retiros_activos", {"value": 1 if si else 0}, {"Prefer": "return=minimal"})
	print("Retiros " + ("ABIERTOS" if si else "cerrados") + " en la app.")


if __name__ == "__main__":
	a = sys.argv[1:] or ["estado"]
	if a[0] in ("pagado", "rechazado"):
		cerrar(a[0], a[1], " ".join(a[2:]) or None)
	elif a[0] in ("abrir", "cerrar"):
		activar(a[0] == "abrir")
	elif a[0] == "propias":
		propias()
	elif a[0] in ("aprobar_propia", "rechazar_propia"):
		resolver_propia(a[1], a[0] == "aprobar_propia")
	else:
		estado()
