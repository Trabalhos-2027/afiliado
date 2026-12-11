/**
 * Cálculo de frete por CEP na página de compra.
 * O valor do frete é o que está cadastrado na oferta (já entra no total do checkout).
 * O CEP serve para confirmar a cidade de entrega (consulta no ViaCEP, grátis e público).
 */
import { Loader2, MapPin } from "lucide-react";
import { useState } from "react";

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function maskCep(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function FreightCalculator({ shippingCents }: { shippingCents: number | null }) {
  const [cep, setCep] = useState("");
  const [loading, setLoading] = useState(false);
  const [place, setPlace] = useState<{ city: string; uf: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function calcular() {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) {
      setError("Digite um CEP com 8 números.");
      setPlace(null);
      return;
    }
    setLoading(true);
    setError(null);
    setPlace(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = await res.json();
      if (data?.erro) {
        setError("CEP não encontrado.");
      } else {
        setPlace({ city: data.localidade, uf: data.uf });
      }
    } catch {
      setError("Não deu para consultar o CEP agora. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const freightLabel = shippingCents && shippingCents > 0 ? formatBrl(shippingCents) : "Grátis";

  return (
    <div className="mt-5 rounded-2xl border border-neutral-200 p-4">
      <p className="flex items-center gap-2 text-sm font-medium text-neutral-800">
        <MapPin className="h-4 w-4 text-neutral-500" aria-hidden /> Calcular frete e prazo
      </p>
      <div className="mt-2 flex gap-2">
        <input
          value={cep}
          inputMode="numeric"
          placeholder="Seu CEP"
          aria-label="CEP"
          className="h-11 w-36 rounded-full border border-neutral-200 px-4 text-sm outline-none focus:border-neutral-900"
          onChange={event => setCep(maskCep(event.target.value))}
          onKeyDown={event => {
            if (event.key === "Enter") calcular();
          }}
        />
        <button
          type="button"
          onClick={calcular}
          disabled={loading}
          className="flex h-11 items-center justify-center rounded-full border border-neutral-900 px-5 text-sm font-medium disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calcular"}
        </button>
      </div>
      <a
        href="https://buscacepinter.correios.com.br/app/endereco/index.php"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-block text-xs text-neutral-500 underline"
      >
        Não sei meu CEP
      </a>

      {error ? <p className="mt-2 text-sm text-red-600">{error}</p> : null}

      {place ? (
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 text-sm">
            <span className="text-neutral-700">
              {place.city} - {place.uf}
            </span>
            <span className="font-semibold text-emerald-600">{freightLabel}</span>
          </div>
          <p className="text-xs text-neutral-500">O prazo de entrega é combinado após a confirmação do pagamento.</p>
        </div>
      ) : null}
    </div>
  );
}
