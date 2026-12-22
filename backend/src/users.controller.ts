import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { apiError, guarded, unauthorized } from "./api-error";
import { GoogleAuthGuard, UserId } from "./auth/google-auth.guard";
import { isValidHandle, normalizeHandle } from "./modules/handle";
import { PrismaService } from "./prisma/prisma.service";

const select = { id: true, handle: true, name: true, email: true, image: true, createdAt: true } as const;

@Controller("me")
@UseGuards(GoogleAuthGuard)
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  get(@UserId() userId: string) {
    return guarded("GET /me", async () => {
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select });
      if (!user) throw unauthorized();
      return { ...user, onboarded: Boolean(user.handle) };
    });
  }

  @Patch()
  update(@UserId() userId: string, @Body() body: { handle?: unknown }) {
    return guarded("PATCH /me", async () => {
      const handle = normalizeHandle(body?.handle);
      if (!isValidHandle(handle)) {
        throw apiError(400, "invalid_handle", "Handle must be 3-20 characters: lowercase letters, numbers or underscore.");
      }
      try {
        const user = await this.prisma.user.update({ where: { id: userId }, data: { handle }, select });
        return { ...user, onboarded: true };
      } catch (e) {
        if ((e as { code?: string })?.code === "P2002") {
          throw apiError(409, "handle_taken", "That handle is already in use.");
        }
        throw e;
      }
    });
  }
}
