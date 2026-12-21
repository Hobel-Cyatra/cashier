import type { Profile } from '../app.svelte.js';
export function emptyProfile(): Profile {
  return { name: '', username: '', address: '', mobile: '', email: '', phone: '', npwp: '' };
}
export function profileOf(p: Profile): Profile {
  const { name, username, address, mobile, email, phone, npwp } = p;
  return { name, username, address, mobile, email, phone, npwp };
}
export const digits = (text: string) => text.replace(/\D/g, '');
export function minimum(value: string, length: number, label: string) {
  return Array.from(value.trim()).length >= length
    ? ''
    : 'Masukkan ' + label + ' minimal ' + length + ' karakter.';
}
export function contactErrors({ mobile, phone }: Pick<Profile, 'mobile' | 'phone'>) {
  return {
    mobile:
      !mobile || /^081\d{6,}$/.test(mobile)
        ? ''
        : 'Masukkan nomor HP berawalan 081 dengan minimal 9 angka.',
    phone: !phone || /^\d{3,}$/.test(phone) ? '' : 'Masukkan minimal 3 angka untuk nomor telepon.',
  };
}
export function profileErrors(p: Profile) {
  return {
    name: minimum(p.name, 3, 'nama'),
    username: /^[a-z0-9]{3,}$/.test(p.username)
      ? ''
      : 'Gunakan minimal 3 huruf kecil atau angka tanpa spasi.',
    ...contactErrors(p),
    email:
      !p.email || /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(p.email)
        ? ''
        : 'Masukkan email yang valid, misalnya nama@toko.id.',
  };
}
export function passwordErrors(password: string, confirm: string) {
  return {
    password:
      Array.from(password).length >= 8 && /\p{Lu}/u.test(password) && /\p{Ll}/u.test(password)
        ? ''
        : 'Gunakan minimal 8 karakter dengan huruf besar dan kecil.',
    confirm: confirm && password === confirm ? '' : 'Ketik ulang password yang sama.',
  };
}
