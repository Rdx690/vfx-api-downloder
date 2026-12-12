export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Range, X-API-Key',
  'Access-Control-Expose-Headers': 'Content-Disposition, Content-Length, Content-Range'
};

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' }
  });

export const fail = (e) => {
  const known = e instanceof ApiError;
  if (!known) console.error(e);
  return json(
    { success: false, error: { code: known ? e.code : 'INTERNAL_ERROR', message: known ? e.message : 'Unexpected server error' } },
    known ? e.status : 500
  );
};
