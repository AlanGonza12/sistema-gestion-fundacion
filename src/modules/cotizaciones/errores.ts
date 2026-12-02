export class ErrorCotizaciones extends Error {
  constructor(message: string, readonly status = 400) { super(message); this.name = 'ErrorCotizaciones'; }
}
