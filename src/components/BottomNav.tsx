import { NavLink } from 'react-router-dom';
import { IconImport, IconLibrary, IconSetlists, IconSettings } from './Icons';

const ITENS = [
  { to: '/', label: 'Repertórios', Icon: IconSetlists, end: true },
  { to: '/biblioteca', label: 'Biblioteca', Icon: IconLibrary, end: false },
  { to: '/importar', label: 'Importar', Icon: IconImport, end: false },
  { to: '/config', label: 'Ajustes', Icon: IconSettings, end: false },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      {ITENS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <Icon size={20} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
