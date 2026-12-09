/**
 * Cede el hilo principal para que el navegador atienda clics y pinte entre un
 * paso pesado y el siguiente. `scheduler.yield()` reanuda la tarea al frente
 * de la cola; donde no existe, `setTimeout` es el respaldo.
 */
export function yieldToMain(): Promise<void> {
  const scheduler = (globalThis as any).scheduler;
  if (scheduler && typeof scheduler.yield === 'function') return scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}
