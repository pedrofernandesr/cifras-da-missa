import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSetlists, useSettings } from '../db/hooks';
import { repo } from '../db';
import { CorDot, EmptyState, LiturgiaBadge } from '../components/common';
import { ddmm, ddmmyyyy, diaSemana, todayISO } from '../lib/format';
import { nextSundayISO } from '../lib/display';
import { COR_NOME, liturgiaDaMissa, liturgiaDoDia } from '../lib/liturgia';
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

  const card = (s: NonNullable<typeof setlists>[number]) => {
    const n = s.itens.length;
    const info = liturgiaDaMissa(s.data, s.corManual, settings.usarRosa);
    return (
      <li key={s.id} className={`card setlist-card tempo-${info.cor}`}>
        <Link to={`/repertorio/${s.id}`} className="setlist-link">
          <span className="setlist-name">
            <CorDot cor={info.cor} /> {s.nome}
          </span>
          <small>
            {s.data === hoje && <span className="badge">Hoje</span>} {diaSemana(s.data)}, {ddmmyyyy(s.data)} · <b>{info.tempo}</b> ({COR_NOME[info.cor]})
            {info.observacao ? ` · ${info.observacao}` : ''} · {n} {n === 1 ? 'música' : 'músicas'}
          </small>
        </Link>
        <div className="card-actions">
          <Link to={`/repertorio/${s.id}/tocar`} className="btn btn-primary btn-play">
            ▶ Tocar
          </Link>
          <button className="btn" onClick={() => duplicar(s.id)}>
            Duplicar
          </button>
          <button className="btn btn-danger-ghost" onClick={() => excluir(s.id, s.nome)}>
            Excluir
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
          + Novo
        </button>
      </header>

      <div className={`hoje-banner tempo-${liturgiaHoje.cor}`} aria-live="polite">
        <LiturgiaBadge info={liturgiaHoje} prefixo="Hoje" />
      </div>

      {setlists === undefined ? null : setlists.length === 0 ? (
        <EmptyState>
          <p>Nenhum repertório ainda.</p>
          <button className="btn btn-primary" onClick={novo}>
            Criar o primeiro repertório
          </button>
        </EmptyState>
      ) : (
        <>
          {ordenados.futuros.length > 0 && <ul className="cards">{ordenados.futuros.map(card)}</ul>}
          {ordenados.passados.length > 0 && (
            <>
              <h2 className="list-title">Anteriores</h2>
              <ul className="cards">{ordenados.passados.map(card)}</ul>
            </>
          )}
        </>
      )}
    </main>
  );
}
