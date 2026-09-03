import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOtpChannel1790000000000 implements MigrationInterface {
    name = 'AddOtpChannel1790000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "otp_channel" character varying(10)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "otp_channel"`);
    }
}
