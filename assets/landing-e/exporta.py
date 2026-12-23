"""Exporta los másteres de esta carpeta a public/e/. Uso: python assets/landing-e/exporta.py (requiere Pillow y numpy).

Tres recetas:
- TINTA: serigrafía. Un solo color y cuatro niveles de alfa, sin pérdida; el WebP con pérdida pesaba entre 4 y 14 veces más.
- FOTO: papel y recortes, con pérdida.
- el resto, pixel art: sin pérdida y sin tocar.
"""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

AQUI = Path(__file__).parent
SALIDA = AQUI.parents[1] / "public" / "e"

TINTA = {"hero-plancha", "hero-aros", "hero-figura-rosa", "hero-figura-azul", "imagina-figura-rosa", "imagina-figura-azul", "imagina-banda", "infinito-rosa", "infinito-azul", "que-es-manos", "que-es-orbe-disco", "que-es-orbe-rosa", "que-es-orbe-azul", "que-es-ojo-azul", "que-es-ojo-rosa", "que-es-ojo-logo"}
FOTO = {"hero-papel", "hero-figura-papel", "franja-papel", "rasgado-historia", "rasgado-imagina", "rasgado-contacto", "hoja", "aprende-figura", "nota-1", "nota-2", "nota-3", "nota-4", "infinito-papel", "infinito-tinta"}
SELLOS = {"sello-1", "sello-2", "sello-3", "sello-4"}


def tinta(imagen: Image.Image) -> Image.Image:
    p = np.array(imagen.convert("RGBA")).astype(float)
    alfa = p[..., 3]
    color = np.median(p[alfa > 200][:, :3], axis=0)
    niveles = np.round(alfa / 85) * 85
    p[..., :3] = color
    p[..., 3] = niveles
    p[niveles == 0] = 0
    return Image.fromarray(p.astype(np.uint8))


def grano(imagen: Image.Image, lado: int = 360) -> Image.Image:
    """Motas de la plancha como azulejo transparente, válido sobre cualquier tinta."""
    p = np.array(imagen.convert("RGB").crop((0, 0, lado, lado))).astype(float)
    luz = p.mean(axis=2) - np.median(p.mean(axis=2))
    salida = np.zeros((lado, lado, 4), np.uint8)
    salida[..., :3] = np.where(luz > 0, 255, 0)[..., None]
    salida[..., 3] = np.round(np.clip(np.abs(luz) - 10, 0, 90) / 30) * 42
    salida[salida[..., 3] == 0] = 0
    return Image.fromarray(salida)


def guarda(imagen: Image.Image, carpeta: str, nombre: str, calidad: int | None = None) -> None:
    destino = SALIDA / carpeta / f"{nombre}.webp"
    destino.parent.mkdir(parents=True, exist_ok=True)
    opciones = {"lossless": True, "quality": 100} if calidad is None else {"quality": calidad}
    imagen.save(destino, method=6, **opciones)


def ancho(imagen: Image.Image, w: int) -> Image.Image:
    return imagen.resize((w, round(imagen.height * w / imagen.width)), Image.LANCZOS)


def exporta(ruta: Path) -> None:
    carpeta, nombre, imagen = ruta.parent.name, ruta.stem, Image.open(ruta)
    if nombre == "grano":
        guarda(grano(imagen), carpeta, nombre)
    elif nombre in TINTA:
        # Las dos planchas del hero solo se ven desde la columna central.
        if nombre in {"hero-plancha", "hero-aros"}:
            imagen = imagen.crop((round(imagen.width * 620 / 1440), 0, imagen.width, imagen.height))
        guarda(tinta(imagen), carpeta, nombre)
    elif nombre in FOTO:
        guarda(imagen, carpeta, nombre, 72)
    elif nombre == "papel":
        guarda(ancho(imagen, 1440), carpeta, nombre, 60)
    elif nombre in SELLOS:
        guarda(ancho(imagen, 144), carpeta, nombre, 80)
    else:
        guarda(imagen, carpeta, nombre)
    if nombre == "mapa":
        # En móvil el mar va aparte: franja del mapa reflejada para que repita, y su orilla.
        franja = imagen.convert("RGBA").crop((0, 764, 1440, 940))
        mar = Image.new("RGBA", (1440, 352))
        mar.paste(franja, (0, 0))
        mar.paste(ImageOps.flip(franja), (0, 176))
        guarda(mar, carpeta, "mar")
        guarda(imagen.crop((0, 0, 1440, 36)), carpeta, "ola")


with ThreadPoolExecutor() as hilos:
    list(hilos.map(exporta, sorted(AQUI.glob("*/*.webp"))))

for carpeta in sorted(SALIDA.iterdir()):
    pesos = sorted((f.stat().st_size, f.name) for f in carpeta.glob("*.webp"))
    print(carpeta.name, sum(p for p, _ in pesos), pesos[-4:])
