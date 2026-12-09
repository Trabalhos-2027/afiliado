"""Cria os arquivos da "Supabase de mentira" (supabase-simulado.sql) numa pasta para servir por HTTP.
Uso: python3 arquivos-simulados.py PASTA   e depois   python3 -m http.server 8765 --directory PASTA
"""
import base64
import os
import sys

root = os.path.join(sys.argv[1], "storage", "v1", "object", "public")
png = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC"
)
files = {
    "avatars/profile-1.png": png,
    "community-posts/2/1700000000.jpg": png,
    "avatars/brands/logo-teste.png": png,
    "avatars/brands/product-teste.png": png,
    "avatars/materials/apresentação 1.pdf": b"%PDF-1.4 teste\n%%",
}
for name, data in files.items():
    path = os.path.join(root, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as handle:
        handle.write(data)
print(f"{len(files)} arquivos em {root}")
