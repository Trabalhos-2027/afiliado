/**
 * Admin > Rastreamento: configura os pixels/tags do site inteiro
 * (GTM, Google Analytics, Google Ads, Meta Pixel, TikTok Pixel).
 * Os valores são lidos pelo site para carregar os scripts automaticamente.
 */
import type { SectionProps } from "@/components/admin-hub/SalesSections";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { TRACKING_PATTERNS, type TrackingConfig } from "@shared/tracking";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

type FieldKey = keyof TrackingConfig;

const FIELDS: { key: FieldKey; label: string; placeholder: string; hint: string }[] = [
  { key: "gtmId", label: "Google Tag Manager", placeholder: "GTM-XXXXXXX", hint: "Contêiner do site inteiro (dentro dele você pode pôr outros pixels)." },
  { key: "ga4Id", label: "Google Analytics (GA4)", placeholder: "G-XXXXXXXXXX", hint: "ID de métrica do GA4." },
  { key: "googleAdsId", label: "Google Ads", placeholder: "AW-123456789", hint: "ID de conversão do Google Ads." },
  { key: "googleAdsPurchaseLabel", label: "Google Ads · rótulo da compra", placeholder: "AbCdEfGhIj", hint: "Rótulo da conversão de compra (vai junto com o AW-)." },
  { key: "metaPixelId", label: "Meta Pixel (Facebook/Instagram)", placeholder: "1234567890", hint: "Só números." },
  { key: "tiktokPixelId", label: "TikTok Pixel", placeholder: "C4XXXXXXXXXXXXXXXXXX", hint: "ID do pixel do TikTok Ads." },
];

const EMPTY_FORM: Record<FieldKey, string> = {
  gtmId: "",
  ga4Id: "",
  googleAdsId: "",
  googleAdsPurchaseLabel: "",
  metaPixelId: "",
  tiktokPixelId: "",
};

export function TrackingSection(_props: SectionProps) {
  const utils = trpc.useUtils();
  const settings = trpc.tracking.settings.useQuery(undefined, { retry: false });
  const [form, setForm] = useState<Record<FieldKey, string>>(EMPTY_FORM);

  useEffect(() => {
    if (!settings.data) return;
    setForm({
      gtmId: settings.data.gtmId ?? "",
      ga4Id: settings.data.ga4Id ?? "",
      googleAdsId: settings.data.googleAdsId ?? "",
      googleAdsPurchaseLabel: settings.data.googleAdsPurchaseLabel ?? "",
      metaPixelId: settings.data.metaPixelId ?? "",
      tiktokPixelId: settings.data.tiktokPixelId ?? "",
    });
  }, [settings.data]);

  const save = trpc.tracking.save.useMutation({
    onSuccess: saved => {
      setForm({
        gtmId: saved.gtmId ?? "",
        ga4Id: saved.ga4Id ?? "",
        googleAdsId: saved.googleAdsId ?? "",
        googleAdsPurchaseLabel: saved.googleAdsPurchaseLabel ?? "",
        metaPixelId: saved.metaPixelId ?? "",
        tiktokPixelId: saved.tiktokPixelId ?? "",
      });
      utils.tracking.settings.invalidate();
      toast.success("Rastreamento salvo. O site passa a carregar os pixels configurados.");
    },
    onError: error => toast.error(error.message || "Não foi possível salvar."),
  });

  function update(key: FieldKey, value: string) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  function invalid(key: FieldKey): boolean {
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

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Rastreamento e pixels</h2>
        <p className="text-sm text-muted-foreground">
          Configure as tags do site inteiro. Deixe vazio o que não usar. Campos fora do formato não são salvos.
        </p>
      </div>

      <Card className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(field => (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={`trk-${field.key}`}>{field.label}</Label>
              <Input
                id={`trk-${field.key}`}
                value={form[field.key]}
                placeholder={field.placeholder}
                autoComplete="off"
                spellCheck={false}
                onChange={event => update(field.key, event.target.value)}
                className={invalid(field.key) ? "border-destructive focus-visible:ring-destructive" : ""}
              />
              <p className={`text-xs ${invalid(field.key) ? "text-destructive" : "text-muted-foreground"}`}>
                {invalid(field.key) ? "Formato inválido — confira o ID." : field.hint}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Button onClick={() => save.mutate(form)} disabled={save.isPending}>
            {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Salvar rastreamento
          </Button>
          {settings.data && (
            <span className="text-xs text-muted-foreground">
              {[settings.data.gtmId, settings.data.ga4Id, settings.data.googleAdsId, settings.data.metaPixelId, settings.data.tiktokPixelId].filter(Boolean).length}{" "}
              ativo(s)
            </span>
          )}
        </div>
      </Card>

      <p className="text-xs text-muted-foreground">
        Dica: as visitas de página são enviadas automaticamente. A conversão de compra é disparada na página de retorno do
        pagamento. O GTM por produto (na tela de Produtos) continua funcionando em paralelo.
      </p>
    </div>
  );
}
