import React, { useEffect, useId, useRef } from 'react';

export interface ConfirmRequest {
  title: string;
  body: string;
  /** Texto del botón que ejecuta la acción. */
  confirm: string;
  onConfirm: () => void;
}

/**
 * Confirmación modal para acciones destructivas, sobre <dialog> nativo:
 * showModal() pone la página inerte, contiene el foco, cierra con Esc y lo
 * devuelve al botón que la abrió, sin código propio para nada de eso.
 * `closedby="any"` añade el cierre al pulsar fuera donde está soportado; donde
 * no, Esc y Cancelar siguen funcionando.
 */
export const ConfirmDialog: React.FC<{ request: ConfirmRequest | null; onClose: () => void }> = ({
  request,
  onClose,
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const pending = useRef<ConfirmRequest | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !request) return;
    pending.current = request;
    if (!dialog.open) dialog.showModal();
  }, [request]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      {...({ closedby: 'any' } as any)}
      onClose={() => {
        const dialog = ref.current;
        const choice = dialog?.returnValue ?? '';
        // Esc y el clic fuera no dejan valor; un valor viejo no debe colarse.
        if (dialog) dialog.returnValue = '';
        const current = pending.current;
        pending.current = null;
        onClose();
        if (choice === 'confirm') current?.onConfirm();
      }}
    >
      <h1 id={titleId} className="text-[0.9375rem] font-semibold tracking-tight text-ink">
        {request?.title}
      </h1>
      <p id={bodyId} className="mt-2 text-[0.8125rem] leading-relaxed text-ink-2">
        {request?.body}
      </p>
      <form method="dialog" className="mt-5 flex justify-end gap-2">
        {/* La acción segura va primero: es la que recibe el foco al abrir. */}
        <button className="btn" value="cancel">
          Cancelar
        </button>
        <button className="btn btn-danger" value="confirm">
          {request?.confirm}
        </button>
      </form>
    </dialog>
  );
};
