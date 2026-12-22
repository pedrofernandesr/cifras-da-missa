import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSongs, useTags } from '../db/hooks';
import { repo } from '../db';
import { EmptyState, LoadingState } from '../components/common';
import { IconPlus, IconSearch } from '../components/Icons';
import { matchesSearch } from '../lib/format';
import { isSongPendente } from '../lib/display';
import { normalizeKey } from '../lib/chords';

export default function BibliotecaPage() {
  const songs = useSongs();
  const tags = useTags() ?? [];
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [tagFiltro, setTagFiltro] = useState<string>('');

  const filtradas = useMemo(() => {
    const lista = (songs ?? []).filter((s) => {
      if (tagFiltro && !s.tags.includes(tagFiltro)) return false;
      return matchesSearch([s.titulo, s.autor, ...s.tags], q);
    });
    return lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
  }, [songs, q, tagFiltro]);

  const nova = async () => {
    const s = await repo.songs.create({
      titulo: 'Nova música',
      autor: '',
      tomPadrao: 'G',
      capo: 0,
      conteudo: 'G         D\n  Letra da música aqui',
      tags: tagFiltro ? [tagFiltro] : [],
      notas: '',
    });
    navigate(`/biblioteca/${s.id}`);
  };

  return (
    <main className="page">
      <header className="page-head">
        <h1>Biblioteca</h1>
        <button className="btn btn-primary btn-small" onClick={nova}>
          <IconPlus size={18} />
          Nova
        </button>
      </header>

      <label htmlFor="biblioteca-search" className="sr-only">
        Buscar na biblioteca
      </label>
      <div className="search-wrap">
        <IconSearch size={18} className="search-icon" />
        <input
          id="biblioteca-search"
          className="input search"
          type="search"
          placeholder="Buscar por título, autor ou tag..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="chips chips-scroll" role="tablist" aria-label="Filtrar por momento ou tempo">
        <button role="tab" aria-selected={!tagFiltro} className={`chip ${!tagFiltro ? 'sel' : ''}`} onClick={() => setTagFiltro('')}>
          Todas ({songs?.length ?? 0})
        </button>
        {tags.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tagFiltro === t.nome}
            className={`chip ${tagFiltro === t.nome ? 'sel' : ''}`}
            onClick={() => setTagFiltro(tagFiltro === t.nome ? '' : t.nome)}
          >
            {t.nome}
          </button>
        ))}
      </div>

      {songs === undefined ? (
        <LoadingState />
      ) : filtradas.length === 0 ? (
        <EmptyState>
          <p>Nenhuma música encontrada.</p>
          <div className="row row-wrap">
            <Link to="/importar" className="btn btn-primary">
              Importar cifra
            </Link>
            <button className="btn" onClick={nova}>
              Criar em branco
            </button>
          </div>
        </EmptyState>
      ) : (
        <ul className="song-list">
          {filtradas.map((s) => {
            const pendente = isSongPendente(s);
            const tagsVisiveis = s.tags.slice(0, 2);
            const tagsExtras = s.tags.length - tagsVisiveis.length;
            return (
              <li key={s.id} className="song-row">
                <Link to={`/biblioteca/${s.id}`} className="song-row-link">
                  <div className="song-main">
                    <div className="row row-wrap">
                      <span className="song-title">{s.titulo || '(sem título)'}</span>
                      {pendente && <span className="badge-pendente">Cifra pendente</span>}
                    </div>
                    {s.autor && <span className="song-meta">{s.autor}</span>}
                    {tagsVisiveis.length > 0 && (
                      <div className="mini-tags">
                        {tagsVisiveis.map((t) => (
                          <span key={t} className="mini-tag">
                            {t}
                          </span>
                        ))}
                        {tagsExtras > 0 && <span className="mini-tag">+{tagsExtras}</span>}
                      </div>
                    )}
                  </div>
                  <span className="key-badge" title={`Tom padrão: ${normalizeKey(s.tomPadrao)}${s.capo > 0 ? `, capo ${s.capo}` : ''}`}>
                    {normalizeKey(s.tomPadrao)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
