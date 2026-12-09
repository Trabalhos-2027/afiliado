import { CampaignsAdmin } from "@/components/admin/CampaignsAdmin";
import { ErrorState, Loading, SectionTitle, StatTile, formatNumber } from "@/components/sales-panel/ui";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { EngagementTab, LearningTab, ModerationTab, OnlyView, UsersTab } from "@/pages/Admin";
import { shortDay, topWithOthers } from "@shared/adminHub";
import { useState } from "react";
import { BarList, ChartCard, SubTabs, WeeklyColumns, paintOne } from "./charts";
import type { SectionProps } from "./SalesSections";

const count = (value: number) => formatNumber(value);

function useSubTab<T extends string>(tabs: { id: T; label: string }[]) {
  const [tab, setTab] = useState<T | undefined>(tabs[0]?.id);
  const active = tabs.some(item => item.id === tab) ? tab : tabs[0]?.id;
  return [active, setTab] as const;
}

function Weekly({ kind, title, unit }: { kind: "signups" | "missions"; title: string; unit: (value: number) => string }) {
  const weekly = trpc.adminHub.weekly.useQuery({ kind, weeks: 8 });
  return (
    <ChartCard title={title} subtitle="Últimas 8 semanas (segunda a domingo)">
      {weekly.isLoading ? (
        <Loading />
      ) : weekly.error ? (
        <ErrorState error={weekly.error} />
      ) : (
        <WeeklyColumns
          data={(weekly.data ?? []).map(row => ({ label: shortDay(row.week), value: row.total }))}
          unit={unit}
          ariaLabel={`${title}, últimas 8 semanas`}
        />
      )}
    </ChartCard>
  );
}

function lessonName(slug: string) {
  const text = slug.replace(/[-_]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* ------------------------------------------------------------------ Campanhas e aprendizado */

export function ContentSection({ parts, access }: SectionProps) {
  const tabs = [
    ...(parts.campaigns ? [{ id: "campanhas" as const, label: "Campanhas" }] : []),
    ...(parts.learning ? [{ id: "aprendizado" as const, label: "Missões e trilhas" }] : []),
  ];
  const [tab, setTab] = useSubTab(tabs);
  const learning = trpc.admin.learning.useQuery(undefined, { enabled: parts.learning });
  const lessons = topWithOthers(
    (learning.data?.topLessons ?? []).map(lesson => ({ key: lesson.lessonSlug, label: lessonName(lesson.lessonSlug), value: lesson.likes })),
    8,
    "Outras aulas"
  );

  return (
    <div className="space-y-6">
      {(parts.platform || parts.learning) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {parts.platform && (
            <Weekly kind="missions" title="Missões concluídas por semana" unit={value => `${count(value)} missões concluídas`} />
          )}
          {parts.learning && (
            <ChartCard title="Aulas mais curtidas" subtitle="Curtidas desde o início">
              {learning.isLoading ? (
                <Loading />
              ) : learning.error ? (
                <ErrorState error={learning.error} />
              ) : (
                <BarList
                  items={paintOne(lessons, value => `${count(value)} ♥`)}
                  ariaLabel="Aulas mais curtidas"
                  labelWidth="minmax(100px, 40%)"
                />
              )}
            </ChartCard>
          )}
        </div>
      )}
      <SubTabs tabs={tabs} value={tab ?? "campanhas"} onChange={setTab} />
      {tab === "campanhas" && (
        <OnlyView allow={access.canCampaigns}>
          <CampaignsAdmin />
        </OnlyView>
      )}
      {tab === "aprendizado" && <LearningTab />}
    </div>
  );
}

/* ------------------------------------------------------------------ Comunidade */

export function CommunitySection({ parts, access }: SectionProps) {
  const tabs = [
    ...(parts.platform ? [{ id: "engajamento" as const, label: "Engajamento" }] : []),
    ...(parts.moderation ? [{ id: "moderacao" as const, label: "Moderação" }] : []),
  ];
  const [tab, setTab] = useSubTab(tabs);

  return (
    <div className="space-y-6">
      {parts.platform && <CommunityNumbers />}
      <SubTabs tabs={tabs} value={tab ?? "engajamento"} onChange={setTab} />
      {tab === "engajamento" && <EngagementTab />}
      {tab === "moderacao" && <ModerationTab readOnly={!access.canModerate} />}
    </div>
  );
}

function CommunityNumbers() {
  const overview = trpc.adminHub.platform.useQuery();
  if (overview.isLoading) return <Loading />;
  if (overview.error) return <ErrorState error={overview.error} />;
  const p = overview.data?.platform;
  const s = overview.data?.sections;
  const activity = [
    { key: "likes", label: "Curtidas", value: p?.likes ?? 0 },
    { key: "comments", label: "Comentários", value: p?.comments ?? 0 },
    { key: "follows", label: "Conexões (seguir)", value: p?.follows ?? 0 },
    { key: "posts", label: "Posts no feed", value: p?.posts ?? 0 },
    { key: "lessonComments", label: "Comentários em aulas", value: p?.lessonComments ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Usuários" value={count(p?.users ?? 0)} detail={`${count(p?.onlineUsers ?? 0)} online agora`} />
        <StatTile label="Novos (7 dias)" value={count(p?.newUsersWeek ?? 0)} />
        <StatTile label="Média de seguidores no TikTok" value={count(Math.round(p?.avgFollowers ?? 0))} />
        <StatTile label="Avisos publicados" value={count(p?.announcements ?? 0)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Weekly kind="signups" title="Novos cadastros por semana" unit={value => `${count(value)} cadastros`} />
        <ChartCard title="Atividade na comunidade" subtitle="Desde o início">
          <BarList items={paintOne(activity, count)} ariaLabel="Atividade na comunidade" />
        </ChartCard>
      </div>
      <div className="space-y-3">
        <SectionTitle title="Conteúdo da plataforma" />
        <Card className="grid grid-cols-2 gap-3 p-5 text-sm md:grid-cols-4">
          <p>
            Missões: <strong>{count(s?.missions ?? 0)}</strong>
          </p>
          <p>
            Cursos: <strong>{count(s?.courses ?? 0)}</strong>
          </p>
          <p>
            Treinamentos: <strong>{count(s?.trainingEvents ?? 0)}</strong>
          </p>
          <p>
            Aulas das trilhas: <strong>{count(s?.learningLessons ?? 0)}</strong>
          </p>
          <p>
            Posts no grupo aberto: <strong>{count(s?.grupoPosts ?? 0)}</strong>
          </p>
          <p>
            Inscrições em treinos: <strong>{count(p?.trainingRegistrations ?? 0)}</strong>
          </p>
          <p>
            Pedidos pagos na loja: <strong>{count(p?.paidOrders ?? 0)}</strong>
          </p>
          <p>
            Receita da loja: <strong>R$ {(p?.revenue ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</strong>
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Usuários */

export function UsersSection({ access }: SectionProps) {
  return <UsersTab canManageAdmins={access.canManageAdmins} />;
}
