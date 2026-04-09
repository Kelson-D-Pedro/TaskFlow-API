import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma';
import { ProjectsService } from '../projects';
import { CreateTaskDto, UpdateTaskDto, TaskQueryDto, SortBy } from './dto';
import { Prisma, Task } from '@prisma/client';
import { PaginatedResponse } from '../../common/types';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projectsService: ProjectsService,
  ) {}

  async create(projectId: string, userId: string, dto: CreateTaskDto) {
    await this.projectsService.validateProjectOwnership(projectId, userId);

    if (dto.dueDate) {
      const dueDate = new Date(dto.dueDate);
      if (dueDate < new Date()) {
        throw new BadRequestException('Due date cannot be in the past');
      }
    }

    return this.prisma.task.create({
      data: {
        projectId,
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
      },
    });
  }

  async findAll(
    projectId: string,
    userId: string,
    query: TaskQueryDto,
  ): Promise<PaginatedResponse<any>> {
    await this.projectsService.validateProjectOwnership(projectId, userId);

    const { status, priority, search } = query;
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const sortBy = query.sortBy ?? SortBy.createdAt;
    const order = query.order ?? 'desc';

    const where: Prisma.TaskWhereInput = {
      projectId,
      ...(status && { status }),
      ...(priority && { priority }),
      ...(search && {
        title: {
          contains: search,
          mode: Prisma.QueryMode.insensitive,
        },
      }),
    };

    const orderByField = this.mapSortByToField(sortBy);
    const orderBy: Prisma.TaskOrderByWithRelationInput = {
      [orderByField]: order,
    };

    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: tasks,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(projectId: string, taskId: string, userId: string) {
    await this.projectsService.validateProjectOwnership(projectId, userId);

    const task = await this.prisma.task.findFirst({
      where: {
        id: taskId,
        projectId,
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  async update(
    projectId: string,
    taskId: string,
    userId: string,
    dto: UpdateTaskDto,
  ) {
    await this.findOne(projectId, taskId, userId);

    if (dto.dueDate) {
      const dueDate = new Date(dto.dueDate);
      if (dueDate < new Date()) {
        throw new BadRequestException('Due date cannot be in the past');
      }
    }

    return this.prisma.task.update({
      where: { id: taskId },
      data: {
        ...(dto.title && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.status && { status: dto.status }),
        ...(dto.priority && { priority: dto.priority }),
        ...(dto.dueDate !== undefined && {
          dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        }),
      },
    });
  }

  async remove(projectId: string, taskId: string, userId: string) {
    await this.findOne(projectId, taskId, userId);

    await this.prisma.task.delete({
      where: { id: taskId },
    });

    return { message: 'Task deleted successfully' };
  }

  private mapSortByToField(sortBy: SortBy): string {
    const mapping: Record<SortBy, string> = {
      [SortBy.dueDate]: 'dueDate',
      [SortBy.priority]: 'priority',
      [SortBy.createdAt]: 'createdAt',
      [SortBy.updatedAt]: 'updatedAt',
    };

    return mapping[sortBy] || 'createdAt';
  }
}
