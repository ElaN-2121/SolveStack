import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { apiError, guarded } from "./api-error";
import { GoogleAuthGuard, UserId } from "./auth/google-auth.guard";
import {
  CATEGORIES,
  DIFFICULTIES,
  STATUSES,
  parseChallengeInput,
  type Category,
  type Difficulty,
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
    @Query("q") q?: string,
    @Query("difficulty") difficulty?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string
  ) {
    return guarded("GET /challenges", async () => {
      if (status && !(STATUSES as readonly string[]).includes(status)) {
        throw apiError(400, "invalid_input", "Unknown status filter.");
      }
      if (category && !(CATEGORIES as readonly string[]).includes(category)) {
        throw apiError(400, "invalid_input", "Unknown category filter.");
      }
      if (difficulty && !(DIFFICULTIES as readonly string[]).includes(difficulty)) {
        throw apiError(400, "invalid_input", "Unknown difficulty filter.");
      }
      const positiveInteger = (value: string | undefined, fallback: number) => {
        if (value === undefined) return fallback;
        if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) {
          throw apiError(400, "invalid_input", "Page and limit must be positive integers.");
        }
        return Number(value);
      };
      const currentPage = positiveInteger(page, 1);
      const pageSize = Math.min(100, positiveInteger(limit, 20));
      const skip = (currentPage - 1) * pageSize;
      if (!Number.isSafeInteger(skip)) throw apiError(400, "invalid_input", "Page is too large.");
      const search = typeof q === "string" ? q.trim() : "";
      const where = {
        userId,
        ...(status ? { status: status as Status } : {}),
        ...(category ? { category: category as Category } : {}),
        ...(difficulty ? { difficulty: difficulty as Difficulty } : {}),
        ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}),
      };
      const [items, total] = await Promise.all([
        this.prisma.challenge.findMany({
          where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip, take: pageSize,
        }),
        this.prisma.challenge.count({ where }),
      ]);
      return { items, total, page: currentPage, limit: pageSize, totalPages: Math.ceil(total / pageSize) };
    });
  }

  @Get("recent")
  recent(@UserId() userId: string) {
    return guarded("GET /challenges/recent", () => this.prisma.challenge.findMany({
      where: { userId, status: "SOLVED", solvedAt: { not: null } },
      orderBy: [{ solvedAt: "desc" }, { id: "desc" }],
      take: 5,
    }));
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
