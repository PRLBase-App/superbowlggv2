export class TradingError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
