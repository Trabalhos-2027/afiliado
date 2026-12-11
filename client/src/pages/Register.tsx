import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCep } from "@/hooks/useCep";
import { applyAuthSession } from "@/lib/authSession";
import { formatTrpcErrorMessage } from "@/lib/formatTrpcError";
import { getSupabaseConfigError, supabase } from "@/lib/supabase";
import { IMAGE_SIZE_HINTS } from "@/lib/prepareImage";
import { USERNAME_HINT } from "@shared/username";
import { trpc } from "@/lib/trpc";
import { Link, useLocation } from "wouter";
import { AppLogo } from "@/components/AppLogo";
import { Loader2, User } from "lucide-react";
import { BackButton } from "@/components/BackButton";
import { TRPCClientError } from "@trpc/client";
import { toast } from "sonner";
import { PreferencesFields } from "@/components/PreferencesFields";
import { ReferrerPicker } from "@/components/ReferrerPicker";
import { PasswordInput } from "@/components/PasswordInput";
import type { InterestKey } from "@shared/brands";

export default function Register() {
  const [, setLocation] = useLocation();
  const { fetchCep, loading: cepLoading, error: cepError } = useCep();
  const register = trpc.auth.register.useMutation();
  const { data: publishedBrands = [] } = trpc.brands.listPublished.useQuery();
  const [interests, setInterests] = useState<InterestKey[]>([]);
  const [brandIds, setBrandIds] = useState<number[]>([]);

  const [form, setForm] = useState({
    username: "",
    password: "",
    confirmPassword: "",
    name: "",
    cep: "",
    street: "",
    number: "",
    neighborhood: "",
    city: "",
    state: "",
    age: "",
    tiktokHandle: "",
    instagramHandle: "",
    currentFollowers: "",
    platformObjective: "",
    phone: "",
    cpf: "",
    pixKey: "",
    contactEmail: "",
    referredByUsername: "",
    state: "",
  });
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptAffiliate, setAcceptAffiliate] = useState(false);
  const [acceptLgpd, setAcceptLgpd] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | undefined>();
  const [error, setError] = useState("");

  const configError = getSupabaseConfigError();
  if (!supabase || configError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8">
        <p className="text-sm text-muted-foreground text-center max-w-md">{configError}</p>
      </div>
    );
  }

  function update(field: keyof typeof form, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  async function onCepBlur() {
    const data = await fetchCep(form.cep);
    if (data) {
      setForm(prev => ({
        ...prev,
        street: data.street || prev.street,
        neighborhood: data.neighborhood || prev.neighborhood,
        city: data.city || prev.city,
        state: data.state || prev.state,
      }));
    }
  }

  function onPhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 800 * 1024) {
      toast.error("Foto deve ter no máximo 800KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setPhotoPreview(result);
      setPhotoBase64(result);
      setPhotoMime(file.type);
    };
    reader.readAsDataURL(file);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("As senhas não coincidem");
      return;
    }
    if (!acceptTerms || !acceptAffiliate || !acceptLgpd) {
      setError("Aceite os termos de uso, o termo de afiliação e o termo de LGPD");
      return;
    }
    try {
      const session = await register.mutateAsync({
        username: form.username.trim(),
        password: form.password,
        name: form.name,
        cep: form.cep,
        street: form.street,
        number: form.number || undefined,
        neighborhood: form.neighborhood,
        city: form.city,
        state: form.state || undefined,
        age: parseInt(form.age, 10),
        tiktokHandle: form.tiktokHandle,
        instagramHandle: form.instagramHandle,
        currentFollowers: parseInt(form.currentFollowers || "0", 10),
        platformObjective: form.platformObjective,
        phone: form.phone.replace(/\D/g, ""),
        cpf: form.cpf.replace(/\D/g, ""),
        pixKey: form.pixKey.trim(),
        contactEmail: form.contactEmail.trim(),
        referredByUsername: form.referredByUsername.trim(),
        acceptTerms: true,
        acceptAffiliate: true,
        acceptLgpd: true,
        profileImageBase64: photoBase64 ?? undefined,
        profileImageMime: photoMime,
        interests,
        brandIds,
      });
      await applyAuthSession(session.accessToken, session.refreshToken);
      toast.success("Conta criada com sucesso!");
      setLocation("/dashboard");
    } catch (err: unknown) {
      if (err instanceof TRPCClientError) {
        setError(formatTrpcErrorMessage(err));
      } else if (err instanceof Error && err.message.includes("JSON")) {
        setError("Erro no servidor. Confira SUPABASE_SERVICE_ROLE_KEY e DATABASE_URL na Vercel e faça Redeploy.");
      } else {
        setError(err instanceof Error ? err.message : "Erro ao cadastrar");
      }
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <BackButton fallback="/" className="mb-4" />
      <div className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-lg space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <AppLogo background="light" height={78} href={null} />
          </div>
          <h1 className="text-xl font-semibold">Criar conta</h1>
          <p className="text-sm text-muted-foreground">
            A conta de creator abre com o usuário de quem te indicou.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-6">
          {/* Foto */}
          <div className="flex flex-col items-center gap-3">
            <div className="h-24 w-24 rounded-full border-2 border-dashed border-accent/40 flex items-center justify-center overflow-hidden bg-muted">
              {photoPreview ? (
                <img src={photoPreview} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <User className="h-10 w-10 text-muted-foreground" />
              )}
            </div>
            <Label htmlFor="photo" className="cursor-pointer text-sm text-accent hover:underline">
              Escolher foto de perfil
            </Label>
            <Input id="photo" type="file" accept="image/*" className="hidden" onChange={onPhotoChange} />
            <p className="text-xs text-muted-foreground text-center">{IMAGE_SIZE_HINTS.avatar}</p>
          </div>

          {/* Acesso */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="referrer">Quem te indicou *</Label>
              <ReferrerPicker
                id="referrer"
                required
                value={form.referredByUsername}
                onChange={v => update("referredByUsername", v)}
              />
              <p className="text-xs text-muted-foreground">Digite o nome ou o usuário e escolha na lista.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">E-mail *</Label>
              <Input id="email" type="email" required value={form.contactEmail} onChange={e => update("contactEmail", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Telefone com DDD *</Label>
              <Input id="phone" required inputMode="tel" value={form.phone} onChange={e => update("phone", e.target.value)} placeholder="11999999999" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cpf">CPF *</Label>
              <Input id="cpf" required inputMode="numeric" value={form.cpf} onChange={e => update("cpf", e.target.value)} placeholder="000.000.000-00" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pix">Chave Pix *</Label>
              <Input id="pix" required value={form.pixKey} onChange={e => update("pixKey", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Seu usuário *</Label>
              <Input
                id="username"
                required
                value={form.username}
                onChange={e => update("username", e.target.value)}
                placeholder="karen.scarpelli"
                autoComplete="username"
              />
              <p className="text-xs text-muted-foreground">{USERNAME_HINT}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo *</Label>
              <Input id="name" required value={form.name} onChange={e => update("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha *</Label>
              <PasswordInput id="password" required minLength={6} value={form.password} onChange={e => update("password", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirmar senha *</Label>
              <PasswordInput id="confirm" required value={form.confirmPassword} onChange={e => update("confirmPassword", e.target.value)} />
            </div>
          </div>

          {/* Endereço */}
          <div className="space-y-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Endereço</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="cep">CEP *</Label>
                <Input id="cep" required value={form.cep} onChange={e => update("cep", e.target.value)} onBlur={onCepBlur} placeholder="00000-000" />
                {cepLoading && <p className="text-xs text-muted-foreground">Buscando CEP…</p>}
                {cepError && <p className="text-xs text-destructive">{cepError}</p>}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="street">Endereço *</Label>
                <Input id="street" required value={form.street} onChange={e => update("street", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="number">Número</Label>
                <Input id="number" value={form.number} onChange={e => update("number", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="neighborhood">Bairro *</Label>
                <Input id="neighborhood" required value={form.neighborhood} onChange={e => update("neighborhood", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">Cidade *</Label>
                <Input id="city" required value={form.city} onChange={e => update("city", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">UF *</Label>
                <Input id="state" required maxLength={2} value={form.state} onChange={e => update("state", e.target.value.toUpperCase())} placeholder="SP" />
              </div>
            </div>
          </div>

          {/* Creator */}
          <div className="space-y-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Seu perfil creator</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="age">Idade *</Label>
                <Input id="age" type="number" required min={18} max={120} value={form.age} onChange={e => update("age", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="followers">Seguidores atuais *</Label>
                <Input id="followers" type="number" required min={0} value={form.currentFollowers} onChange={e => update("currentFollowers", e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="tiktok">@ TikTok *</Label>
                <Input id="tiktok" required value={form.tiktokHandle} onChange={e => update("tiktokHandle", e.target.value)} placeholder="@seuuser" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="instagram">@ Instagram *</Label>
                <Input id="instagram" required value={form.instagramHandle} onChange={e => update("instagramHandle", e.target.value)} placeholder="@seuuser" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="objective">Objetivo ao entrar na plataforma *</Label>
              <Textarea
                id="objective"
                required
                minLength={10}
                placeholder="Ex: Quero crescer no TikTok, aprender a criar conteúdo e monetizar meu perfil…"
                value={form.platformObjective}
                onChange={e => update("platformObjective", e.target.value)}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">Ex.: aprender, criar conteúdo, conhecer marcas, indicar ou vender produtos.</p>
            </div>
          </div>

          {/* Interesses (opcionais) */}
          <div className="space-y-3">
            <h2 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">Seus interesses (opcional)</h2>
            <PreferencesFields
              interests={interests}
              brandIds={brandIds}
              brands={publishedBrands}
              onInterestsChange={setInterests}
              onBrandIdsChange={setBrandIds}
              disabled={register.isPending}
            />
            <p className="text-xs text-muted-foreground">
              Escolher um interesse não libera acessos especiais nem aprova você como afiliada ou embaixadora. Você pode
              mudar tudo depois no seu perfil.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={acceptTerms} onChange={e => setAcceptTerms(e.target.checked)} className="mt-1" />
              <span>
                Li e aceito os <Link href="/termos" className="text-accent hover:underline">termos de uso</Link>.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={acceptAffiliate} onChange={e => setAcceptAffiliate(e.target.checked)} className="mt-1" />
              <span>
                Li e aceito o <Link href="/afiliacao" className="text-accent hover:underline">termo de afiliação</Link>.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={acceptLgpd} onChange={e => setAcceptLgpd(e.target.checked)} className="mt-1" />
              <span>
                Li e aceito o <Link href="/lgpd" className="text-accent hover:underline">termo de LGPD</Link>.
              </span>
            </label>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button type="submit" className="w-full btn-primary" disabled={register.isPending}>
            {register.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Criando conta…</> : "Criar conta"}
          </Button>
        </form>

        <p className="text-center text-sm">
          Já tem conta?{" "}
          <Link href="/login" className="text-accent hover:underline">Entrar</Link>
        </p>
      </div>
      </div>
    </div>
  );
}
