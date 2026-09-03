import {
  Controller,
  Get,
  Post,
  Body,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SalesStatusService } from './sales-status.service';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard';

@ApiTags('Sales Status')
@Controller('sales-status')
export class SalesStatusController {
  constructor(private readonly salesStatusService: SalesStatusService) {}

  /** 🌐 PUBLIC: status penjualan saat ini ({ is_open: true/false }). */
  @Get()
  @ApiOperation({ summary: 'Get sales status (Sales Open / Close)' })
  getStatus() {
    return this.salesStatusService.getStatus();
  }

  /** 🔒 ADMIN: ubah status penjualan. Body: { is_open: boolean }. */
  @Post()
  @UseGuards(JwtAdminGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Set sales status (admin only)' })
  async setStatus(
    @Req() req: { user?: { username?: string } },
    @Body('is_open') isOpen: boolean,
  ) {
    if (typeof isOpen !== 'boolean') {
      throw new BadRequestException(
        'is_open wajib berupa boolean (true/false)',
      );
    }
    return this.salesStatusService.setOpen(isOpen, req.user?.username);
  }
}
