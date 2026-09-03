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

import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create.category.dto';
import { UpdateCategoryDto } from './dto/update.category.dto';

import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard'; // Adjust relative path if needed

const ALLOWED_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

const multerConfig = {
  storage: diskStorage({
    destination: './uploads/categories',
    filename: (req, file, cb) => {
      const uniqueSuffix =
        Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `cat-${uniqueSuffix}${extname(file.originalname)}`);
    },
  }),
  fileFilter: (req: any, file: Express.Multer.File, cb: any) => {
    const ext = extname(file.originalname).toLowerCase();
    // 🔒 SVG dihapus dari daftar izin (stored XSS), dan mimetype HARUS cocok
    // dengan ekstensi — bukan salah satu dari keduanya.
    if (
      !ALLOWED_MIMETYPES.includes(file.mimetype) ||
      !ALLOWED_EXTENSIONS.includes(ext)
    ) {
      cb(new Error('Only PNG, JPG, WEBP allowed'), false);
      return;
    }
    cb(null, true);
  },
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
};

@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  // 🔒 PROTECTED: Admin Only
  @Post()
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('image', multerConfig))
  create(
    @Body() dto: CreateCategoryDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const imagePath = file
      ? `/uploads/categories/${file.filename}`
      : null;

    return this.categoryService.createCategory(dto, imagePath);
  }

  // 🔒 PROTECTED: Admin Only
  @Patch(':id')
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor('image', multerConfig))
  update(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const imagePath = file
      ? `/uploads/categories/${file.filename}`
      : undefined;

    return this.categoryService.updateCategory(id, dto, imagePath);
  }

  // 🌐 PUBLIC: Storefront & Customer Catalog
  @Get()
  findAll() {
    return this.categoryService.findAllCategory();
  }

  // 🌐 PUBLIC: Storefront & Customer Catalog
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.categoryService.findOneCategory(id);
  }

  // 🔒 PROTECTED: Admin Only
  @Delete(':id')
  @UseGuards(JwtAdminGuard)
  delete(@Param('id') id: string) {
    return this.categoryService.deleteCategory(id);
  }
}