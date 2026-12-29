/**
 * Content-Security-Policy for HTML documents (T10.3).
 * Next.js reads `script-src 'nonce-…'` and `x-nonce` from the request to attach nonces.
 */
export function buildDocumentContentSecurityPolicy(input: {
  nonce: string;
  isDev: boolean;
}): string {
  const { nonce, isDev } = input;
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    isDev ? "'unsafe-eval'" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const styleSrc = isDev
    ? "'self' 'unsafe-inline'"
    : `'self' 'nonce-${nonce}'`;

  const cspHeader = `
    default-src 'self';
    script-src ${scriptSrc};
    style-src ${styleSrc};
    img-src 'self' blob: data: https://image.mux.com;
    font-src 'self';
    connect-src 'self' https://*.mux.com;
    media-src 'self' blob: https://stream.mux.com https://image.mux.com;
    object-src 'none';
    base-uri 'self';
    form-action 'self';
    frame-ancestors 'none';
    upgrade-insecure-requests;
  `;

  return cspHeader.replace(/\s{2,}/g, " ").trim();
}

/** Minimal CSP for JSON/API responses (no document scripts). */
export function buildApiContentSecurityPolicy(): string {
  return "default-src 'none'; frame-ancestors 'none'";
}