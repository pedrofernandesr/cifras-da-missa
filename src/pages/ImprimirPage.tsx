import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useSetlist, useSettings, useSongsByIds } from '../db/hooks';
import { ChordSheet } from '../components/ChordSheet';
import { IconChevronLeft, IconPrint } from '../components/Icons';
import { displayInfo, resumoLiturgico } from '../lib/display';
import { ddmmyyyy, diaSemana } from '../lib/format';
import { normalizeKey, transposeKey } from '../lib/chords';

type Modo = 'lista' | 'cifras' | 'letra';

/**
 * Página limpa para impressão / "Salvar como PDF" do navegador.
 * Funciona 100% offline sem bibliotecas pesadas de PDF.
 */
export default function ImprimirPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const modo = ((params.get('modo') as Modo) || 'cifras') as Modo;
  const setlist = useSetlist(id);
  const songs = useSongsByIds(setlist ? setlist.itens.map((i) => i.songId) : []);
  const settings = useSettings();

  if (setlist === undefined || (setlist && songs === undefined)) return <main className="page" />;
  if (!setlist)
    return (
      <main className="page">
        <p>Repertório não encontrado.</p>
        <Link to="/" className="btn">
          Voltar
        </Link>
      </main>
    );

  const songMap = songs!;
  const liturgia = resumoLiturgico(setlist, settings.usarRosa);

  return (
    <div className="print-page">
      <header className="no-print print-bar">
        <Link to={`/repertorio/${setlist.id}`} className="btn btn-small">
          <IconChevronLeft size={18} />
          Voltar
        </Link>
        <div className="chips">
          <button className={`chip ${modo === 'lista' ? 'sel' : ''}`} aria-pressed={modo === 'lista'} onClick={() => setParams({ modo: 'lista' }, { replace: true })}>
            Lista
          </button>
          <button className={`chip ${modo === 'cifras' ? 'sel' : ''}`} aria-pressed={modo === 'cifras'} onClick={() => setParams({ modo: 'cifras' }, { replace: true })}>
            Cifras
          </button>
          <button className={`chip ${modo === 'letra' ? 'sel' : ''}`} aria-pressed={modo === 'letra'} onClick={() => setParams({ modo: 'letra' }, { replace: true })}>
            Letra
          </button>
        </div>
        <button className="btn btn-primary btn-small" onClick={() => window.print()}>
          <IconPrint size={18} />
          Imprimir
        </button>
      </header>

      <main className="print-doc">
        <header className="print-doc-head">
          <h1>{setlist.nome}</h1>
          <p>
            {diaSemana(setlist.data)}, {ddmmyyyy(setlist.data)} · {liturgia}
          </p>
        </header>

        {modo === 'lista' ? (
          <table className="print-table">
            <thead>
              <tr>
                <th>Momento</th>
                <th>Música</th>
                <th>Tom</th>
                <th>Notas</th>
              </tr>
            </thead>
            <tbody>
              {setlist.blocos.map((b) => {
                const itens = setlist.itens.filter((i) => i.bloco === b.id).sort((a, c) => a.ordem - c.ordem);
                if (!itens.length && !b.nota) return null;
                if (!itens.length && b.nota) {
                  return (
                    <tr key={b.id}>
                      <td>
                        <strong>{b.nome}</strong>
                      </td>
                      <td colSpan={2} className="muted">
                        —
                      </td>
                      <td>{b.nota}</td>
                    </tr>
                  );
                }
                return itens.map((it, idx) => {
                  const s = songMap.get(it.songId);
                  if (!s) return null;
                  const capo = it.capo > 0 ? ` (capo ${it.capo}, forma ${transposeKey(it.tomNoRepertorio, -it.capo)})` : '';
                  return (
                    <tr key={it.id}>
                      <td>{idx === 0 ? <strong>{b.nome}</strong> : ''}</td>
                      <td>{s.titulo}</td>
                      <td>
                        <b>{normalizeKey(it.tomNoRepertorio)}</b>
                        {capo}
                      </td>
                      <td>{it.notas || s.notas}</td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        ) : (
          setlist.blocos.map((b) => {
            const itens = setlist.itens.filter((i) => i.bloco === b.id).sort((a, c) => a.ordem - c.ordem);
            return itens.map((it) => {
              const s = songMap.get(it.songId);
              if (!s) return null;
              const info = displayInfo(s, it.tomNoRepertorio, it.capo);
              const notas = [it.notas, s.notas].filter(Boolean).join(' · ');
              return (
                <section key={it.id} className="print-song">
                  <header className="print-song-head">
                    <div>
                      <span className="print-bloco">{b.nome}</span>
                      <h2>{s.titulo}</h2>
                    </div>
                    {modo === 'cifras' && (
                      <div className="print-key">
                        Tom <b>{info.soante}</b>
                        {info.capo > 0 && ` · Capo ${info.capo} (forma ${info.forma})`}
                      </div>
                    )}
                  </header>
                  {notas && modo === 'cifras' && <p className="print-notas">{notas}</p>}
                  <ChordSheet text={info.texto} fontSize={it.fontSize ?? s.fontSizePadrao ?? settings.fontSizePadrao} soLetra={modo === 'letra'} />
                </section>
              );
            });
          })
        )}
      </main>
    </div>
  );
}
