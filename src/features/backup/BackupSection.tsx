import { Download, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Section } from '../../components/Section';
import { formatDateTime } from '../../lib/dates';
import { plural } from '../../lib/text';
import { backupFileName, makeBackup, parseBackup, type ParsedBackup } from '../../store/backup';
import { useData } from '../../store/DataContext';

type Msg = { kind: 'ok' | 'error'; text: string } | null;

/** Exportar todo a un archivo y restaurarlo. Única protección si se borran los datos del navegador o se cambia de móvil. */
export function BackupSection() {
  const { tasks, notes, route, today, replaceAll } = useData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  function exportBackup() {
    const json = JSON.stringify(makeBackup({ tasks: [...tasks], notes: { ...notes }, route }, new Date().toISOString()), null, 1);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName(today);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMsg({ kind: 'ok', text: `Copia descargada (${plural(tasks.length, 'tarea', 'tareas')}). Guárdala fuera del móvil, p. ej. en Drive.` });
  }

  async function onFile(file: File | undefined) {
    setPending(null);
    if (!file) return;
    try {
      setPending(parseBackup(await file.text()));
      setMsg(null);
    } catch (e) {
      setMsg({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo leer el archivo.' });
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    setBusy(true);
    try {
      await replaceAll(pending.state);
      setMsg({ kind: 'ok', text: `Copia restaurada: ${plural(pending.state.tasks.length, 'tarea', 'tareas')}.` });
      setPending(null);
    } catch {
      setMsg({ kind: 'error', text: 'No se pudo restaurar. Tus datos actuales no se han modificado.' });
    } finally {
      setBusy(false);
    }
  }

  const btn = 'flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-white font-bold text-violet-700 shadow-sm active:scale-[0.98]';
  return (
    <Section title="Copia de seguridad">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Guarda en un archivo todas las tareas y notas. Úsalo si cambias de móvil o se borran los datos de Chrome.
        </p>
        <div className="flex gap-2">
          <button type="button" className={btn} onClick={exportBackup}>
            <Download className="size-5" /> Exportar
          </button>
          <button type="button" className={btn} onClick={() => fileInput.current?.click()}>
            <Upload className="size-5" /> Restaurar
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Archivo de copia"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = ''; // permite elegir el mismo archivo otra vez
            }}
          />
        </div>

        {pending && (
          <div role="alertdialog" aria-label="Confirmar restauración" className="flex flex-col gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
            <p>
              Copia del <strong>{formatDateTime(pending.exportedAt)}</strong> con{' '}
              <strong>{plural(pending.state.tasks.length, 'tarea', 'tareas')}</strong>. Sustituirá{' '}
              <strong>todos</strong> los datos actuales ({plural(tasks.length, 'tarea', 'tareas')}).
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void confirmRestore()} className="h-11 flex-1 rounded-xl bg-red-600 font-bold text-white disabled:opacity-60">
                Sustituir datos
              </button>
              <button type="button" onClick={() => setPending(null)} className="h-11 flex-1 rounded-xl bg-white font-bold">
                Cancelar
              </button>
            </div>
          </div>
        )}
        {msg && (
          <p role="status" className={`rounded-2xl p-3 text-sm font-semibold ${msg.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
            {msg.text}
          </p>
        )}
      </div>
    </Section>
  );
}
