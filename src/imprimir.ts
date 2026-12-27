// Al imprimir (o guardar como PDF), las listas se muestran completas con todos sus datos.
import { signal } from '@preact/signals';

export const imprimiendo = signal(false);

addEventListener('beforeprint', () => (imprimiendo.value = true));
addEventListener('afterprint', () => (imprimiendo.value = false));

export function imprimir(): void {
  imprimiendo.value = true;
  // Dos cuadros de espera: el primero dibuja las listas completas y el segundo las deja en pantalla.
  requestAnimationFrame(() => requestAnimationFrame(() => print()));
}
