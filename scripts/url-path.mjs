// Caminho de um pedido já decodificado e conferido (S2, D393). O portão do /supabase e os
// limitadores do serve.mjs comparam rotas: se comparassem o caminho cru, `%62ook_slot` escaparia do
// limite e `%61utomation_hook_fire` da lista de bloqueio, porque quem está atrás decodifica.

/**
 * Pathname decodificado de `raw` (caminho com ou sem query). null = recusar: não decodifica, ainda
 * tem `%` depois de decodificar (codificação dupla), barra invertida, `//` ou segmento `.`/`..`.
 */
export function canonicalPath(raw) {
  let pathname;
  try {
    pathname = new URL(raw, 'http://x').pathname;
  } catch {
    return null;
  }
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (/[%\\]|\/\/|\/\.\.?(?:\/|$)|[\u0000-\u001f]/.test(decoded)) return null;
  return decoded;
}
