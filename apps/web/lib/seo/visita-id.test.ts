import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Telemetria falsa: guarda o que a rota /api/eventos mandaria gravar em app.evento.
const gravados = vi.hoisted(() => [] as { nome: string; sessao?: string | null }[]);
vi.mock('@/lib/telemetria', async (original) => ({
  ...(await original<typeof import('@/lib/telemetria')>()),
  registrarEvento: (e: { nome: string; sessao?: string | null }) => void gravados.push(e),
}));

import { POST } from '@/app/api/eventos/route';
import { CHAVE_VISITA_ID, idDaVisita } from './visita-id';

// Chave da sessão de login do app web (mesma origem do site), lida do próprio código do app.
const CHAVE_LOGIN = /const CHAVE_SESSAO = '([^']+)'/.exec(readFileSync(new URL('../../../mobile/src/lib/conta.ts', import.meta.url), 'utf8'))?.[1];
const LOGIN = JSON.stringify({
  token: 'eyJzdWIiOiIzZjJiOGMxZS03YTRkLTRlOWItOWMyYS0xYjJjM2Q0ZTVmNjAiLCJleHAiOjk5OTk5OTk5OTl9.assinatura-de-teste-0123456789abcdefghijk',
  conta: { id: '3f2b8c1e-7a4d-4e9b-9c2a-1b2c3d4e5f60', nome: 'Produtor Teste', email: 'produtor@exemplo.com.br', demo: false },
  baixado: true,
});

function armazenamentoFalso(inicial: [string, string][] = []) {
  const dados = new Map(inicial);
  const tocadas: string[] = [];
  return {
    dados,
    tocadas,
    getItem(k: string) {
      tocadas.push(k);
      return dados.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      tocadas.push(k);
      dados.set(k, v);
    },
  };
}

function evento(sessao: string) {
  return new Request('https://www.appgraoraiz.com.br/api/eventos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'pagina_vista', sessao, pagina: '/hora-de-pulverizar', propriedades: { page_type: 'municipio' } }),
  });
}

describe('id da visita do rastreio do site', () => {
  beforeEach(() => void (gravados.length = 0));
  afterEach(() => void vi.unstubAllGlobals());

  it('usa chave própria, diferente da sessão de login do app web', () => {
    expect(CHAVE_LOGIN).toBe('graoraiz:sessao');
    expect(CHAVE_VISITA_ID).not.toBe(CHAVE_LOGIN);
  });

  it('com o login do app no navegador, não lê, não grava e não envia a sessão de login', () => {
    const ls = armazenamentoFalso([[CHAVE_LOGIN!, LOGIN]]);
    vi.stubGlobal('localStorage', ls);
    const id = idDaVisita();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(id).not.toContain('token');
    expect(ls.tocadas).not.toContain(CHAVE_LOGIN);
    expect(ls.dados.get(CHAVE_LOGIN!)).toBe(LOGIN);
    expect(ls.dados.get(CHAVE_VISITA_ID)).toBe(id);
  });

  it('guarda o id na primeira página e repete nas seguintes', () => {
    vi.stubGlobal('localStorage', armazenamentoFalso());
    expect(idDaVisita()).toBe(idDaVisita());
  });

  it('troca um valor estranho na chave por um id novo', () => {
    const ls = armazenamentoFalso([[CHAVE_VISITA_ID, 'x'.repeat(65)]]);
    vi.stubGlobal('localStorage', ls);
    expect(idDaVisita()).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('sem armazenamento no navegador, devolve um marcador fixo', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(idDaVisita()).toBe('sem-armazenamento');
  });

  it('/api/eventos aceita o id da visita e recusaria o JSON do login', async () => {
    vi.stubGlobal('localStorage', armazenamentoFalso([[CHAVE_LOGIN!, LOGIN]]));
    const id = idDaVisita();
    expect((await POST(evento(id))).status).toBe(200);
    expect(gravados).toEqual([expect.objectContaining({ nome: 'pagina_vista', sessao: id })]);
    // O defeito antigo: o rastreio lia a chave do login e mandava o JSON inteiro (token incluso) como sessão.
    expect((await POST(evento(LOGIN))).status).toBe(400);
    expect(gravados).toHaveLength(1);
  });
});
