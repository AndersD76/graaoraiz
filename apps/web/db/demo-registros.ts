// Monta a história da conta de demonstração com o tempo real (Open-Meteo, últimos 92 dias) e o satélite real
// (Sentinel-2) de cada talhão, usando as próprias regras do app (hora boa para pulverizar, "Planto ou espero?").
// Grava em db/demo-estado.json; depois, `node --env-file=.env.local db/demo.mjs` leva para o banco.
// Uso (em apps/web): ../../node_modules/.bin/jiti db/demo-registros.ts
//
// O que o satélite mostrou em 05/12/2026 (NDVI médio do talhão, passagens sem nuvem):
// - Capão: solo nu até junho, trigo subindo em julho (0,33 → 0,51), cheio em agosto e setembro (~0,55), secando em
//   outubro (0,34 em 20/10) e colhido antes de 09/11 (0,17). Em 29/11 ainda solo nu (0,15): a soja não foi plantada.
// - Sanga: aveia de cobertura no inverno (~0,57 de julho a setembro), dessecada antes de 20/10 (0,20); em 09/11 e
//   29/11 solo nu (0,14 e 0,15): a soja entrou em meados de novembro e ainda não cobre o solo.
// Com o tempo o satélite segue mostrando a lavoura real: refaça esta história a cada mês (ajuste as janelas abaixo).
import { readFileSync, writeFileSync } from 'node:fs';

import {
  CULTURAS,
  condicoesNaHora,
  decidirPlantio,
  lerDias,
  lerHoras,
  PRODUTOS,
  somarDias,
  urlPrevisao,
  type Aplicacao,
  type Hora,
  type TipoProduto,
} from '@graoraiz/clima';

const ARQUIVO = 'db/demo-estado.json';
const estado = JSON.parse(readFileSync(ARQUIVO, 'utf8'));
const HOJE = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const ZARC_SOJA = { inicio: '2026-10-01', fim: '2026-12-31' };

interface Plano {
  talhao: string;
  tipo: TipoProduto;
  produto: string;
  de: string;
  ate: string;
  observacao?: string;
}

const chuvaPorDia = (horas: Hora[]) => {
  const m = new Map<string, number>();
  for (const h of horas) m.set(h.hora.slice(0, 10), (m.get(h.hora.slice(0, 10)) ?? 0) + h.chuva);
  return m;
};

async function principal() {
  const capao = estado.talhoes.find((t: { id: string }) => t.id === 'demo-trigo');
  const sanga = estado.talhoes.find((t: { id: string }) => t.id === 'demo-soja');
  const talhoes = [capao, sanga];
  const tempo = new Map<string, { horas: Hora[]; dias: ReturnType<typeof lerDias> }>();
  for (const t of talhoes) {
    const r = await fetch(urlPrevisao(t.lat, t.lon, { diasPassados: 92, diasPrevisao: 1 }));
    if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
    const j = await r.json();
    tempo.set(t.id, { horas: lerHoras(j), dias: lerDias(j) });
  }

  // As aplicações do trigo (setembro, mais de 92 dias atrás) ficam como foram geradas com o tempo da época.
  const aplicacoesTrigo: Aplicacao[] = estado.aplicacoes
    .filter((a: Aplicacao) => a.talhaoId === 'demo-trigo')
    .map((a: Aplicacao) => ({ ...a, produto: a.produto.startsWith('Trigo: ') ? a.produto : `Trigo: ${a.produto.charAt(0).toLowerCase()}${a.produto.slice(1)}` }));

  // Capão: o trigo saiu; a soja espera o dia de plantar (o app mostra o "Planto ou espero?").
  const chuvaCapao = chuvaPorDia(tempo.get('demo-trigo')!.horas);
  let colheita: string | null = null;
  for (let d = '2026-10-26'; d <= '2026-11-08'; d = somarDias(d, 1)) {
    // Colhedora entra com dois dias secos seguidos (menos de 0,5 mm).
    if ((chuvaCapao.get(d) ?? 9) < 0.5 && (chuvaCapao.get(somarDias(d, -1)) ?? 9) < 0.5) {
      colheita = d;
      break;
    }
  }
  if (!colheita) throw new Error('sem dois dias secos para a colheita do trigo');
  Object.assign(capao, { nome: 'Lavoura do Capão', cultura: 'soja', dataPlantio: null, zarc: ZARC_SOJA });

  // Sanga: plantio no primeiro dia de meados de novembro em que o próprio app diria "Pode plantar"
  // (os dias seguintes, que aconteceram de verdade, fazem o papel da previsão).
  const { horas: horasSanga, dias: diasSanga } = tempo.get('demo-soja')!;
  const chuvaSanga = chuvaPorDia(horasSanga);
  let plantio: string | null = null;
  for (let d = '2026-11-12'; d <= '2026-11-25'; d = somarDias(d, 1)) {
    const decisao = decidirPlantio({ horas: horasSanga, dias: diasSanga, hoje: d, solo: sanga.solo, zarc: ZARC_SOJA, tSoloMinima: CULTURAS.soja.tSoloMinima });
    if (decisao.status === 'bom' && (chuvaSanga.get(d) ?? 9) < 1) {
      plantio = d;
      break;
    }
  }
  if (!plantio) throw new Error('nenhum dia "Pode plantar" para a soja da Sanga');
  Object.assign(sanga, { nome: 'Lavoura da Sanga', cultura: 'soja', dataPlantio: plantio, zarc: ZARC_SOJA });

  // Sem marca nem dose: é exemplo. Um pulverizador só: uma aplicação por dia. Uma dessecação só: de 20/10 ao
  // plantio o satélite mostra solo nu, sem rebrote que pedisse a segunda.
  const PLANOS: Plano[] = [
    { talhao: 'demo-soja', tipo: 'herbicida', produto: 'Dessecação da aveia (cobertura)', de: '2026-09-22', ate: '2026-10-08' },
  ];
  const aplicacoes: Aplicacao[] = [...aplicacoesTrigo];
  const diasUsados = new Set(aplicacoes.map((a) => a.quando.slice(0, 10)));
  for (const [n, p] of PLANOS.entries()) {
    const horas = tempo.get(p.talhao)!.horas;
    const talhao = talhoes.find((t) => t.id === p.talhao)!;
    let escolhida: { quando: string; condicoes: NonNullable<ReturnType<typeof condicoesNaHora>> } | null = null;
    for (const h of horas) {
      const data = h.hora.slice(0, 10);
      const hora = Number(h.hora.slice(11, 13));
      if (data < p.de || data > p.ate || hora < 7 || hora > 17 || diasUsados.has(data)) continue;
      const condicoes = condicoesNaHora(horas, h.hora, estado.limiares);
      // Hora boa para pulverizar e temperatura de trabalho (sem madrugada gelada nem calor forte).
      if (condicoes?.status === 'bom' && condicoes.temperatura >= 12 && condicoes.temperatura <= 28) {
        escolhida = { quando: `${h.hora.slice(0, 11)}${String(hora).padStart(2, '0')}:30`, condicoes };
        break;
      }
    }
    if (!escolhida) throw new Error(`sem hora boa para ${p.produto}`);
    diasUsados.add(escolhida.quando.slice(0, 10));
    aplicacoes.push({
      id: `demo-aplicacao-soja-${n + 1}`,
      talhaoId: p.talhao,
      quando: escolhida.quando,
      tipo: p.tipo,
      produto: p.produto,
      areaHa: talhao.areaHa,
      horasSemChuva: PRODUTOS[p.tipo].horasSemChuva,
      residualDias: PRODUTOS[p.tipo].residualDias,
      condicoes: escolhida.condicoes,
      ...(p.observacao ? { observacao: p.observacao } : {}),
    });
  }

  // Chuva anotada no pluviômetro (um só, na Sanga; o Capão fica a 800 m): dias com 5 mm ou mais, até ontem.
  const chuvas: { talhaoId: string; data: string; mm: number }[] = [];
  for (const [data, mm] of chuvaSanga) if (data >= '2026-09-25' && data < HOJE && mm >= 5) chuvas.push({ talhaoId: 'demo-soja', data, mm: Math.round(mm) });

  const eventos = [
    {
      id: 'demo-colheita-trigo',
      talhaoId: 'demo-trigo',
      data: colheita,
      tipo: 'outro',
      nota: 'Colheita do trigo terminada. A área fica para a soja.',
      fotos: [],
      registradaEm: `${colheita}T18:20`,
    },
  ];

  estado.talhaoSelecionado = 'demo-soja';
  estado.chuvas = chuvas.sort((a, b) => a.data.localeCompare(b.data));
  estado.aplicacoes = aplicacoes.sort((a, b) => a.quando.localeCompare(b.quando));
  estado.eventos = eventos;
  writeFileSync(ARQUIVO, `${JSON.stringify(estado, null, 2)}\n`);
  console.log(`colheita do trigo ${colheita}; plantio da soja na Sanga ${plantio}`);
  console.log(`chuvas ${chuvas.length}, aplicações ${aplicacoes.length}, ocorrências ${eventos.length}`);
  for (const a of estado.aplicacoes) console.log(a.quando, a.talhaoId, a.produto, JSON.stringify(a.condicoes));
  console.log(chuvas.map((c) => `${c.data}:${c.mm}`).join(' '));
}

principal().catch((e) => {
  console.error('falha:', e);
  process.exit(1);
});
