# Social Farm

Painel local, sem deploy e sem login, no Windows, no Mac e no Android com o mesmo código. Veja o README para o funcionamento.

## Configurar em um Mac novo

1. Confira o Node 24 ou mais novo e rode `pnpm install`.
2. Rode `pnpm configurar`. Sem terminal interativo, ele só mostra o primeiro item que falta e o comando. Peça a confirmação do usuário antes de instalar algo, rode o comando e repita até aparecer "Tudo pronto".
3. `codex login` abre o navegador e quem entra na conta é o usuário. Nunca peça senha, token ou chave no chat.
4. No iPhone, quem toca em Confiar, digita o código e liga o Modo de Desenvolvedor é o usuário. `iph doctor` devolve em `checks[].user_action` o que falta fazer.
5. Rode `pnpm dev` e abra http://127.0.0.1:4477. Os passos 2 a 4 só são necessários para as sessões no iPhone.

## Regras do código

- Vite 8, React Router 8 (modo data), Hono, Tailwind 4, shadcn/ui, React Hook Form, Zod, `node:sqlite`. Não migre para Next.js. A documentação do React Router está em `node_modules/react-router/docs/`.
- Só o Node abre `src/server/`. Na tela, importe de lá apenas com `import type`; valor importado de lá quebra o navegador.
- Página nova: dados em `src/server/screens.ts`, rota em `src/server/app.ts` e em `src/router.tsx`. Use `Page` para o título da aba.
- Ação que não passa por `useActionForm` ou `useAction` precisa chamar `revalidate()` de `useRevalidator` para a tela se atualizar.
- `data/` guarda os dados reais do usuário e `outputs/`, as pesquisas dele. O repositório é público: nunca publique essas pastas nem use contas reais em testes e exemplos. Para testar, use outra pasta: `UGC_DATA_DIR=/tmp/ugc-teste`.
- shadcn/ui no estilo `base-nova`, sobre Base UI: use `render={<X />}` no lugar de `asChild`. Para trazer um componente ou bloco: `yes n | pnpm shadcn add <nome>`. Nunca use `--overwrite`: arquivos de `src/components/ui/` têm ajustes locais, e blocos com barra lateral trazem outro `app-sidebar.tsx`.
- Formulários: esquema em `src/schemas/`, com as mensagens em português; tela com `useActionForm`, `DialogForm` e os campos de `src/components/form/`; ação em `src/server/actions.ts` com `validate(esquema, dados)`, repetida em `src/lib/actions.ts`. Erro que só o servidor acha: `failure('mensagem', 'campo')`. Não valide à mão no componente nem na ação.
- Teste de tela: a primeira linha é `// @vitest-environment jsdom`, a segunda `import '@/test/dom'`. Desenhe com `renderAt`. Se usar o banco, defina `UGC_DATA_DIR` com uma pasta temporária antes de importar `@/server/store` e chame `connectPanelServer()` para as ações chegarem ao servidor.
- `src/server/store.ts` é o único arquivo com SQL. `src/lib/metrics.ts` tem só funções puras.
- O TikTok responde 429 com muitas leituras seguidas. Não aumente a concorrência nem os limites de `src/server/sync.ts` sem testar com uma conta de mais de 150 vídeos.
- Mudança de esquema: `CREATE TABLE IF NOT EXISTS` não altera tabelas existentes; acrescente no fim de `MIGRATIONS` em `src/server/schema.ts`, aumente `SCHEMA_VERSION` em `android/app/src/main/java/com/yuritorres/socialfarm/BackupDatabase.java`, copie `data/ugc.db` antes e reinicie o painel (a conexão fica aberta entre recarregamentos).
- Android: as telas são as mesmas. `vite.config.android.ts` troca por `src/android/` só o que depende do Mac. Em `store.ts`, `actions.ts`, `screens.ts` e no que eles importam, não use módulos do Node: esses arquivos também rodam no celular. Texto ou recurso que muda entre os dois vai em `src/lib/edition.ts` e `src/android/edition.ts`. Rota nova em `app.ts` precisa entrar em `src/android/server.ts`. Depois de mudar o que os dois usam, rode `pnpm android:tela`.
- Windows: o painel não pode depender do shell nem de programa do macOS. O que for só do Mac fica atrás de `process.platform`, como em `src/server/media.ts`, ou de `phoneSupported`. Caminho em padrão do Vite passa por `normalizePath`. O GitHub Actions roda os testes e `scripts/testar-painel.mjs` em um Windows a cada pull request.
- Fila do iPhone: roda em `scripts/iphone-worker.mjs`, um processo solto que abre `src/server/` direto pelo Node, sem o Vite. Nesses módulos, não use `import.meta.env`, `enum` nem import de pasta. Editar a fila só vale para a próxima execução ou retomada. Já a ponte (`scripts/iphone-session.mjs` e o que ela importa) é recarregada a cada tentativa: com a fila ativa, teste numa cópia e troque os arquivos prontos. Não rode `iph doctor` nem `iph setup` com a fila ativa: eles enviam gestos ao iPhone.
- Aquecimento: a regra está em `src/lib/warmup.ts`. Depois de aquecer uma conta, registre em `POST /api/aquecimentos` (exemplo em `docs/iphone.md`) só o que foi de fato feito, com avisos do TikTok.
