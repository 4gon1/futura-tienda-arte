"""Collections and artwork membership for the public gallery."""

COLLECTIONS = [
    ("marinas", "Marinas y playas", "La costa, las olas y la luz del Mediterráneo.", "m09",
     "web-04 web-06 web-07 m09 m01 m03 m04 m05 m06 m07 m08 m10 m11"),
    ("paisajes", "Paisajes y naturaleza", "Ríos, campos y caminos pintados al óleo.", "p05",
     "p05 p01 p02 p04 p06 p07"),
    ("pueblos", "Pueblos y arquitectura", "Calles, patios y rincones de Andalucía.", "u02",
     "web-09 u01 u02 u03 u04 u05 u06"),
    ("bodegones", "Bodegones", "Frutas y composiciones de estudio.", "f07",
     "web-01 f01 f02 f07"),
    ("flores", "Flores", "Rosas, girasoles y flores de vivos colores.", "f08",
     "f08 f03 f04 f05 f09 f10"),
    ("figuras", "Figuras y costumbres", "Personajes y escenas de la vida cotidiana.", "h01",
     "h01 h02"),
    ("animales", "Animales", "Obras de temática animal y del mundo submarino.", "a03",
     "a01 a03"),
]

def membership():
    result = {}
    for key, _, _, cover, slugs in COLLECTIONS:
        members = slugs.split()
        if cover not in members:
            raise ValueError(f"Portada fuera de la colección: {key}")
        for slug in members:
            if slug in result:
                raise ValueError(f"Obra repetida: {slug}")
            result[slug] = key
    return result
