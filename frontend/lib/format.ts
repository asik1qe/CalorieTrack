export function numberText(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function progressText(done = 0, total = 0) {
  if (!total) return '0 из 0';
  return `${done} из ${total}`;
}
