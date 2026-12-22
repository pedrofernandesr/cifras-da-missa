import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import useEmblaCarousel from 'embla-carousel-react';
import { repo } from '../db';
import { useSetlist, useSettings, useSongsByIds } from '../db/hooks';
import { DEFAULT_SETTINGS, FONT_MAX, FONT_MIN, type Setlist, type SetlistBloco, type SetlistItem, type Settings, type Song, type Tema } from '../db/types';
import { ChordSheet } from '../components/ChordSheet';
import { CorDot } from '../components/common';
import {
  IconChevronLeft,
  IconChevronRight,
  IconExternal,
  IconMinus,
  IconPause,
  IconPlay,
  IconPlus,
  IconSliders,
  IconSun,
} from '../components/Icons';
import { displayInfo, isSongPendente, itemsOrdenados } from '../lib/display';
import { COR_NOME, liturgiaDaMissa } from '../lib/liturgia';
import { formatSemitones, normalizeKey, transposeKey } from '../lib/chords';
import { useWakeLock } from '../hooks/useWakeLock';
import { useAutoScroll } from '../hooks/useAutoScroll';
import { isUrl } from '../lib/format';
import { vibrate } from '../lib/ui';

interface SlideData {
  item: SetlistItem;
  song: Song;
  bloco: SetlistBloco;
}

const TEMAS: Tema[] = ['escuro', 'claro', 'contraste'];
const NOME_TEMA: Record<Tema, string> = { escuro: 'Escuro', claro: 'Claro', contraste: 'Alto contraste' };

export default function ExecucaoPage() {
  const { id } = useParams();
  const setlist = useSetlist(id);
  const songs = useSongsByIds(setlist ? setlist.itens.map((i) => i.songId) : []);
  const settings = useSettings();

  if (setlist === undefined || (setlist && songs === undefined)) return <div className="exec" />;
  if (setlist === null)
    return (
      <main className="page">
        <p>Repertório não encontrado.</p>
        <Link className="btn" to="/">
          Voltar
        </Link>
      </main>
    );
  return <Player setlist={setlist} songs={songs!} settings={settings} />;
}

function Player({ setlist, songs, settings }: { setlist: Setlist; songs: Map<string, Song>; settings: Settings }) {
  const slides: SlideData[] = useMemo(() => {
    const blocos = new Map(setlist.blocos.map((b) => [b.id, b]));
    return itemsOrdenados(setlist)
      .filter((i) => songs.has(i.songId))
      .map((item) => ({ item, song: songs.get(item.songId)!, bloco: blocos.get(item.bloco)! }));
  }, [setlist, songs]);

  const inicial = useMemo(() => {
    const i = Number(new URLSearchParams(window.location.search).get('i')) || 0;
    return Math.max(0, Math.min(i, slides.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [emblaRef, embla] = useEmblaCarousel({ startIndex: inicial, duration: 18 });
  const [index, setIndex] = useState(inicial);
  const [controles, setControles] = useState(false);
  const [playing, setPlaying] = useState(false);
  const slideEls = useRef<(HTMLDivElement | null)[]>([]);
  const chipsRef = useRef<HTMLDivElement>(null);
  const wake = useWakeLock(true, settings.tempoTelaAcesaMin);

  const atual = slides[Math.min(index, slides.length - 1)];

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => {
      const i = embla.selectedScrollSnap();
      setIndex(i);
      setPlaying(false);
      window.history.replaceState(window.history.state, '', `?i=${i}`);
    };
    embla.on('select', onSelect);
    return () => {
      embla.off('select', onSelect);
    };
  }, [embla]);

  const next = useCallback(() => {
    if (!embla) return;
    if (embla.canScrollNext()) embla.scrollNext();
    else vibrate(40);
  }, [embla]);
  const prev = useCallback(() => {
    if (!embla) return;
    if (embla.canScrollPrev()) embla.scrollPrev();
    else vibrate(40);
  }, [embla]);

  // Teclado e pedal Bluetooth (a maioria envia setas ou PageUp/PageDown)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const el = slideEls.current[index];
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
          e.preventDefault();
          next();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          e.preventDefault();
          prev();
          break;
        case 'ArrowDown':
          if (el) {
            e.preventDefault();
            el.scrollBy({ top: el.clientHeight * 0.6 });
          }
          break;
        case 'ArrowUp':
          if (el) {
            e.preventDefault();
            el.scrollBy({ top: -el.clientHeight * 0.6 });
          }
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, index]);

  // Mantém o bloco atual visível na barra superior
  useEffect(() => {
    chipsRef.current?.querySelector('.exec-chip.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [index]);

  const [isNarrow, setIsNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 400);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 399px)');
    const onChange = () => setIsNarrow(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const defaultFont = isNarrow && settings.fontSizePadrao === DEFAULT_SETTINGS.fontSizePadrao ? 15 : settings.fontSizePadrao;

  const fontSize = atual ? atual.item.fontSize ?? atual.song.fontSizePadrao ?? defaultFont : defaultFont;
  useAutoScroll(slideEls.current[index], playing, settings.velocidadeRolagem, fontSize, () => setPlaying(false));

  const blocosBarra = useMemo(() => {
    const vistos = new Map<string, { bloco: SetlistBloco; primeiro: number }>();
    slides.forEach((s, i) => {
      if (!vistos.has(s.bloco.id)) vistos.set(s.bloco.id, { bloco: s.bloco, primeiro: i });
    });
    return [...vistos.values()];
  }, [slides]);

  if (!slides.length) {
    return (
      <main className="page">
        <p>Este repertório ainda não tem músicas.</p>
        <Link className="btn btn-primary" to={`/repertorio/${setlist.id}`}>
          Escolher músicas
        </Link>
      </main>
    );
  }

  const upd = (patch: Partial<SetlistItem>) => atual && repo.setlists.updateItem(setlist.id, atual.item.id, patch);
  const info = displayInfo(atual.song, atual.item.tomNoRepertorio, atual.item.capo);
  const infoLit = liturgiaDaMissa(setlist.data, setlist.corManual, settings.usarRosa);
  const setFont = (v: number) => upd({ fontSize: Math.max(FONT_MIN, Math.min(FONT_MAX, v)) });
  const temaSeguinte = TEMAS[(TEMAS.indexOf(settings.tema) + 1) % TEMAS.length];

  return (
    <div className="exec">
      <header className={`exec-top tempo-top-${infoLit.cor}`}>
        <Link to={`/repertorio/${setlist.id}`} className="btn btn-ghost btn-icon" aria-label="Sair do modo execução">
          <IconChevronLeft size={22} />
        </Link>
        <div className="exec-chips" ref={chipsRef} role="tablist" aria-label="Blocos da missa">
          {blocosBarra.map(({ bloco, primeiro }) => (
            <button
              key={bloco.id}
              role="tab"
              aria-selected={atual.bloco.id === bloco.id}
              className={`exec-chip ${atual.bloco.id === bloco.id ? 'active' : ''}`}
              onClick={() => embla?.scrollTo(primeiro, true)}
            >
              {bloco.nome}
            </button>
          ))}
        </div>
        <span className="exec-count" aria-live="polite" title={`${infoLit.tempo} · ${COR_NOME[infoLit.cor]}${infoLit.observacao ? ` · ${infoLit.observacao}` : ''}`}>
          <CorDot cor={infoLit.cor} /> {index + 1} de {slides.length}
        </span>
      </header>

      <div className="embla" ref={emblaRef}>
        <div className="embla__container">
          {slides.map((s, i) => (
            <div className="embla__slide" key={s.item.id} aria-hidden={i !== index}>
              <div
                className="slide-scroll"
                ref={(el) => {
                  slideEls.current[i] = el;
                }}
                onClick={() => setControles((c) => !c)}
              >
                {Math.abs(i - index) <= 2 ? (
                  <Slide
                    data={s}
                    setlistId={setlist.id}
                    slideIndex={i}
                    fontSize={s.item.fontSize ?? s.song.fontSizePadrao ?? defaultFont}
                    soLetra={settings.soLetra}
                  />
                ) : (
                  <div className="slide-placeholder">{s.song.titulo}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {controles ? (
        <div className="exec-controls" role="toolbar" aria-label="Controles">
          <div className="exec-controls-inner">
            <div className="ctrl-grid">
              <div className="ctrl-group" aria-label="Tom">
                <button className="btn btn-ctrl" onClick={() => upd({ tomNoRepertorio: transposeKey(info.soante, -1) })} aria-label="Baixar meio tom">
                  <IconMinus size={18} />
                </button>
                <div className="ctrl-key">
                  <strong>{info.soante}</strong>
                </div>
                <button className="btn btn-ctrl" onClick={() => upd({ tomNoRepertorio: transposeKey(info.soante, 1) })} aria-label="Subir meio tom">
                  <IconPlus size={18} />
                </button>
              </div>
              <div className="ctrl-group" aria-label="Tamanho da fonte">
                <button className="btn btn-ctrl" onClick={() => setFont(fontSize - 2)} aria-label="Diminuir fonte">
                  <span className="ctrl-font-glyph">A</span>
                  <IconMinus size={14} />
                </button>
                <span className="ctrl-val">{fontSize}</span>
                <button className="btn btn-ctrl" onClick={() => setFont(fontSize + 2)} aria-label="Aumentar fonte">
                  <span className="ctrl-font-glyph">A</span>
                  <IconPlus size={14} />
                </button>
              </div>
              <div className="ctrl-group" aria-label="Capo">
                <button className="btn btn-ctrl" disabled={info.capo <= 0} onClick={() => upd({ capo: info.capo - 1 })} aria-label="Diminuir capo">
                  <IconMinus size={18} />
                </button>
                <div className="ctrl-key">
                  <strong>{info.capo ? `Capo ${info.capo}` : 'Sem capo'}</strong>
                </div>
                <button className="btn btn-ctrl" disabled={info.capo >= 11} onClick={() => upd({ capo: info.capo + 1 })} aria-label="Aumentar capo">
                  <IconPlus size={18} />
                </button>
              </div>
              <div className="ctrl-group" aria-label="Rolagem automática">
                <button
                  className="btn btn-ctrl"
                  onClick={() => repo.settings.update({ velocidadeRolagem: Math.max(1, settings.velocidadeRolagem - 1) })}
                  aria-label="Rolagem mais lenta"
                >
                  <IconMinus size={18} />
                </button>
                <button
                  className={`btn btn-ctrl btn-ctrl-play ${playing ? 'btn-primary' : ''}`}
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? 'Pausar rolagem' : 'Iniciar rolagem automática'}
                >
                  {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
                  <span>Vel {settings.velocidadeRolagem}</span>
                </button>
                <button
                  className="btn btn-ctrl"
                  onClick={() => repo.settings.update({ velocidadeRolagem: Math.min(10, settings.velocidadeRolagem + 1) })}
                  aria-label="Rolagem mais rápida"
                >
                  <IconPlus size={18} />
                </button>
              </div>
            </div>
            <div className="ctrl-row ctrl-wrap">
              <button className={`btn btn-small ${settings.soLetra ? 'btn-primary' : ''}`} aria-pressed={settings.soLetra} onClick={() => repo.settings.update({ soLetra: !settings.soLetra })}>
                Letra
              </button>
              <button
                className="btn btn-small"
                onClick={() => repo.settings.update({ tema: temaSeguinte })}
                title={`Mudar para ${NOME_TEMA[temaSeguinte]}`}
                aria-label={`Tema: ${NOME_TEMA[settings.tema]}. Mudar para ${NOME_TEMA[temaSeguinte]}`}
              >
                Tema
              </button>
              {info.diffOriginal !== 0 && (
                <button className="btn btn-small" onClick={() => upd({ tomNoRepertorio: atual.song.tomPadrao })}>
                  Tom original
                </button>
              )}
              {isUrl(atual.song.fonteUrl) && (
                <a className="btn btn-small" href={atual.song.fonteUrl} target="_blank" rel="noopener noreferrer">
                  Fonte
                  <IconExternal size={15} />
                </a>
              )}
              {isUrl(atual.song.linkAudio) && (
                <a className="btn btn-small" href={atual.song.linkAudio} target="_blank" rel="noopener noreferrer">
                  Áudio
                  <IconExternal size={15} />
                </a>
              )}
            </div>
            <div className="ctrl-row">
              <button className="btn grow" onClick={prev} disabled={index === 0} aria-label="Música anterior">
                <IconChevronLeft size={18} />
                Anterior
              </button>
              <button className="btn btn-ghost" onClick={() => setControles(false)}>
                Ocultar
              </button>
              <button className="btn grow" onClick={next} disabled={index === slides.length - 1} aria-label="Próxima música">
                Próxima
                <IconChevronRight size={18} />
              </button>
            </div>
            <p className="ctrl-hint">
              {wake.suportado ? (
                wake.ativo ? (
                  <>
                    <IconSun size={15} />
                    <span>
                      {settings.tempoTelaAcesaMin > 0
                        ? `Tela acesa - ${settings.tempoTelaAcesaMin} min`
                        : 'Tela sempre acesa'}
                    </span>
                  </>
                ) : wake.expirouPorInatividade ? (
                  'Tela liberada - toque para reativar'
                ) : (
                  'Tela pode apagar'
                )
              ) : (
                'Navegador sem suporte para manter a tela acesa'
              )}
              {info.diffOriginal !== 0 && ` - ${formatSemitones(info.diffOriginal)}`}
            </p>
          </div>
        </div>
      ) : (
        <button className="exec-fab" onClick={() => setControles(true)} aria-label="Mostrar controles">
          <IconSliders size={22} />
        </button>
      )}
    </div>
  );
}

const Slide = memo(function Slide({
  data,
  setlistId,
  slideIndex,
  fontSize,
  soLetra,
}: {
  data: SlideData;
  setlistId: string;
  slideIndex: number;
  fontSize: number;
  soLetra: boolean;
}) {
  const { song, item, bloco } = data;
  const info = useMemo(() => displayInfo(song, item.tomNoRepertorio, item.capo), [song, item.tomNoRepertorio, item.capo]);
  const notas = [item.notas, song.notas].filter(Boolean);
  const temCifra = Boolean(song.conteudo && song.conteudo.trim().length > 0) && !song.cifraPendente;
  const pendente = isSongPendente(song, item.notas);
  const returnTo = `/repertorio/${setlistId}/tocar?i=${slideIndex}`;

  return (
    <article className="slide">
      <header className="slide-head">
        <span className="slide-bloco">{bloco.nome}</span>
        <div className="row row-wrap">
          <h2 className="slide-title">{song.titulo}</h2>
          {pendente && <span className="badge-pendente">Cifra pendente</span>}
        </div>
        <div className="slide-meta">
          <span className="slide-key">
            Tom <b>{info.soante}</b>
          </span>
          {temCifra && info.diffOriginal !== 0 && <span className="muted">original {normalizeKey(song.tomPadrao)}</span>}
          {info.capo > 0 && (
            <span className="slide-capo">
              Capo {info.capo} · forma <b>{info.forma}</b>
            </span>
          )}
          {song.autor && <span className="muted">{song.autor}</span>}
        </div>
      </header>
      {notas.length > 0 && (
        <div className="slide-notas" role="note">
          {notas.map((n, i) => (
            <div key={i}>{n}</div>
          ))}
        </div>
      )}
      {temCifra ? (
        <ChordSheet text={info.texto} fontSize={fontSize} soLetra={soLetra} />
      ) : pendente ? (
        <div className="card stack pendente-box" onClick={(e) => e.stopPropagation()}>
          <p className="muted">
            Esta música ainda não tem cifra cadastrada. O tom combinado para a missa já está salvo em <b>{info.soante}</b>.
          </p>
          <Link className="btn btn-primary btn-xl" to={`/importar?songId=${song.id}&returnTo=${encodeURIComponent(returnTo)}`}>
            Colar cifra
          </Link>
        </div>
      ) : null}
      <div className="slide-end" />
    </article>
  );
});
