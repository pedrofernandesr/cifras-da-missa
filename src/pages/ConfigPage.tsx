import { useRef, useState } from 'react';
import { repo } from '../db';
import { useBlocosModelo, useSettings } from '../db/hooks';
import { FONT_MAX, FONT_MIN, type BackupData, type BlocoModelo, type Tema } from '../db/types';
import { Stepper } from '../components/common';
import { DragHandle, SortableList } from '../components/Sortable';
import { downloadFile, toast } from '../lib/ui';
import { todayISO } from '../lib/format';

const TEMAS: { valor: Tema; nome: string; desc: string }[] = [
  { valor: 'escuro', nome: 'Escuro', desc: 'Ideal para igreja com pouca luz' },
  { valor: 'claro', nome: 'Claro', desc: 'Fundo claro para ambientes iluminados' },
  { valor: 'contraste', nome: 'Alto contraste', desc: 'Preto puro com acordes em amarelo vivo' },
];

export default function ConfigPage() {
  const settings = useSettings();
  const blocos = useBlocosModelo() ?? [];
  const [novoBloco, setNovoBloco] = useState('');
  const [modoImport, setModoImport] = useState<'mesclar' | 'substituir'>('mesclar');
  const fileRef = useRef<HTMLInputElement>(null);

  const exportar = async () => {
    const data = await repo.backup.exportAll();
    downloadFile(`cifras-da-missa-backup-${todayISO()}.json`, JSON.stringify(data, null, 2));
    await repo.settings.update({ ultimoBackup: Date.now() });
    toast('Backup exportado');
  };

  const importar = async (file: File) => {
    try {
      const texto = await file.text();
      const json = JSON.parse(texto) as BackupData;
      if (modoImport === 'substituir' && !confirm('Substituir TODOS os dados atuais pelos do arquivo de backup?')) return;
      const r = await repo.backup.importAll(json, modoImport);
      toast(`Backup importado: ${r.songs} músicas e ${r.setlists} repertórios`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro ao ler o arquivo de backup');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const criarBloco = async () => {
    const nome = novoBloco.trim();
    if (!nome) return;
    await repo.blocos.create(nome);
    setNovoBloco('');
    toast(`Bloco “${nome}” adicionado ao modelo`);
  };

  return (
    <main className="page">
      <header className="page-head">
        <h1>Configurações</h1>
      </header>

      <div className="alert" role="note">
        <strong>Seus dados ficam só neste aparelho.</strong> Faça backup periodicamente.
      </div>

      <section className="card stack">
        <h2>Aparência e leitura</h2>
        <div className="field">
          <span>Tema</span>
          <div className="stack">
            {TEMAS.map((t) => (
              <label key={t.valor} className={`radio-card ${settings.tema === t.valor ? 'sel' : ''}`}>
                <input
                  type="radio"
                  name="tema"
                  checked={settings.tema === t.valor}
                  onChange={() => repo.settings.update({ tema: t.valor })}
                />
                <div>
                  <strong>{t.nome}</strong>
                  <small>{t.desc}</small>
                </div>
              </label>
            ))}
          </div>
        </div>
        <Stepper
          label="Tamanho de fonte padrão"
          value={settings.fontSizePadrao}
          min={FONT_MIN}
          max={FONT_MAX}
          onChange={(fontSizePadrao) => repo.settings.update({ fontSizePadrao })}
          format={(v) => `${v} px`}
        />
        <p style={{ fontSize: settings.fontSizePadrao }} className="mono-preview">
          <b className="chord">G</b> <b className="chord">D/F#</b> <b className="chord">Em</b>
          <br />
          Exemplo de tamanho da cifra
        </p>
        <hr />
        <label className="field">
          <span>Manter tela acesa em primeiro plano</span>
          <select
            className="key-select"
            value={settings.tempoTelaAcesaMin}
            onChange={(e) => repo.settings.update({ tempoTelaAcesaMin: Number(e.target.value) })}
          >
            <option value={5}>Por 5 minutos sem tocar na tela (padrão)</option>
            <option value={10}>Por 10 minutos sem tocar na tela</option>
            <option value={0}>Sempre acesa enquanto o app estiver aberto</option>
          </select>
        </label>
        <hr />
        <label className="check">
          <input
            type="checkbox"
            checked={settings.usarRosa}
            onChange={(e) => repo.settings.update({ usarRosa: e.target.checked })}
          />
          <span>Usar rosa em Gaudete (3º Dom. do Advento) e Laetare (4º Dom. da Quaresma)</span>
        </label>
      </section>

      <section className="card stack">
        <h2>Backup e restauração (JSON)</h2>
        <p className="muted small">
          Exporta todas as músicas, repertórios, blocos e configurações em um arquivo JSON que você pode guardar no Google Drive, WhatsApp ou e-mail.
        </p>
        {settings.ultimoBackup && (
          <p className="muted small">Último backup neste aparelho: {new Date(settings.ultimoBackup).toLocaleString('pt-BR')}</p>
        )}
        <button className="btn btn-primary btn-block" onClick={exportar}>
          Exportar backup (JSON)
        </button>
        <hr />
        <div className="field">
          <span>Ao importar um backup:</span>
          <label className="check">
            <input type="radio" name="modoImport" checked={modoImport === 'mesclar'} onChange={() => setModoImport('mesclar')} />
            Mesclar com os dados atuais (recomendado)
          </label>
          <label className="check">
            <input type="radio" name="modoImport" checked={modoImport === 'substituir'} onChange={() => setModoImport('substituir')} />
            Substituir tudo pelos dados do arquivo
          </label>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => e.target.files?.[0] && importar(e.target.files[0])}
        />
        <button className="btn btn-block" onClick={() => fileRef.current?.click()}>
          Importar backup (JSON)
        </button>
      </section>

      <section className="card stack">
        <h2>Modelo da missa (novos repertórios)</h2>
        <p className="muted small">
          Ative, desative, reordene ou crie blocos personalizados. Novos repertórios nascem com os blocos marcados abaixo, nesta ordem.
        </p>
        <SortableList items={blocos} onReorder={(l: BlocoModelo[]) => repo.blocos.reorder(l.map((b) => b.id))}>
          {(b, handle) => (
            <div className="bloco-config-row">
              <DragHandle handle={handle} label={b.nome} />
              <label className="check grow">
                <input type="checkbox" checked={b.ativo} onChange={(e) => repo.blocos.update(b.id, { ativo: e.target.checked })} />
                <span>{b.nome}</span>
                {!b.padrao && <small className="muted">(personalizado)</small>}
              </label>
              {!b.padrao && (
                <button
                  className="btn btn-ghost btn-icon btn-small"
                  aria-label={`Excluir bloco ${b.nome}`}
                  onClick={() => confirm(`Excluir o bloco personalizado “${b.nome}”?`) && repo.blocos.remove(b.id)}
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </SortableList>
        <div className="row">
          <input
            className="input"
            placeholder="Novo bloco (ex.: Ação de graças)"
            value={novoBloco}
            onChange={(e) => setNovoBloco(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), criarBloco())}
            aria-label="Novo bloco"
          />
          <button className="btn" onClick={criarBloco} disabled={!novoBloco.trim()}>
            Criar
          </button>
        </div>
      </section>
    </main>
  );
}
