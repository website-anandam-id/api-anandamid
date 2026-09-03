import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    if (!process.env.JWT_SECRET) {
      throw new Error('FATAL: JWT_SECRET environment variable is missing!');
    }

    super({
      // 🔒 JWT default: hanya via Authorization: Bearer header atau httpOnly cookie.
      // Query-parameter tokens (CWE-598) TIDAK lagi diterima secara global.
      //
      // Pengecualian terbatas (whitelist per-endpoint, backend-only): browser
      // tidak bisa mengirim header pada EventSource/<a href>, jadi ?token=
      // masih diterima HANYA untuk endpoint admin berikut:
      //   - /product-import/progress          (SSE progress import)
      //   - /orders/:id/shipping-label.pdf & packing-slip.pdf (download label)
      //   - /admin/invoices/:id/preview|download
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        (req: Request) => {
          const url = req?.originalUrl || req?.url || '';
          const isQueryTokenWhitelisted =
            /\/product-import\/progress/.test(url) ||
            /\/orders\/[^/]+\/(?:shipping-label|packing-slip)\.pdf/.test(url) ||
            /\/admin\/invoices\/[^/]+\/(?:preview|download)/.test(url);
          if (isQueryTokenWhitelisted) {
            const q = (req as any)?.query as Record<string, unknown> | undefined;
            if (typeof q?.token === 'string' && q.token.length > 0) {
              return q.token;
            }
          }
          return null;
        },
        (req: Request) => {
          return req?.cookies?.access_token || null;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET,
    });
  }

  async validate(payload: any) {
    return {
      id: payload.sub,
      username: payload.username,
      email: payload.email,      
      role: payload.role,     
    };
  }
}