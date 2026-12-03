// Dados do painel de crescimento (/admin/crescimento): só agregados (nada de e-mail, nome ou telefone de usuário).
import { banco } from '@/lib/contas';
import { alertasDaSemana, numerosDaSemana } from '@/lib/seo/resumo';
import { TAREFAS, type TarefaDono } from './tarefas';

export interface Funil {
  visitasSite: { canal: string; sessoes: number }[];
  abriramApp: number;
  contas: number;
  contasComTalhao: number;
  anuncios: number;
  conversas: number;
}

/** Funil dos últimos 30 dias: visita no site → app aberto → conta → talhão; classificados à parte. */
export async function funil30(): Promise<Funil> {
  const visitas = await banco().query<{ canal: string; sessoes: number }>(
    `select coalesce(propriedades->>'canal', 'direto') as canal, count(distinct coalesce(sessao, id::text))::int as sessoes
       from app.evento where nome = 'pagina_vista' and criado_em > now() - interval '30 days' group by 1 order by 2 desc`,
  );
  const n = (
    await banco().query<Omit<Funil, 'visitasSite'>>(
      `select (select count(distinct sessao)::int from app.evento where nome = 'app_opened' and criado_em > now() - interval '30 days') as "abriramApp",
              (select count(*)::int from app.conta where not demo and criado_em > now() - interval '30 days') as contas,
              (select count(*)::int from app.conta c join app.dados_conta d on d.conta_id = c.id
                 where not c.demo and c.criado_em > now() - interval '30 days' and jsonb_array_length(coalesce(d.estado->'talhoes', '[]')) > 0) as "contasComTalhao",
              (select count(*)::int from app.anuncio where criado_em > now() - interval '30 days') as anuncios,
              (select count(*)::int from app.conversa v where v.criado_em > now() - interval '30 days'
                 and exists (select 1 from app.mensagem m where m.conversa_id = v.id)) as conversas`,
    )
  ).rows[0];
  return { visitasSite: visitas.rows, ...n };
}

export interface Oportunidade {
  consulta: string;
  pagina: string;
  impressoes: number;
  cliques: number;
  posicao: number;
}

/** Buscas na posição 4–20 com mais impressões (28 dias): o ganho mais rápido de clique. */
export async function oportunidadesGsc(): Promise<{ oportunidades: Oportunidade[]; totais: { cliques: number; impressoes: number; atualizado: string | null } }> {
  const o = await banco().query<Oportunidade>(
    `select consulta, pagina, impressoes, cliques, round(posicao, 1)::float as posicao from app.seo_gsc_28d
      where posicao between 4 and 20 order by impressoes desc limit 12`,
  );
  const t = (
    await banco().query<{ cliques: number; impressoes: number; atualizado: Date | null }>(
      'select coalesce(sum(cliques), 0)::int as cliques, coalesce(sum(impressoes), 0)::int as impressoes, max(atualizado_em) as atualizado from app.seo_gsc_28d',
    )
  ).rows[0];
  return { oportunidades: o.rows, totais: { cliques: t.cliques, impressoes: t.impressoes, atualizado: t.atualizado ? t.atualizado.toISOString() : null } };
}

export interface Parceria {
  id: number;
  nome: string;
  tipo: string;
  uf: string | null;
  contato: string | null;
  url_site: string;
  mensagem: string;
}

export async function parceriasAContatar(): Promise<{ lista: Parceria[]; porStatus: Record<string, number> }> {
  const lista = await banco().query<Parceria>(
    `select id::int, nome, tipo, uf, contato, url_site, mensagem from app.seo_alvo_link
      where status = 'a_contatar' order by prioridade, id limit 10`,
  );
  const s = await banco().query<{ status: string; n: number }>('select status, count(*)::int as n from app.seo_alvo_link group by 1');
  return { lista: lista.rows, porStatus: Object.fromEntries(s.rows.map((x) => [x.status, x.n])) };
}

export async function tarefasDoDono(): Promise<(TarefaDono & { status: 'aberta' | 'feita' | 'adiada' })[]> {
  const r = await banco().query<{ chave: string; status: 'aberta' | 'feita' | 'adiada' }>('select chave, status from app.tarefa_dono where chave = any($1)', [
    TAREFAS.map((t) => t.chave),
  ]);
  const estado = new Map(r.rows.map((x) => [x.chave, x.status]));
  return TAREFAS.map((t) => ({ ...t, status: estado.get(t.chave) ?? 'aberta' }));
}

export async function historicoMudancas(): Promise<{ tipo: string; texto: string; criado_em: Date }[]> {
  return (await banco().query<{ tipo: string; texto: string; criado_em: Date }>('select tipo, texto, criado_em from app.seo_anotacao order by criado_em desc limit 12'))
    .rows;
}

export async function semana() {
  const [numeros, alertas] = await Promise.all([numerosDaSemana(), alertasDaSemana()]);
  return { numeros, alertas };
}
