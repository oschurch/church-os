CREATE TYPE "public"."papel_equipe" AS ENUM('pastor', 'equipe');--> statement-breakpoint
CREATE TYPE "public"."situacao_pessoa" AS ENUM('visitante', 'frequentador', 'membro');--> statement-breakpoint
CREATE TYPE "public"."status_encontro" AS ENUM('aberta', 'fechada', 'nao_feita');--> statement-breakpoint
CREATE TABLE "contatos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"pessoa_id" uuid NOT NULL,
	"feito_por" uuid NOT NULL,
	"canal" text DEFAULT 'whatsapp' NOT NULL,
	"feito_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "convites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"email" text NOT NULL,
	"papel" "papel_equipe" NOT NULL,
	"token_hash" text NOT NULL,
	"criado_por" uuid NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"aceito_em" timestamp with time zone,
	"aceito_por" uuid,
	"revogado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encontros" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"tipo_id" uuid NOT NULL,
	"data" date NOT NULL,
	"status" "status_encontro" DEFAULT 'aberta' NOT NULL,
	"total_contado" integer,
	"fechada_por" uuid,
	"fechada_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "equipe" (
	"igreja_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"papel" "papel_equipe" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipe_igreja_id_usuario_id_pk" PRIMARY KEY("igreja_id","usuario_id")
);
--> statement-breakpoint
CREATE TABLE "familias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "historico_situacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"pessoa_id" uuid NOT NULL,
	"de" "situacao_pessoa",
	"para" "situacao_pessoa" NOT NULL,
	"mudado_por" uuid NOT NULL,
	"mudado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "igrejas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"cidade" text,
	"fuso" text DEFAULT 'America/Sao_Paulo' NOT NULL,
	"criada_por" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "importacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"origem" text NOT NULL,
	"arquivo_nome" text,
	"total" integer NOT NULL,
	"importadas" integer NOT NULL,
	"com_problema" integer DEFAULT 0 NOT NULL,
	"feita_por" uuid NOT NULL,
	"feita_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "links_chamada" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"criado_por" uuid NOT NULL,
	"revogado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pessoas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"familia_id" uuid,
	"nome" text NOT NULL,
	"apelido" text,
	"whatsapp" text,
	"aniversario_dia" smallint,
	"aniversario_mes" smallint,
	"aniversario_ano" smallint,
	"situacao" "situacao_pessoa" DEFAULT 'frequentador' NOT NULL,
	"membro_desde" text,
	"parentesco" text,
	"veio_com" text,
	"observacao" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "presencas" (
	"encontro_id" uuid NOT NULL,
	"pessoa_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"marcada_por" text NOT NULL,
	"marcada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "presencas_encontro_id_pessoa_id_pk" PRIMARY KEY("encontro_id","pessoa_id")
);
--> statement-breakpoint
CREATE TABLE "tipos_encontro" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"dia_semana" smallint NOT NULL,
	"horario" text NOT NULL,
	"conta_falta" boolean DEFAULT true NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contatos" ADD CONSTRAINT "contatos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contatos" ADD CONSTRAINT "contatos_pessoa_id_pessoas_id_fk" FOREIGN KEY ("pessoa_id") REFERENCES "public"."pessoas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convites" ADD CONSTRAINT "convites_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encontros" ADD CONSTRAINT "encontros_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encontros" ADD CONSTRAINT "encontros_tipo_id_tipos_encontro_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_encontro"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipe" ADD CONSTRAINT "equipe_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "familias" ADD CONSTRAINT "familias_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historico_situacao" ADD CONSTRAINT "historico_situacao_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historico_situacao" ADD CONSTRAINT "historico_situacao_pessoa_id_pessoas_id_fk" FOREIGN KEY ("pessoa_id") REFERENCES "public"."pessoas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "importacoes" ADD CONSTRAINT "importacoes_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "links_chamada" ADD CONSTRAINT "links_chamada_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pessoas" ADD CONSTRAINT "pessoas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pessoas" ADD CONSTRAINT "pessoas_familia_id_familias_id_fk" FOREIGN KEY ("familia_id") REFERENCES "public"."familias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_encontro_id_encontros_id_fk" FOREIGN KEY ("encontro_id") REFERENCES "public"."encontros"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_pessoa_id_pessoas_id_fk" FOREIGN KEY ("pessoa_id") REFERENCES "public"."pessoas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "presencas" ADD CONSTRAINT "presencas_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tipos_encontro" ADD CONSTRAINT "tipos_encontro_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "convites_token_idx" ON "convites" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "convites_igreja_idx" ON "convites" USING btree ("igreja_id");--> statement-breakpoint
CREATE UNIQUE INDEX "encontros_tipo_data_idx" ON "encontros" USING btree ("tipo_id","data");--> statement-breakpoint
CREATE INDEX "encontros_igreja_idx" ON "encontros" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "equipe_usuario_idx" ON "equipe" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "familias_igreja_idx" ON "familias" USING btree ("igreja_id");--> statement-breakpoint
CREATE UNIQUE INDEX "links_chamada_token_idx" ON "links_chamada" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "pessoas_igreja_idx" ON "pessoas" USING btree ("igreja_id");--> statement-breakpoint
CREATE INDEX "pessoas_familia_idx" ON "pessoas" USING btree ("familia_id");--> statement-breakpoint
CREATE INDEX "presencas_pessoa_idx" ON "presencas" USING btree ("pessoa_id");