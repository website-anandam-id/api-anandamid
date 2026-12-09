/**
 * Channel pengiriman OTP.
 * Prioritas produk: 1) WHATSAPP (default), 2) EMAIL (fallback).
 */
export enum OtpChannel {
  WHATSAPP = 'whatsapp',
  EMAIL = 'email',
}

export const DEFAULT_OTP_CHANNEL = OtpChannel.WHATSAPP;
