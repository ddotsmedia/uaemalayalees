import { describe, it, expect } from 'vitest';
import { authorization, sha256Hex } from '@/lib/sigv4';

// Published AWS Signature V4 test suite vector "get-vanilla" (GET / on example.amazonaws.com).
describe('SigV4 signer', () => {
  it('matches the AWS get-vanilla test vector', () => {
    const auth = authorization({
      method: 'GET',
      host: 'example.amazonaws.com',
      path: '/',
      payloadHash: sha256Hex(''),
      amzDate: '20150830T123600Z',
      region: 'us-east-1',
      service: 'service',
      accessKeyId: 'AKIDEXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
    });
    expect(auth).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31'
    );
  });
});
