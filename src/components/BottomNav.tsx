import { NavLink } from 'react-router-dom';

const ITENS = [
  { to: '/', label: 'Repertórios', icon: '♫', end: true },
  { to: '/biblioteca', label: 'Biblioteca', icon: '▤', end: false },
  { to: '/importar', label: 'Importar', icon: '⇩', end: false },
  { to: '/config', label: 'Ajustes', icon: '⚙', end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {ITENS.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon" aria-hidden>
            {i.icon}
          </span>
          <span>{i.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
