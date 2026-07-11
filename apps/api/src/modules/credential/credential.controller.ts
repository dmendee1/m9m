import { Controller, Get, Post, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { CredentialService } from './credential.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceId } from '../../common/decorators/workspace.decorator';

@Controller('credentials')
@UseGuards(JwtAuthGuard)
export class CredentialController {
  constructor(private readonly credentialService: CredentialService) {}

  @Get()
  findAll(@WorkspaceId() workspaceId: string) {
    return this.credentialService.findAll(workspaceId);
  }

  @Post()
  create(
    @WorkspaceId() workspaceId: string,
    @Body() body: { name: string; type: string; data: Record<string, string> },
  ) {
    return this.credentialService.create(workspaceId, body.name, body.type, body.data);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.credentialService.delete(id);
  }
}
