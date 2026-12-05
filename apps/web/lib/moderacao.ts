// Moderação do conteúdo de usuário (classificados e conversas), exigida pela App Store (diretriz 1.2) e pelo
// Google Play: filtro de palavras ofensivas, denúncia de anúncio e de conversa, bloqueio entre contas e a fila
// de denúncias que o administrador revisa em /admin/denuncias (em até 24 horas, como dizem os termos de uso).
import { MAX_DETALHE_DENUNCIA, MOTIVOS_DENUNCIA } from '@graoraiz/clima';
import { z } from 'zod';

import { banco } from '@/lib/contas';

/**
 * Palavras e expressões barradas: insultos, termos sexuais explícitos e preconceito. Ficam de fora palavrões de
 * exclamação ("porra") e palavras com outro sentido no campo ("veado", "piranha", "macaco", "pinto", "rola").
 * Escritas já normalizadas (minúsculas, sem acento, letras repetidas reduzidas a uma).
 */
const PALAVRAS = new Set([
  'puta', 'putas', 'putinha', 'vagabunda', 'arombado', 'arombada', 'cuzao', 'cuzona', 'fdp', 'buceta', 'boceta',
  'xoxota', 'punheta', 'foder', 'fuder', 'fodase', 'corno', 'corna', 'viado', 'viadinho', 'traveco', 'sapatao',
  'baitola', 'boiola', 'bichona', 'retardado', 'retardada', 'mongoloide', 'piroca', 'caralhudo',
]);
// "crioulo" fica de fora de propósito: no campo é semente crioula, milho crioulo.
const EXPRESSOES = ['filho da puta', 'filha da puta', 'tomar no cu', 'toma no cu', 'pau no cu', 'vai se foder', 'vai se fuder', 'foda se'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' };

/** Minúsculas, sem acento, troca de números por letras ("put4"), só letras e espaço, letras repetidas uma vez. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]+/g, ' ')
    .replace(/([a-z])\1+/g, '$1')
    .trim();
}

const EXPRESSOES_NORMAIS = EXPRESSOES.map(normalizarTexto);

/** true quando o texto tem palavra ou expressão ofensiva (inclusive disfarçada com número ou letra repetida). */
export function textoOfensivo(...textos: (string | null | undefined)[]): boolean {
  for (const t of textos) {
    if (!t) continue;
    const n = normalizarTexto(t);
    if (n.split(' ').some((p) => PALAVRAS.has(p))) return true;
    const comEspacos = ` ${n} `;
    if (EXPRESSOES_NORMAIS.some((e) => comEspacos.includes(` ${e} `))) return true;
  }
  return false;
}

export const MENSAGEM_OFENSIVA = 'O texto tem palavras ofensivas. Reescreva sem elas, por favor.';

const motivos = MOTIVOS_DENUNCIA.map((m) => m.valor) as [string, ...string[]];

export const esquemaDenuncia = z.object({
  motivo: z.enum(motivos, { error: 'Escolha o motivo da denúncia.' }),
  detalhe: z
    .string()
    .trim()
    .max(MAX_DETALHE_DENUNCIA, `Explique em até ${MAX_DETALHE_DENUNCIA} caracteres.`)
    .optional()
    .nullable()
    .transform((v) => v || null),
});

export type DadosDenuncia = z.infer<typeof esquemaDenuncia>;

/**
 * Denúncia de anúncio. "proprio" quando o anúncio é de quem denuncia; "fora" quando não existe ou já saiu do ar.
 * Denunciar de novo o mesmo anúncio só atualiza o motivo da denúncia aberta.
 */
export async function denunciarAnuncio(anuncioId: string, contaId: string, d: DadosDenuncia): Promise<'ok' | 'proprio' | 'fora'> {
  const a = await banco().query<{ conta_id: string }>(`select conta_id from app.anuncio where id = $1 and situacao in ('ativo', 'pausado', 'vendido')`, [anuncioId]);
  if (!a.rows[0]) return 'fora';
  if (a.rows[0].conta_id === contaId) return 'proprio';
  await banco().query(
    `insert into app.denuncia (conta_id, anuncio_id, denunciado_id, motivo, detalhe) values ($1, $2, $3, $4, $5)
     on conflict (conta_id, anuncio_id) where conversa_id is null and situacao = 'aberta'
     do update set motivo = excluded.motivo, detalhe = excluded.detalhe, criado_em = now()`,
    [contaId, anuncioId, a.rows[0].conta_id, d.motivo, d.detalhe],
  );
  return 'ok';
}

/** A outra pessoa da conversa, ou null se a conversa não é da conta. */
async function outroDaConversa(conversaId: string, contaId: string): Promise<{ outro: string; anuncio: string } | null> {
  const r = await banco().query<{ outro: string; anuncio: string }>(
    `select case when vendedor_id = $1 then comprador_id else vendedor_id end as outro, anuncio_id as anuncio
       from app.conversa where id = $2 and (vendedor_id = $1 or comprador_id = $1)`,
    [contaId, conversaId],
  );
  return r.rows[0] ?? null;
}

/** Denúncia da outra pessoa de uma conversa (o administrador lê as mensagens dela para decidir). */
export async function denunciarConversa(conversaId: string, contaId: string, d: DadosDenuncia): Promise<boolean> {
  const c = await outroDaConversa(conversaId, contaId);
  if (!c) return false;
  await banco().query(
    `insert into app.denuncia (conta_id, conversa_id, anuncio_id, denunciado_id, motivo, detalhe) values ($1, $2, $3, $4, $5, $6)
     on conflict (conta_id, conversa_id) where conversa_id is not null and situacao = 'aberta'
     do update set motivo = excluded.motivo, detalhe = excluded.detalhe, criado_em = now()`,
    [contaId, conversaId, c.anuncio, c.outro, d.motivo, d.detalhe],
  );
  return true;
}

/** Bloqueia (ou desbloqueia) a outra pessoa da conversa. false quando a conversa não é da conta. */
export async function bloquearNaConversa(conversaId: string, contaId: string, bloquear: boolean): Promise<boolean> {
  const c = await outroDaConversa(conversaId, contaId);
  if (!c) return false;
  if (bloquear) {
    await banco().query('insert into app.bloqueio (conta_id, bloqueado_id) values ($1, $2) on conflict do nothing', [contaId, c.outro]);
  } else {
    await banco().query('delete from app.bloqueio where conta_id = $1 and bloqueado_id = $2', [contaId, c.outro]);
  }
  return true;
}

/** "eu" quando `contaId` bloqueou `outroId`; "outro" quando foi bloqueada por ele; null sem bloqueio. */
export async function situacaoBloqueio(contaId: string, outroId: string): Promise<'eu' | 'outro' | null> {
  const r = await banco().query<{ conta_id: string }>(
    'select conta_id from app.bloqueio where (conta_id = $1 and bloqueado_id = $2) or (conta_id = $2 and bloqueado_id = $1)',
    [contaId, outroId],
  );
  if (r.rows.some((l) => l.conta_id === contaId)) return 'eu';
  return r.rows.length ? 'outro' : null;
}

/** Conta suspensa pela moderação (não manda mensagem nem anuncia). */
export async function contaSuspensa(contaId: string): Promise<boolean> {
  const r = await banco().query<{ suspensa: boolean }>('select suspensa_em is not null as suspensa from app.conta where id = $1', [contaId]);
  return Boolean(r.rows[0]?.suspensa);
}

export const MENSAGEM_SUSPENSA = 'Sua conta está suspensa por denúncia nos classificados. Se acha que foi engano, fale com o Grão Raiz pelo contato do site.';

/** Quantas denúncias esperam revisão (para o painel de crescimento). */
export async function denunciasAbertas(): Promise<number> {
  const r = await banco().query<{ n: number }>("select count(*)::int as n from app.denuncia where situacao = 'aberta'");
  return r.rows[0]?.n ?? 0;
}

export interface DenunciaParaRevisar {
  id: number;
  motivo: string;
  detalhe: string | null;
  situacao: 'aberta' | 'procedente' | 'descartada';
  criado_em: Date;
  denunciante_id: string;
  denunciante: string;
  denunciante_demo: boolean;
  denunciado_id: string | null;
  denunciado: string | null;
  denunciado_suspenso: boolean;
  anuncio_id: string | null;
  anuncio_titulo: string | null;
  anuncio_situacao: string | null;
  conversa_id: string | null;
  /** Últimas mensagens da pessoa denunciada na conversa (só em denúncia de conversa), da mais antiga à mais nova. */
  mensagens: { texto: string; em: string }[];
}

/** Denúncias abertas primeiro (mais antigas em cima, para cumprir as 24 horas) e as últimas 30 resolvidas. */
export async function denunciasParaRevisar(): Promise<DenunciaParaRevisar[]> {
  const r = await banco().query<DenunciaParaRevisar>(
    `select * from (
       (select d.id::int, d.motivo, d.detalhe, d.situacao, d.criado_em,
          d.conta_id as denunciante_id, quem.nome as denunciante, quem.demo as denunciante_demo,
          d.denunciado_id, alvo.nome as denunciado, alvo.suspensa_em is not null as denunciado_suspenso,
          d.anuncio_id, a.titulo as anuncio_titulo, a.situacao as anuncio_situacao, d.conversa_id,
          coalesce((select json_agg(json_build_object('texto', m.texto, 'em', m.criado_em) order by m.id)
             from (select id, texto, criado_em from app.mensagem
                    where d.conversa_id is not null and conversa_id = d.conversa_id and autor_id = d.denunciado_id
                    order by id desc limit 10) m), '[]'::json) as mensagens
        from app.denuncia d
        join app.conta quem on quem.id = d.conta_id
        left join app.conta alvo on alvo.id = d.denunciado_id
        left join app.anuncio a on a.id = d.anuncio_id
        where d.situacao = 'aberta' order by d.criado_em limit 200)
       union all
       (select d.id::int, d.motivo, d.detalhe, d.situacao, d.criado_em,
          d.conta_id, quem.nome, quem.demo, d.denunciado_id, alvo.nome, alvo.suspensa_em is not null,
          d.anuncio_id, a.titulo, a.situacao, d.conversa_id, '[]'::json
        from app.denuncia d
        join app.conta quem on quem.id = d.conta_id
        left join app.conta alvo on alvo.id = d.denunciado_id
        left join app.anuncio a on a.id = d.anuncio_id
        where d.situacao <> 'aberta' order by d.resolvida_em desc nulls last limit 30)
     ) x`,
  );
  return r.rows;
}
