export class ActionError extends Error {
  code: string;
  constructor({ code, message }: { code: string; message?: string }) {
    super(message);
    this.name = 'ActionError';
    this.code = code;
  }
}

export function defineAction(options: unknown) {
  return options;
}

export function isInputError(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'type' in error && error.type === 'AstroActionInputError');
}

export const actions: Record<string, Record<string, () => Promise<{ data: unknown; error: unknown }>>> = new Proxy({}, {
  get: () => new Proxy({}, {
    get: () => () => {
      throw new Error('La prueba debe configurar explícitamente el mock de la acción invocada.');
    },
  }),
});
