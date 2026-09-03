import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SalesStatus } from './entities/sales-status.entity';

export const SALES_CLOSED_MESSAGE =
  'Penjualan sedang ditutup. Checkout dan pembayaran tidak dapat diproses saat ini.';

@Injectable()
export class SalesStatusService {
  constructor(
    @InjectRepository(SalesStatus)
    private readonly salesStatusRepo: Repository<SalesStatus>,
  ) {}

  /** Baca status penjualan; kalau baris belum ada, buat default (open). */
  async getStatus(): Promise<{ is_open: boolean }> {
    let data = await this.salesStatusRepo.findOne({ where: {} });
    if (!data) {
      data = await this.salesStatusRepo.save({
        is_open: true,
        updated_by: null,
      });
    }
    return { is_open: data.is_open };
  }

  /** Set status penjualan (Sales Open = true / Sales Close = false). */
  async setOpen(isOpen: boolean, by?: string): Promise<{ is_open: boolean }> {
    let data = await this.salesStatusRepo.findOne({ where: {} });
    if (!data) {
      data = this.salesStatusRepo.create({
        is_open: isOpen,
        updated_by: by ?? null,
      });
    } else {
      data.is_open = isOpen;
      data.updated_by = by ?? data.updated_by;
    }
    await this.salesStatusRepo.save(data);
    return { is_open: data.is_open };
  }

  /**
   * Lempar error 403 bila penjualan sedang ditutup (Sales Close).
   * Dipanggil dari service order/payment sebelum membuat pesanan/token pembayaran.
   */
  async assertOpen(): Promise<void> {
    const { is_open } = await this.getStatus();
    if (!is_open) {
      throw new HttpException(SALES_CLOSED_MESSAGE, HttpStatus.FORBIDDEN);
    }
  }
}
