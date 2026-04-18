import { ClerkGuard } from './clerk.guard';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';

describe('ClerkGuard', () => {
  let guard: ClerkGuard;

  beforeEach(() => {
    guard = new ClerkGuard();
  });

  it('throws UnauthorizedException when no Authorization header', async () => {
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: {} }),
      }),
    } as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('throws UnauthorizedException when token is malformed', async () => {
    process.env.CLERK_JWT_ISSUER = 'https://clerk.example.com';
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization: 'Bearer not.a.jwt' } }),
      }),
    } as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });
});
