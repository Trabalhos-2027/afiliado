from pathlib import Path

text = Path("tmp-sql-prev.sql").read_text(encoding="utf-16")
old = (
    "  description = 'Marca Be Unik. No catálogo: perfume Angely, perfume Solares, "
    "Doutorzinho Lyora Active e máscara Banho de Verniz.',\n"
    '  "updatedAt" = NOW()'
)
new = (
    "  description = 'Marca Be Unik. No catálogo: perfume Angely, perfume Solares, "
    "Doutorzinho Lyora Active e máscara Banho de Verniz.',\n"
    '  "logoUrl" = \'/brands/beunik-logo.png\',\n'
    '  "accentColor" = \'#2c1810\',\n'
    '  "updatedAt" = NOW()'
)
if old not in text:
    idx = text.find("Marca Be Unik")
    print("context missing, nearby:")
    print(repr(text[idx:idx + 400]) if idx >= 0 else "no Marca Be Unik")
else:
    text = text.replace(old, new, 1)
    print("logo line added")
Path("supabase/migration_affiliate_program.sql").write_text(text, encoding="utf-8", newline="\n")
print("lines", text.count("\n"), "logo", "beunik-logo" in text)
