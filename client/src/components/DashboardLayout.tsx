import { AppLogo } from "@/components/AppLogo";
import { NotificationBell } from "@/components/NotificationBell";
import { SidebarNav } from "@/components/SidebarNav";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { getLoginUrl } from "@/lib/supabase";
import { LogOut, Menu, PanelLeft, PanelLeftClose, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";

const SIDEBAR_KEY = "cc_sidebar_open";

function SidebarFooter({
  name,
  email,
  onLogout,
}: {
  name?: string | null;
  email?: string | null;
  onLogout: () => void;
}) {
  return (
    <div className="border-t border-border pt-4 px-2 shrink-0">
      <p className="text-sm font-medium truncate">{name || "Creator"}</p>
      <p className="text-xs text-muted-foreground truncate">{email}</p>
      <Button
        variant="ghost"
        size="sm"
        className="mt-2 w-full justify-start text-destructive"
        onClick={onLogout}
      >
        <LogOut className="h-4 w-4 mr-2" />
        Sair
      </Button>
    </div>
  );
}

function EntryConsent({ children }: { children: React.ReactNode }) {
  const utils = trpc.useUtils();
  const legal = trpc.auth.legal.useQuery();
  const accept = trpc.auth.acceptLegal.useMutation({
    onSuccess: () => utils.auth.legal.invalidate(),
  });
  const [terms, setTerms] = useState(false);
  const [affiliate, setAffiliate] = useState(false);
  const [lgpd, setLgpd] = useState(false);

  if (legal.isLoading || !legal.data?.needsAcceptance) return <>{children}</>;

  return (
    <div className="mx-auto max-w-lg space-y-4 py-8">
      <h1 className="text-2xl font-semibold">Aceite para entrar</h1>
      <p className="text-sm text-muted-foreground">
        Quem já tem conta também assina os termos de uso, o termo de afiliação e o termo de LGPD antes de usar a plataforma.
      </p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} className="mt-1" />
        <span>Li e aceito os <Link href="/termos" className="underline">termos de uso</Link>.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={affiliate} onChange={e => setAffiliate(e.target.checked)} className="mt-1" />
        <span>Li e aceito o <Link href="/afiliacao" className="underline">termo de afiliação</Link>.</span>
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={lgpd} onChange={e => setLgpd(e.target.checked)} className="mt-1" />
        <span>Li e aceito o <Link href="/lgpd" className="underline">termo de LGPD</Link>.</span>
      </label>
      <Button
        className="btn-primary"
        disabled={!terms || !affiliate || !lgpd || accept.isPending}
        onClick={() => accept.mutate({ acceptTerms: true, acceptAffiliate: true, acceptLgpd: true })}
      >
        Assinar e entrar
      </Button>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading, user, isAuthenticated, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Menu do computador recolhido/expandido, lembrado entre visitas.
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    if (saved !== null) setSidebarOpen(saved === "1");
  }, []);

  function toggleSidebar() {
    setSidebarOpen(prev => {
      localStorage.setItem(SIDEBAR_KEY, prev ? "0" : "1");
      return !prev;
    });
  }

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  async function handleLogout() {
    setMobileMenuOpen(false);
    setLocation("/");
    await logout();
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-2xl font-semibold">Entre para continuar</h1>
          <p className="text-muted-foreground text-sm">Acesso ao painel requer login.</p>
          <a href={getLoginUrl()}>
            <Button className="btn-primary w-full">Entrar</Button>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={`${sidebarOpen ? "md:flex" : "md:hidden"} hidden w-72 flex-col border-r border-border bg-card/50 shrink-0`}
      >
        <div className="px-4 py-5 shrink-0 flex items-center justify-between gap-2">
          <AppLogo background="light" height={54} />
          <Button variant="ghost" size="icon" aria-label="Recolher menu" onClick={toggleSidebar}>
            <PanelLeftClose className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <SidebarNav />
        </div>
        <div className="p-4">
          <SidebarFooter
            name={user.name}
            email={user.email}
            onLogout={() => void handleLogout()}
          />
        </div>
      </aside>

      {mobileMenuOpen && (
        <>
          <button
            type="button"
            aria-label="Fechar menu"
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[min(85vw,20rem)] flex-col border-r border-border bg-card shadow-xl md:hidden">
            <div className="flex items-center justify-between px-4 py-4 shrink-0 border-b border-border">
              <AppLogo background="light" href={null} height={48} />
              <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              <SidebarNav onNavigate={() => setMobileMenuOpen(false)} />
            </div>
            <div className="p-4 shrink-0">
              <SidebarFooter
                name={user.name}
                email={user.email}
                onLogout={() => void handleLogout()}
              />
            </div>
          </aside>
        </>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center gap-2 border-b h-14 px-4 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden shrink-0"
            aria-label="Abrir menu"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
          {!sidebarOpen && (
            <Button
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex shrink-0"
              aria-label="Abrir menu"
              onClick={toggleSidebar}
            >
              <PanelLeft className="h-5 w-5" />
            </Button>
          )}
          <div className="md:hidden min-w-0 flex-1">
            <AppLogo background="light" href={null} height={44} className="max-h-11 w-auto max-w-full" />
          </div>
          <div className="hidden md:block flex-1" />
          <NotificationBell />
          <Button variant="ghost" size="sm" className="md:hidden" onClick={() => void handleLogout()}>
            Sair
          </Button>
        </header>
        <main className="flex-1 p-4 md:p-6 overflow-x-hidden">
          <EntryConsent>{children}</EntryConsent>
        </main>
      </div>
    </div>
  );
}
