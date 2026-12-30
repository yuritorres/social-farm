# Social Farm no Android

O aplicativo usa o mesmo código do painel. Requer **Android 8 ou mais recente** e o **Android System WebView** atualizado pela Play Store.

## Gerar o instalador

Você precisa do Node.js 24, do pnpm, do **JDK 17 ou mais recente** e do [Android SDK](https://developer.android.com/studio), que vem com o Android Studio. Se o Gradle não achar o SDK, defina `ANDROID_HOME`.

```bash
pnpm install
pnpm android:apk
```

O instalador sai em `android/app/build/outputs/apk/debug/app-debug.apk`. Abra o arquivo no celular e autorize a instalação de aplicativos dessa origem.

> Cada computador assina o instalador com a própria chave. Se o Android recusar uma atualização por causa da assinatura, salve uma cópia, desinstale, instale de novo e restaure. Desinstalar apaga os dados.

## Levar os dados de um lado para o outro

A cópia é um `.zip` com o banco e as fotos, igual nos dois lados. Restaurar **troca** todos os dados pelos da cópia, sem juntar os dois históricos.

- **Do computador para o celular**: rode `pnpm copia`, envie o `.zip` ao celular e, no menu do aplicativo, toque em **Restaurar cópia**.
- **Do celular para o computador**: toque em **Salvar cópia de segurança**, leve o `.zip` ao computador, encerre o painel e rode `pnpm copia caminho/do/arquivo.zip`. Os dados de antes ficam em uma pasta `data-anterior-…`.

## Agendar postagens

1. Em **Postagens → Nova postagem**, escolha a conta, o vídeo, a legenda e o horário. Autorize as notificações quando o Android pedir.
2. Quando o aviso aparecer, toque nele e depois em **Publicar**. Confira se a conta aberta no TikTok ou no Instagram é a indicada: o aplicativo da rede publica na conta que estiver aberta nele.
3. Cole a legenda, publique e, de volta à Social Farm, toque em **Já publiquei**.

O aviso funciona com o aplicativo fechado e depois de reiniciar o celular. Alguns aparelhos seguram avisos para economizar bateria. Se atrasar, tire a Social Farm da economia de bateria nas configurações do Android.

O vídeo é copiado para o aplicativo e apagado depois que a postagem é marcada como publicada ou excluída. Ele não entra na cópia de segurança. No computador, a mesma tela serve para planejar conta, legenda e horário, e o vídeo é escolhido no celular.

> Para publicar o aplicativo na Play Store, o Google exige justificar a permissão `USE_EXACT_ALARM`.

## Como funciona por dentro

`vite.config.android.ts` compila as telas de `src/` e troca só os módulos que dependem do Mac pelos de `src/android/`. Uma mudança em tela, regra ou esquema vale para os dois.

| No Mac | No Android |
| --- | --- |
| `node:sqlite`, em `src/server/db.ts` | sql.js, em `src/android/db.ts`, gravado a cada ação |
| Rotas do Hono, em `src/server/app.ts` | `src/android/server.ts`, que atende os `fetch('/api/…')` da tela |
| Fotos com o `sips`, em `src/server/media.ts` | Canvas, em `src/android/media.ts`. HEIC só abre se o WebView aceitar |
| Leitura do TikTok e fila do iPhone | Não existem |
| Sem vídeo nem aviso, em `src/components/post-device.tsx` | `src/android/post-device.tsx` e `src/android/reminders.ts` |

A parte nativa fica em `android/`: `MainActivity.java` mostra a tela, `Storage.java` guarda os arquivos e `Reminders.java` avisa na hora de postar.
