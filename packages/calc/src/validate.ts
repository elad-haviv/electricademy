export function assertFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new Error(`${name} must be a finite number`);
}

export function assertPositive(value: number, name: string): void {
  assertFinite(value, name);
  if (value <= 0) throw new Error(`${name} must be greater than zero`);
}

export function assertFraction(value: number, name: string, allowZero = false): void {
  assertFinite(value, name);
  if (value > 1 || value < 0 || (!allowZero && value === 0)) {
    throw new Error(`${name} must be ${allowZero ? "between 0 and 1" : "greater than 0 and at most 1"}`);
  }
}
