CREATE TABLE "cargos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"igreja_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"papel_sugerido" "papel_equipe",
	"ordem" smallint DEFAULT 100 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pessoa_cargos" (
	"pessoa_id" uuid NOT NULL,
	"cargo_id" uuid NOT NULL,
	"igreja_id" uuid NOT NULL,
	"desde" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pessoa_cargos_pessoa_id_cargo_id_pk" PRIMARY KEY("pessoa_id","cargo_id")
);
--> statement-breakpoint
ALTER TABLE "cargos" ALTER COLUMN "papel_sugerido" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "convites" ALTER COLUMN "papel" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "equipe" ALTER COLUMN "papel" SET DATA TYPE text;--> statement-breakpoint
-- O antigo papel "equipe" vira "lider"
UPDATE "equipe" SET "papel" = 'lider' WHERE "papel" = 'equipe';--> statement-breakpoint
UPDATE "convites" SET "papel" = 'lider' WHERE "papel" = 'equipe';--> statement-breakpoint
DROP TYPE "public"."papel_equipe";--> statement-breakpoint
CREATE TYPE "public"."papel_equipe" AS ENUM('pastor', 'ministerio', 'lider', 'administrativo', 'tesouraria');--> statement-breakpoint
ALTER TABLE "cargos" ALTER COLUMN "papel_sugerido" SET DATA TYPE "public"."papel_equipe" USING "papel_sugerido"::"public"."papel_equipe";--> statement-breakpoint
ALTER TABLE "convites" ALTER COLUMN "papel" SET DATA TYPE "public"."papel_equipe" USING "papel"::"public"."papel_equipe";--> statement-breakpoint
ALTER TABLE "equipe" ALTER COLUMN "papel" SET DATA TYPE "public"."papel_equipe" USING "papel"::"public"."papel_equipe";--> statement-breakpoint
ALTER TABLE "encontros" ADD COLUMN "ultima_marcacao_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cargos" ADD CONSTRAINT "cargos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pessoa_cargos" ADD CONSTRAINT "pessoa_cargos_pessoa_id_pessoas_id_fk" FOREIGN KEY ("pessoa_id") REFERENCES "public"."pessoas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pessoa_cargos" ADD CONSTRAINT "pessoa_cargos_cargo_id_cargos_id_fk" FOREIGN KEY ("cargo_id") REFERENCES "public"."cargos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pessoa_cargos" ADD CONSTRAINT "pessoa_cargos_igreja_id_igrejas_id_fk" FOREIGN KEY ("igreja_id") REFERENCES "public"."igrejas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cargos_igreja_nome_idx" ON "cargos" USING btree ("igreja_id","nome");--> statement-breakpoint
CREATE INDEX "pessoa_cargos_igreja_idx" ON "pessoa_cargos" USING btree ("igreja_id");--> statement-breakpoint
-- Cargos padrão para as igrejas que já existem
INSERT INTO "cargos" ("igreja_id", "nome", "papel_sugerido", "ordem")
SELECT i.id, c.nome, c.papel::"public"."papel_equipe", c.ordem FROM "igrejas" i
CROSS JOIN (VALUES ('Pastor', 'pastor', 1), ('Candidato ao ministério', 'ministerio', 2), ('Diácono', 'ministerio', 3), ('Tesoureiro(a)', 'tesouraria', 4), ('Delegado', 'administrativo', 5), ('Diretor de patrimônio', 'administrativo', 6), ('Líder de ecônomos', 'lider', 7), ('Ecônomo', 'lider', 8), ('Líder de jovens', 'lider', 9), ('Líder de adolescentes', 'lider', 10), ('Líder de crianças', 'lider', 11), ('Líder do grupo de louvor', 'lider', 12), ('Líder dos homens', 'lider', 13), ('Líder das mulheres', 'lider', 14)) AS c(nome, papel, ordem)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Busca sem acento e sem maiúsculas (sem depender da extensão unaccent)
CREATE OR REPLACE FUNCTION unaccent_simples(texto text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lower(translate(texto,
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn'))
$$;
