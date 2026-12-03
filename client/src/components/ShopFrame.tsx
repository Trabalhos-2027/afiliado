import { UserAvatar } from "@/components/UserAvatar";
import { AppLogo } from "@/components/AppLogo";
import type { ReactNode } from "react";

export type StoreHost = {
  name: string | null;
  username: string | null;
  profileImageUrl: string | null;
  bannerImageUrl: string | null;
};

export function storeTitle(host: StoreHost | null | undefined) {
  if (!host) return "Loja";
  const name = host.name?.trim() || (host.username ? `@${host.username}` : "");
  return name ? `Loja de ${name}` : "Loja";
}

export function ShopFrame({
  host,
  children,
}: {
  host?: StoreHost | null;
  children: ReactNode;
}) {
  const title = storeTitle(host);
  return (
    <div className="min-h-screen bg-[#f6f6f6] text-neutral-900">
      <div className="bg-neutral-950 text-center text-[11px] tracking-wide text-white">
        <p className="mx-auto max-w-6xl px-4 py-2">Compra pelo site · pagamento na InfinitePay</p>
      </div>
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-3">
          <AppLogo background="light" height={36} href={null} />
        </div>
      </header>
      {host ? <StoreBanner host={host} title={title} /> : null}
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Conexões Consultoria e Treinamentos Ltda</p>
          <p>CNPJ 45.659.882/0001-50</p>
        </div>
      </footer>
    </div>
  );
}

function StoreBanner({ host, title }: { host: StoreHost; title: string }) {
  return (
    <section className="bg-neutral-900">
      <div className="relative h-52 sm:h-72">
        {host.bannerImageUrl ? (
          <img src={host.bannerImageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full bg-gradient-to-r from-neutral-900 via-neutral-800 to-neutral-700" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
        <div className="absolute inset-x-0 bottom-0">
          <div className="mx-auto flex max-w-6xl items-end gap-4 px-4 pb-5">
            <UserAvatar
              src={host.profileImageUrl}
              name={host.name || host.username || "Loja"}
              size={88}
              className="ring-4 ring-white"
            />
            <div className="min-w-0 pb-2 text-white">
              <h1 className="truncate text-2xl font-semibold sm:text-3xl">{title}</h1>
              {host.username ? <p className="text-sm text-white/80">@{host.username}</p> : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
