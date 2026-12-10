/** Liga o botão "Entrar com Google". Fica desligado até configurarmos o cliente OAuth próprio no Google Cloud. */
export const loginGoogleLigado = process.env.NEXT_PUBLIC_LOGIN_GOOGLE === "1";
