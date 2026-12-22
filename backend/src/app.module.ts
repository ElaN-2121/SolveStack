import { Module } from "@nestjs/common";
import { ChallengesController } from "./challenges.controller";
import { PrismaModule } from "./prisma/prisma.service";
import { PushController } from "./push.controller";
import { SettingsController } from "./settings.controller";
import { UsersController } from "./users.controller";

@Module({
  imports: [PrismaModule],
  controllers: [UsersController, ChallengesController, SettingsController, PushController],
})
export class AppModule {}
