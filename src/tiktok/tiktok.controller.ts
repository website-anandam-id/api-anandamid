import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { TiktokService } from './tiktok.service';
import { JwtAdminGuard } from '../user/guards/jwt-admin.guard'; // Adjust relative path as needed

@Controller('tiktok')
export class TiktokController {
  constructor(private readonly tiktokService: TiktokService) {}

  // 🌐 PUBLIC: Frontend live indicator banner
  @Get('live-status')
  getLiveStatus() {
    return this.tiktokService.getLiveStatus();
  }

  // 🔒 PROTECTED: Admin Only
  @Post('live-toggle')
  @UseGuards(JwtAdminGuard)
  setLiveStatus(@Body('is_live') isLive: boolean) {
    return this.tiktokService.setLiveStatus(isLive);
  }
}