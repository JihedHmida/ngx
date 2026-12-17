import { AES } from 'crypto-es/lib/aes';
import { Utf8 } from 'crypto-es/lib/core';

export function encryptText(plainText: string, encryptionKey: string): string {
  return AES.encrypt(plainText, encryptionKey).toString();
}

/** Returns an empty string when the key is wrong or the text is not valid ciphertext. */
export function decryptText(encryptedText: string, encryptionKey: string): string {
  try {
    return AES.decrypt(encryptedText, encryptionKey).toString(Utf8);
  } catch {
    return '';
  }
}
