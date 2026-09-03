import { Controller, Post, Body, Get, Param, Query, UseGuards } from "@nestjs/common";
import { CertificateService } from "./certificate.service";
import { CreateCertificateDto } from "./dto/create-certificate.dto";
import { JwtAdminGuard } from "../user/guards/jwt-admin.guard"; // Adjust relative path as needed

@Controller("certificates")
export class CertificateController {
  constructor(private readonly certificateService: CertificateService) {}

  // 🔒 PROTECTED: Admin Only
  @Post()
  @UseGuards(JwtAdminGuard)
  create(@Body() dto: CreateCertificateDto) {
    return this.certificateService.create(dto);
  }

  // 🌐 PUBLIC: Certificate verification
  @Get()
  findAll() {
    return this.certificateService.findAll();
  }

  // 🌐 PUBLIC: Certificate search
  @Get("search")
  search(@Query("q") q: string) {
    return this.certificateService.search(q);
  }
  
  // 🌐 PUBLIC: Certificate detail
  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.certificateService.findOneById(id);
  }
}