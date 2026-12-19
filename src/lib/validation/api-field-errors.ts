export type ApiValidationDetails = {
  fieldErrors?: Record<string, string[]>;
  formErrors?: string[];
};

export type ApiErrorBody = {
  error?: string;
  details?: ApiValidationDetails;
};

/** First message per field from a Zod-style flatten() payload. */
export function flattenApiFieldErrors(
  details: ApiValidationDetails | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, messages] of Object.entries(details?.fieldErrors ?? {})) {
    const first = messages?.[0];
    if (first) out[key] = first;
  }
  return out;
}

export function parseApiValidationErrors(body: ApiErrorBody): {
  formError: string | null;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors = flattenApiFieldErrors(body.details);
  const formError =
    Object.keys(fieldErrors).length === 0 ? (body.error ?? "Request failed") : null;
  return { formError, fieldErrors };
}

/**
 * Scroll the first invalid control into view and focus it (mobile-first).
 * Fields must use `data-field="<key>"` on a focusable element.
 */
export function focusFirstFormFieldError(
  container: HTMLElement | null,
  fieldErrors: Record<string, string>,
  fieldOrder: string[],
): void {
  if (!container) return;
  const firstKey = fieldOrder.find((key) => fieldErrors[key]);
  if (!firstKey) return;
  const el = container.querySelector<HTMLElement>(`[data-field="${firstKey}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  el.focus();
}