import { useState } from 'react';
import { useTags } from '../db/hooks';
import { repo } from '../db';
import type { TagTipo } from '../db/types';

const GRUPOS: { tipo: TagTipo; nome: string }[] = [
  { tipo: 'momento', nome: 'Momento da missa' },
  { tipo: 'tempo', nome: 'Tempo litúrgico' },
  { tipo: 'outro', nome: 'Outras' },
];

/** Seleção de tags (chips) com criação de novas tags. */
export function TagPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const tags = useTags() ?? [];
  const [nova, setNova] = useState('');
  const toggle = (nome: string) => onChange(value.includes(nome) ? value.filter((t) => t !== nome) : [...value, nome]);
  const conhecidas = new Set(tags.map((t) => t.nome));
  const orfas = value.filter((v) => !conhecidas.has(v));

  const adicionar = async () => {
    const nome = nova.trim();
    if (!nome) return;
    await repo.tags.create(nome, 'outro');
    if (!value.includes(nome)) onChange([...value, nome]);
    setNova('');
  };

  return (
    <div className="tag-picker">
      {GRUPOS.map((g) => {
        const lista = tags.filter((t) => t.tipo === g.tipo);
        if (!lista.length && g.tipo !== 'outro') return null;
        return (
          <div key={g.tipo} className="tag-group">
            <span className="tag-group-name">{g.nome}</span>
            <div className="chips">
              {lista.map((t) => (
                <button type="button" key={t.id} className={`chip ${value.includes(t.nome) ? 'sel' : ''}`} aria-pressed={value.includes(t.nome)} onClick={() => toggle(t.nome)}>
                  {t.nome}
                </button>
              ))}
              {g.tipo === 'outro' &&
                orfas.map((t) => (
                  <button type="button" key={t} className="chip sel" aria-pressed onClick={() => toggle(t)}>
                    {t}
                  </button>
                ))}
            </div>
          </div>
        );
      })}
      <div className="row">
        <label htmlFor="tag-picker-new" className="sr-only">
          Nova tag
        </label>
        <input
          id="tag-picker-new"
          className="input"
          placeholder="Nova tag..."
          value={nova}
          onChange={(e) => setNova(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), adicionar())}
        />
        <button type="button" className="btn" onClick={adicionar}>
          Adicionar
        </button>
      </div>
    </div>
  );
}
