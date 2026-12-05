// HTML do painel de crescimento: página inteira, sem JavaScript, com formulários POST em /admin/crescimento/acao
// (o Prospecta busca esta página com X-Admin-Key e transforma cada formulário em chamada pelo proxy dele).
import type { Funil, Oportunidade, Parceria } from '@/lib/crescimento/painel';
import type { Alerta, NumerosSemana } from '@/lib/seo/resumo';
import type { TarefaDono } from '@/lib/crescimento/tarefas';
import { SITE_URL } from '@/lib/config';

const n = new Intl.NumberFormat('pt-BR');
const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' });

export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const CANAIS: Record<string, string> = { organico: 'Google e buscadores', ia: 'IAs (ChatGPT, Perplexity…)', social: 'Redes sociais', referencia: 'Outros sites', direto: 'Direto', campanha: 'Campanhas (UTM)' };

export interface DadosPainel {
  agora: Date;
  tarefas: (TarefaDono & { status: string })[];
  funil: Funil;
  gsc: { oportunidades: Oportunidade[]; totais: { cliques: number; impressoes: number; atualizado: string | null } };
  semana: { numeros: NumerosSemana; alertas: Alerta[] };
  parcerias: { lista: Parceria[]; porStatus: Record<string, number> };
  textosParados: number;
  /** Denúncias de anúncio ou conversa esperando revisão (os termos prometem resposta em até 24 horas). */
  denuncias: number;
  historico: { tipo: string; texto: string; criado_em: Date }[];
}

function botao(nome: string, valor: string, rotulo: string, principal = false): string {
  return `<button type="submit" name="${esc(nome)}" value="${esc(valor)}"${principal ? ' class="principal"' : ''}>${esc(rotulo)}</button>`;
}

export function paginaCrescimento(d: DadosPainel): string {
  const abertas = d.tarefas.filter((t) => t.status !== 'feita');
  const tarefas = abertas.length
    ? abertas
        .map(
          (t) => `<article class="tarefa">
  <h3>${esc(t.titulo)} <small>(${t.minutos} min${t.status === 'adiada' ? ' · adiada' : ''})</small></h3>
  <p>${esc(t.porque)}</p>
  <ol>${t.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
  <form method="post" action="/admin/crescimento/acao">
    <input type="hidden" name="acao" value="tarefa"><input type="hidden" name="chave" value="${esc(t.chave)}">
    ${botao('status', 'feita', 'Feita', true)} ${t.status === 'adiada' ? '' : botao('status', 'adiada', 'Adiar')}
  </form>
</article>`,
        )
        .join('\n')
    : '<p class="vazio">Nada esperando por você agora.</p>';
  const denuncias = d.denuncias
    ? `<article class="tarefa">
  <h3>${d.denuncias === 1 ? '1 denúncia espera' : `${n.format(d.denuncias)} denúncias esperam`} revisão <small>(prazo de 24 h)</small></h3>
  <p>Alguém denunciou um anúncio ou uma conversa no app. Revise e tire do ar, suspenda a conta ou descarte.</p>
  <p><a href="${esc(`${SITE_URL}/admin/denuncias`)}" target="_blank" rel="noopener">Abrir as denúncias no painel</a></p>
</article>`
    : '';

  const f = d.funil;
  const visitas = f.visitasSite.reduce((s, v) => s + v.sessoes, 0);
  const funil = `<table>
  <thead><tr><th>Etapa (30 dias)</th><th class="num">Pessoas</th></tr></thead>
  <tbody>
    <tr><td>Visitas no site (sessões)</td><td class="num">${n.format(visitas)}</td></tr>
    ${f.visitasSite.map((v) => `<tr class="sub"><td>· ${esc(CANAIS[v.canal] ?? v.canal)}</td><td class="num">${n.format(v.sessoes)}</td></tr>`).join('')}
    <tr><td>Abriram o app</td><td class="num">${n.format(f.abriramApp)}</td></tr>
    <tr><td>Criaram conta</td><td class="num">${n.format(f.contas)}</td></tr>
    <tr><td>Cadastraram talhão (primeiro valor)</td><td class="num">${n.format(f.contasComTalhao)}</td></tr>
    <tr><td>Anúncios publicados</td><td class="num">${n.format(f.anuncios)}</td></tr>
    <tr><td>Conversas entre comprador e vendedor</td><td class="num">${n.format(f.conversas)}</td></tr>
  </tbody>
</table>
<p class="nota">O Grão Raiz é grátis (decisão de 18/11/2026): não há pagamento no funil. As visitas do site contam só quem passou pelas páginas públicas; o app aberto direto não passa por elas.</p>`;

  const g = d.gsc;
  const oportunidades = g.oportunidades.length
    ? `<table>
  <thead><tr><th>Busca</th><th>Página</th><th class="num">Aparições</th><th class="num">Cliques</th><th class="num">Posição</th></tr></thead>
  <tbody>${g.oportunidades
    .map(
      (o) =>
        `<tr><td>${esc(o.consulta)}</td><td><a href="${esc(o.pagina)}" target="_blank" rel="noopener">${esc(o.pagina)}</a></td><td class="num">${n.format(o.impressoes)}</td><td class="num">${n.format(o.cliques)}</td><td class="num">${String(o.posicao).replace('.', ',')}</td></tr>`,
    )
    .join('')}</tbody>
</table>`
    : '<p class="vazio">Sem dado do Search Console ainda (o retrato é tirado uma vez por dia).</p>';

  const s = d.semana;
  const alertas = s.alertas.length ? `<ul>${s.alertas.map((a) => `<li><strong>${esc(a.nivel)}</strong>: ${esc(a.texto)}</li>`).join('')}</ul>` : '<p class="vazio">Nenhum alerta.</p>';

  const p = d.parcerias;
  const parcerias = p.lista.length
    ? p.lista
        .map(
          (a) => `<article class="parceria">
  <h3>${esc(a.nome)} <small>${esc(a.tipo)}${a.uf ? ` · ${esc(a.uf)}` : ''}</small></h3>
  <p><a href="${esc(a.url_site)}" target="_blank" rel="noopener">${esc(a.url_site)}</a>${a.contato ? ` · contato: ${esc(a.contato)}` : ''}</p>
  <details><summary>Mensagem pronta</summary><pre>${esc(a.mensagem)}</pre></details>
  <form method="post" action="/admin/crescimento/acao">
    <input type="hidden" name="acao" value="alvo"><input type="hidden" name="id" value="${a.id}">
    ${botao('status', 'contatado', 'Contatado', true)} ${botao('status', 'respondeu', 'Respondeu')} ${botao('status', 'link_obtido', 'Ganhou link')} ${botao('status', 'descartado', 'Descartar')}
  </form>
</article>`,
        )
        .join('\n')
    : '<p class="vazio">Nenhuma parceria a contatar.</p>';
  const statusParcerias = Object.entries(p.porStatus)
    .map(([k, v]) => `${esc(k.replace('_', ' '))}: ${n.format(v)}`)
    .join(' · ');

  const historico = d.historico.length
    ? `<ul class="historico">${d.historico.map((h) => `<li><time>${data.format(h.criado_em)}</time> <span class="tipo">${esc(h.tipo)}</span> ${esc(h.texto)}</li>`).join('')}</ul>`
    : '<p class="vazio">Sem registros.</p>';

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Crescimento · Grão Raiz</title>
<style>
:root { color-scheme: light dark; --fundo: #f6f5f0; --cartao: #fff; --texto: #1d2a1f; --texto-2: #5b6b5e; --linha: #e2e0d6; --marca: #1f6b2e; }
@media (prefers-color-scheme: dark) { :root { --fundo: #0e1410; --cartao: #161e18; --texto: #e8efe9; --texto-2: #9db0a1; --linha: #263228; --marca: #5cc46e; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--fundo); color: var(--texto); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
main { max-width: 1100px; margin: 0 auto; padding: 20px 16px 48px; }
h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 0 0 12px; } h3 { font-size: 16px; margin: 0 0 6px; }
small, .nota, .sub td { color: var(--texto-2); font-weight: normal; }
section { background: var(--cartao); border: 1px solid var(--linha); border-radius: 12px; padding: 16px; margin-top: 16px; }
table { width: 100%; border-collapse: collapse; font-size: 14px; } th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--linha); vertical-align: top; }
th { color: var(--texto-2); font-size: 12px; text-transform: uppercase; letter-spacing: .04em; } .num { text-align: right; font-variant-numeric: tabular-nums; }
.tabela { overflow-x: auto; }
.tarefa, .parceria { border-top: 1px solid var(--linha); padding: 12px 0; } .tarefa:first-of-type, .parceria:first-of-type { border-top: 0; padding-top: 0; }
ol { margin: 6px 0 10px; padding-left: 20px; } pre { white-space: pre-wrap; font: inherit; background: var(--fundo); padding: 10px; border-radius: 8px; max-height: 260px; overflow: auto; }
button { font: inherit; padding: 6px 12px; border-radius: 8px; border: 1px solid var(--linha); background: var(--cartao); color: var(--texto); cursor: pointer; margin: 2px 4px 2px 0; }
button.principal { background: var(--marca); border-color: var(--marca); color: #fff; }
a { color: var(--marca); } .vazio { color: var(--texto-2); margin: 0; } .grade { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
.grade section { margin-top: 0; } .historico { list-style: none; padding: 0; margin: 0; } .historico li { padding: 4px 0; border-bottom: 1px solid var(--linha); }
.historico time { color: var(--texto-2); font-variant-numeric: tabular-nums; } .tipo { font-size: 12px; border: 1px solid var(--linha); border-radius: 999px; padding: 0 8px; }
</style>
</head>
<body>
<main>
<h1>Crescimento · Grão Raiz</h1>
<p class="nota">Atualizado em ${dataHora.format(d.agora)}. Só números agregados; nada daqui vai para o seu e-mail ou WhatsApp.</p>

<section id="voce">
<h2>Precisa de você</h2>
${denuncias}
${denuncias && !abertas.length ? '' : tarefas}
</section>

<div class="grade" style="margin-top:16px">
<section id="funil"><h2>Funil</h2><div class="tabela">${funil}</div></section>
<section id="semana"><h2>Semana</h2>
<table><tbody>
<tr><td>Páginas publicadas na semana</td><td class="num">${n.format(s.numeros.publicadas_semana)}</td></tr>
<tr><td>Páginas no ar / na fila</td><td class="num">${n.format(s.numeros.publicadas)} / ${n.format(s.numeros.fila)}</td></tr>
<tr><td>Visitas vindas do Google</td><td class="num">${n.format(s.numeros.organicas)}</td></tr>
<tr><td>Visitas vindas de IAs / robôs de IA</td><td class="num">${n.format(s.numeros.ia)} / ${n.format(s.numeros.crawlers)}</td></tr>
<tr><td>Leads das iscas</td><td class="num">${n.format(s.numeros.leads)}</td></tr>
</tbody></table>
<h3 style="margin-top:12px">Alertas</h3>${alertas}
</section>
</div>

<section id="google">
<h2>Google: buscas na posição 4–20 (28 dias)</h2>
<p class="nota">${n.format(g.totais.impressoes)} aparições e ${n.format(g.totais.cliques)} ${g.totais.cliques === 1 ? "clique" : "cliques"} no período${g.totais.atualizado ? `; retrato de ${dataHora.format(new Date(g.totais.atualizado))}` : ''}. Estas são as que mais rendem clique com título e resposta melhores.</p>
<div class="tabela">${oportunidades}</div>
</section>

<section id="parcerias">
<h2>Parcerias a contatar</h2>
<p class="nota">${statusParcerias || 'Sem lista.'}. Você manda a mensagem; o app só prepara.</p>
${parcerias}
</section>

<section id="distribuicao">
<h2>Redes e diretórios</h2>
<p class="vazio">Parados por decisão sua (21/11/2026): ${n.format(d.textosParados)} texto(s) prontos guardados no painel /admin/seo, aba Textos.</p>
</section>

<section id="historico">
<h2>Histórico de mudanças</h2>
<p class="nota">Cada mudança com a data e o que se espera medir; comparar 14 dias antes e depois.</p>
${historico}
</section>
</main>
</body>
</html>`;
}
