import { readFileSync } from 'node:fs';

import { MOTIVOS_DENUNCIA } from '@graoraiz/clima';
import { describe, expect, it } from 'vitest';

import { esquemaMensagem } from './conversas';
import { esquemaDenuncia, MENSAGEM_OFENSIVA, normalizarTexto, textoOfensivo } from './moderacao';

describe('filtro de texto ofensivo', () => {
  it('barra insulto, termo sexual e preconceito, mesmo com acento, número ou letra repetida', () => {
    for (const t of ['Seu filho da puta', 'vai tomar no cu', 'ARROMBADO', 'seu put4', 'puuuta', 'Cuzão', 'seu v1ado', 'foda-se', 'retardado']) {
      expect(textoOfensivo(t), t).toBe(true);
    }
  });

  it('deixa passar palavra do campo e nome de lugar que só parece', () => {
    for (const t of [
      'Milho crioulo, semente crioula',
      'Vi um veado na lavoura',
      'Disputa de preço, boa reputação',
      'Entrego em Putinga/RS e Cornélio Procópio/PR',
      'Cuidado com o custo do frete',
      'Plantadeira 4x4, 1.200 h, R$ 150.000',
      'Porra, que trator bom',
    ]) {
      expect(textoOfensivo(t), t).toBe(false);
    }
  });

  it('confere vários campos de uma vez e ignora os vazios', () => {
    expect(textoOfensivo('Trator John Deere', null, undefined, 'seu corno')).toBe(true);
    expect(textoOfensivo('Trator John Deere', null, undefined, '')).toBe(false);
  });

  it('normaliza acento, maiúscula, número e letra repetida', () => {
    expect(normalizarTexto('Ãrrrombado!! 123')).toBe('arombado i e');
  });
});

describe('mensagem e denúncia', () => {
  it('a mensagem ofensiva volta com o aviso para reescrever', () => {
    const r = esquemaMensagem.safeParse({ texto: 'vai se foder' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe(MENSAGEM_OFENSIVA);
    expect(esquemaMensagem.safeParse({ texto: 'A máquina ainda está à venda?' }).success).toBe(true);
  });

  it('a denúncia exige um motivo da lista e limita o detalhe', () => {
    expect(esquemaDenuncia.safeParse({ motivo: 'golpe' }).success).toBe(true);
    expect(esquemaDenuncia.safeParse({ motivo: 'golpe', detalhe: '   ' }).data?.detalhe).toBeNull();
    expect(esquemaDenuncia.safeParse({ motivo: 'qualquer' }).success).toBe(false);
    expect(esquemaDenuncia.safeParse({ motivo: 'outro', detalhe: 'x'.repeat(501) }).success).toBe(false);
  });

  it('o check do banco aceita exatamente os motivos do app', () => {
    const sql = readFileSync(new URL('../db/contas.sql', import.meta.url), 'utf8');
    const trecho = sql.match(/motivo\s+text\s+not null check \(motivo in \(([^)]*)\)\)/);
    expect(trecho).not.toBeNull();
    const doBanco = [...trecho![1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort();
    expect(doBanco).toEqual(MOTIVOS_DENUNCIA.map((m) => m.valor).sort());
  });
});
