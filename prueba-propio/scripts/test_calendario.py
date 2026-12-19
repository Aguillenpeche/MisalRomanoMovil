import json
from datetime import date
import unittest
from unittest.mock import patch
import tempfile
from pathlib import Path
from shutil import copytree

import actualizar as a


class Calendario(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.ruta = Path(self.temp.name) / "cee"
        copytree(a.RUTA, self.ruta)
        self.indice = self.ruta / "indice.json"
        self.original = self.indice.read_bytes()
        self.base = json.loads((self.ruta / "2026.json").read_bytes())

    def test_fuentes(self):
        for nombre in ["CLP-2026-27.pdf", "archivo.pdf"]:
            url = a.WEB + "wp-content/uploads/2026/11/" + nombre
            self.assertEqual(
                a.encontrar(f'<a href="{url}">Calendario Litúrgico-Pastoral 2026–2027</a>', 2026),
                url,
            )
        self.assertIsNone(
            a.encontrar(
                '<a href="https://otro.example/calendario-2026-2027.pdf">Calendario Litúrgico 2026-2027</a>',
                2026,
            )
        )
        self.assertFalse(a.oficial("https://www.conferenciaepiscopal.es.otro.example/"))

    def test_fuente_alternativa(self):
        pdf = a.WEB + "wp-content/uploads/2026/11/Calendario%20Liturgico%202026-2027.pdf"
        boletin = f'<a href="{pdf}">Descargar</a>'
        with patch.object(a, "descargar", side_effect=["<p>Sin enlaces</p>", boletin]):
            self.assertEqual(a.encontrar(a.publicaciones(date(2026, 12, 19)), 2026), pdf)
            self.assertIsNone(a.encontrar(boletin, 2027))

    def test_fecha_y_datos(self):
        self.assertEqual(a.adviento(2024), date(2024, 12, 1))
        self.assertEqual(a.adviento(2026), date(2026, 11, 29))
        self.assertEqual(a.adviento(2027), date(2027, 11, 28))
        a.validar(self.base, 2026)
        self.assertEqual(len(self.base), 398)
        self.assertEqual(self.base["2027-01-11"]["l"], ["Heb 1, 1-6", "Sal 96", "Mc 1, 14-20"])
        with self.assertRaises(ValueError):
            a.validar(self.base, 2027)
        with self.assertRaises(ValueError):
            a.validar({k: {"c": v["c"]} for k, v in self.base.items()}, 2026)
        del self.base["2027-06-01"]
        with self.assertRaises(ValueError):
            a.validar(self.base, 2026)

    def test_no_sobrescribir(self):
        with patch.object(a, "descargar", side_effect=TimeoutError):
            with self.assertRaises(ValueError):
                a.actualizar(self.ruta, date(2027, 11, 30))
        with patch.object(a, "descargar", return_value="<p>Formato nuevo</p>"):
            with self.assertRaises(ValueError):
                a.actualizar(self.ruta, date(2027, 11, 30))
        self.assertEqual(self.indice.read_bytes(), self.original)

    def test_pdf_invalido(self):
        fin = json.loads(self.original)["ediciones"][-1]["inicio"]
        ejemplo = (
            f'<a href="/calendario-{fin+1}-{fin+2}.pdf">Calendario Litúrgico {fin+1}-{fin+2}</a>'
        )
        with patch.object(a, "descargar", side_effect=[ejemplo, b"No es PDF"]):
            with self.assertRaisesRegex(ValueError, "PDF"):
                a.actualizar(self.ruta, date(fin + 1, 11, 30))
        self.assertEqual(self.indice.read_bytes(), self.original)
        self.assertFalse((self.ruta / f"{fin+1}.json").exists())

    def test_no_publicado(self):
        fin = json.loads(self.original)["ediciones"][-1]["inicio"]
        ejemplo = f'<a href="/calendario-{fin}-{fin+1}.pdf">Calendario Litúrgico {fin}-{fin+1}</a>'
        with patch.object(a, "descargar", return_value=ejemplo):
            a.actualizar(self.ruta, date(fin + 1, 8, 1))
            self.assertEqual(
                json.loads(self.indice.read_bytes())["ediciones"],
                json.loads(self.original)["ediciones"],
            )
            with self.assertRaisesRegex(ValueError, "Falta la edición"):
                a.actualizar(self.ruta, date(fin + 1, 12, 10))


if __name__ == "__main__":
    unittest.main()
