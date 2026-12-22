import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ensureSeed, requestPersistentStorage } from './db/seed';
import { ensurePersonalSeed } from './db/seedPessoal';
import { useSettings } from './db/hooks';
import { useWakeLock } from './hooks/useWakeLock';
import { BottomNav } from './components/BottomNav';
import { Toaster } from './components/common';
import RepertoriosPage from './pages/RepertoriosPage';
import EditorRepertorioPage from './pages/EditorRepertorioPage';
import ExecucaoPage from './pages/ExecucaoPage';
import BibliotecaPage from './pages/BibliotecaPage';
import EditorMusicaPage from './pages/EditorMusicaPage';
import ImportarPage from './pages/ImportarPage';
import ConfigPage from './pages/ConfigPage';
import ImprimirPage from './pages/ImprimirPage';

const THEME_COLOR: Record<string, string> = {
  claro: '#F7F7F5',
  escuro: '#111214',
  contraste: '#000000',
};

function Layout() {
  const { pathname } = useLocation();
  const settings = useSettings();
  const telaCheia = /^\/repertorio\/[^/]+\/(tocar|imprimir)/.test(pathname);
  // Mantem a tela acesa por 5 min (ou o valor configurado) enquanto o app estiver em primeiro plano
  useWakeLock(true, settings.tempoTelaAcesaMin);

  useEffect(() => {
    document.documentElement.dataset.tema = settings.tema;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[settings.tema] ?? '#111214');
  }, [settings.tema]);

  return (
    <div className={`app ${telaCheia ? 'app-full' : ''}`}>
      <Routes>
        <Route path="/" element={<RepertoriosPage />} />
        <Route path="/repertorio/:id" element={<EditorRepertorioPage />} />
        <Route path="/repertorio/:id/tocar" element={<ExecucaoPage />} />
        <Route path="/repertorio/:id/imprimir" element={<ImprimirPage />} />
        <Route path="/biblioteca" element={<BibliotecaPage />} />
        <Route path="/biblioteca/:id" element={<EditorMusicaPage />} />
        <Route path="/importar" element={<ImportarPage />} />
        <Route path="/config" element={<ConfigPage />} />
      </Routes>
      {!telaCheia && <BottomNav />}
      <Toaster />
    </div>
  );
}

export default function App() {
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    ensureSeed()
      .then(() => ensurePersonalSeed())
      .catch((e) => console.error('Falha ao inicializar banco:', e))
      .finally(() => setPronto(true));
    requestPersistentStorage();
  }, []);

  if (!pronto) return null;
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  );
}
