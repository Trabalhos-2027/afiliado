import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

type Referrer = { username: string | null; name: string | null; photoUrl: string | null };

interface ReferrerPickerProps {
  id?: string;
  /** usuário de quem indicou (é o que vai para o cadastro) */
  value: string;
  onChange: (username: string) => void;
  required?: boolean;
}

function Avatar({ person, size = 32 }: { person: Referrer; size?: number }) {
  const initial = (person.name || person.username || "?").trim().charAt(0).toUpperCase();
  return person.photoUrl ? (
    <img
      src={person.photoUrl}
      alt=""
      className="rounded-full object-cover shrink-0 bg-muted"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="rounded-full bg-muted text-muted-foreground flex items-center justify-center shrink-0 text-xs font-medium"
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  );
}

/**
 * Campo "quem te indicou" do cadastro: busca pelo nome ou pelo usuário e mostra uma lista
 * para escolher. Quem digitar o usuário exato e não escolher na lista continua funcionando.
 */
export function ReferrerPicker({ id, value, onChange, required }: ReferrerPickerProps) {
  const [text, setText] = useState(value);
  const [picked, setPicked] = useState<Referrer | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const searching = open && !picked && query.length >= 2;
  const { data: results = [], isFetching } = trpc.referrers.search.useQuery(
    { q: query },
    { enabled: searching, placeholderData: previous => previous, staleTime: 30_000 }
  );

  useEffect(() => setHighlight(0), [query, results.length]);

  function type(next: string) {
    setText(next);
    setPicked(null);
    setOpen(true);
    onChange(next.trim().replace(/^@/, "").toLowerCase());
  }

  function choose(person: Referrer) {
    if (!person.username) return;
    setPicked(person);
    setText(person.username);
    setOpen(false);
    onChange(person.username);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!searching || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight(h => (h + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight(h => (h - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const person = results[highlight];
      if (person) choose(person);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Input
        id={id}
        required={required}
        value={text}
        autoComplete="off"
        onChange={e => type(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        placeholder="Digite o nome ou o usuário"
      />
      {searching && (
        <ul className="absolute z-20 left-0 right-0 top-full mt-1 rounded-lg border border-border bg-card shadow-lg max-h-72 overflow-auto">
          {results.map((person, i) => (
            <li key={person.username ?? i}>
              <button
                type="button"
                className={`w-full text-left px-3 py-2 flex items-center gap-3 hover:bg-muted ${
                  i === highlight ? "bg-muted" : ""
                }`}
                onMouseDown={e => {
                  e.preventDefault();
                  choose(person);
                }}
              >
                <Avatar person={person} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium truncate">{person.name || person.username}</span>
                  <span className="block text-xs text-muted-foreground truncate">@{person.username}</span>
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-2 text-sm text-muted-foreground flex items-center gap-2">
              {isFetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Procurando...
                </>
              ) : (
                "Ninguém encontrado com esse nome ou usuário"
              )}
            </li>
          )}
        </ul>
      )}
      {picked && (
        <p className="mt-2 flex items-center gap-2 text-sm">
          <Avatar person={picked} size={24} />
          <span className="font-medium">{picked.name || picked.username}</span>
          <span className="text-muted-foreground">@{picked.username}</span>
          <Check className="h-4 w-4 text-green-600" />
        </p>
      )}
    </div>
  );
}
