"""Animales, monturas y jefes de cuatro patas: articulaciones anotadas a mano sobre las vistas y hojas pintadas.
python bestias.py <nombre> [anims]   (mismo entorno que hacer.py: RIG_GLB, RIG_SALIDA, RIG_PREVIA)"""
import json, math, os, sys
import numpy as np, cv2, bpy
from PIL import Image
import rig, escena, bestia, hacer, monstruos
from bestia import rig_orto, bipedo, vuelo, picado, desplome, Escorpion, escorpion,  RX, RY, RZ, Bestia, marcha, reposo, ataque, herida, muerte
PRE = int(os.environ.get("RIG_PREVIA", 0))

F = {
	"ciervo": dict(giro=-43, mira=43, alto=118, esc=1.9, lomo=[(.3, .54), (.1, .52), (-.1, .5), (-.2, .55), (-.26, .63), (-.3, .71), (-.42, .65)], cola=[(.33, .57), (.43, .49)], trasera=[(.26, .5), (.22, .36), (.37, .25), (.34, .05), (.28, .01)], delantera=[(-.1, .46), (-.04, .36), (-.08, .2), (-.085, .05), (-.12, .01)], xt=(.07, .1), xd=(.05, .07), cuernos_z=.765, grosor=.12,
		anims=lambda B: {"idle": pasta(B, 40), "walk": marcha(B, "paso", 26), "run": marcha(B, "galope", 13, 1.05), "death": (muerte(B, 20), 0)}),
	"lobo": dict(alto=100, esc=2.1, lomo=[(.35, .6), (.12, .62), (-.15, .64), (-.27, .7), (-.35, .77), (-.42, .82), (-.62, .77)], cola=[(.4, .56), (.5, .42), (.58, .33), (.68, .28)], trasera=[(.3, .52), (.23, .35), (.38, .25), (.35, .06), (.24, .02)], delantera=[(-.24, .58), (-.17, .42), (-.22, .16), (-.25, .05), (-.34, .02)], xt=(.09, .13), xd=(.09, .12), grosor=.17,
		anims=lambda B: {"walk": marcha(B, "galope", 14, 1.1, 1.2), "attack": (ataque(B, "mordisco", 22, 12), 0, {"golpe": 12}), "hurt": (herida(B), 0), "death": (muerte(B, 18), 0)}),
	"jefe_nieve": dict(alto=190, esc=2.3, lomo=[(.36, .52), (.12, .54), (-.15, .56), (-.28, .62), (-.38, .68), (-.46, .74), (-.64, .66)], cola=[(.42, .54), (.52, .42), (.58, .28), (.66, .16)], trasera=[(.32, .44), (.2, .3), (.41, .2), (.36, .05), (.22, .01)], delantera=[(-.24, .5), (-.16, .38), (-.28, .15), (-.32, .05), (-.46, .01)], xt=(.13, .2), xd=(.13, .17), grosor=.18,
		anims=lambda B: {"walk": marcha(B, "paso", 32), "attack": (ataque(B, "mordisco", 28, 16), 0, {"golpe": 16}), "hurt": (herida(B), 0), "death": (muerte(B, 28), 0)}),
	"jefe_ciervo": dict(mira=-25, alto=235, esc=2.0, brillo=monstruos.aclara(1.8, .85), lomo=[(.3, .44), (.1, .43), (-.12, .43), (-.22, .5), (-.3, .55), (-.36, .6), (-.41, .5)], cola=[(.36, .48), (.42, .47), (.5, .38)], TD=[(.28, .42), (.2, .3), (.36, .21), (.32, .06), (.22, .01)], TI=[(.34, .42), (.3, .3), (.44, .24), (.46, .07), (.38, .01)], delantera=[(-.15, .4), (-.1, .28), (-.14, .17), (-.12, .06), (-.2, .01)], xt=(.08, .1), xd=(.09, .1), cuernos_z=.64, grosor=.13,
		anims=lambda B: {"walk": marcha(B, "paso", 34), "attack": (ataque(B, "encabrita", 32, 20), 0, {"golpe": 20}), "hurt": (herida(B), 0), "death": (muerte(B, 28), 0)}),
	"jefe_ceniza": dict(alto=215, esc=2.5, brillo=monstruos.aclara(1.6, .85), lomo=[(.02, .36), (-.1, .42), (-.25, .48), (-.38, .56), (-.42, .68), (-.48, .77), (-.72, .7)], cola=[(.02, .1, .32), (.08, .3, .16), (.15, .5, .1), (.15, .7, .2)], TD=[(.08, .35), (.05, .22), (.23, .13), (.2, .05), (.07, .02)], TI=[(0, .35), (-.08, .22), (.05, .12), (.02, .04), (-.13, .01)], DD=[(-.25, .4), (-.16, .27), (-.26, .14), (-.3, .06), (-.42, .04)], DI=[(-.3, .4), (-.28, .26), (-.38, .14), (-.42, .07), (-.55, .04)], xt=(.14, .2), xd=(.14, .2), alas=[(.12, -.2, .52), (.3, -.33, .88), (.5, -.22, .93), (.72, -.2, .95)], grosor=.2,
		anims=lambda B: {"walk": marcha(B, "paso", 36, 1.1), "attack": (ataque(B, "cuello", 32, 19), 0, {"golpe": 19}), "hurt": (herida(B), 0), "death": (desplome_4(B, 28), 0)}),
	"alado": dict(alto=135, esc=2.7, brillo=monstruos.aclara(1.35, .9), lomo=[(-.02, .38), (-.1, .42), (-.25, .48), (-.33, .49), (-.4, .49), (-.47, .5), (-.58, .45)], cola=[(.05, .36), (.25, .3), (.45, .2), (.58, .1)], trasera=[(-.08, .36), (-.18, .26), (-.08, .14), (-.13, .07), (-.25, .05)], delantera=[(-.28, .43), (-.25, .38), (-.34, .33), (-.36, .3), (-.33, .25)], xt=(.12, .17), xd=(.1, .1), alas=[(.1, -.27, .52), (.24, -.2, .7), (.4, -.2, .85), (.56, -.25, .97)], grosor=.12,
		anims=lambda B: {"walk": vuelo(B, 18), "attack": (picado(B, 24, 14), 0, {"golpe": 14}), "hurt": (vuelo_herido(B), 0), "death": (desplome(B, 20), 0)}),
	"escorpion": dict(clase=Escorpion, alto=95, esc=2.6, brillo=monstruos.aclara(1.5, .85), patas=[[(.22, .2), (.36, .41), (.5, .68)], [(.2, -.02), (.48, .08), (.58, .03)], [(.19, -.19), (.34, -.17), (.53, -.39)]], patas_d=[[(.24, .31), (.38, .55), (.51, .86)], [(.24, .1), (.5, .18), (.565, .03)], [(.19, -.2), (.39, -.2), (.51, -.41)]], pinza=[(.19, -.34), (.45, -.46), (.3, -.92)], cola=[(.6, .25), (.8, .35), (.87, .55), (.72, .8), (.45, .93), (.3, .9), (.3, .72)], ancho=([-.5, -.38, -.1, .4, .6], [.12, .17, .2, .23, .15]), boca=-.36,
		anims=lambda B: {"walk": (escorpion(B, "walk", 18), .33), "attack": (escorpion(B, "attack", 24, 13), 0, {"golpe": 13}), "hurt": (escorpion(B, "hurt", 10), 0), "death": (escorpion(B, "death", 20), 0)}),
	"jefe_desierto": dict(clase=Escorpion, alto=190, esc=2.6, patas=[[(.24, .24), (.41, .51), (.47, .77)], [(.22, .03), (.48, .14), (.63, .33)], [(.2, -.14), (.39, -.07), (.575, -.31)]], pinza=[(.15, -.33), (.45, -.48), (.5, -.7), (.2, -.92)], cola=[(.65, .28), (.82, .4), (.86, .55), (.8, .75), (.6, .88), (.35, .95), (.25, .9), (.3, .75)], ancho=([-.5, -.38, -.1, .4, .6], [.12, .15, .2, .23, .15]), boca=-.36,
		anims=lambda B: {"walk": (escorpion(B, "walk", 26), .33), "attack": (escorpion(B, "attack", 30, 17), 0, {"golpe": 17}), "hurt": (escorpion(B, "hurt", 10), 0), "death": (escorpion(B, "death", 28), 0)}),
	"m_caballo": dict(brillo=monstruos.aclara(1.7, .85), lomo=[(.38, .6), (.17, .62), (-.07, .62), (-.2, .7), (-.3, .8), (-.41, .87), (-.54, .7)], cola=[(.43, .68), (.52, .55), (.54, .4), (.55, .22)], trasera=[(.33, .54), (.25, .4), (.39, .28), (.39, .07), (.32, .01)], delantera=[(-.2, .52), (-.11, .42), (-.13, .25), (-.11, .07), (-.18, .01)], xt=(.1, .1), xd=(.09, .09)),
	"m_hipocampo": dict(cx=0.0, brillo=monstruos.aclara(1.15, .92), lomo=[(0.208, 0.570), (0.048, 0.560), (-0.162, 0.560), (-0.252, 0.660), (-0.282, 0.780), (-0.322, 0.900), (-0.462, 0.760)], cola=[(0.288, 0.590), (0.368, 0.500), (0.408, 0.380), (0.458, 0.260)], TD=[(0.168, 0.500), (0.128, 0.380), (0.228, 0.270), (0.178, 0.080), (0.118, 0.010)], TI=[(0.168, 0.500), (0.148, 0.380), (0.268, 0.280), (0.268, 0.100), (0.248, 0.060)], delantera=[(-0.232, 0.470), (-0.202, 0.370), (-0.217, 0.250), (-0.202, 0.070), (-0.252, 0.020)], xt=(.08, .09), xd=(.09, .09)),
	"m_pantera": dict(cx=-0.045, brillo=monstruos.aclara(1.0, .95), lomo=[(.5, .62), (.22, .6), (-.1, .62), (-.24, .72), (-.34, .8), (-.42, .87), (-.6, .8)], cola=[(.62, .7), (.71, .52), (.74, .34), (.78, .17)], trasera=[(.52, .5), (.46, .34), (.6, .2), (.56, .05), (.45, .01)], delantera=[(-.26, .52), (-.2, .38), (-.25, .2), (-.25, .06), (-.34, .01)], xt=(.11, .13), xd=(.12, .14)),
	"m_ciervoluna": dict(cx=0.0, brillo=monstruos.aclara(1.0, .95), lomo=[(.48, .52), (.32, .53), (.12, .52), (.03, .58), (.0, .66), (-.05, .76), (-.17, .68)], cola=[(.53, .53), (.56, .51), (.575, .48), (.585, .45)], trasera=[(.44, .46), (.43, .35), (.51, .26), (.47, .09), (.44, .01)], delantera=[(.03, .44), (.06, .32), (.055, .18), (.06, .07), (.02, .01)], xt=(.07, .07), xd=(.07, .08)),
	"m_ajolote": dict(cx=0.0, brillo=monstruos.aclara(1.15, .9), lomo=[(.48, .48), (.3, .46), (.1, .48), (.0, .55), (-.04, .64), (-.08, .76), (-.22, .73)], cola=[(.6, .42), (.72, .35), (.86, .27), (1.0, .2)], trasera=[(.42, .38), (.4, .26), (.52, .19), (.52, .07), (.45, .01)], delantera=[(.03, .4), (.06, .28), (.05, .17), (.05, .06), (-.02, .01)], xt=(.12, .14), xd=(.12, .14)),
	"m_pegaso": dict(cx=0.0, brillo=monstruos.aclara(1.0, .95), lomo=[(.42, .56), (.22, .54), (.0, .55), (-.08, .63), (-.13, .73), (-.19, .82), (-.27, .65)], cola=[(.55, .61), (.64, .55), (.66, .38), (.7, .2)], trasera=[(.42, .5), (.38, .36), (.5, .24), (.47, .09), (.43, .01)], delantera=[(-.08, .47), (-.04, .35), (-.04, .2), (-.04, .07), (-.08, .01)], xt=(.08, .1), xd=(.09, .1), alas=[(.09, .1, .6), (.21, .14, .73), (.34, .2, .86), (.47, .3, .98)]),
	"m_zorro": dict(cx=0.0, brillo=monstruos.aclara(1.0, .95), lomo=[(.34, .52), (.15, .53), (-.08, .55), (-.15, .66), (-.2, .76), (-.25, .84), (-.38, .77)], cola=[(.42, .54), (.5, .42), (.57, .3), (.68, .22)], trasera=[(.32, .46), (.27, .34), (.38, .2), (.36, .05), (.28, .01)], delantera=[(-.15, .46), (-.07, .34), (-.07, .2), (-.07, .06), (-.14, .01)], xt=(.08, .09), xd=(.09, .1)),
	"m_oso": dict(lomo=[(.45, .62), (.2, .62), (-.08, .63), (-.2, .72), (-.3, .8), (-.38, .85), (-.6, .8)], trasera=[(.44, .5), (.38, .32), (.5, .14), (.47, .06), (.3, .01)], delantera=[(-.18, .5), (-.06, .32), (-.1, .16), (-.13, .06), (-.3, .01)], xt=(.15, .16), xd=(.15, .16), ajuste={"TD": (.09, 0), "TI": (-.11, 0), "DD": (.06, 0), "DI": (-.07, 0)}),
	"m_espuma": dict(cx=0.0, brillo=monstruos.aclara(1.0, .95), lomo=[(.33, .6), (.14, .6), (-.1, .6), (-.24, .66), (-.34, .77), (-.44, .87), (-.56, .72)], cola=[(.42, .66), (.5, .55), (.52, .38), (.52, .2)], trasera=[(.3, .52), (.24, .41), (.37, .28), (.34, .08), (.29, .01)], delantera=[(-.26, .52), (-.2, .42), (-.22, .25), (-.2, .07), (-.25, .01)], xt=(.09, .09), xd=(.08, .09)),
	"m_camello": dict(cx=0.0, brillo=monstruos.aclara(1.1, .9), lomo=[(.33, .64), (.14, .66), (-.06, .64), (-.2, .62), (-.34, .66), (-.33, .87), (-.52, .92)], cola=[(.46, .68), (.505, .6), (.51, .5), (.51, .4)], TD=[(.38, .56), (.35, .44), (.42, .27), (.34, .09), (.27, .01)], TI=[(.4, .56), (.36, .44), (.47, .27), (.43, .1), (.41, .04)], delantera=[(-.08, .54), (-.05, .44), (-.07, .26), (-.06, .08), (-.11, .01)], xt=(.08, .09), xd=(.08, .09)),
	"cardo": dict(alto=165, esc=2.6, brillo=monstruos.varios(monstruos.aclara(1.45, .88), monstruos.grietas((1.0, .35, .06), .7)), lomo=[(.28, .46), (.08, .48), (-.17, .48), (-.35, .57), (-.48, .7), (-.58, .82), (-.85, .84)], cola=[(.42, .38), (.55, .24), (.68, .13), (.85, .1)], trasera=[(.2, .4), (.12, .27), (.31, .15), (.31, .06), (.2, .01)], delantera=[(-.3, .4), (-.23, .26), (-.33, .12), (-.35, .05), (-.45, .01)], xt=(.16, .22), xd=(.15, .22), grosor=.2,
		anims=lambda B: {"idle": (reposo(B, 40, .9), 0), "walk": marcha(B, "paso", 32), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "attack2": (ataque(B, "encabrita", 32, 18), 0, {"golpe": 18}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"jaguar": dict(alto=132, esc=2.4, brillo=monstruos.aclara(1.05, .95), lomo=[(.4, .62), (.16, .62), (-.12, .62), (-.26, .7), (-.38, .78), (-.48, .86), (-.66, .8)], cola=[(.5, .64), (.56, .5), (.58, .36), (.6, .22)], trasera=[(.37, .5), (.3, .36), (.47, .23), (.44, .07), (.32, .01)], delantera=[(-.28, .52), (-.22, .36), (-.29, .16), (-.31, .05), (-.41, .01)], xt=(.11, .14), xd=(.12, .15),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 28), "run": marcha(B, "galope", 14, 1.1), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "mordisco", 24, 13), 0, {"golpe": 13}), "attack2": (ataque(B, "encabrita", 28, 16), 0, {"golpe": 16}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 24), 0)}),
	"sabueso": dict(alto=132, esc=2.3, brillo=monstruos.varios(monstruos.aclara(1.5, .9), monstruos.grietas((1.0, .35, .06), 1.4)), lomo=[(.34, .57), (.12, .58), (-.15, .58), (-.28, .66), (-.37, .74), (-.43, .83), (-.63, .8)], cola=[(.42, .58), (.47, .46), (.54, .35), (.61, .3)], trasera=[(.31, .47), (.24, .34), (.41, .22), (.39, .06), (.31, .01)], delantera=[(-.26, .5), (-.22, .36), (-.27, .17), (-.29, .05), (-.38, .01)], xt=(.1, .13), xd=(.11, .14),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 28), "run": marcha(B, "galope", 14, 1.1), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "mordisco", 24, 13), 0, {"golpe": 13}), "attack2": (ataque(B, "encabrita", 28, 16), 0, {"golpe": 16}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 24), 0)}),
	"m_mula": dict(brillo=monstruos.aclara(1.2, .92), lomo=[(.38, .6), (.17, .61), (-.07, .61), (-.2, .68), (-.29, .76), (-.39, .84), (-.54, .7)], cola=[(.46, .65), (.51, .52), (.53, .38), (.54, .2)], trasera=[(.34, .53), (.28, .4), (.41, .28), (.39, .08), (.34, .01)], delantera=[(-.2, .5), (-.17, .4), (-.21, .24), (-.19, .07), (-.25, .01)], xt=(.09, .1), xd=(.08, .09)),
	"m_carnero": dict(brillo=monstruos.aclara(1.1, .92), lomo=[(.38, .55), (.15, .55), (-.1, .56), (-.22, .63), (-.28, .72), (-.34, .82), (-.5, .76)], cola=[(.47, .5), (.5, .38), (.48, .26), (.47, .15)], trasera=[(.36, .44), (.3, .32), (.38, .2), (.34, .07), (.24, .02)], delantera=[(-.24, .46), (-.21, .34), (-.24, .17), (-.22, .05), (-.28, .01)], xt=(.1, .11), xd=(.1, .11)),
	"elefante": dict(alto=205, esc=2.4, brillo=monstruos.aclara(1.3, .9), lomo=[(.5, .68), (.28, .7), (.02, .7), (-.1, .75), (-.2, .8), (-.32, .85), (-.5, .72)], cola=[(.66, .6), (.67, .45), (.67, .3), (.68, .2)], trasera=[(.52, .5), (.48, .35), (.52, .2), (.52, .07), (.42, .01)], delantera=[(-.08, .5), (-.07, .36), (-.1, .2), (-.1, .07), (-.16, .01)], xt=(.17, .18), xd=(.17, .18),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 34), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "encabrita", 32, 18), 0, {"golpe": 18}), "attack2": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"brisa": dict(alto=215, esc=2.6, brillo=monstruos.aclara(1.0, .95), lomo=[(-.02, .42), (-.12, .43), (-.26, .42), (-.32, .52), (-.33, .66), (-.36, .8), (-.5, .78)], cola=[(.06, .36), (.2, .24), (.35, .16), (.5, .22)], trasera=[(-.03, .36), (-.08, .26), (.04, .17), (.0, .06), (-.06, .01)], delantera=[(-.27, .34), (-.23, .26), (-.25, .14), (-.23, .05), (-.3, .01)], xt=(.08, .09), xd=(.08, .09),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 30), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "mordisco", 32, 18), 0, {"golpe": 18}), "attack2": (ataque(B, "encabrita", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"zorro": dict(alto=150, esc=2.6, brillo=monstruos.aclara(1.0, .95), lomo=[(.24, .57), (.06, .59), (-.18, .6), (-.3, .67), (-.37, .75), (-.45, .84), (-.62, .75)], cola=[(.32, .56), (.42, .46), (.5, .33), (.58, .17)], trasera=[(.23, .48), (.17, .36), (.33, .24), (.32, .06), (.23, .01)], delantera=[(-.27, .48), (-.21, .36), (-.24, .18), (-.24, .05), (-.31, .01)], xt=(.08, .1), xd=(.08, .1),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 28), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "mordisco", 30, 17), 0, {"golpe": 17}), "attack2": (ataque(B, "encabrita", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"leon": dict(alto=165, esc=2.6, brillo=monstruos.aclara(1.15, .95), lomo=[(.3, .45), (.1, .44), (-.12, .43), (-.24, .5), (-.3, .58), (-.36, .68), (-.52, .62)], cola=[(.42, .47), (.47, .48), (.52, .49), (.57, .5)], trasera=[(.31, .36), (.27, .27), (.34, .17), (.34, .07), (.28, .02)], delantera=[(-.29, .38), (-.27, .28), (-.3, .17), (-.3, .07), (-.34, .02)], xt=(.12, .13), xd=(.12, .13),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 26), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "encabrita", 30, 17), 0, {"golpe": 17}), "attack2": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"tortuga": dict(alto=135, esc=2.4, brillo=monstruos.aclara(1.1, .95), lomo=[(.45, .6), (.2, .62), (-.15, .64), (-.38, .7), (-.48, .77), (-.57, .84), (-.78, .9)], cola=[(.62, .5), (.68, .48), (.73, .44), (.78, .38)], trasera=[(.5, .42), (.47, .33), (.52, .22), (.52, .1), (.5, .04)], delantera=[(-.45, .45), (-.42, .35), (-.44, .2), (-.38, .08), (-.32, .01)], xt=(.33, .4), xd=(.38, .42), grosor=.2,
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 40), "run": marcha(B, "paso", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "cuello", 30, 17), 0, {"golpe": 17}), "attack2": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"argo": dict(alto=165, esc=2.6, brillo=monstruos.aclara(1.0, .95), lomo=[(.3, .58), (.1, .6), (-.14, .59), (-.25, .66), (-.32, .75), (-.38, .85), (-.56, .78)], cola=[(.41, .57), (.47, .47), (.51, .36), (.54, .26)], trasera=[(.3, .5), (.24, .37), (.4, .22), (.39, .06), (.33, .01)], delantera=[(-.25, .5), (-.21, .36), (-.25, .18), (-.25, .06), (-.33, .01)], xt=(.09, .1), xd=(.08, .1),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 26), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "encabrita", 30, 17), 0, {"golpe": 17}), "attack2": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "cast": (ataque(B, "cuello", 32, 18), 0, {"golpe": 18}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"m_loboblanco": dict(brillo=monstruos.aclara(1.1, .9), lomo=[(.42, .6), (.18, .62), (-.1, .62), (-.25, .68), (-.36, .76), (-.44, .83), (-.66, .73)], cola=[(.5, .58), (.57, .45), (.6, .33), (.63, .2)], trasera=[(.38, .5), (.28, .35), (.46, .25), (.43, .07), (.35, .01)], delantera=[(-.25, .55), (-.16, .4), (-.2, .14), (-.22, .05), (-.32, .01)], xt=(.1, .12), xd=(.1, .13)),
	"osoblanco": dict(alto=185, esc=2.5, brillo=monstruos.aclara(1.0, .95), lomo=[(.64, .64), (.35, .66), (.0, .66), (-.2, .73), (-.32, .77), (-.45, .8), (-.7, .74)], trasera=[(.6, .5), (.5, .32), (.64, .14), (.62, .06), (.47, .01)], delantera=[(-.15, .5), (-.04, .32), (-.13, .14), (-.16, .06), (-.3, .01)], xt=(.17, .2), xd=(.17, .2),
		anims=lambda B: {"idle": (reposo(B, 36, .9), 0), "walk": marcha(B, "paso", 30), "run": marcha(B, "galope", 16, 1.0), "guard": (reposo(B, 24, 1.3), 0), "attack": (ataque(B, "encabrita", 32, 18), 0, {"golpe": 18}), "attack2": (ataque(B, "mordisco", 26, 14), 0, {"golpe": 14}), "hurt": (herida(B, 12), 0), "death": (muerte(B, 28), 0)}),
	"m_lobo": dict(lomo=[(.42, .58), (.18, .6), (-.1, .62), (-.22, .7), (-.32, .78), (-.42, .84), (-.64, .76)], cola=[(.5, .6), (.57, .45), (.6, .3), (.62, .16)], trasera=[(.4, .48), (.3, .33), (.5, .2), (.46, .05), (.36, .01)], delantera=[(-.2, .55), (-.1, .4), (-.13, .15), (-.17, .05), (-.28, .01)], xt=(.1, .13), xd=(.11, .14)),
	"oveja": dict(alto=96, esc=1.9, lomo=[(.42, .62), (.12, .6), (-.18, .6), (-.34, .68), (-.42, .78), (-.48, .86), (-.64, .74)], cola=[(.5, .7), (.54, .7), (.6, .69), (.64, .68)], trasera=[(.4, .46), (.34, .33), (.45, .2), (.42, .06), (.35, .01)], delantera=[(-.2, .46), (-.17, .34), (-.21, .18), (-.23, .05), (-.28, .01)], xt=(.13, .13), xd=(.12, .13), grosor=.2,
		anims=lambda B: {"idle": pasta(B, 40), "walk": marcha(B, "paso", 26), "run": marcha(B, "galope", 13, .8)}),
	"vaca": dict(alto=140, esc=1.9, lomo=[(.52, .66), (.2, .64), (-.16, .64), (-.34, .7), (-.46, .76), (-.55, .84), (-.72, .67)], cola=[(.68, .82), (.71, .6), (.7, .4), (.69, .18)], trasera=[(.5, .52), (.46, .38), (.6, .24), (.57, .06), (.5, .01)], delantera=[(-.22, .5), (-.16, .37), (-.19, .18), (-.19, .05), (-.26, .01)], xt=(.1, .12), xd=(.1, .1), grosor=.2,
		anims=lambda B: {"idle": pasta(B, 48, .66), "walk": marcha(B, "paso", 32)}),
	"perro": dict(alto=96, esc=1.9, lomo=[(.38, .56), (.12, .54), (-.12, .54), (-.22, .62), (-.28, .7), (-.34, .77), (-.54, .71)], cola=[(.46, .62), (.5, .7), (.5, .8), (.4, .88)], trasera=[(.36, .48), (.32, .34), (.47, .2), (.48, .06), (.41, .02)], delantera=[(-.14, .46), (-.12, .34), (-.14, .17), (-.18, .05), (-.26, .02)], xt=(.07, .1), xd=(.09, .12), grosor=.13,
		anims=lambda B: {"idle": (reposo(B, 30, 1.0), 0), "walk": marcha(B, "paso", 22), "run": marcha(B, "galope", 12, 1.05)}),
	"m_grifo": dict(vuela=.3, lomo=[(.1, .45), (-.02, .5), (-.2, .54), (-.32, .6), (-.38, .68), (-.42, .76), (-.58, .73)], cola=[(.17, .36), (.28, .24), (.42, .14), (.6, .19)], trasera=[(.08, .38), (0, .25), (.13, .15), (.11, .04), (-.03, .01)], delantera=[(-.3, .45), (-.22, .34), (-.25, .14), (-.27, .04), (-.4, .01)], xt=(.08, .09), xd=(.09, .09), ajuste={"TD": (.04, 0), "TI": (-.04, 0)}, alas=[(.1, -.2, .56), (.28, -.13, .7), (.45, -.11, .84), (.63, -.1, .97)], esc_j=2.6),
	"m_dragon": dict(bipedo=True, brillo=monstruos.aclara(1.35, .9), lomo=[(0, .38), (-.1, .45), (-.25, .52), (-.35, .6), (-.42, .68), (-.46, .76), (-.62, .7)], cola=[(0, .08, .34), (.04, .25, .22), (.15, .43, .09), (.32, .63, .08)], TD=[(-.08, .35), (-.22, .22), (-.12, .12), (-.15, .04), (-.33, .01)], TI=[(-.02, .35), (-.08, .22), (.08, .15), (.03, .04), (-.13, .01)], delantera=[(-.3, .42), (-.27, .34), (-.34, .28), (-.37, .24), (-.36, .2)], xt=(.12, .13), xd=(.11, .09), alas=[(.1, -.22, .52), (.27, -.17, .82), (.45, -.1, .9), (.62, 0, .98)], esc_j=2.6),
}

def suelta(B, d):
	"""La montura sin jinete: pasta o descansa, pasea y corre."""
	an = {"idle": (pasta(B, 48, .55) if not d.get("bipedo") and "alas" not in d and not d.get("vuela") else (reposo(B, 40, .9), 0)), "walk": bipedo(B, 28) if d.get("bipedo") else marcha(B, d.get("anda", "paso"), 28), "run": bipedo(B, 16, True) if d.get("bipedo") else marcha(B, "galope", 14, 1.05)}
	if "alas" in d:
		for a in ("idle", "walk", "run"):
			m = len(an[a][0]); [bestia.alas(B, e["rot"], -.62 + .06 * math.sin(2 * math.pi * i / m), 1.12, -.12) for i, e in enumerate(an[a][0])]
	return an
for _q in [k for k in F if k.startswith("m_")]: F["suelta_" + _q[2:]] = dict(F[_q], glb=_q, alto=175, esc=F[_q].get("esc_j", 2.3), anims=(lambda d: lambda B: suelta(B, d))(F[_q]))

def vuelo_herido(B):
	E, _ = vuelo(B, 10, .3)
	for i, e in enumerate(E): k = math.sin(math.pi * i / 9); e["rot"]["Raiz"] = RX(-.1 - .4 * k); e["rot"]["Cuello1"] = RX(-.35 * k) @ RZ(.3 * k); e["raiz"] = (B.pierna * .2 * k, B.pierna * .1 * k)
	return E

def desplome_4(B, n):
	"""Dragon grande: se alza, bate las alas y se derrumba sobre la panza."""
	E = []; L = B.pierna; sv = bestia.suave
	for i in range(n):
		t = i / (n - 1); a = sv([(0, 0), (.38, 1)])(t); b = sv([(.4, 0), (.7, 1), (.77, .94), (.85, 1)])(t); c = sv([(.6, 0), (1, 1)])(t); rot = {"Raiz": RX(-.3 * a * (1 - b)), "Pecho": RX(-.1 * a * (1 - b)), "Cuello1": RX(-.4 * a * (1 - b) + .75 * b), "Cuello2": RX(.3 * b), "Cabeza": RX(.3 * a * (1 - b) - .75 * b) @ RY(.35 * c)}; bestia.alas(B, rot, .6 * a * (1 - b) - .8 * b, .2 * b, .35 * a * (1 - b) + .25 * b)
		E.append({"raiz": (0, -L * .52 * b), "rot": rot, "pies": {"DI": (-L * .3 * b, 0, 0, 0), "DD": (-L * .2 * b, 0, 0, 0), "TI": (L * .1 * b, 0, 0, 0), "TD": (L * .25 * b, 0, .3 * b, .3 * b)}})
	return E

def pasta(B, n, f=1.0):
	"""El ciervo baja la cabeza, come, y la levanta a mirar."""
	E = reposo(B, n, .8); k = bestia.suave([(0, 0), (.22, 1), (.62, 1), (.8, 0), (1, 0)])
	for i, e in enumerate(E):
		t = i / n; q = k(t); m = .05 * math.sin(t * 60) * q
		for h, a in (("Pecho", .3), ("Cuello1", 1.15), ("Cuello2", .7), ("Cabeza", -.15)): e["rot"][h] = e["rot"][h] @ RX(a * f * q + (m if h == "Cabeza" else 0))
		e["raiz"] = (0, e["raiz"][1] - B.pierna * .06 * q); e["pies"] = {"DI": (-B.pierna * .12 * q, 0, 0, 0), "DD": (B.pierna * .06 * q, 0, 0, 0)}
	return E, 0

def carga(q, d):
	ob, v = rig.cargar(f"{hacer.GLB}/{d.get('glb', q)}.glb"); v = v @ RZ(math.radians(d.get("giro", 0))).T; p = v[v[:, 2] < v[:, 2].min() + .04]; cx = d.get("cx", (p[:, 0].min() + p[:, 0].max()) / 2); v = v - [cx, (v[:, 1].max() + v[:, 1].min()) / 2, v[:, 2].min()]; rig.poner(ob, v); return ob, v

def mirar(E, g):
	"""Los modelos con la cabeza girada: se endereza repartiendo el giro por el cuello."""
	g = math.radians(g)
	for e in E:
		for h, k in (("Cuello1", .35), ("Cuello2", .4), ("Cabeza", .25)): e["rot"][h] = RZ(g * k) @ e["rot"].get(h, np.eye(3))
	return E

def dibuja(q, ob, H, alto, esc, ang=290, solo=None, antes=None, ss=None):
	"""H: {anim: (lista de mallas, fps, extra, [pose para accesorios])}  ->  hojas webp + metadatos."""
	SS = ss or (1.8 if alto < 200 else 1.5); SS = .8 * 162 / alto if PRE else SS; lado = int(esc * alto * SS) // 2 * 2; cz = esc * .5 - .12; escena.preparar(ob, lado, esc, ang, 5 if PRE else 14, cz); meta, vista = {}, []
	for an, (V, fps, ex, *resto) in H.items():
		if solo and an not in solo: continue
		n = len(V); R = []
		for i, p in enumerate(V):
			if PRE and i % max(1, round(n / PRE)): continue
			rig.poner(ob, p); mas = antes(an, i, n, resto[0][i]) if antes else np.zeros((0, 3)); t = f"/tmp/_b{os.getpid()}.png"; escena.foto(t, escena.marco(np.vstack([p[::40], mas]))); R.append(hacer.pintar(cv2.imread(t, -1), SS))
		al = np.stack([f[..., 3] for f in R]).max(0) > 24; yy, xx = np.where(al); y0, y1, x0, x1 = max(0, yy.min() - 2), yy.max() + 3, max(0, xx.min() - 2), xx.max() + 3; Hh, L = R[0].shape[:2]; w, h = x1 - x0, y1 - y0; col = max(1, min(n, 2040 // w)); fil = (n + col - 1) // col; hoja = np.zeros((h * fil, w * col, 4), np.uint8)
		if not PRE:
			for i, f in enumerate(R): c = f[y0:y1, x0:x1]; hoja[(i // col) * h:(i // col) * h + c.shape[0], (i % col) * w:(i % col) * w + c.shape[1]] = c
			Image.fromarray(cv2.cvtColor(hoja, cv2.COLOR_BGRA2RGBA)).save(f"{hacer.SAL}/lr_{q}_{an}.webp", quality=90, method=6)
		meta[an] = {"n": n, "c": col, "w": int(w), "h": int(h), "alto": float(alto), "px": round(L / 2 - x0, 1), "py": round(Hh / 2 + cz * alto * math.cos(.06) - y0, 1), "golpe": ex.get("golpe", 0), "dur": round(n / fps, 2), "fps": fps, **({"zancada": round(ex["zancada"], 3)} if ex.get("zancada") else {})}; vista.append((an, R)); print(q, an, meta[an], flush=True)
		if xx.min() < 3 or xx.max() > L - 4 or yy.min() < 3: print("OJO: se sale del cuadro", q, an, xx.min(), xx.max(), L, yy.min())
	return meta, vista

def suela(V, tumba=False): return [p - [0, 0, p[:, 2].min()] for p in V] if tumba else V

class Farol:
	def __init__(s): s.c = hacer.Pieza(2, hacer.ORO, True, 5); s.o = hacer.Pieza(5, (.1, .08, .06), True, 6); s.l = hacer.Pieza(4, (1, .7, .25), False, 6); s.l.o.data.materials[0] = hacer.brillo((1, .56, .14), 1.25); s.b = hacer.Pieza(3, (.1, .08, .06), True, 6)
	def poner(s, g, k, d):
		d = hacer.uni(d); q = lambda z: g + d * z * k  # noqa: E731
		s.c.poner([g, q(.05)], [.005 * k, .005 * k]); s.o.poner([q(.045), q(.075), q(.082), q(.083), q(.084)], [.006 * k, .046 * k, .046 * k, .02 * k, .004 * k]); s.l.poner([q(.084), q(.1), q(.145), q(.165)], [.028 * k, .038 * k, .038 * k, .02 * k]); s.b.poner([q(.16), q(.168), q(.182)], [.03 * k, .043 * k, .036 * k]); return np.array([g, q(.18)])

class LanzaLarga:
	"""Lanza de caballeria con banderola: en alto al paso, baja y firme al cargar."""
	def __init__(s): s.m = hacer.Pieza(2, hacer.MADERA); s.p = hacer.Pieza(4, hacer.ACERO, True, 6); s.v = hacer.Pieza(4, (.55, .03, .04), False, 4)
	def poner(s, g, k, d, onda):
		d = hacer.uni(d); a = g - d * .42 * k; b = g + d * .86 * k; s.m.poner([a, b], [.013 * k, .01 * k]); s.p.poner([b - d * .01 * k, b + d * .03 * k, b + d * .06 * k, b + d * .16 * k], [.012 * k, .032 * k, .028 * k, .001], aplasta=.45); f = b - d * .1 * k; t = np.array([0, .16, -.05]) * k; w = lambda u: np.array([0, 0, .03 * k * math.sin(onda + u * 3)])  # noqa: E731
		s.v.poner([f, f + t * .5 + w(.4), f + t + w(.8), f + t * 1.5 + w(1.3)], [.05 * k, .046 * k, .034 * k, .004 * k], lado=(1, 0, 0), aplasta=.12); return np.array([a, b + d * .16 * k, f + t * 1.5])

MONTURA = {
	"iker_mula": dict(bestia="m_mula", manta=(.15, .22, (.06, .11, .05)), silla=(.03, .7), k=.8, persona="iker", alt=200.0, esc_j=2.9, tira="arco"),
	"sira_carnero": dict(bestia="m_carnero", manta=(.16, .24, (.09, .05, .22)), silla=(.05, .64), k=.84, persona="sira", alt=205.0, esc_j=2.9, tira="vara"),
	"pastora": dict(bestia="m_carnero", silla=(.05, .64), k=.84, persona="pastora", alt=175.0, esc_j=2.9),
	"caballera": dict(bestia="m_hipocampo", manta=(.16, .25, (.02, .16, .17)), silla=(-.052, .62), k=.82, persona="caballera", alt=185.0, esc_j=2.9),
	"lancera": dict(bestia="m_ciervoluna", manta=(.14, .22, (.08, .05, .2)), silla=(.21, .57), k=.82, persona="lancera", alt=205.0, esc_j=2.9),
	"espuma": dict(bestia="m_espuma", manta=(.16, .25, (.02, .16, .17)), silla=(.0, .65), k=.84, persona="espuma", alt=190.0, esc_j=2.9),
	"camellera": dict(bestia="m_camello", silla=(.09, .8), k=.78, persona="camellera", alt=215.0, esc_j=2.9),
	"jinetelobo": dict(bestia="m_loboblanco", silla=(.03, .68), k=.9, persona="jinetelobo", alt=185.0, esc_j=2.9),
	"jinete": dict(bestia="m_caballo", silla=(.07, .66), k=.86, persona="lancero", alt=185.0, esc_j=2.9),
	"reina": dict(bestia="ciervo", silla=(.03, .575), k=.68, blanco=True),
	"reina_caballo": dict(bestia="m_caballo", silla=(.07, .66), k=.86), "reina_hipocampo": dict(bestia="m_hipocampo", silla=(-0.052, .62), k=.82), "reina_pantera": dict(bestia="m_pantera", silla=(.06, .73), k=.82), "reina_ciervoluna": dict(bestia="m_ciervoluna", silla=(.21, .57), k=.84), "reina_ajolote": dict(bestia="m_ajolote", silla=(.1, .55), k=.82), "reina_pegaso": dict(bestia="m_pegaso", silla=(.05, .64), k=.84), "reina_zorro": dict(bestia="m_zorro", silla=(.1, .6), k=.8), "reina_oso": dict(bestia="m_oso", silla=(.1, .76), k=.84), "reina_lobo": dict(bestia="m_lobo", silla=(.1, .68), k=.84), "reina_grifo": dict(bestia="m_grifo", silla=(.0, .5), k=.76), "reina_dragon": dict(bestia="m_dragon", silla=(.0, .47), k=.74)}

def albino(ob):
	for m in ob.data.materials:
		n, l = m.node_tree.nodes, m.node_tree.links; b = next(x for x in n if x.type == "BSDF_PRINCIPLED"); c = b.inputs["Base Color"].links[0].from_socket; bw = n.new("ShaderNodeRGBToBW"); r = n.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[1].position = .0, .24; e[0].color = (.2, .16, .16, 1); e[1].color = (.98, .93, .84, 1); x = e.new(.07); x.color = (.6, .53, .48, 1); l.new(c, bw.inputs[0]); l.new(bw.outputs[0], r.inputs["Fac"]); l.new(r.outputs[0], b.inputs["Base Color"])

def montada(J, an, u, vel):
	"""Postura de la reina a caballo; u = fase del ciclo."""
	from hacer import doblar
	G = np.repeat(np.eye(3)[None], len(rig.N), 0).copy(); w = 2 * math.pi * u; ga = {"run": 1, "walk": .25}.get(an, 0); inc = .06 + .3 * (an == "run") + .05 * ga * math.sin(w + 1)
	for L, sg in (("Left", 1), ("Right", -1)):
		doblar(G, L + "UpLeg", (0, 1, 0), -sg * .42); doblar(G, L + "UpLeg", (1, 0, 0), -1.0); doblar(G, L + "Leg", (0, 1, 0), sg * .3); doblar(G, L + "Leg", (1, 0, 0), 1.12 + .08 * ga * math.sin(w)); doblar(G, L + "Foot", (1, 0, 0), -.25)
		doblar(G, L + "Arm", (0, 1, 0), sg * (.62 if L == "Left" else .74))
	doblar(G, "LowerBack", (1, 0, 0), inc * .5); doblar(G, "Spine", (1, 0, 0), inc * .5); doblar(G, "Neck", (1, 0, 0), -inc * .75 + .04 * math.sin(w)); doblar(G, "Neck", (0, 0, 1), -.18 + (.12 * math.sin(w) if an == "idle" else 0))
	b = .1 * ga * math.sin(w + .8); doblar(G, "LeftArm", (1, 0, 0), -.45 + b); doblar(G, "LeftForeArm", (1, 0, 0), -.95 - b); doblar(G, "LeftForeArm", (0, 1, 0), .3)
	doblar(G, "RightArm", (1, 0, 0), -1.2 - .1 * ga * math.sin(w) - (.2 if an == "run" else 0)); doblar(G, "RightForeArm", (1, 0, 0), -.42)
	if an == "hurt": k = math.sin(math.pi * u); doblar(G, "Spine", (1, 0, 0), -.45 * k); doblar(G, "Neck", (1, 0, 0), -.3 * k); doblar(G, "LeftArm", (1, 0, 0), -.8 * k)
	return G

def manta(ob, B, y, z, medio=.15, caida=.2, col=(.2, .012, .03)):
	"""Pano de montar pintado sobre el lomo (granate con ribete de oro): va con la piel, asi que nunca se separa."""
	v = B.v; u = np.abs(v[:, 1] - y) / medio; t = (z - v[:, 2]) / caida; e = np.maximum(u, t); a = np.clip((1 - e) / .05, 0, 1) * (v[:, 2] < z + .05) * (B.W[:, [i for i, x in enumerate(B.N) if x[:3] == "Ala" or x[1:3] in ("C_", "P_")]].sum(1) < .3); o = a * np.clip((e - .8) / .05, 0, 1)
	for n_, x in (("manta", a), ("ribete", o)): ob.data.attributes.new(n_, "FLOAT", "POINT").data.foreach_set("value", x.astype(np.float32))
	for mt in ob.data.materials:
		n, l = mt.node_tree.nodes, mt.node_tree.links; b = next(x for x in n if x.type == "BSDF_PRINCIPLED"); c = b.inputs["Base Color"].links[0].from_socket
		for nom, k in (("manta", col), ("ribete", (.62, .36, .08))): g = n.new("ShaderNodeAttribute"); g.attribute_name = nom; x = n.new("ShaderNodeMix"); x.data_type = "RGBA"; x.inputs[7].default_value = (*k, 1); l.new(g.outputs["Fac"], x.inputs[0]); l.new(c, x.inputs[6]); c = x.outputs[2]
		l.new(c, b.inputs["Base Color"])

def flanco(B, N=48):
	"""Media anchura del cuerpo segun (y, z): la falda y la capa se apoyan por fuera en vez de atravesar al animal."""
	m = B.W[:, [B.ix[x] for x in ("Raiz", "Lomo", "Pecho", "TA_I", "TA_D", "DA_I", "DA_D")]].sum(1) > .5; q = B.v[m]; y0, y1, z0, z1 = q[:, 1].min(), q[:, 1].max(), q[:, 2].min(), q[:, 2].max(); g = np.zeros((N, N), np.float32); iy = ((q[:, 1] - y0) / (y1 - y0) * (N - 1)).round().astype(int); iz = ((q[:, 2] - z0) / (z1 - z0) * (N - 1)).round().astype(int); np.maximum.at(g, (iz, iy), np.abs(q[:, 0]).astype(np.float32)); g = cv2.GaussianBlur(cv2.dilate(g, np.ones((7, 7))), (0, 0), 1.0)
	def f(y, z):
		n = len(y); m = -n % 256; q = lambda a, a0, a1: np.pad(((a - a0) / (a1 - a0) * (N - 1)).astype(np.float32), (0, m), constant_values=-9).reshape(-1, 256)  # noqa: E731
		r = cv2.remap(g, q(y, y0, y1), q(z, z0, z1), cv2.INTER_LINEAR, borderValue=0).ravel()[:n]; return np.where(r > .012, r + .018, 0)
	return f

def tensa(an, u): return bestia.suave([(0, 0), (.2, .7), (.5, 1), (.56, 0), (1, 0)])(u) if an == "attack" else 0
def tirador(g, tira, an, u):
	"""Brazos de quien dispara desde la silla (se suman a la postura de montar)."""
	k = bestia.suave([(0, 0), (.22, 1), (.68, 1), (1, 0)])(u) if an == "attack" else 0; t = tensa(an, u); X, Z = (1, 0, 0), (0, 0, 1)
	if tira == "arco":
		hacer.doblar(g, "LeftArm", X, -.75 * k); hacer.doblar(g, "LeftForeArm", X, .85 * k); hacer.doblar(g, "RightArm", X, .55 - .6 * k); hacer.doblar(g, "RightForeArm", X, -.5 - .75 * k); hacer.doblar(g, "RightArm", Z, -.5 * k * (.4 + .6 * t)); hacer.doblar(g, "Spine", Z, -.35 * k); hacer.doblar(g, "Neck", Z, .35 * k)
	else:
		hacer.doblar(g, "RightArm", X, .45 - .75 * k + .25 * t); hacer.doblar(g, "RightForeArm", X, -.65 + .75 * k)
def arma_j(fa, tira, an, i, n, mr, ml, k):
	u = i / n; t = tensa(an, u); c = {"mano": lambda L: ((ml if L == "Left" else mr) / k), "t": i / 24, "osc": 0}
	if tira == "arco": q = bestia.suave([(0, 0), (.22, 1), (.7, 1), (1, 0)])(u) if an == "attack" else 0; c.update(tension=t, flecha=an == "attack" and .1 < u < .56, arco_dir=(0, -1, -.55 * (1 - q)), arco_up=(.12 * (1 - q), -.55 * (1 - q), 1))
	else: q = bestia.suave([(0, 0), (.35, .3), (.52, 1), (.7, .9), (1, 0)])(u) if an == "attack" else 0; c.update(arma=(-.05, -.12 - .95 * q, 1.0 - .55 * q), atras=.42, k=t if t else q)
	fa.poner(c)
	for y in vars(fa).values():
		for z in (y if isinstance(y, list) else [y]):
			if hasattr(z, "o"): z.o.scale = (k, k, k)
	p = (ml if tira == "arco" else mr); return np.array([p + [0, 0, .4 * k], p - [0, 0, .4 * k], p + [0, -.6 * k, 0], p + [0, -.3 * k, .55 * k]])
def jinete(q, solo=None):
	M = MONTURA[q]; d = F[M["bestia"]]; ob, v = carga(M["bestia"], d); B = Bestia(ob, v, d); ALT = M.get("alt", 250.0); persona = M.get("persona", "reina")
	if "brillo" in d: d["brillo"](ob)
	if M.get("blanco"): albino(ob)
	manta(ob, B, M["silla"][0] + .01, M["silla"][1] + .06, *M.get("manta", (.16, .25)))
	ro, rv = rig.cargar(f"{hacer.GLB}/{persona}.glb", False); J = rig.articulaciones(rv, M.get("aj") or ({"hombro_x": .085} if persona == "reina" else {})); rig.poner(ro, rv); W = rig.pesos(ro, rv, J)
	for L in ("Left", "Right"): rv = hacer.cerrar(rv, W, J, L, 1.0)
	cw = rig.capa(rv, W, J, .035, .8, .3) if persona == "reina" else np.zeros(len(rv)); escena.mate(ro); persona == "reina" and monstruos.aclara(1.35, .78)(ro); fuera = flanco(B); tira = M.get("tira"); fa = Farol() if persona == "reina" else (LanzaLarga() if not tira else (hacer.Arco() if tira == "arco" else __import__("protas").Orbe())); k = M["k"]; H = {}; il = B.ix["Lomo"]; st = np.array([0, M["silla"][0], M["silla"][1]]); rie = hacer.Pieza(5, (.12, .06, .03)); ab = d.get("bocado", d["lomo"][6])
	an_ = {"idle": (reposo(B, 36, .8), 0), "walk": marcha(B, d.get("anda", "paso"), 26), "run": marcha(B, "galope", 14, 1.05), "hurt": (herida(B, 12), 0)}
	an_["attack"] = (ataque(B, "mordisco" if persona != "reina" else "encabrita", 24 if persona != "reina" else 28, 13 if persona != "reina" else 16), 0)
	if tira: an_["attack"] = (reposo(B, 22, 1.0), 0)
	if d.get("bipedo"): an_["walk"] = bipedo(B, 28); an_["run"] = bipedo(B, 16, True); [e.update(sueltas=bestia.BRAZOS) for a in ("idle", "hurt") for e in an_[a][0]]
	if "alas" in d:
		for a in ("idle", "walk", "hurt", "attack"):
			m = len(an_[a][0]); [bestia.alas(B, e["rot"], -.62 + .06 * math.sin(2 * math.pi * i / m), 1.12, -.12) for i, e in enumerate(an_[a][0])]
		if d.get("bipedo"): m = len(an_["run"][0]); [bestia.alas(B, e["rot"], .55 * math.sin(2 * math.pi * i / m) - .05, .55, .35 * math.sin(2 * math.pi * i / m - .9)) for i, e in enumerate(an_["run"][0])]
	if d.get("vuela"): [bestia.alas(B, e["rot"], .55 * math.sin(2 * math.pi * i / 14) - .05, .5, .35 * math.sin(2 * math.pi * i / 14 - .9)) for i, e in enumerate(an_["run"][0])]
	PT = {}
	for an, (E, z) in an_.items():
		if solo and an not in solo: continue
		if d.get("mira"): mirar(E, d["mira"])
		V, X = [], []; n = len(E)
		for i, e in enumerate(E):
			p, P, G = B.posar(e); as_ = P[il] + G[il] @ (st - B.O[il]); R = rig_orto(np.eye(3) * .65 + G[il] * .35); g = montada(J, an, i / n, 0); cg = bestia.suave([(0, 0), (.4, .5), (.54, 1), (.7, .9), (1, 0)])(i / n) if an == "attack" else (1 if an == "run" else 0)
			if tira: tirador(g, tira, an, i / n)
			elif persona != "reina": [hacer.doblar(g, "RightArm", (1, 0, 0), .62 + .1 * cg), hacer.doblar(g, "RightForeArm", (1, 0, 0), -.75 + .55 * cg)]
			g = np.einsum("ij,bjk->bik", R, g); rp, RP = rig.posar(rv, W, J, g, np.zeros(3)); w = 2 * math.pi * i / n
			## Capa: colgada del cuello; con el galope vuela hacia atras en ondas.
			o = J["Neck"] + [0, .03, -.02]; on = RP[rig.ID["Neck"]] + g[rig.ID["Spine1"]] @ np.array([0, .03, -.02]); q_ = rv - o; dp = np.clip(-q_[:, 2], 0, 1); a0, am = {"idle": (.3, .03), "walk": (.42, .07), "run": (1.02, .16), "hurt": (.5, .1), "attack": (.5, .1)}[an]; A = a0 * np.clip(dp / .12, 0, 1) ** .7 + am * np.sin(w - dp * 5) * np.clip(dp * 2.5, 0, 1); c_ = np.stack([q_[:, 0] * (1 + .15 * dp), q_[:, 1] * np.cos(A) + dp * np.sin(A), np.where(q_[:, 2] < 0, -dp * np.cos(A) + q_[:, 1] * np.sin(A) * .3, q_[:, 2])], 1) + on
			rp = rp * (1 - cw)[:, None] + c_ * cw[:, None]; base = RP[0].copy(); f = lambda x: (x - base) * k + as_ + [0, 0, .04]  # noqa: E731
			mano = lambda L: f(RP[rig.ID[L + "Hand"]] + g[rig.ID[L + "Hand"]] @ (J[L + "Dedos"] - J[L + "Hand"]) * .6)  # noqa: E731
			ic = B.ix["Cabeza"]; boca = P[ic] + G[ic] @ (np.array([0, ab[0], ab[1]]) - B.O[ic]) * .8; V.append(p); PT.setdefault(an, []).append((f(RP), g, k)); rp = f(rp); lo = (rp - P[il]) @ G[il] + B.O[il]; wd = fuera(lo[:, 1], lo[:, 2]); hx = np.where(np.abs(lo[:, 0]) < wd, np.where(lo[:, 0] >= 0, 1, -1) * wd, lo[:, 0]); rp = rp + (hx - lo[:, 0])[:, None] * G[il][:, 0]; X.append((rp, mano("Right"), mano("Left"), boca, [.0, .25 * (an == "run") + .12 * math.sin(w + .5) * (an != "idle") + .04 * math.sin(w), -1] if persona == "reina" else [-.02, .1 * (1 - cg) - 1.0 * cg + .03 * math.sin(w), 1 - 1.02 * cg]))
		H[an] = (V, 16 if an in ("idle", "hurt") else 24, {"zancada": z, **({"golpe": (12 if tira else 13) if persona != "reina" else 16} if an == "attack" else {})}, X)
	top = max(float(H[a][3][0][0][:, 2].max()) for a in H); print("alto total", round(top, 3)); px = ALT / top; esc = M.get("esc_j", d.get("esc_j", 2.3))
	for a in H: H[a][2]["zancada"] = H[a][2]["zancada"] / top
	if os.environ.get("RIG_PUNTOS"):
		import ropa
		ropa.camara(d.get("ang", 290)); m = {a: {"p": [ropa.de_pose(P_ / top, g_ * (k_ / top), J, 0) for P_, g_, k_ in PT[a]], "fps": H[a][1], "alto": ALT, "k": k / top, "golpe": H[a][2].get("golpe", 0)} for a in H}
		json.dump(m, open(f"{hacer.SAL}/puntos_{q}.json", "w"), separators=(",", ":")); print("PUNTOS", q, {a: len(x["p"]) for a, x in m.items()}, flush=True); return m, []
	def pon(an, i, n, x):
		rm, mr, ml, bo, dr = x; rig.poner(ro, rm); fp = fa.poner(mr, k, np.array(dr, float)) if persona == "reina" else (arma_j(fa, tira, an, i, n, mr, ml, k) if tira else fa.poner(mr, k, np.array(dr, float), i * .9)); m = (ml + bo) / 2 - [0, 0, .035]; rie.poner([ml, ml * .6 + m * .4 - [0, 0, .008], m, bo * .6 + m * .4, bo], [.005] * 5); tira and rie.ver(an != "attack"); return np.vstack([rm[::40], fp])
	m, vi = dibuja(q, ob, H, px, esc, d.get("ang", 290), None, pon)
	for a in m: m[a]["alto"] = ALT
	return m, vi

def hacer_uno(q, solo=None):
	d = F[q]; ob, v = carga(q, d); B = d.get("clase", Bestia)(ob, v, d); H = {}
	if "brillo" in d: d["brillo"](ob)
	for an, (E, z, *x) in d["anims"](B).items():
		if solo and an not in solo: continue
		if d.get("mira"): mirar(E, d["mira"])
		fps = 16 if an in ("idle", "hurt") else 24
		if an == "idle": E = E[::1]
		V = suela([B.posar(e)[0] for e in E], an == "death"); H[an] = (V, fps, {"zancada": z, **(x[0] if x else {})})
	return dibuja(q, ob, H, d["alto"], d["esc"], d.get("ang", 290), solo)

if __name__ == "__main__":
	q = sys.argv[1]; so = sys.argv[2].split(",") if len(sys.argv) > 2 else None; m, vi = (globals()["jinete"](q, so) if q in MONTURA else hacer_uno(q, so)); PRE or not vi or json.dump(m, open(f"{hacer.SAL}/lr_{q}.json", "w"), default=float); vi and hacer.tira(vi, f"{hacer.SAL}/tira_{q}.png", 1 if PRE else 3)
