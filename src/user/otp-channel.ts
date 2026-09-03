/**
 * Channel pengiriman OTP.
 * Prioritas produk: 1) EMAIL (default), 2) WHATSAPP (pilihan kedua).
 */
export enum OtpChannel {
  EMAIL = 'email',
  WHATSAPP = 'whatsapp',
}

export const DEFAULT_OTP_CHANNEL = OtpChannel.EMAIL;
