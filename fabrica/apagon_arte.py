"""Apagon (31 dic 2026): arte nuevo del juego de supervivencia electrica. Terror en cartoon oscuro.

	python apagon_arte.py [id1,id2...]   -> app/public/apagon/<id>_<v>.png | .ogg | .wav

Lo corre el workflow «Arte de la app» con que=apagon. Tope: ORQ_ARTE_APP_USD.
"""
import io
import json
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import arte_app as base  # noqa: E402

EST = ("stylized dark cartoon horror game character design, chunky exaggerated shapes, bold readable silhouette, hand-painted textures, "
	"muted sickly colors with one strong glowing accent color, creepy, original design, ")
POSE = (EST + "full body from head to feet, standing perfectly straight in a symmetrical A-pose, arms straight and held 40 degrees away from the body, "
	"open empty hands, legs slightly apart, seen exactly from the front, one single character, nothing in the hands, no weapon, no cape, no ground, no shadow, "
	"no text, plain flat light grey background, even studio light. ")
BICHO = (EST + "one single creature, full body completely visible with margin, three-quarter view, neutral standing pose, legs separated, no ground, no shadow, "
	"no text, plain flat light grey background, even studio light. ")
COSA = ("stylized dark cartoon game asset, chunky exaggerated shapes, slightly crooked, hand-painted textures, worn and rusty post-apocalyptic, original design, "
	"one single isolated object, completely visible with margin, three-quarter view from slightly above, no ground, no shadow, no people, no text, no letters, "
	"plain flat light grey background, even studio light. ")

HEROE = ("stylized dark cartoon video game hero character design, chunky exaggerated shapes, bold readable silhouette, hand-painted, warm natural human skin clearly visible on the face and neck, "
	"friendly readable face with normal small dark eyes with white sclera, visible nose and mouth, no glowing eyes, no mask, original design, "
	"full body from head to feet, standing perfectly straight in a symmetrical A-pose, arms straight and held 40 degrees away from the body, open empty hands, legs slightly apart, "
	"seen exactly from the front, one single character, nothing in the hands, no weapon, no cape, no ground, no shadow, no text, plain flat light grey background, even bright studio light. ")
HEROES = {
	"h_electricista": "a tired tough working-class electrician man, light tan skin, short brown beard, worn yellow hard hat with a small headlamp, dark teal work overalls with reflective orange stripes, thick orange rubber gloves, brown tool belt, heavy boots",
	"h_ingeniera": "a tough woman survivor, light freckled skin, short red hair, welding goggles resting on her forehead, patched mustard jacket, grey cargo trousers, brown gloves, heavy boots",
	"h_viejo": "a sturdy old man survivor, pale wrinkled skin, big white moustache, green wool beanie, brown knitted sweater with patches, blue work trousers, rubber boots",
	"h_guardia": "a strong woman survivor guard, dark brown skin, black braided hair in a bun, improvised body armor made of tyres and metal plates over a red shirt, black trousers, heavy boots",
}
PERSONAS = {
	"h_electricista": "a tired tough working-class electrician man, about six heads tall, short beard, worn yellow hard hat with a small headlamp, dark teal work overalls with reflective orange stripes, thick orange rubber gloves, brown tool belt, heavy boots",
	"h_ingeniera": "a tough woman engineer survivor, about six heads tall, short red hair, welding goggles on her forehead, patched mustard jacket, grey cargo trousers, heavy boots",
	"m_apagado": "a blacked-out neighbour, ordinary man in torn pajamas whose skin is charcoal black, his face is an empty dark hole with two tiny pale cyan glowing dots for eyes, black smoke-like cracks on arms",
	"m_susurro": "a very tall extremely thin shadow creature, glossy black skin, long arms reaching the knees with long claw fingers, small head without mouth, two round white glowing eyes",
	"m_farolero": "a monster man whose head is a broken old iron street lamp with cracked glass and a dying violet light inside, long ragged dark coat, thin iron arms",
	"m_bruto": "a huge hulking ogre-like shadow brute, enormous shoulders and fists, tiny head sunk in the chest, dark purple cracked skin with glowing magenta cracks, thick short legs",
	"m_operario": "a corrupted power company worker in a filthy white hazmat suit with a round dark visor showing one red glowing eye, thick black cables growing out of the back and shoulders",
	"m_madre_cobre": "a terrifying queen creature woven entirely from thick copper cables and wires, long cable hair, cracked white porcelain mask face, glowing orange core in the chest, elegant and monstrous",
	"m_payaso": "an abandoned fairground clown automaton, cracked white wooden face with a too wide painted smile, faded red and cream costume, exposed springs in the arms, glowing yellow eyes",
	"m_buzo": "a drowned old brass helmet diver monster, round helmet full of dark water with a glowing green anglerfish eye inside, rotten canvas suit covered with barnacles",
	"m_espantapajaros": "a sinister scarecrow monster, burlap sack head with stitched mouth and glowing amber eyes, straw coming out of ragged clothes, twisted branch arms",
	"m_enfermera": "a sinister hospital nurse monster, bandaged face without eyes, stained pale green uniform, long thin grey arms, glowing red veins",
	"m_maniqui": "a shop window mannequin monster, cracked pale plastic skin, no face at all, one arm longer than the other, black joints, dressed in half a torn dark suit",
	"m_cocinero": "a fat monstrous butcher cook, dirty bloodless grey skin, tall crooked chef hat, stained apron, a grinning mouth too big for his face, tiny glowing green eyes",
	"m_televisor": "a thin man in a wrinkled old brown suit whose head is an old cathode ray television showing a single glowing white eye on blue static",
	"m_minero": "a hunched dead miner monster, stone grey skin with glowing blue crystals growing from back and arms, dented miner helmet",
}
BICHOS = {
	"b_rata": "a giant mangy rat with copper wire sticking out of its fur, plug-shaped teeth, glowing cyan eyes, bald segmented tail like an electric cable",
	"b_perro": "a skinny skinless black hound made of tar with exposed ribs and glowing orange embers inside, long jaws",
	"b_polilla": "a giant horror moth with dusty grey wings fully spread showing a skull-like pattern, fat hairy body, many small glowing yellow eyes",
	"b_ojo": "a floating giant bloodshot eyeball wrapped in torn black electric cables hanging down like tentacles, glowing violet iris",
	"b_arana": "a fat spider with a body made of a cracked glass light bulb with a red glowing larva inside, eight thick black jointed cable legs",
	"b_gusano": "a giant fat pale worm rising upright with a round mouth full of circular teeth, black cables around its body",
	"b_ciervo": "a giant undead stag with bone face, huge antlers made of twisted lightning rods with small blue sparks, dark rotten fur",
	"b_cangrejo": "a big crab whose shell is a rusty car wreck with two dim headlights as eyes, huge iron claws",
	"b_babosa": "a fat black oil slug with a transparent back full of swallowed glowing light bulbs, two eye stalks",
	"b_cuervo": "a giant ragged crow with metal scissors beak, torn wings spread, three glowing white eyes",
	"b_lobo_montura": "a big noble grey wolf mount with a worn leather saddle, blue glowing scars, thick fur, friendly but scary",
	"b_mano": "a giant severed grey hand walking on its fingers like a spider, copper cables hanging from the wrist, one glowing yellow eye on the back of the hand",
	"b_medusa": "a floating jellyfish whose bell is an old torn fabric lampshade glowing violet inside, long thin black cable tentacles hanging down",
	"b_ciempies": "a long black centipede made of a chain of old power strips and plugs, many metal prong legs, glowing red socket eyes",
	"b_sapo": "a huge bloated toad with old car batteries growing on its back, acid green glowing belly, wide mouth",
	"b_erizo": "an angry hedgehog the size of a dog whose spikes are hundreds of rusty nails and screwdrivers, glowing orange eyes",
	"b_buho": "a big ragged black owl with two round car headlights as eyes, wings spread",
	"b_mimico": "an old wooden supply crate that is a monster, the lid open as a mouth full of long teeth and a purple tongue, four small claw legs",
	"b_transformador": "a colossal walking monster made from an electrical substation transformer with four thick pylon legs, ceramic insulators like horns, one huge glowing cyan eye",
}
COSAS = {
	"c_generador": "a big old diesel electric generator with a red flywheel, exhaust pipe, copper coils and a glowing amber gauge",
	"c_foco": "a tall improvised floodlight tower, tripod of welded pipes with one big square halogen spotlight on top, warm yellow glass",
	"c_torreta": "an improvised tesla coil turret, stacked copper rings, a big metal ball on top, wooden pallet base, blue glow",
	"c_valla": "one straight short section of electric fence, two thick wooden posts with white ceramic insulators and four horizontal wires, yellow warning plate without text",
	"c_muro": "one straight short section of scrap barricade wall made of car doors, planks and corrugated metal sheets",
	"c_poste": "a short crooked wooden electricity pole with one crossbar and three white ceramic insulators",
	"c_bateria": "a rack of big old car batteries tied with straps and thick red and black cables, green indicator light",
	"c_solar": "an improvised solar panel on a wooden frame, dark blue cracked cells",
	"c_molino": "a small improvised wind turbine made of oil barrels and metal blades on a lattice mast",
	"c_taller": "an open small workshop shed with a workbench, vise, hanging tools, corrugated tin roof and a hanging light bulb",
	"c_forja": "a small brick electric furnace forge with an anvil in front and glowing orange mouth",
	"c_huerto": "a raised wooden vegetable garden bed with cabbages and tomato plants under a purple grow lamp",
	"c_cocina": "an improvised outdoor kitchen stand with a barrel stove, a big pot, hanging pans and a small awning",
	"c_enfermeria": "a small military green medical tent with a folding bed inside and a big white cross on the roof",
	"c_cabana": "a small cozy survivor shack built from an old caravan and wood planks, round window with warm light, chimney",
	"c_comercio": "a trader stall made from an old delivery van with the side open as a counter, full of junk, striped awning, string of light bulbs",
	"c_deposito": "a rainwater tank on a wooden stand with a tap, blue plastic barrels and a funnel tarp on top",
	"c_refugio": "a fortified small brick house with boarded windows, metal door, antennas and a lamp over the door",
	"c_casa": "a creepy crooked abandoned two-floor suburban house, broken windows, missing roof tiles, dark red bricks",
	"c_bloque": "a creepy crooked abandoned three-floor apartment building corner with a closed shop at street level, broken balconies",
	"c_coche": "a rusty abandoned small sedan car with an open trunk, flat tires and broken windscreen",
	"c_furgon": "a wrecked white electric company maintenance van with a ladder on the roof, no logo",
	"c_farola": "a bent broken street lamp post with a hanging head",
	"c_arbol": "a dead twisted leafless tree with branches like claws",
	"c_contenedor": "a dented green trash dumpster overflowing with black bags",
	"c_caja": "a wooden supply crate with metal corners and a rope",
	"c_noria": "a small abandoned broken ferris wheel leaning to one side, faded colors",
	"c_torre_alta": "a tall leaning high voltage lattice pylon with broken hanging cables",
	"c_moto": "a rugged improvised survivor motorcycle with a sidecar, spiked bumper, big headlight and a battery pack",
	"a_llave": "a giant heavy red pipe wrench wrapped with leather on the handle",
	"a_hacha": "a brutal fire axe with a copper coil wrapped around the handle",
	"a_lanza": "a high voltage spear, long insulated pole with a forked copper tip and a blue glowing battery",
	"a_escopeta": "a chunky sawn-off double barrel shotgun with wooden stock and tape",
	"a_rayo": "a bulky lightning rifle built from a car battery, copper coils and glass tubes glowing cyan",
}
ICO = ("stylized dark cartoon game asset, chunky exaggerated shapes, thick dark outline, hand-painted with rich natural colors, slightly worn, original design, one single isolated object, "
	"completely visible with margin, three-quarter view, no frame, no border, no square, no ground, no shadow, no people, no text, no letters, plain flat light grey background, even studio light. ")
ICONOS = {
	"i_chatarra": "a pile of rusty scrap metal with a gear and a pipe", "i_madera": "three stacked rough wooden planks", "i_cable": "a coil of thick black electric cable with copper ends",
	"i_cobre": "three shiny orange copper ingots", "i_bombilla": "one glowing warm yellow light bulb", "i_bateria": "one old blue car battery", "i_tela": "a folded piece of dirty olive green cloth",
	"i_lata": "an open tin can of beans", "i_agua": "a plastic bottle of clean blue water", "i_gasolina": "a red metal jerrycan", "i_municion": "four red shotgun shells", "i_nucleo": "a glowing cyan crystal heart wrapped in black tar",
	"i_venda": "a small white first aid kit box with a red cross", "i_guiso": "a steaming bowl of stew", "i_pegar": "a heavy red pipe wrench", "i_usar": "one single thick orange rubber work glove", "i_construir": "a heavy steel hammer with a wooden handle",
	"i_mapa": "a folded worn city map with a red cross", "i_mochila": "a bulging old canvas backpack", "i_bestias": "an old black book with one glowing yellow eye on the cover", "i_gente": "an old brown leather armchair next to a warm oil lamp",
	"i_rayo": "a bold yellow electric lightning bolt", "i_vida": "a red anatomical cartoon heart", "i_hambre": "a roasted chicken drumstick", "i_sed": "one big blue water drop", "i_ruido": "an old grey siren loudspeaker", "i_noche": "a pale crescent moon with a skull face",
	"i_casco": "a yellow hard hat with headlamp", "i_chaleco": "a heavy insulated armored vest with copper plates", "i_trato": "an old brass weighing scale", "i_pausa": "a rusty metal gear",
}
# Version 0.2 (31 dic): oscuro y mas serio. Proporciones humanas, texturas sucias, menos colorines.
SERIO = ("dark gritty stylized 3D horror survival game character, realistic human proportions about seven heads tall, detailed worn dirty materials, hand-painted grim textures, "
	"desaturated colors with one strong accent, cinematic, unsettling, original design, full body from head to feet, standing straight in a symmetrical A-pose, arms straight and held 40 degrees "
	"away from the body, open empty hands, legs slightly apart, seen exactly from the front, one single character, nothing in the hands, no weapon, no ground, no shadow, no text, "
	"plain flat light grey background, bright even studio light, clearly visible details in the dark areas. ")
SERIO_COSA = ("dark gritty stylized 3D horror survival game asset, realistic proportions, detailed worn dirty materials, rust, moss and grime, hand-painted grim textures, desaturated colors, original design, "
	"one single isolated object completely visible with margin, three-quarter view from slightly above, no ground, no shadow, no people, no text, no letters, plain flat light grey background, bright even studio light. ")
PRUEBA = {
	"p_heroe": (SERIO + "a tired tough electrician man in his thirties, natural skin, short dark beard, scratched dirty yellow hard hat with a headlamp, dark grey work jacket with torn reflective stripes, tool belt, thick rubber gloves, heavy muddy boots", 832, 1216),
	"p_monstruo": (SERIO + "a horrifying tall emaciated creature that was once a man, charcoal grey cracked skin stretched over bones, too long arms with long bony fingers, head tilted with an open jaw torn too wide, hollow eye sockets with a faint cold cyan glow, electric cables growing under the skin", 832, 1216),
	"p_edificio": (SERIO_COSA + "an abandoned decaying two-floor hospital entrance building with broken windows, collapsed corner, stained concrete walls with ivy, a rusty metal awning and a boarded double door", 1024, 1024),
	"p_escena": ("dark gritty stylized 3D horror survival game screenshot, high angle isometric camera, a lone electrician with a yellow hard hat and flashlight walking through a ruined foggy street at night, abandoned hospital, "
		"wrecked cars, wet asphalt, sparking electricity poles, thin tall creatures with glowing eyes lurking at the edge of the light, warm floodlight against cold blue night, volumetric fog, highly detailed, no text, no interface", 1600, 896),
	"p_mundo": ("dark gritty hand-painted fantasy world map of a devastated modern region seen from high above at a slight angle, ruined city in the center, dark forest, snowy jagged mountains, a flooded dam, a nuclear power plant with two cooling towers, "
		"an open pit mine, a small lit survivor village, an abandoned fairground, winding cracked roads connecting everything, patches of black fog, muted colors, highly detailed, no text, no letters, no labels, no icons, no border", 1920, 1088),
}
# Estilo definitivo (31 dic, 12:22): 3D con aspecto de dibujo animado de los anos 30 y toque oscuro. Todo original.
TINTA = ("1930s rubber hose animation style, vintage hand-inked cartoon, bold uneven black ink outlines, flat watercolor and gouache cel painting, limited aged palette of cream, sepia, teal and dull red, "
	"dark spooky vintage cartoon mood, original design, ")
T_POSE = ("full body from head to feet, standing straight in a symmetrical A-pose, arms straight and held 45 degrees away from the body with a clear gap between arms and body, open empty hands, legs apart with a clear gap, "
	"seen exactly from the front, one single character, nothing in the hands, no weapon, no ground, no shadow, no text, plain flat light grey background, bright even flat light. ")
T_COSA = ("one single isolated object completely visible with margin, three-quarter view from slightly above, simple chunky wobbly shapes, no ground, no shadow, no people, no text, no letters, plain flat light grey background, bright even flat light. ")
TPRUEBA = {}
for _v, _h in (("a", "round oversized head, about four heads tall, sturdy tubular rubber hose arms and legs"), ("b", "slightly oversized head, about five heads tall, lanky tubular rubber hose arms and legs")):
	TPRUEBA["t_heroe_" + _v] = (TINTA + T_POSE + _h + ", a tired brave electrician man, warm skin, big white oval eyes with solid black pupils, thick black moustache, worn yellow hard hat with a small round lamp, "
		"teal work overalls over a cream shirt, big puffy cream work gloves, brown tool belt, big round brown boots", 832, 1216)
	TPRUEBA["t_apagado_" + _v] = (TINTA + T_POSE + _h + ", a creepy ghoul that was once a neighbour, ash grey skin, torn striped pajamas, head like a cracked burnt-out light bulb with a broken filament inside, huge hollow black eyes with one tiny pale dot, "
		"far too wide crooked grin with long teeth, long thin fingers", 832, 1216)
TPRUEBA["t_bloque"] = (TINTA + T_COSA + "a crooked haunted old apartment building with a closed shop at street level, the facade subtly looks like a sad scary face, windows like tired eyes, boarded crooked door, leaning chimney, peeling cream plaster and dull red bricks", 1024, 1024)
TPRUEBA["t_arbol"] = (TINTA + T_COSA + "a dead twisted leafless tree with claw-like branches and a hollow in the trunk that looks like a screaming face", 1024, 1024)
TPRUEBA["t_escena"] = (TINTA + "screenshot of a horror survival video game with a high angle camera, a small electrician with a yellow hard hat and a lamp in the middle of a dark crooked haunted street at night, crooked buildings with sad faces, bent street lamps, "
	"wrecked old cars, grinning bulb-headed ghouls creeping at the edge of the warm light, deep ink black shadows, aged film grain and vignette, no text, no interface", 1600, 896)
TPRUEBA["t_mundo"] = (TINTA + "illustrated world map of a haunted region seen from high above at a slight angle, crooked ruined city in the center, dark forest, jagged snowy mountains, a dam, a nuclear power plant with two cooling towers with angry faces, an open pit mine, "
	"a small lit village, an abandoned fairground, winding roads, black ink fog at the edges, highly detailed, no text, no letters, no labels, no icons, no border", 1920, 1088)
UI = {
	"u_panel": ("one single empty rectangular game user interface panel, dark charcoal riveted metal plate, thin worn yellow and black hazard edge, large completely plain dark center, stylized dark cartoon, seen exactly from the front, symmetrical, "
		"no text, no letters, perfectly flat solid pure bright magenta (#ff00ff) background", 1280, 960),
	"u_boton": ("one single empty wide rectangular game button, dark worn metal plate with four rivets and thin amber glowing edge, plain center, stylized dark cartoon, seen exactly from the front, symmetrical, no text, no letters, "
		"perfectly flat solid pure bright magenta (#ff00ff) background", 1280, 512),
	"u_redondo": ("one single empty round game button, dark worn metal disc with rivets and thin amber glowing ring, plain dark center, stylized dark cartoon, seen exactly from the front, no text, no symbol, "
		"perfectly flat solid pure bright magenta (#ff00ff) background", 768, 768),
	"u_logo": ("the emblem of a horror survival game, a cracked light bulb with a dying orange filament shaped like a skull, wrapped by broken black cables with small sparks, thick shapes, stylized dark cartoon, centered, no text, no letters, "
		"perfectly flat solid pure bright magenta (#ff00ff) background", 1024, 1024),
}
ESCENAS = {
	"e_portada": ("stylized dark cartoon horror game key art, a lone electrician with a yellow hard hat and headlamp stands with his back to us in front of a small fortified base lit by warm floodlights "
		"and sparking electric fences, a pitch black ruined city behind with hundreds of glowing eyes in the darkness, a gigantic silhouette of a monster among the towers, dramatic contrast "
		"between warm light and black night, thick shapes, painterly, no text, no letters, no logo", 1600, 896),
	"t_asfalto": ("seamless tileable top-down game ground texture, old cracked dark asphalt with moss and small debris, stylized hand-painted cartoon, low contrast, flat even light, no objects, no text", 1024, 1024),
	"t_tierra": ("seamless tileable top-down game ground texture, dark brown packed dirt with dead grass tufts and small stones, stylized hand-painted cartoon, low contrast, flat even light, no text", 1024, 1024),
	"t_acera": ("seamless tileable top-down game ground texture, dirty broken grey concrete pavement tiles with weeds, stylized hand-painted cartoon, low contrast, flat even light, no text", 1024, 1024),
}
MUSICA = {
	"noche": (90, 70, "D minor", "dark horror ambient game music, low electric hum drone, distant metallic scrapes, detuned strings, slow heartbeat pulse, whispers texture, dread, instrumental, no vocals"),
	"asalto": (80, 128, "C minor", "tense horror action game music, distorted industrial drums, buzzing electricity synth bass, frantic staccato strings, alarms, survival siege, instrumental, no vocals"),
	"dia": (90, 78, "A minor", "melancholic post-apocalyptic game music, lonely acoustic guitar, soft old radio crackle, warm low cello, fragile hope, instrumental, no vocals"),
}
SFX = {
	"zap": ("strong short electric arc zap, high voltage discharge", .5), "golpe": ("heavy metal wrench hitting flesh, wet thud", .4),
	"fallo": ("fast heavy tool swing whoosh", .35), "plomos": ("big electrical breaker trips with a loud clunk and power down whine", 1.8),
	"arranca": ("old diesel generator starting up", 2.2), "zumbido": ("diesel generator running steadily, continuous loop", 6.0),
	"saquear": ("rummaging through metal junk and drawers", 1.0), "construir": ("hammering metal and wood quickly", .9),
	"grito1": ("horrible distorted monster screech, close", 1.0), "grito2": ("deep guttural monster growl", 1.0), "muere": ("monster burning in electricity and dissolving, sizzling", 1.0),
	"dano": ("man grunts in pain, short", .5), "alarma": ("old air raid siren rising once, far away", 4.0), "amanece": ("low warm bell and electric lights turning on one by one", 2.5),
	"viento": ("cold night wind in an empty city, metal creaks, continuous ambience", 9.0), "disparo": ("sawn-off shotgun blast", .9),
}


def main(ids: str) -> int:
	from arte import musica_ia, sfx_ia
	cli = base.cliente()
	todo = {k: (POSE + t, 832, 1216) for k, t in PERSONAS.items()}
	todo |= {k: (HEROE + t, 832, 1216) for k, t in HEROES.items()}
	todo |= {k: (BICHO + t, 1024, 1024) for k, t in BICHOS.items()}
	todo |= {k: (COSA + t, 1024, 1024) for k, t in COSAS.items()}
	todo |= {k: (ICO + t, 768, 768) for k, t in ICONOS.items()} | UI
	todo |= ESCENAS | PRUEBA | TPRUEBA
	dest = base.RAIZ / "app" / "public" / "apagon"
	dest.mkdir(parents=True, exist_ok=True)
	pl = Path(__file__).parent / "plantillas" / "runpod"
	if ids == "prueba":
		ids = ",".join(PRUEBA)
	if ids == "tinta":
		ids = ",".join(TPRUEBA)
	if ids == "iconos":
		ids = ",".join(list(ICONOS) + list(UI))
	for k in (ids.split(",") if ids else list(todo) + ["m-" + x for x in MUSICA] + ["s-" + x for x in SFX]):
		semilla, _, resto = k.partition("@")
		k, extra = semilla, int(resto or 0)
		for v in range(2):
			if cli.usd >= base.tope():
				print("tope de gasto")
				return 0
			s = 4100 + v * 97 + extra * 1000 + len(k)
			try:
				if k.startswith("m-"):
					seg, bpm, clave, tags = MUSICA[k[2:]]
					enc = {"etiquetas": tags + f", {bpm} BPM", "segundos": seg, "bpm": bpm, "tonalidad": clave, "semilla": s}
					a = musica_ia.igualar(musica_ia.bucle(musica_ia.decodificar(cli.generar(json.loads((pl / "musica_acestep.json").read_text()), musica_ia.valores(enc, 0))[0])))
					subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(musica_ia.SR), "-ac", "2", "-i", "pipe:0", "-c:a", "libvorbis", "-q:a", "3",
						str(dest / f"{k}_{v}.ogg")], input=a.astype("float32").tobytes(), check=True, timeout=120)
				elif k.startswith("s-"):
					desc, seg = SFX[k[2:]]
					enc = {"id": k, "prompt": f"{desc}, realistic cinematic horror game foley, isolated, no music, no voice", "segundos_modelo": max(2.0, round(seg + .8, 1)), "segundos": seg, "semilla": s}
					m = sfx_ia.recortar(musica_ia.decodificar(cli.generar(json.loads((pl / "sfx_stableaudio.json").read_text()), sfx_ia.valores(enc, 0))[0]), seg)
					sfx_ia.guardar_wav(m, dest / f"{k}_{v}.wav")
				else:
					t, w, h = todo[k]
					base.generar(cli, t, w, h, s).save(dest / f"{k}_{v}.png")
				print(k, v, round(cli.usd, 4), flush=True)
			except Exception as e:  # noqa: BLE001
				print("FALLO", k, v, type(e).__name__, str(e)[:300], flush=True)
	return 0


if __name__ == "__main__":
	sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else ""))
