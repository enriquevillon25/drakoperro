export const serviceMessage =
  'No pudimos completar la solicitud. Comprueba tu conexión e inténtalo de nuevo.';
export function codeMessage(
  result: Readonly<{ status: string; attemptsRemaining?: number }>,
): string {
  switch (result.status) {
    case 'incorrect':
      return `Código incorrecto. Te quedan ${result.attemptsRemaining ?? 0} intentos.`;
    case 'expired':
      return 'El código venció. Solicita uno nuevo para continuar.';
    case 'attempts-exhausted':
      return 'Usaste los cinco intentos de este código. Solicita otro cuando termine la espera.';
    case 'rejected':
      return 'Este código ya no está disponible. Vuelve a solicitarlo.';
    case 'invalid-input':
      return 'Escribe los seis dígitos del código.';
    case 'cooldown':
      return 'Espera unos segundos antes de pedir otro código.';
    default:
      return serviceMessage;
  }
}
