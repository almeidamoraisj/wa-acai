"""Gera uma base complementar de ruas a partir de uma exportação XML do OSM.
Uso: python gerar-rede-ruas.py mapa.osm ruas-barra-oeste.json
A rede é destinada à identificação de ruas, não ao cálculo de rotas.
"""
import json
import math
import sys
import xml.etree.ElementTree as ET
from datetime import date

origem, destino = sys.argv[1:]
mapa = ET.parse(origem).getroot()
limites = mapa.find("bounds").attrib
tipos = {
    "residential", "living_street", "unclassified", "service", "road", "track",
    "primary", "secondary", "tertiary", "trunk", "motorway",
    "primary_link", "secondary_link", "tertiary_link", "trunk_link", "motorway_link"
}
coordenadas = {
    no.get("id"): [float(no.get("lat")), float(no.get("lon"))]
    for no in mapa.findall("node")
}
nos, segmentos, nomes, indices = [], [], {}, {}

def indice_no(id_no):
    """Reaproveita os nós das vias que compartilham o mesmo ponto."""
    if id_no not in indices:
        indices[id_no] = len(nos)
        nos.append(coordenadas[id_no])
    return indices[id_no]

for via in mapa.findall("way"):
    tags = {tag.get("k"): tag.get("v") for tag in via.findall("tag")}
    if tags.get("highway") not in tipos:
        continue
    id_via = int(via.get("id"))
    nome = tags.get("name:pt") or tags.get("name")
    if nome:
        nomes[id_via] = nome
    referencias = [no.get("ref") for no in via.findall("nd")]
    for a, b in zip(referencias, referencias[1:]):
        if a not in coordenadas or b not in coordenadas or a == b:
            continue
        u, v = coordenadas[a], coordenadas[b]
        metros = 111195 * math.hypot(v[0] - u[0],
            (v[1] - u[1]) * math.cos(math.radians((u[0] + v[0]) / 2)))
        if metros > 0:
            segmentos.append([indice_no(a), indice_no(b), round(metros, 2), 0, id_via])
bbox = [float(limites[k]) for k in ("minlat", "minlon", "maxlat", "maxlon")]
dados = {
    "version": date.today().isoformat(), "source": "© OpenStreetMap contributors",
    "license": "ODbL-1.0", "licenseUrl": "https://www.openstreetmap.org/copyright",
    "downloadUrl": "https://api.openstreetmap.org/api/0.6/map?bbox=" +
        ",".join(str(bbox[i]) for i in (1, 0, 3, 2)),
    "bounds": bbox, "nodes": nos, "segments": segmentos, "wayNames": nomes
}
with open(destino, "w", encoding="utf-8") as arquivo:
    json.dump(dados, arquivo, ensure_ascii=False, separators=(",", ":"))
print(f"{len(nos)} nós, {len(segmentos)} segmentos, {len(nomes)} vias nomeadas")
