export function paginationSql(limit,offset) {
  // TiDB rejects the DOUBLE parameters sent by mysql2 for JavaScript numbers in LIMIT.
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(offset) || offset < 0) {
    throw new TypeError('Invalid SQL pagination.');
  }
  return ` LIMIT ${limit} OFFSET ${offset}`;
}
