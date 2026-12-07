import { MigrationInterface, QueryRunner } from "typeorm";

export class AddAvailableBalanceModeToUserPreferences1796664392655 implements MigrationInterface {
    name = 'AddAvailableBalanceModeToUserPreferences1796664392655'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."user_preferences_available_balance_mode_enum" AS ENUM('CUMULATIVE', 'MONTHLY')`);
        await queryRunner.query(`ALTER TABLE "user_preferences" ADD "available_balance_mode" "public"."user_preferences_available_balance_mode_enum" NOT NULL DEFAULT 'CUMULATIVE'`);
        await queryRunner.query(`COMMENT ON COLUMN "user_preferences"."available_balance_mode" IS 'Whether a future month available balance carries what earlier months leave or covers only that month.'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`COMMENT ON COLUMN "user_preferences"."available_balance_mode" IS 'Whether a future month available balance carries what earlier months leave or covers only that month.'`);
        await queryRunner.query(`ALTER TABLE "user_preferences" DROP COLUMN "available_balance_mode"`);
        await queryRunner.query(`DROP TYPE "public"."user_preferences_available_balance_mode_enum"`);
    }

}
