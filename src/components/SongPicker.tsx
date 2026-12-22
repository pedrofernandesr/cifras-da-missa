import { useMemo, useState } from 'react';
import { Modal } from './common';
import { IconSearch } from './Icons';
import type { Song } from '../db/types';
import { useLastUsed, useSongs } from '../db/hooks';
import { ddmm, matchesSearch, normalizeSearch } from '../lib/format';
import { normalizeKey } from '../lib/chords';

/** Escolha de música: busca na biblioteca, priorizando as que têm a tag do bloco. */
export function SongPicker({
  blocoNome,
  tag,
  setlistId,
  onPick,
  onClose,
}: {
  blocoNome: string;
  tag: string;
  setlistId?: string;
  onPick: (s: Song) => void;
  onClose: () => void;
}) {
  const songs = useSongs();
  const lastUsed = useLastUsed(setlistId);
  const [q, setQ] = useState('');
  const [soDoBloco, setSoDoBloco] = useState(false);
  const tagN = normalizeSearch(tag);

  const { sugeridas, outras } = useMemo(() => {
    const list = (songs ?? []).filter((s) => matchesSearch([s.titulo, s.autor, ...s.tags], q));
    const temTag = (s: Song) => s.tags.some((t) => normalizeSearch(t) === tagN);
    const cmp = (a: Song, b: Song) => a.titulo.localeCompare(b.titulo, 'pt-BR');
    return {
      sugeridas: list.filter(temTag).sort(cmp),
      outras: soDoBloco ? [] : list.filter((s) => !temTag(s)).sort(cmp),
    };
  }, [songs, q, tagN, soDoBloco]);

  const row = (s: Song) => {
    const uso = lastUsed?.get(s.id);
    return (
      <li key={s.id}>
        <button className="list-row" onClick={() => onPick(s)}>
          <span className="list-main">
            <strong>{s.titulo || '(sem título)'}</strong>
            {(s.autor || uso) && (
              <small>
                {s.autor}
                {s.autor && uso && ' · '}
                {uso && `usada em ${ddmm(uso)}`}
              </small>
            )}
          </span>
          <span className="key-badge">{normalizeKey(s.tomPadrao)}</span>
        </button>
      </li>
    );
  };

  return (
    <Modal title={`Escolher música · ${blocoNome}`} onClose={onClose} wide>
      <label htmlFor="song-picker-search" className="sr-only">
        Buscar música
      </label>
      <div className="search-wrap">
        <IconSearch size={18} className="search-icon" />
        <input
          id="song-picker-search"
          className="input search"
          type="search"
          placeholder="Buscar por título, autor ou tag..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
      </div>
      <label className="check">
        <input type="checkbox" checked={soDoBloco} onChange={(e) => setSoDoBloco(e.target.checked)} />
        Só músicas com a tag “{tag}”
      </label>
      {songs === undefined ? (
        <p className="muted">Carregando…</p>
      ) : (
        <>
          {sugeridas.length > 0 && (
            <>
              <h3 className="list-title">Sugeridas para {blocoNome}</h3>
              <ul className="list">{sugeridas.map(row)}</ul>
            </>
          )}
          {outras.length > 0 && (
            <>
              <h3 className="list-title">Outras músicas</h3>
              <ul className="list">{outras.map(row)}</ul>
            </>
          )}
          {!sugeridas.length && !outras.length && <p className="muted">Nenhuma música encontrada.</p>}
        </>
      )}
    </Modal>
  );
}
