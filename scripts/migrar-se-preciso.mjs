// Roda as migrações do banco no build da Vercel, mas só onde deve:
// - produção (branch main)          -> banco "main" do Neon
// - homologação (branch develop)    -> banco "hml" do Neon
// Previews de outros branches NÃO migram (usam o banco "dev", migrado à mão com `pnpm db:migrate`).
import { execSync } from "node:child_process";

const ambiente = process.env.VERCEL_ENV;
const branch = process.env.VERCEL_GIT_COMMIT_REF;
const deveMigrar = process.env.RUN_MIGRATIONS === "1" || ambiente === "production" || branch === "develop";

if (!deveMigrar) {
  console.log(`[migrações] pulando (ambiente=${ambiente}, branch=${branch})`);
} else {
  console.log(`[migrações] aplicando (ambiente=${ambiente}, branch=${branch})`);
  execSync("pnpm drizzle-kit migrate", { stdio: "inherit" });
}
