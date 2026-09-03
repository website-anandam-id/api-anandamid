import { Module, OnModuleInit } from '@nestjs/common';
import { TaxInvoiceController, NPWP_STORAGE_DIR } from './tax-invoice.controller';
import { mkdirSync } from 'fs';

@Module({
  imports: [],
  controllers: [TaxInvoiceController],
})
export class TaxInvoiceModule implements OnModuleInit {
  onModuleInit() {
    // Pastikan direktori privat tersedia sebelum upload pertama.
    mkdirSync(NPWP_STORAGE_DIR, { recursive: true });
  }
}
