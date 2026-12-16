export const ID_TYPES = [
  "PhilSys National ID",
  "Driver's license",
  "Passport",
  "UMID",
  "SSS ID",
  "PRC ID",
  "Postal ID",
  "Voter's ID",
  "Senior citizen ID",
  "PWD ID",
  "Other government-issued ID",
] as const;

export function isIdType(value: string): boolean {
  return (ID_TYPES as readonly string[]).includes(value);
}

export const ID_MAX_BYTES = 4 * 1024 * 1024;