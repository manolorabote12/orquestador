"""Arte de la app (13 nov 2026): portadas ilustradas de los tipos de juego y carteles del taller.

Las tarjetas de los tipos de juego eran capturas de partida con arte simulado (cuadritos y formas):
la app parecia basica. Aqui se genera una portada ilustrada por genero con Z-Image en la GPU de
RunPod (el mismo endpoint de imagenes de la fabrica), todas con el mismo estilo de casa para que
el catalogo se vea como un conjunto.

	python arte_app.py generos [id1,id2...]   -> app/public/generos_arte/<id>.webp (360x640)
	python arte_app.py carteles                -> app/public/carteles/<id>.webp (720x400 / 720x1280)

Necesita RUNPOD_API_KEY y ORQ_COMFY=runpod://<endpoint de imagenes>. Tope: ORQ_ARTE_APP_USD
(por defecto 2 $): al llegar se para y deja lo que ya tenga. Lo corre el workflow «Arte de la app».
"""

import io
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from PIL import Image  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
FLUJO = Path(__file__).parent / "plantillas" / "runpod" / "crear_zimage.json"

ESTILO = ("polished stylized 3D cartoon mobile game key art, vibrant saturated colors, soft global illumination, "
	"rim light, cinematic composition, high detail, cute appealing characters with big expressive eyes, "
	"vertical poster composition, clear focal point in the center, depth of field background, "
	"original character designs, no famous characters, no brands, no car logos, no signs, no text, no letters, no words, "
	"no writing, no logo, no watermark, no user interface, no frame, no border")

## Lo que sale en cada portada (en ingles, el modelo lo entiende mejor). Personajes genericos y
## originales: nada de marcas ni personajes conocidos.
SUJETOS = {
	"plataformas": "a brave little fox hero leaping between floating grassy platforms over a sunny valley, golden coins in the air",
	"runner": "a cheerful kid running at full speed along a rooftop path at sunset, coins trailing, motion blur",
	"volador": "a tiny round bird flapping through a gap between green pipes in a bright sky with clouds",
	"horda": "a young wizard surrounded by a swarm of cute bats and slimes, glowing magic circle and orbiting fireballs, night meadow",
	"puzle": "a board of shiny colorful gems and candies exploding in a sparkling combo, magical glow",
	"torres": "cute cannon and crystal towers defending a winding path against a line of goofy goblins, fantasy valley",
	"carreras": "aerial view of open-wheel formula race cars speeding around a curve of a colorful track, tire smoke, crowd stands, realistic vehicles without eyes",
	"naves": "a small heroic spaceship firing lasers at colorful alien invaders, nebula and stars",
	"rompebloques": "a glowing ball smashing a wall of neon bricks, sparks and particles, retro arcade",
	"bloques": "colorful falling block pieces clearing a line with a bright flash, clean neon grid",
	"corredor": "a hero running down a three-lane jungle temple road jumping over a log, coins ahead",
	"serpiente": "a long friendly green snake slithering across a checkered garden lawn toward glowing red apples",
	"memoria": "rows of face-down cards with a few flipped showing cute animal pairs, magical table",
	"cajas": "a little warehouse robot pushing wooden crates onto glowing target tiles, cozy puzzle room",
	"preguntas": "a cheerful quiz show stage with big colorful answer buttons and confetti, spotlight",
	"apilar": "a tall tower of perfectly stacked colorful blocks reaching the clouds, one block swinging above",
	"topos": "cute moles popping out of holes in a lush garden, a wooden mallet mid-swing",
	"saltos": "a bouncy jelly creature jumping upward on floating platforms into the sky",
	"arena": "four cartoon brawlers clashing in a colorful circular arena, energetic action poses",
	"aldea": "a lively fortified village with walls and towers under attack by cartoon barbarians, isometric view",
	"ritmo": "glowing musical notes flying down neon lanes toward a stage, concert lights",
	"clicker": "a giant shiny golden cookie surrounded by coins and upgrades, sparkles, warm light",
	"cartas": "playing cards fanned on a green felt table, golden glow, cozy lamp",
	"rpg": "a young knight and a mage facing a big friendly-scary dragon in a turn-based battle, fantasy ruins",
	"laberinto": "a tiny explorer with a lantern in a stone maze, keys and doors, glowing coins",
	"golf": "a golf ball flying toward a flag on a floating island green, bright blue sky",
	"pesca": "a kid in a little boat casting a fishing line into a sparkling lake full of colorful fish",
	"fusion": "cute round creatures of growing sizes merging together in a glass jar with a burst of light",
	"tubos": "glass test tubes filled with layers of bright colored liquids being sorted, sparkling lab",
	"burbujas": "a cannon shooting colorful bubbles at a cluster of bubbles popping in a chain, fantasy forest",
	"imperio": "a miniature landscape where stone huts on the left turn into castles and then a modern city on the right, tilt-shift isometric view",
	"minas": "cute dwarf miners digging tunnels full of gems and gold, mine carts, cross-section view",
	"mazmorras": "a hero with a sword and shield entering a torchlit dungeon full of treasure chests and skeletons",
	"granja": "a cozy farm with crops, chickens, cows and a red barn, sunny morning",
	"mazo": "magical battle cards glowing above a wooden table with a hero card in front, fantasy duel",
	"aventura": "a young explorer at a crossroads in an enchanted forest, two glowing paths, storybook mood",
	"cocina": "a busy cartoon diner kitchen with a chef flipping burgers and happy customers waiting",
	"mahjong": "stacked ivory mahjong tiles with colorful symbols in a calm zen garden",
	"aparcamiento": "a cramped parking lot with colorful toy cars trying to get out, top-down view",
	"sopa": "a letter grid with highlighted hidden words glowing, cozy desk with a magnifying glass",
	"sudoku": "an elegant number grid on old paper with a pencil and a warm cup of tea",
	"nonograma": "a pixel picture of a cat being revealed on a grid with number clues, cozy",
	"cortar": "juicy fruits flying in the air being sliced by a blade swipe, splash of juice",
	"penaltis": "a soccer player taking a penalty kick, goalkeeper diving, stadium lights",
	"agujero": "a giant black hole in a toy city swallowing cars, trees and buildings",
	"ciudad": "a growing cartoon city with skyscrapers, parks and cranes, isometric",
	"canasta": "a basketball swishing through a hoop with sparkles, outdoor court at sunset",
	"espiral": "a bouncing ball falling down a twisting colorful helix tower",
	"buscaminas": "a grid field with numbered tiles and a cute flag, a hidden mine glowing",
	"conecta": "a vertical board with red and yellow discs about to connect four in a row",
	"damas": "close-up of a draughts board with flat round red and black discs stacked as kings, no chess pieces, warm lamp light",
	"billar": "a pool table with colorful balls breaking from the triangle, dramatic overhead lamp",
	"solitario": "solitaire cards cascading on a green table with a golden victory sparkle",
	"parchis": "a colorful ludo board with tokens racing home and dice rolling",
	"caida": "colorful pieces falling into a well and fitting perfectly, clean bright puzzle",
	"bolos": "a bowling ball striking pins that explode in all directions, neon alley",
	"mundo": "a blocky voxel world with a hero chopping trees and building a house at dawn",
	"royale": "cute rubber-duck heroes parachuting onto a tropical island battleground, storm circle in the distance",
	"cruzar": "a chicken hopping across roads with cars, rivers with logs and train tracks, voxel style",
	"arco": "an archer aiming at a distant target with flags showing wind, golden hour",
	"cubos": "a first-person view of hands building with colorful cubes in a voxel landscape",
	"parkour": "a runner leaping between rooftops and floating platforms high in the sky",
	"tienda": "a cozy little grocery store interior with fruit shelves, a cash register and a smiling shopkeeper",
	"futbol": "two cartoon soccer teams playing in a bright stadium, ball in the air",
	"terror": "a spooky but friendly haunted mansion hallway lit by a flashlight beam, cute ghost peeking from a doorway",
	"conduccion": "a small rounded generic delivery van with plain panels driving through colorful toy city streets, parcels on the roof",
	"zombis": "a first-person view of a hero with a toy blaster facing silly green cartoon zombies at night",
	"baloncesto": "a street basketball game on an urban court, player dunking, graffiti walls",
	"tenis": "a tennis player hitting a powerful forehand on a blue court, ball with motion trail",
	"karts": "cute characters racing go-karts on a colorful circuit with ramps and item boxes",
	"supervivencia": "a castaway building a campfire shelter on a tropical island at dusk, crafting tools",
	"triple": "colorful 3D tiles stacked in a pile with a tray of matched triples below, cozy",
	"tornillos": "a wooden board with colorful screws being unscrewed and metal plates falling",
	"hexas": "stacks of colorful hexagon tiles merging on a honeycomb board, satisfying",
	"autobus": "colorful buses waiting as matching colored passengers queue to board, top-down",
	"duelo": "two castles facing each other with cute troops charging across a river bridge, card battle",
	"escalada": "a small plain off-road buggy without face climbing a steep grassy hill with fuel cans, bumpy terrain",
	"tirachinas": "round birds launched from a slingshot toward a wobbly wooden tower with pigs, sunny",
	"plantas": "cheerful plants defending a garden lawn in lanes against goofy cartoon zombies",
	"palabra": "a grid of letter tiles turning green and yellow as a word is guessed, clean",
	"letras": "a wheel of letters connecting to fill a crossword, warm scenic background",
	"tycoon": "a cheerful businessman in a suit standing on top of a pile of gold coins in front of a row of colorful shops",
	"tragaperras": "a colorful slot machine spinning with coins bursting out and a tiny village behind",
	"reino": "a fantasy kingdom city with castle, farms and walls, armies marching out to conquer, isometric",
	"multitud": "a huge crowd of little blue people running through multiplier gates toward a giant boss",
	"pedidos": "a merge board of food items with customers placing orders, cozy cafe",
	"poder": "a small hero absorbing power from defeated monsters and growing bigger, tower of enemies",
	"diferencias": "two almost identical colorful pictures side by side with a circle on a difference",
	"rompecabezas": "jigsaw puzzle pieces of a mountain lake landscape almost complete on a wooden table, last pieces floating, no characters",
	"pintar": "a pixel art picture being colored by numbers, palette of paints, cozy",
	"cuchillos": "knives stuck in a spinning wooden log target, one knife flying toward it",
	"arquero": "a hooded archer hero shooting arrows at waves of monsters in a dungeon room",
	"flechas": "a grid of colorful arrows sliding out one by one, clean minimal puzzle",
	"numeros": "sliding number tiles merging into a glowing 2048 tile, clean pastel colors",
	"cartas_locas": "colorful crazy cards with numbers and wild cards flying out of a deck",
	"domino": "domino tiles laid in a winding line on a wooden table",
	"bloques_colores": "colored blocks sliding to doors of matching colors on a board",
	"tuberias": "pipes rotated to connect and water flowing through them, sparkling",
	"ajedrez": "a dramatic chessboard with a king in checkmate under a spotlight",
	"reversi": "a reversi board with black and white discs flipping in a wave",
	"buscar": "a cluttered magical attic full of hidden objects with a magnifying glass",
	"deslizar": "a sliding tile puzzle of a beautiful picture almost solved",
	"ahorcado": "a cute owl teacher pointing at a green chalkboard with blank lines and colorful chalk pieces",
	"flota": "a naval grid with little battleships and splashes from hits",
	"simon": "four big glowing colored buttons lighting up in sequence",
	"estrategia": "a tactical map with little armies on hex tiles, castles and banners",
	"autobatalla": "a chessboard arena where cute units fight automatically, merge stars glowing",
	"gemas": "heroes attacking a monster with bursts of matched gems below them",
	"coleccionables": "a fan of three glowing fantasy cards seen from behind with ornate golden backs, magic sparks, a small dragon creature flying above them, enchanted table",
	"roguelike": "a small adventurer with a torch exploring a stone dungeon corridor with treasure chests and spike traps, purple glow",
	"bombas": "a little bomber hero in a maze of crates with a bomb exploding",
	"artilleria": "cartoon tanks on hills firing arcing shells with wind flags",
	"comecocos": "a round hungry character in a neon maze chased by cute ghosts",
	"cadena": "a chain of colorful balls rolling along a spiral track toward a skull hole, shooter frog",
	"lucha": "two cartoon martial artists in dynamic fighting stances on a temple courtyard at sunset",
	"sandia": "cute fruits of growing sizes stacked in a box merging into a big watermelon",
	"pinball": "a neon pinball table seen from above with flippers, round bumpers and a shiny silver ball, no characters",
	"metroidvania": "a lone explorer in a vast underground world of ruins and glowing crystals",
	"sigilo": "a sneaky ninja hiding in the shadows as guards with lanterns patrol, top-down",
}

CARTELES = {
	"bienvenida": (720, 1280, "a magical workshop where a little robot builds a video game world out of light: floating islands, "
		"characters and castles appearing from glowing blueprints, warm and inspiring"),
	"estudio": (720, 400, "a premium cinematic game studio scene: concept art boards, glowing screens and a dragon "
		"and hero coming to life from sketches, golden light"),
	"publicar": (720, 400, "a rocket launching from a phone screen into the sky with stars and trophies, celebration"),
	"vacio": (720, 400, "an empty cozy workbench with tools and a glowing blank cartridge waiting to be filled"),
	"comunidad": (720, 400, "a crowd of happy cartoon players holding phones and cheering around a stage with games"),
}


## Chispa, la mascota de la app (13 nov): la misma identidad que el dibujo de siempre (cabeza de latón
## con un ojo, antena con chispa, cuerpo naranja con una tuerca), pero en 3D de calidad.
MASCOTA = ("Chispa, an adorable heroic little robot mascot character: rounded golden brass head shaped like an old TV "
	"with one big glowing cyan eye on a dark screen face, a small antenna with a bright electric spark on top, compact "
	"orange body with a hexagonal golden nut emblem on the chest, short arms with round hands, short legs with tiny jet boots, "
	"friendly confident expression, premium polished 3D render like the mascot of a top mobile game, soft studio lighting, "
	"rim light, full body, centered, plain solid flat magenta background (#FF00FF), no shadow, no text, no logo")

## Poses (con la base como referencia: FLUX.2 klein edita manteniendo el personaje).
POSES = {
	"hola": "the same robot character waving hello with one hand, happy eye, full body",
	"pensando": "the same robot character thinking with a hand on its chin, a small glowing light bulb above its antenna, full body",
	"trabajando": "the same robot character holding a big wrench and a glowing blueprint, building something, sparks flying, full body",
	"celebrando": "the same robot character jumping with joy with both arms up, confetti and stars around, full body",
	"triste": "the same robot character looking a bit sad and apologetic, droopy antenna, full body",
	"jugando": "the same robot character holding a game controller excitedly, full body",
	"tuercas": "the same robot character hugging a big shiny golden hexagonal nut coin, full body",
	"cohete": "the same robot character flying upward with flames from its jet boots, one fist up, full body",
	"durmiendo": "the same robot character sitting and sleeping peacefully with a small Z bubble, eye closed, full body",
	"ganando": "the same robot character holding a golden trophy up proudly, full body",
}
POSE_FIN = (", keep exactly the same character design, colors and proportions, premium 3D render, plain solid flat "
	"magenta background (#FF00FF), no shadow, no text")

FONDOS = {
	## Cabeceras de formato que faltaban (23 dic): van a app/public/cabeceras/<id>.webp
	"fmt_podcast": (960, 540, "wide cinematic banner of a cozy podcast studio at night with a brass broadcast microphone, vintage headphones and soft sound waves of amber light, calm darker empty space on the left side, rich detail on the right side, dark warm charcoal and brown palette with brass gold and amber light, painterly polished 3D render, no characters, no people, no text, no letters, no logo"),
	"fmt_posts": (960, 540, "wide cinematic banner of a dark desk with a fan of glowing framed photo cards floating above it and small amber heart shapes, calm darker empty space on the left side, rich detail on the right side, dark warm charcoal and brown palette with brass gold and amber light, painterly polished 3D render, no characters, no people, no text, no letters, no logo"),
	"fmt_marca": (960, 540, "wide cinematic banner of a designer desk with a golden wax seal stamp, embossed paper sheets, enamel color swatches and a brass compass, calm darker empty space on the left side, rich detail on the right side, dark warm charcoal and brown palette with brass gold and amber light, painterly polished 3D render, no characters, no people, no text, no letters, no logo"),
	"fmt_invitacion": (960, 540, "wide cinematic banner of an elegant table with golden ornate envelopes, cream cards, wax seals, dried flowers and candle light, calm darker empty space on the left side, rich detail on the right side, dark warm charcoal and brown palette with brass gold and amber light, painterly polished 3D render, no characters, no people, no text, no letters, no logo"),
	"fmt_felicitacion": (960, 540, "wide cinematic banner of a festive table with golden gift boxes, orange ribbons, floating paper confetti and warm string lights, calm darker empty space on the left side, rich detail on the right side, dark warm charcoal and brown palette with brass gold and amber light, painterly polished 3D render, no characters, no people, no text, no letters, no logo"),
	"fondo_app": (720, 1280, "dark atmospheric background of a futuristic game creation workshop at night, deep navy and indigo "
		"tones, faint glowing blueprint lines and holographic game sketches floating in the distance, soft bokeh lights, "
		"warm golden accents, very low contrast, calm, mostly dark with empty space, no characters, no text, no logo"),
	## Cartel propio de cada pestaña (30 nov): el mismo mundo de taller nocturno azul y oro, un rincón distinto.
	"cab_taller": (1024, 576, "wide cinematic banner of a cozy magical inventor workbench at night, glowing golden blueprint of a "
		"tiny game world rising as a hologram, tools, gears and brass lamps, deep navy blue and warm gold palette, darker on the left "
		"side, no characters, no text, no logo"),
	"cab_galeria": (1024, 576, "wide cinematic banner of a magical night arcade hall, rows of glowing game screens and floating "
		"miniature game worlds, neon cyan and gold lights, deep navy blue palette, darker on the left side, no characters, no text, no logo"),
	"cab_juegos": (1024, 576, "wide cinematic banner of a game studio shelf at night full of glowing game cartridges and tiny "
		"dioramas of game worlds in glass domes, brass details, deep navy blue and gold palette, darker on the left side, no characters, "
		"no text, no logo"),
	"cab_lanzadera": (1024, 576, "wide cinematic banner of a steampunk rocket launch pad at night, a brass rocket on the platform "
		"with steam and golden sparks, starry deep navy sky, darker on the left side, no characters, no text, no logo"),
	"cab_tuercas": (1024, 576, "wide cinematic banner of a treasure vault at night with piles of shiny golden hexagonal nuts and "
		"gems glowing, brass vault door, deep navy blue and gold palette, darker on the left side, no characters, no text, no logo"),
	"cab_cuenta": (1024, 576, "wide cinematic banner of a hall of fame at night with golden trophies and medals on brass shelves, "
		"spotlights, deep navy blue and gold palette, darker on the left side, no characters, no text, no logo"),
	"fondo_cabecera": (1024, 576, "wide dark banner of a magical game factory with conveyor belts carrying tiny glowing game worlds, "
		"deep navy blue and gold palette, cinematic, soft glow, darker at the edges, no characters, no text, no logo"),
}


## Musica de la app (ACE-Step en RunPod): tema de los menus, la de mientras se fabrica y la fanfarria.
# PlayPaga: jazz de los años 30 (big band, ragtime, swing) para todos los juegos, en bucle.
GANA_JAZZ = ", 1930s vintage big band jazz, old cartoon soundtrack feel, lively brass, clarinet, upright bass, brushed drums, " \
	"slightly vintage recording warmth, seamless loop, instrumental, no vocals, high quality mix"
GANA_MUSICA = {
	"menu": (48, 112, "F major", "cheerful swing tune for a game menu, walking bass, muted trumpet melody, friendly and inviting" + GANA_JAZZ),
	"horda": (60, 168, "D minor", "frantic hot jazz chase, fast galloping rhythm, wild trumpets and trombone slides, spooky but fun, high energy" + GANA_JAZZ),
	"gemas": (60, 104, "C major", "playful ragtime piano with light clarinet, sparkly and relaxing, bouncy stride piano" + GANA_JAZZ),
	"carrera": (60, 176, "G major", "fast speedy racing jazz galop, driving drums, honking brass, exciting and joyful, cartoon car chase" + GANA_JAZZ),
	"calma": (60, 84, "Bb major", "slow relaxed lounge jazz for a card game, soft piano and brushed drums, cozy and calm" + GANA_JAZZ),
	"puzle": (60, 120, "Eb major", "bouncy upbeat swing for a puzzle game, pizzicato bass, playful clarinet and xylophone" + GANA_JAZZ),
	"victoria": (8, 132, "F major", "short triumphant big band fanfare sting, brass hits and cymbal crash, celebration, 1930s cartoon, instrumental"),
	"derrota": (5, 90, "F minor", "short sad trombone wah wah wah fail sting, comedic, 1930s cartoon, instrumental"),
}
GANA_SFX_ESTILO = "1930s vintage cartoon sound effect, foley, slightly lo-fi old film recording"
GANA_SFX = {
	"moneda": ("coin pickup ding, bright metallic bell with a sparkle", 0.6),
	"toque": ("soft wooden click of a game piece, short", 0.25),
	"golpe": ("cartoon bonk hit, punchy thump with a springy wobble", 0.45),
	"explosion": ("cartoon bomb explosion, puffy boom with debris", 1.2),
	"combo": ("ascending slide whistle and bell ding, rewarding", 0.9),
	"subir": ("level up magical harp glissando with chimes", 1.3),
	"error": ("comedic buzzer honk, short", 0.5),
	"cofre": ("treasure chest creak opening with a magical shimmer", 1.2),
	"motor": ("old car engine revving, putt putt sputter of a vintage jalopy", 1.6),
	"derrape": ("car tires screeching skid", 0.8),
	"bocina": ("old car horn ahooga", 0.8),
	"nitro": ("rocket whoosh boost with a fizzy burst", 1.0),
	"choque": ("cartoon car crash, metal clang and boing springs", 0.9),
	"tajo": ("quick sword swoosh slash", 0.35),
	"rayo": ("electric zap thunder crack", 0.7),
	"monstruo": ("small cartoon monster squeak and poof when defeated", 0.4),
	"cartas": ("playing card flip and slide on a table", 0.3),
	"cristal": ("glass crystal shatter, tinkling shards", 0.6),
}

MUSICA_APP = {
	"menu": (60, 92, "D major", "epic orchestral adventure theme for a game menu, warm brass, soft strings, light percussion, "
		"magical bells, hopeful and inspiring, calm enough to keep in the background, seamless loop, instrumental, no vocals, high quality mix"),
	"fabrica": (48, 118, "D major", "energetic orchestral building montage, driving percussion, pizzicato strings, bold brass, "
		"playful workshop sounds, sense of progress and anticipation, seamless loop, instrumental, no vocals, high quality mix"),
	"victoria": (9, 120, "D major", "short triumphant orchestral fanfare, brass and timpani, celebration, victory, instrumental, no vocals"),
	"galeria": (60, 104, "F major", "playful upbeat arcade lounge music, warm synth bells, light funk bass, soft drums, cheerful and cozy, "
		"seamless loop, instrumental, no vocals, high quality mix"),
	"lanzadera": (60, 100, "A major", "uplifting cinematic launch countdown theme, rising strings, warm brass, steady drums, hope and "
		"excitement, seamless loop, instrumental, no vocals, high quality mix"),
}


## Objetos sueltos de la interfaz (fondo magenta que se recorta): packs de la tienda, planes...
OBJETOS = {
	## Iconos de formato que faltaban (23 dic): van a app/public/formatos/<id sin fmt_>.webp
	"fmt_podcast": "vintage golden studio headphones resting around a small brass broadcast microphone, warm orange glowing details",
	"fmt_posts": "a stack of three golden framed photo cards fanned out, the front card shows a glowing orange heart",
	"fmt_marca": "a golden embossing wax seal stamp with a glowing orange star emblem, next to three small enamel color swatches",
	"fmt_invitacion": "an open golden ornate envelope with a cream card sliding out, sealed with a glowing orange wax seal",
	"fmt_felicitacion": "a golden gift box with a glossy orange ribbon and small golden confetti stars around it",
	"pack_1": "a small leather pouch spilling a few shiny golden hexagonal nuts",
	"pack_2": "an open wooden treasure chest full of shiny golden hexagonal nuts, glowing",
	"pack_3": "a huge overflowing golden treasure chest with a mountain of shiny golden hexagonal nuts and sparkling gems, epic glow",
	"plan_taller": "a golden wrench and a glowing blueprint scroll crossed, premium badge",
	"plan_pro": "a golden crown on top of a glowing golden wrench, premium royal badge, sparkles",
	"regalo": "a cute gift box with a golden ribbon and golden hexagonal nuts popping out",
	"anuncio": "a small golden film clapperboard with a golden hexagonal nut coin, reward",
	## Iconos de la barra de pestañas (30 nov).
	"tab_taller": "a golden wrench crossed with a glowing cyan magic pencil, chunky simple shape",
	"tab_jugar": "a chunky golden game controller with a glowing cyan play triangle button, simple shape",
	"tab_juegos": "a chunky golden game cartridge with a glowing cyan star label, simple shape",
	"tab_lanzadera": "a chunky cute golden rocket with a cyan glowing window and small flame, simple shape",
	"tab_tuercas": "a single chunky shiny golden hexagonal nut coin, simple shape",
	"tab_cuenta": "a chunky golden trophy cup with a small cyan gem, simple shape",
}
OBJ_FIN = (", single object floating in the air, isolated, centered, premium polished 3D game icon render, soft studio lighting, "
	"rim light, plain solid flat pure magenta background (#FF00FF) everywhere, no floor, no ground, no table, no cast shadow, "
	"no reflection, no text, no letters, no logo")


def cliente():
	from arte import runpod
	return runpod.cliente(os.environ["ORQ_COMFY"])


def flujo() -> dict:
	return json.loads(FLUJO.read_text(encoding="utf-8"))

## Icono de la app (15 dic): Chispa, la mascota, en composiciones de icono de tienda.
ICONO = {
	"cabeza": "close-up portrait of this exact robot character's head and upper chest, facing the viewer, slightly tilted, "
		"its screen face shows the glowing orange ring eye and a small happy smile, the antenna with a glowing sparkle star "
		"at its tip, head fills most of the frame and is centered",
	"saludo": "this exact robot character waving hello with one hand, cheerful pose, framed from the knees up, centered, "
		"glowing orange ring eye and happy smile on its screen face, sparkle star glowing on its antenna",
	"chispa": "this exact robot character holding a bright glowing golden spark of light in its two cupped hands in front of "
		"its chest, looking at the viewer with a happy smile on its screen face, framed from the waist up, centered, the spark "
		"lights its face with warm glow",
	"engranaje": "this exact robot character peeking out from behind a big glossy brass gear, only head and hands visible, "
		"playful, glowing orange ring eye and smile on its screen face, sparkle star on the antenna, centered",
}
ICONO_FIN = (", keep the exact same robot design, brass and orange materials, proportions and screen face as the reference, "
	"premium mobile app icon artwork, smooth warm background gradient from deep amber to dark chocolate brown with a soft "
	"golden glow behind the character, studio rim light, glossy polished 3D render, crisp edges, simple uncluttered "
	"composition that reads at small size, square format, no pink, no purple background, no text, no letters, no logo, "
	"no border, no frame, no rounded corners, no watermark")

## App Gana (16 dic): mascota propia, estilo cartoon colorido. Candidatos para que Daniel elija.
GANA_MASCOTAS = {
	"hucha": "a cute chubby piggy bank creature character, glossy mint green body with pink cheeks and snout, a gold coin slot on top "
		"of its head, big sparkling expressive eyes, tiny arms raised happily, little sneakers",
	"moneda": "a living shiny gold coin character with a big friendly smile and rosy cheeks, thin cartoon arms and legs, white gloves "
		"and red sneakers, giving a thumbs up, a star engraved on the coin",
	"cofre": "a small cute treasure chest creature, wooden chest with gold trim, the open lid is its mouth with a happy grin, glowing "
		"colorful gems and gold coins inside, big round eyes on the front, tiny legs",
	"mapache": "a cheerful young raccoon character wearing a purple hoodie and a backpack overflowing with gold coins, big smile, "
		"waving one hand, holding a gold coin in the other",
}
GANA_ESTILO = (", 3D cartoon mobile game mascot, Pixar and Supercell style, vibrant saturated colors, soft studio lighting, "
	"full body, front view, centered, on a plain soft pastel yellow background, clean simple shapes, no text, no logo, no watermark")

## PlayPaga (16 dic): el cofre en poses (a partir de su imagen base) y el arte de la app.
GANA_POSES = {
	"hola": "the same treasure chest character waving hello with a tiny cartoon hand, happy smile, coins inside",
	"celebrando": "the same treasure chest character jumping with joy, lid wide open, a fountain of gold coins and colorful gems bursting out, huge smile",
	"dormido": "the same treasure chest character asleep: its lid is fully CLOSED, the eyes on its front panel are closed with a calm smile, small 'z' letters floating above, nothing visible inside",
	"sorprendido": "the same treasure chest character amazed: the eyes on its front panel are wide open and its small mouth is an O, gold coins inside, sparkles around; only one face, on the front panel",
	"pensando": "the same treasure chest character thinking, looking up, one tiny hand on its side, a glowing gold light bulb above",
	"triste": "the same treasure chest character a bit sad, lid half closed, almost empty inside, small tear, cute",
	"brillo": "the same treasure chest character with the lid wide open and a bright golden magical light beaming up from inside, stars",
	"jugando": "the same treasure chest character holding a colorful game controller with two tiny cartoon hands that come out of its sides, excited face on its front panel, gold coins inside",
}
GANA_POSE_FIN = (", the chest IS the character: no person, no child, no animal inside or behind it, only one face on the front panel, keep exactly the same character design, wood and gold colors, eyes and proportions, 3D cartoon render, "
	"plain solid flat magenta background (#FF00FF), no shadow, no text")
GANA_CARTOON = (", 3D cartoon mobile game icon, Supercell style, vibrant saturated colors, glossy, soft studio light, centered, "
	"plain solid flat magenta background (#FF00FF), no shadow, no text, no logo")
# Estilo común de TODOS los juegos de PlayPaga: dibujos animados de los años 30 («rubber hose»), tinta y acuarela.
GANA_RETRO = (", 1930s vintage rubber hose cartoon style, hand-inked bold black outlines, pie-cut eyes, white gloves where it has hands, "
	"flat watercolor colors in a warm limited palette of cream, tomato red, mustard yellow, teal and black, subtle paper texture, "
	"centered, full object visible, plain solid flat magenta background (#FF00FF), no shadow, no text, no logo")
# Lo mismo pero para objetos inanimados (gemas, piezas, herramientas): sin cara, sin ojos y sin manos.
GANA_RETRO_OBJETO = (", inanimate object only, absolutely no face, no eyes, no mouth, no hands, no arms, no gloves, "
	"1930s vintage cartoon prop style, hand-inked bold black outlines, flat watercolor colors, subtle paper texture, "
	"centered, full object visible, plain solid flat magenta background (#FF00FF), no shadow, no text, no logo")
GANA_RETRO_FONDO = (", 1930s vintage rubber hose cartoon background painting, hand-inked outlines, watercolor, warm sepia and cream palette "
	"with teal and red accents, subtle film grain and paper texture, no characters, no text")
## id: (prompt, ancho, alto, recortar, tamaño final)
GANA_ARTE = {
	# Lote lógica: Sudoku, Buscaminas, Nonogramas, Puzle deslizante y Palabra del día.
	"su_fondo": ("a cozy 1930s detective study room with a big wooden desk, a green banker lamp, pinned notes and a chalkboard full of numbers, "
		"empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"su_mapa": ("a vertical adventure map for a number puzzle game, a winding path up through a little town of clock towers, "
		"libraries and observatories, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mi_fondo": ("an old wooden mine tunnel interior with support beams, rails, lanterns and a few sparkling gems in the rock walls, "
		"empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mi_mapa": ("a vertical adventure map for a minesweeper puzzle game, a winding path up through a mountain mining camp with mine carts, "
		"tunnels, wooden bridges and gem caves, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mi_mina": ("a round black cartoon bomb with a short lit fuse and a tiny spark, a single object" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mi_bandera": ("a small red triangular flag on a short wooden pole stuck in a little dirt mound, a single object" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"no_fondo": ("a 1930s artist painter studio with easels, blank canvases, paint pots and a big window with soft light, plain bare walls with no posters, "
		"no pictures on the walls, no drawings of animals or characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"no_mapa": ("a vertical adventure map for a picture logic puzzle game, a winding path up through an artists village with easels, "
		"painted houses, a museum and paint rivers, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"de_fondo": ("a 1930s toy workshop interior with wooden shelves of wind-up toys, tools on the wall and a big workbench, "
		"empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"de_mapa": ("a vertical illustrated landscape painting of a toy town seen from above at an angle, a winding dirt path climbing up through it, "
		"wooden block houses, a carousel, toy trains and trees, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"de_cuadro_0": ("a happy cartoon scene of a steam train crossing a red bridge over a river with hills and clouds, full picture, colorful"
		", 1930s vintage rubber hose cartoon style, hand-inked bold black outlines, flat watercolor colors, no text", 1024, 1024, False, (600, 600)),
	"de_cuadro_1": ("a happy cartoon scene of a lighthouse on a rocky island with sailboats and seagulls at sunset, full picture, colorful"
		", 1930s vintage rubber hose cartoon style, hand-inked bold black outlines, flat watercolor colors, no text", 1024, 1024, False, (600, 600)),
	"de_cuadro_2": ("a happy cartoon scene of a hot air balloon over a village of red roofs and a windmill, full picture, colorful"
		", 1930s vintage rubber hose cartoon style, hand-inked bold black outlines, flat watercolor colors, no text", 1024, 1024, False, (600, 600)),
	"de_cuadro_3": ("a happy cartoon scene of a circus big top tent with flags, balloons and a ferris wheel, full picture, colorful"
		", 1930s vintage rubber hose cartoon style, hand-inked bold black outlines, flat watercolor colors, no text", 1024, 1024, False, (600, 600)),
	"pa_mapa": ("a vertical adventure map for a word puzzle game, a winding path up through a little town of newspaper kiosks, "
		"print shops, a post office and a library, seen from above at an angle, no letters, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pa_fondo": ("a 1930s newspaper printing room with a big printing press, stacks of newspapers, wooden letter type cases and a desk lamp, "
		"plain bare walls with no posters, no pictures, no drawings of animals or characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Lote arcade: Ladrillos, Serpiente, Torre, Pájaro saltarín y Lanzacuchillos.
	"la_fondo": ("a 1930s vaudeville theater stage with red velvet curtains, footlights and a wooden floor, plain bare back wall, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"la_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an old theater district with marquees, ticket booths, lampposts and a music hall, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"la_bola": ("a shiny round steel pinball ball with a white highlight, a single sphere" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"se_fondo": ("a sunny vegetable garden seen from above with soil rows, small fences and flowers around the edges, flat grass lawn in the middle, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"se_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a farm valley with vegetable patches, a scarecrow, barns and an apple orchard, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"se_cabeza": ("the head of a friendly cartoon green snake seen from above, big pie-cut eyes, small smile, a little red tongue, only the head" + GANA_RETRO, 1024, 1024, True, (192, 192)),
	"se_manzana": ("a shiny red apple with a green leaf" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"to_fondo": ("a cheerful sky above a 1930s city skyline far below, a few fluffy clouds and small hot air balloons far away, lots of empty sky in the middle, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"to_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a construction town with cranes, scaffolding, brick towers and skyscrapers being built, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pj_fondo": ("a side view landscape of rolling green hills, a small village with chimneys far away and soft clouds, wide open sky, no characters, no birds" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pj_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through windy hills with windmills, birdhouses, tall trees and a lighthouse, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pj_pajaro": ("an original round chubby cartoon sparrow character flying to the right, wings up, big pie-cut eyes, orange beak, white gloves on the wing tips, side view, full body" + GANA_RETRO, 1024, 1024, True, (192, 192)),
	"lc_fondo": ("a 1930s circus tent interior with striped canvas walls, ropes, a wooden ring and spotlights, plain background, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lc_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a traveling circus camp with striped tents, wagons, a big top and a ferris wheel, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lc_cuchillo": ("a single throwing knife pointing straight up, silver blade and red wooden handle, vertical" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"lc_diana": ("a round wooden log slice target seen from the front, tree rings, painted red and white circles, a single round object" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	# Lote 5: Sopa de Letras, Une los Puntos (centralita), Dardos, Minigolf y Corredor.
	"so_fondo": ("a cozy 1930s library reading room with tall wooden bookshelves, a reading lamp and a big armchair, plain bare walls with no posters, no pictures, no drawings of animals or characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"so_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a bookish village with libraries, a bookshop, a school and a clock tower, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"un_fondo": ("a 1930s telephone exchange room with a big wooden switchboard full of jacks and cables, brass lamps, nothing hanging on the walls, plain bare walls with no posters, no pictures, no drawings of animals or characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"un_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a countryside with wooden telephone poles and wires, a power station, little houses and a radio tower, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"da_fondo": ("a cozy 1930s tavern interior with dark wooden plank walls, an empty blank chalkboard, lanterns and barrels, nothing drawn or painted on the walls, plain bare walls with no posters, no pictures, no drawings of animals or characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"da_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an old village with taverns, wooden signs, barrels and a town square fountain, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"da_diana": ("a classic round dartboard seen straight from the front, black and cream segments with red and green rings, a single round object" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"da_dardo": ("a single throwing dart pointing up, brass barrel, red feather flights, vertical" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"mg_fondo": ("a sunny fairground seen from above with grass, flower beds and little paths, bright and cheerful, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mg_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a miniature golf park with little windmills, castles, ponds and bridges, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"co_fondo": ("a side view landscape of a 1930s western desert town far away, mesas, cactus and a big warm sky, wide open, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"co_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a desert canyon with a railway, wooden water towers, cactus and a little western town, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"co_barril": ("a single wooden barrel with iron hoops standing upright" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"co_caja": ("a single wooden crate box with nails" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	# Lote 6: Parejas, Topos, Corta Frutas, Conecta 4 y Hundir la Flota.
	"me_fondo": ("a 1930s magician parlor with a velvet armchair, a round table with a tablecloth, candles and heavy curtains, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"me_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a magic fair with tents, crystal ball stands, a hall of mirrors and lanterns, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tp_fondo": ("a sunny farm vegetable garden seen from the front with brown soil, carrots, lettuces and a wooden fence, flat open soil in the middle, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tp_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a farm with molehills, vegetable patches, a red barn and haystacks, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tp_topo": ("an original cheeky cartoon mole character popping its head and shoulders out, round nose, small round sunglasses pushed up on its head, buck teeth, white gloves, front view" + GANA_RETRO, 1024, 1024, True, (192, 192)),
	"cf_fondo": ("a rustic 1930s kitchen with a big wooden chopping board wall, copper pans hanging and a window, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cf_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an orchard valley with fruit trees, market stalls, crates of fruit and a juice stand, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"c4_fondo": ("a cozy 1930s games room with a green felt table, a fireplace and wooden paneling, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"c4_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a park with giant board game pieces, checkered lawns, a gazebo and benches, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hf_fondo": ("a 1930s navy map room with a big wooden chart table, a brass telescope, a ship wheel and portholes showing the sea, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hf_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a coastline with harbors, lighthouses, little islands and sailing ships on the sea, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Lote 7: Ahorcado, Simón, Pinball, Bolos y Billar.
	"ah_fondo": ("a 1930s school classroom with a big empty green chalkboard, wooden desks and a globe, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ah_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a school town with a schoolhouse, a library, a bell tower and a playground, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"si_fondo": ("a 1930s radio station studio with a big vintage microphone, wooden radio cabinets with glowing dials and brass lamps, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"si_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town of radio towers, antennas, a concert hall and music shops, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pi_fondo": ("a 1930s amusement arcade hall with wooden game cabinets, colorful light bulbs and a checkered floor, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pi_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a seaside amusement pier with arcades, a roller coaster, carousels and lights, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bo_fondo": ("a 1930s bowling alley with shiny wooden lanes seen from the bowler, pins far away and lamps above, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bo_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town of bowling alleys, diners with neon-free painted signs, parks and a gas station, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bi_fondo": ("a 1930s billiard hall with dark wood paneling, hanging green lamps and cue racks, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bi_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an old city district with billiard halls, cafes, a theater and cobblestone streets, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Lote 7, piezas: todo lo que se ve sale de aquí (nada dibujado por código).
	"ah_globo": ("a hot air balloon with red and cream stripes, a wicker basket hanging below with ropes, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ah_saco": ("a small burlap sandbag tied with rope" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"si_rojo": ("a big round glossy red arcade push button seen from above, brass ring around it" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"si_azul": ("a big round glossy blue arcade push button seen from above, brass ring around it" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"si_verde": ("a big round glossy green arcade push button seen from above, brass ring around it" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"si_amarillo": ("a big round glossy yellow arcade push button seen from above, brass ring around it" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"pi_flipper": ("a single pinball flipper paddle seen from above, long rounded tapered shape, white with a red rubber edge, horizontal" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"pi_tope": ("a round pinball pop bumper seen from above, red cap with a white star in the middle and a chrome ring" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"pi_bola": ("a perfectly round polished chrome ball bearing sphere, plain metal, no cap, no hook, no string, mirror reflections" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"bo_bolo": ("a single white bowling pin with two red stripes on the neck, standing upright, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"bo_bola": ("a glossy dark blue bowling ball with three finger holes, round" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bi_mesa": ("a pool billiard table seen straight from above, green felt, dark wooden rails with diamond markers, six black pockets at the four corners and the middle of the long sides, empty table, no balls" + GANA_RETRO_OBJETO, 768, 1344, True, (600, 1000)),
	"bi_taco": ("a single long wooden billiard cue stick, vertical, light wood with a dark handle and a blue tip" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	# Repaso de calidad: piezas que antes se dibujaban por código.
	"la_pala": ("a horizontal wooden paddle plank seen from the front, long and thin, rounded ends, red stripes at both ends, brass rivets" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"se_cabeza2": ("the head of a cute cartoon green snake seen from directly above, top-down view, two big round eyes on top of the head, small red forked tongue sticking out forward, pointing up" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"hf_barco2": ("a gray cartoon warship seen from directly above, top-down view, horizontal, very long and narrow hull, pointed bow on the right, a small cabin" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"hf_barco3": ("a gray cartoon warship seen from directly above, top-down view, horizontal, very long and narrow hull, pointed bow on the right, one gun turret and a cabin" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"hf_barco4": ("a gray cartoon warship seen from directly above, top-down view, horizontal, very long and narrow hull, pointed bow on the right, two gun turrets and a bridge" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"hf_barco5": ("a gray cartoon warship seen from directly above, top-down view, horizontal, very long and narrow hull, pointed bow on the right, three gun turrets, a bridge and a funnel" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"c4_roja": ("a round red game checker token seen from the front, glossy, embossed ring" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"c4_amarilla": ("a round yellow game checker token seen from the front, glossy, embossed ring" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"tp_mazo": ("a cartoon wooden mallet hammer with a red head and a wooden handle, diagonal" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	# Lote 8 (deportes): Hockey de Aire, Ping-Pong, Baloncesto, Penaltis y Tiro al Blanco.
	"ha_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an ice rink town with frozen ponds, skating huts, pine trees and a stadium, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ha_mesa": ("an air hockey table seen straight from above, plain white playing surface with only a thin red center line and one thin red outline circle in the middle, blue rails, a goal slot at the top and at the bottom, completely empty table, no pucks, no mallets, no filled circles, vertical" + GANA_RETRO_OBJETO, 768, 1344, True, (600, 1050)),
	"ha_disco": ("a red air hockey puck seen from directly above, top-down view, a flat perfectly round red disc" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"ha_mazo": ("an air hockey striker mallet seen from directly above, top-down view, a blue circle with a smaller round knob in the center, perfectly round" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"pp_fondo": ("a 1930s sports club hall with wooden walls, trophies on a shelf and windows, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pp_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a sports village with tennis courts, a club house, trees and a lake, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pp_mesa": ("a ping pong table seen straight from above, dark green surface with white border lines and a white center line, a net across the middle, vertical, empty" + GANA_RETRO_OBJETO, 768, 1344, True, (600, 1050)),
	"pp_pala": ("a red ping pong paddle racket seen from the front, wooden handle pointing down" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"ba_fondo": ("a 1930s school gymnasium with wooden floor boards, high windows and climbing bars, nothing hanging or drawn on the walls, no characters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ba_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town of outdoor basketball courts, parks, a school and a sports arena, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ba_canasta": ("a basketball hoop seen from the front, white backboard with a red square, orange rim and a white net hanging below" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ba_balon": ("an orange basketball ball with black lines" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"pe_fondo": ("a sunny 1930s football stadium seen from the penalty spot, green grass, white lines and a big goal in the distance with a net, stands with a crowd of simple dots far away" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pe_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a football town with pitches, a stadium, a clubhouse and fields, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pe_portero": ("an original cartoon goalkeeper character, a chubby bulldog wearing a striped sweater and big gloves, crouched ready, arms open, front view, full body" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"pe_balon": ("a classic leather football soccer ball with black and white panels" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"tb_fondo": ("a 1930s fairground shooting gallery booth with a red and white striped awning, a wooden counter and a painted blue backdrop with waves, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tb_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a fairground with stalls, a big wheel, carousels and striped tents, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tb_pato": ("a yellow tin duck target from a fairground shooting gallery, side view facing right, flat painted metal" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"tb_diana": ("a round red and white bullseye target on a wooden stick, fairground shooting gallery" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"tb_estrella": ("a golden tin star target from a fairground shooting gallery, flat painted metal" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	# Lote 9: Kakuro, Torres de Hanói, Tangram, Lights Out y Mastermind.
	"ka_fondo": ("a 1930s mathematician study with a wooden desk, an abacus, stacks of books and a green desk lamp, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ka_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a university town with old stone colleges, an observatory, gardens and a library, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hn_fondo": ("an ancient oriental temple courtyard with stone lanterns, a red wooden gate far away and cherry trees, calm, empty stone floor in the middle, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hn_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through misty mountains with temples, pagodas, stone stairs and bamboo forests, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hn_disco": ("a single flat round wooden ring disc seen from the front side, light natural wood with grain, a hole in the middle, wide and short" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"tg_fondo": ("a 1930s toy maker workshop table seen from above, light wooden table surface with a few scattered tools at the edges, empty wood surface in the middle, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tg_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a village of geometric wooden houses, a windmill, triangle roofs and square fields, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lo_fondo": ("a 1930s electrician workshop with brass switches, cables, a fuse board and tools on a pegboard, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lo_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town at dusk with streetlamps, a power plant, electric poles and lit windows, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lo_on": ("a single vintage light bulb glowing bright warm yellow, with a brass screw base, shining rays" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"lo_off": ("a single vintage light bulb switched off, clear glass with a dark filament, brass screw base" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"mm_fondo": ("a 1930s detective office with a wooden desk, a magnifying glass, a fedora hat on a coat rack and venetian blinds, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mm_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a foggy old city with detective offices, a train station, bridges and gas lamps, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mm_rojo": ("a single shiny round glass marble ball, solid red color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"mm_azul": ("a single shiny round glass marble ball, solid blue color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"mm_verde": ("a single shiny round glass marble ball, solid green color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"mm_amarillo": ("a single shiny round glass marble ball, solid yellow color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"mm_morado": ("a single shiny round glass marble ball, solid purple color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"mm_naranja": ("a single shiny round glass marble ball, solid orange color, glossy highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	# Lote 10: Empuja Cajas, Conecta la Corriente, Inunda de Color, Pesca de Tesoros y Saltarín.
	"ec_fondo": ("a 1930s harbor warehouse interior with wooden floor planks, stacked crates at the edges and a big sliding door, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ec_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a busy harbor with warehouses, cranes, cargo ships and stacks of crates, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ec_caja": ("a single wooden shipping crate seen from directly above, top-down view, square, plank lid with metal corners" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"ec_mozo": ("an original cartoon warehouse porter character, a cheerful round bear wearing a flat cap and overalls, seen from the front, full body, pushing pose" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"cc_fondo": ("a 1930s power station control room with big brass dials, levers and thick cables along the walls, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cc_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a valley with a hydroelectric dam, power lines, transformers and little towns lighting up, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"in_fondo": ("a 1930s painter atelier with tins of colorful paint, brushes in jars and a big wooden floor splattered with paint, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"in_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a colorful town with painted houses, paint factories, rainbow rivers and flower fields, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pe2_fondo": ("an underwater sea bed seen from the side, sandy bottom with rocks, seaweed and coral, bubbles, light rays from the surface, a small wooden boat floating at the top, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pe2_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a coastline with fishing villages, piers, boats, lighthouses and coves, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pe2_cofre": ("a small treasure chest overflowing with gold coins" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"pe2_pez": ("a cute cartoon orange fish swimming to the right, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"pe2_bota": ("an old worn leather boot" + GANA_RETRO_OBJETO, 1024, 1024, True, (112, 112)),
	"pe2_perla": ("an open seashell with a shiny white pearl inside" + GANA_RETRO_OBJETO, 1024, 1024, True, (112, 112)),
	"pe2_gancho": ("a single metal fishing hook with a small red float above it, vertical" + GANA_RETRO_OBJETO, 1024, 1024, True, (112, 112)),
	"sa_fondo": ("a tall vertical sky with soft clouds and a few hot air balloons far away, pastel colors, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sa_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through floating islands in the sky connected by bridges, with clouds and rainbows, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sa_rana": ("an original cute cartoon frog character jumping, arms up, big pie-cut eyes, wearing a small red scarf, front view, full body" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"sa_nube": ("a single fluffy white cartoon cloud platform, flat bottom, wide" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	# Lote 11: Otelo, Damas, Cruza el Camino, Invasores del Cielo y Laberinto Glotón.
	"ot_fondo": ("an empty 1930s game club room interior with a green felt table in the distance, leather armchairs and brass lamps, nobody in the room, no people, no characters, plain bare walls with nothing hanging or drawn on them, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ot_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a park with chess pavilions, garden mazes of hedges, tea houses and fountains, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ot_negra": ("a single flat round black game disc seen from directly above, glossy rim" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"ot_blanca": ("a single flat round ivory white game disc seen from directly above, glossy rim" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"da_fondo": ("a cozy 1930s town square cafe terrace with wooden tables, striped awnings and flower pots, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"da_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an old Mediterranean town with plazas, cafes, cobbled streets and a castle on the hill, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"da_roja": ("a single flat round red game disc seen exactly from directly above, perfectly circular, flat, carved concentric rings, no handle, no knob" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"da_negra": ("a single flat round black game disc seen exactly from directly above, perfectly circular, flat, carved concentric rings, no handle, no knob" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"da_corona": ("a small golden king crown, simple shape" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"cz_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through farmland with roads, level crossings, rivers with log bridges, barns and windmills, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cz_gallina": ("an original cute cartoon white hen character seen from directly above, top-down view, small red comb, orange beak pointing up" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"cz_coche": ("a small rounded generic cartoon toy car, side view, facing right, red body, two round wheels, not a real car model" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"cz_camion": ("a 1930s cartoon delivery truck seen from directly above, top-down view, facing right, long, mustard yellow" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"cz_tronco": ("a single long floating wooden log seen from directly above, horizontal" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"iv_fondo": ("a patchwork countryside of fields, hedges, small farms and a river seen from high above in a straight top-down view, no text, no signs, no characters" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"iv_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an airfield with hangars, windsocks, biplanes on the grass and hot air balloons in the sky, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"iv_avion": ("a small red cartoon biplane seen from directly above, top-down view, nose pointing up, propeller" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"iv_globo": ("a small round cartoon enemy balloon with a frowning face painted on it and a little basket, purple and green stripes" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"iv_zepelin": ("a big grey cartoon airship zeppelin with an angry face painted on its nose, seen from the side, facing left" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"lg_fondo": ("a 1930s cheese cellar with wooden shelves of cheese wheels, barrels and stone floor, plain bare walls with nothing hanging or drawn on them, no characters, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lg_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a farm village with cheese dairies, cellars, mills and cows grazing in meadows, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lg_raton": ("an original chubby cartoon golden hamster character with round puffy cheeks and a tiny blue cap, running, side view, full body, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"lg_gato": ("an original cartoon sneaky orange striped alley cat character, crouching, side view, full body, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"lg_queso": ("a small wedge of yellow cheese with holes" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	# Lote 12: Defiende el Castillo, Cafetería, Asteroides, Anagramas y Tira Latas.
	"dc_fondo": ("a flat green meadow with little flowers and tufts of grass seen from directly above, straight top-down view, no paths, no buildings, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"dc_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a kingdom with castles, watchtowers, stone walls, villages and forests, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"dc_torre": ("a small round stone archer tower with a red pointed roof, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"dc_canon": ("a small round stone tower with a black cannon on top, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"dc_castillo": ("a small cartoon castle with two towers, red flags and a wooden gate, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"dc_bicho": ("a small grumpy cartoon walking turnip monster with stubby legs, side view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"dc_ogro": ("a big grumpy cartoon walking rock golem made of grey boulders, side view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"caf_fondo": ("a cozy 1930s cafe interior seen from behind the counter, wooden counter in the lower part, shelves with cups and a coffee machine, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"caf_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a lively town with cafes, bakeries, ice cream parlours, markets and a train station, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"caf_buho": ("a cheerful cartoon brown owl customer with round spectacles and a small knitted scarf, upper body, front view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"caf_cerdo": ("a cheerful cartoon pig customer wearing a flat cap and a scarf, upper body, front view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"caf_perro": ("a cheerful cartoon basset hound dog customer wearing a bowler hat, upper body, front view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"caf_cafe": ("a steaming cup of coffee on a saucer" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"caf_tarta": ("a slice of strawberry cream cake on a small plate" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"caf_bocata": ("a crusty sandwich with ham and lettuce" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"caf_zumo": ("a tall glass of orange juice with a straw" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"as_fondo": ("a deep blue starry night sky in outer space with a few small planets, vintage science fiction illustration, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"as_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through outer space with planets, moons, comets and little rocket launch pads on floating islands, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"as_cohete": ("a red and cream retro cartoon rocket ship with round windows and fins, seen from directly above, nose pointing up" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"as_roca": ("a single round lumpy grey space rock meteor with craters" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"an_fondo": ("a cozy 1930s library reading room with tall bookshelves, a green desk lamp and a wooden desk, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"an_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town of libraries, printing presses, bookshops and schools with piles of giant books, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"an_ficha": ("a single blank square wooden letter tile with rounded corners, seen from above, no letter on it" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"tl_fondo": ("a 1930s fairground stall seen from the front with a striped canopy, bunting and a wooden counter at the bottom, empty shelf in the middle, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tl_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a fairground with carousels, a ferris wheel, game stalls, balloons and popcorn carts, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tl_lata": ("a single shiny tin can with a red label, side view, standing upright, no text" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"tl_bola": ("a single small red and white cloth ball" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	# Lote 13: Cinco en Línea, Puntos y Cajas, Dulce Caída, Piano Veloz y Suma Diez.
	"cl_fondo": ("a quiet 1930s garden pavilion with a low wooden table, paper lanterns and bamboo, seen from inside, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cl_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a garden of ponds, stone bridges, pavilions and cherry trees, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cl_negra": ("a single smooth glossy black round game stone seen from directly above, perfectly circular" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"cl_blanca": ("a single smooth glossy white round game stone seen from directly above, perfectly circular" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pc_fondo": ("a 1930s school classroom with wooden desks, a globe and a big green chalkboard with nothing written on it, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pc_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a school town with schoolhouses, playgrounds, bicycles and paper kites, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pc_sello_rojo": ("a single round red rubber ink stamp mark shaped like a smiling star" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pc_sello_azul": ("a single round blue rubber ink stamp mark shaped like a frowning moon" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"dz_fondo": ("a sunny 1930s candy shop interior with jars of sweets on shelves and striped wallpaper, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"dz_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a candy land with lollipop trees, chocolate rivers, gingerbread houses and sugar hills, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"dz_caramelo": ("a single round wrapped candy with twisted wrapper ends, red and white stripes" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"dz_pollito": ("a cute hungry yellow baby chick sitting in a small straw nest with its beak wide open, front view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"dz_estrella": ("a single shiny golden five pointed star with a cute smiling face" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pv_fondo": ("a 1930s jazz club stage with red velvet curtains, a spotlight and an old microphone stand, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pv_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a jazz city at night with music halls, gramophone shops, theatres and neon lit streets, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pv_nota": ("a single shiny black musical eighth note symbol with a golden outline" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pv_piano": ("a black grand piano with the lid open, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"sd_fondo": ("a sunny 1930s fruit market stall with wooden crates of apples and pears and a striped awning, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sd_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an orchard valley with apple trees, cider mills, fruit carts and baskets, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sd_manzana": ("a single shiny red cartoon apple with one green leaf, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	# Lote 14: Une Parejas, Laberinto de Canicas, Cambia Color, Pista de Hielo y Puentes.
	"up_fondo": ("a cozy 1930s toy shop interior with wooden shelves of toys, a counter and warm lamps, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"up_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a toy town with toy shops, wooden trains, spinning tops and doll houses, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lcn_fondo": ("a polished wooden table top seen from directly above, warm oak grain, straight top-down view, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lcn_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a craftsman village with carpenter workshops, marble quarries and wooden toy factories, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"lcn_canica": ("a single shiny glass marble with a swirl of red and blue inside, seen from above" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"cb_fondo": ("a dreamy night sky over a carnival with soft colored lights far below and a few stars, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cb_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a carnival at night with colorful tents, lanterns, rides and fireworks, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ph_fondo": ("a frozen lake in winter seen from above, smooth blue ice with snowy shores, straight top-down view, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ph_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a snowy polar landscape with igloos, frozen lakes, icebergs and fishing holes, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ph_pinguino": ("a cute round cartoon penguin character with a red scarf, front view, full body, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"ph_roca": ("a single round grey rock with snow on top, seen from above" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"ph_iglu": ("a small round snow igloo with a dark entrance, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"ph_pez": ("a small silver cartoon fish, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pu_fondo": ("a calm turquoise sea with soft waves seen from directly above, straight top-down view, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pu_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an archipelago of small green islands connected by wooden bridges with lighthouses and sailboats, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pu_isla": ("a single small round green island with sand edges and one palm tree, seen from directly above" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	# Lote 15: Torre Espiral, Bolas de Nieve, Chapas, Espejos y Atasco.
	"te_fondo": ("a dreamy pastel sky with soft clouds and a few birds far away, vertical, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"te_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a land of tall spiral towers, windmills, hot air balloons and rolling hills, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bn_fondo": ("a wide snowy winter landscape seen from the side with gentle white hills, pine trees and a pale sky, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bn_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a snowy mountain village with sled tracks, snowmen, frozen ponds and cabins, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bn_oso": ("an original cute cartoon polar bear character wearing a red scarf and a knitted hat, throwing pose, side view facing right, full body, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"bn_morsa": ("an original grumpy cartoon walrus character wearing a blue scarf, throwing pose, side view facing left, full body, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"chp_fondo": ("a green football pitch seen from directly above with white chalk lines, straight top-down view, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"chp_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a sporty town with football pitches, stadiums, bunting and bicycles, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"chp_roja": ("a single red metal bottle cap seen from directly above, crimped edges, no text, no logo" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"chp_azul": ("a single blue metal bottle cap seen from directly above, crimped edges, no text, no logo" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"chp_balon": ("a single round classic soccer ball with black pentagons and white hexagons, perfectly circular, seen from above" + GANA_RETRO_OBJETO, 1024, 1024, True, (64, 64)),
	"es_fondo": ("a dark 1930s inventor attic with wooden beams, gears and a round window, dim light, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"es_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an inventor town with observatories, lighthouses, clock towers and laboratories, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"es_espejo": ("a single small round brass framed mirror seen from directly above, shiny glass" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"es_farol": ("a single brass lantern glowing with warm light, seen from above" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"es_cristal": ("a single glowing blue crystal gem, faceted, seen from above" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"at_fondo": ("a 1930s cobblestone city parking yard seen from directly above, straight top-down view, no cars, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"at_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a busy 1930s city with traffic, trams, crossroads, garages and petrol stations, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"at_rojo": ("a red toy car seen from directly above, strict top-down orthographic view, we see the roof, the windshield and the four wheel arches from above, rectangular rounded shape, nose pointing right, no people, generic toy, not a real car model" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"at_coche": ("a mint green toy car seen from directly above, strict top-down orthographic view, we see the roof, the windshield and the four wheel arches from above, rectangular rounded shape, nose pointing right, no people, no hands, generic toy, not a real car model" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"at_camion": ("a long mustard yellow toy delivery truck seen from directly above, strict top-down orthographic view, we see the cab roof and the long flat cargo box from above, nose pointing right, no people" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	# Lote 16: Cuesta Arriba, Regata, Un Trazo, Los Vasos y Capitales.
	"cu_fondo": ("a sunny countryside sky with soft clouds and far away blue mountains seen from the side, no ground in the lower half, vertical, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cu_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through steep hills with dirt roads, farms, windmills and old rattling cars, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cu_coche": ("a small old cartoon jalopy car body without wheels, side view facing right, open top, red paint and a wooden bed, no driver, not a real car model" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"cu_rueda": ("a single old car wheel with white spokes and a black rubber tyre, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"cu_bidon": ("a single small red fuel jerrycan, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"rg_fondo": ("a calm blue river seen from directly above with green grassy banks on both sides and reeds, straight top-down view, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"rg_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a river valley with boathouses, wooden piers, rowing boats and willow trees, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"rg_barca": ("a small wooden rowing boat seen from directly above with two oars, pointing up, empty, no people" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"ut_fondo": ("a tidy garden path of square stone tiles seen from directly above with moss between them, straight top-down view, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ut_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a garden maze village with hedges, flower beds, snails, watering cans and greenhouses, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ut_caracol": ("a cute cartoon snail with a spiral orange shell, seen from directly above, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (96, 96)),
	"vs_fondo": ("a 1930s street fair table with a striped tablecloth seen from the front, a canopy above, blurred fair lights behind, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"vs_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a travelling fair with caravans, magic shows, juggling stalls and colorful tents, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"vs_vaso": ("a single upside down shiny tin cup, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"qz_fondo": ("a cozy 1930s study with a big globe on a wooden stand, old maps rolled on a desk and bookshelves, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"qz_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a world of famous landmarks like towers, bridges, pyramids and temples connected by roads, generic and not detailed, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"qz_globo": ("a single old fashioned world globe on a wooden stand" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	# Lote 17: Hamburguesas, La Balanza, Paracaídas, Jaulas de Números y Cálculo Rápido.
	"hb_fondo": ("a 1930s diner kitchen with a steel grill, a counter with stools and checkered tiles, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hb_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a roadside town with diners, food trucks, farms and wheat fields, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"hb_pan_arriba": ("the top half of a hamburger bun with sesame seeds, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_pan_abajo": ("the bottom half of a hamburger bun, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_carne": ("a single grilled beef burger patty, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_queso": ("a single square slice of yellow cheese melting, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_lechuga": ("a single wavy green lettuce leaf, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_tomate": ("a single slice of red tomato, side view, flat" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"hb_cebolla": ("a few white onion rings stacked flat, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bz_fondo": ("an old 1930s apothecary shop with wooden drawers, glass jars and a marble counter, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bz_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a market town with grocers, scales, sacks of grain, fruit stalls and a clock tower, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bz_base": ("the brass stand of an old balance scale, a vertical column on a round base with a pivot at the top, without the arms and without the pans, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"bz_pesa": ("a single small cast iron weight with a handle on top, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"pr_fondo": ("a tall bright sky with fluffy clouds and patchwork fields far below seen from high above, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pr_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an airfield valley with planes, landing targets, windsocks and parachutes in the sky, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"pr_paraca": ("an original cute cartoon fox character hanging from a red and white striped parachute, front view, full body, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (192, 192)),
	"pr_pajaro": ("a grumpy cartoon crow flying, side view facing left, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"jn_fondo": ("a 1930s mathematics classroom with an abacus, rulers and a big blackboard with nothing written on it, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"jn_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a town of clock towers, abacus shops, observatories and staircases, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cq_fondo": ("a 1930s school desk seen from the front with an inkwell, a slate and pencils, a blackboard behind with nothing written on it, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cq_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a school village with bell towers, playgrounds, libraries and kites, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Lote 18: Memoria Visual, Cuenta Rápido, Revienta Globos, Golf de Campo y Salto del Caballo.
	"mv_fondo": ("a quiet 1930s museum hall with marble floor, columns and empty frames on the walls, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mv_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a city of museums, galleries, sculpture gardens and fountains, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cn_fondo": ("a green farm meadow seen from the side with a wooden fence, a red barn far away and a blue sky, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cn_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a farm valley with barns, sheep pastures, duck ponds and haystacks, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cn_oveja": ("a cute round fluffy cartoon sheep running, side view facing right, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"cn_vaca": ("a cute cartoon cow with black spots running, side view facing right, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"cn_pato": ("a cute yellow cartoon duckling running, side view facing right, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"gl_fondo": ("a bright fairground sky with soft clouds, bunting at the top and colorful tents far below, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"gl_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a festival town with balloon sellers, bunting, carousels and hot air balloons, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"gl_globo": ("a single shiny round red party balloon with a short string, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"gl_dardo": ("a single throwing dart with red feathers, pointing right, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"gf_fondo": ("a sunny sky over rolling green hills and far away trees seen from the side, the lower third empty pale sky, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"gf_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a golf course countryside with greens, sand bunkers, ponds, flags and clubhouses, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"gf_bandera": ("a single golf flag on a thin pole, red triangular flag, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"sc_fondo": ("a quiet 1930s chess club room with wooden panels, green lamps and leather chairs, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sc_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a land of castles and chessboard fields with towers, bridges and knights banners, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"sc_caballo": ("a single wooden chess knight piece, carved horse head, side view" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	# Lote 19: Cadena de Canicas, Colorea por Números y Bombas.
	"zm_fondo": ("a sandy garden courtyard with mosaic tiles and potted palms seen from directly above, straight top-down view, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"zm_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a desert oasis kingdom with palm gardens, mosaic courtyards, fountains and domed palaces, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"zm_canon": ("a small round brass cannon turret seen from directly above, barrel pointing up" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"cp_fondo": ("a sunny 1930s painter studio with an easel, jars of brushes and a big window, plain bare walls with nothing hanging or drawn on them, no characters, no people, no posters, empty space in the middle" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"cp_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through an artists village with studios, easels in the fields, colorful houses and flower meadows, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bm_fondo": ("a grassy meadow with small flowers seen from directly above, straight top-down view, even texture, no characters, no people, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bm_mapa": ("a vertical illustrated landscape painting seen from above at an angle, a winding dirt path climbing up through a mining valley with mine carts, rocky cliffs, tunnels and old wooden towers, absolutely no numbers, no digits, no text, no game board squares" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bm_muro": ("a single square grey stone block seen from directly above, top-down" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"bm_bomba": ("a single round black cartoon bomb with a lit fuse, front view" + GANA_RETRO_OBJETO, 1024, 1024, True, (96, 96)),
	"bm_heroe": ("an original cute cartoon miner character with a yellow helmet and a lamp, front view, full body, chubby, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"bm_bicho": ("an original cute purple blob monster with one big eye, front view, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	# Interfaz de PlayPaga en el mismo estilo años 30 que los juegos (22 dic).
	"ui_fondo": ("a soft vintage cartoon sky for an app menu, cream and pale teal, a few fluffy inked clouds and tiny twinkling stars, gentle rolling hills far at the bottom, lots of empty space in the middle, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ui_fondo_noche": ("a cozy vintage cartoon dusk sky for an app menu, deep teal to warm mustard glow at the horizon, inked stars and a crescent moon, lots of empty space in the middle, no characters, no text" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ui_ofertas": ("a gift box with a red ribbon overflowing with gold coins" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_encuestas": ("a clipboard with a checklist and a pencil and a gold star badge" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_jugar": ("an old wooden toy arcade joystick with a red ball knob and two round buttons" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_retirar": ("a green leather wallet with blank cream paper sheets and gold coins with a star engraved on each coin spilling out" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_billetes": ("a small burlap sack tied with a red string, full of gold coins with a star engraved on each coin, a few coins in front" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_tarjeta": ("a gift card ticket with a red bow, vintage style" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_invitar": ("two paper envelopes with red wax seals and a few gold stars" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_racha": ("a stylized vintage cartoon flame, orange and yellow" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"ui_moneda": ("a single shiny gold coin seen from the front with an engraved star in the middle and a thick rim" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"ui_cofre_cerrado": ("a closed wooden treasure chest with gold trim and a big golden lock, a few sparkles" + GANA_RETRO_OBJETO, 1024, 1024, True, (512, 512)),
	"ui_cofre_abierto": ("an open wooden treasure chest with gold trim, full of gold coins, a beam of golden light coming out, sparkles" + GANA_RETRO_OBJETO, 1024, 1024, True, (512, 512)),
	"ui_cofre": ("a cute living wooden treasure chest character with gold trim, two big pie-cut eyes and a wide happy smile on its front panel, the lid slightly open showing gold coins inside, two thin rubber hose arms with white gloves waving hello, two short legs with round shoes, original design, not resembling any famous character" + GANA_RETRO, 1024, 1024, True, (512, 512)),
	"ev_navidad": ("a festive Christmas holly wreath with a red bow, small wrapped presents and shiny gold coins tucked in it, a few snowflakes"
		+ GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"fondo": ("a joyful cartoon sky landscape for a mobile game menu, soft gradient from turquoise to warm yellow, fluffy pastel clouds, "
		"small floating gold coins and colorful gems scattered far in the distance, gentle hills at the bottom, lots of empty space in the "
		"middle, bright and happy, 3D cartoon style, no characters, no text", 768, 1344, False, (720, 1260)),
	"fondo_noche": ("a cozy cartoon night sky for a mobile game menu, deep purple to indigo gradient, twinkling stars, soft glowing "
		"clouds, a few floating gold coins and gems shining, lots of empty space in the middle, 3D cartoon style, no characters, no text",
		768, 1344, False, (720, 1260)),
	"ofertas": ("a gift box with a red ribbon overflowing with gold coins" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"encuestas": ("a clipboard with a checklist and a pencil, a gold star badge" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"jugar": ("a colorful game controller surrounded by small gold coins" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"invitar": ("two cartoon hands doing a high five with sparkles and small hearts" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"retirar": ("a green wallet with banknotes and gold coins coming out" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"racha": ("a cartoon fire flame with a happy face, orange and yellow" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"moneda": ("a single shiny gold coin seen from the front, engraved star in the middle, thick rim, glossy highlights" + GANA_CARTOON,
		1024, 1024, True, (128, 128)),
	"gema": ("a single sparkling pink and purple gem, faceted, glossy" + GANA_CARTOON, 1024, 1024, True, (128, 128)),
	"cofre_diario_cerrado": ("a closed golden treasure chest with purple velvet and a big lock, glowing edges, magical sparkles"
		+ GANA_CARTOON, 1024, 1024, True, (512, 512)),
	"cofre_diario_abierto": ("an open golden treasure chest with purple velvet, gold coins inside and a bright beam of golden light "
		"coming out, sparkles" + GANA_CARTOON, 1024, 1024, True, (512, 512)),
	"billetes": ("a small stack of green banknotes with a gold coin on top" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	"tarjeta": ("a colorful gift card with a bow and sparkles" + GANA_CARTOON, 1024, 1024, True, (256, 256)),
	## Gemas (17 dic): fichas, fondos y objetos del juego.
	"gema_0": ("a single faceted ruby gem, bright red, cushion cut, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_1": ("a single faceted sapphire gem, bright blue, teardrop shape, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_2": ("a single faceted emerald gem, bright green, square cut, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_3": ("a single faceted topaz gem, bright yellow gold, round brilliant cut, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_4": ("a single faceted amethyst gem, bright purple, hexagon cut, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_5": ("a single faceted orange gem shaped like a heart, bright orange, shiny with ink-drawn facets and a white highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"gema_arcoiris": ("a single round sparkling rainbow orb gem with all colors swirling inside, magical glow" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"hielo": ("a single square block of translucent light blue ice, cartoon, frosty edges" + GANA_RETRO_OBJETO, 1024, 1024, True, (160, 160)),
	"estrella": ("a single big shiny gold star with a cute shine, thick rounded points" + ", no face, no eyes" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"martillo": ("a cartoon wooden hammer with a gold head" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"barajar": ("two curved arrows forming a circle, colorful, shuffle icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (192, 192)),
	"candado": ("a cute golden padlock" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"fondo_gemas": ("a magical old cave interior full of glowing crystals on the walls, dreamy, empty center" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mapa_gemas": ("a vertical adventure map for a puzzle game, a winding dirt path going up through meadows, crystal hills, "
		"a small river and round cartoon trees, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Cartas (TriPeaks, Pirámide, Golf, Spider, FreeCell y Solitario): figuras, dorso, tapete y mapa.
	"ca_rey": ("a jolly cartoon king bust portrait with a golden crown, curly mustache and red royal robe, smiling, facing the viewer, head and shoulders only"
		+ GANA_RETRO, 1024, 1024, True, (256, 256)),
	"ca_reina": ("a kind cartoon queen bust portrait with a small golden crown, rosy cheeks and a teal royal dress, smiling, facing the viewer, head and shoulders only"
		+ GANA_RETRO, 1024, 1024, True, (256, 256)),
	"ca_jota": ("a cheeky cartoon young page boy bust portrait with a feathered cap and mustard tunic, grinning, facing the viewer, head and shoulders only"
		+ GANA_RETRO, 1024, 1024, True, (256, 256)),
	"ca_dorso": ("the back of a vintage playing card, ornate symmetrical pattern of red and cream diamonds and swirls with a small round cartoon chest emblem in the center, "
		"flat front view filling the whole frame, rounded corners" + GANA_RETRO_OBJETO, 768, 1088, True, (256, 364)),
	"ca_mesa": ("a top-down view of a green felt card table with a carved wooden rim, soft warm light, cozy 1930s card room, empty, no cards"
		+ GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"ca_mapa": ("a vertical adventure map for a card game, a winding path up through a riverboat town with a paddle steamer, a casino-free card club, "
		"a theater and a hotel, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Tríos (tipo Tile Match): mercadillo de fondo y mapa del paseo marítimo; las fichas reutilizan las caras del Mahjong.
	"tr_fondo": ("a charming 1930s open-air street market with striped awnings, fruit stalls, bunting flags and cobblestones, empty center"
		+ GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"tr_mapa": ("a vertical adventure map for a puzzle game, a winding path up along a seaside boardwalk with beach huts, a pier, a lighthouse, "
		"sailboats and an ice cream stand, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Fusión (tipo Suika): cocina antigua de fondo; las frutas reutilizan los dibujos del Mahjong.
	"fu_fondo": ("a cozy 1930s country kitchen with a checkered floor, wooden shelves with jars, a window with curtains and a big empty wooden table in the center"
		+ GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Mahjong: caras de las fichas (dibujitos propios en vez de los símbolos chinos), fondo y mapa.
	"mj_manzana": ("a shiny red apple, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_pera": ("a green pear, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_cereza": ("a pair of red cherries, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_uva": ("a bunch of purple grapes, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_limon": ("a yellow lemon, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_fresa": ("a red strawberry, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_sandia": ("a slice of watermelon, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_zanahoria": ("an orange carrot, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_seta": ("a red mushroom with white dots, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_flor": ("a pink daisy flower, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_hoja": ("a green oak leaf, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_sol": ("a bright sun with rays, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_luna": ("a crescent moon, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_trebol": ("a green four-leaf clover, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_ancla": ("a ship anchor, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_llave": ("an old golden key, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_campana": ("a golden bell, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_sombrero": ("a black top hat, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_taza": ("a teacup with saucer, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_reloj": ("a round pocket watch, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_pez": ("a small orange goldfish, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_bellota": ("an acorn, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_pluma": ("a feather quill, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_dado": ("a white dice, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_herradura": ("a horseshoe, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_cohete": ("a little toy rocket, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_barco": ("a little paper boat, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_globo": ("a red balloon, simple bold icon" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"mj_fondo": ("a cozy 1930s tea house parlor with paper lanterns, wooden tables and a big window to a garden, soft warm light, empty center"
		+ GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"mj_mapa": ("a vertical adventure map for a puzzle game, a winding path up through a peaceful garden with ponds, little bridges, "
		"pagoda-like tea houses, lanterns and cherry trees, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Ordenar Bolas: tubos de cristal de botica, 3 colores más de bola (los otros 6 son las burbujas) y fondos.
	"or_6": ("a perfectly round glossy pink ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"or_7": ("a perfectly round glossy cream white ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"or_8": ("a perfectly round glossy orange ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"or_tubo": ("a single tall empty clear glass test tube standing upright, straight vertical, rounded bottom, open top with a lip, "
		"transparent glass with white highlights, front view" + GANA_RETRO_OBJETO, 768, 1344, True, (160, 480)),
	"or_misterio": ("a perfectly round dark grey ball with a big white question mark painted on it, a single sphere" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"or_fondo": ("an old apothecary alchemist shop interior with wooden shelves full of glass bottles and potions, warm candle light, "
		"empty wooden counter in the center" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"or_mapa": ("a vertical adventure map for a puzzle game, a winding path up through an alchemist village with crooked houses, "
		"bubbling cauldrons, potion shops and a wizard tower, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Burbujas (tipo Bubble Shooter): burbujas redondas que encajan en una rejilla, cañón y fondo.
	"bu_0": ("a perfectly round glossy red soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_1": ("a perfectly round glossy teal blue-green soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_2": ("a perfectly round glossy mustard yellow soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_3": ("a perfectly round glossy royal blue soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_4": ("a perfectly round glossy leaf green soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_5": ("a perfectly round glossy purple soap bubble ball, a single sphere filling the frame, white shine highlight" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_bomba": ("a round black cartoon bomb with a lit sparkling fuse" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_arcoiris": ("a perfectly round glossy bubble ball striped with rainbow colors, a single sphere filling the frame" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_piedra": ("a perfectly round grey stone ball with cracks, a single sphere filling the frame" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"bu_canon": ("an old brass circus cannon pointing straight up, seen from the front, on a small wooden base with wheels" + GANA_RETRO_OBJETO, 1024, 1024, True, (220, 220)),
	"bu_pajaro": ("a small cute cartoon bluebird trapped and sitting, wings folded, full body, facing the viewer" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"bu_fondo": ("an old circus tent interior with striped red and cream canvas, garlands of light bulbs and a starry backdrop, empty center"
		+ GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	"bu_mapa": ("a vertical adventure map for a puzzle game, a winding path up through a cartoon circus fairground with tents, "
		"carousels, balloons and a ferris wheel, seen from above at an angle, no numbers" + GANA_RETRO_FONDO, 768, 1344, False, (720, 1260)),
	# Carreras (carretera en falso 3D): coches vistos por detrás, cosas de la cuneta, cielos panorámicos.
	"cr_coche": ("a red 1930s cartoon roadster race car seen exactly from behind, rear view, two big rear wheels, round tail light, "
		"a small exhaust pipe, a little cartoon driver with leather helmet and flying white scarf seen from behind" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"cr_rival_0": ("a teal 1930s cartoon race car seen exactly from behind, rear view, two big rear wheels, a cartoon dog driver seen from behind "
		"with floppy ears and goggles" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"cr_rival_1": ("a mustard yellow 1930s cartoon race car seen exactly from behind, rear view, two big rear wheels, a cartoon cat driver "
		"seen from behind with pointy ears and a cap" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"cr_rival_2": ("a blue 1930s cartoon hot rod seen exactly from behind, rear view, two big rear wheels, a cartoon bear driver seen from behind "
		"with round ears and a scarf" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"cr_rival_3": ("a green 1930s cartoon jalopy car seen exactly from behind, rear view, two big rear wheels, a cartoon frog driver seen "
		"from behind wearing a top hat" + GANA_RETRO, 1024, 1024, True, (256, 256)),
	"cr_arbol": ("a round leafy cartoon tree with a curvy trunk" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_pino": ("a tall cartoon pine tree" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_cartel": ("a big blank wooden roadside billboard sign on two posts, empty cream board" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_casa": ("a small cozy cartoon farmhouse with a red roof and chimney" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_molino": ("an old wooden windmill with four sails" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_roca": ("a big rounded cartoon boulder rock" + GANA_RETRO_OBJETO, 1024, 1024, True, (256, 256)),
	"cr_cactus": ("a tall cartoon saguaro cactus" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_farola": ("an old iron street lamp post with a glowing lamp" + GANA_RETRO_OBJETO, 1024, 1024, True, (320, 320)),
	"cr_nitro": ("a red fuel can with a yellow lightning bolt painted on it, nitro boost pickup" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"cr_moneda": ("a shiny gold coin seen from the front with a star embossed" + GANA_RETRO_OBJETO, 1024, 1024, True, (128, 128)),
	"cr_mancha": ("a black oil puddle splat seen from above, glossy" + GANA_RETRO_OBJETO, 1024, 1024, True, (200, 200)),
	"cr_meta": ("a wooden finish line arch banner with black and white checkered flag pattern spanning across" + GANA_RETRO_OBJETO, 1344, 768, True, (512, 300)),
	"cr_cielo_campo": ("a wide panoramic landscape of green rolling hills, distant farms and fluffy clouds under a warm sky, horizon at the bottom third"
		+ GANA_RETRO_FONDO, 1344, 768, False, (1344, 768)),
	"cr_cielo_desierto": ("a wide panoramic desert landscape with mesas, sand dunes and a big setting sun, horizon at the bottom third"
		+ GANA_RETRO_FONDO, 1344, 768, False, (1344, 768)),
	"cr_cielo_noche": ("a wide panoramic night landscape with a city skyline of 1930s buildings, a big moon and stars, horizon at the bottom third"
		+ GANA_RETRO_FONDO, 1344, 768, False, (1344, 768)),
	# Horda (tipo Vampire Survivors): personajes vistos de frente en 3/4, iconos de armas y suelo que se repite.
	"sv_heroe": ("a cheerful little cartoon hero with a big round head, a small sword and a red cape, full body, standing, facing the viewer, slight top-down view" + GANA_RETRO, 1024, 1024, True, (160, 160)),
	"sv_slime": ("a mischievous wobbly green jelly slime blob with two round pie-cut eyes and a wide grin, no legs, no arms, full body" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_murcielago": ("a cute purple cartoon bat monster with spread wings, flying, full body" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_esqueleto": ("a cute chibi cartoon skeleton monster walking, full body, not scary" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_fantasma": ("a cute floating cartoon ghost monster, light blue and translucent looking, full body" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_ogro": ("a big chubby cartoon orc boss monster with a wooden club, green skin, angry but cute, full body" + GANA_RETRO, 1024, 1024, True, (220, 220)),
	"sv_xp": ("a small glowing blue experience crystal shard" + GANA_RETRO, 1024, 1024, True, (64, 64)),
	"sv_corazon": ("a shiny red cartoon heart, health pickup" + GANA_RETRO, 1024, 1024, True, (96, 96)),
	"sv_iman": ("a red and silver horseshoe magnet" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_espada": ("a shiny steel cartoon sword with a golden hilt, diagonal" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_daga": ("a small silver throwing dagger, diagonal" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_fuego": ("a round magic fireball, bright orange flames" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_aura": ("a glowing holy golden magic ring of light, circle seen from above" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_rayo": ("a bright yellow cartoon lightning bolt" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_hacha": ("a spinning cartoon battle axe with a wooden handle" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_bota": ("a winged leather boot, speed power-up" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_escudo": ("a round wooden shield with a golden rim" + GANA_RETRO, 1024, 1024, True, (128, 128)),
	"sv_suelo": ("seamless tileable top-down ground texture, a haunted old graveyard meadow with dry grass, small flowers, little stones "
		"and dirt patches, flat even lighting, no objects" + GANA_RETRO_FONDO, 1024, 1024, False, (512, 512)),
}


def generar(cli, prompt: str, w: int, h: int, semilla: int) -> Image.Image:
	datos = cli.generar(flujo(), {"PROMPT": prompt, "SEED": semilla, "ANCHO": w, "ALTO": h})[0]
	return Image.open(io.BytesIO(datos)).convert("RGB")


def guardar(img: Image.Image, ruta: Path, tam: tuple[int, int]) -> None:
	ruta.parent.mkdir(parents=True, exist_ok=True)
	img.resize(tam, Image.LANCZOS).save(ruta, "WEBP", quality=80, method=6)


def tope() -> float:
	return float(os.environ.get("ORQ_ARTE_APP_USD", "2") or 2)


## El Reflejo para CrazyGames (26 dic 2026): obstaculos colgantes, pilares limpios y arte de portada.
REFLEJO_OBJ = ("hand-painted 2D game sprite, painterly fantasy illustration, rich detail, crisp clean edges, soft rim light, "
	"single isolated object, full object visible with margin, side view, no ground, no shadow, no text, "
	"on a perfectly flat solid {fondo} background")
_VERDE, _MAGENTA = "pure bright green (#00ff00)", "pure bright magenta (#ff00ff)"
REFLEJO_MUNDOS = {
	"lago": ("dark plum-brown gnarled willow bark, warm sunset rim light", _VERDE),
	"bosque": ("mossy teal-green ancient wood with tiny glowing blue mushrooms", _MAGENTA),
	"ciudad": ("carved dark blue stone and bronze of a sunken gothic city", _VERDE),
	"glaciar": ("translucent light blue glacier ice", _MAGENTA),
	"cielo": ("deep violet crystal with silver veins and tiny stars", _VERDE),
	"coral": ("pink and orange living coral with small shells", _VERDE),
	"otono": ("warm brown maple bark wrapped with red and orange autumn leaves", _VERDE),
	"desierto": ("golden carved sandstone with turquoise inlays", _MAGENTA),
	"tormenta": ("black wet basalt with glowing electric blue cracks", _MAGENTA),
	"aurora": ("pale lilac ice crystal with green aurora light inside", _MAGENTA),
}
REFLEJO_COLGANTE = {
	"lago": "a thick hanging tangle of willow branches and roots", "bosque": "a thick hanging clump of vines and roots",
	"ciudad": "an ornate hanging iron lantern on a thick chain", "glaciar": "a massive cluster of hanging icicles",
	"cielo": "a hanging cluster of crystal stalactites", "coral": "a hanging coral stalactite with anemones",
	"otono": "a thick hanging branch covered in dense red and orange leaves", "desierto": "a hanging carved stone block with an ornate tassel",
	"tormenta": "a hanging jagged basalt stalactite", "aurora": "a hanging cluster of long ice crystals",
}
REFLEJO_CHICA = ("a brave girl adventurer with a short dark brown bob haircut, long flowing red scarf, light grey tunic, brown leather belt "
	"and satchel, dark trousers and brown boots, sprinting fast from left to right in full profile")
REFLEJO_ARTE = {
	"portada_h": (REFLEJO_CHICA + ", running along a thin strip of shore that splits the image horizontally in two mirrored worlds: above, a glowing "
		"golden sunset sky over a lake; below, in the water, her glowing blue mirror reflection runs upside down through a dark starry night world "
		"with giant crystals, dynamic motion, splashes of light, big character in the center right, empty sky on the upper left", 1920, 1088),
	"portada_v": (REFLEJO_CHICA + ", running along a thin strip of shore that splits the image in two mirrored worlds: above, a glowing golden sunset "
		"sky; below, in the water, her glowing blue mirror reflection runs upside down through a dark starry night world, dynamic, big character in "
		"the center, empty sky at the top", 1024, 1536),
	"portada_c": (REFLEJO_CHICA + ", huge close character, running along a thin strip of shore that splits the image in two mirrored worlds: above, "
		"golden sunset; below, her glowing blue mirror reflection runs upside down in a dark starry night world, dynamic, bold readable composition", 1280, 1280),
}


## Interfaz propia: tela roja de la bufanda para lo principal y piedra de rio para lo demas.
REFLEJO_UI = {
	"boton_tela": ("one blank wide horizontal banner button made of thick folded red wool scarf cloth, straight long rectangle, smooth plain empty center, stitched border, small fringe at both ends", 1344, 512),
	"boton_piedra": ("one blank wide horizontal rounded rectangle button made of smooth dark navy blue river stone, plain empty polished center, thin light blue water glow along the bottom edge", 1344, 512),
	"panel_piedra": ("one blank rectangular panel frame made of smooth dark navy blue river stone, large plain empty dark center, thin carved border with water ripple pattern", 1280, 1024),
	"i_misiones": ("game icon, a rolled parchment scroll with a red ribbon", 768, 768),
	"i_mejoras": ("game icon, a glowing golden light orb with a small upward arrow made of light", 768, 768),
	"i_bufandas": ("game icon, a neatly folded red wool scarf with fringe", 768, 768),
	"i_recuerdos": ("game icon, a jagged broken mirror shard reflecting a starry blue sky", 768, 768),
	"i_corredores": ("game icon, a pair of brown leather adventurer boots with small wings", 768, 768),
	"i_logros": ("game icon, a golden trophy cup shaped like a water lily", 768, 768),
	"i_regalo": ("game icon, a small gift box wrapped in blue cloth with a red scarf bow", 768, 768),
	"i_ajustes": ("game icon, a single simple bronze gear", 768, 768),
	"i_pausa": ("game icon, a round dark navy river stone with exactly two thick vertical cream bars carved in the center, pause symbol", 768, 768),
	"i_reto": ("game icon, a bright golden sun with a face-less smooth disc and short rays", 768, 768),
	"i_crono": ("game icon, a small brass hourglass with glowing golden sand", 768, 768),
}


def reflejo_lista() -> dict:
	out = {}
	for m, (mat, fondo) in REFLEJO_MUNDOS.items():
		out[f"rama_{m}"] = (REFLEJO_COLGANTE[m] + ", made of " + mat + ", hanging straight down from the top edge, heavy rounded bottom tip, "
			+ REFLEJO_OBJ.format(fondo=fondo), 640, 1024)
		out[f"muro_{m}"] = ("one single tall straight vertical pillar, same thickness from bottom to top, made of " + mat + ", "
			+ REFLEJO_OBJ.format(fondo=fondo), 448, 1472)
	out["tronco_coral"] = ("one long low horizontal coral reef log with shells, " + REFLEJO_MUNDOS["coral"][0] + ", " + REFLEJO_OBJ.format(fondo=_VERDE), 1280, 576)
	out["roca_coral"] = ("one chunky round coral rock with a pearl shell, " + REFLEJO_MUNDOS["coral"][0] + ", " + REFLEJO_OBJ.format(fondo=_VERDE), 896, 896)
	out["roca_otono"] = ("one mossy boulder covered with red maple leaves, " + REFLEJO_OBJ.format(fondo=_VERDE), 896, 896)
	for k, (t, w, h) in REFLEJO_UI.items():
		out["ui_" + k] = (t + ", " + REFLEJO_OBJ.replace("side view", "straight front view").format(fondo=_VERDE), w, h)
	for k, (t, w, h) in REFLEJO_ARTE.items():
		out[k] = (t + ", hand-painted fantasy game key art, painterly, vivid saturated colors, strong contrast, high detail, no text, no letters, "
			"no logo, no watermark, no border", w, h)
	return out


def reflejo(cli, ids: str) -> None:
	todo = reflejo_lista()
	destino = RAIZ / "app" / "public" / "reflejo"
	destino.mkdir(parents=True, exist_ok=True)
	for k in (ids.split(",") if ids else list(todo)):
		texto, w, h = todo[k]
		for v in range(3 if k.startswith("portada") else 2):
			if cli.usd >= tope():
				print("tope de gasto")
				return
			generar(cli, texto, w, h, 9100 + v * 77 + len(k)).convert("RGB").save(destino / f"{k}_{v}.png")
			print(k, v, round(cli.usd, 4), flush=True)


## Bajo la Luna Roja (27 dic 2026): bosques cerrados, objetos con recorte limpio y obra pintada.
LUNA_OBJ = ("dark fantasy hand-painted 2D game sprite, painterly, rich detail, muted natural colors, soft overcast light, crisp clean edges, "
	"single isolated object, full object visible with margin, straight side view at eye level, flat bottom, no ground, no grass, no shadow, no text, "
	"on a perfectly flat solid {fondo} background")
# Piezas de interfaz que antes iban dibujadas con codigo: ids «ui_...» (fondo verde/magenta) y «ux_...» (efectos sobre negro).
LUNA_UI_EST = ("dark fantasy video game user interface asset, hand-painted, painterly, rich aged brass and dark iron, warm rim light, crisp clean edges, seen exactly from the front, "
	"perfectly horizontal and symmetrical, no text, no letters, no numbers, no shadow, on a perfectly flat solid {fondo} background")
LUNA_UI = {
	"ui_barra": ("one single long thin empty health bar frame, slim aged brass border with small pointed tips at both ends, very dark hollow interior, extremely wide and very low shape", 1536, 512, "V"),
	"ui_relleno": ("one single long horizontal glass tube completely full of glowing pale white liquid with a glossy highlight along the top, extremely wide and very low shape, only white and light grey", 1536, 512, "V"),
	"ui_mapa": ("one single extremely long narrow horizontal ornate panel, dark leather interior completely plain, slim aged brass border, small red gem at each end, extremely wide and very low shape", 1536, 512, "V"),
	"ui_visor": ("one single long horizontal hollow rectangular golden selection frame, thin bright gold corners, empty center, extremely wide and low shape", 1536, 512, "V"),
	"ui_marcas": ("nine small simple bold game map icons arranged in a clean three by three grid with wide gaps: a campfire, a stone wall tower, a wooden watchtower, a red demonic portal, a golden treasure chest, "
		"a blue sparkling star, a small village house, a golden crown, a red horned skull, thick dark outline, bright colors", 1024, 1024, "V"),
	"ui_gemas": ("exactly two round gem sockets side by side with a very wide gap, aged brass ring each, the left one holds a bright glowing amber gem, the right one is empty and dark", 1024, 512, "V"),
	"ui_cadena": ("one single straight horizontal thick golden chain with repeated identical links running from the left edge to the right edge of the image", 1536, 512, "V"),
	"ui_palanca": ("one single large round joystick base ring, flat, aged brass ring with small arrows engraved left and right, dark translucent plain center", 1024, 1024, "V"),
	"ui_pomo": ("one single round polished brass knob with a red ruby in the center, seen exactly from above", 768, 768, "V"),
	"ui_fila": ("one single wide horizontal rectangular panel, plain dark burgundy leather interior completely empty, slim aged brass border with small ornate corners", 1536, 768, "V"),
	"ui_flecha": ("one single ornate golden arrow marker pointing straight down, short and wide, with a small ruby", 768, 768, "V"),
	"ui_hoja": ("one single wooden medieval arrow flying exactly to the right, iron head on the right, white feathers on the left, perfectly horizontal, long and thin", 1536, 512, "V"),
	"ui_piedra": ("one single round rough grey catapult boulder", 768, 768, "V"),
}
LUNA_UX_EST = "hand-painted 2D game visual effect, painterly, glowing, single effect centered with margin, on a perfectly flat solid pure black background, no character, no weapon, no text"
LUNA_UX = {
	"ux_anillo": ("one perfectly round thin glowing white magic circle ring with small runes on it, seen exactly from the front, empty black center", 1024, 1024),
	"ux_escudo": ("one perfectly round translucent soap-bubble-like magic shield sphere, pale white rim light, almost black transparent center", 1024, 1024),
	"ux_rayo": ("one single long horizontal jagged lightning bolt from the left edge to the right edge, white hot core, pale blue glow", 1536, 512),
	"ux_haz": ("one single long perfectly straight horizontal beam of white light from the left edge to the right edge, soft glow, small sparks", 1536, 512),
	"ux_remolino": ("one flat swirling wind spiral of pale white air streaks seen exactly from the front, round, dark center", 1024, 1024),
	"ux_aura": ("one round soft smoky magical aura of pale white mist, brighter at the rim with wispy flames, dark center, seen exactly from the front", 1024, 1024),
	"ux_bola": ("one single round magic fireball orb, pale white hot core with swirling white energy", 768, 768),
}
LUNA_FONDO = ("dark fantasy hand-painted 2D side-scroller background, painterly, straight side view at eye level, the whole image is filled with forest from "
	"the very top edge to the bottom, huge trunks continue beyond the top edge, no sky visible anywhere, no horizon, dense canopy on top, "
	"layered depth with mist, forest floor along the bottom edge, no characters, no animals, no text, ")
LUNA_FONDOS = {
	"bosque": "deep green old forest, tall mossy trunks, ferns, a few warm light shafts between the trunks",
	"profundo": "very dark menacing forest, twisted black trunks, hanging vines, cold blue-green mist, threatening mood",
	"antiguo": "ancient enchanted forest, colossal gnarled roots, overgrown stone ruins between the trunks, teal mist",
	"nevado": "frozen forest, snow covered giant pine trunks and icicles, cold blue mist",
	"pantano": "swamp forest, rotten trunks standing in dark water, hanging moss, sickly green mist",
}
LUNA_SPR = {
	"arbol": ("one tall dark green pine tree with a straight trunk and visible roots", 768, 1280, "M"),
	"torre": ("one tall wooden medieval archer watchtower on four crossed-beam legs with a railed platform and a small shingle roof", 768, 1280, "V"),
	"puesto_arquero": ("one small medieval market stall of a bowyer, bright moss green cloth awning, longbows and arrow quivers hanging, a big wooden bow sign on the roof", 1024, 1024, "M"),
	"puesto_constructor": ("one small medieval carpenter workshop stall, orange-brown striped cloth awning, saws hammers and planks, a big wooden hammer sign on the roof", 1024, 1024, "V"),
	"puesto_granjero": ("one small medieval farmer stall, golden yellow straw thatched roof, grain sacks pumpkins and scythes, a big wooden wheat sheaf sign on the roof", 1024, 1024, "V"),
	"puesto_lancero": ("one small medieval weaponsmith stall, dark crimson red cloth awning, rack of spears and round shields, a big iron shield sign on the roof", 1024, 1024, "V"),
	"santuario": ("one small old stone moon shrine with a dark blue tiled roof, a crescent moon carving and two lit candles", 1024, 1024, "V"),
	"campamento": ("one worn brown leather vagabond tent with a small campfire in front and a cooking pot", 1024, 832, "V"),
	"cofre": ("one closed old wooden treasure chest with iron bands", 832, 832, "V"),
	"d_columna": ("one broken ancient stone column with ivy", 640, 1152, "M"),
	"d_arco": ("one ruined ancient stone archway with ivy, both pillars standing", 1152, 1024, "M"),
	"d_cristales": ("one cluster of purple crystals growing from a dark rock", 896, 896, "V"),
	"d_tocon": ("one old mossy tree stump with roots", 960, 768, "M"),
	"d_arbol_gigante": ("one gigantic ancient gnarled oak tree with a massive trunk, big roots and full dark leaves", 1152, 1280, "M"),
	"d_pajar": ("one round golden hay bale", 832, 768, "V"),
	"d_farol_piedra": ("one mossy japanese-style stone lantern with a warm lit window", 640, 960, "M"),
	"hito_torre": ("one ruined grey stone castle tower with broken battlements and a torn red banner", 896, 1280, "V"),
	"trigo": ("one long wide dense row of ripe golden wheat stalks, a wheat field strip", 1536, 512, "V"),
	"brotes": ("one long wide row of small young green wheat sprouts in dark tilled soil", 1536, 448, "M"),
	"valla": ("one long low rustic wooden fence section", 1280, 512, "V"),
	"estaca": ("one wooden construction marker post stuck upright with a small yellow cloth ribbon and a rolled building plan nailed to it", 512, 896, "V"),
	"andamio": ("one wooden construction scaffolding with ladder, ropes and a work platform, empty inside", 1024, 1152, "V"),
	"suelo": ("one long horizontal strip of forest ground seen exactly from the side, lush short green grass on top and dark brown soil with small stones below", 1536, 512, "M"),
	"matas": ("one long horizontal row of thick wild green grass tufts of different heights", 1536, 448, "M"),
	"muro1": ("one short section of a wooden palisade wall made of thick sharpened vertical logs tied with rope", 768, 768, "V"),
	"muro2": ("one short thick section of a medieval grey stone wall with a wooden walkway on top", 768, 1024, "V"),
	"muro3": ("one short thick section of a tall fortified castle stone wall with battlements, iron spikes and a red banner", 768, 1152, "V"),
	"catapulta": ("one wooden medieval catapult with wheels, throwing arm lowered, facing right", 1152, 896, "V"),
	"hoguera": ("one big campfire of burning logs inside a ring of stones", 1024, 832, "V"),
	"hito_monolito": ("one tall dark standing stone with glowing blue carved runes", 768, 1280, "M"),
	"arbol_desierto": ("one tall green saguaro cactus with arms", 768, 1280, "M"),
	"d_cactus": ("one group of three short desert cacti with small pink flowers and a rock", 832, 768, "V"),
	"estatua_caballero": ("one weathered grey stone statue of an armored knight holding a sword on a square stone pedestal", 768, 1280, "V"),
	"d_embarcadero": ("one small old wooden fishing pier with posts, exact side elevation", 1280, 512, "V"),
	"d_lapidas": ("three old mossy tombstones standing in a row", 1152, 704, "M"),
	"d_tienda": ("one torn abandoned grey canvas tent", 1024, 768, "V"),
	"d_estatua_caida": ("one fallen broken stone statue head of a king lying on the ground, mossy", 1024, 768, "M"),
	"d_menhir": ("one tall rough mossy menhir stone with carved spirals", 704, 1152, "M"),
	"fuente": ("one round mossy stone wishing fountain with glowing water flowing from a carved lion head, exact side elevation", 1024, 1024, "M"),
	"f_murcielago": ("one black bat flying with wings fully spread, front view", 1024, 768, "V"),
	"pajaro_vuelo": ("one small black crow flying in profile with wings raised", 768, 768, "V"),
}
LUNA_MUSICA = {
	"bosque_oscuro": (90, 96, "D minor", "dark fantasy horror tension, aggressive war drums, low growling cello ostinato, dissonant strings, whispering choir, danger, instrumental, no vocals"),
	"asedio": (90, 140, "C minor", "aggressive epic dark orchestral battle, pounding taiko drums, fast staccato strings, brass stabs, male choir hits, urgent, instrumental, no vocals"),
}

## v12: banda sonora nueva, orquestal y con coro.
_ORQ = "cinematic orchestral fantasy score, hollywood film music, full symphony orchestra, live recording, wide stereo, rich dynamics, professional mix, instrumental, no vocals words, "
LUNA_MUSICA.update({
	"batalla": (110, 150, "D minor", _ORQ + "epic battle, huge taiko and war drums, driving staccato strings ostinato, heroic french horns melody, brass stabs, latin choir chanting, relentless energy, triumphant climax"),
	"batalla2": (110, 132, "E minor", _ORQ + "epic medieval war march, thundering drums, low brass, hurdy gurdy, violins fast runs, male warrior choir, clash of armies, heroic theme"),
	"jefe": (110, 146, "C minor", _ORQ + "boss fight, terrifying dark choir, organ, aggressive low strings, massive percussion hits, dissonant brass, apocalyptic, ritual"),
	"luna_roja2": (120, 92, "F minor", _ORQ + "blood moon ritual, ominous female choir, deep drones, slow heavy drums like a heartbeat, solo cello lament, rising dread, dark and majestic"),
	"noche2": (120, 76, "A minor", _ORQ + "medieval night watch, solo cello and duduk, soft low strings, distant war horn, sparse frame drum, mysterious and beautiful, tension underneath"),
	"dia2": (120, 98, "G major", _ORQ + "kingdom at sunrise, warm strings and woodwinds, medieval lute and harp, noble horn theme, hopeful adventure, gentle percussion, beautiful memorable melody"),
	"ciudad": (120, 112, "D major", _ORQ + "lively medieval town market, lute, fiddle, wooden flute, hand drums, tambourine, warm and joyful, folk dance with orchestra"),
	"menu2": (120, 80, "D minor", _ORQ + "majestic main theme, lonely female vocalise without words, slow building strings, noble brass, emotional and dark, legendary kingdom, unforgettable melody"),
	"nido": (90, 104, "C minor", _ORQ + "inside a monster nest, organic pulsing rhythm, whispering choir, scraping strings, deep heartbeat drums, suspense, danger"),
	"victoria2": (45, 120, "D major", _ORQ + "glorious victory fanfare, soaring brass and choir, timpani, bells, triumphant and emotional ending"),
})

LUNA_SFX = {
	"acero1": ("two steel swords clashing hard, bright metallic ring", 0.6),
	"acero2": ("sword sliding against sword, sharp metal scrape and clang", 0.6),
	"acero3": ("heavy longsword cutting through armor, metal crunch", 0.6),
	"tajo1": ("fast sword swing whoosh through air", 0.35),
	"tajo2": ("heavy greatsword swing deep whoosh", 0.45),
	"escudo": ("sword blow blocked by a big wooden and iron shield, loud thud", 0.5),
	"choque": ("two medieval armies crashing together, shields, metal and bodies impact, huge", 1.8),
	"carga": ("hundreds of medieval soldiers shouting a battle cry and running", 2.6),
	"mazazo": ("giant club smashing the ground, deep boom with debris", 1.0),
	"trueno": ("very loud close thunder crack followed by a long deep rumble", 3.5),
	"trueno2": ("distant long rolling thunder", 3.5),
	"campana": ("big medieval church bell single toll, long resonance", 3.0),
	"ladron": ("small goblin evil giggle while running away with a bag of coins", 1.2),
	"chapuzon": ("big creature jumping out of water and splashing back", 1.4),
	"lava_brota": ("lava bubbling and bursting, fiery splash", 1.4),
	"fantasma": ("ghostly deep whale like moan with echo, haunting", 2.5),
	"siega": ("scythe cutting dry wheat, one swish", 0.5),
	"cana": ("fishing rod cast, line whizz and small plop in water", 1.0),
	"pez": ("fish pulled out of water flapping and splashing", 0.9),
	"oveja": ("single sheep bleat", 0.9),
	"gallina": ("hens clucking softly", 1.2),
	"vaca": ("single cow moo", 1.6),
	"perro": ("friendly dog barking twice", 0.8),
	"barco": ("old wooden ship creaking, water lapping and a small ship bell", 2.5),
	"b_lluvia": ("steady heavy rain falling on grass and roofs, continuous ambience", 9.0),
	"b_viento": ("strong wind blowing through trees and leaves, continuous ambience", 9.0),
	"b_ventisca": ("howling blizzard wind, continuous ambience", 9.0),
	"b_noche": ("night forest ambience with crickets and a distant owl, continuous", 9.0),
	"b_agua": ("calm lake shore water lapping, continuous ambience", 9.0),
	"b_fuego": ("big campfire crackling, continuous", 9.0),
	"b_lava": ("lava river bubbling and low rumbling, continuous ambience", 9.0),
	"b_ciudad": ("medieval market crowd murmur, distant hammering, people talking far away, continuous ambience", 9.0),
	"b_batalla": ("distant medieval battle ambience, metal clashing, shouting men, drums, continuous", 9.0),
	"martillo": ("single hammer strike on a wooden plank, dry, close", 0.4),
	"obra": ("heavy wooden beams dropped on dirt, thud with dust", 0.9),
	"obra_fin": ("medieval gate slam into place followed by a short triumphant low horn note", 1.6),
	"espada": ("sword slash hitting flesh and leather, sharp, short", 0.4),
	"lanza": ("spear thrust whoosh and stab impact, short", 0.4),
	"arco": ("bow string release twang with arrow whoosh, short", 0.4),
	"flecha_da": ("arrow thud into a body, short", 0.3),
	"gruno": ("small goblin creature hurt growl, short", 0.6),
	"muere": ("monster dying screech dissolving into dark smoke", 1.0),
	"rugido": ("huge monster roar, deep, terrifying, distant echo", 1.8),
	"madera_golpe": ("heavy claws smashing a wooden palisade, crack and splinters", 0.6),
	"piedra_golpe": ("heavy blow against a stone wall, rubble falling", 0.7),
	"derrumbe": ("wooden and stone wall collapsing, debris", 1.6),
	"moneda_cae": ("single gold coin dropped on stone, bright ring", 0.5),
	"recluta": ("leather clothes rustle, coin catch and a short warm bell", 0.8),
	"cuerno": ("viking war horn blast, long, epic", 2.0),
	"casco": ("single horse hoof step on dirt, soft", 0.25),
	"explosion": ("fiery magic explosion with low boom", 1.2),
	"magia": ("dark fantasy spell cast whoosh with shimmer", 1.0),
	"cofre": ("old wooden chest creaking open with coins", 1.2),
	"lobo": ("lonely wolf howl far away in a forest at night", 2.0),
}

LUNA_VISTA = ("dark fantasy medieval hand-painted 2D side-scroller background, painterly, rich detail, straight side view at eye level, "
	"plain empty flat pale light grey sky in the upper third, no clouds, no sun, no birds, no buildings except those named, no characters, no text, wide landscape of ")
LUNA_VISTAS = {
	"lejos_ciervo": "distant soft blue-grey rolling hills and mountains with a small castle on a hill",
	"lejos_cienaga": "distant grey-green flooded marshland with low hills and a ruined tower",
	"lejos_ceniza": "distant dark volcanic mountains with faint lava cracks",
	"lejos_nieve": "distant snowy mountains with an ice castle",
	"lejos_desierto": "distant golden sandstone mesas and one pyramid",
	"lejos_ruinas": "distant dusk purple hills with a big ruined gothic castle",
	"medio_ciervo": "dense row of dark green pine and oak trees behind a golden meadow",
	"medio_cienaga": "row of dead twisted trees and reeds at the edge of a grey swamp",
	"medio_ceniza": "row of burnt black trees and jagged dark rocks",
	"medio_nieve": "row of snow covered pine trees and snowy boulders",
	"medio_desierto": "sand dunes with ruined sandstone columns and dry bushes",
	"medio_ruinas": "broken ruined stone walls and arches with dark trees",
	"bio_prado": "green meadow hills with big round oak trees and old stone walls",
	"bio_lago": "wide calm misty lake with pine covered shores",
	"bio_montana": "steep grey rocky cliffs with pines and waterfalls",
	"bio_montana_lejos": "gigantic snowy grey mountain range",
	"bio_dunas": "big golden sand dunes with rock formations and cacti",
	"bio_oasis": "desert oasis with palm trees and a blue pond",
	"bio_volcan": "black volcanic rock field with glowing lava rivers",
	"bio_cementerio": "old gothic graveyard with tombstones, crypts and bare trees",
}


## Personajes de Luna Roja, segunda vuelta (27 dic): claros de leer sobre bosque oscuro, perfil estricto, para animar con Wan.
LUNA_VISTAS["pasado"] = "a happy medieval kingdom long ago at golden hour, tall white castle with blue banners in the middle, colorful village houses with flowers, market stalls, stone bridges, warm lights in the windows, green trees, peaceful sky"
LUNA_PJ_EST = ("dark fantasy hand-painted 2D game character sprite, painterly, bold readable silhouette, vivid accent colors, bright rim light, mid-tone values not too dark, "
	"strict side profile view facing {lado}, full body, dynamic ready pose, all limbs visible, feet on the same line, nothing cropped, wide margin around, "
	"no ground, no shadow, no text, single character on a perfectly flat solid {fondo} background")
LUNA_PJ_EST2 = ("painterly fantasy illustration of a 2D game character, detailed oil painting rendering, rich materials, bright even daylight on the character, "
	"clearly visible face with natural skin, eyes and expression, strict side view facing {lado}, full body, all limbs visible, nothing cropped, wide margin around, "
	"no ground, no shadow, no text, single character on a perfectly flat solid {fondo} background")
LUNA_PJ2 = {
	"lancero": ("medieval soldier walking to the right, steel helmet with open face, steel breastplate over a crimson tunic, short crimson cape, small round shield, holding a long spear horizontally, the spear tip points to the right in front of him", "right", "V"),
	"granjero": ("smiling medieval farmer woman with brown braid, wide straw hat, blue dress, cream apron, holding a pitchfork", "right", "V"),
	"aldeano": ("young medieval villager man, messy brown hair, cream linen shirt, leather vest, brown trousers, worn boots, empty hands", "right", "V"),
	"constructor": ("stout bearded medieval carpenter, leather apron, rolled cream sleeves, tool belt, holding a big hammer in both hands", "right", "V"),
	"bruja": ("young witch woman with pale face and red hair, wide pointed violet hat, violet dress with gold trim, staff with a bright green flame", "right", "M"),
	"cazadora": ("elf huntress woman with pale face and long white hair, silver-blue light armor, aiming a glowing blue bow to the right", "right", "V"),
	"monje": ("bald warrior monk man with short beard, orange robes with white sash, prayer beads, fists wrapped in golden light, fighting stance", "right", "V"),
	"arquero": ("medieval archer man with a short beard, emerald green hood and tunic, brown leather armor, quiver on the back, aiming a big longbow to the right", "right", "M"),
	"vagabundo": ("ragged bearded beggar with a hood, patched beige and grey cloak, bent back, leaning on a wooden stick, walking to the right", "right", "V"),
	"caballero": ("heroic knight, shining golden plate armor, open helmet with visible face, white flowing cape, big glowing longsword pointing to the right", "right", "V"),
	"ingeniera": ("inventor woman, copper goggles on the forehead, red hair, brown leather coat, aiming a big brass blunderbuss to the right", "right", "V"),
	"druida": ("old druid man with a long white beard, deer antlers headdress, green leaf cloak, gnarled glowing staff", "right", "M"),
	"jefe_desierto": ("colossal scorpion monster seen exactly from the side, golden armored shell, six legs, two huge pincers in front on the left, long segmented tail curved over its back with a glowing red stinger", "left", "V"),
}
LUNA_MON_EST = ("painterly dark fantasy illustration of a video game monster, detailed oil painting rendering, spectacular and menacing, vivid glowing details, strong bright rim light, readable mid-tone values, "
	"strict side view facing left, full body, all limbs visible, nothing cropped, wide margin around, no ground, no shadow, no text, single creature on a perfectly flat solid {fondo} background")
LUNA_MON = {
	"sombra": ("lean hunched shadow imp demon running to the left, violet-grey skin with glowing crimson cracks, very long claws, burning red eyes, big toothed grin, curved horns, spikes on the back", "V"),
	"ahogado": ("drowned undead sailor warrior, pale teal rotten skin, seaweed and barnacles, torn clothes, swinging a rusty anchor, glowing cyan eyes and mouth", "M"),
	"lobo": ("spectral dire wolf leaping to the left, dark blue shaggy fur, icy cyan glowing eyes, ice spikes along the spine, open jaws with fangs", "M"),
	"golem": ("huge hulking stone golem made of cracked black rocks, bright orange lava glowing in the cracks, giant fists, small burning head", "V"),
	"escorpion": ("giant scorpion monster, dark violet armored shell with glowing magenta crystals, huge pincers in front, raised segmented tail with glowing stinger", "V"),
	"espectro": ("floating hooded wraith, torn pale teal robes dissolving into mist at the bottom, skeletal face with glowing eyes, raising a big spectral scythe", "M"),
	"bruto": ("gigantic muscular horned ogre demon, dark crimson skin, bone and iron armor plates, huge spiked club raised, tusks, glowing yellow eyes", "V"),
	"alado": ("flying gargoyle demon with big spread bat wings, crimson leathery skin, long claws reaching to the left, glowing orange eyes", "V"),
	"jefe_ciervo": ("colossal demonic stag, black fur with glowing red runes, skull face, gigantic burning antlers with flames, embers", "V"),
	"jefe_cienaga": ("colossal swamp troll queen, moss and mushrooms growing on the back, long green hair of vines, giant claws, glowing yellow eyes, belt of skulls", "M"),
	"jefe_ceniza": ("colossal volcanic dragon on four legs, black scales with bright lava cracks, half open wings, fire burning in the open mouth", "V"),
	"jefe_nieve": ("colossal white wolf king with a crown of ice, huge frozen spikes along the back, glowing blue eyes, snarling jaws", "V"),
	"jefe_ruinas": ("towering undead king, skull face, rusted ornate black and gold armor, ghostly blue flaming crown, torn purple cape, enormous greatsword", "V"),
}
## La ciudad y el terreno (27 dic): todo con su base de rocas y matorral, para que salga del suelo.
LUNA_CIU_EST = ("painterly dark fantasy 2D side-scroller game scenery, detailed oil painting rendering, muted natural colors, soft overcast light, exact straight front elevation at eye level, no perspective, "
	"{base}no people, no animals, no sky, no text, everything outside the subject is a perfectly flat solid {fondo} background")
_BASE = "the foot of the building is hidden by dense bushes, ferns, rocks and tall grass growing against it on a flat horizontal ground line, "
LUNA_CIU = {
	"ciudad1": (_BASE + "one big patched canvas commander tent with a wooden frame, a banner pole, barrels and crates", 1152, 896, "M"),
	"ciudad2": (_BASE + "one large rustic wooden great hall with a steep thatched roof, big double door in the center, small lit windows, carved gable", 1280, 1024, "M"),
	"ciudad3": (_BASE + "one tall timber fortress keep of three floors with a steep shingle roof, wooden side towers, balconies, shields and dark red banners, big gate in the center, lit windows", 1280, 1152, "M"),
	"ciudad4": (_BASE + "one strong medieval stone castle keep with two round towers, blue slate roofs, arched wooden gate in the center, lit windows, ivy, dark red banners", 1408, 1152, "M"),
	"ciudad5": (_BASE + "one majestic royal gothic castle with five towers of different heights, tall spires with blue slate roofs, stained glass rose window, big arched gate in the center, golden banners with a moon, lit windows, ivy", 1536, 1280, "M"),
	"casa_a": (_BASE + "one small medieval timber framed cottage with thatched roof, chimney and lit window", 1024, 896, "M"),
	"casa_b": (_BASE + "one narrow two floor medieval timber house with slate roof, wooden balcony with flowers and lit windows", 832, 1088, "M"),
	"casa_c": (_BASE + "one small medieval blacksmith workshop with a stone chimney, open front with anvil and glowing forge", 1024, 896, "M"),
	"casa_d": (_BASE + "one small old stone chapel with a bell tower and a round window", 896, 1152, "M"),
	"fondo_villa1": ("very wide long continuous rustic wooden palisade fence of uneven sharpened logs with bushes, ferns and small trees growing in front of it, spans the full width from the left edge to the right edge, flat horizontal ground line, ", 1600, 512, "M"),
	"fondo_villa2": ("very wide long continuous row of medieval wooden houses, sheds, hay stacks and small trees behind a palisade, spans the full width from the left edge to the right edge, flat horizontal ground line, ", 1600, 640, "M"),
	"fondo_villa3": ("very wide long continuous medieval stone city wall with battlements, slate rooftops, chimneys and trees behind it, ivy and bushes in front, spans the full width from the left edge to the right edge, flat horizontal ground line, ", 1600, 640, "M"),
	"talud": ("one very long horizontal river bank wall seen exactly from the front, made of big irregular earth-brown rocks, packed soil, hanging roots and moss, perfectly straight flat top edge, slightly ragged bottom edge, spans the full width from the left edge to the right edge, ", 1600, 448, "V"),
	"roca_portal": (_BASE + "one massive wide dark rocky cliff outcrop shaped like a hill, in its center one tall oval cave opening filled with pure black, cracked rocks around the opening with faint magenta glowing veins, thorn bushes and dead roots at the base", 1408, 1152, "V"),
	"arbusto_a": ("one wide dense cluster of dark green bushes and ferns with a flat bottom", 1152, 640, "M"),
	"arbusto_b": ("one wide cluster of tall wild grass, reeds, thistles and small white flowers with a flat bottom", 1152, 640, "M"),
	"arbusto_c": ("one wide leafy thicket of green shrubs with red berries and a small young tree with a flat bottom", 1152, 832, "M"),
	"rocas_a": ("one wide cluster of mossy grey boulders with ferns and grass between them with a flat bottom", 1152, 640, "M"),
	"rocas_b": ("one tall mossy rock formation with roots and small bushes on top with a flat bottom", 1024, 896, "M"),
	"seco_a": ("one wide cluster of dry thorny brown bushes and dead branches with small rocks with a flat bottom", 1152, 640, "V"),
	"nevado_a": ("one wide cluster of snow covered bushes, small firs and snowy rocks with a flat bottom", 1152, 640, "V"),
}
## Acto 1 (27 dic): retratos, personajes, edificios que se descubren y laminas.
LUNA_RET = ("painterly dark fantasy portrait, bust, three quarter view, expressive face, dramatic warm rim light, detailed oil painting, dark blurred background, no text, no frame, ")
LUNA_ACTO = {
	"ret_reina": (LUNA_RET + "young queen with pale face, dark hair, thin golden crown, black hooded cloak with fur, determined look", 768, 768),
	"ret_runa": (LUNA_RET + "strong blacksmith woman, short messy copper hair, soot on her cheeks, leather apron, confident half smile, forge glow", 768, 768),
	"ret_nela": (LUNA_RET + "wise old healer grandmother, white braided hair, green shawl, herbs and small bottles hanging, kind tired eyes", 768, 768),
	"ret_bastian": (LUNA_RET + "old bearded master builder man, grey beard, leather cap, scar on the eyebrow, loyal worried look", 768, 768),
	"ret_mercader": (LUNA_RET + "ghostly pale blue translucent merchant with a big hat, long coat, mysterious smile, glowing eyes, lantern light", 768, 768),
	"ret_heraldo": (LUNA_RET + "sinister herald of the red moon, tall figure with a smooth white porcelain mask with a red crescent, black feathered robe, red light", 768, 768),
	"pj_runa": ("strong blacksmith woman with very fair pale freckled skin, short messy copper hair, white rolled sleeves shirt, leather apron, holding a big hammer on her shoulder, full body, standing, strict side view facing left, " + "painterly fantasy illustration of a 2D game character, detailed oil painting rendering, bright even daylight, no ground, no shadow, on a perfectly flat solid pure bright green (#00ff00) background", 1024, 1024),
	"pj_bastian": ("old bearded master builder man with a long grey beard, brown leather cap, brown leather coat, rolled plans under the arm, a mallet hanging from the belt, full body, standing, strict side view facing left, " + "painterly fantasy illustration of a 2D game character, detailed oil painting rendering, bright even daylight, no ground, no shadow, on a perfectly flat solid pure bright green (#00ff00) background", 1024, 1024),
	"pj_nela": ("old healer grandmother with white braids, dark red shawl, long skirt, leaning on a staff with a small lantern, full body, standing, strict side view facing left, " + "painterly fantasy illustration of a 2D game character, detailed oil painting rendering, bright even daylight, no ground, no shadow, on a perfectly flat solid pure bright green (#00ff00) background", 1024, 1024),
	"pj_heraldo": ("tall sinister herald floating, long black feathered robe dissolving into smoke at the bottom, smooth white porcelain mask with a red crescent, arms open, full body, strict side view facing left, " + "painterly dark fantasy illustration of a 2D game character, vivid red rim light, no ground, no shadow, on a perfectly flat solid pure bright green (#00ff00) background", 1024, 1024),
	"lam_acto1": ("wide cinematic dark fantasy painting, a young hooded queen riding a white deer arrives at a ruined village in a green valley under a giant blood red moon, distant castle, a few survivors around a small campfire, painterly, dramatic light, no text", 1600, 896),
	"lam_padre": ("wide cinematic dark fantasy painting, a desperate old king with a grey beard kneeling in a stone chamber in front of a glowing magenta rift, he holds a sleeping little girl with long straight black hair and a white dress in his arms, in front of him stands a tall figure in a black feathered robe wearing a smooth white porcelain face mask with a small red crescent on the forehead, offering its hand, painterly, dramatic light, no text", 1600, 896),
	"lam_fin1": ("wide cinematic medieval dark fantasy painting, a hooded queen on a white deer seen from behind on a grassy hill, she looks at a distant burning volcanic mountain range, a narrow muddy medieval footpath winds through dark fields, medieval soldiers with torches and banners walk behind her, red moon in the sky, painterly, no paved road, no text", 1600, 896),
}
## (28 dic) Tropas de la v10: nacen ya de frente y en pose de modelado.
_TROPA = ("3D modeling reference sheet of one single character: full body from head to boots, seen exactly from the front, facing the camera, standing perfectly upright and symmetrical in A-pose, both arms straight and held away "
	"from the body at 45 degrees, hands open and empty, legs straight and slightly apart with a clear gap between them, {x}. Realistic proportions, painterly dark fantasy, detailed oil painting rendering, rich materials, "
	"no weapon, no shield, no tools, no props, even soft lighting, no shadow, plain light grey background")
for _k, _x in {"escudero": "stocky veteran medieval man-at-arms, open steel kettle helmet, short brown beard, riveted steel breastplate over a dark red gambeson ending at the thighs, steel pauldrons, thick leather gloves, steel greaves",
	"ballestero": "lean medieval crossbowman, dark green hood over a chainmail coif, padded green and brown gambeson ending at the thighs, leather bracers, belt with a bolt case, brown trousers, high leather boots",
	"gigante": "huge muscular friendly giant man, bald head with a long braided grey beard, bare chest with blue tribal tattoos, thick leather shoulder straps, wide iron belt, short fur kilt, iron bracers, heavy fur boots, massive arms and shoulders",
	"curandera": "young medieval battle healer woman, white linen head scarf, cream white robe split at the front ending above the ankles, green sash belt with small bottles, brown leather gloves, simple boots, kind face",
	"caballero": "heroic noble paladin man, short dark brown hair, trimmed beard, no helmet, slim athletic body, fitted polished golden plate armor with engraved sun on the breastplate, slim golden pauldrons, dark brown cloth between the plates, short white tabard with golden trim ending above the knees, golden greaves and gauntlets, long white cape hanging straight behind the back",
	"lancero2": "medieval spearman soldier, conical steel nasal helmet, short beard, chainmail shirt, dark red and leather surcoat ending at the thighs, leather belt, leather bracers, brown trousers, high boots",
	"arquero2": "young medieval archer, brown leather hood and shoulder mantle, moss green tunic ending at the thighs, leather chest strap with a quiver on the back, leather bracers, dark trousers, high soft boots"}.items():
	LUNA_ACTO["t_" + _k] = (_TROPA.format(x=_x), 1024, 1024)
LUNA_ACTO["nido"] = ("side view seamless game background, inside of a gigantic monster cave, black wet rock columns, giant rib bones forming arches, glowing red veins and pulsing organic membranes on the far walls, hanging cocoons, faint red mist, "
	"empty flat dark ground at the bottom, painterly dark fantasy illustration, deep depth, no characters, no text", 1600, 896)

## v11: capas pintadas para niebla y efectos. Sobre negro puro: la claridad se convierte en transparencia.
_FX = "isolated on a pure flat black background, nothing else in the image, visual effects element for a dark fantasy painterly 2d game, highly detailed soft brushwork, no text, no ground, no horizon, "
LUNA_ACTO.update({
	"fx_niebla1": (_FX + "one very wide low bank of thick rolling white fog seen from the side, dense and billowing at the bottom, breaking into soft curls at the top, fading to black above", 1600, 640),
	"fx_niebla2": (_FX + "long thin horizontal wisps and torn shreds of drifting pale mist, delicate ribbons of vapor, lots of empty black between them", 1600, 640),
	"fx_niebla3": (_FX + "very wide low creeping ghostly mist crawling to the right along the bottom, curling smoky tendrils and claw shaped fingers of white vapor rising from it, black above", 1600, 640),
	"fx_humo1": (_FX + "one single round billowing puff of white smoke, volumetric, lit from above, soft edges, centered", 1024, 1024),
	"fx_humo2": (_FX + "one single ragged cloud of white dust and smoke exploding outwards, volumetric, centered, soft torn edges", 1024, 1024),
	"fx_fuego1": (_FX + "one single violent fireball explosion, white hot core, orange and deep red curling flames, sparks flying outwards, centered", 1024, 1024),
	"fx_fuego2": (_FX + "one single ring shaped burst of fire and embers expanding outwards, curling flame tongues, dark center, centered", 1024, 1024),
	"fx_chispa": (_FX + "one single burst of hot metal sparks from two swords clashing, bright white core, dozens of thin long golden streaks flying in every direction with different lengths, centered", 1024, 1024),
	"fx_tajo": (_FX + "one single crescent shaped sword slash trail of pale silver light, thin sharp tapered tips, painterly motion streaks, centered", 1024, 1024),
	"fx_magia": (_FX + "one single burst of magic light, white core, swirling glowing arcane ribbons and tiny star particles spiralling outwards, white and pale silver only, centered", 1024, 1024),
	"fx_sangre1": ("one single violent splash of dark red blood flying to the right, liquid ribbons and droplets of many sizes, glossy highlights, isolated on a pure flat white background, painterly dark fantasy game effect, nothing else, no text", 1024, 1024),
	"fx_sangre2": ("one single burst of dark crimson blood droplets and torn liquid strands exploding outwards from the center, glossy, isolated on a pure flat white background, painterly dark fantasy game effect, nothing else, no text", 1024, 1024),
	"fx_rayo1": (_FX + "one single tall jagged lightning bolt striking down from the top to the bottom, bright white core with pale blue glow, several thin branches", 768, 1344),
	"fx_rayo2": (_FX + "one single tall crooked forked lightning bolt from the top to the bottom, white core, violet glow, many fine branches", 768, 1344),
	"fx_gota": (_FX + "one small crown shaped water splash from a rain drop hitting the ground, side view, tiny droplets, centered", 768, 768),
	"fx_hojas": ("eight separate small autumn leaves, oak and maple and birch, orange, brown, dark red and olive green, each one in a different angle, arranged in a clean grid of four columns and two rows with wide gaps, isolated on a pure flat white background, painterly game sprites, no shadow, no text", 1280, 640),
	"fx_nieve": ("one long horizontal strip of thick fresh snow covering the ground, side view, soft uneven rounded top edge with small drifts, snow clumps hanging at the lower edge, pale blue shadows, painterly game asset, on a perfectly flat solid pure magenta #ff00ff background, nothing else, no text", 1600, 512),
	"fx_charco": ("one long flat rain puddle on dark earth seen at a very low angle, very wide thin irregular shape, sky reflection, painterly game asset, isolated on a perfectly flat solid pure magenta #ff00ff background, nothing else, no text", 1280, 512),
	"fx_mancha": ("one flat puddle stain of dark red blood seen at a very low angle on the floor, very wide and thin ellipse with irregular splattered edges, isolated on a pure flat white background, painterly, nothing else, no text", 1280, 640),
})

## v11.1: cazadora nueva y una pieza de monumento distinta para cada valle.
LUNA_ACTO["t_cazadora2"] = (_TROPA.format(x="a fearless female ranger archer hero with a deep green hooded cloak falling behind her back, brown fitted leather armor, golden leaf shoulder pads, long brown boots, quiver on her back, determined face, empty hands"), 1024, 1024)

## v12: animales de la ciudad (para el esqueleto 3D), ninos y edificios que evolucionan.
_ANIMAL = ("3D modeling reference sheet of {x}, full body, exact side view facing left, standing still on four straight vertical legs clearly separated from each other, all four feet flat on the same level, "
	"head facing forward, mouth closed, painterly dark fantasy storybook style, even soft lighting, no ground, no shadow, plain light grey background")
LUNA_ACTO["t_oveja"] = (_ANIMAL.format(x="one fluffy cream white medieval sheep with a dark brown face and dark legs, small bronze bell on a collar"), 1024, 1024)
LUNA_ACTO["t_vaca"] = (_ANIMAL.format(x="one brown and white medieval dairy cow with short horns and a leather collar with a bell"), 1024, 1024)
LUNA_ACTO["t_perro"] = (_ANIMAL.format(x="one scruffy grey and tan medieval shepherd dog, alert ears, tail raised, red scarf on the neck"), 1024, 1024)
LUNA_ACTO["t_nino"] = (_TROPA.format(x="a cheerful medieval village child about eight years old, messy brown hair, cream shirt, green vest, short brown trousers, little boots, empty hands"), 1024, 1024)

## v13: un monstruo propio por valle, todos de pie para el esqueleto.
for _k, _x in {
	"chaman": "a gaunt hunched shadow shaman monster wearing a stag skull mask with small broken antlers, dark violet skin, ragged fur and bone necklaces, tattered brown loincloth ending at the knees, long clawed fingers, bare feet",
	"escupidor": "a fat bloated swamp toad man monster, huge wide mouth and swollen glowing green throat sac, warty dark green skin, slimy moss on the shoulders, short thick legs, webbed hands and feet",
	"ascua": "a small stocky living ember monster made of cracked black coal with a big round glowing orange belly about to burst, glowing cracks, tiny horns, short legs, thick arms",
	"yeti": "a huge furious ice yeti monster, thick white and pale blue fur, massive arms and shoulders, blue face with big fangs, curved ice horns, ice crystals on the back",
	"momia": "an ancient desert mummy warrior monster wrapped in torn sand coloured bandages, golden pharaoh collar and bracers, glowing turquoise eyes, broken golden mask covering half of the face, short linen kilt",
	"capitan": "a tall cursed black knight captain, spiked blackened steel full plate armor with violet glowing runes, horned closed helmet with violet eyes, chainmail skirt ending at the thighs, steel boots, no cape"}.items():
	LUNA_ACTO["t_" + _k] = (_TROPA.format(x=_x), 1024, 1024)

## v13: laminas del Acto 3.
for _k, _x in {
	"lam_acto3": "a hooded queen on a white deer on a black hill looks back at five distant valleys whose lights go out one by one under a gigantic open red moon that looks like an eye, her torch-lit army behind her, a gothic castle in front",
	"lam_camara": "a deep round stone chamber lit by candles, an old kneeling king in rusted black armor with long grey beard holds a glowing magenta rift closed with both hands, an empty stone pedestal beside him, a hooded queen with a crown stands at the open door, falling dust",
	"lam_final_corona": "golden sunrise over six valleys seen from a castle tower, a small golden crown rests on an empty stone pedestal covered with white flowers, villagers of all ages light a big bonfire far below, birds in the sky, peaceful and bittersweet",
	"lam_final_noche": "a warm night scene, a young queen without crown sits smiling among villagers, a blacksmith woman, an old healer and soldiers around big bonfires, a white deer resting beside her, a small distant red moon in a starry sky, broken stone tablet on the ground"}.items():
	LUNA_ACTO[_k] = ("wide cinematic dark fantasy painting, " + _x + ", painterly, dramatic light, no text", 1600, 896)

## v14: recuerdos en el agua y tercer final.
_REC = "wide cinematic dark fantasy painting seen as if through still dark water, cold blue and silver tones with one warm light, soft ripples at the edges, "
for _k, _x in {
	"lam_rec1": "a young medieval queen with long white hair and a kind face sings next to a wooden cradle by a tall castle window, six small moons in the night sky, one of them slightly red",
	"lam_rec2": "a barefoot white haired queen in a white nightgown walks alone into a misty swamp at night towards the reflection of a red moon, on the far bank a white stag made of light rises from the water",
	"lam_rec3": "an old king with a crown kneels in a volcanic cave holding a sleeping little girl with black hair in a white dress, right behind him stands a second identical pale barefoot little girl looking at them, unnoticed",
	"lam_rec4": "three medieval royal guards with lanterns kneel in the snow in front of a small pale barefoot girl with black hair in a white dress, one of them puts a big cloak of black feathers on her shoulders, frozen forest at night",
	"lam_rec5": "a teenage girl with long black hair in a black feathered cloak seen from behind sits alone among seven colossal golden stone kings, she holds a smooth white porcelain mask in her hands and looks at it",
	"lam_rec6": "a tall woman in a black feathered robe takes off her white porcelain mask in front of a broken castle mirror, in the mirror the face of a young pale queen with black hair, candle light, melancholic"}.items():
	LUNA_ACTO[_k] = (_REC + _x + ", painterly, emotional, no text", 1600, 896)
LUNA_ACTO["ret_hermana"] = (LUNA_RET + "very pale young woman without any crown, long loose black hair, big sad dark eyes, a single tear, heavy cloak of black raven feathers, she lowers a smooth white porcelain mask from her face with one hand, cold blue moonlight, vulnerable look", 768, 768)
LUNA_ACTO["lam_rec3"] = (_REC + "an old king with a crown walks away through a black volcanic cave with rivers of lava carrying a sleeping little girl with long black hair and a white dress in his arms, behind him, left alone and barefoot on the ash, an identical little girl with the same long black hair and the same white dress watches them leave, painterly, emotional, no text", 1600, 896)
LUNA_ACTO["lam_final_dos"] = ("wide cinematic fantasy painting, two identical young women with long black hair walk hand in hand out of a ruined gothic castle gate at dawn, one wears a golden crown and a dark cape, the other a black feathered cloak, a broken white mask lies on the steps, a white stag bows in front of them, warm sunrise and a pale moon fading, painterly, hopeful, no text", 1600, 896)

LUNA_ACTO_ED = {
	"botica": (_BASE + "one small medieval herbalist apothecary house with a mossy roof, hanging dried herbs, colorful bottles in the lit window, wooden sign with a green leaf", 1024, 960, "M"),
	"forja_ruina": (_BASE + "one abandoned ruined blacksmith forge with a broken stone chimney, collapsed wooden roof, cold rusty anvil, cobwebs", 1024, 832, "M"),
	"faro": (_BASE + "one old tall stone lantern tower with an iron lamp cage on top, unlit, moss and chains", 768, 1216, "M"),
	"herreria": (_BASE + "one medieval blacksmith forge workshop, open front with a glowing orange furnace fire and anvil inside, stone chimney, thick wooden beams, hammers and swords hanging on the wall", 1024, 960, "M"),
	"ag_cienaga": ("one huge ancient swamp crocodile monster swimming, strict side view facing right, long armored back covered in moss and small mushrooms, glowing yellow eyes, jaws slightly open, tail behind, whole body horizontal", 1408, 640, "M"),
	"ag_ceniza": ("one long black obsidian lava serpent dragon arching out of the lava, strict side view facing right, body in one big arch, cracked black scales with glowing orange magma between them, horned head, open mouth with fire", 1408, 896, "V"),
	"ag_ceniza2": ("one fire salamander monster swimming, strict side view facing right, black rocky skin with glowing orange spots, small flames along its back, long tail, whole body horizontal", 1280, 576, "V"),
	"ag_nieve": ("one majestic white narwhal with a long spiral ice horn leaping, strict side view facing right, pale blue skin with frost patterns, whole body curved in a jump", 1280, 768, "M"),
	"ag_desierto": ("one sacred golden crocodile with a jeweled egyptian style collar and turquoise scales swimming, strict side view facing right, whole body horizontal", 1408, 576, "M"),
	"ag_ruinas": ("one ghostly spectral leviathan eel monster rising, strict side view facing right, translucent violet and pale blue glowing body in one big arch, skull like head, long torn fins", 1408, 896, "V"),
	"muelle1": ("one small simple old wooden fishing pier, exact side elevation, perfectly horizontal flat walkway of planks on top, four vertical wooden posts going straight down, one coil of rope and one bucket on top, long and low", 1408, 512, "M"),
	"muelle2": ("one sturdy medieval wooden dock, exact side elevation, perfectly horizontal flat walkway on top, six thick vertical posts going straight down with cross beams, small wooden crane with rope, barrels, crates, two hanging lanterns on poles, fishing nets", 1600, 704, "M"),
	"muelle3": ("one grand medieval stone harbor quay, exact side elevation, perfectly horizontal flat stone walkway on top, three stone arches below, big wooden treadwheel crane, stacked crates and barrels, iron lanterns lit, blue banners, mooring posts", 1600, 768, "M"),
	"barco_ciervo": ("one medieval merchant cog ship, exact side view facing right, one mast with a big cream square sail with a green stag emblem, wooden hull with crates and barrels on deck, two small lanterns", 1280, 1152, "M"),
	"barco_cienaga": ("one long flat swamp trading barge with a small thatched cabin, exact side view facing right, hanging green lanterns, baskets of herbs and jars, long pole", 1408, 768, "M"),
	"barco_ceniza": ("one heavy black iron armored barge with a stone hull, exact side view facing right, glowing furnace chimney with embers, cargo of ore and obsidian, chains", 1408, 896, "V"),
	"barco_nieve": ("one viking longship with a carved wolf head prow, exact side view facing right, one mast with a big white and blue striped sail, round shields along the hull, furs and crates, frost on the wood", 1408, 1152, "M"),
	"barco_desierto": ("one elegant desert dhow sailing boat, exact side view facing right, big triangular orange and gold lateen sail, carved golden hull, cargo of amphoras, carpets and spices", 1280, 1152, "V"),
	"barco_ruinas": ("one old royal galleon with torn violet sails and glowing pale lanterns, exact side view facing right, dark wood, silver ornaments, cargo of books and relics", 1408, 1152, "V"),
	"ed_molino2": (_BASE + "one grand medieval stone windmill with four big cloth sails, attached wooden granary barn with sacks of flour and carts, warm lit windows", 1024, 1280, "M"),
	"ed_establo3": (_BASE + "one big medieval farmstead, large timber framed barn with open doors full of hay, animal pen, hay bales, water trough, chicken coop, warm lanterns", 1408, 960, "M"),
	"ed_taberna": (_BASE + "one cozy medieval tavern inn with two floors, crooked tiled roof, smoking chimney, hanging wooden sign with a mug, barrels and outdoor tables, very warm lit windows", 1152, 1152, "M"),
	"ed_iglesia": (_BASE + "one medieval stone chapel with a tall bell tower with a visible bronze bell, stained glass window glowing, small garden", 896, 1408, "M"),
	"ed_torre3": ("one tall round medieval stone archer bastion tower with crenellated battlements on top, wooden hoardings, arrow slits, crimson banners, two iron braziers lit, exact side elevation", 832, 1536, "M"),
	"portal_ciervo": (_BASE + "one evil portal grown inside the split hollow trunk of a gigantic ancient twisted oak tree, roots like claws, the big empty oval opening in the trunk filled with flat pure black, red glowing runes carved in the bark, bone charms hanging", 1152, 1152, "M"),
	"portal_cienaga": (_BASE + "one evil portal made of a sunken rotten willow and drowned stone arch covered in green slime, skulls and glowing green mushrooms, hanging moss, the big empty oval opening filled with flat pure black", 1152, 1152, "M"),
	"portal_ceniza": (_BASE + "one evil portal torn open in a jagged black obsidian volcanic crag with rivers of glowing orange lava running down, iron chains and spikes, the big empty oval opening filled with flat pure black", 1152, 1152, "V"),
	"portal_nieve": (_BASE + "one evil portal in a giant frozen glacier claw of blue ice spikes and the ribcage of a frozen beast, icicles, the big empty oval opening filled with flat pure black", 1152, 1152, "M"),
	"portal_desierto": (_BASE + "one evil portal in a half buried golden desert temple gate shaped like a giant cobra head with open mouth, turquoise inlays, sand dunes at the feet, the big empty oval opening filled with flat pure black", 1152, 1152, "M"),
	"portal_ruinas": (_BASE + "one evil portal made of a broken gothic cathedral rose window arch with floating cracked stones, violet crystals and a giant skeletal hand holding it, the big empty oval opening filled with flat pure black", 1152, 1152, "V"),
	"fin_ciervo": (_BASE + "one colossal wall of dead giant thorny trees and black roots forming a monstrous mouth with a dark cavern entrance in the middle, bones on the ground", 1536, 1024, "M"),
	"fin_cienaga": (_BASE + "one colossal sunken shipwreck graveyard and rotten mangrove hill with a dark flooded cavern entrance like a monster mouth, green lanterns, slime", 1536, 1024, "M"),
	"fin_ceniza": (_BASE + "one colossal volcanic black rock fortress gate shaped like a dragon skull with lava pouring from the eyes and a dark cavern entrance in the mouth", 1536, 1024, "V"),
	"fin_nieve": (_BASE + "one colossal blue glacier cliff with a dark ice cavern entrance in the middle like a wolf mouth with icicle fangs, frozen warriors trapped in the ice", 1536, 1024, "M"),
	"fin_desierto": (_BASE + "one colossal golden sandstone canyon cliff temple with two giant broken pharaoh statues and a dark tomb entrance in the middle, scarab carvings", 1536, 1024, "M"),
	"fin_ruinas": (_BASE + "one colossal ruined black gothic castle gate with a giant skull keep, violet fire braziers, broken towers and a dark gate entrance in the middle", 1536, 1024, "V"),
	"v_guarida": (_BASE + "one monster den made of giant bones and torn tree trunks with a dark entrance, claw marks, skulls on stakes, red moon runes", 1280, 896, "M"),
	"v_campana": (_BASE + "one huge ancient cracked bronze bell hanging from a leaning wooden frame half sunk in mud, chains, moss, barnacles", 960, 1152, "M"),
	"v_fumarola": (_BASE + "one tall broken obelisk seal stone wrapped in iron chains standing on a cracked round stone base, glowing violet runes, cracks with light inside", 896, 1216, "M"),
	"v_jaula": (_BASE + "one big empty rusty iron prison cage on a wooden platform with spikes and hanging chains, door closed, old lantern", 1280, 960, "M"),
	"v_estatua": (_BASE + "one ancient colossal stone king statue rising from the ground from the waist up, broken crown, sword held in front, gold inlays, cracked", 896, 1216, "M"),
	"gallinas": ("three medieval farm hens pecking, one white, one brown and one black, side view, separated from each other", 1152, 640, "M"),
	"fila1": (_BASE + "a long wide row of small humble medieval wooden village houses with thatched roofs standing side by side, chimneys, small fences, clotheslines, warm lit windows", 1600, 640, "M"),
	"fila2": (_BASE + "a long wide row of tall medieval timber framed and stone town houses standing side by side, steep tiled roofs, balconies with flowers, chimneys, a small stone church tower in the middle, many warm lit windows", 1600, 832, "M"),
	"fila3": (_BASE + "a long wide skyline row of a grand medieval capital city, tall stone houses, a huge gothic cathedral with two towers and a glowing rose window in the middle, domes, bridges between towers, blue banners, hundreds of warm lit windows", 1600, 1024, "M"),
	"pieza_cienaga": (_BASE + "one huge broken carved stone hand of an ancient statue holding a big stone lantern with a glowing golden flame, lying on the ground, moss, glowing golden runes", 960, 704, "M"),
	"pieza_ceniza": (_BASE + "one huge broken piece of a giant ancient black iron anvil with glowing orange cracks and golden runes, half buried on the ground", 960, 704, "M"),
	"pieza_nieve": (_BASE + "one huge broken carved white stone wolf head of an ancient statue lying on the ground with glowing pale blue runes, patches of snow", 960, 704, "M"),
	"pieza_desierto": (_BASE + "one huge broken piece of an ancient golden stone sundial disc with carved sun rays and glowing golden runes, half buried in the sand", 960, 704, "M"),
	"pieza": (_BASE + "one huge broken carved stone deer head of an ancient statue lying on the ground with glowing golden runes, very little grass", 960, 704, "M"),
	"monumento_ciervo": (_BASE + "one majestic ancient stone monument, statue of a rearing stag with golden antlers on a carved pedestal with golden runes", 1024, 1216, "M"),
	"monumento_faro": (_BASE + "one majestic ancient stone monument, statue of a hooded woman lifting a golden lantern on a carved pedestal with golden runes", 896, 1216, "M"),
	"barca": (_BASE + "one broken wooden river boat stranded on the shore with torn sails, blankets, baskets and barrels of refugees", 1280, 896, "M"),
}
## Acto 2: Ceniza, Helado y Dorado (27 dic).
LUNA_ACTO.update({
	"ret_yrsa": (LUNA_RET + "tough northern horse breeder woman of forty, weathered fair skin, thick blonde braid with small bone beads, brown fur collar, snowflakes, proud grin", 768, 768),
	"pj_yrsa": ("tough northern horse breeder woman, thick blonde braid, brown fur coat to the knees, leather trousers, high boots, coiled rope on the belt, full body, standing, strict side view facing left, painterly fantasy illustration of a 2D game character, detailed oil painting rendering, bright even daylight, no ground, no shadow, on a perfectly flat solid pure bright green (#00ff00) background", 1024, 1024),
	"lam_acto2": ("wide cinematic dark fantasy painting, a hooded queen on a white deer stops at a crossroads with an old stone signpost, three distant lands open in front of her: burning black volcanoes on the left, a frozen snowy forest in the middle, golden desert canyons on the right, giant blood red moon above, painterly, no text, no letters", 1600, 896),
	"lam_contrato": ("wide cinematic dark fantasy painting, inside a volcanic cave a huge stone tablet with a glowing red handprint and burning runes, a tall figure in a black feathered robe with a smooth white porcelain mask points at it, a small hooded queen with a lantern looks up at it, rivers of lava, painterly, no readable text", 1600, 896),
	"lam_nieve": ("wide cinematic dark fantasy painting, a frozen lake at night under a red moon, below the transparent ice a sleeping army of medieval soldiers with banners and shields, a hooded queen kneels on the ice with a lantern, three big bonfires burn on the shore, snow falling, painterly, no text", 1600, 896),
	"lam_desierto": ("wide cinematic dark fantasy painting, a huge buried golden underground chamber in the desert, seven colossal stone statues of kings and queens in a circle, one empty pedestal, a beam of red moonlight falls on it, a small hooded queen with a lantern stands in front of the empty pedestal, painterly, no text", 1600, 896),
	"lam_fin2": ("wide cinematic dark fantasy painting, a hooded queen on a white deer leads an army with torches, cavalry and banners towards a gigantic ruined gothic castle on a black hill, a giant blood red moon cracked in the sky right behind the towers, painterly, dramatic light, no text", 1600, 896),
})
LUNA_ACTO_ED.update({
	"cisne": ("one elegant white swan floating, seen exactly from the side facing left, full body, wings folded, no water, no plants, no ground", 832, 704, "V"),
	"nenufar": ("one group of water lily pads with two pale pink glowing lotus flowers, seen from a low side angle, no water, no ground, no bushes", 1024, 576, "M"),
	"farolillo": ("one small floating paper lantern on a wooden raft with a warm candle light inside, side view, no water, no ground, no plants", 640, 704, "V"),
	"rey": ("one noble medieval king with a grey beard, long red cape and golden crown, walking holding the hand of a little girl with long black hair and a white dress, strict side view facing left, full body, no ground, no plants", 896, 1024, "V"),
	"horno": (_BASE + "one huge ancient volcanic stone furnace tower with a big dark empty round mouth in the middle, chains and iron plates, carved demonic face around the mouth, cold and unlit", 960, 1152, "M"),
	"brasero": (_BASE + "one tall northern stone cairn tower with a huge empty black iron fire basket on top, wooden ladder, carved wolf heads, ropes, snow on the stones, no fire", 768, 1152, "M"),
	"excavacion": (_BASE + "one archaeological dig in the sand, wooden crane with ropes lifting a carved golden stone tablet, shovels, baskets, half buried columns", 1152, 896, "M"),
	"corazon": ("one gigantic monstrous beating heart cocoon, dark flesh and black rock shell cracked open, glowing crimson red inside, thick roots and veins spreading on the ground around the base, bone spikes", 1024, 1024, "V"),
	"ballesta": ("one big medieval wall ballista siege crossbow on a rotating wooden stand with iron plates, strict side view facing left, loaded with one huge bolt", 960, 768, "M"),
	"cueva": (_BASE + "one gigantic black rocky mountain cliff with a huge monster cave mouth at the bottom, the cave entrance is framed by giant fangs and curved bones, deep pure black inside, claw marks on the rock, skulls and broken weapons in front, jagged peak on top, wide solid rock mass", 1408, 1408, "M"),
	"camara": (_BASE + "one ancient golden desert temple gate half buried in the sand, huge closed round stone door with sun and moon carvings, two broken statues", 1216, 1024, "M"),
	"cantera": (_BASE + "one medieval stone quarry workshop, big wooden treadwheel crane lifting a black stone block, stacks of cut black volcanic stones, small shed, tools", 1088, 960, "M"),
	"establo_real": (_BASE + "one medieval royal horse stable building with a thatched roof, open front with two empty wooden stalls, hay, saddles, a horse head sign, blue banners", 1152, 960, "M"),
	"caravasar": (_BASE + "one desert caravanserai trading house, sandstone walls, colorful striped awnings, carpets, spices, amphoras, brass lanterns, small golden dome", 1152, 960, "M"),
	"monumento_yunque": (_BASE + "one majestic ancient stone monument, a giant black iron anvil with glowing orange runes on a carved pedestal, a huge hammer standing on it", 960, 1216, "M"),
	"monumento_loba": (_BASE + "one majestic ancient white stone monument, statue of a howling she-wolf with two cubs on a carved pedestal with blue glowing runes, snow", 960, 1216, "M"),
	"monumento_sol": (_BASE + "one majestic ancient sandstone monument, giant golden sun dial disc held by two carved lions on a pedestal with golden runes", 960, 1216, "M"),
	"campo_hielo": (_BASE + "one frozen abandoned northern soldier camp, torn tent covered with ice, frozen spears and shields, icicles", 1152, 768, "M"),
})

## v15: Acto 4, Costa de los Naufragios. Capas: lo de encima del paisaje va en color plano para recortarlo.
_CAPA = ("very wide seamless parallax background layer for a side scrolling dark fantasy game, strict side view, {x}, spans the full width from the left edge to the right edge, "
	"painterly storybook illustration with clean shapes, muted storm colors, everything above the landscape is one perfectly flat solid pure magenta #ff00ff color, no sky, no clouds, no text")
_CIELO = "very wide painterly dark fantasy sky background for a side scrolling game, {x}, only sky, horizon line at the very bottom, no land, no birds, no text"
LUNA_ACTO.update({
	"cielo_dia_costa": (_CIELO.format(x="stormy sea morning, dramatic layered teal and slate grey clouds with golden sunbeams breaking through, distant rain curtains"), 1600, 912),
	"cielo_noche_costa": (_CIELO.format(x="deep blue night over the ocean, bright stars and milky way, thin silver clouds, faint turquoise glow near the horizon"), 1600, 912),
	"lejos_costa": (_CAPA.format(x="distant misty sea horizon with tall blue grey rocky islands, sea stacks and one tiny lighthouse"), 1600, 512),
	"medio_costa": (_CAPA.format(x="row of dark windswept rocks, tall dune grass, broken wooden piers and leaning old ship masts with torn sails"), 1600, 576),
	"bio_acantilado": (_CAPA.format(x="towering chalk and dark slate sea cliffs with waterfalls, seabird nests, sea caves and small wooden stairs and houses hanging on the rock"), 1600, 704),
	"bio_naufragio": (_CAPA.format(x="graveyard of huge broken wooden galleons stranded on dark sand, giant ribs of hulls, torn sails, anchors, green ghostly lanterns"), 1600, 704),
	"t_arponero": (_TROPA.format(x="a rugged medieval whaler harpooner man, short dark beard, dark blue knitted cap, oiled brown leather coat ending at the thighs over a cream wool sweater, thick rope across the chest, leather gloves, high sea boots"), 1024, 1024),
	"t_capitana": (_TROPA.format(x="a charismatic pirate captain woman hero, long wavy copper red hair, black tricorn hat with a white feather, fitted dark teal long coat with golden buttons open at the front and ending at the knees, white shirt, wide leather belt, dark trousers, high boots, confident smile"), 1024, 1024),
	"t_pirata": (_TROPA.format(x="a cursed drowned skeleton pirate monster, bare skull with glowing green eyes, torn red bandana, ragged dark blue sailor coat with barnacles and seaweed, broken ribs visible, torn trousers ending at the knees, bony feet"), 1024, 1024),
	"t_cangrejo": (_TROPA.format(x="a hulking armored crab man monster, thick orange and dark teal shell covering back and shoulders with barnacles, two huge heavy pincer claws instead of hands, small eye stalks, stout legs"), 1024, 1024),
	"t_sirena": (_TROPA.format(x="an eerie deep sea siren monster woman standing on two legs, pale turquoise skin with scales, long dark green hair, sharp fins on the arms and head, glowing white eyes, ragged seaweed dress ending above the ankles, webbed feet"), 1024, 1024),
	"t_almirante": (_TROPA.format(x="a colossal drowned ghost admiral boss, swollen pale green skin, long beard of octopus tentacles, rusted ornate navy admiral coat with golden epaulettes covered in coral, big bicorne hat with barnacles, heavy sea boots, massive arms"), 1024, 1024),
	"t_hipocampo": (_ANIMAL.format(x="one majestic sea horse steed with a normal horse body and four strong horse legs with small fins on the hooves, deep teal and pearl white scales, a flowing mane like sea foam, small coral crest, leather and gold saddle"), 1024, 1024),
	"ret_capitana": (LUNA_RET + "charismatic pirate captain woman, long wavy copper red hair, black tricorn hat with a white feather, dark teal coat with golden buttons, scar on the cheek, confident half smile, sea light", 768, 768),
	"lam_acto4": ("wide cinematic dark fantasy painting, a huge ancient castle door stands open and instead of a room there is a stormy moonlit sea inside, a hooded queen with a crown and a white stag stand on the threshold looking at a distant chain of islands that climbs towards a giant red moon, painterly, epic, no text", 1600, 896),
	"lam_creciente": ("wide cinematic dark fantasy painting, a gentle giant woman made of silver moonlight with a thin crescent moon on her forehead sleeps curled up inside a shipwreck at the bottom of a sea cave, tiny boats float around her like toys, turquoise water light, painterly, tender and mysterious, no text", 1600, 896),
})
LUNA_ACTO_ED.update({
	"arbol_costa": ("one tall windswept maritime pine tree bent by the wind with a dark twisted trunk and flat blue green crown", 896, 1280, "M"),
	"portal_costa": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "wet rocks, barnacles and seaweed") + "one evil portal made of the broken bow of a giant black galleon standing upright with a monstrous carved figurehead, coral, chains and anchors, green ghost fire, the big empty oval opening in the hull filled with flat pure black", 1152, 1152, "M"),
	"fin_costa": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "wet rocks and seaweed") + "one colossal black sea cliff shaped like a skull with a dark sea cave entrance in the mouth, crashed pirate ships hanging on its teeth, green lanterns", 1536, 1024, "M"),
	"v_pecio": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "dark sand, rocks and seaweed") + "one big wrecked wooden galleon lying on its side with a large dark hole in the hull as an entrance, a hanging lit lantern and a rope ladder next to the hole", 1408, 1024, "M"),
	"v_bolardo": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "wet rocks and seaweed") + "one ancient carved stone tide pillar with a big bronze wheel and a crescent moon symbol glowing pale turquoise, chains going down", 768, 1216, "M"),
	"faro_costa": (_BASE + "one tall white and grey medieval stone lighthouse with a big warm glowing lamp on top, spiral stairs outside, small keeper house at the foot", 896, 1536, "M"),
	"astillero": (_BASE + "one medieval shipyard workshop with a half built wooden ship on a slipway, crane with ropes, planks and barrels, lanterns", 1408, 1024, "M"),
	"hito_ballena": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "dark sand and dune grass") + "one gigantic ancient whale skeleton with huge white ribs forming an arch, moss and hanging lanterns", 1536, 832, "M"),
	"monumento_costa": (_BASE + "one majestic ancient stone monument, statue of a woman holding a golden crescent moon above big stone waves, on a carved pedestal with golden runes", 896, 1216, "M"),
	"pieza_costa": (_BASE + "one huge broken golden crescent moon of an ancient statue lying on the ground with glowing pale turquoise runes, shells", 960, 704, "M"),
	"barco_costa": ("one medieval pirate brig ship, exact side view facing right, two masts with dark red patched sails, lanterns, wooden hull with golden ornaments", 1408, 1152, "M"),
	"barco_pirata": ("one cursed ghost pirate galleon, exact side view facing left, black rotten hull with green glowing windows, torn black sails, skull figurehead, seaweed hanging", 1536, 1216, "M"),
	"ag_costa": ("one giant sea turtle monster swimming, strict side view facing right, ancient shell covered with coral and a tiny ruined tower on top, wise face, big flippers, whole body horizontal", 1408, 832, "M"),
})

## v16: poderes de jefes y monstruos, y taller con catapulta de campana.
LUNA_ACTO.update({
	"py_fuego": (_FX + "one single flying fireball projectile moving to the right, white hot core, long orange and crimson flame tail trailing to the left, sparks, exact side view, centered", 1024, 640),
	"py_hielo": (_FX + "one single flying shard spear of glowing blue ice moving to the right, sharp crystal tip on the right, frosty mist tail trailing to the left, exact side view, centered", 1024, 640),
	"py_acido": (_FX + "one single flying blob of glowing green acid slime moving to the right, bubbles, dripping tail trailing to the left, exact side view, centered", 1024, 640),
	"py_alma": (_FX + "one single flying ghostly violet screaming skull spirit projectile moving to the right, long wispy purple and pale blue smoke tail trailing to the left, exact side view, centered", 1024, 640),
	"py_luna": (_FX + "one single crescent shaped blade of crimson moonlight energy flying to the right, thin bright white edge on the right, dark red trailing energy to the left, exact side view, centered", 1024, 640),
	"fx_aviso": (_FX + "one single flat magic warning circle on the ground seen from directly above, thin glowing crimson ring with moon phase runes and cracks of light, dark empty center, perfectly centered", 1024, 1024),
	"fx_escudo": (_FX + "one single round translucent magic shield bubble, thin glowing violet rim, faint hexagonal rune pattern, dark empty center, centered", 1024, 1024),
	"fx_onda": (_FX + "one single circular shockwave ring of dust and crimson light expanding on the ground, seen from a low side angle as a wide flat ellipse, centered", 1280, 640),
})
_SUELO = "one single cluster of {x} bursting violently out of the ground, exact side view, flat horizontal bottom, taller in the middle, nothing else"
LUNA_ACTO_ED.update({
	"ola_hielo": (_SUELO.format(x="huge sharp pale blue ice spikes with frost and snow at the base"), 1024, 1024, "M"),
	"ola_raices": (_SUELO.format(x="thick black thorny roots with glowing red veins, leaning forward to the right like claws"), 1024, 1024, "M"),
	"ola_lava": (_SUELO.format(x="jagged black volcanic rock spikes with bright orange lava between them and flames"), 1024, 1024, "V"),
	"ola_arena": (_SUELO.format(x="golden sandstone spikes and swirling sand with small scarabs"), 1024, 1024, "M"),
	"ola_hueso": (_SUELO.format(x="giant pale bones, ribs and rusted swords with violet ghost fire at the base"), 1024, 1024, "V"),
	"ola_limo": (_SUELO.format(x="twisted mossy tentacles and slimy green swamp vines with small mushrooms"), 1024, 1024, "M"),
	"py_roca": ("one single flying round boulder of dark cracked rock with glowing orange cracks, centered, nothing else", 1024, 1024, "V"),
	"py_pua": ("one single long curved venomous black scorpion stinger spike pointing exactly to the right, dripping violet venom, horizontal, centered, nothing else", 1280, 640, "V"),
	"py_espada": ("one single huge ancient cursed greatsword pointing exactly straight down, black and gold blade with violet runes, vertical, centered, nothing else", 640, 1408, "V"),
	"taller": (_BASE + "one medieval siege engineer workshop, open wooden hall with a big crane, giant cogwheels, a half built catapult inside, piles of round stones, blueprints on a board, warm lanterns", 1408, 1024, "M"),
	"cata1": ("one small simple wooden field catapult on four wooden wheels, exact side view facing right, throwing arm lowered to the left with a stone in the bucket, ropes, no people", 1280, 1024, "M"),
	"cata2": ("one sturdy medieval mangonel siege catapult reinforced with iron plates on four big iron rimmed wheels, exact side view facing right, wooden shield in front with a stag emblem, throwing arm lowered to the left with a big stone in the bucket, no people", 1280, 1024, "M"),
	"cata3": ("one majestic royal siege catapult of dark wood and gold with four big golden wheels, exact side view facing right, stag head ornament in front, throwing arm lowered to the left holding a glowing pale blue moon stone, blue banner, no people", 1280, 1024, "M"),
})
## v17: pueblo mas ancho, madera, comida, consejo y baul.
_OBJ = "one single game inventory icon, {x}, painted fantasy game art, thick readable silhouette, soft rim light, centered, nothing else"
LUNA_ACTO_ED.update({
"aserradero": (_BASE + "one medieval sawmill, open wooden shed with a big water wheel saw blade, stacked logs and planks in front, axe in a stump, warm lantern", 1408, 1024, "M"),
"consejo": (_BASE + "one medieval town hall of a small kingdom, stone ground floor and timber upper floor, blue banner with a white stag, bell tower, notice board, warm lit windows", 1152, 1280, "M"),
"baul": ("isolated object, no plants, no bushes, no trees, no ground, flat horizontal bottom, exact side view, one big royal treasure chest of dark wood and gold on a small stone pedestal under a little wooden roof, lid ajar, gold coins glowing inside", 1024, 1024, "M"),
"casa_a": (_BASE + "one small cozy medieval timber framed house with thatched roof, flower boxes, smoking chimney, warm lit window", 1024, 1024, "M"),
"casa_b": (_BASE + "one tall narrow medieval stone and timber house with blue slate roof, laundry line, warm lit windows", 896, 1152, "M"),
"puesto": ("isolated object, no plants, no bushes, no trees, no ground, flat horizontal bottom, exact side view, one small medieval market stall with striped red awning, crates of apples, bread, pumpkins and cheese", 1024, 1024, "M"),
"pozo": ("isolated object, no plants, no bushes, no trees, no ground, flat horizontal bottom, exact side view, one medieval stone water well with small wooden roof, bucket and rope, flowers", 1024, 1024, "M"),
"carreta": ("isolated object, no plants, no bushes, no trees, no ground, flat horizontal bottom, exact side view, one wooden hay cart with two big wheels full of hay sacks and barrels, exact side view", 1280, 896, "M"),
"farola": ("isolated object, no plants, no bushes, no trees, no ground, flat horizontal bottom, exact side view, one medieval iron street lantern on a carved wooden post with hanging flowers and a small blue pennant", 640, 1408, "M"),
"ic_madera": (_OBJ.format(x="a neat bundle of three cut wooden logs tied with rope"), 1024, 1024, "M"),
"ic_comida": (_OBJ.format(x="a round loaf of bread with a red apple and a wheat ear"), 1024, 1024, "M"),
"ic_campo": (_OBJ.format(x="a golden wheat sheaf with a sickle"), 1024, 1024, "M"),
"ic_bosque": (_OBJ.format(x="a woodcutter axe stuck in a tree stump"), 1024, 1024, "M"),
"ic_puerto": (_OBJ.format(x="an iron anchor with rope and a small fish"), 1024, 1024, "M"),
"ic_obras": (_OBJ.format(x="a mason hammer crossed with a chisel over a stone block"), 1024, 1024, "M"),
"ic_baul": (_OBJ.format(x="a closed royal treasure chest of dark wood and gold"), 1024, 1024, "M"),
"ic_vecino": (_OBJ.format(x="a smiling medieval villager bust with straw hat"), 1024, 1024, "M"),
"barca_a": ("one small medieval fishing boat with a single patched cream sail, nets and barrels, exact side view facing right, no people, no water", 1280, 1024, "M"),
"barca_b": ("one medium medieval trading cog ship with blue and white striped sail and a stag emblem, crates on deck, exact side view facing right, no people, no water", 1280, 1152, "M"),
})
## v18: menu principal vivo e interfaz pintada.
_UI = "isolated on a pure flat chroma green background, game user interface element, dark fantasy, hand painted, crisp clean edges, front view, perfectly symmetrical, no text, no letters, "
_MES = "isolated object, no plants, no trees, no ground, exact front view, warm firelight from the left, "
LUNA_ACTO.update({
"menu_fondo": ("wide moonlit valley camp clearing at night seen from the edge of a forest, dark flat grassy ground across the whole lower third completely empty, calm lake in the middle distance reflecting red light, ruined royal castle silhouette on a far hill, dark misty mountains, big empty dark red cloudy sky, tall black pine trees framing the left and right edges, painterly dark fantasy game background, no moon, no people, no animals, no text", 1664, 928),
"menu_luna": (_FX + "one single gigantic full blood red moon with detailed craters, soft crimson glow around it, centered", 1024, 1024),
})
LUNA_ACTO_ED.update({
"ui_marco": (_UI + "one single large rectangular window panel, dark navy leather flat empty center, thin elegant border of dark iron and antique gold with small simple corner ornaments, the border is thin and even on all four sides, nothing inside", 1408, 1024, "V"),
"ui_rotulo": (_UI + "one single horizontal hanging title plaque, dark crimson velvet flat empty center, antique gold ornate border with a small moon phase ornament on top and pointed ends, wide", 1536, 512, "V"),
"ui_btn": (_UI + "one single long horizontal button, dark navy stone flat empty center, thin antique gold border, small ruby at each end", 1536, 448, "V"),
"ui_btn_oro": (_UI + "one single long horizontal button, bright polished gold flat empty center, embossed darker gold border, small ruby at each end", 1536, 448, "V"),
"ui_cierra": (_UI + "one single round close button, dark crimson enamel disc with a thin antique gold ring and a bold gold X cross in the center", 1024, 1024, "V"),
"ui_riel": (_UI + "one single long thin horizontal slider track, dark iron groove with antique gold rounded end caps, empty", 1536, 384, "V"),
"ui_relleno": (_UI + "one single long thin horizontal glowing bar of crimson liquid energy with bright highlight, rounded ends", 1536, 384, "V"),
"ui_pomo": (_UI + "one single round slider knob, polished ruby gem set in a thick antique gold ring", 1024, 1024, "V"),
"ui_si": (_UI + "one single round red wax seal with a bold golden check mark embossed", 1024, 1024, "V"),
"ui_no": (_UI + "one single round empty iron socket, dark hollow with a thin worn gray iron ring", 1024, 1024, "V"),
"ui_lleno": (_UI + "one single small round glowing full moon gem, bright ivory and gold, thin gold ring", 1024, 1024, "V"),
"ui_vacio": (_UI + "one single small round dark empty moon socket, almost black new moon, thin tarnished gold ring", 1024, 1024, "V"),
"ic_fragmento": (_OBJ.format(x="one glowing crimson moon crystal shard, broken piece of the moon with craters, sharp"), 1024, 1024, "V"),
"menu_altar": (_MES + "one ancient stone moon altar with carved moon phases, a big glowing crimson crystal shard floating above it, candles", 1024, 1152, "V"),
"menu_mapa": (_MES + "one wooden campaign table with a big unrolled parchment map hanging over the front, compass, small flags and a lantern", 1152, 1024, "V"),
"menu_libro": (_MES + "one carved wooden lectern with a huge open old monster bestiary book, claw marks, a candle and a small horned skull on top", 1024, 1152, "V"),
"menu_trofeos": (_MES + "one tall wooden trophy stand with golden medals, a crown, a crossed pair of swords and a red banner with a white stag", 1024, 1280, "V"),
"menu_puerta": (_MES + "one ancient standing stone arch portal with swirling crimson energy inside, chains and skulls", 1024, 1280, "V"),
"menu_reto": (_MES + "one wooden notice post with a single wanted parchment nailed with a dagger, a red wax seal with a moon and a small hanging lantern", 896, 1280, "V"),
"menu_carro": (_MES + "one small covered merchant wagon with a red cloth roof, open chests of gems and golden goods, hanging lanterns", 1152, 1024, "V"),
"me_bolsa": (_OBJ.format(x="a fat leather coin purse full of gold coins"), 1024, 1024, "V"),
"me_inicio": (_OBJ.format(x="a burning ember in two cupped stone hands bowl"), 1024, 1024, "V"),
"me_farol": (_OBJ.format(x="a blessed golden lantern with bright white light"), 1024, 1024, "V"),
"me_muros": (_OBJ.format(x="a small stone castle wall tower with iron plates"), 1024, 1024, "V"),
"me_heroes": (_OBJ.format(x="a knight gauntlet shaking a hand, golden light"), 1024, 1024, "V"),
"me_fuerza_heroes": (_OBJ.format(x="a legendary flaming golden sword"), 1024, 1024, "V"),
"me_catapultas": (_OBJ.format(x="a big round glowing pale blue moon stone projectile"), 1024, 1024, "V"),
"me_granjas": (_OBJ.format(x="a golden pumpkin with wheat and fertile dark soil"), 1024, 1024, "V"),
"me_cuerno": (_OBJ.format(x="a carved ivory war horn with golden bands"), 1024, 1024, "V"),
"me_arqueros": (_OBJ.format(x="three silver arrows tied with a blue ribbon"), 1024, 1024, "V"),
"ic_medalla": (_OBJ.format(x="one golden medal with a stag head and a crimson ribbon"), 1024, 1024, "V"),
"ic_tuerca": (_UI + "one single round button icon, antique gold cogwheel on a dark navy disc with a thin gold ring", 1024, 1024, "V"),
})
## v19: Costa de los Naufragios. La ciudad crece con restos de barcos; dos sitios donde se entra.
_MARB = "the foot of the building is hidden by wet rocks, dune grass, barrels and coiled ropes on a flat horizontal ground line, "
LUNA_ACTO_ED.update({
	"ciudad1_costa": (_MARB + "one shelter made from an overturned old fishing boat hull propped on wooden posts, warm lantern light inside, fishing nets, one oar banner", 1152, 896, "M"),
	"ciudad2_costa": (_MARB + "one large seaside great hall whose roof is a whole overturned ship keel, wooden plank walls, big double door in the center, lit round portholes, hanging nets and buoys", 1280, 1024, "M"),
	"ciudad3_costa": (_MARB + "one tall timber harbor fortress of three floors built from ship planks, a ship bow with a carved wooden mermaid over the central gate, mast with a red sail as a banner, balconies, lit portholes", 1280, 1152, "M"),
	"ciudad4_costa": (_MARB + "one white stone seaside castle keep with two round towers with teal copper roofs, arched gate in the center, one tower holds a small lighthouse lamp, lit windows, red banners", 1408, 1152, "M"),
	"ciudad5_costa": (_MARB + "one majestic white stone sea palace with five towers, teal copper domes, a great glowing lighthouse as the central tower, stained glass shell window, arched gate in the center, golden banners, lit windows", 1536, 1280, "M"),
	"casa_a_costa": (_MARB + "one small white washed fisherman cottage with a teal wooden door, slate roof, drying fish and nets, lit window", 1024, 896, "M"),
	"casa_b_costa": (_MARB + "one narrow two floor wooden stilt house by the sea with a small balcony, hanging lanterns and buoys, lit windows", 832, 1088, "M"),
	"casa_n2_costa": (_MARB + "one two floor seaside tavern made of ship planks with a ship wheel over the door, round lit portholes and a barrel terrace", 1024, 1024, "M"),
	"pieza_costa": (_BASE + "one huge plain smooth golden crescent moon sculpture lying half buried on the ground, plain polished metal without any engraving, soft pale turquoise glow, shells", 960, 704, "M"),
	"d_ancla": ("one big rusty ship anchor stuck in the sand with a broken chain, barnacles, exact side view, flat horizontal bottom", 768, 896, "M"),
	"d_redes": ("one wooden rack with hanging fishing nets, glass floats and drying fish, exact side view, flat horizontal bottom", 896, 768, "M"),
	"d_coral": ("one cluster of big coral branches and giant shells on wet rocks, orange pink and turquoise, exact side view, flat horizontal bottom", 896, 640, "M"),
	"d_barca": ("one old rowing boat lying on the sand with oars and ropes, exact side view, flat horizontal bottom", 1024, 576, "M"),
	"d_mastil": ("one leaning broken ship mast with torn sail cloth and ropes planted in rocks, exact side view, flat horizontal bottom", 768, 1152, "M"),
	"p_arpon": ("one single whaling harpoon, strictly horizontal, barbed steel tip pointing right, wooden shaft, short rope at the back", 1024, 384, "M"),
	"ola_agua": (_SUELO.format(x="tall crashing teal sea waves with white foam crests and spray"), 1024, 896, "M"),
	"marea": ("one very wide horizontal strip of shallow dark teal sea water seen from the exact side, gentle white foam crest along the whole top edge, soft ripples below, fills the full width from the left edge to the right edge, seamless, flat color above the water, nothing else", 1600, 512, "M"),
	"d_concha": ("one giant open spiral sea shell on wet sand with a soft pearl glow, exact side view, flat horizontal bottom", 768, 640, "M"),
	"v_gruta_costa": (_BASE.replace("dense bushes, ferns, rocks and tall grass", "wet rocks, shells and seaweed") + "one wide rocky sea cave entrance with a tall dark arched opening filled with soft pale turquoise light, giant pearl shells and lit candles around it, a carved crescent moon above the arch", 1280, 1024, "M"),
	"p_ancla": ("one single small ship anchor with a short piece of chain, rusty dark iron, diagonal", 768, 768, "M"),
})
LUNA_ACTO.update({
	"pecio": ("side view seamless game background, inside of the huge cargo hold of an ancient sunken pirate galleon, curved wooden ribs like a cathedral, hanging lanterns with green flames, broken cannons, nets, barrels and treasure in the back, shafts of teal light through holes in the hull, flat wet plank floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"gruta": ("side view seamless game background, inside of a gigantic sea cave with a black mirror water floor, pale silver moonlight falling from a hole in the roof, columns of rock with glowing turquoise plankton, giant pearl shells, a boat skeleton in the distance, flat rock floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"esc_jefe_costa": ("wide cinematic dark fantasy painting, a colossal drowned admiral with an octopus beard and a tricorn hat rising from a stormy sea, holding a giant anchor, green lantern eyes, black galleon behind, red moon, painterly, dramatic light, no text", 1600, 896),
	"ret_creciente": (LUNA_RET + "a gentle silver skinned young woman spirit with long floating white hair, closed eyes slowly opening glowing pale turquoise, a thin crescent moon on her forehead, wet shells in her hair", 1024, 1024),
	"mapa_mar": ("top down fantasy sea chart painting on old parchment, dark teal ocean with waves, six distinct islands far apart: one with cliffs and shipwrecks at the lower left, one dense green jungle with a temple at the upper left, one covered with hundreds of tiny floating paper lanterns at the top center, one half sunken city with towers in the water at the lower center, one group of floating sky islands with waterfalls at the upper right, and one giant red moon rising from a whirlpool at the lower right, burnt parchment border, no text, no letters, no compass", 1600, 896),
	"lam_costa": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag stands on a cliff above a coast full of shipwrecks at dawn, a dark lighthouse on the horizon, painterly, dramatic light, no text", 1600, 896),
})

## v20: Selva Dormida. Selva que se ha tragado una ciudad de jade; todo duerme y florece de noche.
_LIAN = "the foot of the building is hidden by big jungle leaves, ferns, orchids and mossy stones on a flat horizontal ground line, "
_JUN = _BASE.replace("dense bushes, ferns, rocks and tall grass", "big jungle leaves, ferns and mossy stones")
_CAPS = _CAPA.replace("muted storm colors", "deep jade green and warm gold misty colors")
LUNA_ACTO.update({
	"cielo_dia_selva": (_CIELO.format(x="humid jungle morning, soft golden and pale green mist, warm sunbeams through high clouds, dreamy"), 1600, 912),
	"cielo_noche_selva": (_CIELO.format(x="deep emerald and indigo night, thousands of soft stars, faint golden pollen dust drifting, thin clouds"), 1600, 912),
	"lejos_selva": (_CAPS.format(x="distant misty jungle hills with giant emergent trees and one huge ancient stepped stone pyramid silhouette overgrown with trees"), 1600, 512),
	"medio_selva": (_CAPS.format(x="dense row of dark tropical trees, palms, giant leaves and hanging vines with small glowing golden flowers"), 1600, 576),
	"bio_templo": (_CAPS.format(x="ruined overgrown jungle city with stepped stone temples, giant carved sleeping stone faces with closed eyes, stairs and jade columns covered with roots"), 1600, 704),
	"bio_cascada": (_CAPS.format(x="colossal ancient trees with wide twisted roots, tall thin waterfalls between them, rope bridges and big glowing mushrooms"), 1600, 704),
	"t_cerbatanero": (_TROPA.format(x="a lean jungle scout man, short black hair with a green headband, face paint of two green stripes, sleeveless leaf green tunic with leather straps ending at the thighs, small gourd bottles on the belt, brown trousers, soft leather boots"), 1024, 1024),
	"t_centinela": (_TROPA.format(x="a tall exhausted jungle guardian warrior man hero, warm brown skin, long black hair tied back, dark circles under his bright amber eyes, polished jade green breastplate and shoulder plates with gold trim, short cloak of big green leaves behind his back, dark cloth trousers, golden greaves and boots"), 1024, 1024),
	"t_sonambulo": (_TROPA.format(x="a sleepwalking villager monster, eyes closed, pale greenish skin, ragged cream tunic ending at the knees, vines wrapped around the arms and legs, big purple and yellow flowers growing out of the head and shoulders, bare feet"), 1024, 1024),
	"t_florcarne": (_TROPA.format(x="a hulking walking carnivorous plant monster standing on two thick root legs, thick green stem body, a huge red and purple flytrap mouth with long white thorns instead of a head, two heavy arms made of twisted vines ending in leaf claws"), 1024, 1024),
	"t_mono": (_TROPA.format(x="a wiry jungle ape demon monster, dark teal fur, wooden tribal mask with a wide carved grin and glowing golden eyes, long strong arms with claws, short legs, leaves tied on the wrists"), 1024, 1024),
	"t_jardinero": (_TROPA.format(x="a colossal ancient stone idol giant boss covered in moss and roots, square carved stone face with closed eyes and a jade crown, massive stone block arms with golden glowing cracks, flowers and small trees growing on the shoulders, thick stone legs"), 1024, 1024),
	"t_pantera": (_ANIMAL.format(x="one majestic big black jungle panther steed with four strong legs, glossy dark fur with faint glowing jade spots, small jade and gold collar, leather and gold saddle, long tail"), 1024, 1024),
	"ret_centinela": (LUNA_RET + "tired jungle guardian warrior man, warm brown skin, long black hair tied back, deep dark circles under bright amber eyes, jade green armor with gold trim, leaf cloak, calm sad smile", 768, 768),
	"ret_llena": (LUNA_RET + "a serene round faced young woman spirit with warm golden skin glowing like the full moon, long dark green hair full of white night flowers, a full moon disc behind her head, eyes half open and sleepy, tender smile", 1024, 1024),
	"lam_llena": ("wide cinematic dark fantasy painting, a gentle giant woman glowing like a warm full moon sleeps on a bed of white flowers and roots inside an open jungle temple, hundreds of tiny sleeping people and animals lie curled up around her, golden pollen in the air, painterly, tender and mysterious, no text", 1600, 896),
	"lam_selva": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag arrives at a silent jungle city, villagers asleep standing up in the streets covered with vines and flowers, golden mist, giant stepped temple behind, painterly, dreamy and eerie, no text", 1600, 896),
	"esc_jefe_selva": ("wide cinematic dark fantasy painting, a colossal stone idol giant covered in moss and roots opens its glowing golden eyes and stands up from a jungle temple, trees fall from its shoulders, red moon, painterly, dramatic light, no text", 1600, 896),
	"templo": ("side view seamless game background, inside of a gigantic ancient jungle temple hall, carved stone walls with sleeping faces, jade columns, golden light shafts from the broken roof, hanging roots and vines, old bronze braziers, flat stone floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"jardin": ("side view seamless game background, inside of a gigantic hidden night garden under a stone dome, walls covered with thousands of white glowing flowers, a round opening in the roof with full moon light, golden pollen, giant roots, still water pool in the distance, flat mossy stone floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
})
LUNA_ACTO_ED.update({
	"ciudad1_selva": (_LIAN + "one jungle camp shelter with a roof of giant leaves on bamboo poles, hammock, warm lantern light, small green banner", 1152, 896, "M"),
	"ciudad2_selva": (_LIAN + "one large jungle great hall of dark wood with a very tall steep palm thatched roof, carved wooden columns, big double door in the center, lit windows", 1280, 1024, "M"),
	"ciudad3_selva": (_LIAN + "one tall tree fortress of three floors built around a giant tree trunk, wooden platforms, balconies, rope ladders, lanterns, big gate in the center, green banners", 1280, 1152, "M"),
	"ciudad4_selva": (_LIAN + "one stepped stone temple keep with jade green trims, two square towers with thatched gold roofs, arched gate in the center with stairs, burning braziers, lit windows", 1408, 1152, "M"),
	"ciudad5_selva": (_LIAN + "one majestic white stone and jade jungle palace, stepped pyramid with five towers with golden roofs, hanging gardens with flowers and small waterfalls, great gate in the center, golden sun disc on top, lit windows", 1536, 1280, "M"),
	"casa_a_selva": (_LIAN + "one small round jungle cottage with a palm thatched roof, woven walls, hanging gourds, lit window", 1024, 896, "M"),
	"casa_b_selva": (_LIAN + "one narrow two floor bamboo tree house on stilts with a small balcony, hanging lanterns and orchids, lit windows", 832, 1088, "M"),
	"casa_n2_selva": (_LIAN + "one two floor jungle tea house of dark wood with a wide thatched roof, terrace with pots of flowers, round lit windows", 1024, 1024, "M"),
	"arbol_selva": ("one tall giant tropical kapok tree with a wide straight trunk, buttress roots, hanging vines and a dense dark green crown", 896, 1280, "M"),
	"portal_selva": (_JUN + "one evil portal shaped like a giant carnivorous flower mouth growing out of an ancient stone arch, thick thorny vines, purple petals with teeth, golden poison mist, the big empty oval opening in the center filled with flat pure black", 1152, 1152, "M"),
	"fin_selva": (_JUN + "one colossal overgrown stepped pyramid with a giant carved stone face with closed eyes whose open mouth is a dark entrance, huge purple flowers, roots strangling the stones", 1536, 1024, "M"),
	"v_templo": (_JUN + "one ancient small jungle temple entrance, carved stone face with closed eyes above a tall dark doorway, two lit bronze braziers, stairs, vines", 1280, 1024, "M"),
	"v_raiz": (_JUN + "one enormous knot of thick twisted thorny black green roots bursting from the ground around a pulsing golden bulb", 1152, 960, "M"),
	"v_raiz_rota": (_JUN + "one enormous knot of dead dry grey roots cut in half with small white flowers growing on top", 1152, 832, "M"),
	"v_flauta": (_JUN + "one tall ancient stone wind organ tower made of carved jade pipes with a golden bell cage on top, stairs, flowers", 896, 1280, "M"),
	"v_jardin": (_JUN + "one wide round stone gate covered with thousands of white glowing night flowers, a full moon disc carved above the arch, dark opening filled with soft warm golden light, lit candles", 1280, 1024, "M"),
	"invernadero": (_JUN + "one medieval jungle herbalist workshop with a glass and bamboo roof, pots, glowing bottles, drying darts and flowers", 1280, 1024, "M"),
	"hito_cabeza": (_JUN + "one gigantic ancient carved stone head with closed eyes lying tilted on the ground, moss, a small tree on top", 1280, 960, "M"),
	"monumento_selva": (_JUN + "one majestic ancient stone monument, statue of a sleeping woman sitting and holding a big golden full moon disc in her lap, on a carved pedestal with flowers", 896, 1216, "M"),
	"pieza_selva": (_JUN + "one huge plain smooth golden full moon disc lying half buried on the ground, plain polished metal without any engraving, soft warm glow, white flowers", 960, 704, "M"),
	"barco_selva": ("one long jungle river sail boat, exact side view facing right, carved jade serpent bow, one big leaf shaped green sail, lanterns, bamboo cabin", 1408, 1024, "M"),
	"ag_selva": ("one giant ancient river caiman monster swimming, strict side view facing right, mossy back with small ferns, golden eyes, whole body horizontal", 1408, 640, "M"),
	"maleza": ("one tall cluster of thick thorny dark green vines climbing upward and bending to the right with small toothed purple flower mouths, exact side view, flat horizontal bottom, nothing else", 896, 1152, "M"),
	"maleza_brote": ("one small cluster of young curling thorny vine sprouts with one closed purple flower bud, exact side view, flat horizontal bottom, nothing else", 832, 640, "M"),
	"ola_enreda": (_SUELO.format(x="glowing pale golden and silver magical vines with white night flowers"), 1024, 896, "M"),
	"d_orquidea": ("one cluster of giant colorful orchids and big tropical leaves, exact side view, flat horizontal bottom", 896, 704, "M"),
	"d_seta_selva": ("one cluster of tall glowing jade mushrooms on mossy stones, exact side view, flat horizontal bottom", 832, 768, "M"),
	"d_totem": ("one leaning carved ancient stone pillar with a sleeping face covered with moss and vines, exact side view, flat horizontal bottom", 640, 1088, "M"),
	"d_dormido": ("one peaceful medieval villager man sleeping sitting against a mossy stone, covered with vines and small flowers, exact side view, flat horizontal bottom", 896, 768, "V"),
	"d_helecho": ("one big cluster of giant ferns and monstera leaves, exact side view, flat horizontal bottom", 960, 640, "M"),
	"p_dardo": ("one single long thin blowgun dart, strictly horizontal, sharp bone tip pointing right with a drop of glowing green poison, small feathers at the back", 1024, 320, "M"),
	"tr_pinchos": ("one row of long sharp bronze spikes rising from a stone slab trap in the floor, exact side view, flat horizontal bottom, nothing else", 1024, 640, "M"),
	"tr_losa": ("one flat ancient stone pressure slab with small round holes and a carved golden eye, exact side view, very low and wide, flat horizontal bottom, nothing else", 1024, 320, "M"),
	"tr_hacha": ("one single huge ancient bronze pendulum axe blade hanging from a long straight vertical chain, exact front view, whole chain visible, nothing else", 640, 1280, "M"),
})

## v22: Los Mil Farolillos. Siempre anochece; el pueblo es gente de papel con una luz dentro. Cada farolillo es alguien que cayo.
_PAP = "the foot of the building is hidden by dark blue grass, white spider lilies, small stone lanterns and rocks on a flat horizontal ground line, no stone platform under it, "
_CAPF = _CAPA.replace("muted storm colors", "deep indigo violet and soft amber light colors")
_PAPEL = "a magical being completely made of folded white and cream paper like living origami, layered paper skin with visible fold lines, warm amber light glowing from inside the body through the paper, "
LUNA_ACTO.update({
	"cielo_dia_farol": (_CIELO.format(x="eternal dusk, violet and dusty pink clouds with a thin golden line at the horizon, dozens of tiny floating paper lanterns very far away"), 1600, 912),
	"cielo_noche_farol": (_CIELO.format(x="deep indigo night without moon, soft milky way, many tiny floating paper lanterns drifting far away"), 1600, 912),
	"lejos_farol": (_CAPF.format(x="distant misty hills covered with hundreds of small tombstones and tiny warm lights, one tall slender pagoda tower silhouette"), 1600, 512),
	"medio_farol": (_CAPF.format(x="row of dark weeping willows and old gravestones with small hanging paper lanterns glowing amber, low mist"), 1600, 576),
	"bio_cementerio2": (_CAPF.format(x="ancient hillside cemetery with stone stairs, family mausoleums, statues with bowed heads and hundreds of lit paper lanterns"), 1600, 704),
	"bio_puentes": (_CAPF.format(x="arched wooden bridges over a black river full of floating candle lanterns, giant dark cherry trees with pale blossoms"), 1600, 704),
	"t_farolero": (_TROPA.format(x=_PAPEL + "slim soldier shape, folded paper armor plates with dark blue ink patterns, simple smooth paper face with two small glowing eyes, paper topknot, paper skirt ending at the knees, paper boots"), 1024, 1024),
	"t_lumen": (_TROPA.format(x=_PAPEL + "elegant female sorceress shape, long layered paper robe open at the front ending at the shins, wide folded paper collar like a flower, long hair made of thin paper strips, golden ink symbols, calm smooth paper face with glowing amber eyes"), 1024, 1024),
	"t_anima": (_TROPA.format(x="a sad restless ghost of a fallen medieval soldier, translucent pale blue body, hollow glowing eyes, broken old armor pieces and torn tunic, frayed misty lower body with two thin legs"), 1024, 1024),
	"t_portador": (_TROPA.format(x="a hulking undead coffin bearer monster, huge grey muscular body wrapped in dirty bandages and chains, a big dark wooden coffin tied upright on its back, small skull head with a candle on top, heavy boots"), 1024, 1024),
	"t_apagador": (_TROPA.format(x="a tall thin hooded monster monk, long black wax covered robe ending above the ankles, no face inside the hood only darkness and smoke, very long thin grey hands, melted candles on the shoulders without flame, bare thin feet"), 1024, 1024),
	"t_enterrador": (_TROPA.format(x="a colossal gravedigger giant boss, hunched broad body in a muddy long dark coat and wide brim hat, face hidden by a burlap sack with stitched mouth and two amber glowing eyes, a cage full of trapped small paper lanterns hanging on the chest, huge muddy boots"), 1024, 1024),
	"t_zorro": (_ANIMAL.format(x="one majestic giant white spirit fox steed with four strong legs, long fluffy tail with a warm glowing tip, amber eyes, blue ink swirl markings, small paper lantern on the collar, leather and gold saddle"), 1024, 1024),
	"ret_lumen": (LUNA_RET + "elegant female being made of folded cream paper like living origami, warm amber light glowing from inside, wide paper collar like a flower, hair made of paper strips, calm smile, glowing eyes", 768, 768),
	"ret_nueva": (LUNA_RET + "a mysterious young woman spirit almost invisible in the darkness, only the rim of her face and hair is drawn by a thin silver light, skin black as the night sky full of tiny stars, closed lips, kind shy eyes", 1024, 1024),
	"lam_nueva": ("wide cinematic dark fantasy painting, a gigantic woman made of black starry night sky sits curled up at the end of a cemetery hugging thousands of small glowing paper lanterns, only a thin silver line draws her silhouette, painterly, tender and mysterious, no text", 1600, 896),
	"lam_farol": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag crosses an arched wooden bridge towards an island with thousands of floating paper lanterns at dusk, small people made of white paper with light inside wait for her, painterly, melancholic and beautiful, no text", 1600, 896),
	"esc_jefe_farol": ("wide cinematic dark fantasy painting, a colossal gravedigger with a burlap sack face and wide brim hat raises a giant shovel over a cemetery, a cage of trapped glowing lanterns on his chest, red moon, painterly, dramatic light, no text", 1600, 896),
	"mausoleo": ("side view seamless game background, inside of a gigantic dark mausoleum hall, rows of tall stone niches with thousands of small candles and paper lanterns, statues with bowed heads, arches, blue mist, flat stone floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"cielo_dentro": ("side view seamless game background, a silent endless night hall whose walls are the starry sky itself, black mirror floor along the bottom, hundreds of floating amber paper lanterns, thin silver arches, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
})
LUNA_ACTO_ED.update({
	"ciudad1_farol": (_PAP + "one small shelter made of folded paper screens and bamboo with a big round paper lantern on top, warm light inside", 1152, 896, "M"),
	"ciudad2_farol": (_PAP + "one large wooden hall with translucent glowing paper walls and a wide dark blue tiled roof, big sliding double door in the center, hanging lanterns", 1280, 1024, "M"),
	"ciudad3_farol": (_PAP + "one tall pagoda fortress of three floors with glowing paper walls, dark blue tiled roofs, balconies with lanterns, big gate in the center, indigo banners", 1280, 1152, "M"),
	"ciudad4_farol": (_PAP + "one elegant castle keep of white paper walls and dark wood on low stone, two side towers with curved indigo roofs, arched gate in the center, giant lantern above the gate, lit windows", 1408, 1152, "M"),
	"ciudad5_farol": (_PAP + "one majestic palace of glowing white paper and gold, five pagoda towers with curved indigo and gold roofs, a colossal round lantern like a moon in the central tower, great gate in the center, floating lanterns around", 1536, 1280, "M"),
	"casa_a_farol": (_PAP + "one small cottage with glowing paper walls and a curved dark tiled roof, one hanging lantern, lit", 1024, 896, "M"),
	"casa_b_farol": (_PAP + "one narrow two floor house with glowing paper windows, small balcony and a string of lanterns", 832, 1088, "M"),
	"casa_n2_farol": (_PAP + "one two floor lantern maker workshop with paper walls, dozens of colorful paper lanterns hanging in front", 1024, 1024, "M"),
	"arbol_farol": ("one tall old weeping willow tree with a dark twisted trunk, long indigo hanging branches and a few tiny glowing paper lanterns", 896, 1280, "M"),
	"portal_farol": (_PAP + "one evil portal shaped like a giant broken mausoleum gate with skeletal stone hands holding it, extinguished black candles, chains, blue ghost fire, the big empty oval opening in the center filled with flat pure black", 1152, 1152, "M"),
	"fin_farol": (_PAP + "one colossal black mausoleum hill with a giant kneeling stone angel hiding its face above a dark entrance, thousands of extinguished candles", 1536, 1024, "M"),
	"v_altar": (_PAP + "one tall ancient stone lantern shrine, unlit, dark, covered with moss, small offerings and paper strips", 768, 1216, "M"),
	"v_altar_luz": (_PAP + "one tall ancient stone lantern shrine burning with a big warm golden flame, moss, small offerings and paper strips", 768, 1216, "M"),
	"v_mausoleo": (_PAP + "one stone family mausoleum entrance with a tall dark doorway, two lit paper lanterns, a crescent carved above, stairs", 1280, 1024, "M"),
	"v_barca_almas": ("one small wooden boat full of glowing paper lanterns, exact side view, no water, flat horizontal bottom", 1152, 768, "M"),
	"farol_on": ("one tall thin dark wood post with one big round glowing warm paper lantern hanging from a curved arm, exact side view, flat horizontal bottom, nothing else", 640, 1216, "M"),
	"farol_off": ("one tall thin dark wood post with one big round extinguished grey torn paper lantern hanging from a curved arm, thin smoke, exact side view, flat horizontal bottom, nothing else", 640, 1216, "M"),
	"hito_campana2": (_PAP + "one gigantic old bronze funeral bell under a small curved roof on four dark wooden columns", 1152, 1088, "M"),
	"monumento_farol": (_PAP + "one majestic ancient stone monument, statue of a woman with her face covered by a veil holding a dark round disc, on a carved pedestal with many small candles", 896, 1216, "M"),
	"pieza_farol": (_PAP + "one huge plain smooth black polished disc with a thin silver rim lying half buried on the ground, white spider lilies", 960, 704, "M"),
	"barco_farol": ("one long elegant river boat, exact side view facing right, dark wood, folded paper sail glowing amber, strings of paper lanterns", 1408, 1024, "M"),
	"ag_farol": ("one giant pale ghost koi fish swimming, strict side view facing right, translucent white and gold scales glowing, long fins, whole body horizontal", 1408, 704, "M"),
	"d_tumbas": ("one cluster of old leaning gravestones with moss, white spider lilies and two small lit candles, exact side view, flat horizontal bottom", 960, 640, "M"),
	"d_lirios": ("one cluster of tall white and red spider lilies and dark blue grass, exact side view, flat horizontal bottom", 896, 640, "M"),
	"d_farol_suelo": ("one cluster of three small square paper floor lanterns with warm light, exact side view, flat horizontal bottom", 832, 640, "M"),
	"d_estatua_llora": ("one old stone statue of a woman kneeling with bowed head covered with moss, exact side view, flat horizontal bottom", 768, 960, "M"),
	"d_ataud": ("one old open wooden coffin leaning on a rock with chains, exact side view, flat horizontal bottom", 896, 832, "M"),
	"p_farolillo": ("one single small flying paper lantern with a strong warm flame inside and a short light trail to the left, exact side view, nothing else", 1024, 512, "M"),
})

## v23: La Ciudad Hundida. Una ciudad de nacar bajo una cupula de cristal en el fondo del mar; el cristal se agrieta de noche.
_NAC = "the foot of the building is hidden by coral, sea anemones, big shells and wet sand on a flat horizontal ground line, no stone platform under it, "
_CAPH = _CAPA.replace("muted storm colors", "deep teal blue and turquoise light colors")
_MAR = "a sea folk warrior people, humanoid with smooth pale blue green skin, small fins on forearms and calves, webbed hands, big calm dark eyes, mother of pearl and coral armor, "
LUNA_ACTO.update({
	"cielo_dia_hundida": (_CIELO.format(x="view from the bottom of the sea through a gigantic glass dome with thin golden ribs, soft turquoise sunbeams falling through deep water, distant whale silhouettes and schools of fish above"), 1600, 912),
	"cielo_noche_hundida": (_CIELO.format(x="view from the bottom of the sea through a gigantic glass dome with thin golden ribs at night, almost black blue water, glowing jellyfish and tiny bioluminescent dots far above, faint red moon glow through the water"), 1600, 912),
	"lejos_hundida": (_CAPH.format(x="distant sunken city of tall slender mother of pearl spires and domes, broken aqueducts, soft blue haze"), 1600, 512),
	"medio_hundida": (_CAPH.format(x="row of tall kelp forests, giant coral trees and half buried marble columns, small glowing lights"), 1600, 576),
	"bio_coral": (_CAPH.format(x="huge colorful coral reef garden with giant fan corals, sponges, glowing anemones and sunken statues"), 1600, 704),
	"bio_abismo": (_CAPH.format(x="dark abyss cliffs with enormous whale skeleton ribs, hydrothermal vents glowing orange, tall black rocks"), 1600, 704),
	"t_triton": (_TROPA.format(x=_MAR + "slim strong male soldier, pearl breastplate, shell shoulder plates, short kilt of seaweed scales ending at the knees, tall fin crest on the head, bare feet"), 1024, 1024),
	"t_buzo": (_TROPA.format(x="a sturdy human deep sea diver hero, antique heavy brass diving helmet with round glass window showing a kind bearded human face, thick patched blue canvas diving suit, leather belts, brass shoulder plates, heavy lead boots, a small blue fishing scarf"), 1024, 1024),
	"t_pez": (_TROPA.format(x="a thin nasty fish man monster, silver grey scales, big round pale eyes, wide mouth with needle teeth, spiky dorsal fin, ragged net and rusty armor pieces, clawed webbed hands"), 1024, 1024),
	"t_pulpo": (_TROPA.format(x="a hulking monster brute with an octopus head, short thick tentacle beard, dark purple wet skin with suckers, massive arms, barnacles and a broken anchor chain around the chest, thick legs"), 1024, 1024),
	"t_rape": (_TROPA.format(x="a creepy anglerfish monster humanoid, huge head with enormous toothed jaw, one long curved antenna with a glowing yellow light ball in front of the face, black slimy skin, thin arms, short legs"), 1024, 1024),
	"t_nacar": (_TROPA.format(x="a colossal drowned queen boss, pale blue giant woman, long torn wedding gown of black seaweed and pearls ending at the shins, tall broken mother of pearl crown, face covered by a cracked pearl mask with one glowing white eye, sharp long fingers"), 1024, 1024),
	"t_ajolote": (_ANIMAL.format(x="one giant majestic axolotl steed with four strong legs, pale pink and turquoise skin, big feathery glowing coral gills around the head, friendly face, long finned tail, pearl and gold saddle"), 1024, 1024),
	"ret_menguante": (LUNA_RET + "a beautiful melancholic mature woman spirit of the waning moon, half of her face is silver light and the other half fades into dark blue shadow, wet silver hair floating as underwater, tiny pearls, tired gentle smile", 1024, 1024),
	"ret_buzo": (LUNA_RET + "a kind bearded sailor man of thirty years inside an antique brass diving helmet with the round window open, sun tanned face, sea blue eyes, small blue scarf, warm smile", 768, 768),
	"lam_menguante": ("wide cinematic dark fantasy painting, a gigantic silver woman sleeps curled inside an enormous open pearl shell at the bottom of the sea, half of her body dissolves into dark water, small fish of light around, painterly, tender and sad, no text", 1600, 896),
	"lam_hundida": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag walks down a glass tunnel towards a glowing mother of pearl city under a gigantic glass dome at the bottom of the ocean, whales swim above, painterly, epic, no text", 1600, 896),
	"esc_jefe_hundida": ("wide cinematic dark fantasy painting, a colossal drowned queen with a cracked pearl mask and a black seaweed wedding gown rises behind a cracked glass dome with water bursting in, red moon light through the water, face in the upper third, painterly, dramatic light, no text", 1600, 896),
	"palacio_mar": ("side view seamless game background, inside of a gigantic sunken palace hall of mother of pearl and white marble, tall arches, broken stained glass, chandeliers of glowing jellyfish, coral growing on columns, flat wet marble floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"concha_dentro": ("side view seamless game background of a long underground cave hall, the whole wall is smooth shiny mother of pearl with silver and pink reflections and big curved ribs, round pearls in niches, thin falling veils of water, soft moonlight, flat pearly floor along the bottom, painterly dark fantasy, the cave fills the whole picture, empty foreground, no single shell object, no characters, no text", 2048, 720),
})
LUNA_ACTO_ED.update({
	"ciudad1_hundida": (_NAC + "one small shelter made of a giant pink sea shell with coral supports and a warm lamp inside", 1152, 896, "M"),
	"ciudad2_hundida": (_NAC + "one large hall of white mother of pearl with a wide shell shaped turquoise roof, big round double door in the center, glowing round windows", 1280, 1024, "M"),
	"ciudad3_hundida": (_NAC + "one tall sea fortress of pearl white stone with three round towers topped by shell domes, coral battlements, big gate in the center, turquoise banners, lit windows", 1280, 1152, "M"),
	"ciudad4_hundida": (_NAC + "one elegant sea castle of iridescent mother of pearl, tall spiral shell towers, golden domes, arched gate in the center, glowing windows, coral gardens", 1408, 1152, "M"),
	"ciudad5_hundida": (_NAC + "one majestic royal palace of pearl and gold, five spiral towers like sea shells, a colossal open shell with a giant glowing pearl on the central tower, great gate in the center, waterfalls of light", 1536, 1280, "M"),
	"casa_a_hundida": (_NAC + "one small cottage made of a big spiral snail shell with a round wooden door and lit round windows", 1024, 896, "M"),
	"casa_b_hundida": (_NAC + "one narrow two floor house of white coral stone with a turquoise shell roof and glowing round windows, small balcony", 832, 1088, "M"),
	"casa_n2_hundida": (_NAC + "one two floor pearl merchant workshop of coral stone with an open front full of big pearls, nets and glowing jars", 1024, 1024, "M"),
	"arbol_hundida": ("one tall giant kelp and coral tree with a twisted turquoise trunk, long floating seaweed leaves and small glowing polyps", 896, 1280, "M"),
	"portal_hundida": (_NAC + "one evil portal shaped like the giant open jaws of a sea monster skull made of black coral, barnacles, chains, purple glow, the big empty oval opening in the center filled with flat pure black", 1152, 1152, "M"),
	"fin_hundida": (_NAC + "one colossal broken glass dome wall with thin golden ribs, huge cracks and a waterfall pouring in, giant coral", 1536, 1024, "M"),
	"v_bomba": (_NAC + "one big ancient brass air pump machine with a large wheel, pipes and a round glass tank, switched off, covered with barnacles", 1024, 1088, "M"),
	"v_bomba_on": (_NAC + "one big ancient brass air pump machine with a large wheel, pipes and a round glass tank full of bright glowing turquoise bubbles, clean polished brass", 1024, 1088, "M"),
	"v_corazon_cristal": (_NAC + "one tall machine of golden ribs holding a colossal glowing turquoise crystal sphere, heart of a glass dome, thick pipes at both sides", 1024, 1280, "M"),
	"v_palacio": (_NAC + "one sunken palace entrance of white marble and mother of pearl with a tall dark doorway, two glowing jellyfish lamps, broken stairs", 1280, 1024, "M"),
	"v_concha": (_NAC + "one colossal half open iridescent sea shell as a cave entrance, soft silver light coming from inside", 1408, 1024, "M"),
	"chorro": ("one tall vertical jet of water falling from above and splashing on the floor, white foam, exact side view, nothing else", 512, 1408, "M"),
	"cristal_roto": ("thin white and turquoise crack lines spreading from one central impact hole like a spider web in broken window glass, only the crack lines, no glass shape, no frame, front view, nothing else", 896, 896, "M"),
	"tapon_coral": ("one round plug of bright living coral and golden resin sealing a hole, front view, nothing else", 768, 768, "M"),
	"hito_triton": (_NAC + "one gigantic ancient marble statue of a sea king with a trident, broken arm, covered with coral", 960, 1280, "M"),
	"monumento_hundida": (_NAC + "one majestic ancient monument of white marble, statue of a woman pouring water from a crescent moon shaped jar, coral and pearls", 896, 1216, "M"),
	"pieza_hundida": (_NAC + "one huge broken piece of a silver waning moon half buried in the sand, soft glow, pearls", 960, 704, "M"),
	"barco_hundida": ("one antique brass and wood submarine with a glass front and small fins, exact side view facing right, warm light inside", 1408, 896, "M"),
	"ag_hundida": ("one giant friendly manta ray swimming, strict side view facing right, dark blue with glowing turquoise dots, whole body horizontal", 1408, 704, "M"),
	"d_coral_tubo": ("one cluster of tall colorful tube corals and fan corals, pink orange and violet, exact side view, flat horizontal bottom", 896, 832, "M"),
	"d_anemona": ("one cluster of glowing turquoise sea anemones with a small orange fish, exact side view, flat horizontal bottom", 832, 640, "M"),
	"d_anfora": ("one cluster of old broken greek amphoras and pearls with coral, exact side view, flat horizontal bottom", 896, 640, "M"),
	"d_kelp": ("one cluster of tall wavy green kelp seaweed, exact side view, flat horizontal bottom", 640, 1088, "M"),
	"d_estatua_mar": ("one old fallen marble statue head of a sea goddess covered with coral and starfish, exact side view, flat horizontal bottom", 960, 768, "M"),
	"d_medusa_luz": ("one glowing turquoise jellyfish lamp floating tied to a small coral rock by a thin rope, exact side view, flat horizontal bottom", 512, 1024, "M"),
	"p_burbuja": ("one single perfect round soap like water bubble with bright rim light and small reflections, front view, nothing else", 640, 640, "M"),
	"p_tinta": ("one single ball of black purple ink with a trail to the left, exact side view, nothing else", 1024, 512, "M"),
})

## v24: Las Islas del Cielo. Rocas que flotan, molinos y puentes colgantes; el viento cambia de lado y manda en la pelea.
_NUB = "the foot of the building is hidden by golden wild grass, small white clouds, feathers and pale rocks on a flat horizontal ground line, no stone platform under it, "
_CAPN = _CAPA.replace("muted storm colors", "soft peach gold and light blue sky colors")
_ALA = "a proud sky folk human with bronze skin and white feathered hair, light leather and white cloth armor with golden feather ornaments, "
LUNA_ACTO.update({
	"cielo_dia_cielo": (_CIELO.format(x="endless sea of golden and white clouds at sunrise seen from very high, pale blue sky above, soft sunrays, tiny floating rocks very far away"), 1600, 912),
	"cielo_noche_cielo": (_CIELO.format(x="endless sea of dark blue clouds at night seen from very high, huge milky way, green and violet northern lights, distant silent lightning inside the clouds"), 1600, 912),
	"lejos_cielo": (_CAPN.format(x="distant floating islands with waterfalls falling into clouds, thin stone arches and tiny windmills"), 1600, 512),
	"medio_cielo": (_CAPN.format(x="row of floating rocks with golden grass, wind bent pine trees, long hanging rope bridges and colorful prayer flags"), 1600, 576),
	"bio_molinos": (_CAPN.format(x="hills with many tall white windmills with big cloth sails, golden wheat grass bent by the wind"), 1600, 704),
	"bio_ruinas_nube": (_CAPN.format(x="ruins of a colossal white marble sky temple broken in floating pieces between clouds, tall columns and arches"), 1600, 704),
	"t_halconero": (_TROPA.format(x=_ALA + "slim male falconer soldier, thick leather glove on the left arm, short feather cape, leather cap with goggles, trousers and high boots"), 1024, 1024),
	"t_zefira": (_TROPA.format(x=_ALA + "elegant athletic young heroine of the wind, long white and sky blue sash floating, golden winged diadem, light armor on chest and shoulders, bare arms with blue spiral tattoos, wide short trousers, sandals"), 1024, 1024),
	"t_cuervo": (_TROPA.format(x="a thin evil crow man raider, black feathered body, long dark beak, small ragged wings folded on the back, torn purple tunic, clawed hands and bird feet"), 1024, 1024),
	"t_arpia": (_TROPA.format(x="a frightening harpy monster woman, grey feathered body covered like armor, long grey hair, sharp talon hands, two dark feathered wings folded behind the back, bird legs with huge claws"), 1024, 1024),
	"t_nimbo": (_TROPA.format(x="a hulking storm giant monster made of dark thunder clouds and cracked stone, glowing blue lightning veins, massive arms, small head with two white glowing eyes, thick legs"), 1024, 1024),
	"t_trueno": (_TROPA.format(x="a colossal old thunder lord boss, huge muscular pale blue body, long white storm beard and hair, broken golden crown of lightning, heavy bronze shoulder armor, dark blue kilt ending at the knees, furious glowing eyes, bronze boots"), 1024, 1024),
	"t_pegaso": (_ANIMAL.format(x="one majestic white pegasus horse with four strong legs, two big white feathered wings folded close against its sides, golden mane, sky blue and gold saddle"), 1024, 1024),
	"ret_azul": (LUNA_RET + "a beautiful ethereal woman spirit of the blue moon, light blue luminous skin, long hair like blowing wind and thin clouds, golden freckles like stars, laughing eyes full of tears", 1024, 1024),
	"ret_zefira": (LUNA_RET + "a brave athletic young woman with bronze skin and short white feathered hair, golden winged diadem, blue spiral tattoos on the cheek, confident smile", 768, 768),
	"lam_azul": ("wide cinematic dark fantasy painting, a gigantic luminous blue woman made of wind and thin clouds wakes up stretching above a sea of golden clouds at sunrise, small floating islands around her, painterly, joyful and sad, no text", 1600, 896),
	"lam_cielo": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag crosses a very long rope bridge between floating islands with windmills above a sea of golden clouds, painterly, epic, no text", 1600, 896),
	"esc_jefe_cielo": ("wide cinematic dark fantasy painting, a colossal thunder lord with white storm beard and broken golden crown rises from black clouds holding a lightning spear, red moon behind, face in the upper third, painterly, dramatic light, no text", 1600, 896),
	"templo_nube": ("side view seamless game background, inside of a gigantic white marble sky temple hall open to the clouds, tall columns, floating broken stones, long blue silk curtains blown by the wind, golden light, flat marble floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"nido_viento": ("side view seamless game background, the calm eye of a giant hurricane, round walls of spinning blue and golden clouds with feathers and leaves, floating stone path along the bottom, soft moonlight from above, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
})
LUNA_ACTO_ED.update({
	"ciudad1_cielo": (_NUB + "one small round white tent shelter with golden poles and colorful prayer flags in the wind", 1152, 896, "M"),
	"ciudad2_cielo": (_NUB + "one large hall of white stone and light wood with a wide golden straw roof shaped like a folded wing, big double door in the center", 1280, 1024, "M"),
	"ciudad3_cielo": (_NUB + "one tall white stone fortress with two round towers, sky blue conical roofs with golden wind vanes, big gate in the center, long blue banners in the wind", 1280, 1152, "M"),
	"ciudad4_cielo": (_NUB + "one wide low sky monastery of white stone in three stacked terraces, flat golden straw roofs with upturned corners, big bronze wind bells, long prayer flags, one short round lookout dome in the middle, arched gate in the center, lit windows", 1408, 1152, "M"),
	"ciudad5_cielo": (_NUB + "one majestic royal palace of white marble and gold, five very tall towers with giant golden wings as ornaments, a colossal windmill rose in the center above the great gate, waterfalls, blue banners", 1536, 1280, "M"),
	"casa_a_cielo": (_NUB + "one small round cottage of white stone with a golden straw roof and a little wind vane", 1024, 896, "M"),
	"casa_b_cielo": (_NUB + "one narrow two floor white house with a sky blue roof, small balcony and wind chimes", 832, 1088, "M"),
	"casa_n2_cielo": (_NUB + "one two floor kite maker workshop of light wood and white stone with many colorful kites and feathers hanging in front", 1024, 1024, "M"),
	"arbol_cielo": ("one tall old pine tree strongly bent by the wind with golden and green needles and small colorful prayer flags", 896, 1280, "M"),
	"portal_cielo": (_NUB + "one evil portal shaped like two giant black broken stone wings closing around a hole, blue lightning, chains, storm crystals, the big empty oval opening in the center filled with flat pure black", 1152, 1152, "M"),
	"fin_cielo": (_NUB + "one single colossal broken white marble statue of two giant wings on a cracked pedestal, plain background without clouds", 1536, 1024, "M"),
	"veleta": ("one tall thin golden wind vane post with a big rooster shaped golden arrow pointing right on top and long blue ribbons blown to the right, exact side view, flat horizontal bottom, nothing else", 768, 1216, "M"),
	"v_molino": (_NUB + "one tall white stone windmill tower with four broken torn cloth sails, stopped, vines", 1024, 1280, "M"),
	"v_molino_on": (_NUB + "one tall white stone windmill tower with four big new clean blue and white cloth sails, golden details, warm lit windows", 1024, 1280, "M"),
	"v_cuerno_viento": (_NUB + "one colossal golden horn instrument on a white marble base pointing to the sky, blue ribbons", 1280, 1088, "M"),
	"v_templo_nube": (_NUB + "one white marble sky temple entrance with tall columns, a dark doorway, winged statues at both sides", 1280, 1024, "M"),
	"v_ojo": (_NUB + "one ancient round stone arch gate with a spinning whirlwind of blue clouds and feathers inside, soft light", 1152, 1024, "M"),
	"v_cometa": ("one crashed hang glider aircraft made of wooden ribs and torn white and blue cloth, two long bird like wings, one broken, nose on the ground, exact side view, flat horizontal bottom, no grass, nothing else", 1280, 768, "M"),
	"hito_alado": (_NUB + "one gigantic ancient white marble statue of a winged warrior with one broken wing", 1024, 1280, "M"),
	"monumento_cielo": (_NUB + "one majestic ancient monument, bronze statue of a dancing woman holding a big golden ring to the wind, white marble pedestal", 896, 1216, "M"),
	"pieza_cielo": (_NUB + "one single big glowing light blue crescent moon fragment made of smooth crystal half buried in golden grass, no building", 960, 704, "M"),
	"barco_cielo": ("one flying wooden airship with a big striped white and blue balloon and side sails, exact side view facing right", 1408, 1152, "M"),
	"dragon_vuela": ("one long elegant storm dragon flying, strict side view facing right, dark blue scales, big spread wings, glowing blue lightning in the throat, whole body visible", 1536, 896, "M"),
	"ag_cielo": ("one giant flying fish with long shiny wing fins jumping, strict side view facing right, silver and blue, whole body horizontal", 1280, 704, "M"),
	"d_hierba_oro": ("one cluster of tall golden wild grass and small white flowers bent by the wind to the right, exact side view, flat horizontal bottom", 896, 640, "M"),
	"d_banderas": ("two thin wooden poles with a long rope full of colorful prayer flags between them, exact side view, flat horizontal bottom", 1152, 832, "M"),
	"d_molinillo": ("one cluster of five small colorful pinwheels toys planted in the ground, exact side view, flat horizontal bottom", 768, 768, "M"),
	"d_roca_flota": ("one small floating rock with golden grass on top, hanging roots below and tiny stones around, exact side view", 832, 768, "M"),
	"d_columna_nube": ("one broken white marble column with golden ivy and a small bird nest, exact side view, flat horizontal bottom", 640, 1088, "M"),
	"d_campanillas": ("one wooden arch with many small hanging bronze wind chimes and feathers, exact side view, flat horizontal bottom", 832, 896, "M"),
	"p_halcon": ("one single peregrine falcon in a fast diving flight, strict side view facing right, wings half folded, nothing else", 1024, 640, "M"),
	"p_tornado": ("one single small tornado whirlwind of white and light blue wind with leaves, exact side view, nothing else", 768, 1088, "M"),
	"p_rayo": ("one single straight horizontal spear of bright blue white lightning, exact side view facing right, nothing else", 1280, 384, "M"),
})

## v25: Dentro de la Luna. El ultimo mapa: por dentro es una casa enorme de cristal rojo donde se guarda todo lo que recuerda.
_LUN = "the foot of the building is hidden by small red crystals, silver moss, white moon flowers and dark rocks on a flat horizontal ground line, no stone platform under it, "
_CAPL = _CAPA.replace("muted storm colors", "deep crimson, black and pale silver light colors")
_HIJO = "a gentle mysterious moon child being, humanoid with pale silver grey skin covered by thin glowing red cracks, no mouth, two big round white glowing eyes, "
LUNA_ACTO.update({
	"cielo_dia_luna": (_CIELO.format(x="inside of a gigantic hollow red moon, curved crimson crystal ceiling full of tiny silver lights like stars, soft pale silver glow from the center"), 1600, 912),
	"cielo_noche_luna": (_CIELO.format(x="inside of a gigantic hollow red moon in darkness, curved black crystal ceiling with slow glowing red veins like a beating heart"), 1600, 912),
	"lejos_luna": (_CAPL.format(x="distant huge red crystal mountains and thin silver bridges, one enormous empty round dining table silhouette with seven tall chairs"), 1600, 512),
	"medio_luna": (_CAPL.format(x="row of tall sharp red crystals and pale silver leafless trees with small glowing white flowers"), 1600, 576),
	"bio_recuerdos": (_CAPL.format(x="cavern full of hundreds of floating silver mirrors and picture frames of all sizes, red crystals"), 1600, 704),
	"bio_corazon": (_CAPL.format(x="cavern with a colossal beating heart made of red crystal in chains of silver, glowing veins on the walls"), 1600, 704),
	"t_lunar": (_TROPA.format(x=_HIJO + "slim soldier shape, simple black crystal armor plates, short dark red cloth skirt ending at the knees, bare feet"), 1024, 1024),
	"t_vera": (_TROPA.format(x="a young warrior princess with long white silver hair and pale skin, black and silver elegant armor, short dark red cape, small silver crown, trousers and high black boots, determined sad face"), 1024, 1024),
	"t_eco": (_TROPA.format(x="a ghostly shadow copy of a young crowned queen, body made of black smoke and broken dark mirror pieces, thin crown, long torn dress open at the front ending at the shins, white empty eyes"), 1024, 1024),
	"t_coloso": (_TROPA.format(x="a hulking golem monster made of sharp dark red moon crystals and black rock, glowing red core in the chest, massive arms, small head with one white eye, thick legs"), 1024, 1024),
	"t_mirona": (_TROPA.format(x="a creepy tall thin faceless monster nurse of the moon, long pale dress of silver threads ending at the shins, a big round silver mirror instead of a face, very long thin black hands"), 1024, 1024),
	"t_roja": (_TROPA.format(x="a colossal majestic angry red moon queen boss, fully dressed in heavy closed crimson and black crystal plate armor covering the whole torso up to the neck, armored high collar, long armored skirt ending at the shins, deep crimson face with moon craters, very long dark red hair, huge broken crescent crown, white burning eyes"), 1024, 1024),
	"t_ciervoluna": (_ANIMAL.format(x="one majestic silver white stag steed made of moonlight, four strong legs, huge red crystal antlers, glowing white mane, thin red glowing cracks on the skin, black and silver saddle"), 1024, 1024),
	"ret_vera": (LUNA_RET + "a young warrior princess with long white silver hair, pale skin, small silver crown, grey sad and brave eyes, black armor collar", 1024, 1024),
	"ret_roja": (LUNA_RET + "a majestic angry goddess with deep crimson glowing skin with moon craters, long dark red hair, broken crescent crown, burning white eyes, one single silver tear", 1024, 1024),
	"ret_madre": (LUNA_RET + "a warm golden honey colored woman spirit of the smallest moon, soft shining skin, simple flower crown, loving smile, freckles of light", 1024, 1024),
	"lam_mesa": ("wide cinematic dark fantasy painting, a gigantic round table inside a red crystal hall, seven colossal luminous women of different colors sit around it, blue, silver, golden, pearl, black starry, pale green and crimson, a small young queen and her white haired twin sister stand on the table holding hands, painterly, epic and tender, no text", 1600, 896),
	"lam_luna": ("wide cinematic dark fantasy painting, a small wooden boat with a young queen with long black hair, a white stag and a few companions floats into a huge crack in a gigantic red moon, silver light inside, painterly, epic, no text", 1600, 896),
	"esc_jefe_luna": ("wide cinematic dark fantasy painting, a colossal crimson moon goddess with very long dark red hair and a broken crescent crown leans over her empty table with burning white eyes, red crystals flying, face in the upper third, painterly, dramatic light, no text", 1600, 896),
	"sala_espejos": ("side view seamless game background, inside of an endless hall of tall silver mirrors with red crystal frames, the mirrors show blurred warm memories of a castle, dark floor with reflections along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"sala_mesa": ("side view seamless game background, inside of a colossal crimson crystal dining hall, giant silver candelabra, very tall empty chairs in the back, red curtains, moonlight falling from a round hole in the ceiling, flat polished dark floor along the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
})
LUNA_ACTO_ED.update({
	"ciudad1_luna": (_LUN + "one small shelter made of three leaning red crystals with a silver cloth roof and a white lamp", 1152, 896, "M"),
	"ciudad2_luna": (_LUN + "one large hall of black stone and silver with a wide dark red curved roof, big round door in the center, white glowing windows", 1280, 1024, "M"),
	"ciudad3_luna": (_LUN + "one tall fortress of black stone and red crystal, two square towers with sharp crystal tips, big gate in the center, silver banners, white lit windows", 1280, 1152, "M"),
	"ciudad4_luna": (_LUN + "one wide gothic black cathedral like castle with a big round silver rose window like a full moon, red crystal spikes, arched gate in the center", 1408, 1152, "M"),
	"ciudad5_luna": (_LUN + "one majestic palace of black stone, silver and glowing red crystal, five sharp towers, a colossal silver crescent moon standing above the great gate in the center", 1536, 1280, "M"),
	"casa_a_luna": (_LUN + "one small round cottage of dark stone with a dome roof of red crystal and one white glowing window", 1024, 896, "M"),
	"casa_b_luna": (_LUN + "one narrow two floor house of black stone with a dark red roof and silver moon ornaments, white glowing windows", 832, 1088, "M"),
	"casa_n2_luna": (_LUN + "one two floor mirror maker workshop of dark wood and black stone with many silver mirrors hanging in front", 1024, 1024, "M"),
	"arbol_luna": ("one tall pale silver leafless tree with a twisted trunk and small glowing white flowers, tiny red crystals on the roots", 896, 1280, "M"),
	"portal_luna": (_LUN + "one evil portal shaped like a giant broken silver mirror frame with sharp red crystals growing around, the big empty oval opening in the center filled with flat pure black", 1152, 1152, "M"),
	"fin_luna": (_LUN + "one colossal closed door of red crystal with a silver moon relief and seven keyholes", 1536, 1024, "M"),
	"v_silla": (_LUN + "one colossal tall empty throne chair of silver and dark wood, unlit, dust and cobwebs", 832, 1280, "M"),
	"v_silla_luz": (_LUN + "one colossal tall throne chair of polished silver and dark wood glowing with soft white moonlight, moon flowers around", 832, 1280, "M"),
	"v_espejo_grande": (_LUN + "one gigantic standing silver mirror with an ornate red crystal frame, dark reflective glass with a faint warm light inside", 1024, 1280, "M"),
	"v_puerta_mesa": (_LUN + "one enormous double door of silver and red crystal half open with warm light coming from inside", 1152, 1280, "M"),
	"v_candelabro": (_LUN + "one colossal silver candelabra with seven tall candles, all extinguished", 1024, 1280, "M"),
	"v_candelabro_on": (_LUN + "one colossal silver candelabra with seven tall candles burning with white moon fire", 1024, 1280, "M"),
	"hito_cuna": (_LUN + "one gigantic old silver baby cradle shaped like a crescent moon, empty, dusty", 1152, 1024, "M"),
	"monumento_luna": (_LUN + "one majestic monument, silver statue of two little girls holding hands with one crown between them, black stone pedestal", 896, 1216, "M"),
	"pieza_luna": (_LUN + "one single giant glowing red crystal shard with a silver light inside", 832, 832, "M"),
	"barco_luna": ("one small elegant silver boat shaped like a crescent moon with a white glowing sail, exact side view facing right", 1280, 1024, "M"),
	"ag_luna": ("one giant pale ghost whale swimming, strict side view facing right, translucent silver with thin red glowing cracks, whole body horizontal", 1408, 704, "M"),
	"d_cristal_rojo": ("one cluster of tall sharp glowing dark red crystals, exact side view, flat horizontal bottom", 832, 896, "M"),
	"d_flor_luna": ("one cluster of white glowing moon flowers with silver leaves, exact side view, flat horizontal bottom", 832, 640, "M"),
	"d_espejo_roto": ("one old standing oval silver mirror with broken glass, exact side view, flat horizontal bottom", 640, 960, "M"),
	"d_juguetes": ("one pile of old wooden toys, a rocking horse, a doll with a crown and wooden blocks, dusty, exact side view, flat horizontal bottom", 960, 704, "M"),
	"d_reloj": ("one tall old broken grandfather clock with a moon face stopped at midnight, exact side view, flat horizontal bottom", 576, 1088, "M"),
	"d_velas_luna": ("one cluster of tall white candles with silver flames on a dark rock, exact side view, flat horizontal bottom", 768, 704, "M"),
	"p_esquirla": ("one single sharp glowing red crystal shard flying with a short trail to the left, exact side view facing right, nothing else", 1024, 448, "M"),
	"p_media_luna": ("one single glowing white crescent moon blade slash, exact side view facing right, nothing else", 768, 768, "M"),
})

## v26: pueblos del Hielo, del Sol y del Fuego, y aldeas que se vencen, se arrasan o se gobiernan.
_ARC = "the foot of the building is hidden by snow drifts, small ice crystals, bone tools and round frosty stones on a flat horizontal ground line, no stone platform under it, "
_SOL = "the foot of the building is hidden by golden dune sand, dry reeds, clay jars and pale stones on a flat horizontal ground line, no stone platform under it, "
_IGN = "the foot of the building is hidden by black volcanic rocks, glowing embers, ash and burnt grass on a flat horizontal ground line, no stone platform under it, "
LUNA_ACTO.update({
	"calle_ceniza": ("side view seamless game background, inside of a small village of the fire folk at dusk, round black basalt houses with glowing orange cracks, forges, chains and copper chimneys, ash falling, volcano far behind, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_nieve": ("side view seamless game background, inside of a small arctic village at night, white igloos and whale bone and hide tents with warm light inside, sled, drying racks, green aurora in the sky, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_desierto": ("side view seamless game background, inside of a small ancient sand stone village at sunset, flat roof houses with painted columns, turquoise and gold details, palm trees, cloth awnings, obelisk far behind, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_costa": ("side view seamless game background, inside of a small stormy fishing village on wooden piles, houses made of old ship hulls, ropes, nets, lanterns, grey sea behind, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_selva": ("side view seamless game background, inside of a small jungle village, round leaf roof houses on giant roots, hanging bridges, gold and jade masks, glowing pollen, giant trees behind, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_farol": ("side view seamless game background, inside of a small night village of white paper houses with warm light inside, strings of round paper lanterns, dark blue trees, red spider lilies, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_hundida": ("side view seamless game background, inside of a small underwater village inside a glass dome, houses of giant sea shells and coral, soft turquoise light, kelp garden, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_cielo": ("side view seamless game background, inside of a small village on a floating island over golden clouds, white round houses with blue cone roofs, wind mills and colorful flags, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_luna": ("side view seamless game background, inside of a small village inside the red moon, black stone houses with red crystal roofs, silver trees, white windows, dark red sky, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"calle_ruinas": ("side view seamless game background, inside of a small medieval village at night, half timbered houses, stone well, wooden stalls, torches, castle ruins far behind, empty street running along the bottom, flat ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
	"t_cazahielo": (_TROPA.format(x="an arctic people warrior human with warm brown skin and a kind strong face, thick white and grey fur parka with bone and blue bead ornaments, fur trousers and boots, fur hood down on the shoulders, small blue face paint"), 1024, 1024),
	"t_solar": (_TROPA.format(x="an ancient desert river kingdom human with dark brown skin, white pleated linen, wide golden and turquoise collar, bronze scale chest armor, white and gold striped head cloth, knee length linen skirt, sandals"), 1024, 1024),
	"t_forjador": (_TROPA.format(x="a fire folk human with dark charcoal skin covered by thin glowing orange cracks, short beard of embers, black iron and copper armor, huge heavy leather apron with metal plates, thick arms, bald head with small flames"), 1024, 1024),
	"t_yrsa": (_TROPA.format(x="a tough northern woman beast tamer about forty years old, pale skin with freckles, long braided blond grey hair, white wolf fur cloak, dark blue leather armor, leather trousers, high fur boots, scar on the cheek"), 1024, 1024),
	"t_nefru": (_TROPA.format(x="a young elegant desert priestess queen of the sun, dark brown skin, short black hair with golden beads, tall golden sun crown, white pleated long dress covering chest and shoulders with a slit at the front ending at the shins, golden collar and bracelets, sandals"), 1024, 1024),
	"t_ignar": (_TROPA.format(x="a huge old fire folk king blacksmith, charcoal skin with glowing orange cracks, long beard of real fire, crown of black iron, copper shoulder plates, heavy leather and chain skirt, bare strong arms, iron boots"), 1024, 1024),
	"ret_nefru": (LUNA_RET + "a young elegant desert priestess of the sun, dark brown skin, short black hair with golden beads, tall golden sun crown, golden and turquoise collar, white linen, calm proud smile", 1024, 1024),
	"ret_ignar": (LUNA_RET + "a huge old fire folk king blacksmith, charcoal skin with glowing orange cracks, long beard of real fire, black iron crown, tired kind eyes", 1024, 1024),
	"ret_rey_a": (LUNA_RET + "a thin old careful woman accountant with round glasses, ink stained fingers, simple brown dress and a small modest silver crown too big for her", 1024, 1024),
	"ret_rey_b": (LUNA_RET + "a big scarred cheerful soldier man with a broken nose, dented armor and a small golden crown worn sideways", 1024, 1024),
	"ret_rey_c": (LUNA_RET + "a very young curly haired carpenter woman with wood shavings in her hair, leather apron, pencil behind the ear and a crown made of twigs", 1024, 1024),
	"lam_conquista": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag enters the open gate of a small village, villagers throw flowers and hang blue banners, a new humble king kneels, sunrise, hopeful, painterly, no text", 1600, 896),
	"lam_arrasa": ("wide cinematic dark fantasy painting, a young queen with long black hair on a white stag seen from behind looks at a small village burning at night, carts full of gold coins, black smoke, nobody left, sad and heavy mood, painterly, no text", 1600, 896),
})
LUNA_ACTO_ED.update({
	"ciudad1_nieve": (_ARC + "one small round igloo with a glowing entrance tunnel and a small hide tent beside it", 1152, 896, "M"),
	"ciudad2_nieve": (_ARC + "one large longhouse made of whale bones, white fur hides and driftwood with a round snow roof, warm light in the door", 1280, 1024, "M"),
	"ciudad3_nieve": (_ARC + "one tall ice fortress of clear blue ice blocks with two round towers, whale rib gate in the center, white fur banners", 1280, 1152, "M"),
	"ciudad4_nieve": (_ARC + "one wide frozen palace of blue ice and white stone with a giant round dome, carved narwhal tusks at the gate, warm windows", 1408, 1152, "M"),
	"ciudad5_nieve": (_ARC + "one majestic ice palace with five tall crystal ice towers, golden warm windows, a colossal ice bear statue above the central gate", 1536, 1280, "M"),
	"casa_a_nieve": (_ARC + "one small round igloo house with a wooden door, fur curtains and a chimney with smoke", 1024, 896, "M"),
	"casa_b_nieve": (_ARC + "one tall narrow hide and bone tent house of two floors with blue painted patterns and a warm window", 832, 1088, "M"),
	"casa_n2_nieve": (_ARC + "one two floor hunter workshop made of driftwood and whale bones with hanging fish, furs and harpoons", 1024, 1024, "M"),
	"ciudad1_desierto": (_SOL + "one small sandstone hut with a white and turquoise cloth awning and a clay oven", 1152, 896, "M"),
	"ciudad2_desierto": (_SOL + "one large sandstone hall with four painted lotus columns and a flat roof with palm leaves, tall door in the center", 1280, 1024, "M"),
	"ciudad3_desierto": (_SOL + "one tall sandstone fortress with two sloped pylon towers, golden trims, big gate in the center, turquoise banners", 1280, 1152, "M"),
	"ciudad4_desierto": (_SOL + "one wide temple palace with a row of painted columns, sloped walls with painted golden sun symbols, two sitting stone lion statues at the gate", 1408, 1152, "M"),
	"ciudad5_desierto": (_SOL + "one majestic golden step pyramid palace with a glowing golden tip, sloped pylon gate in the center, two tall obelisks, white and turquoise flags", 1536, 1280, "M"),
	"casa_a_desierto": (_SOL + "one small mud brick house with a flat roof, a wooden ladder and a white door curtain", 1024, 896, "M"),
	"casa_b_desierto": (_SOL + "one tall narrow sandstone house of three floors with small windows, wooden beams and a rooftop garden", 832, 1088, "M"),
	"casa_n2_desierto": (_SOL + "one two floor pottery and perfume workshop with an open front, clay jars, colorful cloths and a striped awning", 1024, 1024, "M"),
	"ciudad1_ceniza": (_IGN + "one small shelter of black volcanic stone with a copper chimney and a burning forge fire", 1152, 896, "M"),
	"ciudad2_ceniza": (_IGN + "one large round hall of black basalt with a copper dome roof, glowing orange windows and iron door in the center", 1280, 1024, "M"),
	"ciudad3_ceniza": (_IGN + "one tall black basalt fortress with two square forge towers with fire bowls on top, iron gate in the center, dark orange banners", 1280, 1152, "M"),
	"ciudad4_ceniza": (_IGN + "one wide volcanic citadel of basalt columns with glowing lava channels on the walls, giant round copper furnace door in the center", 1408, 1152, "M"),
	"ciudad5_ceniza": (_IGN + "one majestic black iron and basalt palace with five chimney towers with fire on top, a colossal copper hammer emblem above the glowing gate", 1536, 1280, "M"),
	"casa_a_ceniza": (_IGN + "one small round house of black lava stone with a copper cone roof and a glowing round window", 1024, 896, "M"),
	"casa_b_ceniza": (_IGN + "one tall narrow basalt house of two floors with iron balconies and orange lit windows", 832, 1088, "M"),
	"casa_n2_ceniza": (_IGN + "one two floor blacksmith workshop of black stone and copper with an open front, anvils, chains and glowing metal", 1024, 1024, "M"),
	"bandera_roja": ("one tall wooden pole banner planted in the ground, long torn dark red cloth with a simple black crescent moon painted on it, a few stones at the foot", 640, 1280, "M"),
	"bandera_azul": ("one tall wooden pole banner planted in the ground, long royal blue cloth with a simple golden stag head painted on it, a few white flowers at the foot", 640, 1280, "M"),
	"ruina_pueblo": ("one wide cluster of burnt collapsed village houses, broken black beams, half a stone wall and a cold chimney, ash and rubble on a flat horizontal ground line, no stone platform under it", 1408, 768, "M"),
	"empalizada_pueblo": ("one wide wooden village palisade gate with two log posts, open gate in the center, rope, small shields hanging, on a flat horizontal ground line, no stone platform under it", 1280, 896, "M"),
})

## v27: los otros dos protagonistas. Iker, el furtivo que hirio al ciervo blanco, y Sira, hija de la traductora que leyo mal el trato.
LUNA_ACTO.update({
	"t_iker": (_TROPA.format(x="a lean weathered poacher about thirty five years old, short messy brown hair and stubble, patched dark green hooded short cloak with the hood down, worn brown leather vest over a grey shirt, leather bracers, dark trousers, high soft boots, a small red cloth tied on the left arm, tired honest eyes"), 1024, 1024),
	"t_sira": (_TROPA.format(x="a young moon mage woman about twenty years old, short curly dark hair, round thin glasses, ink stained fingers, long midnight blue scholar coat covering the chest with silver moon phases embroidery, open at the front below the waist, white shirt with high collar, dark trousers, short boots, a wide belt with small paper scrolls"), 1024, 1024),
	"t_mula": (_ANIMAL.format(x="one strong stubborn brown mule with long ears, four strong legs, short dark mane, old leather saddle, two small rolled blankets and a brass bell"), 1024, 1024),
	"t_carnero": (_ANIMAL.format(x="one giant majestic black ram steed with four strong legs, thick black wool with silver ink stains, two huge curved silver horns shaped like crescent moons, calm yellow eyes, dark blue and silver saddle"), 1024, 1024),
	"ret_iker": (LUNA_RET + "a lean weathered poacher about thirty five years old, short messy brown hair and stubble, dark green hood down, red cloth, tired honest eyes, half smile", 1024, 1024),
	"ret_sira": (LUNA_RET + "a young mage woman about twenty years old, short curly dark hair, round thin glasses reflecting the moon, midnight blue coat with silver moon embroidery, ink on the cheek, curious stubborn look", 1024, 1024),
	"lam_iker1": ("wide cinematic dark fantasy painting, a poacher in a green hood kneels in a snowy moonlit forest holding an empty bow, far away a glowing white stag with one arrow in its shoulder looks back at him, huge red moon, painterly, sad, no text", 1600, 896),
	"lam_iker2": ("wide cinematic dark fantasy painting, a poacher in a green hood without bow puts his hand gently on the neck of a glowing white stag, a broken arrow on the grass, sunrise, painterly, tender, no text", 1600, 896),
	"lam_sira1": ("wide cinematic dark fantasy painting, a young woman with round glasses reads an ancient giant stone tablet covered with glowing unreadable red symbols at night, holding a candle, ink bottles and scrolls around, painterly, mysterious, no letters", 1600, 896),
	"lam_sira2": ("wide cinematic dark fantasy painting, a young woman with round glasses paints one silver stroke on a giant red stone tablet, the red glow turns into silver light, a black ram with crescent horns beside her, painterly, hopeful, no letters", 1600, 896),
	"p_orbe": ("one single glowing magic orb of pale blue and violet moonlight with a small silver crescent inside and a soft trail to the left, exact side view, nothing else", 768, 768),
})

## v28: el pueblo del Hielo entero: seis tropas, cuatro heroes, tres vecinos, murallas, torres, tienda y montura.
_INU = "an arctic people human with warm brown skin, "
LUNA_ACTO.update({
	"t_hondera": (_TROPA.format(x=_INU + "a slim young adult woman with two long black braids, short white fox fur jacket with blue embroidery, a leather pouch belt full of round ice stones, dark hide trousers, white fur boots"), 1024, 1024),
	"t_trampero": (_TROPA.format(x=_INU + "a stocky bearded old man with wooden slit snow goggles on the forehead, patched brown bear fur coat ending at the thighs, thick rope coils across the chest, hide trousers, big fur boots"), 1024, 1024),
	"t_aurora": (_TROPA.format(x=_INU + "a tall thin shaman with a white owl bone mask covering the upper face, long dark blue fur robe open at the front ending at the shins with green and violet aurora patterns, feathers on the shoulders, fur boots"), 1024, 1024),
	"t_tamborera": (_TROPA.format(x=_INU + "a strong cheerful round adult woman, red and white fur parka ending at the thighs with many little bone charms, short black hair, red face paint lines, thick mittens, fur boots"), 1024, 1024),
	"t_jinetelobo": (_TROPA.format(x=_INU + "a lean fierce adult rider, tight black and white wolf fur armor, wolf head hood down on the back, bone shoulder plates, blue war paint across the eyes, hide trousers, fur boots"), 1024, 1024),
	"t_osoblanco": (_ANIMAL.format(x="one huge white polar war bear with heavy blue ice and bone armor plates on the back and the head, thick legs"), 1024, 1024),
	"t_loboblanco": (_ANIMAL.format(x="one giant grey and white arctic wolf with a red leather harness and a small fur saddle, tail hanging behind"), 1024, 1024),
	"t_uki": (_TROPA.format(x=_INU + "a very old silent fisherman, long thin white beard, enormous pale seal skin coat ending at the knees with fish bone buttons, wide fur hat, hide trousers, seal boots"), 1024, 1024),
	"t_siku": (_TROPA.format(x=_INU + "a proud adult woman sculptor with short white hair, sleeveless dark blue leather vest over a thick grey wool shirt, arms covered with frost, belt with small pouches, hide trousers, crystal ice bracers, fur boots"), 1024, 1024),
	"t_tarrak": (_TROPA.format(x=_INU + "a gigantic very broad whale hunter man, black hair in a top knot, whale tattoos on the arms, black seal leather armor with whale bone ribs on the chest, thick hide trousers, heavy boots"), 1024, 1024),
	"t_nanuq": (_TROPA.format(x=_INU + "a small cheerful young adult woman with a huge white owl feather cape on the shoulders, round snow owl hood down, light grey fur dress over trousers ending at the knees, feather boots"), 1024, 1024),
	"t_aldeano_hielo": (_TROPA.format(x=_INU + "a simple young villager man, plain beige and brown fur parka, hide trousers and boots, black hair"), 1024, 1024),
	"t_constructor_hielo": (_TROPA.format(x=_INU + "a sturdy adult builder woman, rolled sleeves grey fur coat, wide leather belt with bone pegs, hide trousers, fur boots, hair in a bun"), 1024, 1024),
	"t_granjero_hielo": (_TROPA.format(x=_INU + "an old smiling fisher farmer man, yellow brown seal skin apron over a white fur parka, wool cap, hide trousers, fur boots"), 1024, 1024),
	"ret_uki": (LUNA_RET + "a very old silent arctic fisherman with warm brown skin, long thin white beard, wide fur hat, pale eyes, a hint of a smile", 1024, 1024),
	"ret_siku": (LUNA_RET + "a proud adult arctic woman sculptor with warm brown skin, short white hair, frost on her cheeks, dark blue leather vest, sharp look", 1024, 1024),
	"ret_tarrak": (LUNA_RET + "a gigantic arctic whale hunter man with warm brown skin, black top knot, whale tattoos on the neck, whale bone armor, laughing", 1024, 1024),
	"ret_nanuq": (LUNA_RET + "a small cheerful young adult arctic woman with warm brown skin, white owl feather cape, a snowy owl on her shoulder, curious big eyes", 1024, 1024),
})
LUNA_ACTO_ED.update({
	"muro1_nieve": ("one short section of a defensive wall made of tall sharpened whale ribs and packed snow tied with rope, front view", 768, 768, "M"),
	"muro2_nieve": ("one short thick section of a defensive wall made of big rough pale blue ice blocks with a row of bone spikes on top, front view", 768, 960, "M"),
	"muro3_nieve": ("one short thick section of a tall fortified wall of carved blue ice blocks with driftwood beams, battlements of ice and a white and blue fur banner, front view", 768, 1152, "M"),
	"muro4_nieve": ("one short thick section of a colossal wall of dark blue crystal ice with glowing pale runes inside, huge mammoth tusks curving outward, spiky battlements, two white banners, front view", 768, 1216, "M"),
	"torre_nieve": ("one tall watchtower made of whale bones and driftwood on four legs with a railed platform and a small white hide roof, ropes, front view", 768, 1280, "M"),
	"torre3_nieve": ("one tall round tower of blue ice blocks with an open platform on top, tusks as battlements and a cone roof of white fur, front view", 768, 1408, "M"),
	"puesto_nieve": (_ARC + "one small open market stall made of bones and white hides with hanging fish, furs and bone tools on a counter, no people", 1024, 896, "M"),
	"establo_nieve": (_ARC + "one low wide kennel stable of driftwood and hides for giant wolves, with straw, chains and a wooden sled leaning on it, no animals", 1152, 896, "M"),
})

## v28: la ciudad oscura de dentro de las guaridas y los cepos del trampero.
_OSC = "black wet rock, giant bones, dark red glowing veins and membranes, dark fantasy monster architecture, flat horizontal ground line, no stone platform under it, no characters, "
LUNA_ACTO_ED.update({
	"g_puerta": (_OSC + "one colossal closed gate of a monster city, two black iron and bone doors between two horned towers, a red glowing eye above the doors, side facing the viewer", 1024, 1280, "V"),
	"g_colmena": (_OSC + "one organic monster nest hive with four glowing red cocoons and a dark round opening in the middle", 1024, 896, "V"),
	"g_aguja": (_OSC + "one tall thin twisted black spire tower with a floating violet crystal burning on the top", 768, 1408, "V"),
	"g_casa1": (_OSC + "one crooked monster house made of black rock and ribs with small red windows and a spiky roof", 1024, 896, "V"),
	"g_casa2": (_OSC + "one tall crooked monster tower house of three floors with chains, bone balconies and red lanterns", 832, 1152, "V"),
	"g_casa3": (_OSC + "one low monster forge with a red fire mouth, skulls, hanging hooks and a crooked chimney", 1152, 896, "V"),
	"cepo": ("one open iron and bone bear trap with jagged jaws lying flat on snow, side view", 768, 512, "V"),
	"cepo_cerrado": ("one closed iron and bone bear trap with jagged jaws snapped shut, side view", 768, 512, "V"),
})
LUNA_ACTO.update({
	"ciudad_oscura": ("side view seamless game background, a huge underground monster city seen from far away inside a gigantic black cave, crooked towers of rock and bone with hundreds of small red windows, bridges of ribs, red river of light, hanging chains, dark red mist, flat dark ground at the bottom, painterly dark fantasy, empty foreground, no characters, no text", 2048, 720),
})

LUNA_ACTO_ED["estatua_sol"] = ("one tall white and golden stone obelisk with carved hieroglyphs, a glowing golden pyramid tip and two small stone cobras at the base, standing on a small sandstone step, front view", 768, 1216, "M")
LUNA_ACTO_ED["estatua_selva"] = ("one tall living wall of twisted roots growing from the ground with a carved wooden totem face in the middle, green leaves, small glowing green eyes, thorns, front view, nothing else", 768, 960, "M")
LUNA_ACTO_ED["estatua_luna"] = ("one glowing pale blue and violet crystal flower growing from a small white moon rock, tall sharp crystal petals, soft inner light, front view, nothing else", 768, 960, "M")
LUNA_ACTO_ED["estatua_hielo"] = ("one tall carved blue ice statue of a bear warrior standing guard with a big ice shield, translucent, glowing cold light inside, facing right, full body, small snow base", 768, 1152, "M")

## v30: el pueblo del Sol y el pueblo del Fuego. Misma lista que el Hielo.
_SOLP = "an ancient desert people human with dark brown skin, "
_FUEP = "a volcano people human with grey ash stained skin, "
LUNA_ACTO.update({
	"t_salvera": (_TROPA.format(x=_SOLP + "a slim young adult woman river archer, short black bob hair with golden beads, white linen short tunic ending at the thighs with turquoise belt, golden collar, leather bracers, sandals with leg straps"), 1024, 1024),
	"t_embalsamador": (_TROPA.format(x=_SOLP + "a tall thin solemn adult man wearing a black jackal half mask over the eyes, bare arms wrapped in linen bandages, long white and black linen skirt ending at the shins, golden collar, belt with small clay jars, sandals"), 1024, 1024),
	"t_cobrera": (_TROPA.format(x=_SOLP + "an elegant adult woman snake charmer, long black braid, emerald green cloth top and short skirt over baggy trousers, golden snake bracelets around the arms, a golden cobra headband, sandals"), 1024, 1024),
	"t_espejero": (_TROPA.format(x=_SOLP + "a strong bald adult man temple guard, bare chest with a wide golden sun pectoral, orange and white knee length kilt, golden greaves and bracers, golden sunburst headpiece behind the head, sandals"), 1024, 1024),
	"t_camellera": (_TROPA.format(x=_SOLP + "a fierce adult desert rider woman, sand colored head scarf covering the hair, bronze scale vest, red sash, loose beige trousers, tall leather boots"), 1024, 1024),
	"t_camello": (_ANIMAL.format(x="one tall strong light brown war camel with one hump, red and gold woven saddle blanket, small bronze plates on the chest, golden tassels on the reins"), 1024, 1024),
	"t_coloso": (_TROPA.format(x="a massive living sandstone golem statue of a pharaoh warrior, very broad cracked stone body, thick arms and legs, faded blue and gold paint, glowing amber eyes, hieroglyph carvings, stone kilt"), 1024, 1024),
	"t_imhet": (_TROPA.format(x=_SOLP + "a wise old man architect with a short white beard, clean white knee length robe with a blue geometric hem, measuring rope coils across the chest, golden square amulet, a rolled papyrus in the belt, sandals"), 1024, 1024),
	"t_selka": (_TROPA.format(x=_SOLP + "a dangerous adult scorpion queen woman, black hair in many braids, black and dark red scorpion shell armor with segmented shoulder plates, short armored skirt over dark trousers, golden crown shaped like a scorpion, black boots"), 1024, 1024),
	"t_horan": (_TROPA.format(x=_SOLP + "a tall imposing adult judge man with a falcon shaped golden helmet, dark blue and gold long feathered cape on the back, white pleated knee length kilt, golden breastplate with a balance scale symbol, golden greaves"), 1024, 1024),
	"t_ramsa": (_TROPA.format(x=_SOLP + "a cocky muscular adult charioteer man with short black hair and a small goatee, red leather armor vest with golden studs, white knee length kilt, golden arm rings, red cloth headband, leather boots"), 1024, 1024),
	"t_aldeano_sol": (_TROPA.format(x=_SOLP + "a simple young villager man, plain white linen knee length kilt and a beige shoulder cloth, short black hair, sandals"), 1024, 1024),
	"t_constructor_sol": (_TROPA.format(x=_SOLP + "a sturdy adult stone mason man, sleeveless beige tunic with dust, wide leather belt with pouches, white head cloth, short trousers, sandals"), 1024, 1024),
	"t_granjero_sol": (_TROPA.format(x=_SOLP + "a smiling adult farmer woman, pale yellow linen dress ending at the knees with a green sash, straw hat, sandals"), 1024, 1024),
	"ret_imhet": (LUNA_RET + "a wise old desert architect with dark brown skin, short white beard, white robe with blue geometric collar, calm proud smile", 1024, 1024),
	"ret_selka": (LUNA_RET + "a dangerous desert scorpion queen woman with dark brown skin, many black braids, golden scorpion crown, black shell armor, cold smile", 1024, 1024),
	"ret_horan": (LUNA_RET + "an imposing desert judge man with dark brown skin wearing an open golden falcon helmet, dark blue feather cape, stern eyes lined with kohl", 1024, 1024),
	"ret_ramsa": (LUNA_RET + "a cocky desert charioteer man with dark brown skin, small goatee, red headband, red leather armor with golden studs, confident grin", 1024, 1024),
	"t_mortero": (_TROPA.format(x=_FUEP + "a tough adult artillery woman, short spiky red hair, thick dark leather apron over a grey shirt, brass goggles on the forehead, belt with round iron bombs, heavy trousers and boots"), 1024, 1024),
	"t_lanzallamas": (_TROPA.format(x=_FUEP + "a burly adult man with a round iron furnace strapped on the back, a brass welding mask, dark red leather coat ending at the knees, thick gloves, heavy boots"), 1024, 1024),
	"t_fundidor": (_TROPA.format(x=_FUEP + "a kind strong bald adult smelter man, grey beard with ember glow, leather apron with burn marks, bare arms, belt with tongs and iron rivets, thick trousers, heavy boots"), 1024, 1024),
	"t_ceniza": (_TROPA.format(x=_FUEP + "a lean hooded adult assassin, dark grey tattered short cloak and hood, black cloth over the mouth, faint orange glowing cracks on the arms, tight dark clothes, soft boots"), 1024, 1024),
	"t_sabueso": (_ANIMAL.format(x="one big muscular hound made of cracked black volcanic rock with glowing orange lava inside the cracks, iron spiked collar, four strong legs, short tail"), 1024, 1024),
	"t_escoria": (_TROPA.format(x="a massive titan golem made of dark iron slag and black rock plates with molten orange metal between the plates, very broad shoulders, small head without neck, thick arms and legs"), 1024, 1024),
	"t_sahra": (_TROPA.format(x=_FUEP + "a graceful adult fire dancer woman, long dark red hair in a high ponytail, black and orange cropped top and flame shaped skirt over tight black trousers, golden anklets, bare arms with ember tattoos"), 1024, 1024),
	"t_golo": (_TROPA.format(x=_FUEP + "a very broad old blind miner man, white cloth over the eyes, long braided grey beard, iron miner helmet, dark brown leather coat ending at the thighs, thick trousers, huge iron boots"), 1024, 1024),
	"t_brida": (_TROPA.format(x=_FUEP + "a tall solemn adult bell ringer woman, shaved sides and long black hair, dark bronze breastplate shaped like a bell, long dark red skirt ending at the shins open in front, bronze bracers, boots"), 1024, 1024),
	"t_cardo": (_ANIMAL.format(x="one heavy horned drake lizard beast like a giant komodo dragon, no wings at all, smooth bare back with a row of small spikes, dark red and black scales, broken iron chains around the neck and the front legs, orange glow in the throat, curved ram horns, four thick strong legs, long tail"), 1024, 1024),
	"t_aldeano_fuego": (_TROPA.format(x=_FUEP + "a simple young villager man, dark grey rough shirt, brown vest, patched trousers, worn boots, soot on the face"), 1024, 1024),
	"t_constructor_fuego": (_TROPA.format(x=_FUEP + "a sturdy adult builder woman, rolled sleeves rust red shirt, leather apron, iron tool belt, hair under a cloth, heavy boots"), 1024, 1024),
	"t_granjero_fuego": (_TROPA.format(x=_FUEP + "an old farmer man, dark ochre tunic ending at the thighs, wide leather hat, white moustache, thick trousers, boots"), 1024, 1024),
	"ret_sahra": (LUNA_RET + "a graceful volcano fire dancer woman with ash grey skin, dark red high ponytail, ember tattoos glowing on her cheek, playful look", 1024, 1024),
	"ret_golo": (LUNA_RET + "a very broad old blind miner man with ash grey skin, white cloth over the eyes, braided grey beard, iron miner helmet with a small lamp, gentle smile", 1024, 1024),
	"ret_brida": (LUNA_RET + "a tall solemn bell ringer woman with ash grey skin, shaved sides and long black hair, dark bronze armor, sad determined eyes", 1024, 1024),
	"ret_cardo": (LUNA_RET + "the head of a young dark red and black dragon with curved horns, broken iron chain around the neck, orange glow in the throat, intelligent golden eyes", 1024, 1024),
})
LUNA_ACTO_ED.update({
	"muro1_desierto": ('one short freestanding palisade segment made of thick palm logs and sun dried mud bricks tied with rope, pointed tops, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_desierto": ('one tall narrow block of defensive wall made of big warm yellow sandstone blocks with bronze spikes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 960, "M"),
	"muro3_desierto": ('one tall narrow fortified gate tower block of warm yellow sandstone with painted blue and red hieroglyph bands, stepped battlements and one white and gold banner hanging in the center, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_desierto": ("one short thick section of a colossal temple wall of polished white and golden stone with a huge golden sun disc in the middle, two carved falcon statues at the sides, battlements covered with gold, front view", 768, 1216, "M"),
	"torre_desierto": ("one tall square sandstone watchtower with an open platform on top under a striped white and red cloth awning, front view", 768, 1280, "M"),
	"torre3_desierto": ("one tall slim temple tower of white stone with golden bands, an open platform on top with columns and a golden pyramid roof, front view", 768, 1408, "M"),
	"puesto_desierto": ('one small open bazaar stall with colorful striped cloth roof, clay jars, spices, bronze tools and carpets, desert, dry, no snow, no people, no ground, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 896, 896, "M"),
	"establo_desierto": ('one wide open stable shed of mud bricks and palm wood with palm leaf roof, straw, water jars and woven saddles hanging, desert, dry, no snow, no animals, no ground, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1152, 896, "M"),
	"muro1_ceniza": ('one short freestanding palisade segment made of thick scorched black vertical logs reinforced with rusty iron plates, pointed tops with ember glow, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_ceniza": ('one tall narrow block of defensive wall made of big rough black basalt blocks with orange lava glow between the stones and rusty iron spikes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 960, "M"),
	"muro3_ceniza": ('one tall narrow fortified gate tower block of basalt and riveted dark iron plates, battlements with two small burning braziers and one dark red banner hanging in the center, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_ceniza": ("one short thick section of a colossal fortress wall of black iron and obsidian with rivers of molten metal running down inside carved channels, two huge anvil shaped buttresses, spiky battlements, front view", 768, 1216, "M"),
	"torre_ceniza": ("one tall square watchtower of dark iron beams and basalt with a railed platform and a rusty sheet metal roof, a hanging lantern, front view", 768, 1280, "M"),
	"torre3_ceniza": ("one tall round tower of black basalt with glowing lava cracks, an open platform on top with iron battlements and a chimney roof, front view", 768, 1408, "M"),
	"puesto_ceniza": ('one small open blacksmith market stall of dark wood and iron with rusty metal roof, hanging tools, round bombs, coal baskets and a small burning forge, no snow, no people, no ground, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 896, 896, "M"),
	"establo_ceniza": ('one wide low basalt kennel with heavy iron bars, chains and warm lava glow inside, volcanic, no snow, no animals, no ground, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1152, 896, "M"),
})

## v31: los pueblos del Mar y de la Selva.
LUNA_ACTO.update({
	"t_vigia": (_TROPA.format(x='a weathered seafaring human, a slim adult lookout woman, short blond hair under a blue bandana, striped blue and white shirt, brown leather vest, dark trousers rolled at the knee, boots, spyglass on the belt'), 1024, 1024),
	"t_espadachin": (_TROPA.format(x='a weathered seafaring human, an agile adult boarding swordsman, black hair in a ponytail, thin moustache, open white shirt, wide red sash, dark blue trousers, tall leather boots, gold earring'), 1024, 1024),
	"t_ancla": (_TROPA.format(x='a weathered seafaring human, a gigantic very broad bald sailor man, thick red beard, bare arms covered with blue tattoos, sleeveless striped shirt, wide leather belt, heavy rope coiled on one shoulder, dark trousers, big boots'), 1024, 1024),
	"t_canonera": (_TROPA.format(x='a weathered seafaring human, a tough adult gunner woman, brown curly short hair, long navy blue coat ending at the knees with brass buttons, black gloves, powder smoke on the face, belt with round shot, boots'), 1024, 1024),
	"t_redera": (_TROPA.format(x='a weathered seafaring human, an old strong fisherwoman, grey hair in a bun, yellow oilskin apron over a thick green sweater, fishing nets hanging from the belt, dark trousers, rubber boots'), 1024, 1024),
	"t_espuma": (_TROPA.format(x='a weathered seafaring human, a fierce adult rider woman, long white hair, sea green scale vest, dark teal trousers, shell shoulder plate, tall boots'), 1024, 1024),
	"m_espuma": (_ANIMAL.format(x='one strong pale blue grey horse with a long wavy white mane and tail like sea foam, four strong legs, dark teal saddle blanket with shells'), 1024, 1024),
	"t_tolo": (_TROPA.format(x='a weathered seafaring human, a very fat cheerful adult ship cook man, white stained apron over a red striped shirt, small white cap, big black moustache, rolled sleeves, dark trousers, boots'), 1024, 1024),
	"t_vesna": (_TROPA.format(x='a weathered seafaring human, a sly adult smuggler woman, long dark red hair, black wide brimmed hat, long black and purple coat ending at the knees, many hidden pockets, leather gloves, tall boots'), 1024, 1024),
	"t_anselmo": (_TROPA.format(x='a ghostly drowned ship helmsman man, pale teal skin, white long hair and beard like seaweed, torn old captain navy coat with barnacles ending at the knees, torn trousers, old boots'), 1024, 1024),
	"t_ines": (_TROPA.format(x='a weathered seafaring human, a clever young adult cartographer woman, brown hair in a bun with a quill, round glasses, sky blue jacket, map cases on the back, beige trousers, boots, compass necklace'), 1024, 1024),
	"t_aldeano_mar": (_TROPA.format(x='a weathered seafaring human, a simple young sailor man, plain white shirt, brown trousers, small knitted cap, worn boots'), 1024, 1024),
	"t_constructor_mar": (_TROPA.format(x='a weathered seafaring human, a sturdy adult ship carpenter man, brown beard, leather tool apron, rolled sleeves blue shirt, dark trousers, boots'), 1024, 1024),
	"t_granjero_mar": (_TROPA.format(x='a weathered seafaring human, a cheerful adult fisher farmer woman, straw hat, pale blue dress ending at the knees with a white apron, boots'), 1024, 1024),
	"ret_tolo": (LUNA_RET + 'a very fat cheerful ship cook man with a big black moustache, small white cap, red striped shirt, laughing', 1024, 1024),
	"ret_vesna": (LUNA_RET + 'a sly smuggler woman with long dark red hair, black wide brimmed hat, purple collar, one raised eyebrow, half smile', 1024, 1024),
	"ret_anselmo": (LUNA_RET + 'a ghostly drowned ship helmsman man, pale teal translucent skin, white seaweed beard, old captain hat with barnacles, sad glowing eyes', 1024, 1024),
	"ret_ines": (LUNA_RET + 'a clever young adult cartographer woman, brown hair in a bun with a quill, round glasses, sky blue jacket, compass necklace, curious smile', 1024, 1024),
	"t_boleadora": (_TROPA.format(x='a jungle people human with warm brown skin, a slim athletic adult huntress woman, long black hair with green feathers, leaf green top and short leather skirt, leather leg wraps, rope bolas on the belt'), 1024, 1024),
	"t_apicultora": (_TROPA.format(x='a jungle people human with warm brown skin, an adult beekeeper woman, wide woven straw hat with a thin veil lifted up, honey yellow dress ending at the knees over brown trousers, round wooden beehive strapped on the back, gloves, sandals'), 1024, 1024),
	"t_raicero": (_TROPA.format(x='a jungle people human with warm brown skin, an old thin druid man, long green moss beard, bark armor on the shoulders and forearms, dark brown leaf robe ending at the shins, small branches growing from the hair, bare feet'), 1024, 1024),
	"t_totemero": (_TROPA.format(x='a jungle people human with warm brown skin, a strong adult shaman man, colorful wooden bird mask on top of the head, red and blue feather collar, bare chest with white paint, long patterned loincloth, feather anklets'), 1024, 1024),
	"t_gorila": (_TROPA.format(x='a massive war gorilla standing upright like a man on two legs, black fur, wooden and stone armor plates on the shoulders and the chest, red war paint on the face, huge arms'), 1024, 1024),
	"t_jaguar": (_ANIMAL.format(x='one big muscular black spotted golden jaguar with a jade collar and green war paint stripes, four strong legs, long tail'), 1024, 1024),
	"t_yara": (_TROPA.format(x='a jungle people human with warm brown skin, a very old wise grandmother woman, long white braids, emerald green shawl with snake scale pattern, living green snake around the shoulders, brown dress ending at the shins, sandals'), 1024, 1024),
	"t_kavi": (_TROPA.format(x='a jungle people human with warm brown skin, a joyful young adult musician man, curly black hair with a red band, colorful striped poncho ending at the hips, many small bells, loose brown trousers, sandals'), 1024, 1024),
	"t_ixa": (_TROPA.format(x='a jungle people human with warm brown skin, a proud adult bird tamer woman, black hair with a tall crown of blue and yellow macaw feathers, feather cape on the shoulders, turquoise top, leather skirt over trousers, sandals'), 1024, 1024),
	"t_tuka": (_TROPA.format(x='a jungle people human with warm brown skin, a fierce adult jaguar warrior woman, jaguar pelt hood with ears, golden face paint, leather and jade armor on the chest, short spotted skirt, leg wraps, bare feet'), 1024, 1024),
	"t_aldeano_selva": (_TROPA.format(x='a jungle people human with warm brown skin, a simple young villager man, plain beige tunic ending at the thighs, green sash, short trousers, sandals'), 1024, 1024),
	"t_constructor_selva": (_TROPA.format(x='a jungle people human with warm brown skin, a sturdy adult builder man, leather harness, bare arms, headband, thick brown trousers, tool belt, sandals'), 1024, 1024),
	"t_granjero_selva": (_TROPA.format(x='a jungle people human with warm brown skin, a cheerful adult farmer woman, woven hat, orange dress ending at the knees with embroidered flowers, sandals'), 1024, 1024),
	"ret_yara": (LUNA_RET + 'a very old wise jungle grandmother with warm brown skin, long white braids, a living green snake around her shoulders, knowing smile', 1024, 1024),
	"ret_kavi": (LUNA_RET + 'a joyful young adult jungle musician man with warm brown skin, curly black hair, red band, colorful poncho, wooden flute in the hand, big smile', 1024, 1024),
	"ret_ixa": (LUNA_RET + 'a proud jungle bird tamer woman with warm brown skin, tall crown of blue and yellow macaw feathers, a colorful parrot on her shoulder, noble look', 1024, 1024),
	"ret_tuka": (LUNA_RET + "a fierce human young woman warrior with warm brown skin, her human face clearly visible with golden face paint and green eyes, wearing a jaguar fur hood with small ears over her black hair, jade necklace", 1024, 1024),
})
LUNA_ACTO_ED.update({
	"muro1_costa": ('one short freestanding barricade made of old ship planks, driftwood and barrels tied with rope and fishing nets, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_costa": ('one tall wide block of defensive wall made of a ship hull side with wooden planks, iron nails, barnacles and two round portholes, sharpened stakes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_costa": ('one tall fortified wall block of white grey coastal stone and dark ship beams, one bronze cannon in a gun port, battlements and one blue and white flag hanging in the center, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_costa": ('one colossal sea fortress wall block of blue grey stone with a huge golden ship figurehead of a mermaid in the middle, two bronze cannons, coral and lanterns, battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_costa": ('one tall watchtower made of a ship mast with a crow nest platform, rope ladders and a small white and blue sail roof on a wooden base, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_costa": ('one tall white stone lighthouse with blue stripes, an open balcony platform and a glowing lamp room on top, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_costa": ('one small open fish market stall of driftwood with a blue striped sail roof, fish, crates, ropes and lanterns, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_costa": ('one wide open stable shed made of an upside down boat hull on wooden posts, with straw, nets and barrels, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
	"muro1_selva": ('one short freestanding palisade segment made of bamboo and living roots tied with green vines, pointed tops, small leaves, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_selva": ('one tall wide block of defensive wall made of thick living tree trunks and roots with moss, orange mushrooms and thorns on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_selva": ('one tall fortified wall block of mossy grey green jungle temple stone with carved jaguar face, vines and stepped battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_selva": ('one colossal jungle temple wall block of carved green jade stone with a huge golden serpent head in the middle, giant roots growing around, glowing green runes, battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_selva": ('one tall watchtower tree house built around a living tree trunk with a round railed platform and a palm leaf roof, rope ladder, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_selva": ('one tall slim jungle stone temple tower covered with vines, open platform on top with a jade pyramid roof, glowing green runes, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_selva": ('one small open jungle market stall of bamboo with a palm leaf roof, colorful fruits, feathers, clay pots and masks, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_selva": ('one wide open bamboo stable shed with palm leaf roof and flowers, straw and wooden bowls, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
})

## v32: los pueblos de los Farolillos, el Mar hondo, el Viento y la Luna.
LUNA_ACTO.update({
	"t_arcopapel": (_TROPA.format(x='an east asian lantern town human, a slim adult archer woman, black hair in a high bun with a red ribbon, white and red folded paper armor over a short kimono ending at the thighs, dark trousers, sandals'), 1024, 1024),
	"t_zorro": (_ANIMAL.format(x='one big elegant white fox with red markings, a small glowing paper lantern tied to the collar, fluffy tail, four strong legs'), 1024, 1024),
	"t_leon": (_ANIMAL.format(x='one huge festival lion dance beast made of red and gold paper and silk, big round friendly head with large eyes and open mouth, golden mane, four strong legs'), 1024, 1024),
	"t_espadapapel": (_TROPA.format(x='an east asian lantern town human, a very agile adult swordswoman made of folded white origami paper armor with sharp edges, short black hair, red scarf, white paper mask on the side of the head, tight dark trousers, boots'), 1024, 1024),
	"t_caligrafo": (_TROPA.format(x='an east asian lantern town human, a thin old calligrapher man, long thin white beard, dark blue long robe open at the front ending at the shins with ink stains, small black hat, scrolls on the belt, sandals'), 1024, 1024),
	"t_velas": (_TROPA.format(x='an east asian lantern town human, a very old kind grandmother woman, white hair in a bun with small lit candles, orange shawl, long brown dress ending at the shins, wooden sandals'), 1024, 1024),
	"t_goro": (_TROPA.format(x='an east asian lantern town human, a tall theatrical puppeteer man, black and red coat ending at the knees, white face paint with red lines, many thin threads on the gloves, dark trousers, high boots'), 1024, 1024),
	"t_suri": (_TROPA.format(x='an east asian lantern town human, a cheerful young adult kite woman, two black buns, sky blue and yellow short jacket with ribbons, wide white trousers tied at the ankle, sandals'), 1024, 1024),
	"t_ren": (_TROPA.format(x='an east asian lantern town human, a lonely adult ronin swordsman, long black hair tied back, half of the clothes colored dark blue and the other half uncolored white like an unfinished ink painting, straw hat on the back, sandals'), 1024, 1024),
	"t_mei": (_TROPA.format(x='an east asian lantern town human, an elegant adult mask maker woman, half face white fox mask, purple kimono ending at the knees over dark leggings, many small theater masks hanging from the belt, boots'), 1024, 1024),
	"t_aldeano_farol": (_TROPA.format(x='an east asian lantern town human, a simple young villager man, plain grey short kimono jacket, dark trousers, sandals'), 1024, 1024),
	"t_constructor_farol": (_TROPA.format(x='an east asian lantern town human, a sturdy adult carpenter man, blue work jacket with rolled sleeves, white headband, tool belt, dark trousers, sandals'), 1024, 1024),
	"t_granjero_farol": (_TROPA.format(x='an east asian lantern town human, a smiling adult farmer woman, conical straw hat, pale green jacket, brown trousers, sandals'), 1024, 1024),
	"ret_goro": (LUNA_RET + 'a theatrical east asian puppeteer man, white face paint with red lines, black and red high collar, threads between his fingers, mysterious smile', 1024, 1024),
	"ret_suri": (LUNA_RET + 'a cheerful young adult east asian kite maker woman, two black buns with yellow ribbons, sky blue jacket, wind in the hair, big smile', 1024, 1024),
	"ret_ren": (LUNA_RET + 'a lonely east asian ronin man, long black hair, one side of the painting full color and the other side unfinished black ink lines on white, calm sad eyes', 1024, 1024),
	"ret_mei": (LUNA_RET + 'an elegant east asian mask maker woman holding a white fox mask next to her face, purple kimono, playful eyes', 1024, 1024),
	"t_perlera": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a slim adult slinger woman, short teal hair, pearl necklaces, turquoise scale top and short skirt, bare legs with coral anklets'), 1024, 1024),
	"t_caballera": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a brave adult rider woman, long dark blue hair in a braid, silver shell armor vest, teal scale trousers, boots'), 1024, 1024),
	"t_tortuga": (_ANIMAL.format(x='one giant armored sea turtle standing high on four strong thick legs, mossy green shell with coral, barnacles and small bronze plates, calm face'), 1024, 1024),
	"t_nacar": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a big adult guardian man in heavy mother of pearl shell armor, giant clam shell shoulder plates, pearl on the chest, closed helmet with fins, thick armored legs'), 1024, 1024),
	"t_medusa": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a graceful adult sorceress woman wearing a glowing pink and violet jellyfish hat on the head, translucent violet short dress with thin tentacle ribbons, bare feet'), 1024, 1024),
	"t_cantora": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a beautiful adult singer woman, very long seafoam green hair, white and gold flowing dress ending at the shins, golden shell crown, bare feet'), 1024, 1024),
	"t_morea": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, an intimidating adult eel queen woman, slick black hair, long black and electric yellow dress ending at the shins open in front over dark leggings, crown of black spines, electric glow lines on the arms'), 1024, 1024),
	"t_coral": (_TROPA.format(x='a very old kind giant man whose body is made of red and orange coral rock, beard of sea anemones, small fish shaped jewels, big thick arms and legs'), 1024, 1024),
	"t_nacira": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a serious adult pearl diver woman, bald head with silver tattoos, white bandage top, leather belt with many pearls, short grey trousers, strong arms, bare feet'), 1024, 1024),
	"t_manso": (_TROPA.format(x='a big friendly shark man standing on two legs, grey blue skin, white belly, shark head with a gentle smile, small fishing vest and brown short trousers, big arms, barefoot'), 1024, 1024),
	"t_aldeano_hundida": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a simple young villager man, plain sea green tunic ending at the thighs, bare legs, rope belt'), 1024, 1024),
	"t_constructor_hundida": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a sturdy adult builder man, leather harness with copper rivets, copper diving collar, dark trousers, boots'), 1024, 1024),
	"t_granjero_hundida": (_TROPA.format(x='an underwater people human with pale blue skin and small fin ears, a smiling adult seaweed farmer woman, wide shell hat, pale coral dress ending at the knees, bare feet'), 1024, 1024),
	"ret_morea": (LUNA_RET + 'an intimidating underwater eel queen woman with pale blue skin, slick black hair, crown of black spines, yellow electric sparks, cold elegant look', 1024, 1024),
	"ret_coral": (LUNA_RET + 'a very old kind giant man made of red and orange coral, beard of sea anemones, tiny fish around, warm glowing eyes', 1024, 1024),
	"ret_nacira": (LUNA_RET + 'a serious underwater pearl diver woman with pale blue skin, bald head with silver tattoos, pearl earrings, holding a big pearl that lights her face', 1024, 1024),
	"ret_manso": (LUNA_RET + 'a big friendly shark man with grey blue skin and a gentle toothy smile, small fishing vest, a tiny fish friend on his shoulder', 1024, 1024),
})
LUNA_ACTO_ED.update({
	"muro1_farol": ('one short freestanding red wooden fence with paper screens and small hanging lanterns, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_farol": ('one tall wide block of defensive wall of dark wood beams and white plaster with a small blue tile roof on top and red lanterns, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_farol": ('one tall fortified asian castle wall block of grey stone base and red wood upper gallery with curved tile roof and one gold banner, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_farol": ('one colossal asian palace wall block of black lacquered wood and gold with a huge golden dragon head in the middle, two giant red lanterns, curved golden roof, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_farol": ('one tall slim wooden watchtower with a railed platform, red posts, curved tile roof and hanging lanterns, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_farol": ('one tall three floor pagoda tower with red wood, golden edges, an open balcony platform near the top and many glowing lanterns, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_farol": ('one small open night market stall with red cloth roof, paper lanterns, masks, fans and dumplings, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_farol": ('one wide open wooden stable shed with curved tile roof, red posts, straw and lanterns, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
	"muro1_hundida": ('one short freestanding barrier made of coral branches and big shells tied with seaweed, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_hundida": ('one tall wide block of defensive wall made of turquoise stone blocks with barnacles, shells and coral spikes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_hundida": ('one tall fortified underwater temple wall block of teal marble with giant clam shells, golden trident emblem in the middle and battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_hundida": ('one colossal sunken palace wall block of white mother of pearl and gold with a huge glowing pearl inside a golden octopus in the middle, coral columns, battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_hundida": ('one tall watchtower made of twisted coral with a shell shaped railed platform and a scallop shell roof, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_hundida": ('one tall spiral seashell tower of mother of pearl with an open balcony platform and a glowing pearl on top, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_hundida": ('one small open underwater market stall made of a giant clam shell and coral with pearls, fish, bottles and starfish, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_hundida": ('one wide open shed made of whale ribs, coral and seaweed roof with shells and rope, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
})
LUNA_ACTO.update({
	"t_nube": (_TROPA.format(x='a sky island people human with sun tanned skin, a tall adult cloud archer woman, long white braided hair, white and sky blue light armor with feather shoulder pads, short skirt over white leggings, tall sandals'), 1024, 1024),
	"t_pastora": (_TROPA.format(x='a sky island people human with sun tanned skin, a cheerful adult ram rider woman, curly orange hair with goggles, thick cream wool vest, blue scarf, brown leather trousers, boots'), 1024, 1024),
	"t_elefante": (_ANIMAL.format(x='one huge grey war elephant with small tusks, colorful orange and blue sails and ropes on a wooden harness on the back, thick legs'), 1024, 1024),
	"t_remolino": (_TROPA.format(x='a sky island people human with sun tanned skin, an athletic adult spearman, teal and white wrapped clothes with long loose ribbons, short brown hair, leather bracers, loose trousers tied at the ankle, sandals'), 1024, 1024),
	"t_gaitera": (_TROPA.format(x='a sky island people human with sun tanned skin, a strong red haired adult bagpiper woman, green tartan sash, white shirt, dark kilt ending at the knees, long socks, leather boots'), 1024, 1024),
	"t_vendaval": (_TROPA.format(x='a sky island people human with sun tanned skin, an old bald monk man with long white eyebrows, saffron orange and white robe ending at the shins, big wooden bead necklace, bare arms, sandals'), 1024, 1024),
	"t_pio": (_TROPA.format(x='a sky island people human with sun tanned skin, a lively old kite builder man, wild white hair and moustache, round glasses, patched yellow coat ending at the knees with many paper kites on the back, brown trousers, boots'), 1024, 1024),
	"t_lino": (_TROPA.format(x='a sky island people human with sun tanned skin, an athletic adult postman man, blue uniform jacket and cap with a feather, big leather letter bag, short trousers with leggings, winged boots'), 1024, 1024),
	"t_abril": (_TROPA.format(x='a sky island people human with sun tanned skin, a clever adult meteorologist woman, short silver hair, long grey raincoat ending at the knees with brass instruments on the belt, red scarf, trousers, boots'), 1024, 1024),
	"t_brisa": (_ANIMAL.format(x='one young feathered dragon with white and turquoise feathers, long neck, small horns, no big wings, fluffy tail, four strong legs, friendly face'), 1024, 1024),
	"t_aldeano_cielo": (_TROPA.format(x='a sky island people human with sun tanned skin, a simple young villager man, beige linen shirt, blue sash, loose white trousers, sandals'), 1024, 1024),
	"t_constructor_cielo": (_TROPA.format(x='a sky island people human with sun tanned skin, a sturdy adult rope builder woman, leather harness with ropes and hooks, short brown hair, grey trousers, boots'), 1024, 1024),
	"t_granjero_cielo": (_TROPA.format(x='a sky island people human with sun tanned skin, a smiling old cloud farmer man, wide felt hat, sky blue vest, white shirt, brown trousers, sandals'), 1024, 1024),
	"ret_pio": (LUNA_RET + 'a lively old kite builder man with wild white hair and moustache, round glasses, yellow patched coat, colorful paper kite behind him, excited look', 1024, 1024),
	"ret_lino": (LUNA_RET + 'an athletic adult postman man with tanned skin, blue cap with a feather, holding a sealed letter, confident smile, clouds behind', 1024, 1024),
	"ret_abril": (LUNA_RET + 'a clever adult meteorologist woman with short silver hair, grey raincoat, red scarf, small brass barometer in the hand, focused look', 1024, 1024),
	"ret_brisa": (LUNA_RET + 'the head of a young white and turquoise feathered dragon with small horns, curious big golden eyes, feathers moved by the wind', 1024, 1024),
	"t_cristalera": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a slim adult archer woman, dark violet and silver light armor with crystal shards on the shoulders, short cape, tight dark trousers, silver boots'), 1024, 1024),
	"t_lancera": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a noble adult rider woman, silver moon crescent helmet, midnight blue tunic ending at the thighs with silver plates, dark trousers, silver boots'), 1024, 1024),
	"t_guardaluna": (_TROPA.format(x='a massive living statue warrior made of white moon rock with craters, glowing pale blue cracks, crescent moon shaped crown, very broad shoulders, thick arms and legs'), 1024, 1024),
	"t_segador": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a tall lean adult reaper man, dark violet hooded coat ending at the shins open in front, silver mask with a crescent moon, dark armor plates, black boots'), 1024, 1024),
	"t_espejista": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, an adult mirror mage woman, silver dress ending at the knees made of small mirror pieces, dark leggings, long white hair, silver gloves, boots'), 1024, 1024),
	"t_sembrador": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, an old gardener man, long white beard, dark blue robe ending at the shins with glowing pale crystal flowers growing on the shoulders, seed bag on the belt, boots'), 1024, 1024),
	"t_nana": (_TROPA.format(x='a gentle tall ghostly nursemaid woman with pale lilac skin, white apron over a long dark violet dress ending at the shins, white cap, kind face without eyes covered by a soft veil, black shoes'), 1024, 1024),
	"t_celso": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, an absent minded old astronomer man, tall pointed dark blue hat with stars, long star pattern coat ending at the knees, brass telescope on the back, trousers, slippers'), 1024, 1024),
	"t_hila": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a quiet adult shadow seamstress woman, black hair with silver pins, black dress ending at the knees with moving shadow pattern, giant needle case on the belt, silver thimbles, dark leggings, boots'), 1024, 1024),
	"t_argo": (_ANIMAL.format(x='one big loyal silver white wolfhound dog with a glowing crescent moon mark on the forehead, dark blue star pattern collar, long legs, long tail'), 1024, 1024),
	"t_aldeano_luna": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a simple young villager man, plain grey blue tunic ending at the thighs, dark trousers, soft boots'), 1024, 1024),
	"t_constructor_luna": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a sturdy adult builder woman, silver tool belt, dark violet work shirt, short white hair, trousers, boots'), 1024, 1024),
	"t_granjero_luna": (_TROPA.format(x='a moon people human with pale silver grey skin and white hair, a smiling old farmer man, wide dark hat with a silver band, lilac vest, grey shirt, trousers, boots'), 1024, 1024),
	"ret_nana": (LUNA_RET + 'a gentle ghostly nursemaid woman with pale lilac skin, white cap and soft veil over the eyes, warm smile, holding a small night lamp', 1024, 1024),
	"ret_celso": (LUNA_RET + 'an absent minded old astronomer man with pale silver skin, tall dark blue star hat, long white beard with a pencil in it, one eye magnified by a lens', 1024, 1024),
	"ret_hila": (LUNA_RET + 'a quiet shadow seamstress woman with pale silver skin, black hair with silver pins, sewing a living shadow with a glowing needle, mysterious calm face', 1024, 1024),
	"ret_argo": (LUNA_RET + 'the head of a big loyal silver white wolfhound dog with a glowing crescent moon mark on the forehead, dark blue star collar, deep kind eyes', 1024, 1024),
	"ret_iker": (LUNA_RET + 'a tired lonely hunter man in his thirties, short brown beard, tanned skin, moss green hooded cloak, a quiver of crow feather arrows on his shoulder, guilty kind eyes', 1024, 1024),
	"ret_sira": (LUNA_RET + 'a young clever scholar woman with short curly dark hair, round glasses, brown skin, dark navy coat with a white scarf, ink stains on her cheek, holding a glowing pale blue rune stone, curious excited smile', 1024, 1024),
	"ret_elia": (LUNA_RET + 'a sixty year old translator woman with grey curly hair, tired sleepless eyes, small glasses hanging from a cord, brown skin, dark green shawl, ink stained fingers, sad proud smile', 1024, 1024),
	"ret_paciencia": (LUNA_RET + 'the head of a brown pack mule with long ears, very judgmental unimpressed look, leather bridle, funny and dignified', 1024, 1024),
	"ret_borron": (LUNA_RET + 'the head of a big black woolly ram with curled pale horns, chewing a page torn from a dictionary, ink stains on his nose, funny innocent look', 1024, 1024),
	"ret_ciervo": (LUNA_RET + 'the head of a white stag with glowing golden eyes and silver antlers, sad wise human look, falling light motes', 1024, 1024),
	"lam_iker1": ("wide cinematic dark fantasy painting, a bearded hunter in a green hooded cloak kneels in a night forest holding a bow, looking at a trail of glowing golden blood drops that leads to a wounded white stag between the trees, a brown mule behind him, blood red moon, painterly, melancholic, no text", 1600, 896),
	"lam_iker2": ("wide cinematic dark fantasy painting, inside a luminous white moon landscape a bearded hunter in a green cloak has just pulled a black arrow from a luminous woman in white who smiles at him, stag antlers of light fading above her head, a brown mule watching, painterly, tender, no text", 1600, 896),
	"lam_sira1": ("wide cinematic dark fantasy painting, a young scholar woman with short curly dark hair, round glasses and a navy coat reads a glowing carved moon stone at night with a wooden staff, open books and papers flying, a big black ram eating a page beside her, blood red moon, painterly, hopeful, no text", 1600, 896),
	"lam_sira2": ("wide cinematic dark fantasy painting, a young scholar woman with curly dark hair and glasses and her old grey haired mother sit together inside a luminous white moon hall writing one letter on a giant glowing page, a big black ram sleeping next to them, painterly, warm, tender, no text", 1600, 896),
})
LUNA_ACTO_ED.update({
	"muro1_cielo": ('one short freestanding fence made of light wood poles, ropes and colorful cloth flags, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_cielo": ('one tall wide block of defensive wall made of white stone blocks floating slightly apart held by ropes, with small wind vanes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_cielo": ('one tall fortified white stone wall block with blue tiles, two small windmills, battlements and one sky blue banner with a feather, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_cielo": ('one colossal sky fortress wall block of white marble and bronze with huge open bronze wings and a big spinning wind rose in the middle, battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_cielo": ('one tall light wooden watchtower with sails, ropes and a railed platform under a striped cloth roof, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_cielo": ('one tall slim white stone windmill tower with blue sails, open balcony platform and a bronze bird on top, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_cielo": ('one small open market stall with a hot air balloon as a roof, feathers, kites, compasses and jars, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_cielo": ('one wide open light wood stable shed with a sail cloth roof, hay and bells, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
	"muro1_luna": ('one short freestanding fence of pale silver metal spikes and white moon stones with a soft blue glow, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 768, "M"),
	"muro2_luna": ('one tall wide block of defensive wall made of white cratered moon rock blocks with glowing pale blue cracks and crystal spikes on top, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 960, 960, "M"),
	"muro3_luna": ('one tall fortified wall block of dark violet stone with silver crescent moon emblems, tall narrow window with blue light, silver battlements and one midnight blue banner, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 768, 1152, "M"),
	"muro4_luna": ('one colossal moon palace wall block of white silver and dark glass with a huge silver full moon disc with a sleeping face in the middle, floating crystal shards, battlements, the entire object is visible and centered with empty margin on the left and on the right, symmetrical, narrow freestanding block, front view', 1024, 1216, "M"),
	"torre_luna": ('one tall slim silver watchtower with a crescent moon shaped railed platform and a dark violet cone roof, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1280, "M"),
	"torre3_luna": ('one tall observatory tower of white moon stone with an open balcony platform, a silver dome and a telescope on top, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 768, 1408, "M"),
	"puesto_luna": ('one small open market stall with a dark violet cloth roof with stars, glowing crystals, bottles of light and moon flowers, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 896, 896, "M"),
	"establo_luna": ('one wide open shed of silver columns and dark violet roof with stars, blue glowing hay and crystals, no animals, no people, no ground, no snow, the entire object is visible and centered with empty margin around, front view', 1152, 896, "M"),
})

LUNA_ACTO_ED.update({
	"piedra_lunar": ('one tall ancient standing stone of pale grey rock covered with carved glowing pale blue moon symbols, moss at the base, the entire object is visible and centered with empty margin around, front view', 768, 1024, "M"),
	"rastro": ('one small patch of fresh green grass and tiny white flowers with glowing golden droplets and one broken black feather arrow on it, the entire object is visible and centered with empty margin around, front view', 896, 640, "M"),
})

LUNA_EDITA = {
	"muro1_farol_d1": ("muro1_farol", "Damage this red wooden paper fence: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_farol_d2": ("muro1_farol", "Almost destroyed version of this red wooden paper fence: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_farol_d1": ("muro2_farol", "Damage this white plaster and wood wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_farol_d2": ("muro2_farol", "Almost destroyed version of this white plaster and wood wall: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro3_farol_d1": ("muro3_farol", "Damage this grey stone and red wood castle wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_farol_d2": ("muro3_farol", "Almost destroyed version of this grey stone and red wood castle wall: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro4_farol_d1": ("muro4_farol", "Damage this golden palace wall with a dragon relief: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_farol_d2": ("muro4_farol", "Almost destroyed version of this golden palace wall with a dragon relief: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro1_hundida_d1": ("muro1_hundida", "Damage this coral and shell barrier: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_hundida_d2": ("muro1_hundida", "Almost destroyed version of this coral and shell barrier: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_hundida_d1": ("muro2_hundida", "Damage this turquoise stone wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_hundida_d2": ("muro2_hundida", "Almost destroyed version of this turquoise stone wall: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro3_hundida_d1": ("muro3_hundida", "Damage this teal marble temple wall with shells: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_hundida_d2": ("muro3_hundida", "Almost destroyed version of this teal marble temple wall with shells: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro4_hundida_d1": ("muro4_hundida", "Damage this mother of pearl palace wall with a golden octopus: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_hundida_d2": ("muro4_hundida", "Almost destroyed version of this mother of pearl palace wall with a golden octopus: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro1_cielo_d1": ("muro1_cielo", "Damage this light wood pole fence with cloth flags: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_cielo_d2": ("muro1_cielo", "Almost destroyed version of this light wood pole fence with cloth flags: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_cielo_d1": ("muro2_cielo", "Damage this white floating stone wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_cielo_d2": ("muro2_cielo", "Almost destroyed version of this white floating stone wall: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro3_cielo_d1": ("muro3_cielo", "Damage this white stone wall with blue tiles and windmills: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_cielo_d2": ("muro3_cielo", "Almost destroyed version of this white stone wall with blue tiles and windmills: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro4_cielo_d1": ("muro4_cielo", "Damage this white marble sky fortress wall with bronze wings: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_cielo_d2": ("muro4_cielo", "Almost destroyed version of this white marble sky fortress wall with bronze wings: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro1_luna_d1": ("muro1_luna", "Damage this silver metal spike fence: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_luna_d2": ("muro1_luna", "Almost destroyed version of this silver metal spike fence: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_luna_d1": ("muro2_luna", "Damage this white cratered moon rock wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_luna_d2": ("muro2_luna", "Almost destroyed version of this white cratered moon rock wall: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro3_luna_d1": ("muro3_luna", "Damage this dark violet stone wall with silver moons: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_luna_d2": ("muro3_luna", "Almost destroyed version of this dark violet stone wall with silver moons: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro4_luna_d1": ("muro4_luna", "Damage this silver moon palace wall with a big moon face: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_luna_d2": ("muro4_luna", "Almost destroyed version of this silver moon palace wall with a big moon face: the top has collapsed and is missing, a huge ragged hole through it shows the magenta background, rubble at the base, do not add anything above, same position, same magenta background"),
	"muro1_costa_d1": ("muro1_costa", "Damage this driftwood barricade: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_costa_d2": ("muro1_costa", "Almost destroyed version of this driftwood barricade: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_costa_d1": ("muro2_costa", "Damage this ship hull wooden wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_costa_d2": ("muro2_costa", "Almost destroyed version of this ship hull wooden wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro3_costa_d1": ("muro3_costa", "Damage this grey coastal stone wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_costa_d2": ("muro3_costa", "Almost destroyed version of this grey coastal stone wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro4_costa_d1": ("muro4_costa", "Damage this blue grey sea fortress wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_costa_d2": ("muro4_costa", "Almost destroyed version of this blue grey sea fortress wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro1_selva_d1": ("muro1_selva", "Damage this bamboo palisade: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_selva_d2": ("muro1_selva", "Almost destroyed version of this bamboo palisade: half of the pieces are missing, broken and shorter, wide gaps show the magenta background, splinters at the base, do not add anything above, same position, same magenta background"),
	"muro2_selva_d1": ("muro2_selva", "Damage this living tree trunk wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_selva_d2": ("muro2_selva", "Almost destroyed version of this living tree trunk wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro3_selva_d1": ("muro3_selva", "Damage this mossy jungle temple stone wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_selva_d2": ("muro3_selva", "Almost destroyed version of this mossy jungle temple stone wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro4_selva_d1": ("muro4_selva", "Damage this carved green jade wall with a golden serpent: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_selva_d2": ("muro4_selva", "Almost destroyed version of this carved green jade wall with a golden serpent: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro1_desierto_d1": ("muro1_desierto", "Damage this mud brick and log palisade: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_desierto_d2": ("muro1_desierto", "Almost destroyed version of this mud brick and log palisade: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro2_desierto_d1": ("muro2_desierto", "Damage this sandstone block wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_desierto_d2": ("muro2_desierto", "Almost destroyed version of this sandstone block wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro3_desierto_d1": ("muro3_desierto", "Damage this tall sandstone gate wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_desierto_d2": ("muro3_desierto", "Almost destroyed version of this tall sandstone gate wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro4_desierto_d1": ("muro4_desierto", "Damage this white and gold temple wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_desierto_d2": ("muro4_desierto", "Almost destroyed version of this white and gold temple wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro1_ceniza_d1": ("muro1_ceniza", "Damage this scorched log palisade: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro1_ceniza_d2": ("muro1_ceniza", "Almost destroyed version of this scorched log palisade: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro2_ceniza_d1": ("muro2_ceniza", "Damage this black basalt block wall with lava glow: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro2_ceniza_d2": ("muro2_ceniza", "Almost destroyed version of this black basalt block wall with lava glow: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro3_ceniza_d1": ("muro3_ceniza", "Damage this tall basalt fortress wall: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro3_ceniza_d2": ("muro3_ceniza", "Almost destroyed version of this tall basalt fortress wall: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro4_ceniza_d1": ("muro4_ceniza", "Damage this black iron fortress wall with a molten metal channel: deep cracks, several pieces broken off the top, claw marks, same position, same size, same magenta background"),
	"muro4_ceniza_d2": ("muro4_ceniza", "Almost destroyed version of this black iron fortress wall with a molten metal channel: the top has collapsed, a huge ragged hole through it shows the magenta background, rubble at the base, same position, same magenta background"),
	"muro1_nieve_d1": ("muro1_nieve", "Damage this bone and snow wall: several ribs cracked and broken, ropes loose, claw marks, same position, same size, same magenta background"),
	"muro1_nieve_d2": ("muro1_nieve", "Almost destroyed version of this bone and snow wall: half of the ribs snapped, big holes showing the magenta background, same position, same magenta background"),
	"muro2_nieve_d1": ("muro2_nieve", "Damage this ice block wall: deep cracks, several blocks missing on the top, same position, same size, same magenta background"),
	"muro2_nieve_d2": ("muro2_nieve", "Almost destroyed version of this ice block wall: upper half collapsed, huge hole showing the magenta background, ice rubble at the base, same position, same magenta background"),
	"muro3_nieve_d1": ("muro3_nieve", "Damage this tall ice wall: long cracks, broken beams, missing battlements, same position, same size, same magenta background"),
	"muro3_nieve_d2": ("muro3_nieve", "Almost destroyed version of this tall ice wall: one upper side collapsed, huge hole showing the magenta background, ice rubble at the base, same position, same magenta background"),
	"muro4_nieve_d1": ("muro4_nieve", "Damage this crystal ice fortress wall: long cracks, one broken tusk, torn banners, dimmer runes, same position, same size, same magenta background"),
	"muro4_nieve_d2": ("muro4_nieve", "Almost destroyed version of this crystal ice fortress wall: one upper side collapsed, both tusks broken, dark runes, huge hole showing the magenta background, rubble at the base, same position, same magenta background"),
	"muro4": ("muro3", "Redraw this stone tower as a stronger fortress version: black volcanic basalt blocks, thick iron plates and spikes, glowing orange rune cracks, heavier battlements, two small red banners, same position, same base width, slightly taller, same green background"),
	"muro4_d1": ("muro4", "Damage this black stone tower: long cracks, missing stones, bent iron plates, broken battlements, same position, same size, same green background"),
	"muro4_d2": ("muro4", "Almost destroyed version of this black stone tower: one upper side collapsed, huge hole showing the green background, rubble at the base, same position, same green background"),
	"muro1_d1": ("muro1", "Damage this wooden palisade: deep claw marks, cracked and splintered logs, two broken log tips, same position, same size, same green background"),
	"muro1_d2": ("muro1", "Almost destroyed version of this wooden palisade: several logs snapped in half, big holes showing the green background, hanging ropes, splinters, same position, same green background"),
	"muro2_d1": ("muro2", "Damage this stone wall: big cracks, several stones missing, chipped battlements, same position, same size, same green background"),
	"muro2_d2": ("muro2", "Almost destroyed version of this stone wall: upper part collapsed, huge breach showing the green background, rubble at the base, same position, same green background"),
	"muro3_d1": ("muro3", "Damage this stone tower: long cracks, missing stones, broken battlements, torn flag, same position, same size, same green background"),
	"muro3_d2": ("muro3", "Almost destroyed version of this stone tower: one upper side collapsed, huge hole showing the green background, rubble at the base, same position, same green background"),
}
## Fichas para el esqueleto 3D: el mismo personaje de frente, en pose A y con las manos vacias.
_POSE_A = ("Redraw this exact same character as a 3D modeling reference sheet: full body from head to boots, seen exactly from the front, facing the camera, standing perfectly upright and symmetrical "
	"in A-pose, both arms straight and held away from the body at 45 degrees, hands open and empty, legs straight and slightly apart with a clear gap between them, {extra}. Same face, same clothes, same colors, "
	"same painterly style, no weapon, no tools, no props, even soft lighting, no shadow, plain light grey background")
_POSE_EXTRA = {"aldeano": "neutral face", "arquero": "quiver on the back, hood on the shoulders and head, no bow, no arrows in the hands", "constructor": "stout round belly, leather apron",
	"granjero": "wide straw hat, dress ending at the calves, boots visible, no scythe", "caballero": "golden plate armor without helmet, white cape hanging behind the back, no sword",
	"bruja": "wide pointed hat, purple and black dress ending at the knees, boots visible, no staff", "cazadora": "silver-blue armor, long white hair, no bow", "monje": "orange and white robes ending at the knees, prayer beads, no staff",
	"ingeniera": "a beautiful young woman inventor with a feminine face and long red ponytail, copper goggles on her forehead, fitted brown leather coat, no gun", "druida": "long white beard, deer antlers headdress, green leaf cloak behind the back, robe ending at the calves, no staff",
	"runa": "young woman, short copper hair, white shirt with rolled sleeves, leather apron, no hammer", "bastian": "grey beard, leather cap, long leather coat, no papers, no tools", "nela": "old grandmother, white braided hair, red shawl, long brown skirt ending at the ankles, shoes visible, no staff, no lantern",
	"lancero": "helmet, breastplate, no shield, no spear", "vagabundo": "hooded patched coat ending at the knees, legs visible, no stick"}
_POSE_EXTRA["yrsa"] = "northern woman with a thick blonde braid, brown fur coat ending at the knees, trousers, high boots, no rope in the hands"
for _k, _x in _POSE_EXTRA.items():
	LUNA_EDITA["r_" + _k] = ("ref_" + _k, _POSE_A.format(extra=_x))
## Monstruos y bestias para el esqueleto 3D.
_POSE_BESTIA = ("Redraw this exact same creature as a 3D modeling reference sheet: full body, three quarter view from the front left, {pose}, neutral symmetrical rig pose, all limbs clearly separated from each other and fully visible, "
	"{extra}. Same colors, same design, same painterly style, even soft lighting, no rider, no saddle, no ground, no shadow, no effects, plain light grey background")
_CUATRO = "standing still on four straight vertical legs like a natural history illustration, all four feet flat on the same level, neck raised, head facing forward, mouth closed"
for _k, _x in {"sombra": "small horned shadow demon, violet black skin, thick arms, big claws open, tail hanging behind", "ahogado": "bald drowned zombie, no anchor, no weapon, ragged loincloth", "golem": "huge rock golem, both feet on the floor, thick legs clearly separated",
	"bruto": "red horned demon warrior, no hammer, bone armor", "espectro": "hooded ghost with a long torn teal robe that covers the feet, hands visible, no scythe", "jefe_cienaga": "swamp monster hag with green moss hair and mushrooms, skull belt",
	"jefe_ruinas": "undead skeleton king in black and gold armor, crown of blue flames, purple cape hanging straight behind the back, no sword"}.items():
	LUNA_EDITA["r_" + _k] = ("ref_" + _k, _POSE_A.format(extra=_x).replace("character", "creature"))
LUNA_EDITA["r_reina"] = ("ref_reina", _POSE_A.format(extra="only the woman without the deer: young pale queen, thin golden crown, black hooded cape hanging straight behind the back, black and gold riding dress ending at the knees, tall boots, empty hands"))
for _k, (_p, _x) in {"alado": ("standing on its two hind legs, both wings fully spread to the sides, symmetrical", "small red dragon gargoyle with two big spread bat wings, tail hanging"), "lobo": (_CUATRO, "blue dire wolf with ice spikes on the back, tail hanging"),
	"jefe_ciervo": (_CUATRO, "black demonic stag with a deer skull face, red runes and huge antlers of fire"), "jefe_ceniza": (_CUATRO, "black lava dragon with orange cracks, both wings spread upwards and symmetrical, long tail straight behind"),
	"jefe_nieve": (_CUATRO, "giant white wolf with a mane of blue ice crystals"), "escorpion": ("standing flat on its eight legs spread to the sides, both pincers forward, tail curved up over the back", "purple black scorpion with magenta crystals"),
	"jefe_desierto": ("standing flat on its eight legs spread to the sides, both pincers forward, tail curved up over the back", "golden armored scorpion with a glowing red stinger"), "m_ciervo": (_CUATRO, "only the animal: white stag with big antlers and a leather bridle"),
	"m_caballo": (_CUATRO, "black war horse with dark steel armor plates"), "m_oso": (_CUATRO, "big brown bear with leather harness"), "m_grifo": (_CUATRO, "only the animal: griffin with white eagle head, golden wings folded against the body, lion hind legs, tail"),
	"m_lobo": (_CUATRO, "only the animal: giant pale blue white wolf, leather harness, tail hanging"), "m_dragon": (_CUATRO, "only the animal: crimson red dragon, both wings half open upwards and symmetrical, long tail straight behind, leather harness"), "ciervo": (_CUATRO, "brown red deer stag with antlers")}.items():
	LUNA_EDITA["r_" + _k] = ("ref_" + _k, _POSE_BESTIA.format(pose=_p, extra=_x))
LUNA_PJ = {
	"lancero": ("medieval spearman soldier, polished steel helmet and breastplate, bright crimson tabard and short cape, round shield with a white moon, long spear held in both hands pointing forward", "right", "V"),
	"arquero": ("medieval archer, emerald green hood and tunic, brown leather, quiver of arrows on the back, holding a big longbow in front", "right", "M"),
	"constructor": ("stout bearded medieval carpenter, orange-brown leather apron, rolled white sleeves, holding a big hammer in both hands", "right", "V"),
	"granjero": ("medieval farmer woman, wide straw hat, blue dress and cream apron, holding a scythe", "right", "V"),
	"aldeano": ("young medieval villager man, cream shirt, blue vest, brown trousers and boots, empty hands", "right", "V"),
	"vagabundo": ("ragged hooded beggar in patched grey-brown cloak, bent back, leaning on a wooden stick", "right", "V"),
	"caballero": ("heroic knight in shining golden plate armor, white flowing cape, huge glowing longsword", "right", "V"),
	"bruja": ("young witch, wide pointed hat, purple and black dress, staff with a bright green flame", "right", "M"),
	"cazadora": ("elegant moon huntress, silver-blue armor, long white hair, ornate glowing blue bow", "right", "V"),
	"monje": ("warrior monk, orange and white robes, shaved head, prayer beads, glowing golden fists", "right", "V"),
	"ingeniera": ("inventor woman, copper goggles, red hair, brown leather coat, holding a big brass blunderbuss cannon", "right", "V"),
	"druida": ("old druid with a long white beard, deer antlers headdress, green leaf cloak, gnarled staff", "right", "M"),
	"sombra": ("small hunched shadow imp, violet-black skin with glowing crimson cracks, huge claws, burning red eyes, wide toothed grin, small horns", "left", "V"),
	"ahogado": ("drowned undead warrior, pale teal rotten skin, dripping seaweed, rusty anchor weapon, glowing cyan eyes", "left", "M"),
	"lobo": ("spectral dire wolf, dark blue fur, icy cyan glowing eyes and spine spikes, bared fangs, running pose", "left", "M"),
	"golem": ("huge hulking stone golem made of black rocks with bright orange lava in the cracks, giant fists", "left", "V"),
	"escorpion": ("giant scorpion monster, purple black shell with glowing magenta crystals, huge pincers, raised stinger", "left", "V"),
	"espectro": ("floating hooded wraith, torn pale teal robes, skeletal face with glowing white eyes, holding a big spectral scythe, no legs", "left", "M"),
	"bruto": ("gigantic muscular horned demon brute, dark crimson skin, bone armor plates, spiked club, glowing yellow eyes", "left", "V"),
	"alado": ("flying gargoyle demon with big spread bat wings, dark red skin, long claws, glowing orange eyes", "left", "V"),
	"jefe_ciervo": ("colossal demonic stag, black body with glowing red runes, gigantic burning antlers, skull face", "left", "V"),
	"jefe_cienaga": ("colossal swamp monster hag with moss hair, giant claws, glowing sickly yellow eyes, skulls on her belt", "left", "M"),
	"jefe_ceniza": ("colossal volcanic dragon standing on four legs, black scales with bright lava cracks, wings half open, fire in the mouth", "left", "V"),
	"jefe_nieve": ("colossal white ice wolf king with an ice crown, frozen spikes along the back, bright blue eyes", "left", "V"),
	"jefe_desierto": ("colossal scorpion emperor with golden armor plates and a glowing red stinger, huge pincers", "left", "V"),
	"jefe_ruinas": ("towering undead king in rusted ornate armor, ghostly blue crown, torn purple cape, enormous greatsword", "left", "V"),
}


def luna(cli, ids: str) -> None:
	import subprocess
	from arte import musica_ia
	todo = {}
	for k, t in LUNA_FONDOS.items():
		todo["fondo_" + k] = (LUNA_FONDO + t, 1600, 900)
	for k, (t, lado, c) in LUNA_PJ.items():
		ancho = k in ("lobo", "escorpion", "alado", "jefe_ciervo", "jefe_ceniza", "jefe_nieve", "jefe_desierto")
		todo["p_" + k] = (t + ", " + LUNA_PJ_EST.format(lado=lado, fondo=_VERDE if c == "V" else _MAGENTA), 1152 if ancho else 1024, 1024)
	for k, (t, lado, c) in LUNA_PJ2.items():
		todo["q_" + k] = (t + ", " + LUNA_PJ_EST2.format(lado=lado, fondo=_VERDE if c == "V" else _MAGENTA), 1024, 1024)
	for k, (t, c) in LUNA_MON.items():
		todo["w_" + k] = (t + ", " + LUNA_MON_EST.format(fondo=_VERDE if c == "V" else _MAGENTA), 1152, 1024)
	for k, (t, w, h) in LUNA_ACTO.items():
		todo["a_" + k] = (t, w, h)
	for k, (t, w, h, c) in LUNA_ACTO_ED.items():
		todo["a_" + k] = (t + ", " + LUNA_CIU_EST.format(base="", fondo=_VERDE if c == "V" else _MAGENTA), w, h)
	for k, (t, w, h, c) in LUNA_CIU.items():
		todo["c_" + k] = (t + ", " + LUNA_CIU_EST.format(base="", fondo=_VERDE if c == "V" else _MAGENTA), w, h)
	todo["fx_vortice"] = ("one perfectly round magenta and dark violet swirling magic vortex portal seen exactly from the front, spiral arms, bright pink core, hand-painted 2D game effect, painterly, fills the image, on a perfectly flat solid pure black background, no text", 896, 896)
	fx = "hand-painted 2D game visual effect, painterly, glowing, single effect centered with margin, on a perfectly flat solid pure black background, no character, no weapon, no text"
	for k, t in {"fx_tajo": "one curved crescent sword slash trail, white hot core with golden edge", "fx_golpe": "one explosive star shaped impact burst, white core, orange sparks",
		"fx_garra": "three parallel curved claw slash marks, crimson red glowing", "fx_onda": "one flat horizontal ground shockwave of dust and light seen from the side, wide and low",
		"fx_tinta": "one splash of violet and black demon blood with glowing magenta droplets, radial splatter", "fx_fogonazo": "one gun muzzle flash pointing to the right, orange fire and sparks"}.items():
		todo[k] = (t + ", " + fx, 768, 768)
	esc = "painterly fantasy game assets, clearly separated from each other with wide gaps, no text, no shadow, on a perfectly flat solid pure green #00c83c background"
	todo["trozos_piedra"] = ("eight different broken grey stone wall chunks and rubble pieces arranged in a grid, " + esc, 1024, 1024)
	todo["trozos_madera"] = ("eight different broken brown wooden log pieces and splinters arranged in a grid, " + esc, 1024, 1024)
	todo["moneda"] = ("one single thick round shiny gold medieval coin with an engraved crescent moon and a beaded rim, seen exactly from the front, painterly fantasy game item, "
		"rich warm gold, crisp edges, no text, no shadow, centered on a perfectly flat solid pure blue background", 1024, 1024)
	for k, (t, w, h, c) in LUNA_UI.items():
		todo[k] = (t + ", " + LUNA_UI_EST.format(fondo=_VERDE if c == "V" else _MAGENTA), w, h)
	for k, (t, w, h) in LUNA_UX.items():
		todo[k] = (t + ", " + LUNA_UX_EST, w, h)
	for k, t in LUNA_VISTAS.items():
		todo["v_" + k] = (LUNA_VISTA + t, 1600, 704)
	for k, (t, w, h, c) in LUNA_SPR.items():
		todo[k] = (t + ", " + LUNA_OBJ.format(fondo=_VERDE if c == "V" else _MAGENTA), w, h)
	destino = RAIZ / "app" / "public" / "luna"
	destino.mkdir(parents=True, exist_ok=True)
	lista = ids.split(",") if ids else list(todo) + ["m_" + m for m in LUNA_MUSICA] + ["s_" + m for m in LUNA_SFX]
	if ids == "ui":
		lista = list(LUNA_UI) + list(LUNA_UX)
	for k in lista:
		for v in range(3 if ids == "ui" else 2):
			if cli.usd >= tope():
				print("tope de gasto")
				return
			if k in LUNA_EDITA:
				ref, orden = LUNA_EDITA[k]
				wf_e = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8"))
				cli.subir_imagen(f"{ref}.png", (RAIZ / "fabrica" / "pruebas" / "animar" / "luna2" / f"{ref}.png").read_bytes())
				datos = cli.generar(wf_e, {"PROMPT": orden, "SEED": 6900 + v * 31, "REF1": f"{ref}.png"})[0]
				Image.open(io.BytesIO(datos)).convert("RGB").save(destino / f"{k}_{v}.png")
			elif k.startswith("s_"):
				from arte import sfx_ia
				wf_s = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "sfx_stableaudio.json").read_text(encoding="utf-8"))
				desc, seg = LUNA_SFX[k[2:]]
				enc = {"id": k, "prompt": f"{desc}, realistic cinematic game foley, isolated, no music, no voice. Length: 2 seconds", "segundos_modelo": max(2.0, round(seg + 0.8, 1)), "segundos": seg, "semilla": 6200 + v * 53}
				m = sfx_ia.recortar(musica_ia.decodificar(cli.generar(wf_s, sfx_ia.valores(enc, 0))[0]), seg)
				if sfx_ia.revisar(m, seg):
					print("flojo", k, v)
				sfx_ia.guardar_wav(m, destino / f"{k}_{v}.wav")
			elif k.startswith("m_"):
				wf_m = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "musica_acestep.json").read_text(encoding="utf-8"))
				seg, bpm, clave, tags = LUNA_MUSICA[k[2:]]
				enc = {"etiquetas": tags + f", {bpm} BPM", "segundos": seg, "bpm": bpm, "tonalidad": clave, "semilla": 5100 + v * 37}
				a = musica_ia.igualar(musica_ia.bucle(musica_ia.decodificar(cli.generar(wf_m, musica_ia.valores(enc, 0))[0])))
				subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(musica_ia.SR), "-ac", "2", "-i", "pipe:0",
					"-c:a", "libvorbis", "-q:a", "3", str(destino / f"{k}_{v}.ogg")], input=a.astype("float32").tobytes(), check=True, timeout=120)
			else:
				texto, w, h = todo[k]
				generar(cli, texto, w, h, 7300 + v * 91 + len(k)).convert("RGB").save(destino / f"{k}_{v}.png")
			print(k, v, round(cli.usd, 4), flush=True)


def main(argv: list[str]) -> int:
	que = argv[0] if argv else "generos"
	cli = cliente()
	hechos, fallos = [], []
	if que == "luna":
		luna(cli, argv[1] if len(argv) > 1 else "")
		return 0
	if que == "reflejo":
		reflejo(cli, argv[1] if len(argv) > 1 else "")
		return 0
	if que == "generos":
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(SUJETOS)
		destino = RAIZ / "app" / "public" / "generos_arte"
		for k, g in enumerate(ids):
			if g not in SUJETOS:
				fallos.append(f"{g}: no tiene sujeto")
				continue
			if getattr(cli, "usd", 0.0) >= tope():
				fallos.append(f"{g}: tope de {tope():.2f} $")
				continue
			try:
				img = generar(cli, f"{SUJETOS[g]}, {ESTILO}", 576, 1024, 1300 + k * 7)
				guardar(img, destino / f"{g}.webp", (360, 640))
				hechos.append(g)
				print(f"ok {g} ({getattr(cli, 'usd', 0.0):.3f} $)", flush=True)
			except Exception as e:  # noqa: BLE001 - uno que falle no para el resto
				fallos.append(f"{g}: {str(e)[:120]}")
				print(f"::warning::{g}: {str(e)[:160]}", flush=True)
	elif que == "carteles":
		destino = RAIZ / "app" / "public" / "carteles"
		for k, (cid, (w, h, sujeto)) in enumerate(CARTELES.items()):
			try:
				gw, gh = (576, 1024) if h > w else (1024, 576)
				img = generar(cli, f"{sujeto}, {ESTILO.replace('vertical poster composition', 'wide banner composition' if w > h else 'vertical poster composition')}", gw, gh, 2600 + k * 11)
				guardar(img, destino / f"{cid}.webp", (w, h))
				hechos.append(cid)
				print(f"ok {cid} ({getattr(cli, 'usd', 0.0):.3f} $)", flush=True)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{cid}: {str(e)[:120]}")
	elif que == "mascota":
		destino = RAIZ / "app" / "public" / "mascota" / "candidatos"
		for k in range(int(argv[1]) if len(argv) > 1 and argv[1].isdigit() else 6):
			try:
				img = generar(cli, MASCOTA, 1024, 1024, 4100 + k * 13)
				guardar(img, destino / f"c{k}.webp", (512, 512))
				hechos.append(f"c{k}")
			except Exception as e:  # noqa: BLE001
				fallos.append(f"c{k}: {str(e)[:120]}")
	elif que == "poses":
		from arte import post
		base = RAIZ / "app" / "public" / "mascota" / "base.png"
		cli.subir_imagen("chispa_base.png", base.read_bytes())
		wf = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "mascota"
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(POSES)
		for k, pid in enumerate(ids):
			if getattr(cli, "usd", 0.0) >= tope():
				break
			try:
				datos = cli.generar(wf, {"PROMPT": POSES[pid] + POSE_FIN, "SEED": 5200 + k * 17, "REF1": "chispa_base.png"})[0]
				img = post.quitar_fondo_seguro(Image.open(io.BytesIO(datos)).convert("RGBA"), (255, 0, 255))
				caja = img.getbbox()
				if caja:
					img = img.crop(caja)
				img.thumbnail((512, 512), Image.LANCZOS)
				destino.mkdir(parents=True, exist_ok=True)
				img.save(destino / f"{pid}.webp", "WEBP", quality=85, method=6)
				hechos.append(pid)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{pid}: {str(e)[:120]}")
	elif que == "icono":
		## 15 dic: el icono de la app con Chispa (Daniel: «más profesional, que salga Chispa bien hecho»). Se parte del
		## render de Chispa (base.png) para que sea ella exactamente, en varias composiciones de icono.
		base = RAIZ / "app" / "public" / "mascota" / "base.png"
		cli.subir_imagen("chispa_base.png", base.read_bytes())
		wf = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "mascota" / "icono_candidatos"
		destino.mkdir(parents=True, exist_ok=True)
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(ICONO)
		for k, iid in enumerate(ids):
			for v in range(2):
				if getattr(cli, "usd", 0.0) >= tope():
					break
				try:
					datos = cli.generar(wf, {"PROMPT": ICONO[iid] + ICONO_FIN, "SEED": 7300 + k * 31 + v * 7, "REF1": "chispa_base.png"})[0]
					img = Image.open(io.BytesIO(datos)).convert("RGB")
					img.save(destino / f"{iid}_{v}.png", optimize=True)
					hechos.append(f"{iid}_{v}")
					print(f"ok {iid}_{v} {img.size} ({getattr(cli, 'usd', 0.0):.3f} $)", flush=True)
				except Exception as e:  # noqa: BLE001
					fallos.append(f"{iid}_{v}: {str(e)[:120]}")
	elif que == "gana_mascotas":
		destino = RAIZ / "app" / "public" / "gana" / "mascotas"
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(GANA_MASCOTAS)
		for k, mid in enumerate(ids):
			for v in range(2):
				if getattr(cli, "usd", 0.0) >= tope():
					break
				try:
					img = generar(cli, GANA_MASCOTAS[mid] + GANA_ESTILO, 1024, 1024, 8100 + k * 29 + v * 11)
					guardar(img, destino / f"{mid}_{v}.webp", (768, 768))
					hechos.append(f"{mid}_{v}")
				except Exception as e:  # noqa: BLE001
					fallos.append(f"{mid}_{v}: {str(e)[:120]}")
	elif que == "gana_poses":
		from arte import post
		base = RAIZ / "gana" / "arte_fuente" / "cofre_base.png"
		cli.subir_imagen("cofre_base.png", base.read_bytes())
		wf = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "gana" / "poses"
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(GANA_POSES)
		for k, pid in enumerate(ids):
			if getattr(cli, "usd", 0.0) >= tope():
				break
			try:
				datos = cli.generar(wf, {"PROMPT": GANA_POSES[pid] + GANA_POSE_FIN, "SEED": 6600 + k * 17, "REF1": "cofre_base.png"})[0]
				img = post.quitar_fondo_seguro(Image.open(io.BytesIO(datos)).convert("RGBA"), (255, 0, 255))
				caja = img.getbbox()
				if caja:
					img = img.crop(caja)
				img.thumbnail((512, 512), Image.LANCZOS)
				destino.mkdir(parents=True, exist_ok=True)
				img.save(destino / f"{pid}.webp", "WEBP", quality=88, method=6)
				hechos.append(pid)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{pid}: {str(e)[:120]}")
	elif que == "gana_poses_retro":
		from arte import post
		base = RAIZ / "gana" / "arte_fuente" / "cofre_retro.png"
		cli.subir_imagen("cofre_retro.png", base.read_bytes())
		wf = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "editar_klein.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "gana" / "arte"
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(GANA_POSES)
		fin = (", the chest IS the character: no person, no child, no animal inside or behind it, only one face on the front panel, keep exactly the same "
			"character design, 1930s rubber hose cartoon style with bold black ink outlines and flat watercolor colors, plain solid flat magenta background (#FF00FF), no shadow, no text")
		for k, pid in enumerate(ids):
			if getattr(cli, "usd", 0.0) >= tope():
				break
			try:
				datos = cli.generar(wf, {"PROMPT": GANA_POSES[pid] + fin, "SEED": 9600 + k * 17, "REF1": "cofre_retro.png"})[0]
				img = post.quitar_fondo_seguro(Image.open(io.BytesIO(datos)).convert("RGBA"), (255, 0, 255))
				caja = img.getbbox()
				if caja:
					img = img.crop(caja)
				img.thumbnail((512, 512), Image.LANCZOS)
				destino.mkdir(parents=True, exist_ok=True)
				img.save(destino / f"ui_cofre_{pid}.webp", "WEBP", quality=88, method=6)
				hechos.append(pid)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{pid}: {str(e)[:120]}")
	elif que == "gana_arte":
		from arte import post
		destino = RAIZ / "app" / "public" / "gana" / "arte"
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(GANA_ARTE)
		for k, aid in enumerate(ids):
			if getattr(cli, "usd", 0.0) >= tope():
				break
			prompt, w, hh, recortar, tam = GANA_ARTE[aid]
			try:
				img = generar(cli, prompt, w, hh, 7300 + k * 23)
				destino.mkdir(parents=True, exist_ok=True)
				if recortar:
					im = post.quitar_fondo_seguro(img.convert("RGBA"), (255, 0, 255))
					caja = im.getbbox()
					if caja:
						im = im.crop(caja)
					im.thumbnail(tam, Image.LANCZOS)
					im.save(destino / f"{aid}.webp", "WEBP", quality=88, method=6)
				else:
					img.resize(tam, Image.LANCZOS).save(destino / f"{aid}.webp", "WEBP", quality=82, method=6)
				hechos.append(aid)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{aid}: {str(e)[:120]}")
	elif que == "objetos":
		from arte import post
		destino = RAIZ / "app" / "public" / "objetos"
		destino.mkdir(parents=True, exist_ok=True)
		ids = argv[1].split(",") if len(argv) > 1 and argv[1] else list(OBJETOS)
		for k, oid in enumerate(ids):
			try:
				img = generar(cli, OBJETOS[oid] + OBJ_FIN, 1024, 1024, 6100 + k * 23).convert("RGBA")
				img = post.quitar_fondo_seguro(img, (255, 0, 255))
				caja = img.getbbox()
				if caja:
					img = img.crop(caja)
				img.thumbnail((320, 320), Image.LANCZOS)
				img.save(destino / f"{oid}.webp", "WEBP", quality=86, method=6)
				hechos.append(oid)
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{oid}: {str(e)[:120]}")
	elif que == "fondos":
		destino = RAIZ / "app" / "public" / "fondos"
		solo = argv[1].split(",") if len(argv) > 1 and argv[1] else list(FONDOS)
		for k, (fid, (w, h, sujeto)) in enumerate(FONDOS.items()):
			if fid not in solo:
				continue
			try:
				gw, gh = (576, 1024) if h > w else (1024, 576)
				for v in range(2):
					img = generar(cli, sujeto, gw, gh, 7300 + k * 19 + v * 101)
					guardar(img, destino / f"{fid}_{v}.webp", (w, h))
					hechos.append(f"{fid}_{v}")
			except Exception as e:  # noqa: BLE001
				fallos.append(f"{fid}: {str(e)[:120]}")
	elif que == "musica":
		import subprocess
		from arte import musica_ia
		wf = json.loads((Path(__file__).parent / "plantillas" / "runpod" / "musica_acestep.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "musica"
		destino.mkdir(parents=True, exist_ok=True)
		solo_m = argv[1].split(",") if len(argv) > 1 and argv[1] else list(MUSICA_APP)
		for k, (mid, (seg, bpm, clave, tags)) in enumerate(MUSICA_APP.items()):
			if mid not in solo_m:
				continue
			for v in range(2):
				try:
					enc = {"etiquetas": tags + f", {bpm} BPM", "segundos": seg, "bpm": bpm, "tonalidad": clave, "semilla": 9100 + k * 31 + v * 977}
					a = musica_ia.decodificar(cli.generar(wf, musica_ia.valores(enc, 0))[0])
					a = musica_ia.igualar(musica_ia.cierre(a) if mid == "victoria" else musica_ia.bucle(a))
					ruta = destino / f"{mid}_{v}.mp3"
					r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(musica_ia.SR), "-ac", "2",
						"-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "128k", str(ruta)], input=a.astype("float32").tobytes(), capture_output=True, timeout=120)
					if r.returncode != 0:
						raise RuntimeError(r.stderr.decode("utf-8", "replace")[:200])
					hechos.append(f"{mid}_{v}")
				except Exception as e:  # noqa: BLE001
					fallos.append(f"{mid}_{v}: {str(e)[:160]}")
	elif que == "gana_sonido":
		import subprocess
		from arte import musica_ia, sfx_ia
		base = Path(__file__).parent / "plantillas" / "runpod"
		wf_m = json.loads((base / "musica_acestep.json").read_text(encoding="utf-8"))
		wf_s = json.loads((base / "sfx_stableaudio.json").read_text(encoding="utf-8"))
		destino = RAIZ / "app" / "public" / "gana" / "sonido"
		destino.mkdir(parents=True, exist_ok=True)
		solo_s = argv[1].split(",") if len(argv) > 1 and argv[1] else list(GANA_MUSICA) + list(GANA_SFX)

		def mp3(a, ruta, canales):
			r = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(musica_ia.SR), "-ac", str(canales),
				"-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "128k" if canales == 2 else "96k", str(ruta)], input=a.astype("float32").tobytes(), capture_output=True, timeout=120)
			if r.returncode != 0:
				raise RuntimeError(r.stderr.decode("utf-8", "replace")[:200])

		for k, (mid, (seg, bpm, clave, tags)) in enumerate(GANA_MUSICA.items()):
			if mid not in solo_s:
				continue
			try:
				enc = {"etiquetas": tags + f", {bpm} BPM", "segundos": seg, "bpm": bpm, "tonalidad": clave, "semilla": 4400 + k * 31}
				a = musica_ia.decodificar(cli.generar(wf_m, musica_ia.valores(enc, 0))[0])
				a = musica_ia.igualar(musica_ia.cierre(a) if mid in ("victoria", "derrota") else musica_ia.bucle(a))
				mp3(a, destino / f"m_{mid}.mp3", 2)
				hechos.append(f"m_{mid}")
			except Exception as e:  # noqa: BLE001
				fallos.append(f"m_{mid}: {str(e)[:160]}")
		for k, (sid, (desc, seg)) in enumerate(GANA_SFX.items()):
			if sid not in solo_s:
				continue
			enc = {"id": sid, "prompt": f"{desc}, {GANA_SFX_ESTILO}, isolated, no music, no voice. Length: 2 seconds",
				"segundos_modelo": max(2.0, round(seg + 0.8, 1)), "segundos": seg, "semilla": 5100 + 37 * k}
			for intento in range(2):
				try:
					m = sfx_ia.recortar(musica_ia.decodificar(cli.generar(wf_s, sfx_ia.valores(enc, intento))[0]), seg)
					if sfx_ia.revisar(m, seg):
						continue
					mp3(m, destino / f"s_{sid}.mp3", 1)
					hechos.append(f"s_{sid}")
					break
				except Exception as e:  # noqa: BLE001
					fallos.append(f"s_{sid}: {str(e)[:160]}")
					break
	print(f"::notice::Arte de la app ({que}): {len(hechos)} hechos, {len(fallos)} fallos, {getattr(cli, 'usd', 0.0):.2f} $")
	for f in fallos[:20]:
		print("  FALLO", f)
	return 0 if hechos else 1


if __name__ == "__main__":
	sys.exit(main(sys.argv[1:]))
