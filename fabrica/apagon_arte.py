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
TB = ("one single creature, full body completely visible with margin, three-quarter view, neutral standing pose, legs clearly separated, simple chunky shapes, no ground, no shadow, no text, plain flat light grey background, bright even flat light. ")
TI = ("one single isolated object icon, completely visible with margin, three-quarter view, simple chunky shape, no frame, no border, no ground, no shadow, no people, no text, no letters, plain flat light grey background, bright even flat light. ")
OJOS = "vintage 1930s cartoon face, "
T_HEROES = {
	"h_electricista": "lanky tall clean-shaven young electrician man, no moustache, messy dark brown hair sticking out, big tired white oval eyes with black pupils and heavy bags under them, long pointed nose, yellow hard hat with a small round lamp, "
		"closed navy blue work jacket with two cream reflective bands, dull red scarf, grey trousers, big puffy cream gloves, brown tool belt, big brown boots",
	"h_ingeniera": "tough engineer woman, big white oval eyes with black pupils, short wild red hair, round brass goggles on her forehead, mustard jacket, dark teal trousers, puffy cream gloves, big boots",
	"h_viejo": "sturdy old man, big white oval eyes with black pupils, huge white beard, green wool beanie, brown knitted sweater with patches, blue trousers, puffy cream gloves, rubber boots",
	"h_guardia": "strong guard woman, dark brown skin, big white oval eyes with black pupils, black hair in a bun, armor vest made of tyre rubber over a dull red shirt, dark trousers, puffy cream gloves, big boots",
	"h_clara": "kind mother woman, big white oval eyes with black pupils, long wavy brown hair, cream dress with teal apron, simple shoes, gentle worried smile",
	"h_leo": "small eight year old boy, very big round head, big white oval eyes with black pupils, messy brown hair, striped teal and cream sweater, short trousers, a too big toy yellow helmet",
	"h_tendera": "plump cheerful shopkeeper woman, big white oval eyes with black pupils, grey curly hair, dull red headscarf, big brown coat full of pockets with tools, fingerless gloves",
}
T_PERSONAS = {
	"m_apagado": "creepy ghoul that was once a neighbour, head is a cracked burnt-out light bulb with a skull-like face, huge hollow black eyes with a tiny pale dot, wide crooked toothy grin, torn striped pajamas, thin dark grey arms with long fingers",
	"m_susurro": "very tall extremely thin ink-black shadow man, long arms with long claw fingers, small head, two huge empty round white eyes, wide thin stitched smile",
	"m_farolero": "sinister lamplighter whose head is a broken old iron street lamp with a violet flame that has angry eyes, long ragged dark coat, thin arms",
	"m_bruto": "huge hulking ogre with enormous shoulders and fists, tiny head with angry white eyes and a big underbite with teeth, dark purple skin, torn trousers, short thick legs",
	"m_operario": "corrupted power company worker in a dirty cream hazmat suit, round black visor with one big angry red cartoon eye inside, black cables hanging from the back",
	"m_madre_cobre": "terrifying elegant queen woven from thick orange copper cables, long cable hair, cracked white porcelain mask face with black hollow eyes weeping ink, long cable dress split into two legs",
	"m_payaso": "evil abandoned fairground clown automaton, cracked white wooden face, huge toothy grin, pie-cut eyes, faded red and cream costume with ruffled collar, spring arms",
	"m_buzo": "drowned old diver monster, big round brass helmet full of dark water with one big green eye staring from inside, rotten canvas suit with barnacles",
	"m_espantapajaros": "sinister scarecrow, burlap sack head with a stitched wide smile and black button eyes, ragged hat, straw coming out of patched clothes, branch hands",
	"m_enfermera": "sinister hospital nurse monster, bandaged face with only a wide toothy smile, small white cap, stained pale green uniform, long thin grey arms",
	"m_maniqui": "cracked shop window mannequin monster, pale smooth head with a face badly painted on it, black ball joints, half a torn dark suit",
	"m_cocinero": "fat monstrous butcher cook, grey skin, tall crooked chef hat, stained apron, grinning mouth far too big for his face, tiny evil eyes",
	"m_televisor": "thin man in a wrinkled brown suit whose head is an old television set, the screen shows two angry white cartoon eyes and a jagged smile",
	"m_minero": "hunched dead miner, stone grey skin, hollow eyes, teal crystals growing from the back and shoulders, dented miner helmet, ragged shirt",
	"m_radiactivo": "melting swollen nuclear plant worker monster, acid green slimy skin dripping, gas mask with big round lenses, torn yellow suit",
	"m_cientifico": "mad laboratory scientist monster, two heads sewn together, broken round glasses, long dirty cream lab coat, black rubber gloves",
	"m_yeti": "huge shaggy pale blue mountain beast with long arms, horns, black hollow face with two white eyes and icicle teeth",
}
T_BICHOS = {
	"b_rata": "a mean fat rat with big teeth, evil white eyes with black pupils and a long tail like an electric cable with a plug at the end",
	"b_perro": "a skinny ink-black tar hound dripping black drops, long jaws full of teeth, white angry eyes",
	"b_polilla": "a big fat horror moth with wide open cream wings with a skull pattern, hairy body, sad evil eyes",
	"b_ojo": "a floating giant bloodshot cartoon eyeball with torn black cables hanging down like tentacles",
	"b_arana": "a fat spider whose body is a big red cracked glass light bulb with a toothy grin, eight thick black jointed legs",
	"b_gusano": "a giant fat pale pink worm rising upright with a round mouth full of teeth and two small mean eyes",
	"b_ciervo": "a giant undead stag with a cream skull head, huge antlers made of lightning rods, dark teal rotten fur, hollow eyes",
	"b_cangrejo": "a big angry crab whose shell is a rusty red car wreck with headlight eyes, huge claws",
	"b_babosa": "a fat black oil slug with two eye stalks, wide drooling mouth, light bulbs growing on its back",
	"b_cuervo": "a giant ragged black crow with wings spread, long beak like scissors, crazy white eyes",
	"b_lobo_montura": "a big noble grey wolf standing, worn brown leather saddle, dull red scarf, brave friendly eyes, thick fur",
	"b_mano": "a giant severed white cartoon glove hand walking on its fingers, copper cables at the wrist, one big eye on the back of the hand",
	"b_medusa": "a floating jellyfish whose bell is an old torn violet lampshade with a sad face, long thin black tentacles",
	"b_ciempies": "a long dark red centipede with many short legs, round segments like power sockets, grinning head with big teeth",
	"b_sapo": "a huge bloated acid green toad with old car batteries on its back, giant wide mouth, bulging eyes",
	"b_erizo": "an angry round hedgehog whose spikes are big rusty nails, furious eyebrows, gritted teeth",
	"b_buho": "a big ragged black owl with two round car headlights as eyes, wings half spread",
	"b_mimico": "an old wooden crate that is a monster, the lid open as a mouth full of long teeth with a purple tongue, two eyes on the lid, four small claw legs",
	"b_transformador": "a colossal walking monster made from a grey electrical transformer box with four thick legs, ceramic insulators like horns, one huge angry teal eye, toothy vent mouth",
	"b_murcielago": "a fat ragged purple bat with wings spread, giant mouth with fangs, tiny crazy eyes",
	"b_reactor": "a colossal boss monster, a cracked nuclear cooling tower with stubby thick legs and arms, furious face, acid green slime overflowing from the top",
}
T_COSAS = {
	"c_generador": "an old chunky red diesel electric generator with a flywheel, exhaust pipe and a dial", "c_foco": "a tall improvised floodlight, tripod of pipes with one big round yellow spotlight on top",
	"c_torreta": "a tesla coil turret, stacked copper rings on a wooden base, big metal ball on top", "c_valla": "one straight short section of electric fence, two thick wooden posts with white insulators and four horizontal wires",
	"c_muro": "one straight short section of barricade wall made of planks, a car door and corrugated metal", "c_poste": "a short crooked wooden electricity pole with one crossbar and white insulators",
	"c_bateria": "a wooden rack of big old teal car batteries with red and black cables", "c_solar": "a solar panel on a wooden frame, dark blue cells", "c_molino": "a small improvised wind turbine with metal blades on a lattice mast",
	"c_taller": "an open small workshop shed with a workbench, vise, hanging tools and crooked tin roof", "c_forja": "a small brick furnace forge with an anvil in front and orange glowing mouth", "c_huerto": "a raised wooden garden bed with cabbages and tomato plants",
	"c_cocina": "an outdoor kitchen stand with a barrel stove, big pot, hanging pans and striped awning", "c_enfermeria": "a small teal medical tent with a big cream cross on the roof", "c_cabana": "a small cozy crooked wooden shack with a round window and chimney",
	"c_comercio": "a trader market stall full of junk with a striped red and cream awning", "c_deposito": "a round wooden water tank on tall wooden legs with a tap", "c_refugio": "a small fortified brick house with boarded windows, metal door, antennas and a lamp over the door",
	"c_casa": "a creepy crooked abandoned two-floor wooden house, broken windows like sad eyes, porch, missing roof tiles, dull red walls", "c_bloque": "a crooked abandoned three-floor apartment building with a closed shop, broken windows, peeling cream plaster and dull red bricks",
	"c_coche": "a rusty abandoned old round 1930s car, flat tires, dull red", "c_furgon": "a wrecked old round cream delivery van with a ladder on the roof", "c_farola": "a bent old iron street lamp post", "c_arbol": "a dead twisted leafless tree with claw-like branches and a hollow like a screaming face",
	"c_pino": "a tall crooked dark teal pine tree with drooping spooky branches", "c_contenedor": "a dented green trash dumpster with bags", "c_caja": "a wooden supply crate with metal corners", "c_noria": "a small abandoned broken ferris wheel leaning to one side",
	"c_torre_alta": "a tall leaning high voltage lattice pylon", "c_moto": "a rugged old motorcycle with a sidecar and a big round headlight", "c_surtidor": "an old round-top red gasoline pump with a hose",
	"c_torre_nuclear": "a cracked concrete nuclear cooling tower", "c_reactor": "a round nuclear reactor vessel with pipes and acid green light in small windows", "c_bidon": "a dented yellow toxic waste barrel leaking acid green slime", "c_roca": "a big jagged dark grey rock with a bit of snow on top",
	"c_mina": "a mine entrance made of rock with a wooden beam frame, black tunnel and a lantern", "c_vagoneta": "an old rusty mine cart full of teal crystals", "c_tanque": "a tall glass laboratory specimen tank with green liquid and a creepy silhouette inside", "c_maquina": "a mad scientist control machine with dials, levers and coils",
	"c_mesa": "a dinner table with a cream tablecloth, plates and one candle", "c_silla": "a simple wooden chair", "c_cama": "an old iron bed with a patched teal blanket", "c_armario": "a crooked tall wooden wardrobe", "c_nevera": "an old rounded cream refrigerator", "c_sofa": "an old dull red sofa with torn cushions",
	"c_cuadro": "an old grey electrical fuse box cabinet with big switches and cables", "c_estante": "a wooden shelf full of jars and boxes", "c_camilla": "a hospital bed on wheels with stained cream sheets",
	"c_pinchos": "a round spike trap of sharpened wooden stakes on the ground", "c_bomba": "a homemade landmine, a round pressure cooker with wires and a red bulb", "c_mesa_plano": "a drawing desk with blue blueprints and a lamp", "c_almacen": "a sturdy wooden storage shed with a big door", "c_cama_perro": "a wooden animal stable with straw",
	"c_estatua": "a crooked stone fountain statue of a crying angel", "c_farolillo": "a wooden post with a warm paper lantern", "c_flores": "a wooden planter box with dull red flowers", "c_bandera": "a wooden pole with a torn yellow flag with a black lightning bolt",
	"a_llave": "a big heavy red pipe wrench, vertical", "a_hacha": "a fire axe with a copper coil around the handle, vertical", "a_lanza": "a long spear with a forked copper tip and a battery, vertical", "a_escopeta": "a chunky sawn-off double barrel shotgun", "a_rayo": "a bulky lightning rifle with copper coils and glass tubes",
	"a_bate": "a wooden baseball bat with nails, vertical", "a_motosierra": "a chunky red chainsaw", "a_ballesta": "a wooden crossbow with a car spring as bow",
}
T_ICONOS = dict(ICONOS) | {"i_bestias": "an old black book with one evil eye on the cover", "i_nucleo": "a glowing teal crystal heart wrapped in black tar", "i_vida": "a red cartoon heart", "i_plano": "a rolled blue blueprint", "i_cristal": "a cluster of teal crystals", "i_uranio": "an acid green glowing rock in a small jar",
	"i_molotov": "a glass bottle with a burning rag", "i_libro": "an open old notebook with a pencil", "i_nivel": "a golden star medal", "i_dormir": "a pillow with a crescent moon", "i_puerta": "a crooked wooden door half open", "i_botas": "a pair of big brown boots", "i_traje": "a thick yellow rubber protective suit"}
T_MAPA = (TINTA + "top-down illustrated treasure-map style game board of one small haunted valley seen from high above at a slight angle, like a painted overworld of a video game, the land fills the whole picture, no ocean, no continents: a crooked ruined town in the center, a dark pine forest on the right, "
	"jagged snowy mountains at the top left with a mine entrance, a nuclear power plant with two cooling towers at the top right, a small warm lit village at the bottom right, an abandoned fairground with ferris wheel at the bottom, a hospital on the left, winding dirt roads connecting all, black ink fog at the borders, no text, no letters, no labels, no icons")
T_UI = {
	"u_panel": (TINTA + "one single empty rectangular game user interface panel, dark charcoal wooden board with thick cream hand-inked border, large completely plain dark center, seen exactly from the front, symmetrical, no text, no letters, perfectly flat solid pure bright magenta (#ff00ff) background", 1280, 960),
	"u_boton": (TINTA + "one single empty wide rectangular game button, dark board with thick cream hand-inked border, plain dark center, seen exactly from the front, symmetrical, no text, no letters, perfectly flat solid pure bright magenta (#ff00ff) background", 1280, 512),
	"u_redondo": (TINTA + "one single empty round game button, plain dark charcoal disc with thick cream hand-inked ring, seen exactly from the front, no text, no symbol, perfectly flat solid pure bright magenta (#ff00ff) background", 768, 768),
	"u_logo": (TINTA + "a cracked light bulb with a skull face and a dying orange filament, broken black cables around, centered, no text, no letters, perfectly flat solid pure bright magenta (#ff00ff) background", 1024, 1024),
	"t_asfalto": (TINTA + "seamless tileable ground texture seen from directly above, old cracked dark grey street paving with a few ink cracks and stains, even light, no objects, no text", 1024, 1024),
	"t_acera": (TINTA + "seamless tileable ground texture seen from directly above, worn cream and grey floor tiles with ink cracks, even light, no objects, no text", 1024, 1024),
	"t_tierra": (TINTA + "seamless tileable ground texture seen from directly above, dark brown dirt with small ink dots, pebbles and short lines, even light, no objects, no text", 1024, 1024),
	"t_hierba": (TINTA + "seamless tileable ground texture seen from directly above, dark dull teal green grass with small ink strokes, even light, no objects, no text", 1024, 1024),
	"t_nieve": (TINTA + "seamless tileable ground texture seen from directly above, pale blue grey snow with a few ink strokes and small stones, even light, no objects, no text", 1024, 1024),
	"t_madera": (TINTA + "seamless tileable floor texture seen from directly above, old brown wooden floor planks with ink lines and knots, even light, no objects, no text", 1024, 1024),
	"t_roca": (TINTA + "seamless tileable ground texture seen from directly above, dark blue grey cave rock floor with ink cracks, even light, no objects, no text", 1024, 1024),
	"t_pared": (TINTA + "seamless tileable wall texture seen from the front, old peeling faded teal striped wallpaper with ink stains, even light, no objects, no text", 1024, 1024),
	"mundo": (T_MAPA, 1920, 1088),
	"e_portada": (TINTA + "wide movie poster illustration, a lanky young electrician with a yellow hard hat, navy jacket and red scarf holding up a lantern on the right side, surrounded by darkness full of grinning light-bulb-headed ghouls and white eyes, crooked town with broken street lamps behind, warm light against ink black night, empty dark area on the left, aged film grain, no text, no letters", 1600, 896),
	"e_cena": (TINTA + "warm cozy scene, a lanky young electrician without his hat, a kind woman with long brown hair and a small boy with a toy yellow helmet having dinner at a table under a hanging lamp, rainy night in the window, one white pair of eyes watching from outside, aged film grain, no text", 1600, 896),
	"e_oscuro": (TINTA + "an empty dinner table in a pitch dark room, three plates, one chair knocked over, open front door with fog and distant white eyes outside, a yellow toy helmet on the floor, only a flashlight beam, aged film grain, no text", 1600, 896),
	"e_palanca": (TINTA + "a gloved hand of an electrician in a navy jacket pulling down a huge old electrical lever in an underground control room, big sparks, a giant smiling face made of copper cables in the dark behind, aged film grain, no text", 1600, 896),
}
TODO_T = {k: (TINTA + T_POSE + OJOS + ("about five heads tall, long tubular rubber hose arms and legs, " if k != "h_leo" else "three heads tall, ") + t, 832, 1216) for k, t in T_HEROES.items()}
TODO_T |= {k: (TINTA + T_POSE + "tubular rubber hose arms and legs, " + t, 832, 1216) for k, t in T_PERSONAS.items()}
TODO_T |= {k: (TINTA + TB + t, 1024, 1024) for k, t in T_BICHOS.items()} | {k: (TINTA + T_COSA + t, 1024, 1024) for k, t in T_COSAS.items()}
TODO_T |= {k: (TINTA + TI + t, 768, 768) for k, t in T_ICONOS.items()} | T_UI
# «rubber hose» dibujaba mangueras y munecos en los objetos: estos van sin esas palabras.
TINTA2 = ("vintage 1930s hand-inked cartoon prop drawing, bold uneven black ink outlines, flat watercolor and gouache cel painting, limited aged palette of cream, sepia, teal and dull red, dark spooky vintage cartoon mood, inanimate object without face, original design, ")
TINTA3 = ("1930s vintage spooky cartoon creature, hand-inked, bold uneven black ink outlines, flat watercolor and gouache cel painting, limited aged palette, creepy, original design, ")
T_SUELO = "seamless tileable ground texture seen from directly above, completely flat, uniform, nothing on it, no objects, no text, even light, vintage hand-inked cartoon background painting, watercolor and gouache with a few black ink strokes, "
T_BIS = {k: (TINTA2 + T_COSA + v, 1024, 1024) for k, v in {
	"c_caja": "a closed wooden supply crate with metal corners and nails", "c_bandera": "a tall thin wooden pole planted in a small pile of stones with a torn yellow cloth flag with a black lightning bolt", "c_farolillo": "a short wooden post with a hook and a hanging round paper lantern",
	"c_pinchos": "a low round trap of many sharpened wooden stakes pointing up from a ring of dirt", "c_poste": "a crooked wooden utility pole with one horizontal crossbar and three small white ceramic insulators", "c_valla": "one straight short section of fence made of two thick wooden posts joined by four horizontal metal wires, white ceramic insulators",
	"c_muro": "one straight short section of barricade made of nailed wooden planks, an old car door and a corrugated metal sheet", "c_solar": "one tilted solar panel with dark blue cells on a simple wooden frame", "c_cuadro": "a tall grey metal electrical cabinet with four big switches and a yellow warning triangle",
	"a_lanza": "one long spear alone, wooden shaft, forked copper tip, small battery strapped below the tip, vertical", "a_rayo": "one bulky science fiction rifle alone, copper coils around the barrel, two glass tubes, wooden stock, side view", "a_bate": "one wooden baseball bat alone with many big nails through the top, vertical"}.items()}
T_BIS |= {k: (TINTA2 + TI + v, 768, 768) for k, v in {
	"i_chatarra": "a small pile of rusty gears, bolts and a bent pipe", "i_madera": "three stacked rough wooden planks", "i_cable": "a coil of black electric wire with copper ends", "i_cobre": "three stacked shiny orange copper bars", "i_casco": "an empty yellow hard hat with a small round lamp",
	"i_nivel": "a golden five-pointed star medal with a red ribbon", "i_plano": "a half unrolled blue paper blueprint with white lines", "i_rayo": "one bold yellow lightning bolt", "i_sed": "one big teal water drop", "i_tela": "a folded piece of olive green cloth", "i_trato": "an old brass balance scale with two hanging plates",
	"i_traje": "a yellow protective hazmat suit with hood, laid flat, empty", "i_pausa": "one rusty metal gear wheel", "i_municion": "three red shotgun shells with brass bottoms", "i_molotov": "a green glass bottle with a burning rag in the neck", "i_uranio": "a glowing acid green rock", "i_bombilla": "one glowing warm yellow light bulb"}.items()}
T_BIS |= {k: (TINTA3 + TB + v, 1024, 1024) for k, v in {
	"b_mano": "a giant severed hand in a dirty white glove crawling on its five fingers like a spider, cut copper cables sticking out of the wrist, one angry eye on the back of the hand", "b_medusa": "a floating jellyfish, the bell is a torn violet lampshade with an angry face, many long thin black tentacles hanging straight down, no legs, no arms",
	"b_ojo": "a huge bloodshot eyeball floating in the air with torn black cables hanging below it like tentacles, no legs, no arms, no body"}.items()}
_LIMPIO = "vintage hand-inked cartoon prop illustration, thick black ink outlines, flat gouache colors, one object only, nothing else, no text, no ground, plain flat light grey background, "
T_BIS |= {"c_valla": (_LIMPIO + "a short barbed wire fence section, two thick brown wooden posts connected by four black wires, empty space between the wires, three-quarter view", 1024, 1024),
	"c_pinchos": (_LIMPIO + "a wooden cheval de frise barricade, a horizontal log pierced by many crossed sharpened brown wooden stakes, three-quarter view", 1024, 1024),
	"i_rayo": (_LIMPIO + "a bold yellow lightning bolt symbol, flat, front view", 768, 768), "i_sed": (_LIMPIO + "a shiny blue water droplet, teardrop shape, front view", 768, 768)}
T_BIS |= {k: (_LIMPIO + v + ", seen from the front, centered", 768, 768) for k, v in {
	"d_hierba": "a tuft of dark dull green grass blades", "d_seca": "a tuft of dry yellow grass blades", "d_helecho": "a small dark green fern", "d_setas": "a cluster of three spooky red mushrooms with white dots", "d_setas2": "a cluster of tall thin glowing teal mushrooms",
	"d_huesos": "a small animal skull with two crossed bones", "d_papeles": "a few crumpled old newspaper sheets and a tin can", "d_piedras": "three small grey stones", "d_zarza": "a small thorny black bramble bush", "d_flor": "three wilted dark red flowers with stems", "d_calabaza": "a small rotten pumpkin with a spooky carved face",
	"d_cristal": "three small teal crystals growing from a rock", "d_nieve": "a small tuft of dry grass covered with snow", "d_hojas": "a small heap of orange and brown fallen leaves", "d_ojos": "a small dark bush with two white cartoon eyes peeking out", "d_tumba": "a small crooked grey gravestone", "d_ladrillos": "a small heap of broken red bricks", "d_tocon": "a small tree stump with an axe mark"}.items()}
# 0.4: caza, recoleccion, base y paisaje con volumen de verdad.
_C4 = "vintage 1930s hand-inked cartoon prop drawing, bold black ink outlines, flat gouache colors, limited aged palette, one single object completely visible with margin, three-quarter view from slightly above, simple chunky solid shapes, nothing else, no face, no text, no ground, no shadow, plain flat light grey background, bright even flat light, "
_B4 = "vintage 1930s hand-inked cartoon animal, bold black ink outlines, flat gouache colors, limited aged palette, one single animal, full body completely visible with margin, three-quarter view, standing on its legs, legs clearly separated, simple chunky shapes, no clothes, no ground, no shadow, no text, plain flat light grey background, bright even flat light, "
OBJ4 = {"c_arbusto": "a round dark green bush full of bright red berries", "c_arbusto_ojos": "a round dark black-green thorny bush with two big white cartoon eyes peeking out", "c_manzano": "a small old apple tree with thick trunk, dark green crown and many red apples", "c_tronco": "a fallen tree log lying on the ground with a broken branch and some moss", "c_tocon": "a tree stump with roots and an axe cut on top",
	"c_mata": "a big tuft of tall thick green grass blades", "c_helecho": "a dark green fern with wide curved leaves", "c_setas": "a cluster of three fat red mushrooms with white dots", "c_setas2": "a cluster of five tall teal mushrooms", "c_piedra": "a pile of three big grey boulders", "c_hierro": "a grey boulder with shiny orange copper ore veins", "c_cristales": "a cluster of big teal crystals growing from a dark rock",
	"c_piedritas": "four small round grey stones close together", "c_calabaza": "a big rotten orange pumpkin with a carved spooky face", "c_tumba": "a crooked old grey gravestone with a small mound of dirt", "c_huesos": "an animal skull on top of three crossed bones", "c_ladrillos": "a heap of broken red bricks", "c_basura": "two full black garbage bags and a dented tin can", "c_flor": "a clump of five dark red poppies with green leaves",
	"c_cactus": "a dead thorny black bramble bush with twisted branches", "c_torre": "a wooden watchtower, four thick legs, ladder, small platform with sandbags and a tin roof", "c_puerta": "a big sturdy wooden gate between two thick wooden towers, double doors with iron bands", "c_empalizada": "one straight short section of a tall wooden palisade wall made of sharpened logs tied with rope", "c_ballesta": "a big stationary wooden ballista on a base, loaded with a huge arrow",
	"c_cuartel": "a wooden barracks building with a red flag, a training dummy and a weapon rack at the door", "c_ayuntamiento": "a crooked old town hall with a clock tower, a lit round window, a porch and a big light bulb on the roof", "c_hoguera": "a campfire with crossed logs, orange flames and stones around", "c_secadero": "a wooden drying rack with hanging strips of meat", "c_gallinero": "a small wooden chicken coop with a ramp", "c_pozo": "a round stone water well with a small wooden roof and a bucket",
	"c_nido": "a big pulsating black tar nest with many glowing red eggs and copper cables", "c_caja_fuerte": "a big old grey steel safe with a round wheel handle", "c_tienda": "a patched canvas camping tent, open front", "c_barca": "an old small wooden rowing boat", "c_autobus": "an abandoned rusty old round 1930s bus, dull yellow, flat tires", "c_camion": "an overturned old cargo truck lying on its side, dull green", "c_iglesia": "a small crooked old stone church with a bell tower and broken windows", "c_columpio": "an abandoned rusty playground swing set",
	"a_pico": "a pickaxe with iron head and wooden handle, vertical"}
BIC4 = {"b_conejo": "a chubby brown rabbit with long ears, big white eyes with black pupils", "b_jabali": "a big angry dark brown wild boar with tusks and bristles", "b_gallina": "a plump white hen with red comb, startled eyes", "b_ciervo2": "a slim light brown deer doe with white belly, big innocent eyes", "b_zorro": "a sneaky thin orange fox with a bushy tail",
	"b_buho": "a big round dark blue owl standing with folded wings, two big yellow round eyes, angry eyebrows, small orange beak and feet", "b_ojo": "a giant white eyeball monster, one big red iris, standing on four short thick black cable legs", "b_erizo": "an angry brown hedgehog monster, body covered with short thick grey metal spikes, cream face and belly, small feet", "b_arana": "a fat spider monster with a round shiny red body, angry white eyes, big toothy grin and eight thick black jointed legs",
	"b_reactor": "a giant monster made of a wide grey concrete cooling tower, with thick stone arms and legs, furious face, acid green slime dripping from the top edge"}
OBJ5 = {"c_estatua": "an old round stone town fountain with a tall carved stone lightbulb statue in the center and green water", "c_seco": "a dead leafless old tree with a thick twisted trunk and a few thick crooked branches", "c_piedritas": "a flat heap of small smooth grey pebbles", "c_sauce": "a fat round bushy dark green tree with a thick short trunk", "c_abedul": "a tall old autumn tree with a thick pale trunk and a big orange leafy crown"}
ICO4 = {"i_fibra": "a bundle of green plant fibers tied with a cord", "i_piedra": "two grey stones", "i_bayas": "a handful of red berries with two leaves", "i_manzana": "one red apple", "i_carne": "a raw red steak with bone", "i_asado": "a cooked brown meat on a bone", "i_cuero": "a piece of brown animal hide", "i_cuerda": "a coil of beige rope", "i_seta": "one red mushroom with white dots", "i_hierro": "three stacked grey metal ingots", "i_huevo": "two white eggs", "i_zumo": "a glass jar of red juice",
	"i_mover": "a four-way arrow cross symbol in cream color", "i_girar": "a round circular arrow symbol in cream color", "i_ok": "a thick green check mark", "i_no": "a thick red X cross mark", "i_martillo": "a claw hammer with wooden handle", "i_escudo": "a round wooden shield with iron rim", "i_mapa2": "a round brass compass"}
# 0.5: pueblo, produccion y defensa.
_C6 = _C4.replace("plain flat light grey background", "three-quarter front view showing the front and one side, plain flat pure white background")
OBJ6 = {"c_aserradero": "a wooden sawmill, open shed with a big round steel saw blade cutting a log, stack of planks beside it", "c_cantera": "a small stone quarry, rocky pit with a wooden crane holding a cut stone block, cart with stones", "c_chatarreria": "a scrapyard shed made of rusty metal sheets, pile of car parts, gears and tires, a magnet crane", "c_fundicion": "a brick smelting furnace building with a tall chimney, glowing orange molten metal pouring spout and steel ingots",
	"c_telar": "a small weaving workshop with a big wooden loom on the porch, rolls of cloth and spools of thread", "c_destileria": "a distillery shed with a big round copper still, twisted copper pipes and two red fuel drums", "c_armeria": "a small armory workshop with an anvil, crates of cartridges and a shield sign over the door", "c_granja": "a small red barn with a fenced vegetable plot full of cabbages and carrots in front", "c_almacen": "a big wooden warehouse with wide open doors, crates, barrels and sacks inside",
	"c_taberna": "a crooked cozy tavern with a beer mug sign, warm lit windows, a barrel and a bench at the door", "c_casona": "a big two-floor wooden boarding house with many small lit windows, a porch and a patched roof", "c_calabozo": "a small stone jail building with a barred window, heavy door and a big padlock", "c_antena": "a tall radio antenna tower made of scrap metal with a satellite dish and a red bulb on top, small radio shack at the base", "c_puesto": "a round guard post made of stacked sandbags with a small red flag and a wooden spear rack",
	"c_clavos": "a homemade nail machine gun turret, rotating multi barrel gun on a thick iron tripod with an ammo box", "c_mortero": "a short fat iron mortar cannon on a round wooden base with a pile of round bombs", "c_llamas": "a homemade flamethrower turret made from a boiler tank with a brass nozzle and a small flame, on an iron base", "c_tesla": "a giant tesla coil tower, thick copper coil, big shiny metal sphere on top, heavy concrete base with cables", "c_muralla": "one straight short section of a tall thick stone castle wall with battlements reinforced with iron plates", "c_torre2": "a thick round stone defense tower with battlements, a wooden door and arrow slits", "c_portalon": "a massive iron city gate between two thick stone pillars with two lamps"}
OBJ7 = {"c_mortero": "an old siege howitzer, one very short and very wide black iron cannon barrel tilted upwards, mounted between two thick wooden wheels, three round black bombs on the floor", "c_muralla": "a wide flat rectangular stone garden wall panel, much wider than tall, made of big grey stone blocks with square battlements on top and two iron plates"}
GEN6 = {"h_panadera": "chubby baker woman, big white oval eyes with black pupils, brown hair in a bun, white baker hat, cream apron over a dull blue dress, puffy cream gloves, brown boots", "h_granjero": "tall thin farmer man, big white oval eyes with black pupils, straw hat, grey moustache, dull red checkered shirt, brown overalls, puffy cream gloves, big boots", "h_lenador": "big broad lumberjack man, big white oval eyes with black pupils, big ginger beard, dark green wool cap, orange checkered shirt, brown trousers with suspenders, puffy cream gloves, big boots",
	"h_ballestera": "slim archer woman, big white oval eyes with black pupils, short red hair, green hooded cloak, brown leather vest, dark trousers, puffy cream gloves, tall boots", "h_bruto": "huge muscular bald man with a big jaw, big white oval eyes with black pupils, scar on the head, sleeveless grey shirt, rope belt, dark trousers, puffy cream gloves, big boots", "h_doctora": "doctor woman, big white oval eyes with black pupils, dark skin, short curly black hair, round glasses, long white coat with a red cross, teal shirt, grey trousers, puffy cream gloves, shoes",
	"h_cura": "old thin priest man, big white oval eyes with black pupils, bald with white side hair, long plain black cassock with white collar, puffy cream gloves, black shoes", "h_mecanica": "young mechanic woman, big white oval eyes with black pupils, blonde ponytail, goggles on the forehead, grease stains, dull blue jumpsuit tied at the waist, white tank top, puffy cream gloves, big boots", "h_cartero": "skinny nervous postman man, big white oval eyes with black pupils, blue cap, blue jacket with brass buttons, red scarf, grey trousers, puffy cream gloves, worn shoes"}
ICO6 = {"i_acero": "three shiny steel bars", "i_verdura": "a green cabbage and two orange carrots", "i_feliz": "a round smiling yellow face with black pie-cut eyes", "i_serio": "a round neutral cream face with black pie-cut eyes and a straight mouth", "i_triste": "a round sad blue face with a tear", "i_loco": "a round crazy red face with spiral eyes and tongue out", "i_fuego": "an orange and red flame", "i_espada": "a short sword and an axe crossed", "i_arco": "a wooden crossbow", "i_estrella": "a golden five-point star", "i_calavera": "a white skull", "i_corazon": "two red hearts together", "i_bronca": "a clenched cream gloved fist with impact lines", "i_diario": "an old closed brown book with a bookmark", "i_cama": "a small wooden bed with a blue blanket", "i_cuerno": "a brass war horn", "i_cofre": "a closed wooden treasure chest with gold bands", "i_mas": "a thick cream plus symbol", "i_menos": "a thick cream minus symbol",
	"i_chill": "a striped hammock between two small palm trees", "i_normal": "an old lit light bulb", "i_dificil": "a cracked red light bulb with sparks", "i_total": "a broken black light bulb with a white skull inside"}
T_BIS |= {k: (_C4 + v, 1024, 1024) for k, v in (OBJ4 | OBJ5).items()} | {k: (_B4 + v, 1024, 1024) for k, v in BIC4.items()} | {k: (_C4.replace("three-quarter view from slightly above", "icon, front view") + v, 768, 768) for k, v in ICO4.items()}
T_BIS |= {k: (_C6 + v, 1024, 1024) for k, v in (OBJ6 | OBJ7).items()} | {k: (_C4.replace("three-quarter view from slightly above", "icon, front view") + v, 768, 768) for k, v in ICO6.items()} | {k: (TINTA + T_POSE + OJOS + "about five heads tall, long tubular rubber hose arms and legs, " + v, 832, 1216) for k, v in GEN6.items()}
T_BIS["u_aro"] = ("vintage 1930s hand-inked cartoon user interface element, one single empty round ring frame like an old ship porthole, thick worn brass and wood ring with four rivets, perfectly circular, seen exactly from the front, the inside of the ring is flat solid pure bright magenta (#ff00ff), the outside background is flat solid pure bright magenta (#ff00ff), no text, no symbol", 1024, 1024)
T_BIS |= {k: (T_SUELO + v, 1024, 1024) for k, v in {"t_asfalto": "old dark grey street asphalt with fine cracks", "t_acera": "worn square cream and grey floor tiles", "t_tierra": "dark brown dirt with tiny pebbles", "t_hierba": "dark dull green grass", "t_nieve": "pale blue grey snow with faint footprints of wind",
	"t_madera": "old brown wooden floor planks, all horizontal", "t_roca": "dark blue grey cave rock"}.items()}
T_BIS["t_pared"] = ("seamless tileable flat wallpaper pattern, faded teal and cream vertical stripes, old stains, vintage hand-inked cartoon background painting, watercolor and gouache, nothing on it, no objects, no text", 1024, 1024)
_VIN = "1930s vintage hand-inked cartoon film frame, bold black ink outlines, watercolor and gouache painting, limited aged palette of cream, sepia, teal and dull red, aged film grain, dark spooky mood, no text, "
T_BIS["e_cena"] = (_VIN + "a family of three having soup at a round table under a hanging lamp at night: a lanky young father with messy dark brown hair, long nose, navy blue jacket and red scarf, a mother with long wavy brown hair and a cream dress, and a small boy wearing a too big toy yellow hard hat; two white glowing eyes watch from the dark window", 1600, 896)
T_BIS["e_oscuro"] = (_VIN + "an empty dinner table with three soup plates in a very dark living room, one chair knocked over, the front door wide open with cold fog and many tiny white eyes in the darkness outside, a small toy yellow hard hat lying on the floor in a weak beam of light", 1600, 896)
T_BIS["e_palanca"] = (_VIN + "close view of a hand in a cream glove and navy blue sleeve pulling down a huge old electrical lever in an underground control room, big yellow sparks, behind in the darkness a giant smiling face made of orange copper cables", 1600, 896)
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


MUSICA |= {
	"noche30": (90, 66, "D minor", "spooky 1930s vintage jazz, slow sinister muted trumpet and bass clarinet, creeping upright bass, brushed drums, eerie theremin, old gramophone recording, haunted cartoon, instrumental, no vocals"),
	"asalto30": (80, 184, "C minor", "frantic 1930s big band swing, wild hot jazz, fast drums solo, screaming brass, honky tonk piano, chaotic cartoon chase, dark minor key, instrumental, no vocals"),
	"dia30": (90, 88, "A minor", "melancholic 1930s jazz, lonely clarinet, soft stride piano, light brushed drums, warm old gramophone recording, bittersweet vintage cartoon, instrumental, no vocals"),
}
SFX |= {"lluvia": ("steady rain falling on street, continuous loop", 9.0), "trueno": ("huge close thunder clap with long rumble", 3.5), "motosierra": ("chainsaw revving short burst", .6), "aullido": ("wolf howl in the distance", 2.5), "puerta": ("old wooden door creaks open", 1.2), "risa": ("creepy old cartoon villain giggle, vintage", 1.4)}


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
	if ids.startswith("t2:") or ids == "todotinta":
		# Todo el juego en el estilo definitivo.
		todo = TODO_T
		if ids.startswith("t2:n:"):
			ids = "t2:b:" + ",".join(k for g in ids[5:].split(",") for k in (globals()[g] if g in globals() else [g]))
		todo = TODO_T | (T_BIS if ids == "t2:bis" or ids.startswith("t2:b:") else {})
		ids = "t2:" + (",".join(T_BIS) if ids == "t2:bis" else ids[5:]) if ids.startswith("t2:b") and (ids == "t2:bis" or ids.startswith("t2:b:")) else ids
		ids = ids[3:] if ids.startswith("t2:") else ",".join(TODO_T)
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
