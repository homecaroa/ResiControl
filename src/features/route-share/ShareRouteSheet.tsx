import { Copy, MessageCircle, Share2 } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { whatsappUrl } from '../../domain/routeShare';

/**
 * Vista previa del texto de la ruta y formas de enviarlo. El texto sale del móvil
 * solo cuando el usuario pulsa uno de los botones.
 */
export function ShareRouteSheet({ text, onClose }: { text: string; onClose: () => void }) {
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null);
  const canShare = typeof navigator.share === 'function';

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
  }

  const btn = 'flex h-13 items-center justify-center gap-2 rounded-2xl font-bold active:scale-[0.98]';
  return (
    <BottomSheet open title="Compartir ruta" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <pre
          aria-label="Texto de la ruta"
          className="max-h-[45dvh] select-text overflow-y-auto whitespace-pre-wrap break-words rounded-2xl bg-white p-4 font-sans text-sm shadow-sm"
        >
          {text}
        </pre>
        <a
          href={whatsappUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${btn} bg-[#075E54] text-white`}
        >
          <MessageCircle className="size-5" /> Enviar por WhatsApp
        </a>
        <div className="flex gap-2">
          <button type="button" onClick={() => void copy()} className={`${btn} flex-1 bg-white text-violet-700 shadow-sm`}>
            <Copy className="size-5" /> Copiar
          </button>
          {canShare && (
            <button
              type="button"
              onClick={() => void navigator.share({ text }).catch(() => {})}
              className={`${btn} flex-1 bg-white text-violet-700 shadow-sm`}
            >
              <Share2 className="size-5" /> Otras apps
            </button>
          )}
        </div>
        {copied && (
          <p role="status" className={`text-center text-sm font-semibold ${copied === 'ok' ? 'text-emerald-700' : 'text-red-700'}`}>
            {copied === 'ok' ? 'Texto copiado. Pégalo en el chat que quieras.' : 'No se pudo copiar: mantén pulsado el texto para copiarlo.'}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
