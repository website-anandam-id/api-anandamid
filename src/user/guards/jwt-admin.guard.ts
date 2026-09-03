import { Injectable, ExecutionContext, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Guard khusus Admin — hanya user dengan role 'ADMIN' yang bisa akses.
 * Token JWT diambil dari Authorization: Bearer <token>.
 */
@Injectable()
export class JwtAdminGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any) {
    // 1. Authentication Check (Valid JWT & User exists)
    if (err || !user) {
      throw err || new UnauthorizedException('Token tidak valid atau sudah expired');
    }

    // 2. Authorization Check (Fail-closed: Must explicitly be ADMIN)
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Akses ditolak! Hanya admin yang diizinkan mengakses endpoint ini.',
      );
    }

    return user;
  }
}