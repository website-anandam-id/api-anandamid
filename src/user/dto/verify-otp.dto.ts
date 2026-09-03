import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Length,
  IsOptional,
  IsEnum,
  IsEmail,
  Matches,
} from 'class-validator';
import { OtpChannel } from '../otp-channel';

export class VerifyOtpDto {
  @ApiPropertyOptional({
    description:
      'Channel OTP. Default: email. Jika tidak dikirim tapi hanya ada phone_number → dianggap whatsapp.',
    enum: OtpChannel,
    example: OtpChannel.EMAIL,
  })
  @IsOptional()
  @IsEnum(OtpChannel, { message: 'channel harus "email" atau "whatsapp"' })
  channel?: OtpChannel;

  @ApiPropertyOptional({
    description: 'Email user — wajib bila channel = email',
    example: 'aflah@example.com',
  })
  @IsOptional()
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Nomor WhatsApp — wajib bila channel = whatsapp',
    example: '081234567890',
  })
  @IsOptional()
  @Matches(/^(?:\+62|62|0)8[1-9][0-9]{7,11}$/, {
    message: 'Format nomor WhatsApp tidak valid.',
  })
  phone_number?: string;

  @ApiProperty({ description: 'Kode OTP 6-digit', example: '123456' })
  @IsNotEmpty({ message: 'Kode OTP wajib diisi' })
  @IsString()
  @Length(6, 6, { message: 'Kode OTP harus berupa 6 digit angka' })
  otp: string;
}
