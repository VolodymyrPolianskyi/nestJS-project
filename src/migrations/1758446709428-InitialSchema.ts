import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1758446709428 implements MigrationInterface {
    name = 'InitialSchema1758446709428'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."venues_type_enum" AS ENUM('PERSONAL', 'GROUP')`);
        await queryRunner.query(`CREATE TABLE "venues" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "type" "public"."venues_type_enum" NOT NULL, "capacity" integer NOT NULL, "locationMetadata" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cb0f885278d12384eb7a81818be" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."payments_status_enum" AS ENUM('PENDING', 'SUCCEEDED', 'REFUNDED', 'FAILED')`);
        await queryRunner.query(`CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "stripePaymentIntentId" character varying, "stripeChargeId" character varying, "userId" uuid NOT NULL, "amountPLN" integer NOT NULL, "currency" character varying NOT NULL DEFAULT 'PLN', "status" "public"."payments_status_enum" NOT NULL DEFAULT 'PENDING', "metadata" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."bookings_status_enum" AS ENUM('CONFIRMED', 'CANCELLED', 'REFUNDED')`);
        await queryRunner.query(`CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "trainingEventId" uuid NOT NULL, "status" "public"."bookings_status_enum" NOT NULL DEFAULT 'CONFIRMED', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "paymentId" uuid, "seatNumber" integer, CONSTRAINT "UQ_a04d0c1af85b5739c52abe1dc1f" UNIQUE ("userId", "trainingEventId"), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."subscription_packages_type_enum" AS ENUM('PACKAGE_4', 'PACKAGE_8')`);
        await queryRunner.query(`CREATE TABLE "subscription_packages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "type" "public"."subscription_packages_type_enum" NOT NULL, "remainingSessions" integer NOT NULL, "purchasedAt" TIMESTAMP NOT NULL, "expiresAt" TIMESTAMP, "paymentId" uuid, CONSTRAINT "PK_1f6f3a0eb04062c80a9acf24a8e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TYPE "public"."users_role_enum" AS ENUM('CLIENT', 'OWNER')`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "name" character varying NOT NULL, "phone" character varying, "isEmailVerified" boolean NOT NULL DEFAULT false, "role" "public"."users_role_enum" NOT NULL DEFAULT 'CLIENT', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "recurrence_rules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "rruleString" character varying NOT NULL, "startTime" TIME NOT NULL, "endDate" TIMESTAMP, "title" character varying, "description" character varying, "durationMinutes" integer, "capacity" integer, "pricePLN" integer, "venueId" uuid NOT NULL, "createdBy" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6bc19c65df8c43245ba79852966" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "training_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying NOT NULL, "description" character varying, "venueId" uuid NOT NULL, "startAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endAt" TIMESTAMP WITH TIME ZONE NOT NULL, "capacity" integer, "trainerId" uuid NOT NULL, "pricePLN" integer, "recurringRuleId" uuid, "isCancelled" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_90742f2f0bb03c9b00b6e75940e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_972db115a6a4610052503e1ca3" ON "training_events" ("startAt") `);
        await queryRunner.query(`ALTER TABLE "payments" ADD CONSTRAINT "FK_d35cb3c13a18e1ea1705b2817b1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_38a69a58a323647f2e75eb994de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_78b711fff2bc753d492812d6808" FOREIGN KEY ("trainingEventId") REFERENCES "training_events"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookings" ADD CONSTRAINT "FK_b6e3240be778554ea319f316841" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscription_packages" ADD CONSTRAINT "FK_636ac2762d4f095de1cd6c67c06" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "subscription_packages" ADD CONSTRAINT "FK_a8de068f1a9af88dd052c2a706f" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recurrence_rules" ADD CONSTRAINT "FK_3f17b2a2aaf8f4b775bd2ff9ede" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "recurrence_rules" ADD CONSTRAINT "FK_678feaa8db12eb65707e72d4250" FOREIGN KEY ("createdBy") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "training_events" ADD CONSTRAINT "FK_4e7ebe26542bb42de8525c573e6" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "training_events" ADD CONSTRAINT "FK_fa1c95b2b0c671ff492ee522777" FOREIGN KEY ("trainerId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "training_events" ADD CONSTRAINT "FK_5adecc007fba2085efdeb42d229" FOREIGN KEY ("recurringRuleId") REFERENCES "recurrence_rules"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "training_events" DROP CONSTRAINT "FK_5adecc007fba2085efdeb42d229"`);
        await queryRunner.query(`ALTER TABLE "training_events" DROP CONSTRAINT "FK_fa1c95b2b0c671ff492ee522777"`);
        await queryRunner.query(`ALTER TABLE "training_events" DROP CONSTRAINT "FK_4e7ebe26542bb42de8525c573e6"`);
        await queryRunner.query(`ALTER TABLE "recurrence_rules" DROP CONSTRAINT "FK_678feaa8db12eb65707e72d4250"`);
        await queryRunner.query(`ALTER TABLE "recurrence_rules" DROP CONSTRAINT "FK_3f17b2a2aaf8f4b775bd2ff9ede"`);
        await queryRunner.query(`ALTER TABLE "subscription_packages" DROP CONSTRAINT "FK_a8de068f1a9af88dd052c2a706f"`);
        await queryRunner.query(`ALTER TABLE "subscription_packages" DROP CONSTRAINT "FK_636ac2762d4f095de1cd6c67c06"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_b6e3240be778554ea319f316841"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_78b711fff2bc753d492812d6808"`);
        await queryRunner.query(`ALTER TABLE "bookings" DROP CONSTRAINT "FK_38a69a58a323647f2e75eb994de"`);
        await queryRunner.query(`ALTER TABLE "payments" DROP CONSTRAINT "FK_d35cb3c13a18e1ea1705b2817b1"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_972db115a6a4610052503e1ca3"`);
        await queryRunner.query(`DROP TABLE "training_events"`);
        await queryRunner.query(`DROP TABLE "recurrence_rules"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
        await queryRunner.query(`DROP TABLE "subscription_packages"`);
        await queryRunner.query(`DROP TYPE "public"."subscription_packages_type_enum"`);
        await queryRunner.query(`DROP TABLE "bookings"`);
        await queryRunner.query(`DROP TYPE "public"."bookings_status_enum"`);
        await queryRunner.query(`DROP TABLE "payments"`);
        await queryRunner.query(`DROP TYPE "public"."payments_status_enum"`);
        await queryRunner.query(`DROP TABLE "venues"`);
        await queryRunner.query(`DROP TYPE "public"."venues_type_enum"`);
    }

}
