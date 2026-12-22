import { Link } from 'react-router-dom';
import { Modal } from './common';
import { copyText, nativeShare, openWhatsApp, toast } from '../lib/ui';

/** Opcoes de compartilhamento de um repertorio. */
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
        <div>
          <h3 className="list-title">Lista</h3>
          <div className="share-grid">
            <button className="btn btn-primary" onClick={() => openWhatsApp(texto)}>
              WhatsApp
            </button>
            {podeNativo && (
              <button className="btn" onClick={() => nativeShare(texto, titulo)}>
                Compartilhar
              </button>
            )}
            <button className="btn" onClick={async () => toast((await copyText(texto)) ? 'Lista copiada' : 'Não foi possível copiar')}>
              Copiar
            </button>
          </div>
        </div>
        <div>
          <h3 className="list-title">Letra (cantores)</h3>
          <div className="share-grid">
            <button className="btn" onClick={() => openWhatsApp(textoLetras)}>
              WhatsApp
            </button>
            <button className="btn" onClick={async () => toast((await copyText(textoLetras)) ? 'Letra copiada' : 'Não foi possível copiar')}>
              Copiar
            </button>
          </div>
        </div>
        <div>
          <h3 className="list-title">PDF</h3>
          <div className="share-grid">
            <Link className="btn" to={`/repertorio/${setlistId}/imprimir?modo=lista`}>
              Lista com tons
            </Link>
            <Link className="btn" to={`/repertorio/${setlistId}/imprimir?modo=cifras`}>
              Cifras
            </Link>
            <Link className="btn" to={`/repertorio/${setlistId}/imprimir?modo=letra`}>
              Letra
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}
