import { LegalLayout } from "@/components/LegalLayout";
import { APP_NAME, LEGAL_ENTITY_CNPJ, LEGAL_ENTITY_NAME } from "@/const";

export default function LgpdConsent() {
  return (
    <LegalLayout title="Termo de consentimento LGPD" updatedAt="3 de dezembro de 2026">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">1. Controladora</h2>
        <p>
          {LEGAL_ENTITY_NAME}, CNPJ {LEGAL_ENTITY_CNPJ}, é a controladora dos dados pessoais tratados no {APP_NAME}.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">2. Dados do cadastro</h2>
        <p>Para criar a conta de creator, tratamos:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>nome, usuário, senha, e-mail, telefone, CPF e idade;</li>
          <li>endereço completo;</li>
          <li>@ do TikTok, @ do Instagram e quantidade de seguidores informada;</li>
          <li>chave Pix, para pagamento de comissão;</li>
          <li>usuário de quem fez a indicação;</li>
          <li>objetivo na plataforma e foto, se enviada.</li>
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">3. Para que usamos</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>criar e manter a conta;</li>
          <li>liberar o programa de afiliação, links, cupom, pontos e comissões;</li>
          <li>pagar saque na chave Pix cadastrada;</li>
          <li>enviar o produto quando a comissão ou os pontos forem trocados por produto;</li>
          <li>cumprir obrigação legal e guardar o aceite destes termos.</li>
        </ul>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">4. Com quem compartilhamos</h2>
        <p>
          O acesso à conta fica no Supabase. O pagamento da loja abre na InfinitePay. Não vendemos esses dados. O
          compartilhamento ocorre só para executar o cadastro, a venda, o frete e o pagamento da comissão.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">5. Os seus direitos</h2>
        <p>
          Você pode pedir acesso, correção, informação sobre o uso e, quando a lei permitir, exclusão ou portabilidade.
          O pedido é feito pela própria conta ou pelo contato da {LEGAL_ENTITY_NAME}.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-semibold">6. Aceite</h2>
        <p>
          Ao marcar o aceite no cadastro ou na entrada da plataforma, você confirma que leu este termo e autoriza o
          tratamento dos dados para as finalidades acima. Sem esse aceite, a conta de creator não é liberada.
        </p>
      </section>
    </LegalLayout>
  );
}
