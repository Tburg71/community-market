/** Rating window end from picked_up_ts + configured days (calendar days, UTC). */
export function trustRatingWindowEndsAt(
  pickedUpAt: Date,
  windowDays: number,
): Date {
  const end = new Date(pickedUpAt.getTime());
  end.setUTCDate(end.getUTCDate() + windowDays);
  return end;
}

export function isTrustRatingWindowOpen(
  pickedUpAt: Date,
  windowDays: number,
  now: Date,
): boolean {
  return now.getTime() < trustRatingWindowEndsAt(pickedUpAt, windowDays).getTime();
}