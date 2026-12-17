declare const process: {
  cwd(): string;
  env: Record<string, string | undefined>;
};

declare const Buffer: {
  concat(list: Uint8Array[]): { toString(encoding?: string): string };
};

declare namespace NodeJS {
  interface ReadableStream {
    on(event: 'data', listener: (chunk: Uint8Array) => void): this;
    on(event: 'end', listener: () => void): this;
  }
}
