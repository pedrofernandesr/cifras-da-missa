import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSettings, useSong } from '../db/hooks';
import { repo } from '../db';
import type { Song } from '../db/types';
import { AutoField, KeySelect, LoadingState, Stepper } from '../components/common';
import { IconChevronLeft, IconExternal } from '../components/Icons';
import { TagPicker } from '../components/TagPicker';
import { ChordSheet } from '../components/ChordSheet';
import { normalizeChordSheet } from '../lib/chordsheet';
import { displayInfo, isSongPendente } from '../lib/display';
import { transposeKey } from '../lib/chords';
import { isUrl } from '../lib/format';
import { toast } from '../lib/ui';

export default function EditorMusicaPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const song = useSong(id);
  const settings = useSettings();
  const [aba, setAba] = useState<'editar' | 'ver'>('editar');
  const [tomTeste, setTomTeste] = useState<string>('');

  if (song === undefined)
    return (
      <main className="page">
        <LoadingState />
      </main>
    );
  if (!song) {
    return (
      <main className="page">
        <p>Música não encontrada.</p>
        <Link to="/biblioteca" className="btn">
          Voltar para a biblioteca
        </Link>
      </main>
    );
  }

  const upd = (patch: Partial<Song>) => repo.songs.update(song.id, patch);

  const excluir = async () => {
    const usos = await repo.songs.usageCount(song.id);
    const msg = usos
      ? `Excluir “${song.titulo}”? Ela também será removida de ${usos} ${usos === 1 ? 'repertório' : 'repertórios'}.`
      : `Excluir “${song.titulo}” da biblioteca?`;
    if (!confirm(msg)) return;
    await repo.songs.remove(song.id);
    toast('Música excluída');
    navigate('/biblioteca');
  };

  const info = displayInfo(song, tomTeste || song.tomPadrao, song.capo);

  return (
    <main className="page">
      <header className="page-head">
        <Link to="/biblioteca" className="btn btn-ghost btn-icon" aria-label="Voltar">
          <IconChevronLeft size={22} />
        </Link>
        <h1 className="grow-title">Editar música</h1>
        <button className="btn btn-danger-ghost" onClick={excluir}>
          Excluir
        </button>
      </header>

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={aba === 'editar'} className={`tab ${aba === 'editar' ? 'active' : ''}`} onClick={() => setAba('editar')}>
          Editar
        </button>
        <button role="tab" aria-selected={aba === 'ver'} className={`tab ${aba === 'ver' ? 'active' : ''}`} onClick={() => setAba('ver')}>
          Visualizar
        </button>
      </div>

      {aba === 'editar' ? (
        <div className="stack">
          <section className="card stack">
            <label className="field">
              <span>Título</span>
              <AutoField value={song.titulo} onSave={(titulo) => upd({ titulo })} placeholder="Título da música" />
            </label>
            <label className="field">
              <span>Autor / ministério</span>
              <AutoField value={song.autor} onSave={(autor) => upd({ autor })} placeholder="Opcional" />
            </label>
            <div className="row row-wrap">
              <KeySelect label="Tom padrão" value={song.tomPadrao} onChange={(tomPadrao) => upd({ tomPadrao })} />
              <Stepper label="Capo" value={song.capo} onChange={(capo) => upd({ capo })} format={(v) => (v ? `${v}ª casa` : 'sem')} />
            </div>
            {song.capo > 0 && (
              <p className="muted small">
                Soa em <b>{song.tomPadrao}</b> · formas de <b>{transposeKey(song.tomPadrao, -song.capo)}</b>
              </p>
            )}
            <label className="field">
              <span>Notas fixas</span>
              <AutoField value={song.notas} onSave={(notas) => upd({ notas })} placeholder="Aparecem no topo do slide" />
            </label>
          </section>

          <section className="card stack">
            <div className="row-between">
              <div className="row">
                <strong>Cifra</strong>
                {isSongPendente(song) && <span className="badge-pendente">Cifra pendente</span>}
              </div>
              <div className="row">
                <Link className="btn btn-small" to={`/importar?songId=${song.id}&returnTo=${encodeURIComponent(`/biblioteca/${song.id}`)}`}>
                  Colar
                </Link>
                <button
                  type="button"
                  className="btn btn-small"
                  title="Converte [C] em acordes sobre a letra e ajusta espaços"
                  onClick={() => {
                    const norm = normalizeChordSheet(song.conteudo);
                    upd({ conteudo: norm, cifraPendente: !norm.trim() });
                    toast('Cifra normalizada');
                  }}
                >
                  Normalizar
                </button>
              </div>
            </div>
            <AutoField
              multiline
              rows={16}
              className="mono-textarea"
              value={song.conteudo}
              onSave={(conteudo) => upd({ conteudo, cifraPendente: !conteudo.trim() })}
              onBlurExtra={(v) => {
                if (/\[[A-G][#b]?[^\]]*\]/.test(v)) {
                  const norm = normalizeChordSheet(v);
                  upd({ conteudo: norm, cifraPendente: !norm.trim() });
                }
              }}
              spellCheck={false}
              aria-label="Texto da cifra"
            />
          </section>

          <section className="card stack">
            <strong>Tags</strong>
            <TagPicker value={song.tags} onChange={(tags) => upd({ tags })} />
          </section>

          <section className="card stack">
            <label className="field">
              <span>Link da fonte</span>
              <AutoField type="url" inputMode="url" value={song.fonteUrl ?? ''} onSave={(fonteUrl) => upd({ fonteUrl: fonteUrl.trim() || undefined })} placeholder="https://..." />
            </label>
            <label className="field">
              <span>Link de áudio ou vídeo</span>
              <AutoField type="url" inputMode="url" value={song.linkAudio ?? ''} onSave={(linkAudio) => upd({ linkAudio: linkAudio.trim() || undefined })} placeholder="https://..." />
            </label>
            <div className="row row-wrap">
              {isUrl(song.fonteUrl) && (
                <a className="btn" href={song.fonteUrl} target="_blank" rel="noopener noreferrer">
                  Abrir fonte
                  <IconExternal size={16} />
                </a>
              )}
              {isUrl(song.linkAudio) && (
                <a className="btn" href={song.linkAudio} target="_blank" rel="noopener noreferrer">
                  Abrir áudio
                  <IconExternal size={16} />
                </a>
              )}
            </div>
          </section>
        </div>
      ) : (
        <section className="card stack">
          <div className="row row-wrap">
            <KeySelect label="Testar no tom" value={info.soante} original={song.tomPadrao} onChange={setTomTeste} />
            {info.capo > 0 && (
              <span className="muted small">
                Capo {info.capo} · forma <b>{info.forma}</b>
              </span>
            )}
          </div>
          {song.notas && <div className="slide-notas">{song.notas}</div>}
          <ChordSheet text={info.texto} fontSize={song.fontSizePadrao ?? settings.fontSizePadrao} />
        </section>
      )}
    </main>
  );
}
