import {
  Controller,
  Get,
  Post,
  Delete,
  Put,
  Patch,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BannerImageService } from './banner.service';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { randomUUID } from 'crypto';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard';
import { BadRequestException } from '@nestjs/common';

// 🔒 Hanya file gambar raster; SVG diblok (stored XSS) & mimetype harus cocok dgn ekstensi.
const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

const bannerUploadOptions = {
  storage: diskStorage({
    destination: './uploads/banner',
    filename: (req: any, file: Express.Multer.File, callback: any) => {
      const uniqueName = randomUUID() + extname(file.originalname);
      callback(null, uniqueName);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (
    req: any,
    file: Express.Multer.File,
    cb: (error: any, accept: boolean) => void,
  ) => {
    const ext = extname(file.originalname).toLowerCase();
    if (
      !ALLOWED_MIMETYPES.includes(file.mimetype) ||
      !ALLOWED_EXTENSIONS.includes(ext)
    ) {
      return cb(
        new BadRequestException(
          'Hanya file gambar JPG, PNG, WEBP, atau GIF yang diperbolehkan',
        ),
        false,
      );
    }
    cb(null, true);
  },
};

@Controller('banner-image')
export class BannerImageController {
  constructor(private readonly bannerService: BannerImageService) {}

  private parseArrayData(data: any): string[] | undefined {
    if (!data) return undefined;
    if (Array.isArray(data)) return data; 
    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        return data.split(',').map((item) => item.trim()).filter(Boolean);
      }
    }
    return undefined;
  }

  // PUBLIC: Storefront banner display
  @Get()
  async findAll() {
    return this.bannerService.findAll();
  }

  // PUBLIC: Storefront slot fetch
  @Get('slot/:slot')
  async findBySlot(@Param('slot') slot: string) {
    return this.bannerService.findBySlot(slot);
  }

  // PROTECTED: Admin only
  @Post('upload')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('file', bannerUploadOptions))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('slot') slot: string,
    @Body('promo') promo?: string, 
    @Body('categoryIds') rawCategoryIds?: any,
    @Body('brandIds') rawBrandIds?: any,
  ) {
    if (!file) {
      throw new Error('File tidak ditemukan');
    }
    if (!slot) {
      throw new Error('Slot tidak terkirim');
    }

    const categoryIds = this.parseArrayData(rawCategoryIds);
    const brandIds = this.parseArrayData(rawBrandIds);
    const imageUrl = `/uploads/banner/${file.filename}`;

    return this.bannerService.create(
      imageUrl,
      slot,
      categoryIds,
      brandIds,
      promo, 
    );
  }

  // PROTECTED: Admin only
  @Put(':id')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('file', bannerUploadOptions))
  async update(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('promo') promo?: string, 
    @Body('categoryIds') rawCategoryIds?: any,
    @Body('brandIds') rawBrandIds?: any,
  ) {
    const categoryIds = this.parseArrayData(rawCategoryIds);
    const brandIds = this.parseArrayData(rawBrandIds);
    
    if (!file) {
      throw new Error('File tidak ditemukan');
    }

    const imageUrl = `/uploads/banner/${file.filename}`;
    
    return this.bannerService.update(id, imageUrl, categoryIds, brandIds, promo); 
  }

  // PROTECTED: Admin only
  @Delete(':id')
  @UseGuards(JwtAdminGuard)
  async remove(@Param('id') id: string) {
    await this.bannerService.remove(id);
    return { message: 'Banner berhasil dihapus' };
  }

  // PROTECTED: Admin only
  @Patch(':id/title')
  @UseGuards(JwtAdminGuard)
  async updateTitle(
    @Param('id') id: string,
    @Body('title') title: string,
  ) {
    return this.bannerService.updateTitle(id, title);
  }

  // PROTECTED: Admin only
  @Patch(':id/slot')
  @UseGuards(JwtAdminGuard)
  async updateSlot(
    @Param('id') id: string,
    @Body('slot') slot: string,
  ) {
    return this.bannerService.updateSlot(id, slot);
  }

  // PROTECTED: Admin only
  @Patch(':id/metadata')
  @UseGuards(JwtAdminGuard)
  async updateMetadata(
    @Param('id') id: string,
    @Body() body: { slot?: string; promo?: string; categoryIds?: string[]; brandIds?: string[] },
  ) {
    return this.bannerService.updateMetadata(id, body);
  }
}