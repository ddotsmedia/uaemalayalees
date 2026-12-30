// Minimal typing for the qrcode package (no @types dependency added).
declare module 'qrcode' {
  export function toDataURL(text: string, options?: { margin?: number; width?: number }): Promise<string>;
}
