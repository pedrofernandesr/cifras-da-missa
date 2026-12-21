import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { repo } from '../db';
import { useBlocosModelo, useLastUsed, useSetlist, useSettings, useSongsByIds } from '../db/hooks';
import type { Setlist, SetlistBloco, SetlistItem, Song } from '../db/types';
import { AutoField, CorCelebracaoPicker, KeySelect, LiturgiaBadge, Modal, Stepper } from '../components/common';
import { SongPicker } from '../components/SongPicker';
import { DragHandle, SortableList } from '../components/Sortable';
import { ShareSheet } from '../components/ShareSheet';
import { normalizeKey, transposeKey } from '../lib/chords';
import { ddmm } from '../lib/format';
import { isSongPendente, setlistLyricsText, setlistToText } from '../lib/display';
import { liturgiaDaMissa } from '../lib/liturgia';
import { toast } from '../lib/ui';
import { uid } from '../db/db';

type PickerState = { bloco: SetlistBloco; replaceItemId?: string } | null;

export default function EditorRepertorioPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const setlist = useSetlist(id);
  const settings = useSettings();
  const songs = useSongsByIds(setlist ? setlist.itens.map((i) => i.songId) : []);
  const lastUsed = useLastUsed(id);
  const [picker, setPicker] = useState<PickerState>(null);
  const [addBloco, setAddBloco] = useState(false);
  const [share, setShare] = useState(false);

  if (setlist === undefined) return <main className="page" />;
  if (setlist === null)
    return (
      <main className="page">
        <p>Repertório não encontrado.</p>
        <Link to="/" className="btn">
          Voltar
        </Link>
      </main>
    );

  const s = setlist;
  const songMap = songs ?? new Map<string, Song>();
  const infoLit = liturgiaDaMissa(s.data, s.corManual, settings.usarRosa);

  const pick = async (song: Song) => {
    if (!picker) return;
    if (picker.replaceItemId) await repo.setlists.replaceItemSong(s.id, picker.replaceItemId, song);
    else await repo.setlists.addItem(s.id, picker.bloco.id, song);
    setPicker(null);
  };

  const duplicar = async () => {
    const c = await repo.setlists.duplicate(s.id);
    if (c) {
      toast('Repertório duplicado — agora é só trocar o que muda');
      navigate(`/repertorio/${c.id}`);
    }
  };

  const removerBloco = async (b: SetlistBloco) => {
    const n = s.itens.filter((i) => i.bloco === b.id).length;
    if (n && !confirm(`Remover o bloco “${b.nome}” e ${n === 1 ? 'a música escolhida' : `as ${n} músicas`} deste repertório?`)) return;
    await repo.setlists.setBlocos(s.id, s.blocos.filter((x) => x.id !== b.id));
  };

  return (
    <main className="page editor">
      <header className="page-head">
        <Link to="/" className="btn btn-ghost btn-icon" aria-label="Voltar">
          ‹
        </Link>
        <h1 className="sr-only">Editar repertório</h1>
        <AutoField className="title-input" value={s.nome} onSave={(nome) => repo.setlists.update(s.id, { nome })} aria-label="Nome do repertório" />
      </header>

      <div className={`hoje-banner tempo-${infoLit.cor}`}>
        <LiturgiaBadge info={infoLit} manual={infoLit.manual} />
      </div>

      <section className="card stack">
        <label className="field">
          <span>Data</span>
          <input className="input" type="date" value={s.data} onChange={(e) => e.target.value && repo.setlists.update(s.id, { data: e.target.value })} />
        </label>
        <div className="field">
          <span>Cor da celebração (troque se for festa de padroeiro ou solenidade local)</span>
          <CorCelebracaoPicker
            corManual={s.corManual}
            corCalculada={infoLit.corCalculada}
            onChange={(corManual) => repo.setlists.update(s.id, { corManual })}
          />
        </div>
      </section>

      <Link to={`/repertorio/${s.id}/tocar`} className="btn btn-primary btn-xl btn-block">
        ▶ Tocar
      </Link>
      <div className="row row-wrap">
        <button className="btn grow" onClick={() => setShare(true)}>
          Compartilhar / PDF
        </button>
        <button className="btn grow" onClick={duplicar}>
          Duplicar
        </button>
      </div>

      <SortableList items={s.blocos} onReorder={(blocos) => repo.setlists.setBlocos(s.id, blocos)}>
        {(bloco, handle) => (
          <BlocoCard
            setlist={s}
            bloco={bloco}
            songs={songMap}
            lastUsed={lastUsed}
            handle={<DragHandle handle={handle} label={`bloco ${bloco.nome}`} />}
            onAdd={() => setPicker({ bloco })}
            onReplace={(itemId) => setPicker({ bloco, replaceItemId: itemId })}
            onRemove={() => removerBloco(bloco)}
          />
        )}
      </SortableList>

      <button className="btn btn-block btn-dashed" onClick={() => setAddBloco(true)}>
        + Adicionar bloco
      </button>

      {picker && <SongPicker blocoNome={picker.bloco.nome} tag={picker.bloco.tag} setlistId={s.id} onPick={pick} onClose={() => setPicker(null)} />}
      {addBloco && <AddBlocoModal setlist={s} onClose={() => setAddBloco(false)} />}
      {share && (
        <ShareSheet
          setlistId={s.id}
          titulo={s.nome}
          texto={setlistToText(s, songMap, settings.usarRosa)}
          textoLetras={setlistLyricsText(s, songMap)}
          onClose={() => setShare(false)}
        />
      )}
    </main>
  );
}

function BlocoCard({
  setlist,
  bloco,
  songs,
  lastUsed,
  handle,
  onAdd,
  onReplace,
  onRemove,
}: {
  setlist: Setlist;
  bloco: SetlistBloco;
  songs: Map<string, Song>;
  lastUsed?: Map<string, string>;
  handle: ReactNode;
  onAdd: () => void;
  onReplace: (itemId: string) => void;
  onRemove: () => void;
}) {
  const itens = useMemo(() => setlist.itens.filter((i) => i.bloco === bloco.id).sort((a, b) => a.ordem - b.ordem), [setlist.itens, bloco.id]);
  const reorder = useCallback((l: SetlistItem[]) => repo.setlists.reorderItems(setlist.id, bloco.id, l.map((i) => i.id)), [setlist.id, bloco.id]);

  return (
    <section className="card bloco-card" aria-label={`Bloco ${bloco.nome}`}>
      <header className="bloco-head">
        {handle}
        <h2>{bloco.nome}</h2>
        <button className="btn btn-ghost btn-icon btn-small" onClick={onRemove} aria-label={`Remover bloco ${bloco.nome}`} title="Remover bloco deste repertório">
          ✕
        </button>
      </header>
      {itens.length > 0 && (
        <SortableList items={itens} onReorder={reorder}>
          {(item, h) => (
            <ItemRow
              setlistId={setlist.id}
              item={item}
              song={songs.get(item.songId)}
              lastUsed={lastUsed?.get(item.songId)}
              handle={itens.length > 1 ? <DragHandle handle={h} label="música" /> : null}
              onReplace={() => onReplace(item.id)}
            />
          )}
        </SortableList>
      )}
      {itens.length === 0 && (
        <AutoField
          value={bloco.nota ?? ''}
          onSave={(nota) => {
            const novos = setlist.blocos.map((b) => (b.id === bloco.id ? { ...b, nota: nota.trim() || undefined } : b));
            repo.setlists.setBlocos(setlist.id, novos);
          }}
          placeholder="Nota do bloco (ex.: Hino – tom D – a definir)"
          aria-label={`Nota do bloco ${bloco.nome}`}
        />
      )}
      <button className={`btn btn-block ${itens.length ? 'btn-ghost' : 'btn-dashed'}`} onClick={onAdd}>
        {itens.length ? '+ Adicionar outra música' : '+ Escolher música'}
      </button>
    </section>
  );
}

function ItemRow({
  setlistId,
  item,
  song,
  lastUsed,
  handle,
  onReplace,
}: {
  setlistId: string;
  item: SetlistItem;
  song?: Song;
  lastUsed?: string;
  handle: ReactNode;
  onReplace: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const upd = (patch: Partial<SetlistItem>) => repo.setlists.updateItem(setlistId, item.id, patch);
  if (!song) return null;
  const tom = normalizeKey(item.tomNoRepertorio);
  const pendente = isSongPendente(song, item.notas);
  return (
    <div className={`item-row ${aberto ? 'open' : ''}`}>
      <div className="item-summary">
        {handle}
        <button className="item-main" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
          <span className="row row-wrap">
            <strong>{song.titulo || '(sem título)'}</strong>
            {pendente && <span className="badge-pendente">Cifra pendente</span>}
          </span>
          <small>
            {item.capo > 0 ? `capo ${item.capo} · ` : ''}
            {item.notas ? item.notas : lastUsed ? `última vez usada: ${ddmm(lastUsed)}` : 'toque para tom, capo e notas'}
          </small>
        </button>
        <span className="key-badge" title={`Tom original: ${normalizeKey(song.tomPadrao)}`}>
          {tom}
        </span>
      </div>
      {aberto && (
        <div className="item-details stack">
          <div className="row row-wrap">
            <KeySelect value={tom} original={song.tomPadrao} onChange={(v) => upd({ tomNoRepertorio: v })} />
            <Stepper label="Capo" value={item.capo} onChange={(capo) => upd({ capo })} format={(v) => (v ? `${v}ª casa` : 'sem')} />
          </div>
          {item.capo > 0 && (
            <p className="muted small">
              Soa em <b>{tom}</b> · formas de <b>{transposeKey(tom, -item.capo)}</b>
            </p>
          )}
          <label className="field">
            <span>Notas (ex.: “Intro 2x D-A”, “repetir refrão no final”)</span>
            <AutoField value={item.notas} onSave={(notas) => upd({ notas })} placeholder="Notas para esta missa" />
          </label>
          <div className="row row-wrap">
            {pendente && (
              <Link className="btn btn-primary" to={`/importar?songId=${song.id}&returnTo=${encodeURIComponent(`/repertorio/${setlistId}`)}`}>
                Colar cifra
              </Link>
            )}
            <button className="btn" onClick={onReplace}>
              Trocar música
            </button>
            <Link className="btn" to={`/biblioteca/${song.id}`}>
              Editar cifra
            </Link>
            <button className="btn btn-danger-ghost" onClick={() => repo.setlists.removeItem(setlistId, item.id)}>
              Remover
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AddBlocoModal({ setlist, onClose }: { setlist: Setlist; onClose: () => void }) {
  const modelo = useBlocosModelo() ?? [];
  const [nome, setNome] = useState('');
  const presentes = new Set(setlist.blocos.map((b) => b.nome));
  const disponiveis = modelo.filter((b) => !presentes.has(b.nome));

  const add = async (nomeBloco: string, tag: string) => {
    const ordemModelo = new Map(modelo.map((b) => [b.nome, b.ordem]));
    const novo: SetlistBloco = { id: uid(), nome: nomeBloco, tag };
    const pos = ordemModelo.get(nomeBloco);
    const blocos = [...setlist.blocos];
    let idx = blocos.length;
    if (pos !== undefined) {
      const depois = blocos.findIndex((b) => (ordemModelo.get(b.nome) ?? Infinity) > pos);
      if (depois >= 0) idx = depois;
    }
    blocos.splice(idx, 0, novo);
    await repo.setlists.setBlocos(setlist.id, blocos);
    onClose();
  };

  return (
    <Modal title="Adicionar bloco" onClose={onClose}>
      {disponiveis.length > 0 && (
        <>
          <h3 className="list-title">Do modelo da missa</h3>
          <div className="chips">
            {disponiveis.map((b) => (
              <button key={b.id} className="chip" onClick={() => add(b.nome, b.tag)}>
                + {b.nome}
              </button>
            ))}
          </div>
        </>
      )}
      <h3 className="list-title">Bloco personalizado</h3>
      <div className="row">
        <input className="input" placeholder="Ex.: Ação de graças" value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome do bloco" />
        <button className="btn btn-primary" disabled={!nome.trim()} onClick={() => add(nome.trim(), nome.trim())}>
          Adicionar
        </button>
      </div>
      <p className="muted small">Para mudar o modelo usado em novos repertórios, vá em Ajustes → Modelo da missa.</p>
    </Modal>
  );
}
