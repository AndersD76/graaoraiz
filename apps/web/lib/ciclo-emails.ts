// E-mails automáticos de quem cria conta: boas-vindas (1 h depois) e, se o talhão não estiver marcado em 48 h,
// um lembrete. No máximo um de cada por conta, só para contas criadas desde 03/12/2026, com descadastro em 1
// clique e um botão só. Nunca pedem resposta (saem de nao-responda@). Roda na rotina de hora em hora.
import { createHmac, timingSafeEqual } from 'node:crypto';

import { SITE_URL } from '@/lib/config';
import { banco } from '@/lib/contas';
import { emailDisponivel, enviarEmail } from '@/lib/email';

/** Contas criadas antes disso já usavam o app sem estes e-mails: não recebem nada retroativo. */
const INICIO = '2026-12-03T00:00:00-03:00';

function segredo(): string {
  const s = process.env.AUTH_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET não configurada');
  return 'segredo-de-desenvolvimento-nao-use-em-producao';
}

/** Token do descadastro (assinado com prefixo próprio: não serve de login nem de outra coisa). */
export function tokenDescadastro(contaId: string): string {
  return createHmac('sha256', segredo()).update(`descadastro-dicas:${contaId}`).digest('base64url');
}

export function descadastroValido(contaId: string, token: string): boolean {
  const a = Buffer.from(tokenDescadastro(contaId));
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function linkDescadastro(contaId: string): string {
  return `${SITE_URL}/api/conta/emails?c=${contaId}&t=${tokenDescadastro(contaId)}`;
}

function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? '';
}

export interface Mensagem {
  assunto: string;
  texto: string;
}

/** Textos dos e-mails (puros, para teste). */
export function mensagemCiclo(tipo: 'boas_vindas' | 'lembrete_talhao', p: { nome: string; talhao: string | null; descadastro: string }): Mensagem {
  const ola = primeiroNome(p.nome) ? `Olá, ${primeiroNome(p.nome)}!` : 'Olá!';
  const rodape = ['', 'Você recebe este e-mail porque criou uma conta no Grão Raiz. Ele não precisa de resposta.', `Não quer mais receber dicas por e-mail? Descadastre em 1 clique: ${p.descadastro}`];
  if (tipo === 'boas_vindas' && p.talhao) {
    return {
      assunto: `O talhão ${p.talhao} já está no Grão Raiz`,
      texto: [
        ola,
        '',
        `Sua conta está pronta e o talhão ${p.talhao} já tem a previsão hora a hora.`,
        'Na tela Hoje você vê se dá para pulverizar agora e o que o vigia avisa para os próximos dias (geada, temporal, chuva).',
        '',
        `Abrir a tela Hoje: ${SITE_URL}/?utm_source=email&utm_medium=ciclo&utm_campaign=boas-vindas`,
        '',
        'Dica: no celular, adicione o site à tela de início para abrir como um app.',
        ...rodape,
      ].join('\n'),
    };
  }
  const link = `${SITE_URL}/?utm_source=email&utm_medium=ciclo&utm_campaign=${tipo === 'boas_vindas' ? 'boas-vindas' : 'lembrete-talhao'}`;
  return {
    assunto: tipo === 'boas_vindas' ? 'Falta um passo: marque o seu talhão' : 'Seu talhão ainda não está no mapa',
    texto: [
      ola,
      '',
      tipo === 'boas_vindas' ? 'Sua conta no Grão Raiz está pronta.' : 'Sua conta no Grão Raiz está criada, mas ainda sem talhão.',
      'Marque o talhão no mapa e o app passa a mostrar a hora certa de pulverizar, o risco de geada e a chuva no ponto exato da sua lavoura, além do satélite e do caderno de campo.',
      '',
      `Marcar meu talhão: ${link}`,
      ...rodape,
    ].join('\n'),
  };
}

interface Linha {
  id: string;
  nome: string;
  email: string;
  criado_em: Date;
  talhoes: number;
  talhao: string | null;
  enviados: string[] | null;
}

/** Manda os e-mails devidos. Sem a chave da Resend (ou em desenvolvimento sem chave), não faz nada. */
export async function rodarCicloEmails(limite = 40): Promise<{ enviados: number; falhas: number }> {
  if (!process.env.RESEND_API_KEY || !emailDisponivel()) return { enviados: 0, falhas: 0 };
  const r = await banco().query<Linha>(
    `select c.id, c.nome, c.email, c.criado_em,
            coalesce(jsonb_array_length(d.estado->'talhoes'), 0)::int as talhoes,
            d.estado->'talhoes'->0->>'nome' as talhao,
            (select array_agg(e.tipo) from app.email_ciclo e where e.conta_id = c.id) as enviados
       from app.conta c left join app.dados_conta d on d.conta_id = c.id
      where not c.demo and not c.admin and c.dicas_email_desligadas_em is null
        and c.criado_em >= $1 and c.criado_em < now() - interval '1 hour' and c.criado_em > now() - interval '7 days'
      order by c.criado_em limit 200`,
    [INICIO],
  );
  let enviados = 0;
  let falhas = 0;
  for (const c of r.rows) {
    if (enviados + falhas >= limite) break;
    const ja = c.enviados ?? [];
    const tipo: 'boas_vindas' | 'lembrete_talhao' | null = !ja.includes('boas_vindas')
      ? 'boas_vindas'
      : c.talhoes === 0 && !ja.includes('lembrete_talhao') && Date.now() - c.criado_em.getTime() > 48 * 3_600_000
        ? 'lembrete_talhao'
        : null;
    if (!tipo) continue;
    // Marca antes de mandar (duas rotinas ao mesmo tempo não mandam em dobro); se falhar, desmarca para tentar de novo.
    const marcado = await banco().query('insert into app.email_ciclo (conta_id, tipo) values ($1, $2) on conflict do nothing', [c.id, tipo]);
    if (!marcado.rowCount) continue;
    const m = mensagemCiclo(tipo, { nome: c.nome, talhao: c.talhoes > 0 ? c.talhao : null, descadastro: linkDescadastro(c.id) });
    try {
      await enviarEmail({
        para: c.email,
        assunto: m.assunto,
        texto: m.texto,
        cabecalhos: { 'List-Unsubscribe': `<${linkDescadastro(c.id)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      });
      enviados++;
    } catch (e) {
      falhas++;
      await banco().query('delete from app.email_ciclo where conta_id = $1 and tipo = $2', [c.id, tipo]);
      console.error('[ciclo] e-mail falhou:', e instanceof Error ? e.message : e);
    }
  }
  return { enviados, falhas };
}
