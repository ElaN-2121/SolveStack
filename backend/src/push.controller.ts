import { Body, Controller, Delete, Headers, HttpCode, Post, UseGuards } from "@nestjs/common";
import * as webpush from "web-push";
import { apiError, guarded } from "./api-error";
import { GoogleAuthGuard, UserId } from "./auth/google-auth.guard";
import { MAX_DEVICES, parseEndpointInput, parseSubscriptionInput } from "./modules/push-input";
import { PrismaService } from "./prisma/prisma.service";

@Controller("push")
@UseGuards(GoogleAuthGuard)
export class PushController {
  constructor(private readonly prisma: PrismaService) {}

  @Post("subscribe")
  subscribe(@UserId() userId: string, @Body() body: unknown, @Headers("user-agent") agent?: string) {
    return guarded("POST /push/subscribe", async () => {
      const parsed = parseSubscriptionInput(body);
      if (!parsed.ok) throw apiError(400, "invalid_input", parsed.message);
      const { endpoint, p256dh, auth } = parsed.data;

      const existing = await this.prisma.pushSubscription.findUnique({ where: { endpoint }, select: { id: true } });
      if (!existing) {
        const count = await this.prisma.pushSubscription.count({ where: { userId } });
        if (count >= MAX_DEVICES) {
          throw apiError(400, "invalid_input", `You can enable up to ${MAX_DEVICES} devices. Disable one first.`);
        }
      }
      const userAgent = agent?.slice(0, 200) ?? null;
      // If this browser was signed in as someone else, the subscription moves to the current user.
      await this.prisma.pushSubscription.upsert({
        where: { endpoint },
        create: { userId, endpoint, p256dh, auth, userAgent },
        update: { userId, p256dh, auth, userAgent },
      });
      return { subscribed: true };
    });
  }

  @Delete("subscribe")
  @HttpCode(204)
  unsubscribe(@UserId() userId: string, @Body() body: unknown) {
    return guarded("DELETE /push/subscribe", async () => {
      const endpoint = parseEndpointInput(body);
      if (!endpoint) throw apiError(400, "invalid_input", "Invalid push endpoint.");
      await this.prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
    });
  }

  @Post("test")
  @HttpCode(200)
  test(@UserId() userId: string) {
    return guarded("POST /push/test", async () => {
      const publicKey = process.env.VAPID_PUBLIC_KEY;
      const privateKey = process.env.VAPID_PRIVATE_KEY;
      const subject = process.env.VAPID_SUBJECT;
      if (!publicKey || !privateKey || !subject) {
        throw apiError(503, "internal", "Push notifications aren't configured on the server yet.");
      }
      webpush.setVapidDetails(subject, publicKey, privateKey);

      const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId } });
      const payload = JSON.stringify({
        title: "Solvestack",
        body: "Test notification: it works! 🔥",
        url: "/dashboard",
        tag: "test",
      });
      let sent = 0;
      let failed = 0;
      const dead: string[] = [];
      await Promise.all(
        subscriptions.map(async (s: { id: string; endpoint: string; p256dh: string; auth: string }) => {
          try {
            await webpush.sendNotification(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
              payload,
              { TTL: 60 * 60 }
            );
            sent++;
          } catch (e) {
            const status = (e as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) dead.push(s.id);
            else failed++;
          }
        })
      );
      if (dead.length > 0) {
        await this.prisma.pushSubscription.deleteMany({ where: { id: { in: dead } } });
      }
      return { sent, failed, removed: dead.length };
    });
  }
}
