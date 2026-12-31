/** Logo da Adora. A imagem já tem contorno escuro, então funciona em fundo claro e escuro. */
export const Logo = ({ altura = 36 }: { altura?: number }) => <img className="logo-c" src="/marca/logo.webp" alt="Adora" width={Math.round(altura * 2.922)} height={altura} style={{ height: altura, width: "auto" }} />;
/** Só o A, para o menu recolhido e espaços pequenos. */
export const Marca = ({ size = 34 }: { size?: number }) => <img className="logo-i" src="/marca/a.webp" alt="" width={size} height={size} />;
