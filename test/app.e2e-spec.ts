import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/modules/prisma';

describe('TaskFlow API (e2e)', () => {
  let app: INestApplication;
  let prismaService: PrismaService;
  let accessToken: string;
  let refreshToken: string;
  let userId: string;
  let projectId: string;
  let taskId: string;

  const testUser = {
    name: 'E2E Test User',
    email: `e2e-test-${Date.now()}@example.com`,
    password: 'TestPassword123!',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    prismaService = moduleFixture.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    if (userId) {
      try {
        await prismaService.user.delete({ where: { id: userId } });
      } catch (e) {}
    }
    await app.close();
  });

  describe('Auth', () => {
    describe('POST /auth/register', () => {
      it('should register a new user', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/register')
          .send(testUser)
          .expect(201);

        expect(response.body).toHaveProperty('accessToken');
        expect(response.body).toHaveProperty('refreshToken');
        expect(response.body.user.email).toBe(testUser.email.toLowerCase());

        accessToken = response.body.accessToken;
        refreshToken = response.body.refreshToken;
        userId = response.body.user.id;
      });

      it('should reject duplicate email', async () => {
        await request(app.getHttpServer())
          .post('/auth/register')
          .send(testUser)
          .expect(409);
      });

      it('should validate required fields', async () => {
        await request(app.getHttpServer())
          .post('/auth/register')
          .send({ email: 'invalid' })
          .expect(400);
      });
    });

    describe('POST /auth/login', () => {
      it('should login with valid credentials', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: testUser.password,
          })
          .expect(200);

        expect(response.body).toHaveProperty('accessToken');
        expect(response.body).toHaveProperty('refreshToken');

        accessToken = response.body.accessToken;
        refreshToken = response.body.refreshToken;
      });

      it('should reject invalid credentials', async () => {
        await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: testUser.email,
            password: 'wrongpassword',
          })
          .expect(401);
      });
    });

    describe('POST /auth/refresh', () => {
      it('should refresh access token', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/refresh')
          .send({ refreshToken })
          .expect(200);

        expect(response.body).toHaveProperty('accessToken');
        expect(response.body).toHaveProperty('refreshToken');

        accessToken = response.body.accessToken;
        refreshToken = response.body.refreshToken;
      });

      it('should reject invalid refresh token', async () => {
        await request(app.getHttpServer())
          .post('/auth/refresh')
          .send({ refreshToken: 'invalid-token' })
          .expect(401);
      });
    });
  });

  describe('Projects', () => {
    describe('POST /projects', () => {
      it('should create a project', async () => {
        const response = await request(app.getHttpServer())
          .post('/projects')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            name: 'E2E Test Project',
            description: 'Test project for e2e tests',
          })
          .expect(201);

        expect(response.body.name).toBe('E2E Test Project');
        projectId = response.body.id;
      });

      it('should reject unauthorized request', async () => {
        await request(app.getHttpServer())
          .post('/projects')
          .send({ name: 'Unauthorized Project' })
          .expect(401);
      });
    });

    describe('GET /projects', () => {
      it('should list user projects', async () => {
        const response = await request(app.getHttpServer())
          .get('/projects')
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(200);

        expect(Array.isArray(response.body)).toBe(true);
        expect(response.body.length).toBeGreaterThan(0);
      });
    });

    describe('GET /projects/:id', () => {
      it('should get project by id', async () => {
        const response = await request(app.getHttpServer())
          .get(`/projects/${projectId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(200);

        expect(response.body.id).toBe(projectId);
      });

      it('should return 404 for non-existent project', async () => {
        await request(app.getHttpServer())
          .get('/projects/00000000-0000-0000-0000-000000000000')
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(404);
      });
    });

    describe('PATCH /projects/:id', () => {
      it('should update a project', async () => {
        const response = await request(app.getHttpServer())
          .patch(`/projects/${projectId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ name: 'Updated Project Name' })
          .expect(200);

        expect(response.body.name).toBe('Updated Project Name');
      });
    });
  });

  describe('Tasks', () => {
    describe('POST /projects/:projectId/tasks', () => {
      it('should create a task', async () => {
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 7);

        const response = await request(app.getHttpServer())
          .post(`/projects/${projectId}/tasks`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            title: 'E2E Test Task',
            description: 'Test task for e2e tests',
            priority: 'high',
            dueDate: futureDate.toISOString(),
          })
          .expect(201);

        expect(response.body.title).toBe('E2E Test Task');
        taskId = response.body.id;
      });

      it('should reject due date in the past', async () => {
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 1);

        await request(app.getHttpServer())
          .post(`/projects/${projectId}/tasks`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            title: 'Past Due Task',
            dueDate: pastDate.toISOString(),
          })
          .expect(400);
      });
    });

    describe('GET /projects/:projectId/tasks', () => {
      it('should list tasks with pagination', async () => {
        const response = await request(app.getHttpServer())
          .get(`/projects/${projectId}/tasks`)
          .set('Authorization', `Bearer ${accessToken}`)
          .query({ page: 1, limit: 10 })
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('meta');
        expect(Array.isArray(response.body.data)).toBe(true);
      });

      it('should filter by status', async () => {
        const response = await request(app.getHttpServer())
          .get(`/projects/${projectId}/tasks`)
          .set('Authorization', `Bearer ${accessToken}`)
          .query({ status: 'pending' })
          .expect(200);

        expect(
          response.body.data.every((t: any) => t.status === 'pending'),
        ).toBe(true);
      });

      it('should filter by priority', async () => {
        const response = await request(app.getHttpServer())
          .get(`/projects/${projectId}/tasks`)
          .set('Authorization', `Bearer ${accessToken}`)
          .query({ priority: 'high' })
          .expect(200);

        expect(
          response.body.data.every((t: any) => t.priority === 'high'),
        ).toBe(true);
      });
    });

    describe('GET /projects/:projectId/tasks/:taskId', () => {
      it('should get task by id', async () => {
        const response = await request(app.getHttpServer())
          .get(`/projects/${projectId}/tasks/${taskId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(200);

        expect(response.body.id).toBe(taskId);
      });
    });

    describe('PATCH /projects/:projectId/tasks/:taskId', () => {
      it('should update a task', async () => {
        const response = await request(app.getHttpServer())
          .patch(`/projects/${projectId}/tasks/${taskId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .send({
            title: 'Updated Task Title',
            status: 'in_progress',
          })
          .expect(200);

        expect(response.body.title).toBe('Updated Task Title');
        expect(response.body.status).toBe('in_progress');
      });
    });

    describe('DELETE /projects/:projectId/tasks/:taskId', () => {
      it('should delete a task', async () => {
        const response = await request(app.getHttpServer())
          .delete(`/projects/${projectId}/tasks/${taskId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(200);

        expect(response.body.message).toBe('Task deleted successfully');
      });
    });
  });

  describe('Projects (cleanup)', () => {
    describe('DELETE /projects/:id', () => {
      it('should delete a project without active tasks', async () => {
        const response = await request(app.getHttpServer())
          .delete(`/projects/${projectId}`)
          .set('Authorization', `Bearer ${accessToken}`)
          .expect(200);

        expect(response.body.message).toBe('Project deleted successfully');
      });
    });
  });

  describe('Auth (logout)', () => {
    describe('POST /auth/logout', () => {
      it('should logout and revoke refresh token', async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/logout')
          .set('Authorization', `Bearer ${accessToken}`)
          .send({ refreshToken })
          .expect(200);

        expect(response.body.message).toBe('Logged out successfully');
      });
    });
  });
});
