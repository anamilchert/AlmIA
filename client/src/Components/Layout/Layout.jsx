import { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from '../Sidebar/Sidebar';
import './Layout.css';

export default function Layout({ ativo, children }) {
  const [menuAberto, setMenuAberto] = useState(false);

  return (
    <div className="layout">
      <header className="layout-topbar">
        <button
          className="layout-menu-btn"
          onClick={() => setMenuAberto(true)}
          aria-label="Abrir menu"
        >
          <Menu size={22} />
        </button>
        <div className="layout-topbar-logo">
          <div className="layout-topbar-mark">A</div>
          <span>Almia</span>
        </div>
      </header>

      {menuAberto && <div className="layout-overlay" onClick={() => setMenuAberto(false)} />}

      <Sidebar ativo={ativo} aberto={menuAberto} onFechar={() => setMenuAberto(false)} />
      <main className="layout-main">{children}</main>
    </div>
  );
}