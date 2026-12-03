import { describe, expect, it } from 'vitest';

import { descadastroValido, linkDescadastro, mensagemCiclo, tokenDescadastro } from './ciclo-emails';

const ID = '67d819a1-f189-4412-87a4-4514c6c0681e';

describe('e-mails automáticos de quem cria conta', () => {
  it('boas-vindas com talhão leva à tela Hoje, sem talhão leva a marcar o talhão', () => {
    const com = mensagemCiclo('boas_vindas', { nome: 'Carlos Teste', talhao: 'Talhão da Sede', descadastro: 'https://x/d' });
    expect(com.assunto).toContain('Talhão da Sede');
    expect(com.texto).toContain('Olá, Carlos!');
    expect(com.texto).toContain('utm_campaign=boas-vindas');
    const sem = mensagemCiclo('boas_vindas', { nome: '', talhao: null, descadastro: 'https://x/d' });
    expect(sem.assunto).toBe('Falta um passo: marque o seu talhão');
    expect(sem.texto.startsWith('Olá!')).toBe(true);
    expect(mensagemCiclo('lembrete_talhao', { nome: 'Vera', talhao: null, descadastro: 'https://x/d' }).texto).toContain('utm_campaign=lembrete-talhao');
  });

  it('todo e-mail tem um link de ação, o descadastro e não pede resposta', () => {
    for (const tipo of ['boas_vindas', 'lembrete_talhao'] as const) {
      const m = mensagemCiclo(tipo, { nome: 'Ana', talhao: null, descadastro: 'https://x/sair' });
      expect(m.texto).toContain('https://x/sair');
      expect(m.texto).toContain('não precisa de resposta');
      expect(m.texto.match(/utm_source=email/g)?.length).toBe(1);
    }
  });

  it('o token do descadastro só vale para a própria conta', () => {
    const t = tokenDescadastro(ID);
    expect(descadastroValido(ID, t)).toBe(true);
    expect(descadastroValido('7accf362-9a98-4a23-a21a-6a4aec727784', t)).toBe(false);
    expect(descadastroValido(ID, `${t}x`)).toBe(false);
    expect(linkDescadastro(ID)).toContain(`c=${ID}&t=${t}`);
  });
});
