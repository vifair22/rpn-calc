export function countDigits(value: string) {
  let count = 0;
  for (const ch of value) {
    if (ch >= "0" && ch <= "9") {
      count += 1;
    }
  }
  return count;
}

export function formatDisplayValue(raw: string) {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed === "-") {
    return trimmed;
  }
  return trimmed;
}

export function getDisplayMetrics(value: string) {
  if (!value) {
    return { count: 0, hasSign: false };
  }
  const hasSign = value.startsWith("-") || value.startsWith("+");
  let normalized = value;
  if (hasSign) {
    normalized = normalized.slice(1);
  }
  return { count: normalized.split(".").join("").length, hasSign };
}

export function formatFixed(raw: string, places: number) {
  let sign = "";
  let value = raw;
  if (value.startsWith("-")) {
    sign = "-";
    value = value.slice(1);
  }
  const parts = value.split(".");
  const intPart = parts[0] ?? "0";
  const fracPart = parts[1] ?? "";
  const rounded = roundToPlaces(intPart, fracPart, places);
  return `${sign}${rounded}`;
}

export function roundToPlaces(intPart: string, fracPart: string, places: number) {
  const paddedFrac = fracPart.padEnd(places + 1, "0");
  const roundDigit = paddedFrac[places] ?? "0";
  let frac = paddedFrac.slice(0, places);
  let intDigits = intPart === "" ? "0" : intPart;
  if (roundDigit >= "5") {
    let carry = 1;
    const fracArr = frac.split("");
    for (let i = fracArr.length - 1; i >= 0; i -= 1) {
      const next = fracArr[i].charCodeAt(0) - 48 + carry;
      if (next >= 10) {
        fracArr[i] = "0";
        carry = 1;
      } else {
        fracArr[i] = String.fromCharCode(48 + next);
        carry = 0;
        break;
      }
    }
    frac = fracArr.join("");
    if (carry === 1) {
      let carryInt = 1;
      const intArr = intDigits.split("");
      for (let i = intArr.length - 1; i >= 0; i -= 1) {
        const next = intArr[i].charCodeAt(0) - 48 + carryInt;
        if (next >= 10) {
          intArr[i] = "0";
          carryInt = 1;
        } else {
          intArr[i] = String.fromCharCode(48 + next);
          carryInt = 0;
          break;
        }
      }
      if (carryInt === 1) {
        intArr.unshift("1");
      }
      intDigits = intArr.join("");
    }
  }
  if (places === 0) {
    return intDigits;
  }
  return `${intDigits}.${frac}`;
}
