type CursorEvent = { id: string; observedAt: Date; correctedAt: Date | null };

export function liveEventCursorTime(event: CursorEvent): Date {
  return event.correctedAt ?? event.observedAt;
}

/** A correction is a new feed update for cursor purposes, but retains its original observedAt. */
export function mergeLiveEventPage<T extends CursorEvent>(observed: T[], corrected: T[], limit = 100): T[] {
  const byId = new Map([...observed, ...corrected].map((event) => [event.id, event]));
  return [...byId.values()]
    .sort((a, b) => liveEventCursorTime(a).getTime() - liveEventCursorTime(b).getTime() || a.id.localeCompare(b.id))
    .slice(0, limit);
}
