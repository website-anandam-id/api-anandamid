import {
  Controller,
  Get,
  Param,
  UnauthorizedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { ImageDownloadService } from './image-download.service';

@Controller('tools')
export class ImageDownloadController {
  constructor(private readonly downloadService: ImageDownloadService) {}

  // URL yang diakses: GET /api/v1/tools/download-images/<secret>
  //
  // 🔒 Secret berasal dari environment (IMAGE_DOWNLOAD_SECRET), TIDAK di-hardcode.
  // Jika env tidak diset, endpoint sengaja dinonaktifkan (503) supaya tidak ada
  // jalur akses tanpa autentikasi yang valid.
  @Get('download-images/:password')
  triggerDownload(@Param('password') password: string) {
    const secret = process.env.IMAGE_DOWNLOAD_SECRET;

    if (!secret) {
      throw new ServiceUnavailableException(
        'Fitur download gambar dinonaktifkan. Set IMAGE_DOWNLOAD_SECRET untuk mengaktifkan.',
      );
    }

    const expected = Buffer.from(secret);
    const supplied = Buffer.from(String(password || ''));

    if (
      expected.length !== supplied.length ||
      !crypto.timingSafeEqual(expected, supplied)
    ) {
      throw new UnauthorizedException('Salah password bos!');
    }

    return this.downloadService.startDownloadProcess();
  }
}
