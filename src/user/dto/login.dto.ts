import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsEnum, IsString } from 'class-validator';
import { OtpChannel } from '../otp-channel';

export class LoginDto {
  @ApiProperty({ description: 'Alamat Email', example: 'aflah@example.com' })
  @IsNotEmpty({ message: 'Email wajib diisi' })
  @IsEmail({}, { message: 'Format email tidak valid' })
  email: string;

  @ApiProperty({ description: 'Password akun', example: 'SecurePass123!' })
  @IsNotEmpty({ message: 'Password wajib diisi' })
  @IsString()
  password: string;

  @ApiPropertyOptional({
    description:
      'Channel OTP bila akun belum terverifikasi. Default: whatsapp (No.1). Fallback: email.',
    enum: OtpChannel,
    example: OtpChannel.WHATSAPP,
    default: OtpChannel.WHATSAPP,
  })
  @IsOptional()
  @IsEnum(OtpChannel, { message: 'channel harus "email" atau "whatsapp"' })
  channel?: OtpChannel;
}
