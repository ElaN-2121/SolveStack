import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { apiError, guarded } from "./api-error";
import { GoogleAuthGuard, UserId } from "./auth/google-auth.guard";
import {
  CATEGORIES,
  STATUSES,
  parseChallengeInput,
  type Category,
  type ChallengeInput,
  type Status,
} from "./modules/challenge";
import { PrismaService } from "./prisma/prisma.service";

const notFound = () => apiError(404, "not_found", "Challenge not found.");

@Controller("challenges")
@UseGuards(GoogleAuthGuard)
export class ChallengesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(
    @UserId() userId: string,
    @Query("status") status?: string,
    @Query("category") category?: string,
    @Query("q") q?: string
  ) {
    return guarded("GET /challenges", async () => {
      if (status && !(STATUSES as readonly string[]).includes(status)) {
        throw apiError(400, "invalid_input", "Unknown status filter.");
      }
      if (category && !(CATEGORIES as readonly string[]).includes(category)) {
        throw apiError(400, "invalid_input", "Unknown category filter.");
      }
      const search = typeof q === "string" ? q.trim() : "";
      const items = await this.prisma.challenge.findMany({
        where: {
          userId,
          ...(status ? { status: status as Status } : {}),
          ...(category ? { category: category as Category } : {}),
          ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
      return { items, total: items.length };
    });
  }

  @Post()
  create(@UserId() userId: string, @Body() body: unknown) {
    return guarded("POST /challenges", async () => {
      const parsed = parseChallengeInput(body, "create");
      if (!parsed.ok) throw apiError(400, "invalid_input", parsed.message);
      const { data } = parsed;
      return this.prisma.challenge.create({
        data: {
          ...data,
          title: data.title as string,
          userId, // always from the token, never from the request body
          solvedAt: data.status === "SOLVED" ? new Date() : null,
        },
      });
    });
  }

  @Get(":id")
  get(@UserId() userId: string, @Param("id") id: string) {
    return guarded("GET /challenges/:id", () => this.findOwn(userId, id));
  }

  @Patch(":id")
  update(@UserId() userId: string, @Param("id") id: string, @Body() body: unknown) {
    return guarded("PATCH /challenges/:id", async () => {
      const existing = await this.findOwn(userId, id);
      const parsed = parseChallengeInput(body, "update");
      if (!parsed.ok) throw apiError(400, "invalid_input", parsed.message);

      const data: ChallengeInput & { solvedAt?: Date | null } = { ...parsed.data };
      if (parsed.data.status && parsed.data.status !== existing.status) {
        data.solvedAt = parsed.data.status === "SOLVED" ? new Date() : null;
      }
      return this.prisma.challenge.update({ where: { id }, data });
    });
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@UserId() userId: string, @Param("id") id: string) {
    return guarded("DELETE /challenges/:id", async () => {
      const result = await this.prisma.challenge.deleteMany({ where: { id, userId } });
      if (result.count === 0) throw notFound();
    });
  }

  // Other people's challenges look like they don't exist.
  private async findOwn(userId: string, id: string) {
    const challenge = await this.prisma.challenge.findFirst({ where: { id, userId } });
    if (!challenge) throw notFound();
    return challenge;
  }
}
