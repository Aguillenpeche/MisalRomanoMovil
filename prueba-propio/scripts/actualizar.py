"""Publica metadatos litúrgicos de la CEE para la prueba. No descarga textos de misa."""

from datetime import date, timedelta
from hashlib import sha256
from html import unescape
import json
from pathlib import Path
import re
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request

from extraer import adviento, extraer, leer_pdf

RUTA = Path(__file__).resolve().parents[1] / "cee"
WEB = "https://www.conferenciaepiscopal.es/"
LITURGIA = WEB + "comisiones/liturgia/"
BUSCAR = WEB + "?s=calendario+lit%C3%BArgico+pastoral"
DIA = timedelta(days=1)
COLORES = {
    "verde",
    "morado",
    "blanco",
    "rojo",
    "morado o rosa",
    "blanco o azul",
    "morado o negro",
    "",
}
PRIMERO = 2026


def exigir(condicion, mensaje):
    if not condicion:
        raise ValueError(mensaje)


def oficial(url):
    u = urlsplit(url)
    return u.scheme == "https" and u.netloc in {
        "www.conferenciaepiscopal.es",
        "conferenciaepiscopal.es",
    }


class SoloCEE(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        exigir(oficial(newurl), "Redirección fuera de la CEE")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def descargar(url, pdf=False):
    exigir(oficial(url), "Origen no permitido")
    limite = (42 if pdf else 3) * 1024**2
    req = Request(url, headers={"User-Agent": "MisalRomano-Prueba/1.0"})
    with build_opener(SoloCEE).open(req, timeout=40) as r:
        exigir(r.status == 200 and oficial(r.geturl()), "Respuesta inesperada")
        b = r.read(limite + 1)
    exigir(0 < len(b) <= limite, "Tamaño de descarga inesperado")
    return b if pdf else b.decode("utf-8")


def enlaces(html):
    for ref, texto in re.findall(
        r"""<a\b[^>]*?\bhref=["']([^"']+)["'][^>]*>(.*?)</a>""", html, re.I | re.S
    ):
        url = urljoin(WEB, quote(unescape(ref).split("#")[0], safe=":/%?&=._-"))
        if oficial(url):
            yield url, " ".join(unescape(re.sub("<[^>]+>", " ", texto)).split())


def encontrar(html, y):
    periodo = rf"\b{y}\s*[-–—/]\s*(?:{y+1}|{str(y+1)[-2:]})\b"
    for url, titulo in enlaces(html):
        if not urlsplit(url).path.lower().endswith(".pdf"):
            continue
        if re.search(periodo, titulo) and re.search(r"calendario\s+lit.rgico", titulo, re.I):
            return url
        if re.search(periodo, unquote(url)) and re.search(r"calendario|/clp[-_]", url, re.I):
            return url


def publicaciones(hoy):
    # Tanto la Comisión de Liturgia como su boletín enlazan los PDF.
    for url in (
        LITURGIA,
        WEB + "tag/calendario-liturgico-2/feed/",
        WEB + "?s=calendario+lit%C3%BArgico+pastoral&feed=rss2",
    ):
        try:
            html = descargar(url)
        except (OSError, ValueError) as e:
            print("Consulta fallida", url, type(e).__name__)
            continue
        if any(encontrar(html, y) for y in range(PRIMERO, hoy.year + 1)):
            print("Publicaciones de la CEE comprobadas en", url)
            return html
        print(
            "Sin enlaces al calendario en",
            url,
            len(html),
            "caracteres,",
            len(list(enlaces(html))),
            "enlaces de la CEE",
        )
    raise ValueError("No se reconocen las publicaciones de la CEE")


def buscar(html, y):
    pdf = encontrar(html, y)
    if pdf:
        return pdf
    # El enlace del artículo o el nombre del archivo pueden variar cada año.
    articulos = dict.fromkeys(
        url
        for page in [html, descargar(BUSCAR)]
        for url, _ in enlaces(page)
        if re.fullmatch(rf"/[\w-]*calendario-liturgico[\w-]*{y}-{y+1}/?", urlsplit(url).path)
    )
    for url in list(articulos)[:3]:
        articulo = descargar(url)
        pdf = encontrar(articulo, y)
        if pdf:
            return pdf
        for href, _ in enlaces(articulo):
            if re.search(rf"/uploads/(?:{y}|{y+1})/\d+/(?:calendario|clp)[^/]*\.pdf$", href, re.I):
                return href
    if articulos:
        raise ValueError("Se encontró el anuncio, pero no un PDF identificable")
    return None


def validar(dias, y):
    primero, ultimo = adviento(y), date(y + 1, 12, 31)
    minimo = adviento(y + 1) - DIA
    exigir(
        dias and minimo.isoformat() <= max(dias) <= ultimo.isoformat(), "Final de edición no válido"
    )
    cantidad = (date.fromisoformat(max(dias)) - primero).days + 1
    exigir(
        sorted(dias) == [(primero + i * DIA).isoformat() for i in range(cantidad)],
        "Días ausentes o ajenos",
    )
    for k, v in dias.items():
        exigir(v["c"] in COLORES, f"Color desconocido en {k}")
        exigir(
            not v.get("p") or all(re.fullmatch(r"pf\d\d/pf-[a-z0-9-]+", p) for p in v["p"]),
            "Prefacio",
        )
        exigir(
            all(
                isinstance(t, str) and 0 < len(t) <= 220 and "<" not in t
                for t in [v.get("t", "-"), *v.get("l", []), *(o["t"] for o in v.get("o", []))]
            ),
            "Texto anómalo",
        )
    exigir(sum(bool(v["c"]) for v in dias.values()) >= cantidad - 6, "Colores insuficientes")
    exigir(sum("t" in v for v in dias.values()) >= 80, "Faltan celebraciones")
    exigir(sum("p" in v for v in dias.values()) >= 280, "Faltan prefacios")
    exigir(
        sum(any(re.match(r"^(Mt|Mc|Lc|Jn) ", c) for c in v.get("l", [])) for v in dias.values())
        >= cantidad - 14,
        "Faltan evangelios",
    )
    exigir(dias[primero.isoformat()]["c"].startswith("morado"), "Adviento")
    exigir(
        "Natividad" in dias[f"{y}-12-25"]["t"] and "Epifanía" in dias[f"{y+1}-01-06"]["t"],
        "Fiestas",
    )
    exigir(dias[f"{y+1}-06-29"]["c"] == "rojo", "Santos Pedro y Pablo")


def preparar(pdf, y):
    dias = extraer(leer_pdf(pdf), y)
    validar(dias, y)
    return dias


def comprobar(ruta, index):
    exigir(index["version"] == 1, "Versión del índice")
    for y, ed in enumerate(index["ediciones"], PRIMERO):
        exigir(ed["inicio"] == y and oficial(ed["fuente"]), "Edición no válida")
        contenido = (ruta / f"{y}.json").read_bytes()
        exigir(sha256(contenido).hexdigest() == ed["sha256"], f"Archivo alterado {y}")
        dias = json.loads(contenido)
        validar(dias, y)
        exigir(max(dias) == ed["hasta"], "Fin de calendario")


def actualizar(ruta=RUTA, hoy=None):
    hoy = hoy or date.today()
    nombre = ruta / "indice.json"
    indice = json.loads(nombre.read_bytes())
    comprobar(ruta, indice)
    exigir(indice["ediciones"], "Falta la edición de base")
    ediciones = indice["ediciones"]
    liturgia = publicaciones(hoy)
    nuevos = {}
    for y in range(PRIMERO + len(ediciones), hoy.year + 1):
        enlace = buscar(liturgia, y)
        if not enlace:
            exigir(
                y >= hoy.year and hoy < adviento(y),
                f"Falta la edición {y}-{y+1}. Se conserva el último calendario validado.",
            )
            print(f"La CEE aún no anuncia {y}-{y+1}")
            break
        dias = preparar(descargar(enlace, pdf=True), y)
        contenido = (json.dumps(dias, ensure_ascii=False, separators=(",", ":")) + "\n").encode()
        nuevos[ruta / f"{y}.json"] = contenido
        ediciones.append(
            dict(inicio=y, hasta=max(dias), fuente=enlace, sha256=sha256(contenido).hexdigest())
        )
        print(f"{y}-{y+1}: {len(dias)} días verificados hasta {max(dias)}.")
    # Un registro mensual de consultas correctas también documenta que el flujo sigue activo.
    indice["comprobado"] = hoy.strftime("%Y-%m")
    for destino, contenido in nuevos.items():
        destino.write_bytes(contenido)
    comprobar(ruta, indice)
    tmp = nombre.with_suffix(".tmp")
    tmp.write_text(json.dumps(indice, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(nombre)
    print(f"Calendario de pruebas hasta {ediciones[-1]['hasta']}.")


if __name__ == "__main__":
    actualizar()
