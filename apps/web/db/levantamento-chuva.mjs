// Levantamento da chuva acumulada no mês nos municípios produtores de grãos (IBGE PAM), por estado, para a
// página /dados/chuva-novembro-2026. Fonte: Open-Meteo (estimativa de modelos, CC BY 4.0) no centro de cada
// município. Uso (em apps/web): node --env-file=.env.local db/levantamento-chuva.mjs
// Com OPEN_METEO_API_KEY usa o plano pago; sem ela, o grátis, espaçando os pedidos (~600 por minuto).
import { writeFileSync } from 'node:fs';

import pg from 'pg';

const { Client } = pg;
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Defina DATABASE_URL.');
  process.exit(1);
}
const CHAVE = (process.env.OPEN_METEO_API_KEY ?? '').trim();
const INICIO = '2026-11-01';
const FIM = '2026-11-30';

const c = new Client({ connectionString: url });
await c.connect();
const municipios = (await c.query('select codigo, nome, uf, slug, lat, lon, area_graos_ha::float as area from app.municipio_agro where area_graos_ha > 0 order by codigo')).rows;
const publicados = new Set((await c.query(`select caminho from app.seo_pagina where status = 'publicada' and caminho like '/hora-de-pulverizar/%/%'`)).rows.map((r) => r.caminho));
await c.end();
console.log('municípios:', municipios.length, 'com página:', publicados.size, 'chave paga:', CHAVE ? 'sim' : 'não');

const resultados = [];
for (let i = 0; i < municipios.length; i += 100) {
  const lote = municipios.slice(i, i + 100);
  const params = new URLSearchParams({
    latitude: lote.map((m) => m.lat.toFixed(4)).join(','),
    longitude: lote.map((m) => m.lon.toFixed(4)).join(','),
    daily: 'precipitation_sum',
    start_date: INICIO,
    end_date: FIM,
    timezone: 'America/Sao_Paulo',
  });
  if (CHAVE) params.set('apikey', CHAVE);
  let resposta;
  for (let tentativa = 0; tentativa < 6; tentativa++) {
    const r = await fetch(`https://${CHAVE ? 'customer-api' : 'api'}.open-meteo.com/v1/forecast?${params}`);
    if (r.ok) {
      resposta = await r.json();
      break;
    }
    console.log('lote', i, 'status', r.status, (await r.text()).slice(0, 120));
    await new Promise((x) => setTimeout(x, 65000));
  }
  if (!resposta) throw new Error(`lote ${i} falhou`);
  const lista = Array.isArray(resposta) ? resposta : [resposta];
  lista.forEach((d, k) => {
    const valores = d.daily?.precipitation_sum ?? [];
    if (valores.length !== 30 || valores.some((v) => v === null)) return; // incompleto: fica de fora
    const m = lote[k];
    resultados.push({
      codigo: m.codigo,
      nome: m.nome,
      uf: m.uf,
      caminho: publicados.has(`/hora-de-pulverizar/${m.uf.toLowerCase()}/${m.slug}`) ? `/hora-de-pulverizar/${m.uf.toLowerCase()}/${m.slug}` : null,
      mm: Math.round(valores.reduce((s, v) => s + v, 0) * 10) / 10,
      dias: valores.filter((v) => v >= 1).length,
    });
  });
  process.stdout.write(`${Math.min(i + 100, municipios.length)} `);
  // Plano grátis: no máximo ~600 consultas por minuto (cada município conta uma).
  await new Promise((x) => setTimeout(x, 12000));
}
console.log('\ncom dado completo:', resultados.length);

const mediana = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (x) => Math.round(x * 10) / 10;
const porUf = {};
for (const r of resultados) (porUf[r.uf] ??= []).push(r);
const estados = Object.entries(porUf)
  .map(([uf, rs]) => {
    const ordenados = [...rs].sort((a, b) => b.mm - a.mm);
    return {
      uf,
      municipios: rs.length,
      media_mm: r1(rs.reduce((s, r) => s + r.mm, 0) / rs.length),
      mediana_mm: r1(mediana(rs.map((r) => r.mm))),
      dias_chuva_media: r1(rs.reduce((s, r) => s + r.dias, 0) / rs.length),
      maior: ordenados[0],
      menor: ordenados[ordenados.length - 1],
    };
  })
  .sort((a, b) => b.media_mm - a.media_mm);
const todos = resultados.map((r) => r.mm);
const saida = {
  titulo: 'Chuva acumulada em novembro de 2026 nos municípios produtores de grãos',
  periodo: { inicio: INICIO, fim: FIM },
  gerado_em: new Date().toISOString().slice(0, 10),
  fonte: 'Open-Meteo (estimativa de modelos meteorológicos, CC BY 4.0), no centro de cada município',
  universo: 'Municípios com área de grãos na Produção Agrícola Municipal (IBGE)',
  municipios: resultados.length,
  brasil: { media_mm: r1(todos.reduce((s, v) => s + v, 0) / todos.length), mediana_mm: r1(mediana(todos)), dias_chuva_media: r1(resultados.reduce((s, r) => s + r.dias, 0) / resultados.length) },
  estados,
};
writeFileSync(new URL('../data/levantamento-chuva-2026-11.json', import.meta.url), `${JSON.stringify(saida, null, 1)}\n`);
console.log('Brasil:', saida.brasil);
console.table(estados.map((e) => ({ uf: e.uf, n: e.municipios, media: e.media_mm, mediana: e.mediana_mm, dias: e.dias_chuva_media, maior: `${e.maior.nome} ${e.maior.mm}`, menor: `${e.menor.nome} ${e.menor.mm}` })));
