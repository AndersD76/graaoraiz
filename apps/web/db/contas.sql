-- Contas do app Grão Raiz (cadastro, login e dados na nuvem).
-- Ficam no esquema "app", separadas das tabelas do sistema antigo (legado/web-v0) no mesmo banco.
-- Rode uma vez no banco (psql, console da Neon ou `node db/aplicar.mjs`); pode rodar de novo sem estragar nada.

create schema if not exists app;

create table if not exists app.conta (
  id            uuid        primary key default gen_random_uuid(),
  email         text        not null check (char_length(email) between 3 and 120),
  nome          text        not null check (char_length(nome) between 1 and 80),
  senha_hash    text        not null,
  -- Conta de demonstração: qualquer um entra, ninguém altera nem apaga os dados dela.
  demo          boolean     not null default false,
  criado_em     timestamptz not null default now(),
  constraint conta_email_unico unique (email)
);

-- O estado do app (talhões, chuvas, caderno, preferências) como o celular guarda, em JSON.
create table if not exists app.dados_conta (
  conta_id      uuid        primary key references app.conta (id) on delete cascade,
  estado        jsonb       not null,
  atualizado_em timestamptz not null default now()
);

comment on table app.conta is 'Produtores com conta no app. Apagada (com os dados) quando a pessoa exclui a conta no app.';
comment on table app.dados_conta is 'Cópia na nuvem do estado do app de cada conta.';

-- Recuperação de senha: um código de 6 números por conta, enviado por e-mail, vale 15 minutos.
create table if not exists app.recuperacao_senha (
  conta_id      uuid        primary key references app.conta (id) on delete cascade,
  codigo_hash   text        not null,
  expira_em     timestamptz not null,
  tentativas    integer     not null default 0,
  criado_em     timestamptz not null default now()
);

comment on table app.recuperacao_senha is 'Código de recuperação de senha em andamento (só o hash; apagado ao usar).';

-- Avaliações da versão de teste (página /avaliar, sem login). Contato só se a pessoa quiser resposta.
create table if not exists app.avaliacao (
  id            uuid        primary key default gen_random_uuid(),
  nota          smallint    not null check (nota between 1 and 5),
  indicaria     text        check (indicaria in ('sim', 'talvez', 'nao')),
  ajudou        text[]      not null default '{}',
  melhorar      text        check (char_length(melhorar) <= 2000),
  perfil        text        check (perfil in ('produtor', 'tecnico', 'cooperativa', 'outro')),
  cidade        text        check (char_length(cidade) <= 80),
  contato       text        check (char_length(contato) <= 120),
  origem        text        check (char_length(origem) <= 40),
  criado_em     timestamptz not null default now()
);

comment on table app.avaliacao is 'Opiniões de quem testou o app. Lidas no painel /avaliacoes (com chave).';

-- Classificados de máquinas e implementos usados. Quem anuncia aceita a comissão sobre a venda.
create table if not exists app.anuncio (
  id                  uuid          primary key default gen_random_uuid(),
  conta_id            uuid          not null references app.conta (id) on delete cascade,
  categoria           text          not null,
  titulo              text          not null check (char_length(titulo) between 5 and 80),
  marca               text          check (char_length(marca) <= 40),
  modelo              text          check (char_length(modelo) <= 60),
  ano                 smallint      check (ano between 1950 and 2100),
  horas               integer       check (horas between 0 and 200000),
  preco               numeric(12,2) not null check (preco > 0),
  municipio           text          not null check (char_length(municipio) between 2 and 80),
  uf                  char(2)       not null,
  descricao           text          check (char_length(descricao) <= 3000),
  whatsapp            text          check (whatsapp ~ '^[0-9]{10,13}$'),
  fotos               uuid[]        not null default '{}',
  situacao            text          not null default 'ativo' check (situacao in ('ativo', 'pausado', 'vendido', 'removido')),
  comissao_percentual numeric(5,2)  not null,
  aceite_termos_em    timestamptz   not null,
  criado_em           timestamptz   not null default now(),
  atualizado_em       timestamptz   not null default now(),
  vendido_em          timestamptz,
  valor_venda         numeric(12,2),
  comissao_valor      numeric(12,2),
  comissao_paga_em    timestamptz
);

-- Categorias aceitas (as mesmas de CATEGORIAS_MAQUINA em packages/clima/src/maquinas.ts). Recriada a cada
-- aplicação para valer também nos bancos que já tinham a lista antiga.
alter table app.anuncio drop constraint if exists anuncio_categoria_check;
alter table app.anuncio add constraint anuncio_categoria_check check (categoria in (
  'trator', 'colheitadeira', 'plantadeira', 'pulverizador', 'implemento', 'caminhao',
  'silo', 'secador', 'limpeza', 'classificador', 'transportador', 'tombador', 'coletor', 'balanca',
  'outro'
));

create index if not exists anuncio_situacao_criado on app.anuncio (situacao, criado_em desc);
create index if not exists anuncio_conta on app.anuncio (conta_id);

-- Fotos dos anúncios em JPEG já reduzido no celular (até ~700 KB cada).
create table if not exists app.foto_anuncio (
  id            uuid        primary key default gen_random_uuid(),
  conta_id      uuid        not null references app.conta (id) on delete cascade,
  dados         bytea       not null,
  criado_em     timestamptz not null default now()
);

-- Quem pediu o WhatsApp de cada anúncio: base para cobrar a comissão de vendas feitas pelo app.
create table if not exists app.contato_anuncio (
  anuncio_id    uuid        not null references app.anuncio (id) on delete cascade,
  conta_id      uuid        not null references app.conta (id) on delete cascade,
  criado_em     timestamptz not null default now(),
  primary key (anuncio_id, conta_id)
);

-- Conversas dos classificados (desde 24/11/2026 o contato é só pelo app, sem WhatsApp): uma por anúncio e
-- comprador. "lida_*_em" marca até quando cada lado leu; "email_*_em", o último e-mail de aviso (no máximo um
-- a cada poucas horas, só para quem não recebeu push).
create table if not exists app.conversa (
  id                  uuid        primary key default gen_random_uuid(),
  anuncio_id          uuid        not null references app.anuncio (id) on delete cascade,
  comprador_id        uuid        not null references app.conta (id) on delete cascade,
  vendedor_id         uuid        not null references app.conta (id) on delete cascade,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  lida_comprador_em   timestamptz not null default now(),
  lida_vendedor_em    timestamptz not null default now(),
  email_comprador_em  timestamptz,
  email_vendedor_em   timestamptz,
  unique (anuncio_id, comprador_id),
  check (comprador_id <> vendedor_id)
);
create index if not exists conversa_comprador on app.conversa (comprador_id, atualizado_em desc);
create index if not exists conversa_vendedor on app.conversa (vendedor_id, atualizado_em desc);

create table if not exists app.mensagem (
  id            bigserial   primary key,
  conversa_id   uuid        not null references app.conversa (id) on delete cascade,
  autor_id      uuid        not null references app.conta (id) on delete cascade,
  texto         text        not null check (char_length(texto) between 1 and 1000),
  criado_em     timestamptz not null default now()
);
create index if not exists mensagem_conversa on app.mensagem (conversa_id, id);

-- Onde avisar cada conta de mensagem nova: navegador (Web Push, com as chaves da inscrição) ou app (token Expo).
create table if not exists app.inscricao_push (
  endpoint      text        primary key check (char_length(endpoint) <= 1000),
  conta_id      uuid        not null references app.conta (id) on delete cascade,
  tipo          text        not null check (tipo in ('web', 'expo')),
  chaves        jsonb,
  criado_em     timestamptz not null default now()
);
create index if not exists inscricao_push_conta on app.inscricao_push (conta_id);

-- O WhatsApp do vendedor deixou de ser pedido (a conversa é pelo app); anúncios antigos podem ter.
alter table app.anuncio alter column whatsapp drop not null;

-- E-mails automáticos de quem cria conta (desde 03/12/2026): boas-vindas e um lembrete do talhão, no máximo um de
-- cada, com descadastro em 1 clique (dicas_email_desligadas_em). Avisos de mensagem e de senha não dependem disso.
create table if not exists app.email_ciclo (
  conta_id    uuid        not null references app.conta (id) on delete cascade,
  tipo        text        not null check (tipo in ('boas_vindas', 'lembrete_talhao')),
  enviado_em  timestamptz not null default now(),
  primary key (conta_id, tipo)
);
alter table app.conta add column if not exists dicas_email_desligadas_em timestamptz;

-- Moderação (exigência da App Store e do Google Play para conteúdo de usuário): denúncia de anúncio ou de conversa,
-- revisada no painel em até 24 horas, e bloqueio entre contas (quem bloqueou não recebe mais mensagem da outra).
create table if not exists app.denuncia (
  id             bigserial   primary key,
  conta_id       uuid        not null references app.conta (id) on delete cascade,
  anuncio_id     uuid        references app.anuncio (id) on delete cascade,
  conversa_id    uuid        references app.conversa (id) on delete cascade,
  denunciado_id  uuid        references app.conta (id) on delete cascade,
  motivo         text        not null check (motivo in ('golpe', 'ofensivo', 'proibido', 'enganoso', 'spam', 'outro')),
  detalhe        text        check (char_length(detalhe) <= 500),
  situacao       text        not null default 'aberta' check (situacao in ('aberta', 'procedente', 'descartada')),
  criado_em      timestamptz not null default now(),
  resolvida_em   timestamptz,
  check (anuncio_id is not null or conversa_id is not null)
);
-- Uma denúncia aberta por pessoa e por anúncio (ou conversa): denunciar de novo só troca o motivo.
create unique index if not exists denuncia_aberta_anuncio on app.denuncia (conta_id, anuncio_id) where conversa_id is null and situacao = 'aberta';
create unique index if not exists denuncia_aberta_conversa on app.denuncia (conta_id, conversa_id) where conversa_id is not null and situacao = 'aberta';
create index if not exists denuncia_situacao on app.denuncia (situacao, criado_em);

create table if not exists app.bloqueio (
  conta_id      uuid        not null references app.conta (id) on delete cascade,
  bloqueado_id  uuid        not null references app.conta (id) on delete cascade,
  criado_em     timestamptz not null default now(),
  primary key (conta_id, bloqueado_id),
  check (conta_id <> bloqueado_id)
);

-- Conta suspensa pela moderação: não manda mensagem nem anuncia, e os anúncios dela saem do ar.
alter table app.conta add column if not exists suspensa_em timestamptz;

comment on table app.denuncia is 'Denúncias de anúncio ou de conversa, revisadas no painel /admin/denuncias.';
comment on table app.bloqueio is 'Quem bloqueou quem nas conversas dos classificados.';
comment on table app.conversa is 'Conversas entre comprador e vendedor de um anúncio, pelo app.';
comment on table app.mensagem is 'Mensagens das conversas dos classificados.';
comment on table app.inscricao_push is 'Inscrições de push (navegador ou app) para avisar de mensagem nova.';
comment on table app.anuncio is 'Anúncios de máquinas e implementos usados. Comissão sobre a venda aceita ao anunciar.';
comment on table app.foto_anuncio is 'Fotos dos anúncios (JPEG), servidas por /api/anuncios/fotos/<id>.';
comment on table app.contato_anuncio is 'Pedidos de contato com o vendedor (quem viu o WhatsApp de qual anúncio).';

-- Registro de cada venda com comissão: cópia que fica mesmo se o vendedor excluir a conta (prazo legal).
create table if not exists app.venda (
  anuncio_id          uuid          primary key,
  conta_id            uuid,
  titulo              text          not null,
  categoria           text          not null,
  valor_venda         numeric(12,2) not null,
  comissao_percentual numeric(5,2)  not null,
  comissao_valor      numeric(12,2) not null,
  vendedor_nome       text          not null,
  vendedor_email      text          not null,
  whatsapp            text,
  vendido_em          timestamptz   not null default now(),
  comissao_paga_em    timestamptz
);

alter table app.venda alter column whatsapp drop not null;

comment on table app.venda is 'Vendas marcadas nos classificados e a comissão devida. Sem ligação com a conta: sobrevive à exclusão dela.';

-- Telemetria local do funil (padrão do portfólio): migrável depois para um serviço central com INSERT ... SELECT.
create table if not exists app.evento (
  id            bigserial   primary key,
  nome          text        not null check (nome ~ '^[a-z]+(_[a-z]+)*$' and char_length(nome) <= 60),
  origem        text        not null check (origem in ('servidor', 'app', 'site')),
  conta_id      uuid        references app.conta (id) on delete set null,
  sessao        text        check (char_length(sessao) <= 64),
  pagina        text        check (char_length(pagina) <= 300),
  propriedades  jsonb       not null default '{}',
  criado_em     timestamptz not null default now()
);

create index if not exists evento_nome_data on app.evento (nome, criado_em desc);
create index if not exists evento_conta on app.evento (conta_id) where conta_id is not null;

comment on table app.evento is 'Eventos do funil (objeto_ação). Sem e-mail, senha ou WhatsApp nas propriedades.';

-- Atribuição do cadastro: primeiro e último toque (UTM, referrer, página de entrada).
alter table app.conta add column if not exists origem jsonb;

-- Painel administrativo (/admin): quem pode entrar e o registro do que cada administrador fez.
alter table app.conta add column if not exists admin boolean not null default false;

create table if not exists app.acao_admin (
  id          bigserial   primary key,
  admin_id    uuid        references app.conta (id) on delete set null,
  admin_nome  text        not null,
  acao        text        not null check (acao ~ '^[a-z]+(_[a-z]+)*$'),
  alvo        text,
  detalhes    jsonb       not null default '{}',
  criado_em   timestamptz not null default now()
);
create index if not exists acao_admin_criado on app.acao_admin (criado_em desc);

-- Contagem de visitas sem cookie (site e app no navegador). Mesmo bloco de lib/visitas.ts (DDL_VISITA), que o
-- servidor roda sozinho ao subir (instrumentation.ts) se a tabela faltar. O Prospecta lê só a contagem por dia.
create table if not exists app.visita (
  id            bigserial   primary key,
  sid           text        not null unique check (char_length(sid) between 8 and 64),
  inicio        timestamptz not null default now(),
  ultimo        timestamptz not null default now(),
  landing       text        not null default '' check (char_length(landing) <= 300),
  paginas       integer     not null default 1 check (paginas >= 0),
  canal         text        not null default 'direto' check (canal in ('busca', 'ia', 'social', 'direto', 'referencia')),
  ref_host      text        not null default '' check (char_length(ref_host) <= 120),
  utm_source    text        not null default '' check (char_length(utm_source) <= 100),
  utm_medium    text        not null default '' check (char_length(utm_medium) <= 100),
  utm_campaign  text        not null default '' check (char_length(utm_campaign) <= 150),
  interno       boolean     not null default false
);
create index if not exists visita_inicio on app.visita (inicio);
comment on table app.visita is 'Visitas sem cookie: uma linha por aba (sid aleatório do sessionStorage). Sem IP, user-agent nem conta.';
