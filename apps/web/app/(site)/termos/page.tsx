import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentoLegal } from '@/components/documento-legal';
import { ContatoWhatsApp } from '@/components/contato-whatsapp';
import { RESPONSAVEL, ULTIMA_ATUALIZACAO_LEGAL } from '@/lib/config';
import { cobraComissao, comissaoPercentual } from '@/lib/maquinas';
import { metadadosPagina } from '@/lib/metadados';

export const metadata: Metadata = metadadosPagina({
  titulo: 'Termos de Uso',
  descricao:
    'Termos do Grão Raiz: as informações são estimativas e a decisão é sua; regras da conta e dos classificados. O app e os anúncios são grátis.',
  caminho: '/termos',
});

export default function Termos() {
  const contato = <ContatoWhatsApp mensagem="Olá! Vim pelos termos de uso do Grão Raiz." />;

  return (
    <DocumentoLegal titulo="Termos de Uso" atualizacao={ULTIMA_ATUALIZACAO_LEGAL}>
      <p>
        Estes termos regulam o uso do aplicativo Grão Raiz e do seu site, oferecidos por <strong>{RESPONSAVEL}</strong>.
        Ao usar o app ou o site, você concorda com eles. Leia também a{' '}
        <Link href="/privacidade">Política de Privacidade</Link>.
      </p>

      <h2>1. O que o Grão Raiz faz</h2>
      <p>
        O app mostra, para cada talhão cadastrado, as condições do tempo para pulverizar, colher e entrar com máquina,
        guarda anotações de chuva e o caderno de campo, emite avisos de geada e temporal, mostra imagens de satélite,
        preços de referência do dia (Cepea/Esalq e Banco Central) e uma checagem prévia de EUDR e crédito rural com dados
        públicos do PRODES (INPE) e do CAR. Também oferece classificados de máquinas e implementos usados (item 6). As
        previsões vêm de modelos meteorológicos fornecidos pelo Open-Meteo.
      </p>
      <p>
        A checagem de EUDR e crédito rural é uma verificação prévia com dados públicos: não é certificado, não substitui
        a análise do banco, da trading ou de um profissional e não garante aprovação de crédito ou de exportação. Os
        preços são indicadores de referência e podem ser diferentes do valor pago na sua região.
      </p>

      <h2>2. As informações são estimativas</h2>
      <ul>
        <li>
          Previsões do tempo são estimativas e podem errar — inclusive em horário, local e intensidade de chuva, vento,
          geada e temporal. A estimativa automática de chuva não substitui a leitura de um pluviômetro no local.
        </li>
        <li>
          O serviço depende de internet, de fontes de dados externas e do funcionamento do celular. Previsões e avisos
          podem atrasar, ficar desatualizados ou não chegar (por exemplo, sem sinal, com o celular desligado, com
          economia de bateria ativa ou com notificações desativadas).
        </li>
        <li>Confira sempre as condições no local antes de agir.</li>
      </ul>

      <h2>3. A decisão é sua</h2>
      <p>
        O Grão Raiz é uma ferramenta de apoio. As decisões sobre pulverizar, colher, entrar com máquinas ou proteger a
        lavoura são de responsabilidade de quem as toma. O app <strong>não é receituário agronômico</strong> e não
        recomenda produto, dose ou momento de aplicação de defensivos: essa orientação é do engenheiro agrônomo
        responsável, conforme a legislação. Os limites usados no semáforo seguem referências técnicas usuais e podem não
        servir para todo produto, equipamento ou situação.
      </p>

      <h2>4. Uso permitido</h2>
      <p>
        Você pode usar o app e o site para fins pessoais e profissionais na sua atividade. Não é permitido tentar
        interromper o serviço, fazer consultas automatizadas em massa à nossa API, copiar o app para revenda, coletar dados de outros usuários ou
        usá-lo de forma contrária à lei.
      </p>

      <h2>5. Conta</h2>
      <p>
        Para usar o app é preciso criar uma conta com nome, e-mail e senha. Você responde pelas informações que cadastra
        e por manter a senha em segredo. Você pode excluir a conta a qualquer momento em Ajustes ou como explicado em{' '}
        <Link href="/excluir-dados">Excluir sua conta e seus dados</Link>. Podemos suspender contas usadas para fraude,
        abuso ou contra a lei.
      </p>

      <h2 id="classificados">6. Classificados de máquinas e implementos</h2>
      <ul>
        <li>
          O Grão Raiz oferece um espaço para anunciar máquinas, implementos e veículos agrícolas usados. Nós só
          aproximamos comprador e vendedor: não somos donos dos bens, não os vendemos, guardamos, transportamos nem
          garantimos, e não intermediamos o pagamento entre as partes. Negociação, pagamento, entrega, documentação e
          transferência são responsabilidade de quem compra e de quem vende.
        </li>
        <li>
          Quem anuncia declara ser dono do bem ou estar autorizado a vendê-lo, que as informações e as fotos são
          verdadeiras e atuais e que informa no anúncio qualquer restrição (alienação, penhora, pendência de documento).
        </li>
        <li>
          É proibido anunciar bens roubados ou sem procedência, com dados ou fotos falsos, itens que não sejam máquinas,
          implementos, veículos ou equipamentos agrícolas e de armazenagem de grãos, ou repetir o mesmo anúncio. Podemos tirar do ar, sem aviso, anúncios que
          descumpram estas regras.
        </li>
        <li>
          Nas conversas entre comprador e vendedor, é proibido mandar propaganda, corrente, golpe ou ofensa, ou pedir
          pagamento adiantado para reservar. Podemos encerrar conversas e suspender contas que descumpram estas regras.
        </li>
        <li id="denuncias">
          <strong>Tolerância zero com conteúdo ofensivo ou abusivo.</strong> Não é permitido publicar em anúncio nem
          mandar em conversa conteúdo ofensivo, discriminatório, sexual, violento, ameaça ou assédio. O app barra palavras
          ofensivas antes de publicar. Qualquer pessoa pode denunciar um anúncio ou uma conversa pelo botão
          &quot;Denunciar&quot; e bloquear, na própria conversa, quem a incomoda. Revisamos cada denúncia em até 24 horas:
          tiramos do ar o conteúdo que descumpre estes termos e suspendemos a conta de quem o publicou.
        </li>
        {cobraComissao() ? (
          <li>
            <strong>Comissão.</strong> Anunciar é grátis. Ao publicar, o vendedor aceita pagar ao Grão Raiz uma comissão
            sobre o valor da venda, no percentual mostrado no app no momento da publicação (hoje, {comissaoPercentual().toLocaleString('pt-BR')}%),
            quando vender o bem a alguém que pediu o contato pelo Grão Raiz. O vendedor se compromete a marcar o anúncio
            como vendido e informar o valor real em até 7 dias da venda. A comissão é paga por PIX, em até 10 dias depois
            que combinarmos o pagamento pelo e-mail do vendedor.
          </li>
        ) : (
          <li>
            <strong>Grátis, sem comissão.</strong> Anunciar e vender pelo Grão Raiz não custa nada: não cobramos taxa
            nem comissão sobre a venda. Quando vender, marque o anúncio como vendido para ele sair da vitrine. Se um dia
            passarmos a cobrar, avisaremos antes no app e no site, e a regra valerá só para anúncios publicados depois do
            aviso.
          </li>
        )}
        <li>
          Não garantimos que o anúncio vai gerar venda nem a idoneidade de compradores e vendedores. Veja a máquina
          funcionando antes de pagar, confira nota e documento e desconfie de preço muito abaixo do mercado.
        </li>
      </ul>

      <h2>7. Uso grátis</h2>
      <p>
        Hoje todos os recursos do Grão Raiz são grátis: não há assinatura, período de teste com cobrança depois nem
        compra dentro do app. Se um dia houver plano pago, avisaremos antes no app e no site, com preço e condições, e
        nada será cobrado sem que você aceite.
      </p>

      <h2>8. Disponibilidade e mudanças</h2>
      <p>
        Trabalhamos para manter o serviço no ar, mas ele pode ficar indisponível por manutenção, falhas técnicas ou de
        fornecedores. Podemos alterar, incluir ou retirar recursos; se algum recurso passar a ser pago, isso será
        informado com antecedência.
      </p>

      <h2>9. Limitação de responsabilidade</h2>
      <p>
        Na máxima extensão permitida pela lei brasileira, não respondemos por perdas de produção, de produtos ou de
        receita decorrentes de decisões tomadas com base nas informações do app, de erros de previsão ou de avisos que
        não chegaram. Nada nestes termos afasta direitos que o Código de Defesa do Consumidor (Lei nº 8.078/1990)
        garante a você quando a relação for de consumo.
      </p>

      <h2>10. Propriedade intelectual</h2>
      <p>
        O app, o site, a marca e os textos do Grão Raiz pertencem ao seu titular. Os dados meteorológicos são do
        Open-Meteo, sob a licença CC BY 4.0.
      </p>

      <h2>11. Alterações destes termos</h2>
      <p>
        Podemos atualizar estes termos. A data da última atualização fica no topo da página e mudanças relevantes serão
        informadas no app ou no site.
      </p>

      <h2>12. Lei aplicável e foro</h2>
      <p>
        Estes termos são regidos pelas leis do Brasil. Quando a relação for de consumo, fica eleito o foro do domicílio
        do consumidor.
      </p>

      <h2>13. Contato</h2>
      <p>
        {RESPONSAVEL} — {contato}
      </p>
    </DocumentoLegal>
  );
}
