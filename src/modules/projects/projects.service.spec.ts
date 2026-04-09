import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../prisma';
import { TaskStatus } from '@prisma/client';

describe('ProjectsService', () => {
  let service: ProjectsService;

  const userId = '123e4567-e89b-12d3-a456-426614174000';
  const otherUserId = '223e4567-e89b-12d3-a456-426614174001';

  const mockProject = {
    id: '323e4567-e89b-12d3-a456-426614174002',
    userId,
    name: 'Test Project',
    description: 'Test description',
    createdAt: new Date(),
    updatedAt: new Date(),
    _count: { tasks: 0 },
  };

  const mockPrismaService = {
    project: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    task: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createDto = { name: 'New Project', description: 'Description' };

    it('should create a project successfully', async () => {
      mockPrismaService.project.create.mockResolvedValue(mockProject);

      const result = await service.create(userId, createDto);

      expect(result).toEqual(mockProject);
      expect(mockPrismaService.project.create).toHaveBeenCalledWith({
        data: {
          userId,
          name: createDto.name,
          description: createDto.description,
        },
      });
    });
  });

  describe('findAll', () => {
    it('should return all projects for a user', async () => {
      mockPrismaService.project.findMany.mockResolvedValue([mockProject]);

      const result = await service.findAll(userId);

      expect(result).toEqual([mockProject]);
      expect(mockPrismaService.project.findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { tasks: true } } },
      });
    });
  });

  describe('findOne', () => {
    it('should return a project by id', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(mockProject);

      const result = await service.findOne(mockProject.id, userId);

      expect(result).toEqual(mockProject);
    });

    it('should throw NotFoundException if project not found', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(null);

      await expect(service.findOne('nonexistent-id', userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw ForbiddenException if user does not own project', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue({
        ...mockProject,
        userId: otherUserId,
      });

      await expect(service.findOne(mockProject.id, userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('update', () => {
    const updateDto = { name: 'Updated Project' };

    it('should update a project successfully', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(mockProject);
      mockPrismaService.project.update.mockResolvedValue({
        ...mockProject,
        ...updateDto,
      });

      const result = await service.update(mockProject.id, userId, updateDto);

      expect(result.name).toBe(updateDto.name);
    });

    it('should throw NotFoundException if project not found', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(null);

      await expect(
        service.update('nonexistent-id', userId, updateDto),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should delete a project with no active tasks', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(mockProject);
      mockPrismaService.task.count.mockResolvedValue(0);
      mockPrismaService.project.delete.mockResolvedValue(mockProject);

      const result = await service.remove(mockProject.id, userId);

      expect(result.message).toBe('Project deleted successfully');
      expect(mockPrismaService.project.delete).toHaveBeenCalled();
    });

    it('should throw ConflictException if project has active tasks', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(mockProject);
      mockPrismaService.task.count.mockResolvedValue(5);

      await expect(service.remove(mockProject.id, userId)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('validateProjectOwnership', () => {
    it('should not throw if user owns the project', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue({
        userId,
      });

      await expect(
        service.validateProjectOwnership(mockProject.id, userId),
      ).resolves.not.toThrow();
    });

    it('should throw NotFoundException if project not found', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue(null);

      await expect(
        service.validateProjectOwnership('nonexistent-id', userId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if user does not own project', async () => {
      mockPrismaService.project.findUnique.mockResolvedValue({
        userId: otherUserId,
      });

      await expect(
        service.validateProjectOwnership(mockProject.id, userId),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
