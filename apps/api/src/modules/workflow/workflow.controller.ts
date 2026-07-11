import { Controller, Get, Post, Put, Delete, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { WorkflowService } from './workflow.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { WorkspaceId } from '../../common/decorators/workspace.decorator';

@Controller('workflows')
@UseGuards(JwtAuthGuard)
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Get()
  findAll(@WorkspaceId() workspaceId: string) {
    return this.workflowService.findAll(workspaceId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @WorkspaceId() workspaceId: string) {
    return this.workflowService.findOne(id, workspaceId);
  }

  @Post()
  create(@WorkspaceId() workspaceId: string, @Body() body: Record<string, unknown>) {
    return this.workflowService.create(workspaceId, body);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @WorkspaceId() workspaceId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.workflowService.update(id, workspaceId, body);
  }

  @Patch(':id/activate')
  activate(@Param('id') id: string, @WorkspaceId() workspaceId: string) {
    return this.workflowService.activate(id, workspaceId);
  }

  @Patch(':id/deactivate')
  deactivate(@Param('id') id: string, @WorkspaceId() workspaceId: string) {
    return this.workflowService.deactivate(id, workspaceId);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @WorkspaceId() workspaceId: string) {
    return this.workflowService.delete(id, workspaceId);
  }

  @Post(':id/execute')
  triggerManual(
    @Param('id') id: string,
    @WorkspaceId() workspaceId: string,
    @Body() body: { inputData?: unknown },
  ) {
    return this.workflowService.triggerManual(id, workspaceId, body.inputData);
  }
}
