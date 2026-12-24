/**
 * Aceita só requisições feitas ao próprio computador (evita que um site aberto no navegador
 * alcance a rota por um domínio apontado para o endereço local).
 */
export function isLocalHost(host: string | null): boolean {
  return host !== null && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
}
