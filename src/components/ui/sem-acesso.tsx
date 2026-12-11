import { EstadoVazio } from "./index";

export function SemAcessoArea({ area }: { area: string }) {
  return <EstadoVazio icone="🔒" titulo={`${area} não faz parte do seu acesso`} descricao="Se você precisa usar esta parte, fale com o pastor para ajustar o seu papel." />;
}
