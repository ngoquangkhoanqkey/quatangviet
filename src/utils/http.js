export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const notFound = () => new HttpError(404, 'Không tìm thấy nội dung bạn yêu cầu.');

export function pageNumber(raw) {
  const number = Number(raw);
  return Number.isSafeInteger(number) ? Math.max(1, Math.min(1000, number)) : 1;
}

export function rowId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d{0,9}$/.test(raw) || Number(raw) > 4294967295) {
    throw notFound();
  }
  return Number(raw);
}
