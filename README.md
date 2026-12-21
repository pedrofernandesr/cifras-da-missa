# Cifras da Missa

PWA mobile-first e 100% offline para montar o repertório da missa e tocar cifras arrastando para o lado como fotos — uma música por tela, já no tom combinado no ensaio.

## Como rodar

Pré-requisito: **Node.js 20+**.

```bash
npm install
npm run dev
```

Abra o endereço mostrado no terminal (ex.: `http://localhost:5173`). Com `--host` ativo por padrão, também é exibido o endereço da rede local (`http://192.168.x.x:5173`) para abrir direto no celular conectado ao mesmo Wi-Fi.

Outros comandos:

```bash
npm test          # roda os testes unitários (Vitest) do parser e transposição
npm run build     # gera o build de produção + service worker em dist/
npm run preview   # serve o build de produção localmente
```

## Como instalar no celular

> Para instalar como PWA (e para a tela continuar acesa via Wake Lock), o navegador exige **HTTPS** (ou `localhost`). Para usar no celular fora de casa, publique a pasta `dist/` em qualquer hospedagem estática gratuita com HTTPS (Cloudflare Pages, Netlify, Vercel, GitHub Pages).

- **Android (Chrome)**: abra o endereço do app → menu `⋮` → **Instalar aplicativo** (ou **Adicionar à tela inicial**). Depois de instalado, o app também aparece no menu **Compartilhar** do Android para receber texto de cifras de outros apps.
- **iPhone / iPad (Safari)**: abra o endereço do app → botão **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início**. *(No iOS o atalho de compartilhar texto de outros apps para o PWA não é suportado pelo sistema; lá o caminho é copiar o texto e colar na aba **Importar**.)*

Depois da primeira abertura, o aplicativo funciona **100% offline**.

## Como fazer backup

Todos os dados ficam salvos **apenas no aparelho** (IndexedDB via Dexie). Para não perder seu repertório ao trocar de celular ou limpar o navegador:

1. Toque na aba **Ajustes** (`⚙`).
2. Em **Backup e restauração (JSON)**, toque em **Exportar backup (JSON)**.
3. Guarde o arquivo `.json` gerado no Google Drive, WhatsApp, e-mail ou computador.
4. Para restaurar (ou levar para outro aparelho), escolha **Mesclar** ou **Substituir tudo** e toque em **Importar backup (JSON)**.

## Estrutura do código

- `src/db/` — Dexie (`db.ts`), tipos (`types.ts`), contratos da camada de repositório (`repository.ts`), implementação local (`dexieRepository.ts`), hooks reativos (`hooks.ts`) e dados iniciais (`seed.ts`). As telas falam apenas com a interface `repo` (`src/db/index.ts`), permitindo plugar sincronização futura sem reescrever a UI.
- `src/lib/` — Parser e transposição de acordes (`chords.ts`) e de cifras completas (`chordsheet.ts`), cálculo de tom soante/capo e texto para WhatsApp (`display.ts`), formatação (`format.ts`) e testes unitários em `src/lib/__tests__/`.
- `src/components/` — `ChordSheet` (cifra monoespaçada com acordes alinhados), `SongPicker`, `TagPicker`, `ShareSheet`, `Sortable` (drag-and-drop), `BottomNav` e controles comuns.
- `src/pages/` — `RepertoriosPage`, `EditorRepertorioPage`, `ExecucaoPage` (carrossel Embla + Wake Lock + rolagem automática + pedal/teclado), `BibliotecaPage`, `EditorMusicaPage`, `ImportarPage` e `ConfigPage`, além de `ImprimirPage` (exportação em PDF/impressão).
