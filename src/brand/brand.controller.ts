import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  UploadedFile,
  UseInterceptors,
  Patch,
  Query,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";

import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { extname } from "path";

import { BrandService } from "./brand.service";
import { UpdateBrandDto } from "./dto/update-brand.dto";
import { JwtAdminGuard } from "../user/guards/jwt-admin.guard";

// 🔒 Hanya file gambar raster yang diizinkan — SVG di-block (stored XSS),
// dan mimetype HARUS cocok dengan ekstensi.
const ALLOWED_MIMETYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif"];

const brandStorage = diskStorage({
  destination: "./uploads/brands",
  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      extname(file.originalname);

    cb(null, uniqueName);
  },
});

const brandUpload = {
  storage: brandStorage,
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
          "Hanya file gambar JPG, PNG, WEBP, atau GIF yang diperbolehkan",
        ),
        false,
      );
    }
    cb(null, true);
  },
};

@Controller("brands")
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  // 🔒 PROTECTED: Admin Only
  @Post()
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor("image", brandUpload))
  create(
    @Body("name") name: string,
    @Body("is_active") isActiveStr?: string, 
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const imagePath = file
      ? `/uploads/brands/${file.filename}`
      : null;

    const is_active = isActiveStr === 'true';

    return this.brandService.create({ name, is_active }, imagePath);
  }

  // 🌐 PUBLIC: Storefront catalog
  @Get()
  findAll(@Query('is_active') isActive?: string) { 
    return this.brandService.findAll(isActive);
  }

  // 🌐 PUBLIC: Storefront catalog
  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.brandService.findOne(id);
  }

  // 🔒 PROTECTED: Admin Only
  @Put(":id")
  @UseGuards(JwtAdminGuard)
  @UseInterceptors(FileInterceptor("image", brandUpload))
  update(
    @Param("id") id: string,
    @Body() dto: UpdateBrandDto & { is_active?: string }, 
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const imagePath = file
      ? `/uploads/brands/${file.filename}`
      : undefined;

    return this.brandService.update(id, dto, imagePath);
  }

  // 🔒 PROTECTED: Admin Only
  @Delete(":id")
  @UseGuards(JwtAdminGuard)
  remove(@Param("id") id: string) {
    return this.brandService.delete(id);
  }

  // 🔒 PROTECTED: Admin Only
  @Patch(":id/assign-products")
  @UseGuards(JwtAdminGuard)
  assignProducts(
    @Param("id") id: string,
    @Body("product_ids") productIds: string[],
  ) {
    return this.brandService.assignProducts(id, productIds);
  }
}
