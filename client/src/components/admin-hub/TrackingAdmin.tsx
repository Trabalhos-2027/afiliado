/**
 * Admin > Rastreamento: configura os pixels/tags do site inteiro e, agora, o
 * rastreamento pelo servidor (Conversions API da Meta, Events API do TikTok e
 * Measurement Protocol do GA4).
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

const ID_FIELDS: { key: IdKey; label: string; placeholder: string; hint: string }[] = [
  { key: "gtmId", label: "Google Tag Manager", placeholder: "GTM-XXXXXXX", hint: "Contêiner do site inteiro (dentro dele você pode pôr outros pixels)." },
  { key: "ga4Id", label: "Google Analytics (GA4)", placeholder: "G-XXXXXXXXXX", hint: "ID de métrica do GA4." },
  { key: "googleAdsId", label: "Google Ads", placeholder: "AW-123456789", hint: "ID de conversão do Google Ads." },
  { key: "googleAdsPurchaseLabel", label: "Google Ads · rótulo da compra", placeholder: "AbCdEfGhIj", hint: "Rótulo da conversão de compra (vai junto com o AW-)." },
  { key: "metaPixelId", label: "Meta Pixel (Facebook/Instagram)", placeholder: "1234567890", hint: "Só números." },
  { key: "tiktokPixelId", label: "TikTok Pixel", placeholder: "C4XXXXXXXXXXXXXXXXXX", hint: "ID do pixel do TikTok Ads." },
];

const SECRET_FIELDS: { key: SecretKey; label: string; hint: string }[] = [
  { key: "metaAccessToken", label: "Meta · token da Conversions API", hint: "Token do usuário do sistema (Gerenciador de Eventos > Configurações)." },
  { key: "metaTestEventCode", label: "Meta · código de teste (opcional)", hint: "Ex.: TEST12345. Use só para testar; apague depois." },
  { key: "tiktokAccessToken", label: "TikTok · token da Events API", hint: "Events API > Gerar token de acesso." },
  { key: "ga4ApiSecret", label: "Google Analytics · API secret", hint: "Admin > Fluxos de dados > Measurement Protocol." },
];

const ALL_KEYS: FieldKey[] = [...ID_FIELDS.map(f => f.key), ...SECRET_FIELDS.map(f => f.key)];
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
      setForm(prev => ({
        ...EMPTY_FORM,
        gtmId: saved.config.gtmId ?? "",
        ga4Id: saved.config.ga4Id ?? "",
        googleAdsId: saved.config.googleAdsId ?? "",
        googleAdsPurchaseLabel: saved.config.googleAdsPurchaseLabel ?? "",
        metaPixelId: saved.config.metaPixelId ?? "",
        tiktokPixelId: saved.config.tiktokPixelId ?? "",
        // tokens voltam a vazio (write-only)
        metaAccessToken: "",
        metaTestEventCode: "",
        tiktokAccessToken: "",
        ga4ApiSecret: "",
      }));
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

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Rastreamento e pixels</h2>
        <p className="text-sm text-muted-foreground">
          Configure as tags do site inteiro. Deixe vazio o que não usar. Campos fora do formato não são salvos.
        </p>
      </div>

      <Card className="space-y-4 p-5">
        <h3 className="text-sm font-semibold">Pixels e tags (no navegador)</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {ID_FIELDS.map(field => (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={`trk-${field.key}`}>{field.label}</Label>
              <Input
                id={`trk-${field.key}`}
                value={form[field.key]}
                placeholder={field.placeholder}
                autoComplete="off"
                spellCheck={false}
                onChange={event => update(field.key, event.target.value)}
                className={invalidId(field.key) ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              <p className={`text-xs ${invalidId(field.key) ? "text-destructive" : "text-muted-foreground"}`}>
                {invalidId(field.key) ? "Formato inválido — confira o ID." : field.hint}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="space-y-4 p-5">
        <div className="flex items-start gap-2">
          <Lock className="mt-0.5 h-4 w-4 text-accent" />
          <div>
            <h3 className="text-sm font-semibold">Conversões pelo servidor (tokens)</h3>
            <p className="text-xs text-muted-foreground">
              Recuperam a venda que o pixel perde (bloqueador, iOS, cookie). O token é segredo: fica no servidor, some da
              tela e não conta a venda em dobro. Em branco ao salvar = mantém o token atual.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {SECRET_FIELDS.map(field => (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={`trk-${field.key}`}>{field.label}</Label>
              <Input
                id={`trk-${field.key}`}
                type="password"
                value={form[field.key]}
                placeholder={configured[field.key] ? "•••••••• configurado — digite para trocar" : "cole o token aqui"}
                autoComplete="off"
                spellCheck={false}
                onChange={event => update(field.key, event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {configured[field.key] ? "✓ configurado. " : ""}
                {field.hint}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Salvar rastreamento
        </Button>
        {settings.data && (
          <span className="text-xs text-muted-foreground">
            {[settings.data.gtmId, settings.data.ga4Id, settings.data.googleAdsId, settings.data.metaPixelId, settings.data.tiktokPixelId].filter(Boolean).length}{" "}
            pixel(s) ativo(s)
          </span>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        As visitas de página são enviadas automaticamente. A conversão de compra dispara no navegador (pixel) e também no
        servidor (quando o pagamento é confirmado), com o mesmo id de evento para não duplicar.
      </p>
    </div>
  );
}
