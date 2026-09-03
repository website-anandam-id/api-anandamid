import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SalesStatusController } from './sales-status.controller';
import { SalesStatusService } from './sales-status.service';
import { SalesStatus } from './entities/sales-status.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SalesStatus])],
  controllers: [SalesStatusController],
  providers: [SalesStatusService],
  exports: [SalesStatusService],
})
export class SalesStatusModule {}
