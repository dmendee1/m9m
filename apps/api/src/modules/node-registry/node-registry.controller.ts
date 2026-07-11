import { Controller, Get, UseGuards } from '@nestjs/common';
import { NodeRegistryService } from './node-registry.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('nodes')
@UseGuards(JwtAuthGuard)
export class NodeRegistryController {
  constructor(private readonly registry: NodeRegistryService) {}

  @Get()
  findAll() {
    return this.registry.getAll();
  }
}
