import { createHash, createHmac } from 'node:crypto';

// AWS Signature Version 4 for S3-compatible storage (Cloudflare R2). No SDK dependency.

export function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

export function signingKey(secret: string, date: string, region: string, service: string): Buffer {
  const kDate = hmac(`AWS4${secret}`, date);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

export type SignInput = {
  method: string;
  host: string;
  path: string; // already URI-encoded, starts with /
  headers?: Record<string, string>; // extra headers to sign (lowercase names)
  payloadHash: string;
  amzDate: string; // yyyymmddTHHMMSSZ
  region: string;
  service: string;
  accessKeyId: string;
  secretAccessKey: string;
};

// Returns the Authorization header value for a request.
export function authorization(input: SignInput): string {
  const headers: Record<string, string> = {
    host: input.host,
    'x-amz-date': input.amzDate,
    ...Object.fromEntries(Object.entries(input.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v])),
  };
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map(n => `${n}:${headers[n].trim()}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalRequest = [
    input.method,
    input.path,
    '', // no query string
    canonicalHeaders,
    signedHeaders,
    input.payloadHash,
  ].join('\n');

  const date = input.amzDate.slice(0, 8);
  const scope = `${date}/${input.region}/${input.service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', input.amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
  const signature = createHmac('sha256', signingKey(input.secretAccessKey, date, input.region, input.service))
    .update(stringToSign)
    .digest('hex');

  return `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}
