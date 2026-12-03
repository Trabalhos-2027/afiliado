import { LegalLayout } from "@/components/LegalLayout";
import { AFFILIATE_CONTRACT_CLAUSES, affiliateContractIntro } from "@shared/affiliateProgram";
import { APP_NAME } from "@/const";

export default function AffiliateTerms() {
  return (
    <LegalLayout title="Termo de afiliação" updatedAt="3 de dezembro de 2026">
      <p>{affiliateContractIntro("a pessoa que cria a conta de creator")}</p>
      <p>
        Este termo vale para quem entra no {APP_NAME} para divulgar produtos por link ou cupom. O cadastro só é
        concluído com o usuário de quem indicou e com o aceite deste termo, dos termos de uso e do termo de LGPD.
      </p>
      {AFFILIATE_CONTRACT_CLAUSES.map(clause => (
        <section key={clause.title} className="space-y-2">
          <h2 className="text-xl font-semibold">{clause.title}</h2>
          <p>{clause.body}</p>
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">9. INDICAÇÃO</h2>
        <p>
          A conta de creator é aberta por indicação de alguém que já participa. A pessoa indicada informa o usuário
          de quem a convidou no cadastro.
        </p>
      </section>
    </LegalLayout>
  );
}
