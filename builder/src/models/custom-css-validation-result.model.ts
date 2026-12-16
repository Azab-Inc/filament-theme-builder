export type CustomCssValidationResult =
  | { valid: true; value: string }
  | { valid: false; error: string }
