const integer = new Intl.NumberFormat('id-ID');
const inputPattern = /^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{0,6})?$/;

export function units(canonical: string): bigint {
  if (!/^-?\d+(?:\.\d{1,6})?$/.test(canonical)) throw new RangeError('Invalid IDR amount');
  const [whole, fraction = ''] = canonical.split('.');
  return BigInt(whole + fraction.padEnd(6, '0'));
}

export function parseMoney(localized: string): bigint | null {
  if (!inputPattern.test(localized)) return null;
  const raw = localized.replaceAll('.', '').replace(/,$/, '').replace(',', '.');
  if (raw.replace(/^-?0*/, '').length > 20) return null;
  const amount = units(raw);
  return BigInt.asIntN(64, amount) === amount ? amount : null;
}

function display(amount: bigint, local: boolean): string {
  const digits = (amount < 0n ? -amount : amount).toString().padStart(7, '0');
  const whole = digits.slice(0, -6);
  const fraction = digits.slice(-6).replace(/0+$/, '');
  return (
    (amount < 0n ? '-' : '') +
    (local ? integer.format(BigInt(whole)) : whole) +
    (fraction ? (local ? ',' : '.') + fraction : '')
  );
}

export function decimal(amount: bigint): string {
  return display(amount, false);
}

export function formatMoney(amount: bigint): string {
  return display(amount, true);
}

export function moneyError(value: string, label: string): string {
  if (!value || parseMoney(value) !== null) return '';
  if (/,\d{7}/.test(value))
    return 'Masukkan maksimal 6 angka setelah koma. Hapus angka selebihnya.';
  if (inputPattern.test(value))
    return (
      label +
      ' di luar batas penyimpanan. Masukkan nilai antara -9.223.372.036.854,775808 dan 9.223.372.036.854,775807.'
    );
  return (
    label + ' tidak valid. Pisahkan ribuan dengan titik dan desimal dengan koma, misalnya 1.000,50.'
  );
}

export function editMoney(input: HTMLInputElement, event: Event, previous: string) {
  const raw = input.value;
  const change = event instanceof InputEvent ? event : undefined;
  // Only regroup separators we generated, never reinterpret a misplaced pasted dot.
  if (
    !inputPattern.test(raw) &&
    (!inputPattern.test(previous) ||
      !previous.includes('.') ||
      change?.data?.includes('.') ||
      (change?.inputType === 'insertFromPaste' && !change.data))
  )
    return raw;
  const plain = raw.replaceAll('.', '');
  if (plain.length > 21 || !inputPattern.test(plain)) return raw;
  const [whole = '', fraction] = plain.replace(/^-/, '').split(',');
  const next =
    (plain.startsWith('-') ? '-' : '') +
    integer.format(BigInt(whole)) +
    (fraction === undefined ? '' : ',' + fraction);
  if (next !== raw) {
    let digits = raw.slice(0, input.selectionStart ?? raw.length).replaceAll('.', '').length;
    let caret = 0;
    while (digits > 0 && caret < next.length) {
      if (next[caret++] !== '.') digits--;
    }
    if (change?.inputType === 'deleteContentForward' && next[caret] === '.') caret++;
    input.value = next;
    input.setSelectionRange(caret, caret);
  }
  return next;
}
