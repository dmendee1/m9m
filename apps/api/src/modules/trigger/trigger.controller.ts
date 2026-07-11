import { Controller, Get, Post, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { TriggerService } from './trigger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('workflows/:workflowId/triggers')
@UseGuards(JwtAuthGuard)
export class TriggerController {
  constructor(private readonly triggerService: TriggerService) {}

  @Get()
  findAll(@Param('workflowId') workflowId: string) {
    return this.triggerService.findByWorkflow(workflowId);
  }

  @Post('webhook')
  createWebhook(@Param('workflowId') workflowId: string) {
    return this.triggerService.createWebhook(workflowId);
  }

  @Post('cron')
  createCron(
    @Param('workflowId') workflowId: string,
    @Body() body: { expression: string; timezone?: string },
  ) {
    return this.triggerService.createCron(workflowId, body.expression, body.timezone);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.triggerService.delete(id);
  }
}
