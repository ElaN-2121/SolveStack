import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { apiError, guarded, unauthorized } from "./api-error";
import { GoogleAuthGuard, UserId } from "./auth/google-auth.guard";
import { parseSettingsInput } from "./modules/settings";
import { computeStreak, DEFAULT_TIME_ZONE, isValidTimeZone } from "./modules/streak";
import { PrismaService } from "./prisma/prisma.service";

const select = { timezone: true, reminderEnabled: true, reminderHour: true } as const;

@Controller()
@UseGuards(GoogleAuthGuard)
export class SettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("settings")
  get(@UserId() userId: string) {
    return guarded("GET /settings", async () => {
      const settings = await this.prisma.user.findUnique({ where: { id: userId }, select });
      if (!settings) throw unauthorized();
      return settings;
    });
  }

  @Patch("settings")
  update(@UserId() userId: string, @Body() body: unknown) {
    return guarded("PATCH /settings", async () => {
      const parsed = parseSettingsInput(body);
      if (!parsed.ok) throw apiError(400, "invalid_input", parsed.message);
      return this.prisma.user.update({ where: { id: userId }, data: parsed.data, select });
    });
  }

  @Get("streak")
  streak(@UserId() userId: string) {
    return guarded("GET /streak", async () => {
      const [user, solved] = await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
        this.prisma.challenge.findMany({
          where: { userId, status: "SOLVED", solvedAt: { not: null } },
          select: { solvedAt: true },
          orderBy: { solvedAt: "desc" },
          take: 5000,
        }),
      ]);
      const timeZone = user?.timezone && isValidTimeZone(user.timezone) ? user.timezone : DEFAULT_TIME_ZONE;
      const dates = solved.flatMap((c: { solvedAt: Date | null }) => (c.solvedAt ? [c.solvedAt] : []));
      return { ...computeStreak(dates, timeZone, new Date()), timezone: timeZone };
    });
  }
}
