# Adora

Biblioteca de ofertas com busca, Em alta, Ofertas, Anúncios, Funis, Aplicativos, SaaS, Calendário, Triagem, Bancada, Adora IA, Monitor, Minhas buscas e Recortes. Em português e inglês.

## Rodar no seu computador

Precisa do Node 24 ou mais novo.

```powershell
npm.cmd install
```

```powershell
npm.cmd run build
```

```powershell
npm.cmd start
```

Abra http://localhost:3210. **A primeira conta criada vira a administradora.** Os dados ficam na pasta `data`.

## Trocar os dados de demonstração

As ofertas que vêm no sistema são fictícias. Em **Administração** você pode apagá-las, cadastrar ofertas pelo formulário, importar um CSV ou buscar na API oficial da Meta.

Fora da União Europeia, a API da Meta só devolve anúncios sociais e políticos. Para ofertas do Brasil, use o agente, CSV ou cadastro manual.

## Agente de ofertas

Em **Administração > Agente**. Enquanto o servidor está no ar, ele roda a cada 15 minutos: busca 6 termos na página pública da Biblioteca de Anúncios, confere quantos anúncios cada página tem no ar e cria as ofertas com nicho, preço, funil, checkout e criativos. Uma vez por dia atualiza os números das que já entraram.

- Precisa do Google Chrome ou do Edge instalado. Para outro caminho, defina `CHROME_CAMINHO`.
- Lê sem login. Se a Meta pedir captcha ou login, ele para e só tenta de novo depois de 6 horas.
- Oferta excluída por você não volta.
- Marcas grandes e órgãos públicos ficam de fora. A lista está em `src/lib/garimpo.ts` (`MARCAS`).
- Se a página de vendas tem VSL, ela aparece na oferta. Vídeo aberto é guardado em `data/uploads` (para com menos de 20 GB livres); YouTube, Vimeo e afins tocam pelo player deles; vídeo protegido só abre na página original.
- Guarda até 12 criativos por oferta, com no máximo 5 vídeos. Com menos de 20 GB livres no disco, para de baixar vídeos.
- Os termos da Meta restringem coleta automatizada, e os criativos pertencem aos anunciantes. Avalie isso com o advogado antes de vender acesso.

## Ligar os serviços

Copie `.env.example` para `.env.local`, preencha e reinicie. Sem as chaves, o resto do sistema funciona.

| Serviço | Chaves | Sem elas |
|---|---|---|
| Pagamento | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | com `DEMO_PAGAMENTO=1`, o plano ativa sem cobrar |
| Adora IA | `ANTHROPIC_API_KEY` | a tela abre e avisa que está desligada |
| E-mail | `RESEND_API_KEY`, `EMAIL_REMETENTE` | as mensagens ficam em Administração > E-mails |
| Meta | `META_TOKEN` | a busca na Meta fica desligada |

No Stripe, crie um webhook para `SEU_SITE/api/stripe`.

## Antes de publicar

1. Preencha nome da empresa, CNPJ, endereço e e-mails em `src/lib/marca.ts`. Os preços também ficam lá.
2. Peça a um advogado para revisar Termos e Privacidade.
3. Em produção, apague `DEMO_PAGAMENTO` e `ACESSO_LIVRE` e defina `SITE_URL`, `ADMIN_EMAIL` e `CRON_SECRET`.
4. Chame `POST /api/diario` uma vez por dia com o cabeçalho `Authorization: Bearer SEU_CRON_SECRET`. É ele que atualiza os números e envia os alertas.

## Versão de teste na Vercel

O mesmo sistema roda na Vercel com uma cópia do banco, sem contas. Qualquer pessoa entra, ninguém é administrador e o que cada visitante guarda fica num cookie dele. Agente, coleta e administração continuam só no seu computador.

Para atualizar as ofertas de lá: `node nuvem/montar.cjs`, depois commit e push.

## Hospedar

O banco é um arquivo (SQLite), então use um servidor com disco permanente: uma VPS ou um serviço que aceite Docker com volume. Hospedagem serverless, como a Vercel, perde os dados.

```sh
docker build -t adora .
docker run -d -p 3210:3210 -v adora-dados:/dados --env-file .env.local adora
```

Faça cópia de segurança do volume `/dados`.

## Extensão do Chrome

A pasta `extensao` já está compactada em `public/extensao.zip`, que a tela Recortes oferece para baixar. Se mudar a pasta, gere o zip de novo:

```powershell
Compress-Archive -Path extensao -DestinationPath public/extensao.zip -Force
```
