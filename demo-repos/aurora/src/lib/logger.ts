type Event = {
  name: string;
  at: string;
  detail?: Record<string, unknown>;
};

const buffer: Event[] = [];

export function logEvent(name: string, detail?: Record<string, unknown>): void {
  const event = { name, at: new Date().toISOString(), detail };
  buffer.push(event);
  if (buffer.length > 200) buffer.shift();
  console.log("[aurora]", event.name, event.detail ?? "");
}

export function recentEvents(): Event[] {
  return buffer.slice(-20);
}
