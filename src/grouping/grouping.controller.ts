import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseInterceptors,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { diskStorage } from 'multer';
import { extname } from 'path';
import { BadRequestException } from '@nestjs/common';

import { GroupingService } from './grouping.service';
import { CreateGroupingDto } from './dto/create-grouping.dto';
import { UpdateGroupingDto } from './dto/update-grouping.dto';
import { AssignCategoryDto } from './dto/assign-category.dto';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard'; // Adjust relative path as needed

// 🔒 Hanya gambar raster; SVG diblok (stored XSS) & mimetype harus cocok dgn ekstensi.
const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

const multerOptions = {
  storage: diskStorage({
    destination: './uploads',
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `${file.fieldname}-${uniqueSuffix}${extname(file.originalname)}`);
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

@Controller('groupings')
export class GroupingController {
  constructor(private readonly service: GroupingService) {}

  // 🌐 PUBLIC: Catalog navigation
  @Get()
  findAll() {
    return this.service.findAll();
  }

  // 🌐 PUBLIC: Catalog navigation
  @Get('ungrouped')
  getUngrouped() {
    return this.service.getUngroupedCategories();
  }

  // 🌐 PUBLIC: Catalog navigation
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  // 🔥 HELPER PARSE
  private parseChildIds(body: any): string[] | undefined {
    const raw = body['child_ids[]'] || body.child_ids;
    if (!raw) return undefined;
    if (Array.isArray(raw)) return raw;
    return [raw];
  }

  // ================= CREATE =================
  // 🔒 PROTECTED: Admin Only
  @Post()
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('image', multerOptions))
  create(
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const dto: CreateGroupingDto = {
      name: body.name,
      image_url: file ? `/uploads/${file.filename}` : undefined,
      child_ids: this.parseChildIds(body) || [],
    };

    return this.service.create(dto);
  }

  // ================= UPDATE =================
  // 🔒 PROTECTED: Admin Only
  @Patch(':id')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('image', multerOptions))
  async update(
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const dto: UpdateGroupingDto = {
      name: body.name,
      image_url: file ? `/uploads/${file.filename}` : undefined,
      child_ids: this.parseChildIds(body), 
    };

    return this.service.update(id, dto);
  }

  // 🔒 PROTECTED: Admin Only
  @Patch(':id/assign')
  @UseGuards(JwtAdminGuard)
  assign(@Param('id') id: string, @Body() dto: AssignCategoryDto) {
    return this.service.assignCategories(id, dto.category_ids);
  }

  // 🔒 PROTECTED: Admin Only
  @Patch('remove-category/:categoryId')
  @UseGuards(JwtAdminGuard)
  remove(@Param('categoryId') categoryId: string) {
    return this.service.removeCategory(categoryId);
  }

  // 🔒 PROTECTED: Admin Only
  @Delete(':id')
  @UseGuards(JwtAdminGuard)
  delete(@Param('id') id: string) {
    return this.service.delete(id);
  }
}