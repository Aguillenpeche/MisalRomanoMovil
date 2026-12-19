"""Adaptación del extractor de MisalRomano. Solo se guardan datos litúrgicos y citas."""

import re
from datetime import date, timedelta
from pathlib import Path
import subprocess
import tempfile
import unicodedata


def adviento(y):
    d = date(y, 11, 27)
    return d + timedelta(days=(6 - d.weekday()) % 7)


def leer_pdf(b):
    if not b.startswith(b"%PDF-"):
        raise ValueError("El documento no es un PDF")
    with tempfile.TemporaryDirectory() as tmp:
        pdf = Path(tmp) / "calendario.pdf"
        pdf.write_bytes(b)
        s = subprocess.run(
            ["pdftotext", "-layout", str(pdf), "-"],
            check=True,
            timeout=80,
            capture_output=True,
            encoding="utf-8",
        ).stdout
    return unicodedata.normalize("NFC", s)


def bloques(s, y):
    portada = s[:3400]
    if not re.search(rf"{y}\s*[-–/]\s*{y+1}", portada):
        raise ValueError("La portada no corresponde al curso esperado")
    # Algunos PDF llevan marcas de imprenta y márgenes alternos en páginas pares e impares.
    lineas = []
    for pagina in s.split("\f"):
        ls = [l.rstrip() for l in pagina.split("\n") if ".indd " not in l]
        margen = min((len(l) - len(l.lstrip()) for l in ls if l.strip()), default=0)
        lineas.extend(l[margen:] for l in ls)
    primero = adviento(y)
    inicio = next(
        i
        for i, l in enumerate(lineas)
        if re.match(rf"^\s*{primero.day} (?:0 )?I DOMINGO DE ADVIENTO\b", l)
    )
    mes, ano, previo = primero.month, y, primero.day
    hdr = re.compile(r"^\s{0,3}(\d{1,2}) (?:0 )?([A-ZÁÉÍÓÚÑ0-9«].*)$")
    dias = "LUNES MARTES MIÉRCOLES JUEVES VIERNES SÁBADO DOMINGO".split()
    out = {}
    bloque = []
    for l in lineas[inicio:]:
        m = hdr.match(l)
        wd = re.search(r"\b" + DIAS + r"\b", m[2][:60]) if m else None
        if not wd or "–" in m[2][:4] or int(m[1]) < 1:
            bloque.append(l)
            continue
        d = int(m[1])
        if d < previo:
            mes += 1
            if mes == 13:
                mes, ano = 1, ano + 1
        fecha = date(ano, mes, d)
        if dias[fecha.weekday()] != wd[1]:
            raise ValueError(f"No coincide el día de la semana de {fecha}")
        bloque = []
        out.setdefault(fecha.isoformat(), []).append((m[2], bloque))
        previo = d
    return out


DIAS = r"(LUNES|MARTES|MIÉRCOLES|JUEVES|VIERNES|SÁBADO|DOMINGO)"
NOMBRE = {
    "LUNES": "Lunes",
    "MARTES": "Martes",
    "MIÉRCOLES": "Miércoles",
    "JUEVES": "Jueves",
    "VIERNES": "Viernes",
    "SÁBADO": "Sábado",
    "DOMINGO": "Domingo",
}
SALTA = re.compile(
    r"^(COMIENZA|Y LA OCTAVA|TERMINA|[A-ZÁÉÍÓÚ]+ SEMANA|SEMANA|.*Salterio|Comienza|En la misa|—)"
)
PEQ = {
    "de",
    "la",
    "del",
    "y",
    "los",
    "las",
    "el",
    "en",
    "e",
    "a",
    "al",
    "o",
    "su",
    "bienaventurada",
    "apóstol",
    "apóstoles",
    "evangelista",
    "patrono",
    "patrona",
    "dentro",
    "semana",
    "tiempo",
    "ordinario",
    "feria",
    "misa",
}
ROM = re.compile(r"^[IVXL]+$")


def caso(s):
    # Pone en minúsculas las palabras escritas en mayúsculas, salvo la inicial y los números romanos.
    out = []
    ini = True
    for w in re.split(r"(\s+)", s):
        if not w.strip():
            out.append(w)
            continue
        core = re.sub(r"[^\wÁÉÍÓÚÑÜáéíóúñü]", "", w)
        if core and core.upper() == core and not core.isdigit():
            if ROM.match(core):
                out.append(w)
            elif core.lower() in PEQ and not ini:
                out.append(w.lower())
            else:
                out.append(w[:1] + w[1:].lower() if w[:1].isalpha() else w[:2] + w[2:].lower())
        else:
            out.append(w)
        ini = w.rstrip().endswith((".", ":"))
    return "".join(out)


RANGO = [
    (r",?\s*solemnidad$", "solemnidad"),
    (r",?\s*fiesta$", "fiesta"),
    (r",?\s*(?:memoria|m\.) obligatoria$", "memoria obligatoria"),
    (r",?\s*(?:memoria|m\.) libre$", "memoria libre"),
    (r",?\s*conmemoración$", "conmemoración"),
    (r",?\s*feria$", "feria"),
]


def separa(t):
    for pat, r in RANGO:
        if re.search(pat, t):
            return re.sub(pat, "", t).strip(" ,"), r
    return t.strip(" ,"), ""


def titulo(rest, lines):
    wd = re.match(DIAS, rest)
    dia = NOMBRE[wd.group(1)] if wd else ""
    r = re.sub(r"^(?:0 )?" + DIAS + r"[\.,]?\s*", "", rest).strip()
    r = re.sub(r"^(Hasta la Hora Nona.*?:|Misa a medianoche:?)\s*", "", r)
    partes = [r] if r else []
    for l in lines:
        if not l.strip():
            if partes:
                break
            continue
        if not l.startswith(" "):
            if partes:
                break
            if l.startswith("0 "):
                l = l[2:]
            else:
                continue
        s = l.strip()
        if SALTA.match(s):
            continue
        s = re.sub(r"^(?:0 )?" + DIAS + r"[\.,]?\s*", "", s)
        if s:
            partes.append(s)
    t = re.sub(r"\s+", " ", re.sub(r"-\s+(?=[a-záéíóúñ])", "", " ".join(partes))).strip()
    alts = [a.strip() for a in re.split(r"\s+o\s+(?=[A-ZÁÉÍÓÚ«])", t)]
    principal, rango = separa(alts[0])
    if re.match(r"^(DE LA|FERIA)", principal) and dia:
        principal = dia + " " + principal
    if re.match(r"^[IVX]+ DOMINGO|^DOMINGO|^SEGUNDO", principal) and not principal.startswith(
        "DOMINGO"
    ):
        pass
    if principal.startswith("SEGUNDO DESPUÉS"):
        principal = "DOMINGO " + principal
    otras = []
    for a in alts[1:]:
        n, rg = separa(a)
        otras.append({"t": caso(n), "r": rg})
    return caso(principal), rango, otras


def citas(texto):
    m0 = re.search(r"LECC\.?:", texto)
    i = m0.start() if m0 else -1
    if i < 0:
        return []
    out = []
    for l in texto[i:].split("\n")[1:]:
        st = l.strip()
        if not st:
            if out:
                break
            continue
        if re.match(r"^(Lecturas alternativas|Liturgia|MISAL|Martirologio)", st):
            break
        if st.startswith("o bien"):
            continue
        if not st.startswith("- "):
            continue
        st = st[2:].replace("Salmo: ", "")
        if " R. " in st or st.endswith(" R."):
            out.append(st.split(". R.")[0].strip())
            continue
        c = re.match(
            r"((?:[1-3] )?[A-ZÁÉÍÓÚ][a-záéíóú]{0,5}\.? \d[\da-z\s,\.\-–—;:]*?)\.\s+[¡¿«\"“A-ZÁÉÍÓÚÑ]",
            st + " X",
        )
        if c:
            out.append(c.group(1).strip())
    return out


# Prefacios del Misal de la app a partir de la indicación «Pf.» del calendario
PF = [
    (r"II o IV", ["pf01/pf-adv2", "pf01/pf-adv4"]),
    (r"I o III", ["pf01/pf-adv1", "pf01/pf-adv3"]),
    (r"Nav", ["pf02/pf-nav1", "pf02/pf-nav2", "pf02/pf-nav3"]),
    (r"Epif", ["pf02/pf-epi"]),
    (r"Cuar", ["pf03/pf-cua1", "pf03/pf-cua2", "pf03/pf-cua3", "pf03/pf-cua4"]),
    (r"Pasión", ["pf04/pf-pas1", "pf04/pf-pas2"]),
    (
        r"[Pp]ascual|Pasc",
        ["pf05/pf-pas1p", "pf05/pf-pas2p", "pf05/pf-pas3p", "pf05/pf-pas4p", "pf05/pf-pas5p"],
    ),
    (r"Ascensi", ["pf06/pf-asc1", "pf06/pf-asc2"]),
    (r"dominical", ["pf07/pf-to%d" % i for i in range(1, 11)]),
    (r"[Aa]póstoles", ["pf15/pf-apo1", "pf15/pf-apo2"]),
    (r"mártires", ["pf15/pf-mar1", "pf15/pf-mar2"]),
    (r"pastores", ["pf14/pf-past"]),
    (r"vírgenes", ["pf14/pf-virg"]),
    (r"BVM|Virgen", ["pf13/pf-bvm1", "pf13/pf-bvm2", "pf13/pf-bvm3"]),
    (r"ordenaciones", ["pf11/pf-ord1", "pf11/pf-ord2"]),
    (r"Eucarist", ["pf10/pf-euc1", "pf10/pf-euc2"]),
    (r"Espíritu", ["pf09/pf-es1"]),
    (r"difuntos", ["pf17/pf-dif1", "pf17/pf-dif2"]),
    (r"santos", ["pf14/pf-san1", "pf14/pf-san2"]),
    (r"común", ["pf16/pf-com%d" % i for i in range(1, 10)]),
]


def prefacios(t):
    hits = []
    for pat, h in PF:
        m = re.search(pat, t)
        if m:
            hits.append((m.start(), h))
    return min(hits)[1] if hits else []


def extraer(s, y):
    app = {}
    for f, bl in bloques(s, y).items():
        buenos = [
            b for b in bl if not re.search(r"Después de la Hora Nona|por la tarde", b[0])
        ] or bl
        rest, lines = buenos[0]
        t, rango, otras = titulo(rest, lines)
        texto = "\n".join(sum([b[1] for b in buenos], []))
        if f.endswith("-12-25"):
            t, rango = "Natividad del Señor", "solemnidad"
        # La misa del día de Navidad es la última; en el resto, la primera misa del día.
        if f.endswith("-12-25"):
            trozo = texto[texto.rfind("Misa del día") :]
        else:
            trozo = texto
        m = re.search(r"Misa[^\n(]*\(([a-z ]+)\)", trozo)
        color = m.group(1) if m else ""
        pf = re.search(r"Pf\.\s*([^\n]*(?:\n\s{3,}[^\n]*)?)", trozo)
        pft = re.sub(r"\s+", " ", re.sub(r"-\s*\n\s*", "", pf.group(1))).strip() if pf else ""
        pft = re.split(r"\.(?=\s|$)", pft)[0]
        cs = citas(trozo if f.endswith("-12-25") else texto)
        d = {"t": t, "c": color}
        if rango:
            d["r"] = rango
        if otras:
            d["o"] = otras
        if pft:
            d["pf"] = pft
        if cs:
            d["l"] = cs

        x = {"c": d["c"]}
        if d.get("r") in ("solemnidad", "fiesta", "memoria obligatoria"):
            x["t"] = d["t"]
            x["r"] = d["r"]
        if d.get("o"):
            x["o"] = d["o"]
        p = prefacios(d.get("pf", ""))
        if p:
            x["p"] = p
        if d.get("l") and len(d["l"]) <= 5:
            x["l"] = d["l"]
        app[f] = x
    return app
