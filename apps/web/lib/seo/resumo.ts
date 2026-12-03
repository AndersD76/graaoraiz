// Números e alertas da semana do SEO, para o painel de crescimento (/admin/crescimento, mostrado no Prospecta).
// Desde 03/12/2026 nada disso vai por e-mail ao dono.
import { banco } from '@/lib/contas';
import { gscConfigurado } from './buscadores';

const fmt = new Intl.NumberFormat('pt-BR');

export interface Alerta {
  nivel: 'atenção' | 'grave';
  texto: string;
}

/** Alertas da semana: queda de cliques por cluster (com Search Console), iscas sem conversão e páginas com problema. */
export async function alertasDaSemana(): Promise<Alerta[]> {
  const alertas: Alerta[] = [];
  const iscas = await banco().query<{ isca: string; vistas: number; concluidas: number }>(
    `select propriedades->>'isca_id' as isca,
            count(*) filter (where nome = 'isca_vista')::int as vistas,
            count(*) filter (where nome in ('isca_concluida', 'lead_capturado'))::int as concluidas
       from app.evento where origem in ('site', 'servidor') and criado_em > now() - interval '7 days' and propriedades ? 'isca_id'
      group by 1`,
  );
  for (const i of iscas.rows) {
    if (i.isca && i.vistas >= 20 && i.concluidas === 0) alertas.push({ nivel: 'atenção', texto: `Isca “${i.isca}” vista ${i.vistas} vezes e nenhuma conversão em 7 dias.` });
  }
  const reprovadas = await banco().query<{ n: number }>("select count(*)::int as n from app.seo_pagina where status = 'fila' and qualidade <> '{}' and not aprovada and tipo <> 'programatica'");
  if (reprovadas.rows[0]?.n) alertas.push({ nivel: 'atenção', texto: `${reprovadas.rows[0].n} página(s) de conteúdo reprovada(s) no portão esperando revisão.` });
  if (gscConfigurado()) {
    const queda = await banco().query<{ atual: number; antes: number }>(
      `select coalesce(sum(valor) filter (where dia > current_date - 9), 0)::float as atual,
              coalesce(sum(valor) filter (where dia <= current_date - 9 and dia > current_date - 16), 0)::float as antes
         from app.seo_metrica where fonte = 'gsc' and chave = 'cliques'`,
    );
    const q = queda.rows[0];
    if (q && q.antes >= 20 && q.atual < q.antes * 0.7) alertas.push({ nivel: 'grave', texto: `Cliques do Google caíram ${Math.round((1 - q.atual / q.antes) * 100)}% na semana (${fmt.format(q.atual)} contra ${fmt.format(q.antes)}).` });
  }
  return alertas;
}

export interface NumerosSemana {
  publicadas_semana: number;
  publicadas: number;
  fila: number;
  leads: number;
  organicas: number;
  ia: number;
  crawlers: number;
}

/** Números da semana (os mesmos do antigo e-mail de resumo), para o painel de crescimento. */
export async function numerosDaSemana(): Promise<NumerosSemana> {
  return (
    await banco().query<NumerosSemana>(
      `select (select count(*)::int from app.seo_pagina where publicada_em > now() - interval '7 days') as publicadas_semana,
              (select count(*)::int from app.seo_pagina where status = 'publicada') as publicadas,
              (select count(*)::int from app.seo_pagina where status = 'fila') as fila,
              (select count(*)::int from app.lead where criado_em > now() - interval '7 days') as leads,
              (select count(*)::int from app.evento where nome = 'pagina_vista' and propriedades->>'canal' = 'organico' and criado_em > now() - interval '7 days') as organicas,
              (select count(*)::int from app.evento where nome = 'pagina_vista' and propriedades->>'canal' = 'ia' and criado_em > now() - interval '7 days') as ia,
              (select count(*)::int from app.evento where nome = 'crawler_ai_hit' and criado_em > now() - interval '7 days') as crawlers`,
    )
  ).rows[0];
}
