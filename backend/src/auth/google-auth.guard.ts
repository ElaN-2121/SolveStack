import { CanActivate, createParamDecorator, ExecutionContext, Injectable } from "@nestjs/common";
import { jwtVerify, JWTPayload } from "jose";
import { PrismaService } from "../prisma/prisma.service";
import { unauthorized } from "../api-error";

export const UserId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => ctx.switchToHttp().getRequest().userId
);

@Injectable()
export class GoogleAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const [type, token] = (req.headers.authorization ?? "").split(" ");
    const secret = process.env.BACKEND_AUTH_SECRET;
    if (type !== "Bearer" || !token || !secret || secret.length < 32) {
      throw unauthorized();
    }

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
        algorithms: ["HS256"],
        issuer: "solvestack-frontend",
        audience: "solvestack-backend",
        requiredClaims: ["sub", "exp"],
        maxTokenAge: "60s",
      }));
    } catch {
      throw unauthorized();
    }

    req.userId = await this.findOrCreateUser(payload);
    return true;
  }

  private async findOrCreateUser(p: JWTPayload): Promise<string> {
    const where = {
      provider_providerAccountId: { provider: "google", providerAccountId: p.sub! },
    };
    const existing = await this.prisma.account.findUnique({ where });
    if (existing) return existing.userId;

    try {
      const user = await this.prisma.user.create({
        data: {
          email: p.email as string,
          name: p.name as string | undefined,
          image: p.picture as string | undefined,
          accounts: { create: { type: "oidc", provider: "google", providerAccountId: p.sub! } },
        },
      });
      return user.id;
    } catch (error) {
      // Two first requests can race. Never link accounts by email alone.
      const created = await this.prisma.account.findUnique({ where });
      if (created) return created.userId;
      throw error;
    }
  }
}
