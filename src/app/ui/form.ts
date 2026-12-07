import { HttpErrorResponse } from '@angular/common/http';

const pad = (n: number) => String(n).padStart(2, '0');

/** A Date as an `<input type="datetime-local">` value, in local time. */
export function toLocalInput(date: Date): string {
  return `${toDateInput(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** A Date as an `<input type="date">` value. */
export function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** An input's value back as a local Date; null when empty or unreadable. */
export function fromInput(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T00:00` : value);
  return isNaN(date.getTime()) ? null : date;
}

/** The backend's business code (`EVT-BUS-038`…), when it sent one. */
export function errorCode(error: unknown): string | undefined {
  return error instanceof HttpErrorResponse ? (error.error as { code?: string } | null)?.code : undefined;
}
