import { ApiError } from './errors.js';

/**
 * Normalizes a phone number or WhatsApp JID into candidate digit strings / JIDs.
 * Handles 10-digit local numbers (e.g. Mexico 52 -> 521 / 52), international numbers, and group JIDs.
 */
export function normalizePhoneInput(rawPhone, defaultCountryCode = '52') {
  const input = String(rawPhone || '').trim();
  if (!input) {
    throw new ApiError(400, 'El número de teléfono destino (to) es obligatorio.', 'INVALID_PHONE');
  }

  // Already a WhatsApp group or explicit JID
  if (input.endsWith('@g.us') || input.endsWith('@c.us') || input.endsWith('@lid')) {
    return {
      isGroup: input.endsWith('@g.us'),
      explicitJid: input,
      primaryDigits: input.replace(/@.+$/, '').replace(/\D/g, ''),
      candidates: [input.replace(/@.+$/, '').replace(/\D/g, '')],
    };
  }

  let digits = input.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new ApiError(
      400,
      `Número de teléfono inválido ('${rawPhone}'). Debe tener entre 10 y 15 dígitos.`,
      'INVALID_PHONE'
    );
  }

  const cc = String(defaultCountryCode || '52').replace(/\D/g, '') || '52';
  const candidates = [];

  if (cc === '52') {
    if (digits.length === 10) {
      // Mexico mobile numbers on WhatsApp historically use 521 + 10 digits, sometimes 52 + 10 digits
      candidates.push(`521${digits}`, `52${digits}`);
      digits = `521${digits}`;
    } else if (digits.length === 12 && digits.startsWith('52')) {
      const local10 = digits.slice(2);
      candidates.push(`521${local10}`, digits);
      digits = `521${local10}`;
    } else if (digits.length === 13 && digits.startsWith('521')) {
      const local10 = digits.slice(3);
      candidates.push(digits, `52${local10}`);
    } else {
      candidates.push(digits);
    }
  } else {
    if (digits.length === 10 && !digits.startsWith(cc)) {
      digits = `${cc}${digits}`;
    }
    candidates.push(digits);
  }

  return {
    isGroup: false,
    explicitJid: null,
    primaryDigits: digits,
    candidates: Array.from(new Set(candidates)),
  };
}
