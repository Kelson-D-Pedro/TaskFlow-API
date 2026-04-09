import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../prisma';
import { ProjectsService } from '../projects';
import { TaskStatus, TaskPriority } from '@prisma/client';
import { SortBy, SortOrder } from './dto';

describe('TasksService', () => {
  let service: TasksService;

  const userId = '123e4567-e89b-12d3-a456-426614174000';
  const projectId = '223e4567-e89b-12d3-a456-426614174001';

  const mockTask = {
    id: '323e4567-e89b-12d3-a456-426614174002',
    projectId,
    title: 'Test Task',
    description: 'Test description',
    status: TaskStatus.pending,
    priority: TaskPriority.medium,
    dueDate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPrismaService = {
    task: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
  };

  const mockProjectsService = {
    validateProjectOwnership: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ProjectsService, useValue: mockProjectsService },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);

    jest.clearAllMocks();
    mockProjectsService.validateProjectOwnership.mockResolvedValue(undefined);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto = {
      title: 'New Task',
      description: 'Description',
      priority: TaskPriority.high,
    };

    it('should create a task successfully', async () => {
      mockPrismaService.task.create.mockResolvedValue(mockTask);

      const result = await service.create(projectId, userId, createDto);

      expect(result).toEqual(mockTask);
      expect(mockProjectsService.validateProjectOwnership).toHaveBeenCalledWith(
        projectId,
        userId,
      );
    });

    it('should throw BadRequestException for due date in the past', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      const dtoWithPastDate = {
        ...createDto,
        dueDate: pastDate.toISOString(),
      };

      await expect(
        service.create(projectId, userId, dtoWithPastDate),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create task with future due date', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      const dtoWithFutureDate = {
        ...createDto,
        dueDate: futureDate.toISOString(),
      };

      mockPrismaService.task.create.mockResolvedValue({
        ...mockTask,
        dueDate: futureDate,
      });

      const result = await service.create(projectId, userId, dtoWithFutureDate);

      expect(result.dueDate).toEqual(futureDate);
    });
  });

  describe('findAll', () => {
    const queryDto = {
      page: 1,
      limit: 10,
      sortBy: SortBy.createdAt,
      order: SortOrder.desc,
    };

    it('should return paginated tasks', async () => {
      mockPrismaService.task.findMany.mockResolvedValue([mockTask]);
      mockPrismaService.task.count.mockResolvedValue(1);

      const result = await service.findAll(projectId, userId, queryDto);

      expect(result.data).toEqual([mockTask]);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(10);
    });

    it('should filter by status', async () => {
      const queryWithStatus = {
        ...queryDto,
        status: TaskStatus.pending,
      };

      mockPrismaService.task.findMany.mockResolvedValue([mockTask]);
      mockPrismaService.task.count.mockResolvedValue(1);

      await service.findAll(projectId, userId, queryWithStatus);

      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: TaskStatus.pending }),
        }),
      );
    });

    it('should filter by priority', async () => {
      const queryWithPriority = {
        ...queryDto,
        priority: TaskPriority.high,
      };

      mockPrismaService.task.findMany.mockResolvedValue([]);
      mockPrismaService.task.count.mockResolvedValue(0);

      await service.findAll(projectId, userId, queryWithPriority);

      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ priority: TaskPriority.high }),
        }),
      );
    });

    it('should search by title', async () => {
      const queryWithSearch = {
        ...queryDto,
        search: 'test',
      };

      mockPrismaService.task.findMany.mockResolvedValue([mockTask]);
      mockPrismaService.task.count.mockResolvedValue(1);

      await service.findAll(projectId, userId, queryWithSearch);

      expect(mockPrismaService.task.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            title: expect.objectContaining({ contains: 'test' }),
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return a task by id', async () => {
      mockPrismaService.task.findFirst.mockResolvedValue(mockTask);

      const result = await service.findOne(projectId, mockTask.id, userId);

      expect(result).toEqual(mockTask);
    });

    it('should throw NotFoundException if task not found', async () => {
      mockPrismaService.task.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne(projectId, 'nonexistent-id', userId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    const updateDto = { title: 'Updated Task' };

    it('should update a task successfully', async () => {
      mockPrismaService.task.findFirst.mockResolvedValue(mockTask);
      mockPrismaService.task.update.mockResolvedValue({
        ...mockTask,
        ...updateDto,
      });

      const result = await service.update(
        projectId,
        mockTask.id,
        userId,
        updateDto,
      );

      expect(result.title).toBe(updateDto.title);
    });

    it('should throw BadRequestException for due date in the past', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      mockPrismaService.task.findFirst.mockResolvedValue(mockTask);

      await expect(
        service.update(projectId, mockTask.id, userId, {
          dueDate: pastDate.toISOString(),
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete a task successfully', async () => {
      mockPrismaService.task.findFirst.mockResolvedValue(mockTask);
      mockPrismaService.task.delete.mockResolvedValue(mockTask);

      const result = await service.remove(projectId, mockTask.id, userId);

      expect(result.message).toBe('Task deleted successfully');
      expect(mockPrismaService.task.delete).toHaveBeenCalledWith({
        where: { id: mockTask.id },
      });
    });
  });
});
