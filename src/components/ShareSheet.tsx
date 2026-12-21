import { Link } from 'react-router-dom';
import { Modal } from './common';
import { copyText, nativeShare, openWhatsApp, toast } from '../lib/ui';

/** Opções de compartilhamento de um repertório. */
export function ShareSheet({
  setlistId,
  texto,
  textoLetras,
  titulo,
  onClose,
}: {
  setlistId: string;
  texto: string;
  textoLetras: string;
  titulo: string;
  onClose: () => void;
}) {
  const podeNativo = typeof navigator !== 'undefined' && !!navigator.share;
  return (
    <Modal title="Compartilhar repertório" onClose={onClose}>
      <pre className="share-preview">{texto}</pre>
      <div className="stack">
        <button className="btn btn-primary btn-block" onClick={() => openWhatsApp(texto)}>
          Enviar lista pelo WhatsApp
        </button>
        {podeNativo && (
          <button className="btn btn-block" onClick={() => nativeShare(texto, titulo)}>
            Compartilhar lista…
          </button>
        )}
        <button className="btn btn-block" onClick={async () => toast((await copyText(texto)) ? 'Lista copiada' : 'Não foi possível copiar')}>
          Copiar lista
        </button>
        <hr />
        <button className="btn btn-block" onClick={() => openWhatsApp(textoLetras)}>
          Enviar só as letras (cantores) pelo WhatsApp
        </button>
        <button className="btn btn-block" onClick={async () => toast((await copyText(textoLetras)) ? 'Letras copiadas' : 'Não foi possível copiar')}>
          Copiar só as letras
        </button>
        <hr />
        <Link className="btn btn-block" to={`/repertorio/${setlistId}/imprimir?modo=lista`}>
          PDF: lista com tons
        </Link>
        <Link className="btn btn-block" to={`/repertorio/${setlistId}/imprimir?modo=cifras`}>
          PDF: cifras completas
        </Link>
        <Link className="btn btn-block" to={`/repertorio/${setlistId}/imprimir?modo=letra`}>
          PDF: só letra (cantores)
        </Link>
      </div>
    </Modal>
  );
}
