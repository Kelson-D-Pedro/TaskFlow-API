import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsInt, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { TaskStatus, TaskPriority } from '@prisma/client';

export enum SortBy {
  dueDate = 'dueDate',
  priority = 'priority',
  createdAt = 'createdAt',
  updatedAt = 'updatedAt',
}

export enum SortOrder {
  asc = 'asc',
  desc = 'desc',
}

export class TaskQueryDto {
  @ApiProperty({ enum: TaskStatus, required: false })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiProperty({ enum: TaskPriority, required: false })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiProperty({ default: 1, minimum: 1, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ default: 10, minimum: 1, maximum: 100, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 10;

  @ApiProperty({ enum: SortBy, default: SortBy.createdAt, required: false })
  @IsOptional()
  @IsEnum(SortBy)
  sortBy?: SortBy = SortBy.createdAt;

  @ApiProperty({ enum: SortOrder, default: SortOrder.desc, required: false })
  @IsOptional()
  @IsEnum(SortOrder)
  order?: SortOrder = SortOrder.desc;

  @ApiProperty({ description: 'Search in title', required: false })
  @IsOptional()
  @IsString()
  search?: string;
}
