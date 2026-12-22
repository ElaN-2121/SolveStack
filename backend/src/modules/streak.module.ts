import { Injectable, Module } from "@nestjs/common";
import { computeStreak } from "./streak";

@Injectable()
export class StreakService {
  calculate(dates: Date[], timezone: string, now = new Date()) {
    return computeStreak(dates, timezone, now);
  }
}

@Module({
  providers: [StreakService],
  exports: [StreakService],
})
export class StreakModule {}
