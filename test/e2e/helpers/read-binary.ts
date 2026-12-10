import type { SupertestTest } from './auth-agent';

export const readBinary = (test: SupertestTest): SupertestTest =>
  test.buffer(true).parse((response, callback) => {
    const chunks: Buffer[] = [];

    response.on('data', (chunk: Buffer) => chunks.push(chunk));
    response.on('end', () => callback(null, Buffer.concat(chunks)));
  });
