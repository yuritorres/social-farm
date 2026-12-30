# Desenvolvimento

## Como o código está dividido

A tela é React com [Vite](https://vite.dev) e React Router. O servidor é Hono e roda dentro do próprio Vite, no mesmo processo e na mesma porta. Editar qualquer um dos dois lados atualiza o painel sem reiniciar.

| Pasta | O que tem |
| --- | --- |
| `src/pages/`, `src/components/` | Tela. Os endereços e o que cada um carrega ficam em `src/router.tsx` |
| `src/server/` | Banco, TikTok, arquivos e fila do iPhone. Só o Node abre estes arquivos |
| `src/lib/`, `src/schemas/` | Funções puras e regras que os dois lados usam |

- **Ler**: cada página busca os próprios dados em `/api/telas/…`, montados em `src/server/screens.ts`.
- **Gravar**: o componente chama a função de `src/lib/actions.ts`, que executa a de mesmo nome em `src/server/actions.ts`. Quando dá certo, a página busca os dados de novo.

O aplicativo Android usa essas mesmas pastas, com as trocas descritas em [Social Farm no Android](android.md).

## Interface e formulários

A interface usa [shadcn/ui](https://ui.shadcn.com). Os componentes ficam em `src/components/ui/` e as cores em `src/globals.css`. Para trazer outro componente ou um [bloco pronto](https://ui.shadcn.com/blocks):

```bash
pnpm shadcn add login-03
```

Responda `n` quando ele perguntar se deve substituir um arquivo, porque alguns componentes têm ajustes deste painel. Blocos com barra lateral, como o `dashboard-01`, são páginas inteiras: aproveite o conteúdo, já que a barra vem do `src/pages/layout.tsx`.

Os formulários usam React Hook Form e as regras são do Zod. Cada regra é escrita uma vez, em `src/schemas/`, com a mensagem que aparece embaixo do campo, e vale na tela e no servidor.

| Arquivo | O que valida |
| --- | --- |
| `persona.ts` | Persona nova, edição e fotos |
| `account.ts` | @ ou link do perfil |
| `warmup.ts` | Aquecimento registrado na tela ou pela API, e a regra de aquecimento |
| `iphone.ts` | Sessão no iPhone |

Para criar um formulário:

1. Escreva o esquema em `src/schemas/`.
2. Crie a ação em `src/server/actions.ts` e acrescente a linha dela em `src/lib/actions.ts`. Comece por `validate(esquema, dados)`. Se só o servidor puder achar o erro, devolva `failure('mensagem', 'campo')` e ele aparece no campo certo.
3. Monte a tela com `useActionForm`, `DialogForm` e os campos de `src/components/form/`. O exemplo mais curto está em `src/components/account-list.tsx`.

## Verificação

```bash
pnpm typecheck
pnpm test
pnpm build
pnpm android:tela
```

`node scripts/testar-painel.mjs` abre o painel com dados descartáveis e confere cadastro, foto e cópia. Encerre o painel antes, porque a porta é a mesma.

Para testar sem mexer nos seus dados, use outra pasta: `UGC_DATA_DIR=/tmp/ugc-teste pnpm dev`. No PowerShell do Windows: `$env:UGC_DATA_DIR="$env:TEMP\ugc-teste"; pnpm dev`.
