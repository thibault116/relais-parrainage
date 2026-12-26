/** Le bonnet de Noël, jusqu'au 1er janvier 2027 inclus. */
export const bonnet = (now = new Date()) => now < new Date(2027, 0, 2);
