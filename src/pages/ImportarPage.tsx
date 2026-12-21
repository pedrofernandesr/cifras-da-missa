import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { repo } from '../db';
import { useSettings, useSong } from '../db/hooks';
import { KeySelect, Stepper } from '../components/common';
import { TagPicker } from '../components/TagPicker';
import { ChordSheet } from '../components/ChordSheet';
import { countChords, guessKey, parseImportedText } from '../lib/chordsheet';
import { isUrl } from '../lib/format';
import { toast } from '../lib/ui';

/** Extrai URL caso o Android envie o link junto no campo `text` do compartilhamento. */
function extrairCompartilhado(params: URLSearchParams): { titulo: string; texto: string; url: string } {
  const title = (params.get('title') ?? '').trim();
  let text = params.get('text') ?? '';
  let url = (params.get('url') ?? '').trim();
  if (!url && isUrl(text.trim())) {
    url = text.trim();
    text = '';
  } else if (!url) {
    const linhas = text.trim().split('\n');
    const ultima = linhas[linhas.length - 1]?.trim() ?? '';
    if (linhas.length > 1 && isUrl(ultima)) {
      url = ultima;
      text = linhas.slice(0, -1).join('\n');
    }
  }
  return { titulo: title, texto: text, url };
}

export default function ImportarPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const settings = useSettings();

  const songId = params.get('songId') ?? undefined;
  const returnTo = params.get('returnTo') ?? undefined;
  const songExistente = useSong(songId);

  const inicial = useMemo(() => extrairCompartilhado(params), [params]);
  const veioDoShare = Boolean(params.get('title') || params.get('text') || params.get('url'));

  const [bruto, setBruto] = useState(inicial.texto);
  const [titulo, setTitulo] = useState(inicial.titulo);
  const [autor, setAutor] = useState('');
  const [tomManual, setTomManual] = useState<string>('');
  const [capo, setCapo] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [notas, setNotas] = useState('');
  const [fonteUrl, setFonteUrl] = useState(inicial.url);
  const [linkAudio, setLinkAudio] = useState('');
  const [carregouSong, setCarregouSong] = useState(false);

  // Quando abrir associado a uma Song existente (ex.: "Colar cifra" de música pendente), preenche os metadados dela
  useEffect(() => {
    if (songExistente && !carregouSong) {
      setTitulo(songExistente.titulo);
      setAutor(songExistente.autor);
      setCapo(songExistente.capo);
      setTags(songExistente.tags);
      setNotas(songExistente.notas);
      setFonteUrl(songExistente.fonteUrl ?? '');
      setLinkAudio(songExistente.linkAudio ?? '');
      if (songExistente.conteudo) setBruto(songExistente.conteudo);
      setCarregouSong(true);
    }
  }, [songExistente, carregouSong]);

  useEffect(() => {
    if (veioDoShare) {
      setBruto(inicial.texto);
      if (inicial.titulo) setTitulo(inicial.titulo);
      if (inicial.url) setFonteUrl(inicial.url);
      const next = new URLSearchParams();
      if (songId) next.set('songId', songId);
      if (returnTo) next.set('returnTo', returnTo);
      setParams(next, { replace: true });
    }
  }, [veioDoShare, inicial, setParams, songId, returnTo]);

  const importado = useMemo(() => parseImportedText(bruto), [bruto]);
  const normalizado = importado.conteudo;
  const palpite = useMemo(() => guessKey(bruto), [bruto]);
  const totalAcordes = useMemo(() => countChords(normalizado), [normalizado]);
  const tom = tomManual || importado.tomLido || palpite.sugerido || songExistente?.tomPadrao || 'C';

  // Se o título ainda estiver vazio, sugere a primeira linha de letra ou cabeçalho
  const sugerirTitulo = () => {
    if (titulo.trim() || !normalizado) return;
    const primeira = normalizado.split('\n')[0]?.trim();
    if (primeira && primeira.length <= 50 && countChords(primeira) === 0) setTitulo(primeira.replace(/^[[(]|[\])]$/g, ''));
  };

  const colarDaArea = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setBruto(t);
      else toast('Área de transferência vazia');
    } catch {
      toast('Toque e segure no campo abaixo para colar');
    }
  };

  const salvar = async () => {
    if (!normalizado.trim()) {
      toast('Cole o texto da cifra antes de salvar');
      return;
    }
    if (songId && songExistente) {
      // Atualiza a Song existente: grava o tom da cifra em tomPadrao, zera cifraPendente e NÃO altera SetlistItem.tomNoRepertorio
      await repo.songs.update(songExistente.id, {
        titulo: titulo.trim() || songExistente.titulo,
        autor: autor.trim(),
        tomPadrao: tom,
        capo,
        conteudo: normalizado,
        cifraPendente: false,
        tags,
        notas: notas.trim(),
        fonteUrl: fonteUrl.trim() || undefined,
        linkAudio: linkAudio.trim() || undefined,
      });
      toast('Cifra salva! O tom do ensaio no repertório foi mantido.');
      navigate(returnTo || `/biblioteca/${songExistente.id}`);
      return;
    }
    const song = await repo.songs.create({
      titulo: titulo.trim() || 'Música sem título',
      autor: autor.trim(),
      tomPadrao: tom,
      capo,
      conteudo: normalizado,
      cifraPendente: false,
      tags,
      notas: notas.trim(),
      fonteUrl: fonteUrl.trim() || undefined,
      linkAudio: linkAudio.trim() || undefined,
    });
    toast('Música salva na biblioteca');
    navigate(returnTo || `/biblioteca/${song.id}`);
  };

  return (
    <main className="page">
      <header className="page-head">
        {returnTo && (
          <Link to={returnTo} className="btn btn-ghost btn-icon" aria-label="Voltar">
            ‹
          </Link>
        )}
        <h1>{songExistente ? `Colar cifra · ${songExistente.titulo}` : 'Importar cifra'}</h1>
        <button className="btn" onClick={colarDaArea}>
          Colar
        </button>
      </header>

      {songExistente && (
        <div className="alert" role="note">
          Colando cifra para <strong>{songExistente.titulo}</strong>. O tom lido da cifra será salvo como <b>tom padrão</b> da música, mantendo intacto o <b>tom do ensaio</b> já definido no repertório.
        </div>
      )}

      <section className="card stack">
        <label className="field">
          <span>Cole aqui o texto da cifra (aceita “Tom: X”, [Intro], [Refrão] e acordes sobre a letra ou entre colchetes [C])</span>
          <textarea
            className="input mono-textarea"
            rows={11}
            value={bruto}
            onChange={(e) => setBruto(e.target.value)}
            onBlur={sugerirTitulo}
            placeholder={'Tom: C\n[Intro] C Am Dm G\n\nC             Am\nSanto, Santo, Santo'}
            spellCheck={false}
          />
        </label>
        <div className="row-between small muted">
          <span>{totalAcordes} acordes identificados</span>
          {importado.tomLido ? (
            <span>
              Tom lido do cabeçalho: <b>{importado.tomLido}</b>
            </span>
          ) : (
            palpite.sugerido && (
              <span>
                Tom provável: <b>{palpite.sugerido}</b> (1º acorde: {palpite.primeiro}, último: {palpite.ultimo})
              </span>
            )
          )}
        </div>
      </section>

      {normalizado && (
        <section className="card stack">
          <strong>Pré-visualização (acordes destacados)</strong>
          <ChordSheet text={normalizado} fontSize={settings.fontSizePadrao} />
        </section>
      )}

      <section className="card stack">
        <label className="field">
          <span>Título</span>
          <input className="input" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Nome da música" />
        </label>
        <label className="field">
          <span>Autor / ministério</span>
          <input className="input" value={autor} onChange={(e) => setAutor(e.target.value)} placeholder="Opcional" />
        </label>
        <div className="row row-wrap">
          <KeySelect label="Tom da cifra (tomPadrao)" value={tom} original={importado.tomLido ?? palpite.sugerido} onChange={setTomManual} />
          <Stepper label="Capo" value={capo} onChange={setCapo} format={(v) => (v ? `${v}ª casa` : 'sem')} />
        </div>
        <label className="field">
          <span>Notas (ex.: “Intro 2x G-D”)</span>
          <input className="input" value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Opcional" />
        </label>
        <div className="field">
          <span>Tags (momento da missa e tempo litúrgico)</span>
          <TagPicker value={tags} onChange={setTags} />
        </div>
        <label className="field">
          <span>Link da fonte (site de onde copiou)</span>
          <input className="input" type="url" inputMode="url" value={fonteUrl} onChange={(e) => setFonteUrl(e.target.value)} placeholder="https://…" />
        </label>
        <label className="field">
          <span>Link de áudio / vídeo (YouTube etc.)</span>
          <input className="input" type="url" inputMode="url" value={linkAudio} onChange={(e) => setLinkAudio(e.target.value)} placeholder="https://…" />
        </label>
        <button className="btn btn-primary btn-xl btn-block" onClick={salvar} disabled={!normalizado.trim()}>
          {songExistente ? 'Salvar cifra na música' : 'Salvar na biblioteca'}
        </button>
      </section>

      <p className="muted small">
        No Android (Chrome), com o app instalado, você também pode compartilhar um texto de outro app e escolher <b>Cifras da Missa</b>. No iPhone/iPad, copie e cole o texto aqui.
      </p>
    </main>
  );
}
