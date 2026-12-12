import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiResponse,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { PricelistService } from './pricelist.service';
import { JwtAuthGuard } from 'src/auth/guards/jwt.guards';
import { JwtAdminGuard } from 'src/user/guards/jwt-admin.guard';

@ApiTags('Pricelist')
@Controller('pricelist')
export class PricelistController {
  constructor(private readonly service: PricelistService) {}

  @Post('upload/:type')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/pricelists',
        filename: (req, file, callback) => {
          const unique = Date.now();
          callback(null, unique + extname(file.originalname));
        },
      }),
      fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'application/pdf') {
          cb(new BadRequestException('Only PDF allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  async upload(
    @Param('type') type: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    return this.service.upload(type, file.filename);
  }

  /**
   * 🌐 PUBLIK: hanya pricelist yang di-publish. Halaman publik memakai
   * endpoint ini, jadi pricelist "Tidak Publish" tidak pernah sampai ke sana.
   */
  @Get()
  @ApiOperation({
    summary: 'Daftar pricelist yang di-publish (publik)',
    description:
      'Hanya mengembalikan pricelist dengan is_published = true. Untuk melihat semuanya, gunakan GET /pricelist/admin.',
  })
  findAllPublished() {
    return this.service.findAllPublished();
  }

  /**
   * 🔒 ADMIN: semua pricelist beserta status publish-nya.
   * Harus dideklarasikan sebelum `:type` supaya "admin" tidak tertangkap
   * sebagai sebuah type.
   */
  @Get('admin')
  @UseGuards(JwtAdminGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Daftar semua pricelist, termasuk yang tidak di-publish',
  })
  findAll() {
    return this.service.findAll();
  }

  @Patch('admin/:type/publish')
  @UseGuards(JwtAdminGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiParam({ name: 'type', enum: ['laptop', 'komponen'] })
  @ApiResponse({ status: 200, description: 'Status publish berhasil diubah' })
  @ApiResponse({ status: 404, description: 'Pricelist belum ada' })
  @ApiOperation({
    summary: 'Publish / Tidak Publish pricelist',
    description:
      'Body: { is_published: boolean }. Tidak mengubah updated_at, karena tanggal itu berarti kapan PDF diunggah.',
  })
  setPublished(
    @Param('type') type: string,
    @Body('is_published') isPublished: boolean,
  ) {
    if (typeof isPublished !== 'boolean') {
      throw new BadRequestException(
        'is_published wajib berupa boolean (true/false)',
      );
    }

    return this.service.setPublished(type, isPublished);
  }

  /** 🌐 PUBLIK: detail per tipe — 404 bila tipe tersebut tidak di-publish. */
  @Get(':type')
  findOne(@Param('type') type: string) {
    return this.service.findPublishedByType(type);
  }
}
