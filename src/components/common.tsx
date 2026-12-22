import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ALL_KEYS, normalizeKey } from '../lib/chords';
import { CORES_LITURGICAS, COR_HEX, COR_NOME, type CorLiturgica, type InfoLiturgica } from '../lib/liturgia';
import { onToast } from '../lib/ui';
import { IconClose, IconMinus, IconPlus } from './Icons';

export function KeySelect({
  value,
  onChange,
  original,
  label = 'Tom',
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  original?: string;
  label?: string;
  id?: string;
}) {
  const v = normalizeKey(value || '');
  const opcoes = ALL_KEYS.includes(v) || !v ? ALL_KEYS : [v, ...ALL_KEYS];
  const orig = original ? normalizeKey(original) : undefined;
  return (
    <label className="field field-inline">
      <span>{label}</span>
      <select id={id} value={v} onChange={(e) => onChange(e.target.value)} className="key-select">
        {!v && <option value="">—</option>}
        <optgroup label="Maiores">
          {opcoes.filter((k) => !k.endsWith('m')).map((k) => (
            <option key={k} value={k}>
              {k}
              {k === orig ? ' (original)' : ''}
            </option>
          ))}
        </optgroup>
        <optgroup label="Menores">
          {opcoes.filter((k) => k.endsWith('m')).map((k) => (
            <option key={k} value={k}>
              {k}
              {k === orig ? ' (original)' : ''}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 11,
  format,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  format?: (v: number) => string;
}) {
  return (
    <div className="field field-inline">
      <span>{label}</span>
      <div className="stepper">
        <button type="button" className="btn btn-icon" aria-label={`Diminuir ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <IconMinus size={18} />
        </button>
        <output aria-live="polite">{format ? format(value) : value}</output>
        <button type="button" className="btn btn-icon" aria-label={`Aumentar ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <IconPlus size={18} />
        </button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="btn btn-icon btn-ghost" onClick={onClose} aria-label="Fechar">
            <IconClose size={20} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

/**
 * Campo com salvamento automático: estado local para digitação fluida,
 * grava após uma pausa curta e sempre ao sair do campo / desmontar.
 */
export function AutoField({
  value,
  onSave,
  multiline,
  delay = 400,
  className = '',
  ...rest
}: {
  value: string;
  onSave: (v: string) => void;
  multiline?: boolean;
  delay?: number;
  className?: string;
  placeholder?: string;
  rows?: number;
  type?: string;
  inputMode?: 'text' | 'url';
  'aria-label'?: string;
  id?: string;
  spellCheck?: boolean;
  onBlurExtra?: (v: string) => void;
}) {
  const [local, setLocal] = useState(value);
  const focused = useRef(false);
  const pending = useRef<string | null>(null);
  const timer = useRef<number>();
  const saveRef = useRef(onSave);
  saveRef.current = onSave;

  useEffect(() => {
    if (!focused.current && pending.current === null) setLocal(value);
  }, [value]);

  const flush = () => {
    window.clearTimeout(timer.current);
    if (pending.current !== null) {
      saveRef.current(pending.current);
      pending.current = null;
    }
  };
  useEffect(() => flush, []);

  const change = (v: string) => {
    setLocal(v);
    pending.current = v;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, delay);
  };
  const { onBlurExtra, ...props } = rest;
  const common = {
    ...props,
    className: `input ${className}`,
    value: local,
    onFocus: () => (focused.current = true),
    onBlur: () => {
      focused.current = false;
      flush();
      onBlurExtra?.(local);
    },
  };
  return multiline ? (
    <textarea {...common} onChange={(e) => change(e.target.value)} />
  ) : (
    <input {...common} onChange={(e) => change(e.target.value)} />
  );
}

/** Marcador vertical de cor liturgica estilo fita de missal. */
export function CorDot({ cor }: { cor: CorLiturgica }) {
  return <span className={`dot dot-${cor}`} aria-hidden="true" title={`Cor litúrgica: ${COR_NOME[cor]}`} style={{ backgroundColor: COR_HEX[cor] }} />;
}

/** Selo com tempo litúrgico, cor e observação opcional (ex.: "Advento · roxo" ou "Advento · rosa · Domingo Gaudete"). */
export function LiturgiaBadge({
  info,
  prefixo,
  manual,
}: {
  info: InfoLiturgica;
  prefixo?: string;
  manual?: boolean;
}) {
  return (
    <span className={`liturgia-badge cor-${info.cor}`}>
      <CorDot cor={info.cor} />
      <span>
        {prefixo && <strong>{prefixo}: </strong>}
        <b>{info.tempo}</b> · {COR_NOME[info.cor]}
        {manual ? ' (manual)' : ''}
        {info.observacao ? ` · ${info.observacao}` : ''}
      </span>
    </span>
  );
}

/** Seletor "Cor da celebração": Automática (mostrando a cor calculada) ou escolha manual. */
export function CorCelebracaoPicker({
  corManual,
  corCalculada,
  onChange,
}: {
  corManual?: CorLiturgica | null;
  corCalculada: CorLiturgica;
  onChange: (v: CorLiturgica | null) => void;
}) {
  const auto = !corManual;
  return (
    <div className="tempo-picker" role="radiogroup" aria-label="Cor da celebração">
      <button
        type="button"
        role="radio"
        aria-checked={auto}
        className={`tempo-chip ${auto ? 'sel' : ''}`}
        onClick={() => onChange(null)}
      >
        <CorDot cor={corCalculada} />
        Automática ({COR_NOME[corCalculada]})
      </button>
      {CORES_LITURGICAS.map((c) => (
        <button
          key={c.valor}
          type="button"
          role="radio"
          aria-checked={corManual === c.valor}
          className={`tempo-chip ${corManual === c.valor ? 'sel' : ''}`}
          onClick={() => onChange(c.valor)}
        >
          <CorDot cor={c.valor} />
          {c.nome}
        </button>
      ))}
    </div>
  );
}

export function Toaster() {
  const [msgs, setMsgs] = useState<{ id: number; msg: string }[]>([]);
  useEffect(
    () =>
      onToast((msg) => {
        const id = Date.now() + Math.random();
        setMsgs((m) => [...m, { id, msg }]);
        setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 2600);
      }),
    [],
  );
  return (
    <div className="toaster" aria-live="polite">
      {msgs.map((m) => (
        <div key={m.id} className="toast">
          {m.msg}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function LoadingState({ label = 'Carregando...' }: { label?: string }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      {label}
    </div>
  );
}
