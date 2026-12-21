import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLastUsed, useSongs, useTags } from '../db/hooks';
import { repo } from '../db';
import { EmptyState } from '../components/common';
import { ddmm, matchesSearch } from '../lib/format';
import { isSongPendente } from '../lib/display';
import { normalizeKey } from '../lib/chords';
import { toast } from '../lib/ui';

export default function BibliotecaPage() {
  const songs = useSongs();
  const tags = useTags() ?? [];
  const lastUsed = useLastUsed();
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

  const excluir = async (id: string, titulo: string) => {
    const usos = await repo.songs.usageCount(id);
    const msg = usos
      ? `Excluir “${titulo}”? Ela também será removida de ${usos} ${usos === 1 ? 'repertório' : 'repertórios'}.`
      : `Excluir “${titulo}” da biblioteca?`;
    if (!confirm(msg)) return;
    await repo.songs.remove(id);
    toast('Música excluída');
  };

  return (
    <main className="page">
      <header className="page-head">
        <h1>Biblioteca</h1>
        <div className="row">
          <Link to="/importar" className="btn">
            Colar cifra
          </Link>
          <button className="btn btn-primary" onClick={nova}>
            + Nova
          </button>
        </div>
      </header>

      <input
        className="input search"
        type="search"
        placeholder="Buscar por título, autor ou tag…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Buscar na biblioteca"
      />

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

      {songs === undefined ? null : filtradas.length === 0 ? (
        <EmptyState>
          <p>Nenhuma música encontrada.</p>
          <div className="row">
            <Link to="/importar" className="btn btn-primary">
              Importar cifra
            </Link>
            <button className="btn" onClick={nova}>
              Criar em branco
            </button>
          </div>
        </EmptyState>
      ) : (
        <ul className="cards">
          {filtradas.map((s) => {
            const uso = lastUsed?.get(s.id);
            const pendente = isSongPendente(s);
            return (
              <li key={s.id} className="card song-card">
                <Link to={`/biblioteca/${s.id}`} className="song-link">
                  <div className="song-main">
                    <div className="row row-wrap">
                      <strong>{s.titulo || '(sem título)'}</strong>
                      {pendente && <span className="badge-pendente">Cifra pendente</span>}
                    </div>
                    <small>
                      {s.autor && `${s.autor} · `}
                      {s.capo > 0 && `capo ${s.capo} · `}
                      {uso ? `última vez: ${ddmm(uso)}` : 'nunca usada'}
                    </small>
                    {s.tags.length > 0 && (
                      <div className="mini-tags">
                        {s.tags.map((t) => (
                          <span key={t} className="mini-tag">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span className="key-badge">{normalizeKey(s.tomPadrao)}</span>
                </Link>
                <div className="card-actions">
                  <Link to={`/biblioteca/${s.id}`} className="btn">
                    Editar
                  </Link>
                  <button className="btn btn-danger-ghost" onClick={() => excluir(s.id, s.titulo)}>
                    Excluir
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
