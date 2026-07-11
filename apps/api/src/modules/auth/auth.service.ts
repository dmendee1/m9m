import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(email: string, name: string, password: string) {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await bcrypt.hash(password, 12);

    // Auto-create workspace for first user
    const workspace = await this.prisma.workspace.create({
      data: { name: `${name}'s Workspace`, slug: email.split('@')[0] + '-' + Date.now() },
    });

    const user = await this.prisma.user.create({
      data: { email, name, passwordHash, workspaceId: workspace.id, role: 'OWNER' },
    });

    return this.signTokens(user.id, user.email, workspace.id);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    return this.signTokens(user.id, user.email, user.workspaceId);
  }

  private signTokens(userId: string, email: string, workspaceId: string) {
    const payload = { sub: userId, email, workspaceId };
    return {
      accessToken: this.jwt.sign(payload),
      userId,
      workspaceId,
    };
  }
}
