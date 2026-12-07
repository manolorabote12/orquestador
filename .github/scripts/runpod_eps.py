"""Endpoints de RunPod de la cuenta (id y nombre).

RunPod retiro la REST v1 (rest.runpod.io) el 15 de noviembre de 2026: su nombre ya ni resuelve.
La GraphQL (api.runpod.io/graphql) sigue y devuelve lo mismo en una sola llamada.

Uso:  python3 .github/scripts/runpod_eps.py orq-fabrica   -> imprime el id (vacio si no esta)
      from runpod_eps import endpoints, id_de
"""
import json
import os
import sys
import urllib.request


def endpoints() -> list[dict]:
	h = {"Authorization": "Bearer " + os.environ["RUNPOD_API_KEY"], "Content-Type": "application/json",
		"User-Agent": "Orquestador/1.0 (+https://github.com)"}
	q = json.dumps({"query": "query { myself { endpoints { id name workersMax } } }"}).encode()
	r = json.loads(urllib.request.urlopen(urllib.request.Request("https://api.runpod.io/graphql", data=q, method="POST",
		headers=h), timeout=60).read() or b"{}")
	return ((r.get("data") or {}).get("myself") or {}).get("endpoints") or []


def id_de(prefijo: str) -> str:
	return next((e["id"] for e in endpoints() if str(e.get("name", "")).startswith(prefijo)), "")


if __name__ == "__main__":
	print(id_de(sys.argv[1]) if len(sys.argv) > 1 else json.dumps(endpoints()))
