import { afterEach, describe, expect, it } from 'vitest';

import { chaveServicoValida } from '../admin/chave-servico';
import { esc, paginaCrescimento } from './html';
import { TAREFAS } from './tarefas';

describe('chave de serviço do painel', () => {
  const antes = process.env.ADMIN_API_KEY;
  afterEach(() => {
    process.env.ADMIN_API_KEY = antes;
  });

  it('só vale a chave igual, com 32 caracteres ou mais', () => {
    process.env.ADMIN_API_KEY = 'a'.repeat(40);
    expect(chaveServicoValida('a'.repeat(40))).toBe(true);
    expect(chaveServicoValida('a'.repeat(39))).toBe(false);
    expect(chaveServicoValida(null)).toBe(false);
    process.env.ADMIN_API_KEY = 'curta';
    expect(chaveServicoValida('curta')).toBe(false);
    delete process.env.ADMIN_API_KEY;
    expect(chaveServicoValida('qualquer')).toBe(false);
  });
});

describe('página do painel', () => {
  const base = {
    agora: new Date('2026-12-03T12:00:00Z'),
    tarefas: TAREFAS.map((t) => ({ ...t, status: 'aberta' })),
    funil: { visitasSite: [{ canal: 'organico', sessoes: 4 }], abriramApp: 42, contas: 2, contasComTalhao: 2, anuncios: 0, conversas: 0 },
    gsc: { oportunidades: [{ consulta: '<script>x</script>', pagina: '/glossario/chuva-acumulada', impressoes: 96, cliques: 0, posicao: 5.1 }], totais: { cliques: 3, impressoes: 1812, atualizado: null } },
    semana: { numeros: { publicadas_semana: 1, publicadas: 2, fila: 3, leads: 0, organicas: 4, ia: 0, crawlers: 10 }, alertas: [] },
    parcerias: { lista: [{ id: 7, nome: 'Cooperativa', tipo: 'cooperativa', uf: 'RS', contato: 'site', url_site: 'https://exemplo.com.br', mensagem: 'Olá' }], porStatus: { a_contatar: 1 } },
    textosParados: 5,
    denuncias: 0,
    historico: [],
  };

  it('escapa o que vem de fora e cada ação é um formulário POST que o Prospecta reconhece', () => {
    const html = paginaCrescimento(base);
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(html.match(/<form method="post" action="\/admin\/crescimento\/acao">/g)?.length).toBe(TAREFAS.length + 1);
    expect(html).toContain('name="chave" value="' + TAREFAS[0].chave + '"');
  });

  it('tarefa feita some da lista', () => {
    const html = paginaCrescimento({ ...base, tarefas: TAREFAS.map((t) => ({ ...t, status: 'feita' })) });
    expect(html).toContain('Nada esperando por você agora.');
  });

  it('no máximo 3 tarefas e cada uma com menos de 10 minutos', () => {
    expect(TAREFAS.length).toBeLessThanOrEqual(3);
    for (const t of TAREFAS) expect(t.minutos).toBeLessThanOrEqual(10);
    expect(esc('"a"')).toBe('&quot;a&quot;');
  });
});
