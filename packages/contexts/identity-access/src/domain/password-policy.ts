/** RN-IA-04. Sin exigencias adicionales de mayúsculas, símbolos o teléfono.
 * La representación técnica cuenta puntos de código Unicode y conserva el valor exacto.
 */
export function meetsLocalPasswordPolicy(password: string): boolean {
  return [...password].length >= 8;
}

/** Comprobación de una dirección individual, sin normalización implícita de correo. */
export function isSingleMailbox(email: string): boolean {
  return /^[^\s@<>,;\u0000]+@[^\s@<>,;\u0000]+$/u.test(email);
}
