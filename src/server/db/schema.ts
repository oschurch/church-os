/**
 * Modelo de dados do Church OS.
 *
 * Regras:
 * - Toda tabela de dados da igreja tem `igreja_id`. Nenhuma consulta sai da camada `server/`
 *   sem filtrar por ele.
 * - Usuários e sessões ficam no schema `neon_auth` (gerenciado pelo Neon Auth). Aqui guardamos
 *   só o id do usuário (uuid), sem chave estrangeira, para não acoplar ao schema gerenciado.
 * - Ausência não é gravada: só a presença. Quem não veio é calculado.
 */
import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { PAPEIS } from "../permissoes";

const criadoEm = () => timestamp("criado_em", { withTimezone: true }).notNull().defaultNow();

/**
 * Papel de acesso no sistema (o que a pessoa pode fazer), diferente do cargo na igreja.
 * - pastor: tudo
 * - ministerio: candidato ao ministério e diácono, logo abaixo do pastor (pastoreio)
 * - lider: líderes em geral (jovens, louvor, ecônomos…)
 * - administrativo: delegado, diretor de patrimônio
 * - tesouraria: tesoureiro(a)
 * Permissões em src/server/permissoes.ts.
 */
export const papelEquipe = pgEnum("papel_equipe", PAPEIS);
export const situacaoPessoa = pgEnum("situacao_pessoa", ["visitante", "frequentador", "membro"]);
export const statusEncontro = pgEnum("status_encontro", ["aberta", "fechada", "nao_feita"]);

// ---------- Igreja e acesso ----------

export const igrejas = pgTable("igrejas", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  cidade: text("cidade"),
  fuso: text("fuso").notNull().default("America/Sao_Paulo"),
  criadaPor: uuid("criada_por").notNull(),
  criadoEm: criadoEm(),
});

export const equipe = pgTable(
  "equipe",
  {
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id").notNull(),
    papel: papelEquipe("papel").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [primaryKey({ columns: [t.igrejaId, t.usuarioId] }), index("equipe_usuario_idx").on(t.usuarioId)],
);

export const convites = pgTable(
  "convites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    papel: papelEquipe("papel").notNull(),
    tokenHash: text("token_hash").notNull(),
    criadoPor: uuid("criado_por").notNull(),
    expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
    aceitoEm: timestamp("aceito_em", { withTimezone: true }),
    aceitoPor: uuid("aceito_por"),
    revogadoEm: timestamp("revogado_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("convites_token_idx").on(t.tokenHash), index("convites_igreja_idx").on(t.igrejaId)],
);

export const linksChamada = pgTable(
  "links_chamada",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    criadoPor: uuid("criado_por").notNull(),
    revogadoEm: timestamp("revogado_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("links_chamada_token_idx").on(t.tokenHash)],
);

// ---------- Pessoas ----------

export const familias = pgTable(
  "familias",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [index("familias_igreja_idx").on(t.igrejaId)],
);

export const pessoas = pgTable(
  "pessoas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    familiaId: uuid("familia_id").references(() => familias.id, { onDelete: "set null" }),
    nome: text("nome").notNull(),
    apelido: text("apelido"),
    whatsapp: text("whatsapp"),
    aniversarioDia: smallint("aniversario_dia"),
    aniversarioMes: smallint("aniversario_mes"),
    aniversarioAno: smallint("aniversario_ano"),
    situacao: situacaoPessoa("situacao").notNull().default("frequentador"),
    membroDesde: text("membro_desde"),
    parentesco: text("parentesco"),
    veioCom: text("veio_com"),
    observacao: text("observacao"),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: criadoEm(),
  },
  (t) => [index("pessoas_igreja_idx").on(t.igrejaId), index("pessoas_familia_idx").on(t.familiaId)],
);

/**
 * Cargos e funções na igreja (pastor, presbítero, diácono, ecônomo, líder de louvor…).
 * Cada igreja tem a sua lista; começa com uma lista padrão e o pastor ajusta.
 * Cargo é diferente de papel no sistema (equipe.papel): cargo descreve a pessoa na igreja.
 */
export const cargos = pgTable(
  "cargos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
    // Papel de acesso sugerido ao convidar alguém com este cargo
    papelSugerido: papelEquipe("papel_sugerido"),
    ordem: smallint("ordem").notNull().default(100),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("cargos_igreja_nome_idx").on(t.igrejaId, t.nome)],
);

export const pessoaCargos = pgTable(
  "pessoa_cargos",
  {
    pessoaId: uuid("pessoa_id")
      .notNull()
      .references(() => pessoas.id, { onDelete: "cascade" }),
    cargoId: uuid("cargo_id")
      .notNull()
      .references(() => cargos.id, { onDelete: "cascade" }),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    desde: date("desde"),
    criadoEm: criadoEm(),
  },
  (t) => [primaryKey({ columns: [t.pessoaId, t.cargoId] }), index("pessoa_cargos_igreja_idx").on(t.igrejaId)],
);

export const historicoSituacao = pgTable("historico_situacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  igrejaId: uuid("igreja_id")
    .notNull()
    .references(() => igrejas.id, { onDelete: "cascade" }),
  pessoaId: uuid("pessoa_id")
    .notNull()
    .references(() => pessoas.id, { onDelete: "cascade" }),
  de: situacaoPessoa("de"),
  para: situacaoPessoa("para").notNull(),
  mudadoPor: uuid("mudado_por").notNull(),
  mudadoEm: timestamp("mudado_em", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Encontros e presença ----------

export const tiposEncontro = pgTable("tipos_encontro", {
  id: uuid("id").primaryKey().defaultRandom(),
  igrejaId: uuid("igreja_id")
    .notNull()
    .references(() => igrejas.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  diaSemana: smallint("dia_semana").notNull(), // 0 = domingo
  horario: text("horario").notNull(), // "18:00"
  contaFalta: boolean("conta_falta").notNull().default(true),
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: criadoEm(),
});

export const encontros = pgTable(
  "encontros",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    tipoId: uuid("tipo_id")
      .notNull()
      .references(() => tiposEncontro.id, { onDelete: "restrict" }),
    data: date("data").notNull(),
    status: statusEncontro("status").notNull().default("aberta"),
    totalContado: integer("total_contado"),
    // Última marcação feita por alguém (não conta a pré-marcação automática)
    ultimaMarcacaoEm: timestamp("ultima_marcacao_em", { withTimezone: true }),
    fechadaPor: uuid("fechada_por"),
    fechadaEm: timestamp("fechada_em", { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex("encontros_tipo_data_idx").on(t.tipoId, t.data), index("encontros_igreja_idx").on(t.igrejaId)],
);

export const presencas = pgTable(
  "presencas",
  {
    encontroId: uuid("encontro_id")
      .notNull()
      .references(() => encontros.id, { onDelete: "cascade" }),
    pessoaId: uuid("pessoa_id")
      .notNull()
      .references(() => pessoas.id, { onDelete: "cascade" }),
    igrejaId: uuid("igreja_id")
      .notNull()
      .references(() => igrejas.id, { onDelete: "cascade" }),
    // Quem marcou: usuário logado ou "link:<id do link da chamada>"
    marcadaPor: text("marcada_por").notNull(),
    marcadaEm: timestamp("marcada_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.encontroId, t.pessoaId] }), index("presencas_pessoa_idx").on(t.pessoaId)],
);

// ---------- Cuidado e registros ----------

export const contatos = pgTable("contatos", {
  id: uuid("id").primaryKey().defaultRandom(),
  igrejaId: uuid("igreja_id")
    .notNull()
    .references(() => igrejas.id, { onDelete: "cascade" }),
  pessoaId: uuid("pessoa_id")
    .notNull()
    .references(() => pessoas.id, { onDelete: "cascade" }),
  feitoPor: uuid("feito_por").notNull(),
  canal: text("canal").notNull().default("whatsapp"),
  feitoEm: timestamp("feito_em", { withTimezone: true }).notNull().defaultNow(),
});

export const importacoes = pgTable("importacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  igrejaId: uuid("igreja_id")
    .notNull()
    .references(() => igrejas.id, { onDelete: "cascade" }),
  origem: text("origem").notNull(), // "lista", "csv", "xlsx"
  arquivoNome: text("arquivo_nome"),
  total: integer("total").notNull(),
  importadas: integer("importadas").notNull(),
  comProblema: integer("com_problema").notNull().default(0),
  feitaPor: uuid("feita_por").notNull(),
  feitaEm: timestamp("feita_em", { withTimezone: true }).notNull().defaultNow(),
});
