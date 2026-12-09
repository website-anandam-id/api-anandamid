import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsEnum,
  IsString,
  IsEmail,
  ValidateIf,
} from 'class-validator';
import { OtpChannel } from '../otp-channel';

export class ResendOtpDto {
  @ApiPropertyOptional({
    description: 'Channel OTP. Default: whatsapp (No.1). Fallback: email.',
    enum: OtpChannel,
    example: OtpChannel.WHATSAPP,
  })
  @IsOptional()
  @IsEnum(OtpChannel, { message: 'channel harus "email" atau "whatsapp"' })
  channel?: OtpChannel;

  @ApiPropertyOptional({
    description: 'Email user — opsional bila channel = email',
    example: 'aflah@example.com',
  })
  @IsOptional()
  @ValidateIf((o) => typeof o.email === 'string' && o.email.trim().length > 0)
  @IsEmail({}, { message: 'Format email tidak valid' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Nomor WhatsApp — opsional bila channel = whatsapp',
    example: '081234567890',
  })
  @IsOptional()
  @ValidateIf((o) => typeof o.phone_number === 'string' && o.phone_number.trim().length > 0)
  @IsString()
  phone_number?: string;
}
