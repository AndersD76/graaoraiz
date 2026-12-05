import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Banco falso: guarda as consultas; to_regclass diz que a tabela ainda não existe (o DDL tem de rodar uma vez).
const estado = vi.hoisted(() => ({ consultas: [] as { sql: string; params?: unknown[] }[], falhar: false }));
vi.mock('@/lib/contas', () => ({
  banco: () => ({
    query: async (sql: string, params?: unknown[]) => {
      if (estado.falhar) throw new Error('conexão recusada');
      estado.consultas.push({ sql, params });
      if (sql.includes('to_regclass')) return { rows: [{ existe: false }] };
      return { rows: [], rowCount: 1 };
    },
  }),
}));

import { POST } from '@/app/api/visita/route';
import { CHAVE_INTERNO, CHAVE_SID, SCRIPT_INTERNO, SCRIPT_VISITA } from '@/lib/visitas-cliente.mjs';
import { DDL_VISITA, canalResumido, ehRobo, hostDeOrigem, lerVisita, paginaPublica } from '@/lib/visitas';

const SID = '3f2b8c1e-7a4d-4e9b-9c2a-1b2c3d4e5f60';
const CHROME = 'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const HOSTS = ['www.appgraoraiz.com.br'];

describe('tabela app.visita', () => {
  it('db/contas.sql tem o mesmo DDL que o servidor roda ao subir', () => {
    const sql = readFileSync(new URL('../db/contas.sql', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    expect(sql).toContain(DDL_VISITA);
  });

  it('só estas colunas: nada de IP, user-agent ou conta', () => {
    const tabela = DDL_VISITA.slice(DDL_VISITA.indexOf('(') + 1, DDL_VISITA.indexOf('\n);'));
    const colunas = tabela.split('\n').map((l) => l.trim().split(/\s+/)[0]).filter(Boolean);
    expect(colunas).toEqual(['id', 'sid', 'inicio', 'ultimo', 'landing', 'paginas', 'canal', 'ref_host', 'utm_source', 'utm_medium', 'utm_campaign', 'interno']);
  });
});

describe('robôs', () => {
  it('descarta robô, ferramenta e pedido sem user-agent', () => {
    for (const ua of [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36 Chrome-Lighthouse',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Mozilla/5.0 (compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)',
      'Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
      'curl/8.5.0',
      'python-requests/2.32.3',
      '',
      null,
    ]) {
      expect(ehRobo(ua)).toBe(true);
    }
  });

  it('deixa passar navegador comum (celular, Safari, app do Instagram)', () => {
    expect(ehRobo(CHROME)).toBe(false);
    expect(ehRobo('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe(false);
    expect(ehRobo('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0')).toBe(false);
  });
});

describe('origem da visita', () => {
  it('resume em busca, ia, social, referencia ou direto', () => {
    expect(canalResumido('www.google.com.br', '', '')).toBe('busca');
    expect(canalResumido('com.google.android.googlequicksearchbox', '', '')).toBe('busca');
    expect(canalResumido('www.bing.com', '', '')).toBe('busca');
    expect(canalResumido('', 'google', 'organic')).toBe('busca');
    expect(canalResumido('chatgpt.com', '', '')).toBe('ia');
    expect(canalResumido('', 'chatgpt.com', '')).toBe('ia');
    expect(canalResumido('www.perplexity.ai', '', '')).toBe('ia');
    expect(canalResumido('l.instagram.com', '', '')).toBe('social');
    expect(canalResumido('', 'linkedin', 'social')).toBe('social');
    expect(canalResumido('', 'whatsapp', '')).toBe('social');
    expect(canalResumido('www.emater.tche.br', '', '')).toBe('referencia');
    expect(canalResumido('', 'boletim', 'email')).toBe('referencia');
    expect(canalResumido('', 'google', 'cpc')).toBe('referencia');
    expect(canalResumido('', '', '')).toBe('direto');
  });

  it('guarda só o domínio de fora; o próprio site não conta como origem', () => {
    expect(hostDeOrigem('https://www.google.com/search?q=delta+t', HOSTS)).toBe('www.google.com');
    expect(hostDeOrigem('https://appgraoraiz.com.br/ferramentas', HOSTS)).toBe('');
    expect(hostDeOrigem('https://www.appgraoraiz.com.br/', HOSTS)).toBe('');
    expect(hostDeOrigem('não é endereço', HOSTS)).toBe('');
    expect(hostDeOrigem('', HOSTS)).toBe('');
  });

  it('só página pública: sem query, sem painel e sem rota interna', () => {
    expect(paginaPublica('/ferramentas/delta-t?email=a@b.com#x')).toBe('/ferramentas/delta-t');
    expect(paginaPublica('/dados/')).toBe('/dados');
    expect(paginaPublica('/')).toBe('/');
    for (const p of ['/admin', '/admin/funil', '/api/visita', '/_next/static/x.js', '/_expo/x', 'ferramentas', '//outro.site/x']) {
      expect(paginaPublica(p)).toBeNull();
    }
  });

  it('valida o aviso e recusa sid estranho ou campo grande demais', () => {
    const v = lerVisita({ sid: SID, pagina: '/ferramentas', ref: 'https://www.google.com/', utm_campaign: ' safra ' }, HOSTS);
    expect(v).toMatchObject({ sid: SID, pagina: '/ferramentas', nova: true, interno: false, canal: 'busca', refHost: 'www.google.com', utmCampaign: 'safra' });
    expect(lerVisita({ sid: "x'; drop table app.visita;--", pagina: '/' }, HOSTS)).toBeNull();
    expect(lerVisita({ sid: 'curto', pagina: '/' }, HOSTS)).toBeNull();
    expect(lerVisita({ sid: SID, pagina: '/' + 'a'.repeat(400) }, HOSTS)).toBeNull();
    expect(lerVisita({ sid: SID, pagina: '/admin/usuarios' }, HOSTS)).toBeNull();
    expect(lerVisita('texto', HOSTS)).toBeNull();
  });
});

function aviso(corpo: unknown, ua: string | null = CHROME): Request {
  const headers: Record<string, string> = { host: 'www.appgraoraiz.com.br', 'content-type': 'text/plain;charset=UTF-8', 'x-forwarded-for': '200.1.2.3' };
  if (ua) headers['user-agent'] = ua;
  return new Request('https://www.appgraoraiz.com.br/api/visita', {
    method: 'POST',
    headers,
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  });
}

describe('POST /api/visita', () => {
  beforeEach(() => {
    estado.consultas.length = 0;
    estado.falhar = false;
    vi.stubEnv('NODE_ENV', 'production');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('cria a tabela na primeira vez e grava a visita sem IP nem user-agent', async () => {
    const r = await POST(aviso({ sid: SID, pagina: '/ferramentas', ref: 'https://www.google.com/', utm_source: '', nova: true, interno: false }));
    expect(r.status).toBe(204);
    expect(estado.consultas.map((c) => c.sql.split('\n')[0])).toEqual([
      "select to_regclass('app.visita') is not null as existe",
      'create table if not exists app.visita (',
      'insert into app.visita (sid, landing, canal, ref_host, utm_source, utm_medium, utm_campaign, interno)',
    ]);
    const params = estado.consultas[2].params ?? [];
    expect(params).toEqual([SID, '/ferramentas', 'busca', 'www.google.com', '', '', '', false]);
    expect(JSON.stringify(params)).not.toMatch(/200\.1\.2\.3|Chrome/);
    expect(estado.consultas[2].sql).toMatch(/on conflict \(sid\) do update/);
  });

  it('depois da primeira vez não confere a tabela de novo; aviso de saída só atualiza a hora', async () => {
    const r = await POST(aviso({ sid: SID, pagina: '/ferramentas', nova: false }));
    expect(r.status).toBe(204);
    expect(estado.consultas).toHaveLength(1);
    expect(estado.consultas[0].sql).toMatch(/^update app\.visita set ultimo = now\(\)/);
    expect(estado.consultas[0].params).toEqual([SID, false]);
  });

  it('robô, painel, JSON quebrado e corpo grande respondem 204 sem gravar', async () => {
    const respostas = await Promise.all([
      POST(aviso({ sid: SID, pagina: '/' }, 'Mozilla/5.0 (compatible; bingbot/2.0)')),
      POST(aviso({ sid: SID, pagina: '/' }, null)),
      POST(aviso({ sid: SID, pagina: '/admin/funil' })),
      POST(aviso('{"sid":')),
      POST(aviso({ sid: SID, pagina: '/', ref: 'x'.repeat(3_000) })),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([204, 204, 204, 204, 204]);
    expect(estado.consultas).toHaveLength(0);
  });

  it('fora de produção a visita fica marcada como interna', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    await POST(aviso({ sid: SID, pagina: '/', nova: true }));
    expect(estado.consultas[0].params?.[7]).toBe(true);
  });

  it('banco fora do ar: 204 e log só com a mensagem do erro, sem dado do aviso', async () => {
    estado.falhar = true;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await POST(aviso({ sid: SID, pagina: '/ferramentas', ref: 'https://www.google.com/' }));
    expect(r.status).toBe(204);
    expect(log).toHaveBeenCalledTimes(1);
    const registrado = JSON.stringify(log.mock.calls);
    expect(registrado).toContain('conexão recusada');
    expect(registrado).not.toMatch(new RegExp(`${SID}|google|ferramentas`));
  });
});

// O script do navegador rodando com window, sessionStorage, localStorage e sendBeacon falsos.
function navegador(opcoes: { sessao?: Map<string, string>; interno?: boolean; webdriver?: boolean; pagina?: string; semUuid?: boolean } = {}) {
  const enviados: Record<string, unknown>[] = [];
  const gravadosNoLocal: string[] = [];
  const sessao = opcoes.sessao ?? new Map<string, string>();
  const local = new Map<string, string>(opcoes.interno ? [[CHAVE_INTERNO, '1']] : []);
  const ouvintes: Record<string, () => void> = {};
  const location = { pathname: opcoes.pagina ?? '/ferramentas', search: '?utm_source=boletim&utm_medium=email&utm_campaign=safra', hostname: 'www.appgraoraiz.com.br' };
  const document = {
    referrer: 'https://www.google.com/',
    visibilityState: 'visible',
    cookie: '',
    addEventListener: (tipo: string, f: () => void) => {
      ouvintes[tipo] = f;
    },
  };
  // Em http (sem HTTPS) o navegador não tem randomUUID: o script usa getRandomValues.
  const crypto = opcoes.semUuid
    ? { getRandomValues: (a: Uint32Array) => a.fill(4_000_000_000) }
    : { randomUUID: () => SID, getRandomValues: (a: Uint32Array) => a };
  const window: { crypto: typeof crypto; graoraizVisita?: (nova: boolean) => void } = { crypto };
  const navigator = {
    webdriver: opcoes.webdriver ?? false,
    sendBeacon: (url: string, corpo: string) => {
      expect(url).toBe('/api/visita');
      enviados.push(JSON.parse(corpo));
      return true;
    },
  };
  const sessionStorage = { getItem: (k: string) => sessao.get(k) ?? null, setItem: (k: string, v: string) => void sessao.set(k, v) };
  const localStorage = {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string) => void gravadosNoLocal.push(k),
  };
  new Function('window', 'document', 'location', 'navigator', 'sessionStorage', 'localStorage', 'crypto', 'fetch', 'URLSearchParams', SCRIPT_VISITA)(
    window,
    document,
    location,
    navigator,
    sessionStorage,
    localStorage,
    crypto,
    () => Promise.resolve(),
    URLSearchParams,
  );
  return { enviados, gravadosNoLocal, sessao, location, document, ouvintes, window };
}

describe('script do navegador', () => {
  it('conta a página ao abrir, com o id da aba só no sessionStorage', () => {
    const n = navegador();
    expect(n.enviados).toEqual([
      { sid: SID, pagina: '/ferramentas', ref: 'https://www.google.com/', utm_source: 'boletim', utm_medium: 'email', utm_campaign: 'safra', nova: true, interno: false },
    ]);
    expect(n.sessao.get(CHAVE_SID)).toBe(SID);
    expect(n.gravadosNoLocal).toEqual([]);
    expect(n.document.cookie).toBe('');
  });

  it('a mesma página seguida conta uma vez; página nova soma; aba saindo da tela só avisa', () => {
    const n = navegador();
    n.window.graoraizVisita?.(true);
    expect(n.enviados).toHaveLength(1);
    n.location.pathname = '/dados/rs/passo-fundo';
    n.window.graoraizVisita?.(true);
    n.document.visibilityState = 'hidden';
    n.ouvintes.visibilitychange();
    expect(n.enviados.map((e) => [e.pagina, e.nova])).toEqual([
      ['/ferramentas', true],
      ['/dados/rs/passo-fundo', true],
      ['/dados/rs/passo-fundo', false],
    ]);
  });

  it('sem randomUUID (página em http) o id continua só aleatório e passa na validação do servidor', () => {
    const sid = navegador({ semUuid: true }).enviados[0].sid as string;
    expect(sid).toBe(['1u5hvr4', '1u5hvr4', '1u5hvr4', '1u5hvr4'].join('-'));
    expect(lerVisita({ sid, pagina: '/' }, HOSTS)).not.toBeNull();
  });

  it('recarregar na mesma aba reaproveita o id; painel e navegador automatizado não mandam nada', () => {
    const sessao = new Map([[CHAVE_SID, 'id-da-aba-0001']]);
    expect(navegador({ sessao }).enviados[0].sid).toBe('id-da-aba-0001');
    expect(navegador({ pagina: '/admin/funil' }).enviados).toEqual([]);
    expect(navegador({ webdriver: true }).enviados).toEqual([]);
  });

  it('navegador de quem entrou no painel manda interno = true', () => {
    expect(navegador({ interno: true }).enviados[0].interno).toBe(true);
    expect(SCRIPT_INTERNO).toContain(CHAVE_INTERNO);
  });
});
