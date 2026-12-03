import { describe, expect, it } from 'vitest';

import { descricaoTermo, PROXIMO_PASSO, tituloTermo } from './paginas';

describe('título e descrição do glossário', () => {
  it('usa o título escrito com a busca real quando existe', () => {
    expect(tituloTermo({ termo: 'Chuva acumulada', tituloSeo: 'O que é precipitação acumulada? (chuva acumulada em mm)' })).toBe(
      'O que é precipitação acumulada? (chuva acumulada em mm)',
    );
  });

  it('sem título próprio, segue o padrão', () => {
    expect(tituloTermo({ termo: 'Talhão', tituloSeo: null })).toBe('Talhão: o que é e como usar na lavoura');
    expect(tituloTermo({ termo: 'Talhão' })).toBe('Talhão: o que é e como usar na lavoura');
  });

  it('descrição própria vence a resposta direta', () => {
    expect(descricaoTermo({ respostaDireta: 'x'.repeat(200), descricaoSeo: 'Descrição escrita para a busca.' })).toBe('Descrição escrita para a busca.');
    expect(descricaoTermo({ respostaDireta: 'Resposta curta de exemplo para a página do glossário do app.' })).toContain('Resposta curta');
  });

  it('todo próximo passo do app leva a uma tela que funciona sem cadastro', () => {
    for (const p of Object.values(PROXIMO_PASSO)) {
      if (p.noApp) expect(['/', '/precos']).toContain(p.href);
      expect(p.botao.length).toBeGreaterThan(3);
    }
  });
});
