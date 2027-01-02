"""Baja el tamano de la textura de los modelos a lo que se ve en pantalla. python encoge.py  (edita m/*.glb)"""
import glob, io, json, os, struct
from PIL import Image
GRANDE = "c_casa c_bloque c_ayuntamiento c_iglesia c_autobus c_camion c_torre_nuclear c_noria c_torre_alta c_refugio c_mina c_taller c_cabana c_enfermeria c_comercio c_furgon b_reactor b_transformador b_ciervo m_madre_cobre".split()
for f in sorted(glob.glob(os.path.dirname(os.path.abspath(__file__)) + "/../m/*.glb")):
	k = os.path.basename(f)[:-4]; tope = 768 if k in GRANDE or k[:2] in ("h_",) else (256 if k[:2] == "f_" else 512); b = open(f, "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); bi = b[20 + n + 8:]
	nuevo = {}
	for i in j.get("images", []):
		v = j["bufferViews"][i["bufferView"]]; o = v.get("byteOffset", 0); im = Image.open(io.BytesIO(bi[o:o + v["byteLength"]])).convert("RGB")
		if max(im.size) > tope:
			im = im.resize((tope, tope), Image.LANCZOS); s = io.BytesIO(); im.save(s, "JPEG", quality=93, subsampling=0); nuevo[i["bufferView"]] = s.getvalue(); i["mimeType"] = "image/jpeg"
	if not nuevo: continue
	out = b""
	for x, v in enumerate(j["bufferViews"]):
		o = v.get("byteOffset", 0); d = nuevo.get(x, bi[o:o + v["byteLength"]]); out += b"\0" * (-len(out) % 4); v["byteOffset"] = len(out); v["byteLength"] = len(d); out += d
	out += b"\0" * (-len(out) % 4); j["buffers"][0]["byteLength"] = len(out); t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
	open(f, "wb").write(b"glTF" + struct.pack("<II", 2, 12 + 8 + len(t) + 8 + len(out)) + struct.pack("<I", len(t)) + b"JSON" + t + struct.pack("<I", len(out)) + b"BIN\0" + out)
