/**
 * Admin > Rastreamento: configura pixels/tags e conversões pelo servidor, AGRUPADO
 * por plataforma (Google, Meta, TikTok). Cada bloco traz o pixel do navegador e,
 * logo abaixo, o token do servidor — tudo da mesma plataforma junto.
 *
 * IDs dos pixels: públicos, o site lê para carregar os scripts.
 * Tokens (segredos): só vão para o servidor; nunca voltam para a tela. O campo
 * mostra apenas "configurado" e, em branco ao salvar, mantém o token atual.
 */
import type { SectionProps } from "@/components/admin-hub/SalesSections";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { TRACKING_PATTERNS, type TrackingConfig, type TrackingSecrets } from "@shared/tracking";
import { Loader2, Lock } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type IdKey = keyof TrackingConfig;
type SecretKey = keyof TrackingSecrets;
type FieldKey = IdKey | SecretKey;

const SECRET_KEYS: SecretKey[] = ["metaAccessToken", "metaTestEventCode", "tiktokAccessToken", "ga4ApiSecret"];
const isSecret = (key: FieldKey): key is SecretKey => (SECRET_KEYS as string[]).includes(key);

type Field = { key: FieldKey; label: string; placeholder?: string; hint: string };

const GROUPS: { title: string; subtitle: string; fields: Field[] }[] = [
  {
    title: "Google",
    subtitle: "Tag Manager, Analytics (GA4) e Ads.",
    fields: [
      { key: "gtmId", label: "Tag Manager", placeholder: "GTM-XXXXXXX", hint: "Contêiner do site inteiro (pode conter outros pixels)." },
      { key: "ga4Id", label: "Analytics — ID (GA4)", placeholder: "G-XXXXXXXXXX", hint: "ID de métrica do GA4." },
      { key: "ga4ApiSecret", label: "Analytics — API secret 🔒 (servidor)", hint: "Admin > Fluxos de dados > Measurement Protocol." },
      { key: "googleAdsId", label: "Ads — ID de conversão", placeholder: "AW-123456789", hint: "ID de conversão do Google Ads." },
      { key: "googleAdsPurchaseLabel", label: "Ads — rótulo da compra", placeholder: "AbCdEfGhIj", hint: "Rótulo da conversão (vai junto com o AW-)." },
    ],
  },
  {
    title: "Meta — Facebook e Instagram",
    subtitle: "Pixel no navegador + Conversions API no servidor.",
    fields: [
      { key: "metaPixelId", label: "Pixel — ID", placeholder: "1234567890", hint: "Só números." },
      { key: "metaAccessToken", label: "Conversions API — token 🔒 (servidor)", hint: "Gerenciador de Eventos > Configurações > gerar token." },
      { key: "metaTestEventCode", label: "Código de teste 🔒 (opcional)", hint: "Ex.: TEST12345. Use só para testar; apague depois." },
    ],
  },
  {
    title: "TikTok",
    subtitle: "Pixel no navegador + Events API no servidor.",
    fields: [
      { key: "tiktokPixelId", label: "Pixel — ID", placeholder: "C4XXXXXXXXXXXXXXXXXX", hint: "ID do pixel do TikTok Ads." },
      { key: "tiktokAccessToken", label: "Events API — token 🔒 (servidor)", hint: "Events API > Gerar token de acesso." },
    ],
  },
];

const ALL_KEYS: FieldKey[] = GROUPS.flatMap(g => g.fields.map(f => f.key));
const EMPTY_FORM = Object.fromEntries(ALL_KEYS.map(k => [k, ""])) as Record<FieldKey, string>;

export function TrackingSection(_props: SectionProps) {
  const utils = trpc.useUtils();
  const settings = trpc.tracking.settings.useQuery(undefined, { retry: false });
  const status = trpc.tracking.secretStatus.useQuery(undefined, { retry: false });
  const [form, setForm] = useState<Record<FieldKey, string>>(EMPTY_FORM);

  useEffect(() => {
    if (!settings.data) return;
    // Só preenche os IDs públicos; os tokens ficam sempre vazios na tela.
    setForm(prev => ({
      ...prev,
      gtmId: settings.data.gtmId ?? "",
      ga4Id: settings.data.ga4Id ?? "",
      googleAdsId: settings.data.googleAdsId ?? "",
      googleAdsPurchaseLabel: settings.data.googleAdsPurchaseLabel ?? "",
      metaPixelId: settings.data.metaPixelId ?? "",
      tiktokPixelId: settings.data.tiktokPixelId ?? "",
    }));
  }, [settings.data]);

  const save = trpc.tracking.save.useMutation({
    onSuccess: saved => {
      setForm({
        ...EMPTY_FORM,
        gtmId: saved.config.gtmId ?? "",
        ga4Id: saved.config.ga4Id ?? "",
        googleAdsId: saved.config.googleAdsId ?? "",
        googleAdsPurchaseLabel: saved.config.googleAdsPurchaseLabel ?? "",
        metaPixelId: saved.config.metaPixelId ?? "",
        tiktokPixelId: saved.config.tiktokPixelId ?? "",
      });
      utils.tracking.settings.invalidate();
      utils.tracking.secretStatus.invalidate();
      toast.success("Rastreamento salvo. Pixels no site e conversões pelo servidor atualizados.");
    },
    onError: error => toast.error(error.message || "Não foi possível salvar."),
  });

  function update(key: FieldKey, value: string) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function invalidId(key: IdKey): boolean {
    const value = form[key].trim();
    if (!value) return false;
    const normalized = key === "googleAdsPurchaseLabel" ? value : value.toUpperCase();
    return !TRACKING_PATTERNS[key].test(normalized);
  }

  if (settings.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  const configured = status.data ?? { metaAccessToken: false, metaTestEventCode: false, tiktokAccessToken: false, ga4ApiSecret: false };
  const pixelsAtivos = [
    settings.data?.gtmId,
    settings.data?.ga4Id,
    settings.data?.googleAdsId,
    settings.data?.metaPixelId,
    settings.data?.tiktokPixelId,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Rastreamento e pixels</h2>
        <p className="text-sm text-muted-foreground">
          Um bloco por plataforma. Em cada um: o <strong>pixel</strong> (no navegador) e, abaixo, o{" "}
          <strong>token 🔒</strong> (conversão pelo servidor, recupera venda que o pixel perde). Deixe vazio o que não usar.
          O token fica no servidor, some da tela e, em branco ao salvar, mantém o atual.
        </p>
      </div>

      {GROUPS.map(group => (
        <Card key={group.title} className="space-y-4 p-5">
          <div>
            <h3 className="text-sm font-semibold">{group.title}</h3>
            <p className="text-xs text-muted-foreground">{group.subtitle}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {group.fields.map(field => {
              const secret = isSecret(field.key);
              const on = secret && configured[field.key as SecretKey];
              const bad = !secret && invalidId(field.key as IdKey);
              return (
                <div key={field.key} className="space-y-1">
                  <Label htmlFor={`trk-${field.key}`} className="flex items-center gap-1">
                    {secret ? <Lock className="h-3 w-3 text-accent" /> : null}
                    {field.label}
                  </Label>
                  <Input
                    id={`trk-${field.key}`}
                    type={secret ? "password" : "text"}
                    value={form[field.key]}
                    placeholder={secret ? (on ? "•••••••• configurado — digite para trocar" : "cole o token aqui") : field.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={event => update(field.key, event.target.value)}
                    className={bad ? "border-destructive focus-visible:ring-destructive" : ""}
                  />
                  <p className={`text-xs ${bad ? "text-destructive" : "text-muted-foreground"}`}>
                    {bad ? "Formato inválido — confira o ID." : `${on ? "✓ configurado. " : ""}${field.hint}`}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      ))}

      <div className="flex items-center gap-3">
        <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Salvar rastreamento
        </Button>
        <span className="text-xs text-muted-foreground">{pixelsAtivos} pixel(s) ativo(s)</span>
      </div>

      <p className="text-xs text-muted-foreground">
        As visitas de página são enviadas automaticamente. A conversão de compra dispara no navegador (pixel) e também no
        servidor (quando o pagamento é confirmado), com o mesmo id de evento para não duplicar.
      </p>
    </div>
  );
}
