"""Testes de ponta a ponta do sistema na VPS (usados no GitHub Actions e no ensaio local).
  python3 testar-api.py instalacao http://localhost:3000   cadastro, login, sessão, saída, foto
  python3 testar-api.py migracao   http://localhost:3000   contas e imagens vindas da "Supabase de mentira"
Só usa dados de teste.
"""
import base64
import json
import secrets
import sys
import urllib.error
import urllib.request

MODE, BASE = sys.argv[1], sys.argv[2].rstrip("/")
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC")
falhas = []


def call(method, path, body=None, token=None):
    headers = {"content-type": "application/json"}
    if token:
        headers["authorization"] = "Bearer " + token
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request) as response:
            raw = response.read()
            return response.status, json.loads(raw) if raw else None, response.headers
    except urllib.error.HTTPError as error:
        raw = error.read()
        try:
            return error.code, json.loads(raw), error.headers
        except ValueError:
            return error.code, raw[:200], error.headers


def check(nome, ok, detalhe=""):
    print(("ok    " if ok else "FALHA ") + nome + (f" ({detalhe})" if detalhe else ""))
    if not ok:
        falhas.append(nome)


def trpc(path, body):
    return call("POST", "/api/trpc/" + path, {"json": body})


def me(token):
    status, body, _ = call("GET", "/api/trpc/auth.me", token=token)
    data = (body or {}).get("result", {}).get("data", {}).get("json") if status == 200 else None
    return data or {}


def photo_of(token):
    status, body, _ = call("GET", "/api/trpc/profile.get", token=token)
    data = (body or {}).get("result", {}).get("data", {}).get("json") if status == 200 else None
    return (data or {}).get("profileImageUrl") or ""


def login(username, password):
    status, body, _ = trpc("auth.login", {"username": username, "password": password})
    return body["result"]["data"]["json"] if status == 200 else None


def get_url(url):
    try:
        with urllib.request.urlopen(url) as response:
            return response.status, response.headers.get("content-type", ""), response.read()
    except urllib.error.HTTPError as error:
        return error.code, "", b""


if MODE == "instalacao":
    password = secrets.token_hex(8)
    status, body, _ = call("POST", "/api/trpc/auth.register", {"json": {
        "username": "creator.ci", "password": password, "name": "Creator CI", "cep": "01001000",
        "street": "Praça da Sé", "number": "1", "neighborhood": "Sé", "city": "São Paulo", "state": "SP",
        "age": 25, "phone": "11999990000", "cpf": "52998224725", "pixKey": "chave-pix-teste",
        "contactEmail": "creator.ci@example.com", "referredByUsername": "indicador.ci",
        "acceptTerms": True, "acceptAffiliate": True, "acceptLgpd": True, "tiktokHandle": "@ci",
        "instagramHandle": "@ci", "currentFollowers": 10, "platformObjective": "Teste automático da VPS",
        "profileImageBase64": "data:image/png;base64," + base64.b64encode(PNG).decode(), "profileImageMime": "image/png",
    }})
    check("cadastro", status == 200, str(status) if status != 200 else "")
    session = login("creator.ci", password)
    check("login", bool(session))
    if session:
        profile = me(session["accessToken"])
        check("sessão (auth.me)", profile.get("username") == "creator.ci")
        status, user, _ = call("GET", "/auth/v1/user", token=session["accessToken"])
        check("/auth/v1/user", status == 200 and user["user_metadata"].get("username") == "creator.ci")
        status, renewed, _ = call("POST", "/auth/v1/token?grant_type=refresh_token", {"refresh_token": session["refreshToken"]})
        check("renovar sessão", status == 200 and me(renewed["access_token"]).get("username") == "creator.ci")
        status, _, _ = call("POST", "/auth/v1/logout?scope=global", {}, token=renewed["access_token"])
        check("sair", status == 204)
        status, _, _ = call("POST", "/auth/v1/token?grant_type=refresh_token", {"refresh_token": renewed["refresh_token"]})
        check("sessão encerrada não renova", status == 400)
    check("senha errada recusada", login("creator.ci", "senha-errada") is None)
    status, _, _ = call("POST", "/auth/v1/admin/users", {"email": "x@y.z", "password": "123456"})
    check("criar conta sem chave de serviço é recusado", status == 403)
    status, _, _ = call("POST", "/auth/v1/signup", {"email": "x@y.z", "password": "123456"})
    check("cadastro aberto não existe", status == 404)
    if session:
        photo = photo_of(login("creator.ci", password)["accessToken"])
        check("foto com endereço do próprio site", "/storage/v1/object/public/avatars/" in photo, photo)
        status, kind, data = get_url(photo) if photo else (0, "", b"")
        check("foto abre", status == 200 and kind.startswith("image/png") and data == PNG, f"{status} {kind}")

elif MODE == "migracao":
    for username in ("ana.teste", "bruno.teste"):
        session = login(username, "senha-teste-123")
        check(f"login migrado {username} (senha antiga)", bool(session))
        if session:
            check(f"sessão {username}", me(session["accessToken"]).get("username") == username)
    check("conta apagada na origem não veio", login("apagado", "x") is None)
    session = login("ana.teste", "senha-teste-123")
    if session:
        photo = photo_of(session["accessToken"])
        check("foto migrada aponta para o novo domínio", photo.startswith(BASE + "/storage/v1/object/public/avatars/"), photo)
        status, kind, data = get_url(photo) if photo else (0, "", b"")
        check("foto migrada abre", status == 200 and data == PNG, f"{status} {kind}")
    status, kind, data = get_url(BASE + "/storage/v1/object/public/avatars/materials/apresenta%C3%A7%C3%A3o%201.pdf")
    check("arquivo com acento e espaço", status == 200 and kind.startswith("application/pdf"), f"{status} {kind}")

else:
    sys.exit("modo inválido")

print(f"\n{'TUDO CERTO' if not falhas else str(len(falhas)) + ' FALHA(S)'}")
sys.exit(1 if falhas else 0)
