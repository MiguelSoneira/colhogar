"""Catálogo de ejercicios desde la API pública de wger (https://wger.de/api/v2/).

Uso:
    python scripts/wger_ejercicios.py [--cache DIR]

Descarga /exerciseinfo/ paginando hasta el final y genera
supabase/seed/ejercicios.sql (o ejercicios_1.sql, ejercicios_2.sql... si pasa de 900 KB)
con INSERTs a public.exercises en lotes de 100 filas.
"""
import argparse
import html
import json
import re
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

API = "https://wger.de/api/v2/exerciseinfo/?limit=100&offset={}"
RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "supabase" / "seed"
LOTE = 100
MAX_BYTES = 900 * 1024
DESC_MAX = 600
ES, EN = 4, 2

CATEGORIAS = {
    "Abs": "Abdominales", "Arms": "Brazos", "Back": "Espalda", "Calves": "Gemelos",
    "Cardio": "Cardio", "Chest": "Pecho", "Legs": "Piernas", "Shoulders": "Hombros",
}

# Clave: name_en de wger (o el nombre latino si name_en viene vacío).
MUSCULOS = {
    "Chest": "Pectoral", "Pectoralis major": "Pectoral",
    "Biceps": "Bíceps", "Biceps brachii": "Bíceps",
    "Triceps": "Tríceps", "Triceps brachii": "Tríceps",
    "Shoulders": "Deltoides", "Anterior deltoid": "Deltoides",
    "Lats": "Dorsal", "Latissimus dorsi": "Dorsal",
    "Traps": "Trapecio", "Trapezius": "Trapecio",
    "Quads": "Cuádriceps", "Quadriceps femoris": "Cuádriceps",
    "Hamstrings": "Isquiotibiales", "Biceps femoris": "Isquiotibiales",
    "Glutes": "Glúteos", "Gluteus maximus": "Glúteos",
    "Calves": "Gemelos", "Gastrocnemius": "Gemelos",
    "Abs": "Abdominales", "Rectus abdominis": "Abdominales",
    "Obliques": "Oblicuos", "Obliquus externus abdominis": "Oblicuos",
    "Brachialis": "Braquial",
    "Forearms": "Antebrazos",
    "Soleus": "Sóleo",
    "Serratus anterior": "Serrato",
}

EQUIPAMIENTO = {
    "Barbell": "Barra", "Dumbbell": "Mancuernas", "Kettlebell": "Kettlebell",
    "Bench": "Banco", "Pull-up bar": "Barra de dominadas",
    "none (bodyweight exercise)": "Peso corporal", "SZ-Bar": "Barra Z",
    "Gym mat": "Esterilla", "Swiss Ball": "Fitball", "Incline bench": "Banco inclinado",
    "Resistance band": "Banda elástica", "Cable machine": "Polea",
}


def descargar(cache: Path) -> list:
    cache.mkdir(parents=True, exist_ok=True)
    todos, offset = [], 0
    while True:
        f = cache / f"pagina_{offset:05d}.json"
        if f.exists():
            datos = json.loads(f.read_text(encoding="utf-8"))
        else:
            req = urllib.request.Request(API.format(offset), headers={"User-Agent": "catalogo-ejercicios/1.0", "Accept": "application/json"})
            for intento in range(4):
                try:
                    with urllib.request.urlopen(req, timeout=60) as r:
                        datos = json.loads(r.read().decode("utf-8"))
                    break
                except Exception as e:  # reintento simple
                    if intento == 3:
                        raise
                    print(f"  reintento offset {offset}: {e}", file=sys.stderr)
                    time.sleep(3 * (intento + 1))
            f.write_text(json.dumps(datos, ensure_ascii=False), encoding="utf-8")
        todos.extend(datos["results"])
        print(f"  offset {offset}: {len(datos['results'])} (total {len(todos)}/{datos['count']})")
        if not datos.get("next"):
            break
        offset += LOTE
    return todos


def limpiar(texto):
    if not texto:
        return None
    t = re.sub(r"<[^>]+>", " ", texto)
    t = html.unescape(t)
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        return None
    if len(t) > DESC_MAX:
        t = t[: DESC_MAX - 1].rstrip() + "…"
    return t


def traduce(valor, tabla, sin_mapear, tipo):
    if valor in tabla:
        return tabla[valor]
    sin_mapear.add((tipo, valor))
    return valor


def musculos(lista, sin_mapear):
    out = []
    for m in lista:
        clave = (m.get("name_en") or "").strip() or m["name"]
        v = traduce(clave, MUSCULOS, sin_mapear, "músculo")
        if v not in out:
            out.append(v)
    return out


def transformar(crudos):
    sin_mapear, filas = set(), []
    for e in crudos:
        tr = {}
        for t in e.get("translations", []):
            if t.get("language") in (ES, EN) and (t.get("name") or "").strip() and t["language"] not in tr:
                tr[t["language"]] = t
        es, en = tr.get(ES), tr.get(EN)
        elegida = es or en
        if not elegida or not e.get("category"):
            continue
        nombre = re.sub(r"\s+", " ", elegida["name"]).strip()
        if not nombre:
            continue
        imgs = e.get("images") or []
        principal = next((i for i in imgs if i.get("is_main")), imgs[0] if imgs else None)
        lic = e.get("license") or {}
        licencia = lic.get("short_name") or None
        autor = (e.get("license_author") or "").strip()
        if licencia and autor:
            licencia = f"{licencia} — {autor}"
        equipo = []
        for q in e.get("equipment", []):
            v = traduce(q["name"], EQUIPAMIENTO, sin_mapear, "equipamiento")
            if v not in equipo:
                equipo.append(v)
        filas.append({
            "wger_id": e["id"],
            "name": nombre,
            "name_en": re.sub(r"\s+", " ", en["name"]).strip() if en else None,
            "category": traduce(e["category"]["name"], CATEGORIAS, sin_mapear, "categoría"),
            "muscles": musculos(e.get("muscles", []), sin_mapear),
            "muscles_secondary": musculos(e.get("muscles_secondary", []), sin_mapear),
            "equipment": equipo,
            "description": limpiar(elegida.get("description")),
            "image_url": principal["image"] if principal else None,
            "license": licencia,
            "es": es is not None,
        })
    # Duplicados por nombre (sin distinguir mayúsculas): gana el que tiene imagen; a igualdad, el id más bajo.
    filas.sort(key=lambda f: f["wger_id"])
    unicos = {}
    for f in filas:
        k = f["name"].casefold()
        if k not in unicos or (unicos[k]["image_url"] is None and f["image_url"] is not None):
            unicos[k] = f
    return sorted(unicos.values(), key=lambda f: f["wger_id"]), sin_mapear, len(filas)


def lit(v):
    if v is None:
        return "NULL"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, list):
        return "ARRAY[]::text[]" if not v else "ARRAY[" + ", ".join(lit(x) for x in v) + "]::text[]"
    return "'" + str(v).replace("'", "''") + "'"


COLS = "wger_id, name, name_en, category, muscles, muscles_secondary, equipment, description, image_url, license, source"


def bloques(filas):
    for i in range(0, len(filas), LOTE):
        trozo = filas[i : i + LOTE]
        valores = ",\n".join(
            "  (" + ", ".join(lit(f[c]) for c in ["wger_id", "name", "name_en", "category", "muscles",
                                                   "muscles_secondary", "equipment", "description",
                                                   "image_url", "license"]) + ", 'wger')"
            for f in trozo)
        yield f"INSERT INTO public.exercises ({COLS}) VALUES\n{valores}\nON CONFLICT (wger_id) DO NOTHING;\n\n"


def escribir(filas):
    SALIDA.mkdir(parents=True, exist_ok=True)
    for viejo in SALIDA.glob("ejercicios*.sql"):
        viejo.unlink()
    cab = "-- Catálogo de ejercicios de wger (https://wger.de), generado por scripts/wger_ejercicios.py\n\n"
    partes, actual = [], cab
    for b in bloques(filas):
        if len((actual + b).encode("utf-8")) > MAX_BYTES and actual != cab:
            partes.append(actual)
            actual = cab
        actual += b
    partes.append(actual)
    if len(partes) == 1:
        rutas = [SALIDA / "ejercicios.sql"]
    else:
        rutas = [SALIDA / f"ejercicios_{i}.sql" for i in range(1, len(partes) + 1)]
    for r, p in zip(rutas, partes):
        r.write_text(p, encoding="utf-8", newline="\n")
    # Copia en JSON para el modo demo de la app
    demo = Path(__file__).resolve().parent.parent / "public" / "data" / "ejercicios.json"
    demo.parent.mkdir(parents=True, exist_ok=True)
    demo.write_text(json.dumps([{k: v for k, v in f.items() if k != "es"} for f in filas], ensure_ascii=False), encoding="utf-8")
    return rutas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=str(Path(tempfile.gettempdir()) / "wger_cache"))
    a = ap.parse_args()
    crudos = descargar(Path(a.cache))
    filas, sin_mapear, validas = transformar(crudos)
    if sin_mapear:
        print("SIN TRADUCIR:", sorted(sin_mapear))
    rutas = escribir(filas)
    print(f"API: {len(crudos)} | válidos: {validas} | tras quitar duplicados: {len(filas)}")
    print(f"con imagen: {sum(1 for f in filas if f['image_url'])} | nombre en español: {sum(1 for f in filas if f['es'])}")
    for r in rutas:
        print(f"{r} ({r.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
