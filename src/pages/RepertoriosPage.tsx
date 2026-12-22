import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSetlists, useSettings } from '../db/hooks';
import { repo } from '../db';
import { CorDot, EmptyState, LiturgiaBadge, LoadingState } from '../components/common';
import { IconCopy, IconPlay, IconPlus, IconTrash } from '../components/Icons';
import { ddmm, diaSemana, todayISO } from '../lib/format';
import { nextSundayISO } from '../lib/display';
import { liturgiaDaMissa, liturgiaDoDia } from '../lib/liturgia';
import { toast } from '../lib/ui';

export default function RepertoriosPage() {
  const setlists = useSetlists();
  const settings = useSettings();
  const navigate = useNavigate();

  // Mantém a data atual sempre fresca: ao abrir o app, ao voltar para a aba e quando virar o dia
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const atualizar = () => setAgora(new Date());
    const id = window.setInterval(atualizar, 60_000);
    window.addEventListener('focus', atualizar);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', atualizar);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);

  const hoje = todayISO(agora);
  const liturgiaHoje = useMemo(() => liturgiaDoDia(agora, { usarRosa: settings.usarRosa }), [agora, settings.usarRosa]);

  // Mais próximo primeiro: próximos (data crescente) e depois os que já passaram (mais recente primeiro)
  const ordenados = useMemo(() => {
    const l = setlists ?? [];
    const futuros = l.filter((s) => s.data >= hoje).sort((a, b) => a.data.localeCompare(b.data));
    const passados = l.filter((s) => s.data < hoje).sort((a, b) => b.data.localeCompare(a.data));
    return { futuros, passados };
  }, [setlists, hoje]);

  const novo = async () => {
    const data = nextSundayISO(agora);
    const s = await repo.setlists.create({ nome: `Missa ${ddmm(data)}`, data });
    navigate(`/repertorio/${s.id}`);
  };

  const duplicar = async (id: string) => {
    const c = await repo.setlists.duplicate(id);
    if (c) {
      toast('Repertório duplicado');
      navigate(`/repertorio/${c.id}`);
    }
  };

  const excluir = async (id: string, nome: string) => {
    if (!confirm(`Excluir o repertório “${nome}”? As músicas continuam na biblioteca.`)) return;
    await repo.setlists.remove(id);
    toast('Repertório excluído');
  };

  const card = (s: NonNullable<typeof setlists>[number], featured = false) => {
    const n = s.itens.length;
    const info = liturgiaDaMissa(s.data, s.corManual, settings.usarRosa);
    const ehHoje = s.data === hoje;
    return (
      <li key={s.id} className={`card setlist-card tempo-${info.cor} ${featured ? 'featured' : ''}`}>
        <Link to={`/repertorio/${s.id}`} className="setlist-link">
          {(ehHoje || featured) && (
            <span className="setlist-kicker">
              {ehHoje && <span className="badge">Hoje</span>}
              {featured && !ehHoje && 'Próxima celebração'}
            </span>
          )}
          <span className="setlist-name">
            <CorDot cor={info.cor} /> {s.nome}
          </span>
          <span className="setlist-meta">
            {diaSemana(s.data)}, {ddmm(s.data)} · {n} {n === 1 ? 'música' : 'músicas'}
            {info.observacao ? ` · ${info.observacao}` : ''}
          </span>
        </Link>
        <div className="card-actions">
          <Link to={`/repertorio/${s.id}/tocar`} className="btn btn-primary btn-play">
            <IconPlay size={16} />
            Tocar
          </Link>
          <button className="btn btn-icon" onClick={() => duplicar(s.id)} aria-label={`Duplicar ${s.nome}`} title={`Duplicar ${s.nome}`}>
            <IconCopy size={18} />
          </button>
          <button className="btn btn-danger-ghost btn-icon" onClick={() => excluir(s.id, s.nome)} aria-label={`Excluir ${s.nome}`} title="Excluir repertório">
            <IconTrash size={18} />
          </button>
        </div>
      </li>
    );
  };

  return (
    <main className="page">
      <header className="page-head">
        <h1>Repertórios</h1>
        <button className="btn btn-primary" onClick={novo}>
          <IconPlus size={18} />
          Novo
        </button>
      </header>

      <div className={`hoje-banner tempo-${liturgiaHoje.cor}`} aria-live="polite">
        <LiturgiaBadge info={liturgiaHoje} prefixo="Hoje" />
      </div>

      {setlists === undefined ? (
        <LoadingState />
      ) : setlists.length === 0 ? (
        <EmptyState>
          <p>Nenhum repertório ainda.</p>
          <button className="btn btn-primary" onClick={novo}>
            Criar o primeiro repertório
          </button>
        </EmptyState>
      ) : (
        <>
          {ordenados.futuros.length > 0 && <ul className="cards">{ordenados.futuros.map((s, idx) => card(s, idx === 0))}</ul>}
          {ordenados.passados.length > 0 && (
            <>
              <h2 className="list-title">Anteriores</h2>
              <ul className="cards">{ordenados.passados.map((s) => card(s, false))}</ul>
            </>
          )}
        </>
      )}
    </main>
  );
}
