import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  CreateDateColumn,
} from 'typeorm';

@Entity('price_lists')
export class PriceList {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  type: string;

  @Column()
  file_path: string;

  // Publish / Tidak Publish — hanya pricelist yang published yang tampil di
  // halaman publik. Defaults to true so a row created outside the admin panel
  // (or an upload on an existing type) stays visible.
  @Column({ default: true })
  is_published: boolean;

  @CreateDateColumn()
  created_at: Date;

  // Sengaja hanya di-update saat file/folder berubah, bukan saat toggle
  // publish: halaman publik memakai tanggal ini sebagai "Terakhir diperbarui",
  // yang harus tetap berarti "kapan PDF ini diunggah".
  @UpdateDateColumn()
  updated_at: Date;
}
