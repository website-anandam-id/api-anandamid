import {
  Controller,
  Get,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Param,
  Res,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtUserGuard } from '../user/guards/jwt-user.guard';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard';
import { diskStorage } from 'multer';
import { extname, join, basename } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { createReadStream } from 'fs';
import { statSync } from 'fs';
import type { Response } from 'express';

export const NPWP_STORAGE_DIR = join(
  process.cwd(),
  'private',
  'tax-invoices',
  'npwp',
);

const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.pdf'];

@Controller('tax-invoice')
export class TaxInvoiceController {
  /**
   * Upload NPWP document.
   * 🔒 Disimpan di ./private (BUKAN ./uploads) sehingga tidak bisa diakses
   * publik lewat static assets — hanya lewat endpoint ber-auth di bawah.
   */
  @Post('upload-npwp')
  @UseGuards(JwtUserGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: NPWP_STORAGE_DIR,
        filename: (req, file, cb) => {
          const ext = extname(file.originalname).toLowerCase();
          const filename = `npwp-${uuidv4()}${ext}`;
          cb(null, filename);
        },
      }),
      limits: {
        fileSize: 2 * 1024 * 1024, // 2MB
      },
      fileFilter: (req, file, cb) => {
        const ext = extname(file.originalname).toLowerCase();
        if (
          ALLOWED_MIMETYPES.includes(file.mimetype) &&
          ALLOWED_EXTENSIONS.includes(ext)
        ) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Format file tidak didukung. Gunakan JPG, PNG, atau PDF.',
            ),
            false,
          );
        }
      },
    }),
  )
  async uploadNpwp(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File tidak ditemukan');
    }

    // 🔒 Bukan URL file publik lagi — path API ber-auth.
    const url = `/api/v1/tax-invoice/npwp/${file.filename}`;

    return {
      success: true,
      data: {
        url,
        filename: file.filename,
        originalname: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
      },
    };
  }

  /**
   * Stream dokumen NPWP — hanya admin.
   * 🔒 Path traversal dicegah: hanya nama file (basename) dengan pola
   * npwp-<uuid>.<ext> yang diterima.
   */
  @Get('npwp/:filename')
  @UseGuards(JwtAdminGuard)
  async getNpwpFile(
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const safeName = basename(filename);
    if (
      !/^npwp-[0-9a-f-]{36}\.(jpg|jpeg|png|pdf)$/i.test(safeName) ||
      safeName !== filename
    ) {
      throw new BadRequestException('Nama file tidak valid');
    }

    const filePath = join(NPWP_STORAGE_DIR, safeName);
    try {
      statSync(filePath);
    } catch {
      throw new NotFoundException('File NPWP tidak ditemukan');
    }

    const ext = extname(safeName).toLowerCase();
    const mime =
      ext === '.pdf'
        ? 'application/pdf'
        : ext === '.png'
          ? 'image/png'
          : 'image/jpeg';

    res.setHeader('Content-Type', mime);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${safeName}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');

    const stream = createReadStream(filePath);
    stream.pipe(res);
  }
}
