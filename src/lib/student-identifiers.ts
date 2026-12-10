const banglaDigits = "০১২৩৪৫৬৭৮৯";
const arabicIndicDigits = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(value: string) {
  return value
    .replace(/[০-৯]/g, (digit) => String(banglaDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(arabicIndicDigits.indexOf(digit)));
}

export function normalizeStudentRoll(value: string) {
  return normalizeDigits(value.trim()).toLowerCase();
}

export function normalizeRegistrationNumber(value: string) {
  return normalizeDigits(value.trim()).toUpperCase();
}
