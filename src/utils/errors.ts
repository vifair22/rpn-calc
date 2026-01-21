export function normalizeError(err: unknown) {
  const raw = err instanceof Error ? err.message : String(err);
  const map: Record<string, string> = {
    "need at least two values for addition": "Need 2 values",
    "need at least two values for subtraction": "Need 2 values",
    "need at least two values for multiplication": "Need 2 values",
    "need at least two values for division": "Need 2 values",
    "need at least two values for modulo": "Need 2 values",
    "need at least two values to swap": "Need 2 values",
    "need at least two values for power": "Need 2 values",
    "need at least one value for reciprocal": "Need 1 value",
    "need at least one value for square": "Need 1 value",
    "need at least one value for square root": "Need 1 value",
    "square root of negative": "Invalid",
    "need at least one value for negate": "Need 1 value",
    "exponent must be integer": "Int exponent",
    "exponent out of range": "Exponent range",
    "division by zero": "Div by 0",
    "invalid number": "Invalid",
    "number too large": "Too large",
    "overflow": "Overflow",
    "value is required": "Value required",
  };
  return map[raw] ?? raw;
}

export function isRecoverableError(message: string) {
  const recoverable = [
    "need at least two values",
    "division by zero",
    "invalid number",
    "value is required",
  ];
  return recoverable.some((text) => message.includes(text));
}
